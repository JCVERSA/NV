/**
 * EpisodePipeline — Extracted core episode download logic from runNvEpisode.
 *
 * Single-responsibility class for downloading one episode with:
 * - Cache lookup (mediaReuseStore)
 * - Mirror tiering (language-aware split)
 * - Quality honesty (ffprobe verification)
 * - Temp download registration (with noCopy fallback)
 * - Progress callbacks
 *
 * This replaces the 370-line runNvEpisode function with a testable, reusable class.
 */

import fs from "fs";
import os from "os";
import path from "path";
import {
  downloadWithAllMirrorsFallback,
  executeDirectOrFfmpegDownload,
  isVoeStyleUrl,
  resolveCanonicalQualityTrack,
} from "./bot/services/animeStreamExtractor.js";
import { probeVideoInfo } from "./bot/services/mediaToolkit.js";
import {
  animeReuseKey,
  lookupMediaReuse,
  storeMediaReuse,
} from "./bot/services/mediaReuseStore.js";
import { fastLaneMismatch } from "./bot/services/batchRecap.js";
import { splitMirrorsByLanguage } from "./pipeline.js";
import { nvEpisodeFilename } from "./pipeline.js";
import { updateEpisodeProgress } from "./bot/batchDownloadManager.js";
import { registerTempDownload, wouldExceedTempQuota } from "./bot/tempDownloadManager.js";

export type EpisodeOutcome =
  | {
      kind: "link";
      epNum: number;
      filename: string;
      downloadUrl: string;
      sizeMB: number;
      expiresAt: number;
      fromCache: boolean;
      honestLabel?: string;
    }
  | { kind: "fail"; epNum: number; error: string }
  | { kind: "deferred"; epNum: number; reason: string };

export interface PipelineParams {
  animeTitle: string;
  seasonTag: string;
  lang: string;
  resolution: string;
  episodeNumbers: number[];
  episodes: Record<number, string[]>;
  labels?: Record<number, { host: string; language: string }>;
  ownerTgId?: number;
  refererHint?: string;
}

export interface PipelineDeps {
  download?: (
    mirrors: string[],
    resolution: string,
    localPath: string,
    timeoutMs: number,
    onProgress: (pct: number) => void,
  ) => Promise<{ success: boolean; hostName: string }>;
  probe?: (filePath: string) => Promise<{ height: number | null }>;
  onProgress?: (epNum: number, pct: number) => void;
  onLog?: (message: string) => void;
}

const DEFAULT_TIMEOUT_MS = 240_000;
const MIN_FILE_SIZE = 1000;

function qualityRankOf(label: string): number {
  const m = /(\d{3,4})/.exec(String(label || ""));
  return m ? parseInt(m[1], 10) : 0;
}

function honestQualityLabel(requestedRes: string, realHeight: number | null): string | null {
  const wanted = /480/.test(requestedRes || "")
    ? 480
    : /720/.test(requestedRes || "")
      ? 720
      : /1080/.test(requestedRes || "")
        ? 1080
        : /360/.test(requestedRes || "")
          ? 360
          : 480;
  const h = Math.floor(Number(realHeight) || 0);
  if (h <= 0) return null;
  const palier = h >= 1000 ? 1080 : h >= 700 ? 720 : h >= 430 ? 480 : h >= 340 ? 360 : null;
  if (palier == null || palier === wanted) return null;
  return `${palier}P`;
}

export class EpisodePipeline {
  private params: PipelineParams;
  private jobId: string;
  private deps: Required<PipelineDeps>;

  constructor(params: PipelineParams, jobId: string, deps: PipelineDeps = {}) {
    this.params = params;
    this.jobId = jobId;
    this.deps = {
      download: deps.download ?? downloadWithAllMirrorsFallback,
      probe: deps.probe ?? probeVideoInfo,
      onProgress: deps.onProgress ?? (() => {}),
      onLog: deps.onLog ?? ((msg: string) => console.log(`[EpisodePipeline] ${msg}`)),
    };
  }

  private log(msg: string): void {
    this.deps.onLog(msg);
  }

