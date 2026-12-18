/**
 * Batch Download Manager - Persistent job tracking.
 *
 * Re-exports from batchJobStore (JsonStore-backed) for backward compatibility.
 * The in-memory Map has been replaced with atomic JSON persistence.
 */

import { createBatchJob, updateEpisodeProgress, updateJobStatus, completeBatchJob, getBatchJob } from "./batchJobStore.js";
import { BatchZipManager, formatBatchEpisodeFilename, padEpisodeNumber } from "./services/batchZipManager.js";
import fs from "fs";
import path from "path";
import os from "os";

export {
  BatchZipManager,
  formatBatchEpisodeFilename,
  padEpisodeNumber,
  sanitizeAndFormatEpisodeFilename,
  sanitizeFilename
} from "./services/batchZipManager.js";

export type {
  BatchEpisodeItem,
  BatchDownloadJob
} from "./batchJobStore.js";

export {
  createBatchJob,
  updateEpisodeProgress,
  updateJobStatus,
  completeBatchJob,
  getAllBatchJobs,
  getBatchJob,
  cancelBatchJob,
  retryBatchJob,
  retryEpisode,
  injectSimulatedError,
  flushJobStore
} from "./batchJobStore.js";

// Dashboard simulation timer (for testing the panel UI)
let activeSimulationTimer: NodeJS.Timeout | null = null;

/**
 * Creates a SIMULATED batch download job for dashboard testing.
 * This is NOT a real download — it animates progress in the panel to verify
 * the UI wiring (progress bars, episode list, ZIP generation, etc.).
 *
 * The simulation runs entirely in memory using the persistent batchJobStore.
 */
export function simulateBatchDownload(options?: {
  animeTitle?: string;
  season?: string;
  totalEpisodes?: number;
  resolution?: string;
  language?: string;
}): import("./batchJobStore.js").BatchDownloadJob {
  if (activeSimulationTimer) {
    clearInterval(activeSimulationTimer);
    activeSimulationTimer = null;
  }

  const animeTitle = options?.animeTitle || "Solo Leveling";
  const season = options?.season || "Saison 2";
  const totalEpisodes = options?.totalEpisodes || 5;
  const resolution = options?.resolution || "720p";
  const language = options?.language || "VF";

  const job = createBatchJob({
    animeTitle,
    season,
    totalEpisodes,
    resolution,
    language,
  });
  // @ts-ignore - simulated is a test-only flag
  job.simulated = true;

  job.status = "downloading";
  job.currentStatusText = `Initializing ${totalEpisodes} concurrent download streams...`;

  let currentStep = 0;

  activeSimulationTimer = setInterval(async () => {
    currentStep++;
    const currentJob = getBatchJob(job.id);
    if (!currentJob || currentJob.status === "cancelled") {
      if (activeSimulationTimer) clearInterval(activeSimulationTimer);
      return;
    }

    if (currentStep <= 18) {
      // Downloading concurrent episodes
      currentJob.status = "downloading";
      const baseProgress = (currentStep / 18) * 100;

      currentJob.episodes.forEach((ep, idx) => {
        // Stagger episode progress slightly for realistic concurrent streams
        const epOffset = (idx * 6);
        const epPct = Math.min(100, Math.max(0, Math.round(baseProgress * 1.1 - epOffset)));

        if (epPct >= 100) {
          ep.status = "completed";
          ep.progressPercent = 100;
          ep.sizeMB = 42.5 + (idx * 2.1);
        } else if (epPct > 0) {
          ep.status = "downloading";
          ep.progressPercent = epPct;
          ep.sizeMB = Number(((epPct / 100) * (42.5 + (idx * 2.1))).toFixed(1));
        } else {
          ep.status = "pending";
          ep.progressPercent = 0;
        }
      });

      const completedCount = currentJob.episodes.filter((e) => e.status === "completed").length;
      currentJob.completedEpisodes = completedCount;
      currentJob.progressPercent = Math.min(88, Math.round((currentStep / 18) * 88));
      currentJob.currentStatusText = `Downloading ${completedCount}/${totalEpisodes} episodes concurrently (${currentJob.progressPercent}%)`;
      currentJob.updatedAt = Date.now();
      updateEpisodeProgress(job.id, currentJob.episodes[0].epNum, currentJob.episodes[0]); // persist
    } else if (currentStep <= 22) {
      // Packaging ZIP archive stage
      currentJob.status = "packaging";
      currentJob.progressPercent = 88 + ((currentStep - 18) * 2.5);
      currentJob.currentStatusText = `📦 Compressing ${totalEpisodes} video files into ZIP archive...`;
      currentJob.episodes.forEach((ep) => {
        ep.status = "completed";
        ep.progressPercent = 100;
      });
      currentJob.completedEpisodes = totalEpisodes;
      currentJob.updatedAt = Date.now();
      updateEpisodeProgress(job.id, currentJob.episodes[0].epNum, currentJob.episodes[0]); // persist
    } else {
      // Complete! Generate a real downloadable ZIP file with sample contents for testing
      if (activeSimulationTimer) {
        clearInterval(activeSimulationTimer);
        activeSimulationTimer = null;
      }

      try {
        const dummyZipDir = path.join(os.tmpdir(), `batch_sim_${Date.now()}`);
        fs.mkdirSync(dummyZipDir, { recursive: true });

        const episodeInputs = [];
        for (let i = 1; i <= totalEpisodes; i++) {
          const epFile = path.join(dummyZipDir, `ep_${i}.mp4`);
          fs.writeFileSync(
            epFile,
            `Simulated video payload for ${animeTitle} S02E${padEpisodeNumber(i, 2)} (${resolution} ${language}).\nStream source validated & processed successfully.`,
            "utf-8"
          );
          episodeInputs.push({
            filePath: epFile,
            episodeNumber: i
          });
        }

        const zipResult = await BatchZipManager.packageEpisodes({
          episodes: episodeInputs,
          animeTitle,
          season,
          resolution,
          language,
          ttlMinutes: 60,
          cleanupSourceFiles: true,
          namingStyle: "simple",
          batchJobId: currentJob.id
        });

        try {
          fs.rmSync(dummyZipDir, { recursive: true, force: true });
        } catch {}

        if (zipResult.success) {
          completeBatchJob(currentJob.id, {
            zipDownloadUrl: zipResult.downloadUrl,
            zipFilename: zipResult.zipFilename,
            zipSizeMB: zipResult.sizeMB,
            zipToken: zipResult.token,
            expiresAt: zipResult.expiresAt,
          });
        }
      } catch (err: any) {
        console.error("Error finalizing simulated batch download:", err);
        currentJob.status = "completed";
        currentJob.progressPercent = 100;
        currentJob.currentStatusText = `Batch download complete! (Simulation fallback)`;
        currentJob.zipDownloadUrl = `/api/media/download/sample_zip_${job.id}`;
        currentJob.zipFilename = `${animeTitle}_Complete_${resolution}.zip`;
        currentJob.zipSizeMB = 214.8;
        currentJob.expiresAt = Date.now() + 60 * 60 * 1000;
        currentJob.ttlMinutes = 60;
        currentJob.updatedAt = Date.now();
      }
    }
  }, 1000).unref(); // unref so it doesn't keep process alive

  return job;
}