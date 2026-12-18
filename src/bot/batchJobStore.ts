/**
 * Persistent batch download job store using JsonStore.
 *
 * Replaces the in-memory Map in batchDownloadManager with
 * atomic, debounced JSON persistence. Jobs survive process restarts.
 */

import { createMapStore } from "./utils/JsonStore.js";
import crypto from "crypto";

export interface BatchEpisodeItem {
  epNum: number;
  filename: string;
  status: "pending" | "downloading" | "completed" | "failed";
  progressPercent: number;
  sizeMB: number;
  downloadUrl?: string;
  error?: string;
}

export interface BatchDownloadJob {
  id: string;
  animeTitle: string;
  season: string;
  resolution: string;
  language: string;
  totalEpisodes: number;
  completedEpisodes: number;
  currentEpisode: number;
  progressPercent: number;
  status: "queued" | "downloading" | "packaging" | "completed" | "failed" | "cancelled";
  currentStatusText: string;
  episodes: BatchEpisodeItem[];
  zipDownloadUrl?: string;
  zipFilename?: string;
  zipSizeMB?: number;
  zipToken?: string;
  expiresAt?: number;
  ttlMinutes?: number;
  createdAt: number;
  updatedAt: number;
  error?: string;
  simulated?: boolean;
}

const STORE_NAME = "batch-jobs";
const MAX_JOBS = 50; // Keep more history than in-memory (was 15)
const JOB_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const jobStore = createMapStore<BatchDownloadJob>(STORE_NAME, {
  ttlMs: JOB_TTL_MS,
  debounceMs: 300, // Faster persistence for active jobs
});

/**
 * Creates a new tracked batch download job and persists it.
 */
export async function createBatchJob(params: {
  animeTitle: string;
  season: string;
  resolution?: string;
  language?: string;
  totalEpisodes: number;
  episodeNumbers?: number[];
}): Promise<BatchDownloadJob> {
  const id = "batch_" + crypto.randomBytes(8).toString("hex");
  const now = Date.now();
  const epNumbers = params.episodeNumbers || Array.from({ length: params.totalEpisodes }, (_, i) => i + 1);

  // Import formatting functions
  const { formatBatchEpisodeFilename } = await import("./services/batchZipManager.js");

  const episodes = epNumbers.map((epNum) => ({
    epNum,
    filename: formatBatchEpisodeFilename({
      title: params.animeTitle,
      season: params.season,
      episodeNumber: epNum,
      totalEpisodes: epNumbers.length,
      resolution: params.resolution || "720p",
      style: "full"
    }),
    status: "pending" as const,
    progressPercent: 0,
    sizeMB: 0,
  }));

  const job: BatchDownloadJob = {
    id,
    animeTitle: params.animeTitle,
    season: params.season,
    resolution: params.resolution || "720p",
    language: params.language || "VF",
    totalEpisodes: episodes.length,
    completedEpisodes: 0,
    currentEpisode: episodes[0]?.epNum || 1,
    progressPercent: 0,
    status: "queued",
    currentStatusText: `Queued ${episodes.length} episodes for batch download`,
    episodes,
    createdAt: now,
    updatedAt: now,
  };

  await jobStore.set(id, job);
  await pruneOldJobs();
  return job;
}

/**
 * Update episode progress inside a batch job.
 * Persists changes immediately (debounced).
 */
export async function updateEpisodeProgress(
  jobId: string,
  epNum: number,
  updates: Partial<BatchDownloadJob["episodes"][0]>
): Promise<void> {
  const job = await jobStore.get(jobId);
  if (!job) return;

  const ep = job.episodes.find((e) => e.epNum === epNum);
  if (ep) {
    Object.assign(ep, updates);
  }

  // Recalculate total job progress
  const completed = job.episodes.filter((e) => e.status === "completed").length;
  const totalEpProgress = job.episodes.reduce((sum, e) => sum + (e.progressPercent || 0), 0);
  job.completedEpisodes = completed;

  // 90% allocated to downloading, 10% allocated to packaging ZIP archive
  const dlProgress = Math.round((totalEpProgress / (job.totalEpisodes * 100)) * 90);
  if (job.status === "downloading" || job.status === "queued") {
    job.progressPercent = Math.min(90, dlProgress);
    job.currentEpisode = epNum;
  }
  job.updatedAt = Date.now();

  await jobStore.set(jobId, job);
}