  /** Execute the pipeline for a single episode. */
  async run(epNum: number): Promise<EpisodeOutcome> {
    const epIndex = epNum - 1;
    const { animeTitle, seasonTag, lang, resolution } = this.params;

    // 1. Check reuse cache (hard link, instant delivery)
    const reuseKey = animeReuseKey(animeTitle, seasonTag, epNum, lang, resolution);
    try {
      const cached = lookupMediaReuse(reuseKey);
      if (cached) {
        const cacheOutcome = await this.tryServeFromCache(cached, reuseKey, epNum, resolution);
        if (cacheOutcome) return cacheOutcome;
        // Cache was rejected (quality too high) → fall through to download
      }
    } catch (e) {
      this.log(`cache lookup failed for E${String(epNum).padStart(2, "0")}: ${String(e).slice(0, 100)} — proceeding to download`);
    }

    // 2. Download from mirrors
    const downloadOutcome = await this.downloadEpisode(epNum, epIndex, resolution);
    if (downloadOutcome) return downloadOutcome;

    // 3. All mirrors failed
    return { kind: "fail", epNum, error: "All mirrors exhausted" };
  }

  /** Try to serve episode from reuse cache. Returns outcome if served, null if cache rejected. */
  private async tryServeFromCache(
    cached: { filePath: string; bytes: number },
    reuseKey: string,
    epNum: number,
    requestedRes: string
  ): Promise<EpisodeOutcome | null> {
    const { animeTitle, seasonTag, lang } = this.params;
    const probe = this.deps.probe;

    // Verify cached file quality honesty
    let realCache: string | null = null;
    try {
      const probedCache = await probe(cached.filePath);
      realCache = honestQualityLabel(requestedRes, probedCache.height) ?? fastLaneMismatch(requestedRes, cached.bytes, probedCache.height);
    } catch (e) {
      this.log(`cache probe failed for E${String(epNum).padStart(2, "0")}: ${String(e).slice(0, 120)} — proceeding without cache honesty check`);
    }

    // Reject cache if it's HIGHER quality than requested (720P requested, 1080P stored)
    if (realCache && qualityRankOf(realCache) > qualityRankOf(requestedRes)) {
      this.log(`cache ${requestedRes} rejected for E${String(epNum).padStart(2, "0")}: real file is ${realCache} — re-downloading requested quality`);
      return null;
    }

    let filename = nvEpisodeFilename(animeTitle, lang, requestedRes, seasonTag, epNum);
    let honestLabel: string | undefined;
    if (realCache) {
      filename = nvEpisodeFilename(animeTitle, lang, realCache, seasonTag, epNum);
      honestLabel = realCache;
    }

    const rec = registerTempDownload(cached.filePath, filename, {
      noCopy: true,
      jobId: this.jobId,
      ownerTgId: this.params.ownerTgId,
    });

    await updateEpisodeProgress(this.jobId, epNum, {
      status: "completed",
      progressPercent: 100,
      sizeMB: rec.sizeMB,
      downloadUrl: rec.downloadUrl,
    });

    return {
      kind: "link",
      epNum,
      filename,
      downloadUrl: rec.downloadUrl,
      sizeMB: rec.sizeMB,
      expiresAt: rec.expiresAt,
      fromCache: true,
      honestLabel,
    };
  }

