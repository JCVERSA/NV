/**
 * nv-specific branded types — re-exports from shared branded types
 * and adds nv-specific domain identifiers.
 */

export {
  Jid,
  ChatId,
  GroupJid,
  UserJid,
  PhoneNumber,
  TgUserId,
  TgChatId,
  TgMessageId,
  MediaId,
  CommandId,
  QuotaLimit,
  TimestampMs,
  DurationMs,
  isJid,
  isChatId,
  isGroupJid,
  isUserJid,
  isPhoneNumber,
  isTgUserId,
  isTgChatId,
  isTgMessageId,
  isMediaId,
  isCommandId,
  isQuotaLimit,
  isTimestampMs,
  isDurationMs,
  assertJid,
  assertChatId,
  assertTgUserId,
  assertTgChatId,
  assertTgMessageId,
  type Jid as JidBrand,
  type ChatId as ChatIdBrand,
  type TgUserId as TgUserIdBrand,
  type TgChatId as TgChatIdBrand,
  type TgMessageId as TgMessageIdBrand,
} from "./bot/types/branded.ts";

/** nv batch job identifier */
export type NvJobId = Brand<string, "NvJobId">;
export function NvJobId(raw: string): NvJobId {
  return raw as NvJobId;
}
export function isNvJobId(x: unknown): x is NvJobId {
  return typeof x === "string" && /^batch_[a-f0-9]{16}$/.test(x);
}

/** nv episode number (1-based, positive integer) */
export type NvEpisodeNumber = Brand<number, "NvEpisodeNumber">;
export function NvEpisodeNumber(raw: number): NvEpisodeNumber {
  return raw as NvEpisodeNumber;
}
export function isNvEpisodeNumber(x: unknown): x is NvEpisodeNumber {
  return typeof x === "number" && Number.isInteger(x) && x > 0;
}

/** nv delivery token for temp download URLs */
export type NvDeliveryToken = Brand<string, "NvDeliveryToken">;
export function NvDeliveryToken(raw: string): NvDeliveryToken {
  return raw as NvDeliveryToken;
}
export function isNvDeliveryToken(x: unknown): x is NvDeliveryToken {
  return typeof x === "string" && /^[a-zA-Z0-9_-]{16,}$/.test(x);
}

/** Helper brand type for internal use */
type Brand<T, B> = T & { __brand: B };