/**
 * Novabox Session Management
 *
 * Handles the AnimeSession state machine and session lifecycle.
 * Extracted from the monolith novabox.ts for better modularity.
 */

import type { AnimeSession, PolicySeason, SourceSearchResult } from "../types/index.js";
import type { LanguagePolicyResult } from "../../../services/animeSources.js";

/** Maximum number of concurrent active sessions. */
const MAX_ACTIVE_SESSIONS = 500;

/** Session timeout: 10 minutes (was 5, cut users mid-flow). */
const SESSION_TIMEOUT = 10 * 60 * 1000;

/** In-memory session store. */
const sessions = new Map<string, AnimeSession>();

/** Last VA search per user for .a vf/.a vostfr screen toggle without retyping. */
const lastVaSearches = new Map<string, { query: string; results: SourceSearchResult[]; ts: number }>();

/**
 * Clears a user's session and cancels its timeout.
 */
export function clearUserSession(sender: string): void {
  const session = sessions.get(sender);
  if (session) {
    clearTimeout(session.timer);
    sessions.delete(sender);
  }
}

/**
 * Sets a user's session with LRU eviction if at capacity.
 */
export function setUserSession(sender: string, session: AnimeSession): void {
  if (sessions.size >= MAX_ACTIVE_SESSIONS && !sessions.has(sender)) {
    const oldestKey = sessions.keys().next().value;
    if (oldestKey) clearUserSession(oldestKey);
  }
  sessions.set(sender, session);
}

/**
 * Gets a user's session if it exists and hasn't expired.
 */
export function getUserSession(sender: string): AnimeSession | undefined {
  const session = sessions.get(sender);
  if (!session) return undefined;

  // Check if session timer has expired (timer would have been cleared on timeout)
  // The timer itself handles expiration, so if we have a session, it's valid
  return session;
}

/**
 * Checks if a user has a pending language confirmation question.
 */
export function hasPendingLanguageConfirm(senderJid: string): boolean {
  const session = sessions.get(senderJid);
  return !!session?.pendingLanguageConfirm;
}

/**
 * Parses bare language answer (oui/non) without command prefix.
 * Shared between `.a oui` handler and DM routing in botEngine.
 */
export function bareLanguageAnswer(text: string): "oui" | "non" | null {
  const t = (text || "").trim().toLowerCase();
  if (t === "oui" || t === "ok" || t === "yes" || t === "go") return "oui";
  if (t === "non" || t === "annuler" || t === "cancel") return "non";
  return null;
}

/**
 * Remembers a VA search for screen toggling (.a vf / .a vostfr).
 * TTL = session timeout; in-memory (restart invalidates screens anyway).
 */
export function rememberVaSearch(sender: string, query: string, results: SourceSearchResult[]): void {
  if (!sender || !query || !results.length) return;
  lastVaSearches.set(sender, { query, results, ts: Date.now() });
  if (lastVaSearches.size > 100) {
    const cutoff = Date.now() - SESSION_TIMEOUT;
    for (const [k, v] of lastVaSearches) if (v.ts < cutoff) lastVaSearches.delete(k);
  }
}

/**
 * Gets the last VA search for a sender if not expired.
 */
export function getLastVaSearch(sender: string): { query: string; results: SourceSearchResult[] } | null {
  const last = lastVaSearches.get(sender);
  if (!last || Date.now() - last.ts > SESSION_TIMEOUT) return null;
  return last;
}

/**
 * Applies language policy to session's stored sourceSeasons and updates
 * seasons/languages/selectedLanguage — no network call.
 * Used by `.a vf` / `.a vostfr` and after fresh wiring.
 */
export async function applyPolicyToSession(
  session: AnimeSession,
  wantLang: "VF" | "VOSTFR"
): Promise<LanguagePolicyResult<PolicySeason>> {
  // Import locally to avoid circular dependency
  const { applyLanguagePolicy, languagesOf } = await import("../../../services/animeSources.js");

  const result = applyLanguagePolicy(session.sourceSeasons || [], wantLang, session.source);
  if (result.status === "ok") {
    session.seasons = result.seasons;
    session.languages = languagesOf(session.sourceSeasons || []);
    session.selectedLanguage = result.language;
  }
  return result;
}

/**
 * Gets all active sessions (for debugging/admin).
 */
export function getAllSessions(): Map<string, AnimeSession> {
  return sessions;
}

/**
 * Gets the count of active sessions.
 */
export function getSessionCount(): number {
  return sessions.size;
}