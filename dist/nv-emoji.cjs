"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// src/emoji-deploy.ts
var import_fs3 = __toESM(require("fs"), 1);
var import_path2 = __toESM(require("path"), 1);

// src/env.ts
var import_fs = __toESM(require("fs"), 1);

// src/paths.ts
var import_path = __toESM(require("path"), 1);
var import_meta = {};
function moduleDir() {
  if (typeof __dirname !== "undefined") return __dirname;
  try {
    return import_path.default.dirname(decodeURIComponent(new URL(import_meta.url).pathname));
  } catch (e) {
    console.debug(`[paths] moduleDir fallback: ${e}`);
    return process.cwd();
  }
}
function repoRoot() {
  const dir = moduleDir();
  if (dir.endsWith(import_path.default.join("dist"))) return import_path.default.resolve(dir, "..");
  if (dir.endsWith(import_path.default.join("nv", "src"))) return import_path.default.resolve(dir, "..", "..");
  return process.cwd();
}
function nvHome() {
  return process.env.NV_HOME || import_path.default.join(repoRoot(), "nv");
}
function nvEnvFile() {
  return import_path.default.join(nvHome(), ".env");
}

// src/env.ts
function parseNvEnvRaw(raw) {
  const out = {};
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const match = /^([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/.exec(trimmed);
    if (!match) continue;
    let value = match[2].trim();
    if (value.startsWith('"') && value.endsWith('"') && value.length >= 2 || value.startsWith("'") && value.endsWith("'") && value.length >= 2) {
      value = value.slice(1, -1);
    }
    out[match[1]] = value;
  }
  return out;
}
function readNvEnvFile() {
  try {
    return parseNvEnvRaw(import_fs.default.readFileSync(nvEnvFile(), "utf-8"));
  } catch (e) {
    console.debug(`[env] readNvEnvFile failed: ${e}`);
    return {};
  }
}
function readNvEnv() {
  const raw = readNvEnvFile();
  return {
    telegramToken: raw.NV_TELEGRAM_TOKEN || "",
    ownerId: raw.NV_OWNER_ID || "",
    authorizedUsers: raw.NV_AUTHORIZED_USERS || "",
    panelToken: raw.NV_TOKEN || "",
    port: Number(raw.NV_PORT || 3002) || 3002,
    mediaPort: Number(raw.NV_MEDIA_PORT || 3003) || 3003,
    publicUrl: (raw.NV_PUBLIC_URL || "").replace(/\/+$/, ""),
    defaultQuality: raw.NV_DEFAULT_QUALITY || "480P",
    defaultLang: raw.NV_DEFAULT_LANG === "VOSTFR" ? "VOSTFR" : "VF",
    samaDisabled: raw.NV_SAMA_DISABLED === "1",
    voiranimeDisabled: raw.NV_VOIRANIME_DISABLED === "1",
    defaultAnimeSource: (raw.NEBULA_DEFAULT_ANIME_SOURCE || "").trim().toLowerCase(),
    animeProxy: raw.NEBULA_ANIME_PROXY || "",
    updateBranch: (raw.NV_UPDATE_BRANCH || "").trim(),
    watchIntervalMin: Math.floor(Number(raw.NV_WATCH_INTERVAL_MIN)) || 0,
    watchTz: (raw.NV_WATCH_TZ || "").trim(),
    mediaStorageChatId: (raw.NV_MEDIA_STORAGE_CHAT_ID || "").trim()
  };
}

// src/emoji.ts
var import_fs2 = __toESM(require("fs"), 1);
var CUSTOM_EMOJI_REGISTRY = {
  search: { fallback: "\u{1F50E}" },
  trending: { fallback: "\u{1F525}" },
  random: { fallback: "\u{1F3B2}" },
  library: { fallback: "\u{1F4DA}" },
  book: { fallback: "\u{1F4D6}" },
  globe: { fallback: "\u{1F310}" },
  anime: { fallback: "\u{1F3AC}" },
  film: { fallback: "\u{1F39E}", content: "\u{1F39E}\uFE0F" },
  seasons: { fallback: "\u{1F522}" },
  play: { fallback: "\u25B6\uFE0F" },
  download: { fallback: "\u2B07\uFE0F" },
  downloads: { fallback: "\u{1F4E5}" },
  downloading: { fallback: "\u23F3" },
  zip: { fallback: "\u{1F4E6}" },
  save: { fallback: "\u{1F4BE}" },
  disc: { fallback: "\u{1F4BF}" },
  tv: { fallback: "\u{1F4FA}" },
  success: { fallback: "\u2705" },
  error: { fallback: "\u274C" },
  warning: { fallback: "\u26A0\uFE0F" },
  denied: { fallback: "\u26D4" },
  info: { fallback: "\u2139\uFE0F" },
  tip: { fallback: "\u{1F4A1}" },
  help: { fallback: "\u2754" },
  live: { fallback: "\u{1F534}" },
  link: { fallback: "\u{1F517}" },
  back: { fallback: "\u2B05\uFE0F" },
  prev: { fallback: "\u25C0\uFE0F" },
  rewind: { fallback: "\u23EA" },
  forward: { fallback: "\u23E9" },
  skip: { fallback: "\u23EC" },
  pause: { fallback: "\u23F8\uFE0F" },
  refresh: { fallback: "\u{1F504}" },
  repeat: { fallback: "\u{1F501}" },
  remove: { fallback: "\u2716", content: "\u2716\uFE0F" },
  checkbox: { fallback: "\u2611", content: "\u2611\uFE0F" },
  favorite: { fallback: "\u2B50" },
  bell: { fallback: "\u{1F514}" },
  mute: { fallback: "\u{1F515}" },
  user: { fallback: "\u{1F464}" },
  users: { fallback: "\u{1F465}" },
  owner: { fallback: "\u{1F451}" },
  history: { fallback: "\u{1F558}" },
  clock: { fallback: "\u{1F550}" },
  key: { fallback: "\u{1F511}" },
  lock: { fallback: "\u{1F512}" },
  id: { fallback: "\u{1F194}" },
  edit: { fallback: "\u{1F4DD}" },
  settings: { fallback: "\u2699\uFE0F" },
  statistics: { fallback: "\u{1F4CA}" },
  purge: { fallback: "\u{1F9F9}" },
  delete: { fallback: "\u{1F5D1}\uFE0F" },
  shield: { fallback: "\u{1F6E1}\uFE0F" },
  balance: { fallback: "\u2696\uFE0F" },
  keyboard: { fallback: "\u2328\uFE0F" },
  accent_purple: { fallback: "\u{1F7E3}" },
  accent_blue: { fallback: "\u{1F535}" },
  bolt: { fallback: "\u26A1" }
};
var NV_CUSTOM_EMOJIS_KEY = "NV_CUSTOM_EMOJIS";
var CUSTOM_EMOJI_ID_RE = /^\d{1,21}$/;
function parseCustomEmojiConfig(raw) {
  const ids = {};
  const ignored = [];
  if (!raw) return { ids, ignored };
  for (const chunk of String(raw).split(/[,;\n]/)) {
    const entry = chunk.trim();
    if (!entry) continue;
    const eq = entry.indexOf("=");
    if (eq <= 0) {
      ignored.push(entry);
      continue;
    }
    const key = entry.slice(0, eq).trim();
    const id = entry.slice(eq + 1).trim();
    const known = Object.keys(CUSTOM_EMOJI_REGISTRY).includes(
      key
    );
    if (!known || !CUSTOM_EMOJI_ID_RE.test(id)) {
      ignored.push(entry);
      continue;
    }
    ids[key] = id;
  }
  return { ids, ignored };
}
var cachedIds = /* @__PURE__ */ new Map();
var cachedSource = "";
var cachedMtimeMs = null;
function activeIds() {
  const fromProcess = process.env[NV_CUSTOM_EMOJIS_KEY];
  if (fromProcess !== void 0) {
    if (fromProcess !== cachedSource) {
      const { ids: ids2, ignored: ignored2 } = parseCustomEmojiConfig(fromProcess);
      cachedSource = fromProcess;
      cachedIds = new Map(Object.entries(ids2));
      if (cachedIds.size > 0) {
        console.log(`[nv] emojis custom : ${cachedIds.size} actif(s) (process env)`);
      }
      if (ignored2.length > 0) {
        console.warn(
          `[nv] emojis custom : ${ignored2.length} entr\xE9e(s) ignor\xE9e(s) \u2014 cl\xE9 inconnue ou id invalide`
        );
      }
    }
    return cachedIds;
  }
  let mtime = null;
  try {
    mtime = import_fs2.default.statSync(nvEnvFile()).mtimeMs;
  } catch (e) {
    console.debug(`[emoji] stat nvEnvFile failed: ${e}`);
    mtime = null;
  }
  if (mtime === null) {
    if (cachedMtimeMs !== null || cachedIds.size > 0) {
      cachedMtimeMs = null;
      cachedIds = /* @__PURE__ */ new Map();
      cachedSource = "";
    }
    return cachedIds;
  }
  if (mtime === cachedMtimeMs) return cachedIds;
  cachedMtimeMs = mtime;
  const raw = readNvEnvFile()[NV_CUSTOM_EMOJIS_KEY] ?? "";
  const { ids, ignored } = parseCustomEmojiConfig(raw);
  cachedIds = new Map(Object.entries(ids));
  cachedSource = raw;
  if (cachedIds.size > 0) {
    console.log(`[nv] emojis custom : ${cachedIds.size} actif(s) \u2014 identit\xE9 visuelle arm\xE9e`);
  }
  if (ignored.length > 0) {
    console.warn(
      `[nv] emojis custom : ${ignored.length} entr\xE9e(s) ignor\xE9e(s) \u2014 cl\xE9 inconnue ou id invalide`
    );
  }
  return cachedIds;
}
function applyCustomEmojis(html) {
  const ids = activeIds();
  if (ids.size === 0) return html;
  let out = html;
  for (const [key, id] of ids) {
    const spec = CUSTOM_EMOJI_REGISTRY[key];
    if (!spec || !out.includes(spec.fallback)) continue;
    out = out.split(spec.fallback).join(`<tg-emoji emoji-id="${id}">${spec.content ?? spec.fallback}</tg-emoji>`);
  }
  return out;
}
function stripCustomEmoji(html) {
  if (!html.includes("<tg-emoji")) return html;
  return html.replace(/<tg-emoji\b[^>]*>([^<]*)<\/tg-emoji>/g, "$1");
}
function customEmojiMarkupIn(value) {
  if (typeof value === "string") return value.includes("<tg-emoji");
  if (Array.isArray(value)) return value.some(customEmojiMarkupIn);
  if (value && typeof value === "object") {
    return Object.values(value).some(customEmojiMarkupIn);
  }
  return false;
}
function stripCustomEmojiDeep(value) {
  if (typeof value === "string") return stripCustomEmoji(value);
  if (Array.isArray(value)) return value.map((v) => stripCustomEmojiDeep(v));
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = stripCustomEmojiDeep(v);
    }
    return out;
  }
  return value;
}

