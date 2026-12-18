/**
 * Novabox Anime Search Module
 *
 * Handles anime search across catalogs with mono-source routing.
 * Extracted from the monolith novabox.ts.
 */

import type { AnimeSourceId, SourceSearchResult } from "../../../services/animeSources.js";
import { effectiveDefaultSource, sourceLogLabel, searchAnimeBySource } from "../../../services/animeSources.js";
import { animeProxyOptions } from "../../../services/scrapingProxy.js";
import axios from "axios";

/**
 * Parses a leading source flag from user query.
 * "va naruto" → { source: "va", rest: "naruto" }
 * "as one piece" → { source: "as", rest: "one piece" }
 * "jt demon slayer" → { source: "jt", rest: "demon slayer" }
 * No flag → uses effective default source.
 */
export function parseLeadingSourceFlag(raw: string): { source: AnimeSourceId; rest: string } {
  const q = String(raw || "").trim();
  const m = /^(as|va|jt)[ \t]+(.+)$/i.exec(q);
  if (m && m[2].trim().length >= 2) {
    return { source: m[1].toLowerCase() as AnimeSourceId, rest: m[2].trim() };
  }
  return { source: effectiveDefaultSource(), rest: q };
}

/**
 * Searches anime by query using the specified source (mono-source, no fallback).
 * Implements single retry on transient 403/503 errors.
 */
export async function searchAnime(query: string, source: AnimeSourceId = effectiveDefaultSource()): Promise<SourceSearchResult[]> {
  let results: SourceSearchResult[];
  try {
    results = await searchAnimeBySource(query, source);
  } catch (err: any) {
    const status = err?.response?.status;
    // Single retry on transient 403/503
    if (status !== 403 && status !== 503) throw err;
    console.warn(`[NOVABOX] ${sourceLogLabel(source)} : HTTP ${status} sur « ${query} » — nouvel essai dans 1,5 s`);
    await new Promise((resolve) => setTimeout(resolve, 1500));
    results = await searchAnimeBySource(query, source);
  }
  console.log(`[NOVABOX] ${sourceLogLabel(source)} search: ${results.length} result(s) for "${query}"`);
  return results;
}

/**
 * Fetches a catalogue page with retry on transient errors (502, timeout, etc.).
 * Used by parseSeasons for anime-sama season pages.
 */
export async function getSamaPageWithRetry(url: string, timeoutMs = 12_000): Promise<string> {
  const attempt = async (): Promise<string> => {
    const res = await axios.get(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
      },
      timeout: timeoutMs,
      ...animeProxyOptions()
    });
    return String(res.data ?? "");
  };

  try {
    return await attempt();
  } catch (e: any) {
    const status = e?.response?.status;
    const transient = !status || status === 429 || status === 502 || status === 503 || status === 504;
    if (!transient) throw e; // 404 & co: definitive, no retry
    console.warn(
      `[NOVABOX] page catalogue ${status ?? (e?.code || e?.message)} (transitoire) — nouvel essai dans 1,5 s : ${url}`
    );
    await new Promise((r) => setTimeout(r, 1500));
    return await attempt();
  }
}