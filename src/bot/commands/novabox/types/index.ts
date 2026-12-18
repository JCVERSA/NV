/**
 * Novabox type definitions extracted from the monolith novabox.ts
 * This module contains all shared type definitions for the novabox system.
 */

import type { AnimeSourceId, SeasonLanguage, SourceSearchResult } from "../../../services/animeSources.js";
// Re-export SourceSearchResult for other modules
export type { SourceSearchResult } from "../../../services/animeSources.js";
import type { VoiranimeEpisode } from "../../../services/voiranimeClient.js";
import type { JetanimesEpisode } from "../../../services/jetanimesClient.js";
import type { QuickDownloadParams } from "../../../utils/quickAnimeParser.js";

/**
 * HLS stream variant with quality and size information.
 */
export interface HlsVariant {
  label: string;
  resolution: string;
  bandwidth: number;
  estimatedSizeMB: number;
  url: string;
  isDirectWhatsAppFit: boolean;
  headers?: Record<string, string>;
}

/**
 * PolicySeason represents a season entry with structural language information.
 * Used for both anime-sama (subPath encodes language) and voiranime/jetanimes.
 */
export type PolicySeason = NonNullable<AnimeSession["sourceSeasons"]>[number];

/**
 * Single stream detected during quick download pipeline.
 * Contains the stream URL and metadata for single-episode fast path.
 */
export interface SingleStreamDetected {
  label: string;
  resolution: string;
  estimatedSizeMB: number;
  streamUrl: string;
  sourceUrl: string;
  originUrl: string;
}

/**
 * Pending batch confirmation for large episode counts.
 * Used when user requests many episodes at once (> BATCH_ADVICE_THRESHOLD).
 */
export interface PendingBatchConfirm {
  indices: number[];
  quick?: {
    chosen: { title: string; subtitle?: string; url: string };
    quickParams: QuickDownloadParams;
  };
}

/**
 * Pending language confirmation when requested language
 * is not available in either catalog.
 */
export interface PendingLanguageConfirm {
  chosen: { title: string; url: string };
  language: "VF" | "VOSTFR";
}

/**
 * Recorded anime choice for "same anime next episode" style queries.
 * Stores the last download parameters per user.
 */
export interface RecordedAnimeChoice {
  title: string;
  source: AnimeSourceId;
  language: "VF" | "VOSTFR";
  seasonName: string;
  quality: string;
  episodesSpec: string;
  lastEpisode: number | null;
}

/**
 * Main session state for the multi-step novabox flow.
 * Tracks user progress through: select_anime → language → season → episode → resolution
 */
export interface AnimeSession {
  step: "select_anime" | "language" | "season" | "episode" | "resolution" | "single_stream_choice";
  /** Chosen catalog: "as" (anime-sama, default) or "va" (voiranime) or "jt" (jetanimes) */
  source: AnimeSourceId;
  searchResults?: Array<{ title: string; subtitle: string; url: string; language?: SeasonLanguage; slug?: string }>;
  animeTitle: string;
  animeUrl: string;
  languages: string[];
  selectedLanguage?: string;
  /** ALL seasons of the chosen catalog with their STRUCTURAL language.
   * `.a vf` / `.a vostfr` re-filter this list without any network call. */
  sourceSeasons?: Array<{
    name: string;
    subPath: string;
    url: string;
    isVoiranime?: boolean;
    isJetanimes?: boolean;
    jtSeason?: number;
    jtLanguage?: "VF" | "VOSTFR" | null;
    language?: SeasonLanguage;
  }>;
  seasons: Array<{
    name: string;
    subPath: string;
    url: string;
    isVoiranime?: boolean;
    isJetanimes?: boolean;
    jtSeason?: number;
    jtLanguage?: "VF" | "VOSTFR" | null;
    language?: "VF" | "VOSTFR" | null;
  }>;
  selectedSeason?: {
    name: string;
    subPath: string;
    url: string;
    isVoiranime?: boolean;
    isJetanimes?: boolean;
    jtSeason?: number;
    jtLanguage?: "VF" | "VOSTFR" | null;
    language?: "VF" | "VOSTFR" | null;
  };
  episodes?: Record<number, string[]>;
  episodeListLabels?: Record<number, { host: string; language: string }>;
  voiranimeAnimeUrl?: string;
  voiranimeEpisodes?: VoiranimeEpisode[];
  jetanimesEpisodes?: JetanimesEpisode[];
  selectedEpisodeIndex?: number;
  selectedEpisodeIndices?: number[];
  isSeasonZipDownload?: boolean;
  availableVariants?: HlsVariant[];
  selectedVariantUrl?: string;
  selectedVariantHeaders?: Record<string, string>;
  /** Estimated size (MB) of the chosen variant — feeds REAL disk reservation */
  selectedVariantEstimatedMB?: number;
  languageForcedByUser?: boolean;
  /** Full va results behind a VOSTFR-filtered screen — .a vf/.a vostfr restores both languages */
  fullVaResults?: SourceSearchResult[];
  userSearchQuery?: string;
  singleStreamDetected?: SingleStreamDetected;
  forceCompress?: boolean;
  pipelineStartedAt?: number;
  pendingQuickParams?: QuickDownloadParams;
  pendingBatchConfirm?: PendingBatchConfirm;
  /** Indices confirmed by "go" — consumed by episode handler to continue flow */
  confirmedBatchIndices?: number[];
  /** Pending "continue in <language>?" question (language absent from both catalogs) */
  pendingLanguageConfirm?: PendingLanguageConfirm;
  timer: any;
}

/**
 * Result of a disk space estimation for batch downloads.
 */
export interface BatchNeedEstimate {
  estimatedMB: number;
  episodes: number;
  perEpisodeMB: number;
}