/**
 * nv — LIVRAISON : portage du CŒUR DU BATCH NOVABOX (bot WhatsApp Nebula),
 * exactement ses mécanismes, sans l'UI WhatsApp :
 *
 *   - jobs suivis (batchDownloadManager) : progression par épisode, échec
 *     isolé, états terminaux ;
 *   - garde-fou disque GLOBAL inter-bots (diskClaims 8.78/8.81) : le batch
 *     réclame son besoin RÉEL estimé dans un dossier partagé ;
 *   - garde mémoire (memoryGuard 8.50/9.18uuu/vvv) : cgroup-aware, pauses ;
 *   - quota d'octets du lot (NEBULA_NOVABOX_MAX_BATCH_MB) : un épisode
 *     téléchargé est JAMAIS détruit, seuls les NOUVEAUX lancements cessent ;
 *   - honnêteté qualité (batchRecap 9.18xxx) : la seule vérité est le FICHIER
 *     (taille + hauteur ffprobe) — étiquette corrigée si la source a menti ;
 *   - cache de réutilisation (mediaReuseStore 9.15) : hard link, zéro octet ;
 *   - coffre de livraison (tempDownloadManager 8.83/9.18uuu/yyy) : TTL
 *     glissant, sidecars persistés (les liens survivent à un crash), plafond
 *     2 Go, repli noCopy quand le coffre est plein.
 *
 * Chaque épisode livré remonte IMMÉDIATEMENT via onEpisode (le bot Telegram
 * envoie le lien tout de suite — terrain 13/12 : les liens n'arrivaient jamais).
 */

import {
  createBatchJob,
  updateJobStatus,
  getAllBatchJobs,
  getBatchJob,
} from "./bot/batchDownloadManager.js";
import { createEpisodePipeline, type PipelineParams } from "./EpisodePipeline.js";
import { acquireDiskClaim, availableForNewClaims } from "./bot/diskClaims.js";
import {
  cleanupExpiredZipFiles,
  getTempStorageStats,
  listTempRecords,
  loadPersistedTempRegistry,
  normalizePublicBaseUrl,
  purgeStartupOrphans,
  purgeTempRecords,
  sweepExpiredDownloads,
  updateServerBaseUrl,
} from "./bot/tempDownloadManager.js";
import { estimateBatchNeedMB } from "./pipeline.js";
import type { TgUserId } from "./types/index.js";

export type NvEpisodeOutcome =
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

export interface NvBatchParams {
  animeTitle: string;
  seasonName: string;
  seasonTag: string;
  lang: string;
  resolution: string;
  episodeNumbers: number[];
  episodes: Record<number, string[]>;
  labels?: Record<number, { host: string; language: string }>;
  /**
   * 9.53 : id Telegram du demandeur (from.id) — chaque fichier livré est
   * attribué à CE propriétaire (purge personnelle filtrée). Absent sur les
   * lots lancés avant 9.53 : attribution inconnue → purge globale seulement.
   */
  ownerTgId?: TgUserId;
  /**
   * 9.63c : URL de la page saison (référent HTTP des lecteurs). La SONDE
   * qualité le passe déjà — sans lui, l'extraction des miroirs peut rendre
   * des pistes différentes ou échouer : la livraison doit sonder dans les
   * MÊMES conditions que l'écran qui a affiché les qualités.
   */
  refererHint?: string;
}

export interface NvBatchDeps {
  /** Téléchargeur (injectable pour les tests) — défaut : le vrai novabox. */
  download?: (
    mirrors: string[],
    resolution: string,
    localPath: string,
    timeoutMs: number,
    onProgress: (pct: number) => void,
  ) => Promise<{ success: boolean; hostName: string }>;
  /** Sonde vidéo (injectable) — défaut : ffprobe réel. */
  probe?: (filePath: string) => Promise<{ height: number | null }>;
  onEpisode?: (outcome: NvEpisodeOutcome) => void;
  onProgress?: (epNum: number, pct: number) => void;
}

const MAX_BATCH_TOTAL_MB = Math.max(1, Number(process.env.NEBULA_NOVABOX_MAX_BATCH_MB || 2048));

/** Boot du système de livraison (une fois, au démarrage du bot). */
export function initNvDelivery(publicBaseUrl: string): void {
  updateServerBaseUrl(normalizePublicBaseUrl(publicBaseUrl));
  loadPersistedTempRegistry(); // 9.18uuu : les liens livrés survivent aux crash
  purgeStartupOrphans();
  sweepExpiredDownloads();
  // 9.51 (audit P-3) : PLUS d'intervalle 60 s ici — le module
  // tempDownloadManager pose DÉJÀ son propre balayage (5 min, unref) et
  // l'expiration de fait reste gérée à la lecture (getTempDownload). Le
  // double balayage refaisait le même scan ~5× entre deux passages utiles.
  // On garde : restauration → purge boot → UN sweep initial (ci-dessus).
}

