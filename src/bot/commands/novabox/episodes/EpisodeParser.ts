/**
 * Novabox Episode Parser Module
 *
 * Parses episode lists from catalog pages and splits mirrors by language.
 * Extracted from the monolith novabox.ts.
 */

import { isNakanimeUrl, nakanimeEpisodePlayers, nakanimeEpisodePlayersDetailed } from "../../../services/nakanimeClient.js";
import { parseSamaSeasonRefs, resolveSamaLienRefs } from "../../../services/samaEpisodes.js";
import { getSamaPageWithRetry } from "../search/AnimeSearch.js";
import { isPublicFetchTarget } from "../seasons/SeasonParser.js";
import { animeProxyOptions } from "../../../services/scrapingProxy.js";
import axios from "axios";

/**
 * Parses episode lists from a season page (anime-sama) or nakanime.
 * Returns Record<listId, string[]> where listId is the mirror list number.
 */
export async function parseEpisodes(jsUrl: string): Promise<Record<number, string[]>> {
  if (isNakanimeUrl(jsUrl)) {
    return nakanimeEpisodePlayers(jsUrl.replace(/episodes\.js$/, "").replace(/\/$/, ""));
  }

  // 9.20: episodes.js is DEAD (404). Season page carries lists + epsJeton,
  // resolved via /api/lien.php — token timestamped, so page and resolution
  // in same pass. Lists format unchanged: one list per host, one entry per episode.
  const samaSeasonUrl = jsUrl.replace(/episodes\.js.*$/, "");
  try {
    if (await isPublicFetchTarget(samaSeasonUrl, "season page")) {
      const html = await getSamaPageWithRetry(samaSeasonUrl);
      const refs = parseSamaSeasonRefs(html);
      if (refs) return await resolveSamaLienRefs(samaSeasonUrl, refs);
      // Silent page (no token/refs) -> historical episodes.js fallback.
    }
  } catch (e) {
    // 9.40: page UNAVAILABLE (network/HTTP, even after retry) —
    // NO LONGER trying episodes.js: dead endpoint (9.20, 404 then, 403 since)
    // that only added a request, delay, and log noise. Honest response: no lists.
    console.log(`[NOVABOX] page saison (episodes 9.20) indisponible : ${e instanceof Error ? e.message : e}`);
    return {};
  }

  if (!(await isPublicFetchTarget(jsUrl, "episode list"))) return {};

  try {
    const res = await axios.get(jsUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
      },
      timeout: 8000,
      ...animeProxyOptions()
    });

    const jsContent = res.data;
    const regex = /(?:var|\/\/var|\/\/\/var)\s+eps(\d+)\s*=\s*\[([\s\S]*?)\]\s*;/gi;
    let match;
    const episodeLists: Record<number, string[]> = {};

    while ((match = regex.exec(jsContent)) !== null) {
      const listId = parseInt(match[1]);
      const arrayStr = match[2];

      const urlRegex = /'([^']+)'|"([^"]+)"/g;
      let urlMatch;
      const urls: string[] = [];
      while ((urlMatch = urlRegex.exec(arrayStr)) !== null) {
        urls.push(urlMatch[1] || urlMatch[2]);
      }
      if (urls.length > 0) {
        episodeLists[listId] = urls;
      }
    }

    return episodeLists;
  } catch (e) {
    // episodes.js 404 (new site): already covered by season page path;
    // here we honestly return "no lists" rather than crashing the wiring.
    console.log(`[NOVABOX] episodes.js indisponible : ${e instanceof Error ? e.message : e}`);
    return {};
  }
}

/**
 * Parses episode lists with per-list language labels (nakanime only).
 * anime-sama lists carry no language — the season URL already encodes it.
 */
export async function parseEpisodesDetailed(
  jsUrl: string
): Promise<{ lists: Record<number, string[]>; labels: Record<number, { host: string; language: string }> }> {
  if (isNakanimeUrl(jsUrl)) {
    return nakanimeEpisodePlayersDetailed(
      jsUrl
        .replace(/episodes\.js$/, "")
        .replace(/\/$/, "")
    );
  }
  const lists = await parseEpisodes(jsUrl);
  return { lists, labels: {} };
}

/**
 * True when a nakanime player-list language label means French dub.
 */
export function isNakanimeVfLabel(language: string): boolean {
  const l = (language || "").toUpperCase().replace(/\s+/g, "");
  return l.includes("VF") && !l.includes("VOSTFR") && !l.includes("VOST");
}

/**
 * Splits an episode's mirror URLs into language tiers.
 * `primary` matches the requested language (VF-by-default policy),
 * `secondary` holds the rest as download fallback.
 * Lists without labels (anime-sama) all go to primary.
 */