  /** Download episode from mirror tiers with quality resolution. */
  private async downloadEpisode(epNum: number, epIndex: number, resolution: string): Promise<EpisodeOutcome | null> {
    const { animeTitle, seasonTag, lang, episodes, labels, refererHint } = this.params;

    await updateEpisodeProgress(this.jobId, epNum, { status: "downloading", progressPercent: 35 });

    const filename = nvEpisodeFilename(animeTitle, lang, resolution, seasonTag, epNum);
    const localPath = path.join(os.tmpdir(), `nv_${Date.now()}_${epNum}_${filename}`);

    const resolveOpts = refererHint ? { refererHint } : {};
    const { primary, secondary } = splitMirrorsByLanguage(episodes, labels, epIndex, lang);

    let success = false;
    let lastError = "Stream unavailable";
    let finalFilename = filename;
    let honestLabel: string | undefined;
    let downloadedBytes = 0;

    for (const tier of [primary, secondary]) {
      if (success || tier.length === 0) continue;

      // 720P: try VOE mirrors FIRST (exact file_tag label)
      if (/^720P$/i.test(resolution)) {
        const voeOutcome = await this.tryVoeMirrors(tier, resolution, localPath, epNum, resolveOpts);
        if (voeOutcome) {
          success = true;
          lastError = "";
          downloadedBytes = fs.statSync(localPath).size;
          break;
        }
      }

      // Canonical quality track (exact label match)
      const canonicalOutcome = await this.tryCanonicalTrack(tier, resolution, localPath, epNum, resolveOpts);
      if (canonicalOutcome) {
        success = true;
        lastError = "";
        downloadedBytes = fs.statSync(localPath).size;
        break;
      }

      // 720P fallback chain: 720 → 480 → 1080 (approximation as last resort)
      if (!success && /^720P$/i.test(resolution)) {
        const fallbackOutcome = await this.try720FallbackChain(tier, localPath, epNum, resolveOpts);
        if (fallbackOutcome) {
          success = true;
          lastError = "";
          downloadedBytes = fs.statSync(localPath).size;
          break;
        }
      }

      // Final fallback: downloadWithAllMirrorsFallback (original behavior)
      const fallbackOutcome = await this.tryFallbackDownload(tier, resolution, localPath, epNum);
      if (fallbackOutcome.success) {
        success = true;
        lastError = "";
        downloadedBytes = fs.statSync(localPath).size;
        break;
      }
      if (fallbackOutcome.error) {
        lastError = fallbackOutcome.error;
      }
    }

    if (!success) {
      if (fs.existsSync(localPath)) {
        try {
          fs.unlinkSync(localPath);
        } catch (e) {
          this.log(`failed to cleanup partial download for E${String(epNum).padStart(2, "0")}: ${String(e).slice(0, 100)}`);
        }
      }
      await updateEpisodeProgress(this.jobId, epNum, { status: "failed", progressPercent: 0, error: lastError });
      return { kind: "fail", epNum, error: lastError };
    }

    // Quality honesty check on downloaded file
    const honestyResult = await this.verifyAndFixQuality(localPath, resolution, animeTitle, lang, seasonTag, epNum);
    finalFilename = honestyResult.filename;
    honestLabel = honestyResult.honestLabel;

    // Store in reuse cache (physical link)
    const reuseKey = animeReuseKey(animeTitle, seasonTag, epNum, lang, resolution);
    try {
      storeMediaReuse(reuseKey, localPath, finalFilename);
    } catch (e) {
      this.log(`storeMediaReuse failed for ${reuseKey}: ${String(e).slice(0, 100)} — cache not updated`);
    }

    // Also store under real quality if different
    if (honestLabel) {
      try {
        storeMediaReuse(
          animeReuseKey(animeTitle, seasonTag, epNum, lang, honestLabel),
          localPath,
          finalFilename,
        );
      } catch (e) {
        this.log(`storeMediaReuse (honestLabel) failed for ${honestLabel}: ${String(e).slice(0, 100)}`);
      }
    }

    // Register in temp download manager (with noCopy fallback if quota exceeded)
    const episodeBytes = downloadedBytes || fs.statSync(localPath).size;
    let tempDownload: Awaited<ReturnType<typeof registerTempDownload>> | null = null;

    if (wouldExceedTempQuota(episodeBytes)) {
      const cachedNow = lookupMediaReuse(reuseKey);
      if (cachedNow) {
        try {
          tempDownload = registerTempDownload(cachedNow.filePath, finalFilename, {
            noCopy: true,
            jobId: this.jobId,
            ownerTgId: this.params.ownerTgId,
          });
          this.log(`🗄️ Coffre plein — ép. ${epNum} servi sans copie depuis le cache.`);
        } catch (e) {
          this.log(`registerTempDownload (noCopy) failed: ${String(e).slice(0, 100)} — will try moveFile`);
        }
      }
    }

    if (!tempDownload) {
      try {
        tempDownload = registerTempDownload(localPath, finalFilename, {
          moveFile: true,
          jobId: this.jobId,
          ownerTgId: this.params.ownerTgId,
        });
      } catch (err: any) {
        if (fs.existsSync(localPath)) {
          try {
            fs.unlinkSync(localPath);
          } catch (e) {
            this.log(`failed to cleanup staging file after deferred: ${String(e).slice(0, 100)}`);
          }
        }
        return { kind: "deferred", epNum, reason: String(err?.message || err) };
      }
    }

    await updateEpisodeProgress(this.jobId, epNum, {
      status: "completed",
      progressPercent: 100,
      sizeMB: tempDownload.sizeMB,
      downloadUrl: tempDownload.downloadUrl,
    });

    return {
      kind: "link",
      epNum,
      filename: finalFilename,
      downloadUrl: tempDownload.downloadUrl,
      sizeMB: tempDownload.sizeMB,
      expiresAt: tempDownload.expiresAt,
      fromCache: false,
      honestLabel,
    };
  }

