/**
 * Novabox Centralized Constants
 *
 * All configuration constants for the novabox system in one place.
 * Extracted from the monolith novabox.ts.
 */

// Session constants
export const MAX_ACTIVE_SESSIONS = 500;
export const SESSION_TIMEOUT = 10 * 60 * 1000; // 10 minutes

// Batch constants (configurable via env)
export const MAX_BATCH_EPISODES = Math.max(1, Number(process.env.NEBULA_NOVABOX_MAX_EPISODES || 12));
export const MAX_BATCH_TOTAL_MB = Math.max(1, Number(process.env.NEBULA_NOVABOX_MAX_BATCH_MB || 2048));
export const BATCH_ADVICE_THRESHOLD = Math.max(1, Number(process.env.NEBULA_NOVABOX_BATCH_ADVICE || 5));

// Language probe constants
export const SAMA_LANGUAGE_PROBE_CAP = 24;
export const SAMA_LANGUAGE_PROBE_PACING_MS = 350;
export const SAMA_LANGUAGE_PROBE_RETRY_DELAY_MS = 1200;

// Retry constants
export const SEARCH_RETRY_DELAY_MS = 1500;
export const SAMA_PAGE_RETRY_DELAY_MS = 1500;
export const SAMA_PAGE_TIMEOUT_MS = 12_000;

// File size constants
export const MIN_BATCH_ESTIMATE_MB = 50;
export const BATCH_ESTIMATE_MARGIN = 1.5;
export const DEFAULT_EPISODE_ESTIMATE_MB = 75;
export const MIN_FILE_SIZE_BYTES = 1000;

// Download constants
export const HLS_DOWNLOAD_TIMEOUT_MS = 240_000; // 4 minutes for full HLS
export const FFMPEG_TIMEOUT_MS = 25_000;
export const DOWNLOAD_CHUNK_TIMEOUT_MS = 10_000_000; // 10 seconds for RW timeout

// FFmpeg protocol whitelist for HLS
export const HLS_FFMPEG_PROTOCOL_WHITELIST = "file,crypto,data,https,tls,tcp,http";

// Mirror list constants
export const MAX_MIRROR_LISTS = 3;
export const MIRROR_LIST_IDS = [1, 2, 3];

// Claim stale threshold (12 hours)
export const CLAIM_STALE_MS = 12 * 60 * 60 * 1000;

// Default disk reserve (500 MB)
export const DEFAULT_MIN_FREE_DISK_MB = 500;