/** Purge owner : coffre + ZIP périmés (comme .purge du bot WhatsApp). */
export function nvPurge(): { deletedCount: number; freedMB: number } {
  const tokens = listTempRecords().map((r) => r.token);
  const result = purgeTempRecords(tokens);
  const zip = cleanupExpiredZipFiles();
  const freedMB = (result.deletedBytes + zip.freedBytes) / 1048576;
  return {
    deletedCount: result.deletedCount + zip.cleanedFiles,
    freedMB: Math.round(freedMB * 10) / 10,
  };
}

/**
 * 9.53 : ids des jobs de lot EN COURS (fichiers en vol — une purge ne doit
 * jamais saboter un téléchargement actif, cf. spec purge §4).
 */
async function activeJobIds(): Promise<Set<string>> {
  const jobs = await getAllBatchJobs();
  return new Set(
    jobs
      .filter((j) => j.status === "downloading" || j.status === "packaging")
      .map((j) => j.id),
  );
}

export interface NvPurgeReport {
  deletedCount: number;
  freedMB: number;
  failedCount: number;
  /** Fichiers du demandeur épargnés : leur lot est encore en cours. */
  activeSkipped: number;
  /** Fichiers attribués à d'autres utilisateurs (jamais touchés ici). */
  othersCount: number;
  /** Fichiers sans propriétaire identifiable (pré-9.53) — purge globale seulement. */
  unknownCount: number;
}

/**
 * 9.53 — PURGE PERSONNELLE (/purge) : supprime UNIQUEMENT les fichiers du
 * coffre attribués au demandeur (ownerTgId = from.id). Les fichiers des
 * autres utilisateurs, les fichiers sans propriétaire identifiable et ceux
 * d'un lot EN COURS sont épargnés (comptés honnêtement dans le rapport).
 */
export async function nvPurgeOwnedBy(ownerTgId: TgUserId): Promise<NvPurgeReport> {
  const active = await activeJobIds();
  const records = listTempRecords();
  const mine = records.filter((r) => r.ownerTgId === Number(ownerTgId));
  const mineActive = mine.filter((r) => r.jobId && active.has(r.jobId));
  const minePurgeable = mine.filter((r) => !(r.jobId && active.has(r.jobId)));
  const othersCount = records.filter(
    (r) => r.ownerTgId !== undefined && r.ownerTgId !== Number(ownerTgId),
  ).length;
  const unknownCount = records.filter((r) => r.ownerTgId === undefined).length;
  const result = purgeTempRecords(minePurgeable.map((r) => r.token));
  return {
    deletedCount: result.deletedCount,
    freedMB: Math.round((result.deletedBytes / 1048576) * 10) / 10,
    failedCount: result.failedCount,
    activeSkipped: mineActive.length,
    othersCount,
    unknownCount,
  };
}

/**
 * 9.53 — PURGE GLOBALE (/purgeall, OWNER uniquement) : tous les fichiers du
 * coffre (tous propriétaires, y compris les sans-propriétaire pré-9.53) SAUF
 * ceux d'un lot en cours, puis le nettoyage global habituel (expirés,
 * orphelins, débris — cf. cleanupExpiredZipFiles, inchangé).
 */
export async function nvPurgeAll(): Promise<NvPurgeReport & { sweptCount: number }> {
  const active = await activeJobIds();
  const records = listTempRecords();
  const purgeable = records.filter((r) => !(r.jobId && active.has(r.jobId)));
  const activeSkipped = records.length - purgeable.length;
  const result = purgeTempRecords(purgeable.map((r) => r.token));
  const zip = cleanupExpiredZipFiles();
  const freedBytes = result.deletedBytes + zip.freedBytes;
  return {
    deletedCount: result.deletedCount + zip.cleanedFiles,
    freedMB: Math.round((freedBytes / 1048576) * 10) / 10,
    failedCount: result.failedCount,
    activeSkipped,
    othersCount: 0,
    unknownCount: 0,
    sweptCount: zip.cleanedFiles,
  };
}

export function nvDeliveryStats(): { totalMB: number; links: number } {
  const stats = getTempStorageStats();
  return { totalMB: stats.totalMB, links: listTempRecords().length };
}

export async function nvRecentJobs() {
  const jobs = await getAllBatchJobs();
  return jobs.slice(-5).reverse().map((j) => ({
    id: j.id,
    animeTitle: j.animeTitle,
    season: j.season,
    status: j.status,
    totalEpisodes: j.totalEpisodes,
    episodes: j.episodes.map((e) => ({
      epNum: e.epNum,
      status: e.status,
      progressPercent: e.progressPercent,
      sizeMB: e.sizeMB,
    })),
    error: j.error,
  }));
}