  /** Try VOE mirrors for 720P (exact file_tag label required). */
  private async tryVoeMirrors(
    tier: string[],
    resolution: string,
    localPath: string,
    epNum: number,
    resolveOpts: { refererHint?: string }
  ): Promise<boolean> {
    const { onLog, onProgress } = this.deps;
    const voeOnly = tier.filter((u) => isVoeStyleUrl(u));
    if (voeOnly.length === 0) {
      onLog(`${resolution}: no VOE mirrors in tier (${tier.length} total)`);
      return false;
    }

    try {
      const voeTrack = await resolveCanonicalQualityTrack(voeOnly, resolution, undefined, {
        ...resolveOpts,
        requireRealLabel: true,
      });
      if (voeTrack?.url && voeTrack.exact) {
        const ok = await executeDirectOrFfmpegDownload(
          { url: voeTrack.url, headers: voeTrack.headers ?? {} },
          localPath,
          DEFAULT_TIMEOUT_MS,
          (pct) => onProgress(epNum, pct),
        );
        if (ok && fs.existsSync(localPath) && fs.statSync(localPath).size > MIN_FILE_SIZE) {
          onLog(`piste ${resolution} VOE: étiquette exacte (file_tag) via ${voeTrack.mirror}`);
          return true;
        }
        onLog(`${resolution} VOE: download failed via ${voeTrack.mirror} — continuing`);
      } else if (voeTrack?.url) {
        onLog(`${resolution} VOE: no exact label (found ${voeTrack.label}) — continuing`);
      } else {
        onLog(`${resolution} VOE: no track extracted (${voeOnly.length} VOE mirrors)`);
      }
    } catch (e) {
      onLog(`${resolution} VOE: probe failed (${String(e).slice(0, 100)}) — continuing`);
    }
    return false;
  }

  /** Try canonical quality track (exact label match). */
  private async tryCanonicalTrack(
    tier: string[],
    resolution: string,
    localPath: string,
    epNum: number,
    resolveOpts: { refererHint?: string }
  ): Promise<boolean> {
    const { onLog, onProgress } = this.deps;
    const is720 = /^720P$/i.test(resolution);

    try {
      const canonicalOpts = is720 ? { ...resolveOpts, requireRealLabel: true } : resolveOpts;
      const canonical = await resolveCanonicalQualityTrack(tier, resolution, undefined, canonicalOpts);
      if (canonical?.url) {
        if (!is720 || canonical.exact) {
          const ok = await executeDirectOrFfmpegDownload(
            { url: canonical.url, headers: canonical.headers ?? {} },
            localPath,
            DEFAULT_TIMEOUT_MS,
            (pct) => onProgress(epNum, pct),
          );
          if (ok && fs.existsSync(localPath) && fs.statSync(localPath).size > MIN_FILE_SIZE) {
            onLog(`piste exacte ${resolution}: ${canonical.exact ? "exact label" : `best approx (${canonical.label})`} via ${canonical.mirror}`);
            return true;
          }
        } else {
          onLog(`${resolution}: no exact label on mirrors (approx ${canonical.label} available) — will try in fallback chain`);
        }
      }
    } catch (e) {
      onLog(`${resolution}: canonical probe failed (${String(e).slice(0, 100)}) — continuing`);
    }
    return false;
  }