/**
 * Update overall batch job status.
 */
export async function updateJobStatus(
  jobId: string,
  status: BatchDownloadJob["status"],
  statusText?: string,
  error?: string
): Promise<void> {
  const job = await jobStore.get(jobId);
  if (!job) return;

  job.status = status;
  if (statusText) job.currentStatusText = statusText;
  if (error) job.error = error;
  if (status === "packaging") {
    job.progressPercent = 92;
  }
  job.updatedAt = Date.now();

  // Terminal states release disk claim
  if (status === "completed" || status === "failed" || status === "cancelled") {
    const { releaseDiskClaim } = await import("./diskClaims.js");
    releaseDiskClaim(jobId);
  }

  await jobStore.set(jobId, job);
}

/**
 * Mark a batch job as fully completed with generated ZIP archive download link.
 */
export async function completeBatchJob(
  jobId: string,
  zipInfo: {
    zipDownloadUrl: string;
    zipFilename: string;
    zipSizeMB: number;
    zipToken: string;
    expiresAt: number;
  }
): Promise<void> {
  const job = await jobStore.get(jobId);
  if (!job) return;

  const { releaseDiskClaim } = await import("./diskClaims.js");
  releaseDiskClaim(jobId);

  job.status = "completed";
  job.progressPercent = 100;
  job.currentStatusText = `Batch download complete! ZIP Archive (${zipInfo.zipSizeMB} MB) is ready.`;
  job.zipDownloadUrl = zipInfo.zipDownloadUrl;
  job.zipFilename = zipInfo.zipFilename;
  job.zipSizeMB = zipInfo.zipSizeMB;
  job.zipToken = zipInfo.zipToken;
  job.expiresAt = zipInfo.expiresAt;
  job.ttlMinutes = 60;
  job.completedEpisodes = job.totalEpisodes;
  job.episodes.forEach((ep) => {
    ep.status = "completed";
    ep.progressPercent = 100;
  });
  job.updatedAt = Date.now();

  await jobStore.setSync(jobId, job); // Immediate write for completion
}

/**
 * Get active and recent batch download jobs.
 */
export async function getAllBatchJobs(): Promise<BatchDownloadJob[]> {
  const entries = await jobStore.entries();
  return entries
    .map(([, job]) => job)
    .sort((a, b) => b.createdAt - a.createdAt);
}

/**
 * Get a specific batch download job by ID.
 */
export async function getBatchJob(id: string): Promise<BatchDownloadJob | null> {
  const job = await jobStore.get(id);
  return job ?? null;
}

/**
 * Cancel a batch download job.
 */
export async function cancelBatchJob(id: string): Promise<boolean> {
  const job = await jobStore.get(id);
  if (!job) return false;

  const { releaseDiskClaim } = await import("./diskClaims.js");
  releaseDiskClaim(id);

  job.status = "cancelled";
  job.currentStatusText = "Batch download cancelled by user.";
  job.updatedAt = Date.now();

  await jobStore.setSync(id, job);
  return true;
}

/**
 * Retry a failed or incomplete batch download job.
 * Note: Real (non-simulated) jobs cannot be retried from panel - R11 honesty fix.
 */
