/**
 * Novabox Main Entry Point
 *
 * Re-exports all modules for backward compatibility.
 * The original novabox.ts is now split into focused modules.
 */

// Types
export * from "./types/index.js";

// Session management
export * from "./session/index.js";

// Search
export * from "./search/index.js";

// Seasons
export * from "./seasons/index.js";

// Episodes
export * from "./episodes/index.js";

// Batch
export * from "./batch/index.js";

// Utils
export * from "./utils/index.js";

// Re-export key functions that were at the top level of novabox.ts
export { clearUserSession, setUserSession, hasPendingLanguageConfirm, bareLanguageAnswer } from "./session/index.js";
export { parseLeadingSourceFlag, searchAnime } from "./search/index.js";
export { parseSeasons, enrichSamaSeasons, sortVfEntriesBySeason } from "./seasons/index.js";
export { parseEpisodes, parseEpisodesDetailed, splitMirrorsByLanguage, fillVoiranimePlayers, fillJetanimesPlayers, voiranimeSelectableEpisodes } from "./episodes/index.js";
export { estimateBatchNeedMB, buildEpisodeFilename, isBatchConfirmAffirmative, isBatchConfirmNegative, buildBatchAdviceMessage, buildBatchLimitMessage, MAX_BATCH_EPISODES, MAX_BATCH_TOTAL_MB, BATCH_ADVICE_THRESHOLD } from "./batch/index.js";

// Re-export from services for backward compatibility
export { foldTitleDiacritics } from "../../services/animeSources.js";