  /** 720P fallback chain: 720 → 480 exact → 1080 approx. */
  private async try720FallbackChain(
    tier: string[],
    localPath: string,
    epNum: number,
    resolveOpts: { refererHint?: string }
  ): Promise<boolean> {
    const { onLog, onProgress } = this.deps;

    // Try 480P exact
    try {
      const alt480 = await resolveCanonicalQualityTrack(tier, "480P", undefined, resolveOpts);
      if (alt480?.url && alt480.exact) {
        const ok = await executeDirectOrFfmpegDownload(
          { url: alt480.url, headers: alt480.headers ?? {} },
          localPath,
          DEFAULT_TIMEOUT_MS,
          (pct) => onProgress(epNum, pct),
        );
        if (ok && fs.existsSync(localPath) && fs.statSync(localPath).size > MIN_FILE_SIZE) {
          onLog(`720P unavailable → 480P served (chain 720→480→1080) via ${alt480.mirror}`);
          return true;
        }
      }
    } catch (e) {
      onLog(`480P fallback: probe failed (${String(e).slice(0, 100)})`);
    }

    // Try 1080P approximation as last resort in the controlled chain
    try {
      const alt1080 = await resolveCanonicalQualityTrack(tier, "1080P", undefined, {
        ...resolveOpts,
        requireRealLabel: false, // Allow approximation for final fallback
      });
      if (alt1080?.url) {
        const ok = await executeDirectOrFfmpegDownload(
          { url: alt1080.url, headers: alt1080.headers ?? {} },
          localPath,
          DEFAULT_TIMEOUT_MS,
          (pct) => onProgress(epNum, pct),
        );
        if (ok && fs.existsSync(localPath) && fs.statSync(localPath).size > MIN_FILE_SIZE) {
          onLog(`720P unavailable → 1080P approx served (chain 720→480→1080) via ${alt1080.mirror}`);
          return true;
        }
      }
    } catch (e) {
      onLog(`1080P approx fallback: probe failed (${String(e).slice(0, 100)})`);
    }

    return false;
  }

  /** Final fallback: downloadWithAllMirrorsFallback (original novabox behavior). */
  private async tryFallbackDownload(
    tier: string[],
    resolution: string,
    localPath: string,
    epNum: number
  ): Promise<{ success: boolean; error?: string }> {
    const { download, onProgress, onLog } = this.deps;
    try {
      const result = await download(tier, resolution, localPath, DEFAULT_TIMEOUT_MS, (pct) =>
        onProgress(epNum, pct),
      );
      if (result.success && fs.existsSync(localPath) && fs.statSync(localPath).size > MIN_FILE_SIZE) {
        return { success: true };
      }
      if (!result.success) {
        const error = result.hostName ? `mirrors ${result.hostName} unavailable` : "Stream unavailable";
        return { success: false, error };
      }
    } catch (e: any) {
      const error = String(e?.message || e);
      onLog(`fallback download error: ${error}`);
      return { success: false, error };
    }
    return { success: false, error: "Stream unavailable" };
  }

  /** Verify downloaded file quality with ffprobe, fix filename if mismatch. */
  private async verifyAndFixQuality(
    localPath: string,
    requestedRes: string,
    animeTitle: string,
    lang: string,
    seasonTag: string,
    epNum: number
  ): Promise<{ filename: string; honestLabel?: string }> {
    const { onLog } = this.deps;
    const probe = this.deps.probe;
    let filename = nvEpisodeFilename(animeTitle, lang, requestedRes, seasonTag, epNum);
    let honestLabel: string | undefined;

    try {
      const stSize = fs.statSync(localPath).size;
      const probed = await probe(localPath).catch(() => null);
      const real =
        (probed ? honestQualityLabel(requestedRes, probed.height) : null) ??
        (probed ? null : fastLaneMismatch(requestedRes, stSize, null)) ??
        (probed ? fastLaneMismatch(requestedRes, stSize, probed.height) : null);

      if (real) {
        filename = nvEpisodeFilename(animeTitle, lang, real, seasonTag, epNum);
        honestLabel = real;
        onLog(`Quality real E${String(epNum).padStart(2, "0")}: ${real} (requested ${requestedRes}, ${Math.round(stSize / 1e6)} MB) — label corrected`);
      }
    } catch (e) {
      onLog(`quality verification failed for E${String(epNum).padStart(2, "0")}: ${String(e).slice(0, 100)}`);
    }

    return { filename, honestLabel };
  }
}

export function createEpisodePipeline(params: PipelineParams, jobId: string, deps?: PipelineDeps): EpisodePipeline {
  return new EpisodePipeline(params, jobId, deps);
}