export async function retryBatchJob(id: string): Promise<{ success: boolean; job?: BatchDownloadJob; error?: string }> {
  const job = await jobStore.get(id);
  if (!job) {
    return { success: false, error: "Batch job not found" };
  }

  // R11 honesty fix: real (WhatsApp-driven) jobs have no panel-side worker
  if (!job.simulated) {
    return {
      success: false,
      error: "Ce téléchargement a été lancé depuis WhatsApp : relance-le là-bas (`.a <titre> s1 <épisodes> r1`). Le panneau ne peut re-jouer que les jobs du simulateur."
    };
  }

  job.error = undefined;
  job.status = "downloading";
  job.currentStatusText = "Retrying batch download streams...";
  job.updatedAt = Date.now();

  const uncompleted = job.episodes.filter((e) => e.status !== "completed");
  if (uncompleted.length === 0) {
    job.status = "packaging";
    job.currentStatusText = `Re-packaging ${job.totalEpisodes} episodes into ZIP archive...`;
  } else {
    uncompleted.forEach((ep) => {
      ep.status = "downloading";
      ep.error = undefined;
      ep.progressPercent = Math.max(15, ep.progressPercent || 0);
    });
  }

  await jobStore.set(id, job);
  return { success: true, job };
}

/**
 * Retry an individual failed episode.
 */
export async function retryEpisode(jobId: string, epNum: number): Promise<{ success: boolean; job?: BatchDownloadJob; error?: string }> {
  const job = await jobStore.get(jobId);
  if (!job) {
    return { success: false, error: "Batch job not found" };
  }

  const ep = job.episodes.find((e) => e.epNum === epNum);
  if (!ep) {
    return { success: false, error: `Episode ${epNum} not found in batch job` };
  }

  // R11 honesty fix
  if (!job.simulated) {
    return {
      success: false,
      error: `L'épisode ${epNum} fait partie d'un téléchargement lancé depuis WhatsApp : relance la commande là-bas (\`.a <titre> s1 ${epNum} r1\`).`
    };
  }

  ep.status = "downloading";
  ep.error = undefined;
  ep.progressPercent = 25;
  job.updatedAt = Date.now();

  if (job.status === "failed") {
    const hasOtherFailed = job.episodes.some((e) => e.epNum !== epNum && e.status === "failed");
    if (!hasOtherFailed) {
      job.status = "downloading";
      job.error = undefined;
      job.currentStatusText = `Retrying Episode ${epNum}...`;
    }
  }

  await jobStore.set(jobId, job);
  return { success: true, job };
}

/**
 * Inject a simulated error for testing / demo.
 */
export async function injectSimulatedError(
  jobId: string,
  errorType: "network" | "episode",
  epNum?: number
): Promise<{ success: boolean; job?: BatchDownloadJob; error?: string }> {
  const job = await jobStore.get(jobId);
  if (!job) {
    return { success: false, error: "Batch job not found" };
  }

  if (errorType === "network") {
    job.status = "failed";
    job.error = "Connection reset by peer (HLS stream CDN timeout after 30s).";
    job.currentStatusText = "Network failure: Connection to streaming CDN timed out.";
    job.episodes.forEach((ep) => {
      if (ep.status === "downloading") {
        ep.status = "failed";
        ep.error = "Socket closed unexpectedly (EAI_AGAIN)";
      }
    });
  } else {
    const targetEp = epNum
      ? job.episodes.find((e) => e.epNum === epNum)
      : job.episodes.find((e) => e.status !== "completed") || job.episodes[0];
    if (targetEp) {
      targetEp.status = "failed";
      targetEp.error = "HTTP 403: Forbidden stream segment token expired.";
      job.currentStatusText = `Episode ${targetEp.epNum} encountered a stream download error.`;
    }
  }

  job.updatedAt = Date.now();
  await jobStore.setSync(jobId, job);
  return { success: true, job };
}

/**
 * Prune old jobs to prevent unbounded growth.
 */
async function pruneOldJobs(): Promise<void> {
  const entries = await jobStore.entries();
  if (entries.length > MAX_JOBS) {
    const sorted = entries.sort((a, b) => a[1].createdAt - b[1].createdAt);
    const toDelete = sorted.slice(0, entries.length - MAX_JOBS);
    for (const [k] of toDelete) {
      await jobStore.delete(k);
      const { releaseDiskClaim } = await import("./diskClaims.js");
      releaseDiskClaim(k);
    }
  }
}

/**
 * Flush all pending writes (call on shutdown).
 */
export async function flushJobStore(): Promise<void> {
  await jobStore.flush();
}

export default jobStore;