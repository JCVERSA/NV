/**
 * Novabox Season Parser Module
 *
 * Parses seasons from catalog pages and enriches with sibling language probing.
 * Extracted from the monolith novabox.ts.
 */

import type { PolicySeason } from "../types/index.js";
import { isNakanimeUrl } from "../../../services/nakanimeClient.js";
import { getSamaPageWithRetry } from "../search/AnimeSearch.js";
import { isSafeDownloadUrl } from "../../../urlSafety.js";
import { animeProxyOptions } from "../../../services/scrapingProxy.js";
import axios from "axios";

/** Maximum number of sibling language probes per wiring (pacing + anti-storm). */
const SAMA_LANGUAGE_PROBE_CAP = 24;

/** Pacing state for language probes — minimum 350ms between probes. */
let lastSamaLanguageProbeAt = 0;

/**
 * Rejects non-public fetch destinations before any server-side request.
 * Local copy of the function from novabox.ts.
 */
export async function isPublicFetchTarget(rawUrl: string, label: string): Promise<boolean> {
  try {
    if (await isSafeDownloadUrl(rawUrl)) return true;
  } catch {}
  console.warn(`[NOVABOX] Blocked unsafe ${label}: ${rawUrl}`);
  return false;
}

/**
 * Default language probe implementation using HTTP HEAD/GET.
 * Injectable for tests.
 */
export type SamaLanguageProbe = (url: string) => Promise<boolean>;

async function defaultSamaLanguageProbe(url: string): Promise<boolean> {
  const attempt = async (): Promise<{ ok: boolean; status?: number; html?: string; failure?: string }> => {
    try {
      if (!(await isPublicFetchTarget(url, "language probe"))) return { ok: false, failure: "cible non publique" };
      const res = await axios.get(url, {
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        },
        timeout: 8000,
        ...animeProxyOptions()
      });
      if (res.status !== 200) return { ok: false, status: res.status, failure: `HTTP ${res.status}` };
      return { ok: true, status: 200, html: String(res.data ?? "") };
    } catch (e: any) {
      const status = e?.response?.status;
      return { ok: false, status, failure: status ? `HTTP ${status}` : String(e?.code || e?.message || e) };
    }
  };

  // Pacing: never two probes less than 350ms apart
  const waitMs = Math.max(0, 350 - (Date.now() - lastSamaLanguageProbeAt));
  if (waitMs > 0) await new Promise((r) => setTimeout(r, waitMs));
  lastSamaLanguageProbeAt = Date.now();

  let result = await attempt();
  // Single retry on suspicious failure (403/503/network) — never on 404
  if (!result.ok && result.status !== 404) {
    await new Promise((r) => setTimeout(r, 1200));
    lastSamaLanguageProbeAt = Date.now();
    const retried = await attempt();
    if (!retried.ok) {
      console.warn(`[NOVABOX] sonde langue : ${url} → ${retried.failure} (après retry) — saison non ajoutée`);
      return false;
    }
    result = retried;
  } else if (!result.ok) {
    return false; // 404: real absence, silent (9.23 behavior)
  }
  const looksReal = samaSeasonPageLooksReal(result.html || "");
  if (!looksReal) {
    console.log(`[NOVABOX] sonde langue : ${url} → 200 sans signature d'épisodes (page coquille ?)`);
  }
  return looksReal;
}

/**
 * Parses seasons from an anime-sama or nakanime catalog page.
 * Returns array of seasons with structural language from subPath.
 */