export function splitMirrorsByLanguage(
  episodes: Record<number, string[]> | undefined,
  labels: Record<number, { host: string; language: string }> | undefined,
  epIndex: number,
  language: string
): { primary: string[]; secondary: string[] } {
  const primary: string[] = [];
  const secondary: string[] = [];
  const wantVf = (language || "").toUpperCase() === "VF";
  const hasLabels = !!labels && Object.keys(labels).length > 0;

  for (const listId of Object.keys(episodes || {}).map(Number).sort((a, b) => a - b)) {
    const url = episodes?.[listId]?.[epIndex];
    if (!url) continue;
    const listIsVf = hasLabels ? isNakanimeVfLabel(labels![listId]?.language || "") : false;
    const bucket = listIsVf === wantVf || !hasLabels ? primary : secondary;
    if (!bucket.includes(url)) bucket.push(url);
  }

  if (primary.length === 0) return { primary: secondary, secondary: [] };
  return { primary, secondary };
}

/**
 * Fills voiranime player URLs for requested episode indices.
 * DLE: API serves ALL mirrors at once — fills up to 3 lists (vidzy, luluvid, etc.)
 * for download engine redundancy (previously only 1 mirror).
 */
export async function fillVoiranimePlayers(
  session: { episodes?: Record<number, string[]>; episodeListLabels?: Record<number, { host: string; language: string }>; voiranimeEpisodes?: any[]; voiranimeAnimeUrl?: string; selectedLanguage?: string },
  indices: number[]
): Promise<void> {
  if (!session.voiranimeEpisodes || !session.voiranimeAnimeUrl) return;
  const lists: Record<number, string[]> = session.episodes || { 1: new Array(session.voiranimeEpisodes.length).fill("") };
  const labels = session.episodeListLabels || {};

  const MIRROR_LISTS = [1, 2, 3];
  for (const k of MIRROR_LISTS) {
    lists[k] = lists[k] && lists[k].length === session.voiranimeEpisodes.length
      ? lists[k]
      : new Array(session.voiranimeEpisodes.length).fill("");
  }

  try {
    const { voiranimeEpisodeMirrors } = await import("../../../services/voiranimeClient.js");
    for (const idx of indices) {
      const ep = session.voiranimeEpisodes[idx];
      if (!ep) continue;
      const mirrors = await voiranimeEpisodeMirrors(ep.url);
      MIRROR_LISTS.forEach((k, i) => {
        const url = mirrors[i];
        if (url) lists[k][idx] = url;
      });
    }
  } catch {}

  // 8.78 (bug isVf): the "VF by construction" label lied for VOSTFR season —
  // splitMirrorsByLanguage then threw the only real va mirror into secondary.
  // The wired season carries its REAL language (policy 8.69).
  for (const k of MIRROR_LISTS) {
    if ((lists[k] || []).some(Boolean)) {
      const first = (lists[k] || []).find(Boolean) || "";
      let host = "miroir"; // neutral (8.42: never private source name)
      try {
        host = new URL(first).hostname;
      } catch {}
      labels[k] = { host, language: session.selectedLanguage || "VF" };
    }
  }
  session.episodes = lists;
  session.episodeListLabels = labels;
}

/**
 * Fills jetanimes player URLs for requested episode indices (lazy resolution).
 * Each reader slot (1..3) becomes a mirror list — episodes without that slot stay empty.
 * All lists carry the season's REAL wired language (8.78).
 */
export async function fillJetanimesPlayers(
  session: { episodes?: Record<number, string[]>; episodeListLabels?: Record<number, { host: string; language: string }>; jetanimesEpisodes?: any[]; selectedLanguage?: string },
  indices: number[]
): Promise<void> {
  if (!session.jetanimesEpisodes) return;
  const total = session.jetanimesEpisodes.length;
  const lists: Record<number, string[]> =
    session.episodes && Object.keys(session.episodes).length > 0 ? session.episodes : { 1: new Array(total).fill("") };
  const labels = session.episodeListLabels || {};
  let firstHost = "jetanimes";

  try {
    const { jetanimesEpisodePlayers } = await import("../../../services/jetanimesClient.js");
    for (const idx of indices) {
      const ep = session.jetanimesEpisodes[idx];
      if (!ep) continue;
      const players = await jetanimesEpisodePlayers(ep.url);
      players.forEach((player, slot) => {
        const listId = slot + 1;
        if (!lists[listId]) lists[listId] = new Array(total).fill("");
        lists[listId][idx] = player;
        if (slot === 0) {
          try {
            firstHost = new URL(player).hostname;
          } catch {}
        }
      });
    }
  } catch {}

  for (const key of Object.keys(lists).map(Number)) {
    if ((lists[key] || []).some(Boolean)) {
      labels[key] = { host: key === 1 ? firstHost : `lecteur ${key}`, language: session.selectedLanguage || "VOSTFR" };
    }
  }
  session.episodes = lists;
  session.episodeListLabels = labels;
}

/**
 * Filters voiranime episodes to selectable ones (numbered > 0).
 * Films/OAVs have n=0 — if no numbered episodes exist, keep all (single film entry).
 */
export function voiranimeSelectableEpisodes(all: any[]): any[] {
  const numbered = all.filter((e) => e.n > 0);
  return numbered.length > 0 ? numbered : all;
}