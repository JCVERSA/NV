/**
 * Novabox Session Module
 * Exports session management utilities.
 */

export {
  clearUserSession,
  setUserSession,
  getUserSession,
  hasPendingLanguageConfirm,
  bareLanguageAnswer,
  rememberVaSearch,
  getLastVaSearch,
  applyPolicyToSession,
  getAllSessions,
  getSessionCount,
} from "./AnimeSession.js";

export type { AnimeSession, PolicySeason, SourceSearchResult } from "../types/index.js";