export async function parseSeasons(animeUrl: string): Promise<Array<{ name: string; subPath: string; url: string }>> {
  if (isNakanimeUrl(animeUrl)) {
    const { nakanimeSeasons } = await import("../../../services/nakanimeClient.js");
    return nakanimeSeasons(animeUrl);
  }
  if (!(await isPublicFetchTarget(animeUrl, "season page"))) return [];

  const html = await getSamaPageWithRetry(animeUrl);
  const seasons: Array<{ name: string; subPath: string; url: string }> = [];

  // Match panneauAnime("Saison 1", "saison1/vostfr");
  const regex = /panneauAnime\s*\(\s*["']([^"']+)["']\s*,\s*["']([^"']+)["']\s*\)/g;
  let match;
  while ((match = regex.exec(html)) !== null) {
    const name = match[1];
    const subPath = match[2]; // e.g. "saison1/vostfr"
    if (name.toLowerCase() === "nom" || subPath.toLowerCase() === "url") {
      continue;
    }
    const baseUrl = animeUrl.endsWith("/") ? animeUrl : animeUrl + "/";
    seasons.push({
      name,
      subPath,
      url: baseUrl + subPath + "/"
    });
  }

  return seasons;
}

/**
 * Enriches seasons with sibling language probing.
 * If the requested language is missing from the panel, probes sibling sub-paths
 * to find seasons that exist but weren't listed (e.g., Tokyo Revengers VF).
 * Only probes when language is NOT already listed — zero queries in normal case.
 */
export async function enrichSamaSeasons(
  seasons: PolicySeason[],
  wantLang: "VF" | "VOSTFR",
  baseUrl: string,
  probe: SamaLanguageProbe = defaultSamaLanguageProbe
): Promise<PolicySeason[]> {
  if (seasons.some((s) => s.language === wantLang)) return seasons;

  const base = baseUrl.endsWith("/") ? baseUrl : baseUrl + "/";
  const known = new Set(seasons.map((s) => s.subPath));
  const out = [...seasons];
  let probes = 0;

  for (const s of seasons) {
    if (probes >= SAMA_LANGUAGE_PROBE_CAP) break;
    const sibling = samaSiblingLanguageSubPath(s.subPath, wantLang);
    if (!sibling || known.has(sibling)) continue;
    known.add(sibling);
    probes++;

    let exists = false;
    try {
      exists = await probe(base + sibling + "/");
    } catch {
      exists = false;
    }
    if (exists) {
      out.push({ name: s.name, subPath: sibling, url: base + sibling + "/", language: wantLang });
      console.log(
        `[NOVABOX] sonde langue ${wantLang} : ${sibling} existe (hors panneauAnime) — saison ajoutée`
      );
    }
  }
  return out;
}

/**
 * Sorts VF entries by real season number (fixes search-relevance ordering).
 * Unnumbered entry = season 1.
 */
export function sortVfEntriesBySeason<T extends { title: string; slug?: string }>(entries: T[]): T[] {
  const seasonOf = (e: T): number => {
    const hay = `${e.title} ${e.slug || ""}`.toLowerCase();
    const m = hay.match(/(?:s|saison|season)[ .-]?(\d{1,2})(?!\d)/) || hay.match(/(?:^|[^0-9])(\d{1,2})(?![0-9])/);
    return m ? Number(m[1]) : 1;
  };
  return [...entries].sort((a, b) => seasonOf(a) - seasonOf(b));
}

/**
 * Computes the sibling sub-path for the desired language.
 * e.g., "saison1/vostfr" + "VF" → "saison1/vf"
 */
export function samaSiblingLanguageSubPath(
  subPath: string,
  wantLang: "VF" | "VOSTFR"
): string | null {
  const want = wantLang === "VF" ? "vf" : "vostfr";
  const parts = String(subPath || "")
    .split("/")
    .filter(Boolean);
  if (parts.length === 0) return null;
  const last = parts[parts.length - 1].toLowerCase();
  if (last === want) return null; // already the requested language
  if (last === "vf" || last === "vostfr" || last === "vost") {
    parts[parts.length - 1] = want;
    return parts.join("/");
  }
  // sub-path without language (e.g., "saison1"): direct descendant
  return parts.join("/") + "/" + want;
}

/**
 * Signature of a LIVE season page (vs 404 "Page introuvable" from the site).
 */
export function samaSeasonPageLooksReal(html: string): boolean {
  const h = String(html || "");
  if (!h) return false;
  if (/Page introuvable/i.test(h)) return false;
  return /lien:|epsJeton|panneauAnime/i.test(h);
}