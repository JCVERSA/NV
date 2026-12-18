/**
 * Novabox Batch Module
 * Exports batch estimation and advice utilities.
 */

export {
  MAX_BATCH_EPISODES,
  MAX_BATCH_TOTAL_MB,
  BATCH_ADVICE_THRESHOLD,
  estimateBatchNeedMB,
  buildEpisodeFilename,
  isBatchConfirmAffirmative,
  isBatchConfirmNegative,
  buildBatchAdviceMessage,
  buildBatchLimitMessage,
} from "./BatchEstimator.js";