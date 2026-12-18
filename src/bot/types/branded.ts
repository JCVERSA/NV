/**
 * Branded nominal types — zero-runtime type safety for domain identifiers.
 *
 * Prevents accidental mixing of different ID domains (Jid vs ChatId vs TgUserId).
 * Each type is a unique nominal brand over string/number, with:
 * - Runtime constructor returning branded value
 * - Type guard for safe narrowing from primitive
 * - Compile-time distinction (no structural overlap)
 */

type Brand<T, B> = T & { __brand: B };

/** WhatsApp JID (user@s.whatsapp.net or group@g.us) */
export type Jid = Brand<string, "Jid">;
export function Jid(raw: string): Jid {
  return raw as Jid;
}
export function isJid(x: unknown): x is Jid {
  return typeof x === "string" && /^(\d+[-_]\d+@g\.us|\d+@s\.whatsapp\.net)$/.test(x);
}

/** Generic chat identifier (WhatsApp group/user or other platforms) */
export type ChatId = Brand<string, "ChatId">;
export function ChatId(raw: string): ChatId {
  return raw as ChatId;
}
export function isChatId(x: unknown): x is ChatId {
  return typeof x === "string" && x.length > 0;
}

/** WhatsApp group JID (ends with @g.us) */
export type GroupJid = Brand<string, "GroupJid">;
export function GroupJid(raw: string): GroupJid {
  return raw as GroupJid;
}
export function isGroupJid(x: unknown): x is GroupJid {
  return isJid(x) && x.endsWith("@g.us");
}

/** WhatsApp user JID (ends with @s.whatsapp.net) */
export type UserJid = Brand<string, "UserJid">;
export function UserJid(raw: string): UserJid {
  return raw as UserJid;
}
export function isUserJid(x: unknown): x is UserJid {
  return isJid(x) && x.endsWith("@s.whatsapp.net");
}

/** E.164 phone number (no +, no spaces) */
export type PhoneNumber = Brand<string, "PhoneNumber">;
export function PhoneNumber(raw: string): PhoneNumber {
  return raw as PhoneNumber;
}
export function isPhoneNumber(x: unknown): x is PhoneNumber {
  return typeof x === "string" && /^\d{10,15}$/.test(x);
}

/** Telegram user ID (positive integer, fits in 53 bits) */
export type TgUserId = Brand<number, "TgUserId">;
export function TgUserId(raw: number): TgUserId {
  return raw as TgUserId;
}
export function isTgUserId(x: unknown): x is TgUserId {
  return typeof x === "number" && Number.isInteger(x) && x > 0 && x <= 9_007_199_254_740_991;
}

/** Telegram chat ID (can be negative for groups/channels) */
export type TgChatId = Brand<number, "TgChatId">;
export function TgChatId(raw: number): TgChatId {
  return raw as TgChatId;
}
export function isTgChatId(x: unknown): x is TgChatId {
  return typeof x === "number" && Number.isInteger(x) && x !== 0 && x >= -9_007_199_254_740_991 && x <= 9_007_199_254_740_991;
}

/** Telegram message ID (positive integer) */
export type TgMessageId = Brand<number, "TgMessageId">;
export function TgMessageId(raw: number): TgMessageId {
  return raw as TgMessageId;
}
export function isTgMessageId(x: unknown): x is TgMessageId {
  return typeof x === "number" && Number.isInteger(x) && x > 0;
}

/** Media identifier (SHA-256 hex or similar content-addressable) */
export type MediaId = Brand<string, "MediaId">;
export function MediaId(raw: string): MediaId {
  return raw as MediaId;
}
export function isMediaId(x: unknown): x is MediaId {
  return typeof x === "string" && /^[a-f0-9]{64}$/i.test(x);
}

/** Command execution identifier (UUID v4) */
export type CommandId = Brand<string, "CommandId">;
export function CommandId(raw: string): CommandId {
  return raw as CommandId;
}
export function isCommandId(x: unknown): x is CommandId {
  return typeof x === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(x);
}

/** Quota limit (positive integer, typically bytes or count) */
export type QuotaLimit = Brand<number, "QuotaLimit">;
export function QuotaLimit(raw: number): QuotaLimit {
  return raw as QuotaLimit;
}
export function isQuotaLimit(x: unknown): x is QuotaLimit {
  return typeof x === "number" && Number.isInteger(x) && x > 0;
}

/** Timestamp in milliseconds since epoch (Date.now()) */
export type TimestampMs = Brand<number, "TimestampMs">;
export function TimestampMs(raw: number): TimestampMs {
  return raw as TimestampMs;
}
export function isTimestampMs(x: unknown): x is TimestampMs {
  return typeof x === "number" && Number.isInteger(x) && x > 0;
}

/** Duration in milliseconds */
export type DurationMs = Brand<number, "DurationMs">;
export function DurationMs(raw: number): DurationMs {
  return raw as DurationMs;
}
export function isDurationMs(x: unknown): x is DurationMs {
  return typeof x === "number" && Number.isInteger(x) && x >= 0;
}

/** Type guard helpers for narrowing unions of branded types */
export function assertJid(x: unknown, msg = "Expected Jid"): asserts x is Jid {
  if (!isJid(x)) throw new Error(`${msg}, got ${typeof x}`);
}
export function assertChatId(x: unknown, msg = "Expected ChatId"): asserts x is ChatId {
  if (!isChatId(x)) throw new Error(`${msg}, got ${typeof x}`);
}
export function assertTgUserId(x: unknown, msg = "Expected TgUserId"): asserts x is TgUserId {
  if (!isTgUserId(x)) throw new Error(`${msg}, got ${typeof x}`);
}
export function assertTgChatId(x: unknown, msg = "Expected TgChatId"): asserts x is TgChatId {
  if (!isTgChatId(x)) throw new Error(`${msg}, got ${typeof x}`);
}
export function assertTgMessageId(x: unknown, msg = "Expected TgMessageId"): asserts x is TgMessageId {
  if (!isTgMessageId(x)) throw new Error(`${msg}, got ${typeof x}`);
}