/** Check if a specific job is currently active (downloading/packaging) — O(1) single key lookup. */
export async function nvIsJobActive(jobId: string | undefined): Promise<boolean> {
  if (!jobId) return false;
  const job = await getBatchJob(jobId);
  return job !== null && (job.status === "downloading" || job.status === "packaging");
}

/** Rejette le batch si l'espace disque global ne peut pas l'accueillir (8.78). */
export function nvDiskGuard(
  jobId: string,
  episodeNumbers: number[],
  perEpisodeMB: number,
): { ok: true } | { ok: false; error: string; maxFits: number } {
  const needMB = estimateBatchNeedMB(perEpisodeMB, episodeNumbers.length);
  const claim = acquireDiskClaim(jobId, needMB * 1024 * 1024);
  if (claim.ok) return { ok: true };
  const availableBytes = availableForNewClaims();
  const perEpisodeNeedMB = estimateBatchNeedMB(perEpisodeMB, 1);
  const maxFits =
    availableBytes === null ? 0 : Math.floor(availableBytes / (perEpisodeNeedMB * 1024 * 1024));
  return { ok: false, error: claim.error || "Garde disque : réclamation refusée.", maxFits };
}

/**
 * UN épisode — portage exact du worker novabox (chemin identique, mêmes
 * décisions aux mêmes endroits) : cache → tiers de miroirs → honnêteté
 * qualité → cache de réutilisation → coffre (+ noCopy si plein).
 *
 * Maintenant délégué à EpisodePipeline pour testabilité et séparation des responsabilités.
 */
export async function runNvEpisode(
  params: NvBatchParams,
  epNum: number,
  jobId: string,
  deps: NvBatchDeps = {},
): Promise<NvEpisodeOutcome> {
  const pipelineParams: PipelineParams = {
    animeTitle: params.animeTitle,
    seasonTag: params.seasonTag,
    lang: params.lang,
    resolution: params.resolution,
    episodeNumbers: params.episodeNumbers,
    episodes: params.episodes,
    labels: params.labels,
    ownerTgId: params.ownerTgId ? Number(params.ownerTgId) : undefined,
    refererHint: params.refererHint,
  };

  const pipeline = createEpisodePipeline(pipelineParams, jobId, {
    download: deps.download,
    probe: deps.probe,
    onProgress: deps.onProgress,
    onLog: (msg) => console.log(`[runNvEpisode] ${msg}`),
  });

  const outcome = await pipeline.run(epNum);

  // Convert EpisodePipeline outcome to NvEpisodeOutcome (same structure)
  return outcome as NvEpisodeOutcome;
}

/**
 * 9.63 : honnêteté qualité TOUTE résolution. Retour terrain (Konosuba) : une
 * demande 720P était servie en 1080P (681 Mo) SANS le moindre avertissement
 * — fastLaneMismatch ne surveillait que les fast lanes 480P/360P. Ici la
 * hauteur RÉELLE du fichier (ffprobe) est confrontée à la qualité DEMANDÉE :
 * un écart d'au moins un palier rend l'étiquette réelle (y compris descendre
 * : 1080P demandé, 720P servi). Rend null si honnête, inconnu ou illisible.
 */
/** 9.63c : rang d'une étiquette qualité (comparaison demandé vs réel). */
export function qualityRankOf(label: string): number {
  const m = /(\d{3,4})/.exec(String(label || ""));
  return m ? parseInt(m[1], 10) : 0;
}

export function honestQualityLabel(requestedRes: string, realHeight: number | null): string | null {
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
  if (h <= 0) return null; // hauteur inconnue : on ne DEVINE pas
  const palier = h >= 1000 ? 1080 : h >= 700 ? 720 : h >= 430 ? 480 : h >= 340 ? 360 : null;
  if (palier == null || palier === wanted) return null;
  return `${palier}P`;
}

/**
 * LE BATCH — portage de la boucle novabox : SÉQUENTIEL par défaut
 * (concurrency 1, audit 8.12 : 2 épisodes en parallèle OOM-tuaient le bot),
 * garde mémoire AVANT chaque épisode, quota du lot (jamais détruire un épisode
 * téléchargé), liens livrés AU FIL DE L'EAU via onEpisode.
 */
