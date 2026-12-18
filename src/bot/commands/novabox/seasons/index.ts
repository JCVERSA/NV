/**
 * Novabox Seasons Module
 * Exports season parsing and enrichment utilities.
 */

export {
  parseSeasons,
  enrichSamaSeasons,
  sortVfEntriesBySeason,
  samaSiblingLanguageSubPath,
  samaSeasonPageLooksReal,
  type SamaLanguageProbe,
} from "./SeasonParser.js";

export { isPublicFetchTarget } from "./SeasonParser.js";