// src/tg.ts
var API_BASE = "https://api.telegram.org";
var TelegramError = class extends Error {
  constructor(message, method, httpStatus) {
    super(message);
    this.method = method;
    this.httpStatus = httpStatus;
  }
};
async function fetchWithTimeout(url, init, timeoutMs, fetchImpl = fetch) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}
function parseRetryAfterMs(description) {
  const m = /retry after (\d+)/i.exec(String(description || ""));
  const sec = m ? parseInt(m[1], 10) : 3;
  return Math.min(Math.max(sec, 1), 20) * 1e3;
}
function multipartBody(boundary, fields, files) {
  const parts = [];
  for (const [name, value] of Object.entries(fields)) {
    parts.push(
      Buffer.from(
        `--${boundary}\r
Content-Disposition: form-data; name="${name}"\r
\r
${value}\r
`,
        "utf8"
      )
    );
  }
  for (const f of files) {
    parts.push(
      Buffer.from(
        `--${boundary}\r
Content-Disposition: form-data; name="${f.name}"; filename="${f.filename}"\r
Content-Type: ${f.contentType}\r
\r
`,
        "utf8"
      )
    );
    parts.push(f.data);
    parts.push(Buffer.from("\r\n", "utf8"));
  }
  parts.push(Buffer.from(`--${boundary}--\r
`, "utf8"));
  return Buffer.concat(parts);
}
var TelegramApi = class _TelegramApi {
  constructor(token) {
    this.token = token;
    this.offset = 0;
    /**
     * 9.37 (P2) : file_id Telegram par URL d'affiche — un envoi réussi par URL
     * fournit un file_id ; le renvoyer fait servir la photo par Telegram
     * SANS retélécharger l'URL (réponse plus rapide, moins de requêtes).
     * Plafond mémoire 200 (FIFO) ; en cas de file_id refusé → repli URL.
     */
    this.photoFileIds = /* @__PURE__ */ new Map();
    /**
     * 9.28 : file d'ENVOI sérialisée — Telegram limite les messages/seconde
     * (terrain : 429 sur les liens d'un lot). Les sendMessage sont espacés
     * d'au moins SEND_SPACING_MS ; les ÉDITIONS restent hors file (débit
     * distinct et déjà tolérant d'échec).
     */
    this.sendChain = Promise.resolve();
    this.lastSendAt = 0;
    /**
     * 9.38 (terrain : ~70 « Telegram flood — nouvel essai (editMessageText) »
     * d'affilée) : les ÉDITIONS partaient hors budget — Telegram compte edits
     * ET sends dans le même débit par chat. Désormais :
     *   - gel : après UN 429 sur une édition, toutes les éditions suivantes
     *     sont SILENCIEUSEMENT ignorées pendant le retry_after annoncé (elles
     *     sont toutes non essentielles : progression, rafraîchissement — les
     *     LIENS et réponses restent prioritaires via la file d'envoi) ;
     *   - espacement minimal (300 ms) entre éditions ;
     *   - une édition ignorée rend true (« rien à faire ») : l'appelant ne
     *     retombe JAMAIS sur un sendMessage de secours qui aggraverait le
     *     flood (le contenu réapparaît à l'édition suivante).
     */
    this.editsFrozenUntil = 0;
    /** 9.46 : trace (throttle 5 s) des éditions ignorées — sinon un écran
     *  gelé par la porte anti-flood est indétectable dans les logs. */
    this.lastDroppedEditLogAt = 0;
    this.lastEditAt = 0;
  }
  static {
    this.SEND_SPACING_MS = 1100;
  }
  static {
    /** Upload 50 Mo max — délai généreux (5 min) : lenteur ≠ échec. */
    this.SEND_DOCUMENT_TIMEOUT_MS = 3e5;
  }
  static {
    this.EDIT_MIN_SPACING_MS = 300;
  }
  editGate() {
    const now = Date.now();
    if (now < this.editsFrozenUntil) return false;
    if (now - this.lastEditAt < _TelegramApi.EDIT_MIN_SPACING_MS) return false;
    this.lastEditAt = now;
    return true;
  }
  logDroppedEdit() {
    const now = Date.now();
    if (now - this.lastDroppedEditLogAt > 5e3) {
      this.lastDroppedEditLogAt = now;
      console.warn(
        "[nv] \xE9dition ignor\xE9e (gel/espacement anti-flood) \u2014 l'\xE9cran se rafra\xEEchira au prochain affichage"
      );
    }
  }
  freezeEdits(description) {
    const wait = parseRetryAfterMs(description);
    this.editsFrozenUntil = Math.max(this.editsFrozenUntil, Date.now() + wait);
    console.warn(
      `[nv] Telegram flood \u2014 \xE9ditions gel\xE9es ${Math.round(wait / 1e3)} s (d\xE9bit laiss\xE9 aux r\xE9ponses et liens)`
    );
  }
  enqueue(task) {
    const run = async () => {
      const wait = Math.max(0, _TelegramApi.SEND_SPACING_MS - (Date.now() - this.lastSendAt));
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      try {
        return await task();
      } finally {
        this.lastSendAt = Date.now();
      }
    };
    const next = this.sendChain.then(run, run);
    this.sendChain = next.then(
      () => void 0,
      () => void 0
    );
    return next;
  }
  async call(method, params, timeoutMs = 3e4) {
    const attempt = async (p) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), timeoutMs);
      try {
        const res = await fetch(`${API_BASE}/bot${this.token}/${method}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(p),
          signal: controller.signal
        });
        const data = await res.json().catch(() => null);
        if (!res.ok || !data?.ok) {
          throw new TelegramError(
            String(data?.description ?? `HTTP ${res.status}`),
            method,
            res.status
          );
        }
        return data.result;
      } finally {
        clearTimeout(timer);
      }
    };
    try {
      return await attempt(params);
    } catch (e) {
      const flood = e instanceof TelegramError && (e.httpStatus === 429 || /too many requests/i.test(e.message));
      if (flood) {
        if (method === "editMessageText" || method === "editMessageCaption") {
          const w = parseRetryAfterMs(e.message);
          this.editsFrozenUntil = Math.max(this.editsFrozenUntil, Date.now() + w);
          console.warn(
            `[nv] Telegram flood \u2014 \xE9ditions gel\xE9es ${Math.round(w / 1e3)} s (d\xE9bit laiss\xE9 aux r\xE9ponses et liens)`
          );
          throw e;
        }
        const wait = parseRetryAfterMs(e.message);
        console.warn(
          `[nv] Telegram flood \u2014 nouvel essai dans ${Math.round(wait / 1e3)} s (${method})`
        );
        await new Promise((r) => setTimeout(r, wait));
        return await attempt(params);
      }
      if (e instanceof TelegramError && e.httpStatus === 400 && /can.t parse entities/i.test(String(e.message)) && customEmojiMarkupIn(params)) {
        console.warn(
          "[nv] emojis custom refus\xE9s par Telegram (owner sans Premium / bot sans username Fragment) \u2014 repli Unicode imm\xE9diat (NV_CUSTOM_EMOJIS)"
        );
        return await attempt(stripCustomEmojiDeep(params));
      }
      throw e;
    }
  }
  async getMe() {
    return this.call("getMe", {});
  }
  /**
   * Long polling — PROPAGE les erreurs (9.51, audit B1) : l'ancien catch
   * muet rendait [] pour un réseau coupé comme pour un long-poll vide, et la
   * boucle appelante redémarrait en rafale sans UNE ligne de log. Maintenant
   * l'appelant (main) voit l'échec, logge la cause et applique un backoff.
   * L'offset et l'ordre des updates restent gérés ici, inchangés.
   */
  async pollUpdates(timeoutSec = 25) {
    const result = await this.call(
      "getUpdates",
      {
        offset: this.offset,
        timeout: timeoutSec,
        allowed_updates: ["message", "callback_query", "inline_query"]
      },
      (timeoutSec + 10) * 1e3
    );
    for (const update of result) this.offset = Math.max(this.offset, update.update_id + 1);
    return result;
  }
  async sendMessage(chatId, text, keyboard) {
    return this.enqueue(
      () => this.call("sendMessage", {
        chat_id: chatId,
        text: applyCustomEmojis(text),
        // 9.55 : identité visuelle (no-op sans ids)
        parse_mode: "HTML",
        disable_web_page_preview: true,
        ...keyboard ? { reply_markup: keyboard } : {}
      })
    );
  }
  async editMessageText(chatId, messageId, text, keyboard, essential = false) {
    if (!this.editGate()) {
      if (essential) return false;
      this.logDroppedEdit();
      return true;
    }
    try {
      await this.call("editMessageText", {
        chat_id: chatId,
        message_id: messageId,
        text: applyCustomEmojis(text),
        // 9.55 : identité visuelle (no-op sans ids)
        parse_mode: "HTML",
        disable_web_page_preview: true,
        ...keyboard ? { reply_markup: keyboard } : {}
      });
      return true;
    } catch (e) {
      const description = String(e?.message || "");
      if (description.includes("message is not modified")) return true;
      if (e instanceof TelegramError && (e.httpStatus === 429 || /too many requests/i.test(description))) {
        this.freezeEdits(description);
        return !essential;
      }
      return false;
    }
  }
  /**
   * Menu de commandes (le « / » de Telegram) — P2 owner 13/12 : « les commandes
   * ne s'affichent pas quand on tape / ». Enregistre la liste visible dans
   * l'autocomplete et le bouton ☰.
   */
  async setMyCommands(commands) {
    try {
      await this.call("setMyCommands", { commands });
    } catch (e) {
      console.debug(`[tg] setMyCommands failed: ${e}`);
    }
  }
  /**
   * 9.26 : message portant le CLAVIER DE RÉPONSE (pose ou retire le menu
   * permanent). Un message ne peut pas mixer clavier de réponse et clavier
   * inline — d'où cette méthode dédiée (les écrans interactifs restent inline).
   */
  async sendMessageWithReplyMarkup(chatId, text, markup) {
    return this.enqueue(
      () => this.call("sendMessage", {
        chat_id: chatId,
        text: applyCustomEmojis(text),
        // 9.55 : identité visuelle (no-op sans ids)
        parse_mode: "HTML",
        disable_web_page_preview: true,
        reply_markup: markup
      })
    );
  }
  /**
   * 9.27 (phase 6) : VRAI mode Inline Bot API — répond à une requête inline
   * (résultats affichés dans la zone de saisie de l'utilisateur). Délai court
   * (10 s max côté Telegram) : l'appelant borne déjà la recherche.
   */
  async answerInlineQuery(inlineQueryId, results, opts) {
    try {
      await this.call(
        "answerInlineQuery",
        {
          inline_query_id: inlineQueryId,
          // 9.55 : identité visuelle sur le HTML des résultats inline
          // (no-op sans ids). 9.60 : les résultats PHOTO portent leur
          // texte dans `caption` — même transformation (les captions sont
          // du HTML parse_mode, comme message_text).
          results: results.map((r) => {
            const imc = r.input_message_content;
            if (imc && typeof imc.message_text === "string") {
              return {
                ...r,
                input_message_content: {
                  ...imc,
                  message_text: applyCustomEmojis(imc.message_text)
                }
              };
            }
            const cap = r.caption;
            if (typeof cap === "string") {
              return { ...r, caption: applyCustomEmojis(cap) };
            }
            return r;
          }),
          ...opts?.next_offset ? { next_offset: opts.next_offset } : {},
          cache_time: opts?.cache_time ?? 300
        },
        1e4
      );
      return true;
    } catch (e) {
      console.warn(`[nv] inline : r\xE9ponse refus\xE9e \u2014 ${e?.message || e}`);
      return false;
    }
  }
  async answerCallbackQuery(callbackQueryId, text) {
    try {
      await this.call(
        "answerCallbackQuery",
        { callback_query_id: callbackQueryId, ...text ? { text } : {} },
        1e4
      );
    } catch (e) {
      console.debug(`[tg] answerCallbackQuery failed: ${e}`);
    }
  }
  /**
   * 9.62 : métadonnées d'un fichier REÇU (file_id → file_path temporaire,
   * valable ≥ 1 h). Rend null si Telegram refuse (limite Bot API : 20 Mo —
   * « file is too big », ou file_id expiré) : l'appelant répond honnêtement.
   */
  async getFile(fileId) {
    try {
      return await this.enqueue(() => this.call("getFile", { file_id: fileId }));
    } catch (e) {
      console.debug(`[tg] getFile failed: ${e}`);
      return null;
    }
  }
  /**
   * 9.62 : octets d'un fichier via file/bot<token>/<file_path>. Plafond
   * VÉRIFIÉ sur les octets réels (jamais sur un content-length déclaratif).
   * Rend null (réseau, HTTP ≠ 2xx, vide, > maxBytes) — pas d'exception.
   */
  async downloadTgFile(filePath, maxBytes, timeoutMs = 6e4) {
    try {
      const res = await this.enqueue(
        () => fetchWithTimeout(
          `${API_BASE}/file/bot${this.token}/${filePath}`,
          { method: "GET" },
          timeoutMs
        )
      );
      if (!res.ok) return null;
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length === 0 || buf.length > maxBytes) return null;
      return buf;
    } catch (e) {
      console.debug(`[tg] downloadTgFile failed: ${e}`);
      return null;
    }
  }
  /**
   * 9.25 (refonte Premium Dark) : affiche d'un animé envoyée PAR URL —
   * c'est Telegram qui télécharge l'image (aucune dépendance, aucun binaire).
   * Rend null si Telegram refuse l'URL (image absente/injoignable) : l'appelant
   * retombe sur une carte texte — jamais d'écran cassé.
   */
  /**
   * 9.61 : affiche envoyée PAR FICHIER LOCAL (multipart — JPEG déjà
   * normalisé par le pipeline thumbs.ts). Sert UNIQUEMENT au stockage des
   * affiches dans la destination configurée (NV_MEDIA_STORAGE_CHAT_ID) pour
   * obtenir un file_id réutilisable en INLINE — jamais dans la conversation
   * d'un utilisateur. Rend le message Telegram (photo[].file_id) ou jette
   * une TelegramError (permissions, 429 déjà géré par multipartCall : UN
   * nouvel essai après retry_after, jamais de boucle).
   */
  async sendPhotoFile(chatId, jpeg, opts) {
    const fields = { chat_id: String(chatId) };
    if (opts?.caption) {
      fields.caption = applyCustomEmojis(opts.caption);
      fields.parse_mode = "HTML";
    }
    if (opts?.disableNotification) fields.disable_notification = "true";
    if (opts?.protectContent) fields.protect_content = "true";
    return await this.multipartCall(
      "sendPhoto",
      fields,
      [{ name: "photo", filename: "poster.jpg", contentType: "image/jpeg", data: jpeg }],
      3e4
    );
  }
  async sendPhotoUrl(chatId, photoUrl, caption, keyboard) {
    const fileId = this.photoFileIds.get(photoUrl);
    if (fileId) {
      try {
        return await this.enqueue(
          () => this.call("sendPhoto", {
            chat_id: chatId,
            photo: fileId,
            caption: applyCustomEmojis(caption),
            // 9.55 : identité visuelle (no-op sans ids)
            parse_mode: "HTML",
            ...keyboard ? { reply_markup: keyboard } : {}
          })
        );
      } catch {
      }
    }
    try {
      const message = await this.enqueue(
        () => this.call("sendPhoto", {
          chat_id: chatId,
          photo: photoUrl,
          caption: applyCustomEmojis(caption),
          // 9.55 : identité visuelle (no-op sans ids)
          parse_mode: "HTML",
          ...keyboard ? { reply_markup: keyboard } : {}
        })
      );
      const sizes = message.photo;
      const best = Array.isArray(sizes) ? sizes[sizes.length - 1]?.file_id : void 0;
      if (typeof best === "string" && best.length > 0) {
        this.photoFileIds.set(photoUrl, best);
        if (this.photoFileIds.size > 200) {
          const oldest = this.photoFileIds.keys().next().value;
          if (oldest !== void 0) this.photoFileIds.delete(oldest);
        }
      }
      return message;
    } catch {
      return null;
    }
  }
  /** Édition de la légende d'un message photo (l'écran vivant d'une fiche). */
  async editMessageCaption(chatId, messageId, caption, keyboard, essential = false) {
    if (!this.editGate()) {
      if (essential) return false;
      return true;
    }
    try {
      await this.call("editMessageCaption", {
        chat_id: chatId,
        message_id: messageId,
        caption: applyCustomEmojis(caption),
        // 9.55 : identité visuelle (no-op sans ids)
        parse_mode: "HTML",
        ...keyboard ? { reply_markup: keyboard } : {}
      });
      return true;
    } catch (e) {
      const description = String(e?.message || "");
      if (description.includes("message is not modified")) return true;
      if (e instanceof TelegramError && (e.httpStatus === 429 || /too many requests/i.test(description))) {
        this.freezeEdits(description);
        return !essential;
      }
      return false;
    }
  }
  /** Nettoyage discret des messages transitoires (jamais bloquant). */
  async deleteMessage(chatId, messageId) {
    try {
      await this.call("deleteMessage", { chat_id: chatId, message_id: messageId });
      return true;
    } catch {
      return false;
    }
  }
  /**
   * 9.56 : appel POST multipart (JSON en champs texte + fichiers) — même
   * discipline que sendDocument : file sérialisée, délai d'annulation, UN
   * seul nouvel essai sur 429 (jamais de boucle). Erreur Telegram remontée
   * en TelegramError (méthode + code HTTP) pour un diagnostic exact.
   */
  async multipartCall(method, fields, files, timeoutMs = 6e4) {
    const boundary = `----nvForm${Date.now().toString(16)}`;
    const body = multipartBody(boundary, fields, files);
    const post = () => this.enqueue(
      () => fetchWithTimeout(
        `${API_BASE}/bot${this.token}/${method}`,
        {
          method: "POST",
          headers: {
            "Content-Type": `multipart/form-data; boundary=${boundary}`,
            "Content-Length": String(body.length)
          },
          body
        },
        timeoutMs
      )
    );
    const readResult = async (res) => {
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.ok) {
        throw new TelegramError(
          String(data?.description ?? `HTTP ${res.status}`),
          method,
          res.status
        );
      }
      return data.result ?? {};
    };
    try {
      let res = await post();
      if (res.status === 429) {
        const probe = await res.json().catch(() => null);
        const wait = parseRetryAfterMs(String(probe?.description || ""));
        console.warn(
          `[nv] Telegram flood (${method}) \u2014 nouvel essai dans ${Math.round(wait / 1e3)} s`
        );
        await new Promise((r) => setTimeout(r, wait));
        res = await post();
      }
      return await readResult(res);
    } catch (e) {
      if (e instanceof TelegramError) throw e;
      throw new TelegramError(String(e?.message || e), method, 0);
    }
  }
  /**
   * 9.56 : crée le set d'emojis custom du bot (createNewStickerSet Bot API —
   * sticker_type "custom_emoji"). Règles (docs Telegram) : nom en
   * minuscules/chiffres/underscores, commence par une lettre, PAS de
   * doubles underscores, termine par `_by_<bot_username>`, 1-64 car. ;
   * 1-50 stickers initiaux (au-delà → addStickerToSet) ; l'UTILISATEUR
   * (user_id = owner) doit avoir DÉMARRÉ le bot ; needs_repainting = false
   * (on garde les couleurs d'origine, pas de recoloration au texte).
   */
  async createNewStickerSet(userId, name, title, stickers, opts) {
    if (stickers.length < 1 || stickers.length > 50) {
      throw new Error(`createNewStickerSet : 1-50 stickers initiaux (${stickers.length} fournis)`);
    }
    const files = stickers.map((s, i) => ({
      name: `f${i}`,
      filename: s.fileName.replace(/[^\w.-]/g, "_"),
      contentType: "image/webp",
      data: s.data
    }));
    const inputStickers = stickers.map((s, i) => ({
      sticker: `attach://f${i}`,
      emoji_list: s.emojiList,
      ...s.keywords && s.keywords.length > 0 ? { keywords: s.keywords } : {},
      format: "static"
      // requis depuis Bot API 7.2 — WebP/PNG statique
    }));
    await this.multipartCall(
      "createNewStickerSet",
      {
        user_id: String(userId),
        name,
        title,
        sticker_type: opts?.stickerType ?? "custom_emoji",
        stickers: JSON.stringify(inputStickers)
      },
      files
    );
    return true;
  }
  /**
   * 9.56 : ajoute UN sticker au set existant (au-delà des 50 initiaux —
   * même discipline, file sérialisée entre chaque ajout).
   */
  async addStickerToSet(userId, name, sticker) {
    const inputSticker = {
      sticker: "attach://f0",
      emoji_list: sticker.emojiList,
      ...sticker.keywords && sticker.keywords.length > 0 ? { keywords: sticker.keywords } : {},
      format: "static"
    };
    await this.multipartCall(
      "addStickerToSet",
      {
        user_id: String(userId),
        name,
        sticker: JSON.stringify(inputSticker)
      },
      [
        {
          name: "f0",
          filename: sticker.fileName.replace(/[^\w.-]/g, "_"),
          contentType: "image/webp",
          data: sticker.data
        }
      ]
    );
    return true;
  }
  /**
   * 9.56 : lit le set (getStickerSet) — pour un set custom_emoji chaque
   * sticker porte son custom_emoji_id (l'identifiant que NV_CUSTOM_EMOJIS
   * référence dans <tg-emoji emoji-id="…">).
   */
  async getStickerSet(name) {
    return this.call("getStickerSet", { name });
  }
  /**
   * Envoi direct d'un fichier (limite Bot API : 50 Mo).
   *
   * 9.37 (P4 — mémoire) : AVANT, readFileSync chargeait TOUT le fichier en
   * RAM (puis une copie dans le Blob : ~2× la taille en pointe). Maintenant
   * le corps multipart est un FLUX : préambule + morceaux du fichier +
   * épilogue, Content-Length exact — mémoire constante (~64 Ko) quel que
   * soit le fichier. File d'envoi conservée ; 429 respecté (retry_after,
   * un seul nouvel essai) comme le reste de l'adaptateur.
   */
  async sendDocument(chatId, filePath, filename) {
    const fs4 = await import("fs");
    const { Readable } = await import("stream");
    let size;
    try {
      size = fs4.statSync(filePath).size;
    } catch {
      return false;
    }
    const boundary = `----nvForm${Date.now().toString(16)}`;
    const asciiName = filename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\\r\n]/g, "_");
    const preamble = Buffer.from(
      `--${boundary}\r
Content-Disposition: form-data; name="chat_id"\r
\r
${chatId}\r
--${boundary}\r
Content-Disposition: form-data; name="document"; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(filename)}\r
Content-Type: video/mp4\r
\r
`,
      "utf8"
    );
    const postamble = Buffer.from(`\r
--${boundary}--\r
`, "utf8");
    const totalLength = preamble.length + size + postamble.length;
    const makeBody = () => {
      async function* gen() {
        yield preamble;
        for await (const chunk of fs4.createReadStream(filePath, { highWaterMark: 1 << 16 })) {
          yield chunk;
        }
        yield postamble;
      }
      return Readable.toWeb(Readable.from(gen()));
    };
    const post = () => this.enqueue(
      () => fetchWithTimeout(
        `${API_BASE}/bot${this.token}/sendDocument`,
        {
          method: "POST",
          headers: {
            "Content-Type": `multipart/form-data; boundary=${boundary}`,
            "Content-Length": String(totalLength)
          },
          body: makeBody(),
          duplex: "half"
        },
        _TelegramApi.SEND_DOCUMENT_TIMEOUT_MS
      )
    );
    try {
      let res = await post();
      if (res.status === 429) {
        const probe = await res.json().catch(() => null);
        const wait = parseRetryAfterMs(String(probe?.description || ""));
        console.warn(
          `[nv] Telegram flood (document) \u2014 nouvel essai dans ${Math.round(wait / 1e3)} s`
        );
        await new Promise((r) => setTimeout(r, wait));
        res = await post();
      }
      const data = await res.json().catch(() => null);
      return Boolean(res.ok && data?.ok);
    } catch {
      return false;
    }
  }
};

