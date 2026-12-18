/**
 * Novabox Batch Estimator Module
 *
 * Handles batch size estimation, filename building, and batch advice messages.
 * Extracted from the monolith novabox.ts.
 */

import { sanitizeFilename } from "../../../services/batchZipManager.js";

/** Maximum episodes per batch request (configurable via NEBULA_NOVABOX_MAX_EPISODES). */
export const MAX_BATCH_EPISODES = Math.max(1, Number(process.env.NEBULA_NOVABOX_MAX_EPISODES || 12));

/** Maximum total MB per batch (configurable via NEBULA_NOVABOX_MAX_BATCH_MB). */
export const MAX_BATCH_TOTAL_MB = Math.max(1, Number(process.env.NEBULA_NOVABOX_MAX_BATCH_MB || 2048));

/** Threshold for batch advice message (configurable via NEBULA_NOVABOX_BATCH_ADVICE). */
export const BATCH_ADVICE_THRESHOLD = Math.max(1, Number(process.env.NEBULA_NOVABOX_BATCH_ADVICE || 5));

/**
 * Estimates disk space needed for a batch download.
 * Formula: perEpisodeMB × episodes × 1.5 (margin for TS, MP4, ZIP staging),
 * clamped to MAX_BATCH_TOTAL_MB, floored at 50 MB.
 */
export function estimateBatchNeedMB(perEpisodeMB: number, episodes: number): number {
  const per = Math.max(1, Number(perEpisodeMB) || 75);
  const count = Math.max(1, Number(episodes) || 1);
  return Math.min(MAX_BATCH_TOTAL_MB, Math.max(50, Math.ceil(per * count * 1.5)));
}

/**
 * Builds a sanitized episode filename from components.
 * Segment-by-segment construction avoids the bug where
 * `replace("_480P_", "_1080P_")` would mutate the title if it contained "_480P_".
 */
export function buildEpisodeFilename(
  animeClean: string,
  lang: string,
  res: string,
  formattedSeason: string,
  formattedEpisode: string
): string {
  return sanitizeFilename(`${animeClean}_${lang}_${res}_${formattedSeason}_${formattedEpisode}`) + ".mp4";
}

/**
 * Checks if a word affirms batch confirmation (go, ok, oui, tout, force, vas-y, allume).
 */
export function isBatchConfirmAffirmative(word: string): boolean {
  return /^(?:go+|ok|oui|tout|force|vas-?y|allume)$/i.test(word.trim());
}

/**
 * Checks if a word negates batch confirmation (non, no, annule, stop, cancel).
 */
export function isBatchConfirmNegative(word: string): boolean {
  return /^(?:non|no|annule[rz]?|stop|cancel)$/i.test(word.trim());
}

/**
 * Builds the batch advice message for large episode counts.
 * Warns about partial failure risk and suggests 5 episodes at a time.
 */
export function buildBatchAdviceMessage(count: number): string {
  return (
    `⚠️ *Gros lot : ${count} épisodes d'un coup.*\n\n` +
    `Plus le lot est gros, plus certains téléchargements risquent d'échouer (ou que seulement une partie aboutisse).\n\n` +
    `✅ *Le plus fiable : 5 épisodes à la fois* — ex. \`1-5\`, puis \`6-10\`, puis la suite.\n\n` +
    `👉 Réponds *go* pour lancer les ${count} quand même, ou *non* pour annuler.`
  );
}

/**
 * Builds the hard limit message when episode count exceeds MAX_BATCH_EPISODES.
 */
export function buildBatchLimitMessage(count: number, max: number = MAX_BATCH_EPISODES): string {
  return (
    `⚠️ *Trop d'épisodes d'un coup (${count}).*\n\n` +
    `La limite est de *${max} épisodes par demande* — découpe en plusieurs fois (ex. épisodes 1 à 5, puis 6 à 10 : c'est encore plus fiable).`
  );
}