export async function runNvBatch(
  params: NvBatchParams,
  deps: NvBatchDeps = {},
): Promise<{
  jobId: string;
  diskGuard: { ok: true } | { ok: false; error: string; maxFits: number };
  links: {
    epNum: number;
    downloadUrl: string;
    sizeMB: number;
    filename: string;
    expiresAt: number;
  }[];
  failed: number[];
  deferred: { epNum: number; reason: string }[];
  qualityLies: { epNum: number; real: string; sizeMB: number }[];
  totalMB: number;
}> {
  const batchJob = await createBatchJob({
    animeTitle: params.animeTitle,
    season: params.seasonName,
    resolution: params.resolution,
    language: params.lang,
    totalEpisodes: params.episodeNumbers.length,
    episodeNumbers: params.episodeNumbers,
  });
  await updateJobStatus(
    batchJob.id,
    "downloading",
    `Traitement de ${params.episodeNumbers.length} épisode(s)`,
  );

  // Garde disque 8.78/8.81 : besoin RÉEL estimé (75 Mo/ép par défaut).
  const diskGuard = nvDiskGuard(batchJob.id, params.episodeNumbers, 75);
  if (!diskGuard.ok) {
    await updateJobStatus(batchJob.id, "failed", "Disk guard refused this batch", diskGuard.error);
    return {
      jobId: batchJob.id,
      diskGuard,
      links: [],
      failed: [],
      deferred: [],
      qualityLies: [],
      totalMB: 0,
    };
  }

  const links: {
    epNum: number;
    downloadUrl: string;
    sizeMB: number;
    filename: string;
    expiresAt: number;
  }[] = [];
  const failed: number[] = [];
  const deferred: { epNum: number; reason: string }[] = [];
  const qualityLies: { epNum: number; real: string; sizeMB: number }[] = [];
  let totalMB = 0;
  let quotaExceeded = false;
  /**
   * 9.37 (P3) : échecs TRANSITOIRES (timeout/ECONN/réseau) — UN seul nouvel
   * essai 1,5 s plus tard. Un échec persistant reste un échec (rapporté au
   * récap, relançable par ↻). Les refus de la source (« miroirs …
   * indisponibles », « Stream unavailable ») ne sont PAS retentis : ce ne
   * sont pas des aléas réseau.
   */
  const retriedEpisodes = new Set<number>();
  const TRANSIENT_EPISODE_ERROR =
    /timeout|timed?[\s-]?out|econn|etimedout|eai_again|enotfound|ehostunreach|enetunreach|socket[\s-]?hang[\s-]?up|network|502|503|429/i;

  for (const epNum of params.episodeNumbers) {
    // 8.50/9.18uuu : garde mémoire cgroup-aware AVANT de lancer un pipeline.
    const { enforceMemoryHeadroom } = await import("./bot/services/memoryGuard.js");
    const level = await enforceMemoryHeadroom(`nv batch E${String(epNum).padStart(2, "0")}`);
    if (level === "critical") {
      deferred.push({ epNum, reason: "Pression RAM critique — réessaie dans quelques minutes" });
      continue;
    }
    // 9.18aaaa : le quota borne le lancement de NOUVEAUX épisodes.
    if (quotaExceeded) {
      deferred.push({ epNum, reason: `Quota du lot atteint (${MAX_BATCH_TOTAL_MB} Mo)` });
      continue;
    }

    let outcome = await runNvEpisode(params, epNum, batchJob.id, deps);
    if (
      outcome.kind === "fail" &&
      !retriedEpisodes.has(epNum) &&
      TRANSIENT_EPISODE_ERROR.test(outcome.error)
    ) {
      retriedEpisodes.add(epNum);
      console.warn(
        `[nv] E${String(epNum).padStart(2, "0")} échec transitoire (${outcome.error}) — nouvel essai dans 1,5 s`,
      );
      await new Promise((r) => setTimeout(r, 1500));
      outcome = await runNvEpisode(params, epNum, batchJob.id, deps);
    }
    if (outcome.kind === "link") {
      links.push({
        epNum: outcome.epNum,
        downloadUrl: outcome.downloadUrl,
        sizeMB: outcome.sizeMB,
        filename: outcome.filename,
        expiresAt: outcome.expiresAt,
      });
      totalMB += outcome.sizeMB;
      if (totalMB > MAX_BATCH_TOTAL_MB) quotaExceeded = true;
      if (outcome.honestLabel) {
        qualityLies.push({
          epNum: outcome.epNum,
          real: outcome.honestLabel,
          sizeMB: Math.round(outcome.sizeMB),
        });
      }
    } else if (outcome.kind === "fail") {
      failed.push(outcome.epNum);
    } else {
      deferred.push({ epNum, reason: outcome.reason });
    }
    deps.onEpisode?.(outcome);
    // 8.51 : un épisode consomme ~2× sa taille en buffers — rendre la main
    // au kernel entre les épisodes.
    await enforceMemoryHeadroom(`nv batch E${String(epNum).padStart(2, "0")} done`);
  }

  await updateJobStatus(
    batchJob.id,
    links.length > 0 ? "completed" : "failed",
    deferred.length > 0
      ? `Lot prêt (partiel — ${deferred.length} différé(s))`
      : links.length > 0
        ? "Batch download ready"
        : "No streams could be resolved",
  );

  return { jobId: batchJob.id, diskGuard, links, failed, deferred, qualityLies, totalMB };
}