// src/emoji-deploy.ts
var NV_STICKER_SET_PREFIX = "nv_visual";
var NV_STICKER_SET_TITLE = "nv \u2014 identit\xE9 visuelle";
var MAX_INITIAL_STICKERS = 50;
var IDS_FILE = "ids.json";
function stickerSetName(prefix, botUsername) {
  const user = String(botUsername || "").trim().replace(/^@/, "").toLowerCase();
  if (!user)
    throw new Error("bot username inconnu (getMe requis) \u2014 nom du set impossible \xE0 construire");
  const name = `${prefix}_by_${user}`;
  if (name.length > 64) {
    throw new Error(`nom du set trop long (${name.length} > 64) \u2014 raccourcis le pr\xE9fixe`);
  }
  if (!/^[a-z]/.test(name)) throw new Error("le nom du set doit commencer par une lettre");
  if (!/^[a-z0-9_]+$/.test(name)) throw new Error("le nom du set n'accepte que a-z, 0-9 et _");
  if (name.includes("__"))
    throw new Error("le nom du set ne peut pas contenir de double underscore");
  return name;
}
function buildDeployPlan(entries) {
  if (entries.length === 0) throw new Error("collection vide");
  return {
    initial: entries.slice(0, MAX_INITIAL_STICKERS),
    additions: entries.slice(MAX_INITIAL_STICKERS)
  };
}
function customEmojisConfigValue(mapping) {
  return Object.entries(mapping).map(([key, id]) => `${key}=${id}`).join(",");
}
function loadEmojiCollection(emojiDir2, opts = {}) {
  const issues = [];
  const manifestPath = import_path2.default.join(emojiDir2, "collection.json");
  let entries = [];
  try {
    const manifest = JSON.parse(import_fs3.default.readFileSync(manifestPath, "utf8"));
    entries = Array.isArray(manifest.entries) ? manifest.entries : [];
  } catch (e) {
    throw new Error(`manifeste illisible (${manifestPath}) : ${e?.message || e}`, { cause: e });
  }
  const valid = [];
  const seenKeys = /* @__PURE__ */ new Set();
  const seenEmojis = /* @__PURE__ */ new Set();
  for (const e of entries) {
    const key = String(e?.key || "");
    if (!key || !(key in CUSTOM_EMOJI_REGISTRY)) {
      issues.push({ key: key || "(sans cl\xE9)", problem: "cl\xE9 absente du registre 9.55" });
      continue;
    }
    if (seenKeys.has(key)) {
      issues.push({ key, problem: "doublon" });
      continue;
    }
    seenKeys.add(key);
    const emojiList = Array.isArray(e.emojiList) ? e.emojiList.filter((x) => typeof x === "string" && x) : [];
    if (emojiList.length === 0) {
      issues.push({ key, problem: "emojiList vide (requis par Telegram, 1-20)" });
      continue;
    }
    const glyph = emojiList[0];
    if (seenEmojis.has(glyph)) {
      issues.push({
        key,
        problem: `glyphe ${glyph} d\xE9j\xE0 pris (la correspondance se fait par glyphe)`
      });
      continue;
    }
    seenEmojis.add(glyph);
    if (e.file?.endsWith(".webp") !== true) {
      issues.push({ key, problem: "format non statique (seul le WebP 100\xD7100 est g\xE9r\xE9)" });
      continue;
    }
    if (opts.requireFiles) {
      const webp = import_path2.default.join(emojiDir2, e.file);
      if (!import_fs3.default.existsSync(webp)) {
        issues.push({ key, problem: `WebP absent (${e.file}) \u2014 conversion non faite ?` });
        continue;
      }
    }
    valid.push(e);
  }
  for (const key of Object.keys(CUSTOM_EMOJI_REGISTRY)) {
    if (!seenKeys.has(key))
      issues.push({ key, problem: "cl\xE9 du registre sans entr\xE9e dans la collection" });
  }
  return { entries: valid, issues };
}
function glyphIndex(entries) {
  const index = /* @__PURE__ */ new Map();
  for (const e of entries) index.set(e.emojiList[0], e.key);
  return index;
}
function toStickerUploads(entries, emojiDir2) {
  return entries.map((e) => ({
    data: import_fs3.default.readFileSync(import_path2.default.join(emojiDir2, e.file)),
    fileName: `${e.key}.webp`,
    emojiList: e.emojiList,
    keywords: e.keywords
  }));
}
function die(message) {
  console.error(`\u2716 ${message}`);
  process.exit(1);
}
function emojiDir() {
  return import_path2.default.join(repoRoot(), "nv", "emoji");
}
async function runEmojiDeployCli(argv) {
  const command = argv[0] || "check";
  const env = readNvEnv();
  const dir = emojiDir();
  const token = env.telegramToken;
  const ownerId = Number(env.ownerId);
  if (!token) die("NV_TELEGRAM_TOKEN absent de nv/.env (nv env set NV_TELEGRAM_TOKEN \u2026)");
  if (!ownerId) die("NV_OWNER_ID absent de nv/.env (nv env set NV_OWNER_ID \u2026)");
  console.log(`\u25C6 nv \u2014 emojis custom (${command}) \u2014 collection : ${dir}`);
  const { entries, issues } = loadEmojiCollection(dir, { requireFiles: command !== "none" });
  for (const i of issues) console.warn(`  ! ${i.key} : ${i.problem}`);
  if (entries.length === 0) die("aucune entr\xE9e exploitable dans collection.json");
  console.log(`  ${entries.length} emojis valides (${issues.length} probl\xE8me(s))`);
  const api = new TelegramApi(token);
  let me;
  try {
    me = await api.getMe();
  } catch (e) {
    die(`getMe a \xE9chou\xE9 (${e?.message || e}) \u2014 jeton invalide ou r\xE9seau coup\xE9`);
  }
  const name = stickerSetName(NV_STICKER_SET_PREFIX, me.username ?? "");
  console.log(`  bot @${me.username} \u2192 set : ${name} (t.me/addstickers/${name})`);
  if (command === "check") {
    const plan = buildDeployPlan(entries);
    console.log(
      `  plan : ${plan.initial.length} stickers initiaux + ${plan.additions.length} addStickerToSet`
    );
    console.log("  \u2500\u2500 \xC9LIGIBILIT\xC9 (Bot API 9.4) \u2014 \xE0 v\xE9rifier AVANT deploy :");
    console.log(
      "     \u2022 CR\xC9ER le set : aucun abonnement requis (l'owner doit avoir d\xE9marr\xE9 le bot)"
    );
    console.log(
      "     \u2022 UTILISER dans les messages : owner avec Telegram Premium OU bot avec username Fragment"
    );
    console.log(
      "       sinon Telegram rejette \u2192 repli Unicode automatique (9.55), identit\xE9 sans effet"
    );
    console.log("  Rien n'a \xE9t\xE9 envoy\xE9 (mode check).");
    return;
  }
  if (command === "ids") {
    const { stickers } = await api.getStickerSet(name);
    const index = glyphIndex(entries);
    const mapping = {};
    let sansId = 0;
    for (const s of stickers) {
      const key = index.get(s.emoji);
      if (key && s.custom_emoji_id) mapping[key] = s.custom_emoji_id;
      else sansId++;
    }
    console.log(
      `  ${Object.keys(mapping).length}/${entries.length} emojis reli\xE9s (${sansId} sans correspondance)`
    );
    console.log("\nLigne \xE0 reporter (dashboard \u2192 Emojis custom, ou nv env set) :");
    console.log(`NV_CUSTOM_EMOJIS=${customEmojisConfigValue(mapping)}`);
    return;
  }
  if (command === "deploy") {
    const plan = buildDeployPlan(entries);
    const initialUploads = toStickerUploads(plan.initial, dir);
    console.log(`  1/4 createNewStickerSet (${initialUploads.length} stickers)\u2026`);
    try {
      await api.createNewStickerSet(ownerId, name, NV_STICKER_SET_TITLE, initialUploads);
    } catch (e) {
      die(
        `createNewStickerSet a \xE9chou\xE9 : ${e?.message || e} (set d\xE9j\xE0 existant ? r\xE9essaie : nv emoji ids)`
      );
    }
    console.log("  2/4 compl\xE9ment au-del\xE0 de 50 (addStickerToSet)\u2026");
    let failures = 0;
    for (const e of plan.additions) {
      const upload = toStickerUploads([e], dir)[0];
      try {
        await api.addStickerToSet(ownerId, name, upload);
      } catch (e2) {
        failures++;
        console.warn(`  ! ${e.key} non ajout\xE9 : ${e2?.message || e2}`);
      }
    }
    console.log(`  3/4 getStickerSet \u2192 ids (${failures} \xE9chec(s) d'ajout)\u2026`);
    const { stickers } = await api.getStickerSet(name);
    const index = glyphIndex(entries);
    const mapping = {};
    for (const s of stickers) {
      const key = index.get(s.emoji);
      if (key && s.custom_emoji_id) mapping[key] = s.custom_emoji_id;
    }
    import_fs3.default.writeFileSync(
      import_path2.default.join(dir, IDS_FILE),
      JSON.stringify({ setName: name, createdAt: (/* @__PURE__ */ new Date()).toISOString(), mapping }, null, 2) + "\n"
    );
    console.log(`  ${Object.keys(mapping).length}/${entries.length} ids relev\xE9s \u2192 ${IDS_FILE}`);
    console.log("\nLigne \xE0 reporter (dashboard \u2192 Emojis custom, ou nv env set) :");
    console.log(`NV_CUSTOM_EMOJIS=${customEmojisConfigValue(mapping)}`);
    console.log("\n  4/4 message de test envoy\xE9 \xE0 l'owner (\xE9ligibilit\xE9)\u2026");
    const probe = Object.entries(mapping)[0];
    const [probeKey, probeId] = probe ?? ["search", ""];
    const probeGlyph = CUSTOM_EMOJI_REGISTRY[probeKey]?.fallback ?? "\u{1F50E}";
    await api.sendMessage(
      ownerId,
      `<tg-emoji emoji-id="${probeId}">${probeGlyph}</tg-emoji> <b>Identit\xE9 visuelle arm\xE9e</b>
Si tu vois l'emoji Unicode classique \xE0 la place, l'\xE9ligibilit\xE9 Premium/Fragment manque (voir les logs nv : \xAB emojis custom refus\xE9s \xBB).`
    );
    console.log("  message de test parti (replis Unicode automatique si l'\xE9ligibilit\xE9 manque).");
    console.log("\n\u2714 set cr\xE9\xE9 \u2014 l'ACTIVATION reste volontaire : reporter la ligne ci-dessus.");
    return;
  }
  die(`sous-commande inconnue : ${command} (check | deploy | ids)`);
}

// src/emoji-deploy-cli.ts
runEmojiDeployCli(process.argv.slice(2)).catch((e) => {
  console.error(`\u2716 ${String(e?.stack || e)}`);
  process.exit(1);
});
//# sourceMappingURL=nv-emoji.cjs.map
