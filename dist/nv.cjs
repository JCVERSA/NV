"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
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
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/supervisor.ts
var supervisor_exports = {};
__export(supervisor_exports, {
  resolveUpdateBranch: () => resolveUpdateBranch,
  updateSafetyPlan: () => updateSafetyPlan
});
module.exports = __toCommonJS(supervisor_exports);
var import_http = __toESM(require("http"), 1);
var import_os = __toESM(require("os"), 1);
var import_fs4 = __toESM(require("fs"), 1);
var import_path3 = __toESM(require("path"), 1);
var import_crypto2 = __toESM(require("crypto"), 1);
var import_child_process = require("child_process");
var import_readline = __toESM(require("readline"), 1);

// src/paths.ts
var import_fs = __toESM(require("fs"), 1);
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
function nvDataDir() {
  return import_path.default.join(nvHome(), "data");
}
function nvDownloadsDir() {
  return import_path.default.join(nvDataDir(), "downloads");
}
function nvDashboardDir() {
  return process.env.NV_DASHBOARD_DIR || import_path.default.join(repoRoot(), "nv", "dashboard");
}
function ensureNvDirs() {
  import_fs.default.mkdirSync(nvDataDir(), { recursive: true });
  import_fs.default.mkdirSync(nvDownloadsDir(), { recursive: true });
}

// src/env.ts
var import_fs2 = __toESM(require("fs"), 1);
var NV_ENV_KEYS = [
  "NV_TELEGRAM_TOKEN",
  "NV_OWNER_ID",
  "NV_AUTHORIZED_USERS",
  // 9.55 (identité visuelle) : associations clé=custom_emoji_id, lues à chaud
  // par emoji.ts (format + éligibilité Premium : voir nv/src/emoji.ts).
  "NV_CUSTOM_EMOJIS",
  "NV_TOKEN",
  "NV_PORT",
  "NV_MEDIA_PORT",
  "NV_PUBLIC_URL",
  "NV_DEFAULT_QUALITY",
  "NV_DEFAULT_LANG",
  "NV_SAMA_DISABLED",
  "NV_VOIRANIME_DISABLED",
  "NEBULA_DEFAULT_ANIME_SOURCE",
  "NEBULA_ANIME_PROXY",
  "NV_UPDATE_BRANCH",
  "NV_WATCH_INTERVAL_MIN",
  "NV_WATCH_TZ",
  // 9.61 (inline photos) : chat/canal de stockage des affiches pour file_id.
  "NV_MEDIA_STORAGE_CHAT_ID"
];
var SECRET_KEYS = /* @__PURE__ */ new Set(["NV_TELEGRAM_TOKEN", "NV_TOKEN"]);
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
    return parseNvEnvRaw(import_fs2.default.readFileSync(nvEnvFile(), "utf-8"));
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
function writeNvEnvFile(values) {
  const lines = ["# nv \u2014 configuration locale (jamais commit\xE9e)"];
  for (const key of NV_ENV_KEYS) {
    if (!(key in values)) continue;
    const value = values[key];
    lines.push(`${key}=${value}`);
  }
  const fsmod = import_fs2.default;
  const file = nvEnvFile();
  const tmp = `${file}.tmp-${process.pid}`;
  fsmod.writeFileSync(tmp, `${lines.join("\n")}
`, { encoding: "utf-8", mode: 384 });
  fsmod.renameSync(tmp, file);
  try {
    fsmod.chmodSync(file, 384);
  } catch (e) {
    console.debug(`[env] writeNvEnvFile chmod failed: ${e}`);
  }
}
function maskNvEnvForDashboard(env2) {
  const out = {};
  for (const key of NV_ENV_KEYS) {
    const value = env2[key] ?? "";
    out[key] = {
      value: SECRET_KEYS.has(key) ? value ? "\u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022" : "" : value,
      secret: SECRET_KEYS.has(key)
    };
  }
  return out;
}

// src/dashauth.ts
var import_fs3 = __toESM(require("fs"), 1);
var import_path2 = __toESM(require("path"), 1);
var import_crypto = __toESM(require("crypto"), 1);
var DASH_PERMISSIONS = [
  "dashboard.overview",
  "dashboard.statistics",
  "users.view",
  "downloads.view",
  "downloads.manage",
  "queue.view",
  "queue.manage",
  "activity.view",
  "logs.view",
  "announcements.view",
  "announcements.create",
  "announcements.send",
  "announcements.history"
];
var DASH_ROLES = ["operational", "observer", "custom"];
var ROLE_BASE = {
  operational: [
    "dashboard.overview",
    "dashboard.statistics",
    "users.view",
    "downloads.view",
    "queue.view",
    "activity.view",
    "logs.view",
    "announcements.view",
    "announcements.history"
  ],
  observer: [],
  custom: []
};
function effectivePermissions(account) {
  const known = new Set(DASH_PERMISSIONS);
  const overrides = account.overrides ?? {};
  const out = [];
  const base = new Set(ROLE_BASE[account.role ?? "custom"] ?? []);
  for (const perm of DASH_PERMISSIONS) {
    const has = perm in overrides ? Boolean(overrides[perm]) : base.has(perm);
    if (has && known.has(perm)) out.push(perm);
  }
  return out;
}
function sanitizeOverrides(raw) {
  const out = {};
  if (!raw || typeof raw !== "object") return out;
  const known = new Set(DASH_PERMISSIONS);
  for (const [k, v] of Object.entries(raw)) {
    if (known.has(k)) out[k] = Boolean(v);
  }
  return out;
}
function accountStatusEffective(account, now) {
  if (!account) return "unknown";
  if (account.status === "disabled") return "disabled";
  if (account.expiresAt && Number(account.expiresAt) <= now) return "expired";
  if (!account.passwordHash) return "no-password";
  return "active";
}
function accountsFile() {
  return import_path2.default.join(nvDataDir(), "dashaccounts.json");
}
function listAccounts() {
  try {
    const parsed = JSON.parse(import_fs3.default.readFileSync(accountsFile(), "utf8"));
    if (parsed && Array.isArray(parsed.accounts)) {
      return parsed.accounts.filter((a) => a && typeof a.username === "string");
    }
  } catch (e) {
    console.debug(`[dashauth] listAccounts failed: ${e}`);
  }
  return [];
}
function writeAccounts(accounts) {
  try {
    import_fs3.default.mkdirSync(nvDataDir(), { recursive: true });
    const tmp = `${accountsFile()}.tmp-${process.pid}`;
    import_fs3.default.writeFileSync(tmp, JSON.stringify({ accounts }, null, 2), "utf8");
    import_fs3.default.renameSync(tmp, accountsFile());
  } catch (e) {
    console.warn(`[nv:sup] comptes dashboard non sauvegard\xE9s : ${e?.message || e}`);
  }
}
function saveAccounts(accounts) {
  writeAccounts(accounts);
}
function findAccount(username) {
  const key = String(username || "").trim().toLowerCase();
  return listAccounts().find((a) => String(a.username).trim().toLowerCase() === key);
}
function findAccountByTgId(tgId) {
  const id = String(tgId || "").trim();
  if (!id) return void 0;
  return listAccounts().find((a) => String(a.tgId || "").trim() === id);
}
var USERNAME_RE = /^[a-zA-Z0-9._-]{3,32}$/;
function validateAccountInput(input) {
  if (!USERNAME_RE.test(String(input.username || ""))) {
    return "Nom d'utilisateur invalide (3-32 caract\xE8res : lettres, chiffres, . _ -).";
  }
  if (String(input.password || "").length < 8) {
    return "Mot de passe trop court (8 caract\xE8res minimum).";
  }
  if (!/^\d+$/.test(String(input.tgId || "").trim())) {
    return "L'id Telegram associ\xE9 doit \xEAtre num\xE9rique.";
  }
  const role = input.role ?? "custom";
  if (!DASH_ROLES.includes(role)) return "Profil inconnu.";
  const limit = Number(input.sessionLimit ?? 2);
  if (!Number.isFinite(limit) || limit < 1 || limit > 10) {
    return "Limite de sessions invalide (1 \xE0 10).";
  }
  if (input.expiresAt != null && !(Number(input.expiresAt) > 0)) {
    return "Date d'expiration invalide.";
  }
  return null;
}
function validateAccountPatch(patch) {
  if (patch.tgId !== void 0 && !/^\d+$/.test(String(patch.tgId || "").trim())) {
    return "L'id Telegram associ\xE9 doit \xEAtre num\xE9rique.";
  }
  if (patch.role !== void 0 && !DASH_ROLES.includes(patch.role)) return "Profil inconnu.";
  if (patch.status !== void 0 && patch.status !== "active" && patch.status !== "disabled") {
    return "Statut invalide.";
  }
  if (patch.sessionLimit !== void 0) {
    const limit = Number(patch.sessionLimit);
    if (!Number.isFinite(limit) || limit < 1 || limit > 10)
      return "Limite de sessions invalide (1 \xE0 10).";
  }
  if (patch.password !== void 0 && patch.password !== "" && String(patch.password).length < 8) {
    return "Mot de passe trop court (8 caract\xE8res minimum).";
  }
  if (patch.expiresAt !== null && patch.expiresAt !== void 0 && !(Number(patch.expiresAt) > 0)) {
    return "Date d'expiration invalide.";
  }
  return null;
}
function hashPassword(password) {
  const salt = import_crypto.default.randomBytes(16).toString("hex");
  const hash = import_crypto.default.scryptSync(String(password), salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}
function verifyPassword(password, stored) {
  const parts = String(stored || "").split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt" || !parts[1] || !parts[2]) return false;
  try {
    const a = import_crypto.default.scryptSync(String(password), parts[1], 64);
    const b = Buffer.from(parts[2], "hex");
    return a.length === b.length && import_crypto.default.timingSafeEqual(a, b);
  } catch (e) {
    console.debug(`[dashauth] verifyPassword failed: ${e}`);
    return false;
  }
}
var AUDIT_CAP = 3e3;
function auditFile() {
  return import_path2.default.join(nvDataDir(), "dashaudit.json");
}
function listAudit() {
  try {
    const parsed = JSON.parse(import_fs3.default.readFileSync(auditFile(), "utf8"));
    if (parsed && Array.isArray(parsed.entries)) return parsed.entries;
  } catch (e) {
    console.debug(`[dashauth] listAudit failed: ${e}`);
  }
  return [];
}
function recordAudit(entry) {
  const entries = listAudit();
  const full = {
    id: entries.reduce((max, e) => Math.max(max, Number(e.id) || 0), 0) + 1,
    at: entry.at ?? Date.now(),
    actor: String(entry.actor || "?").slice(0, 64),
    actorTgId: entry.actorTgId ? String(entry.actorTgId).slice(0, 24) : void 0,
    action: String(entry.action || "?").slice(0, 64),
    target: entry.target ? String(entry.target).slice(0, 128) : void 0,
    result: entry.result === "error" ? "error" : "ok",
    reason: entry.reason ? String(entry.reason).slice(0, 200) : void 0,
    changes: entry.changes,
    sessionId: entry.sessionId ? String(entry.sessionId).slice(0, 48) : void 0,
    ip: entry.ip ? String(entry.ip).slice(0, 64) : void 0
  };
  entries.push(full);
  if (entries.length > AUDIT_CAP) entries.splice(0, entries.length - AUDIT_CAP);
  try {
    import_fs3.default.mkdirSync(nvDataDir(), { recursive: true });
    const tmp = `${auditFile()}.tmp-${process.pid}`;
    import_fs3.default.writeFileSync(tmp, JSON.stringify({ entries }, null, 2), "utf8");
    import_fs3.default.renameSync(tmp, auditFile());
  } catch (e) {
    console.debug(`[dashauth] recordAudit write failed: ${e}`);
  }
  return full;
}
var LOGINS_CAP = 3e3;
function loginsFile() {
  return import_path2.default.join(nvDataDir(), "dashlogins.json");
}
function listLogins() {
  try {
    const parsed = JSON.parse(import_fs3.default.readFileSync(loginsFile(), "utf8"));
    if (parsed && Array.isArray(parsed.events)) return parsed.events;
  } catch (e) {
    console.debug(`[dashauth] listLogins failed: ${e}`);
  }
  return [];
}
function writeLogins(events) {
  try {
    import_fs3.default.mkdirSync(nvDataDir(), { recursive: true });
    const tmp = `${loginsFile()}.tmp-${process.pid}`;
    import_fs3.default.writeFileSync(tmp, JSON.stringify({ events }, null, 2), "utf8");
    import_fs3.default.renameSync(tmp, loginsFile());
  } catch (e) {
    console.debug(`[dashauth] writeLogins failed: ${e}`);
  }
}
function recordLogin(event) {
  const events = listLogins();
  const full = {
    ...event,
    id: events.reduce((max, e) => Math.max(max, Number(e.id) || 0), 0) + 1,
    at: event.at ?? Date.now(),
    account: String(event.account || "?").slice(0, 64),
    ip: String(event.ip || "?").slice(0, 64)
  };
  events.push(full);
  if (events.length > LOGINS_CAP) events.splice(0, events.length - LOGINS_CAP);
  writeLogins(events);
  return full;
}
function updateLoginEvent(id, patch) {
  const events = listLogins();
  const idx = events.findIndex((e) => Number(e.id) === Number(id));
  if (idx < 0) return;
  events[idx] = { ...events[idx], ...patch };
  writeLogins(events);
}
function parseUserAgent(uaRaw) {
  const ua = String(uaRaw || "");
  if (!ua) return { browser: "inconnu", os: "inconnu", device: "inconnu" };
  let browser = "inconnu";
  let browserVersion = "";
  const browsers = [
    [/Edg(?:e|A|iOS)?\/([\d.]+)/, "Edge"],
    [/OPR\/([\d.]+)/, "Opera"],
    [/Chrome\/([\d.]+)/, "Chrome"],
    [/Firefox\/([\d.]+)/, "Firefox"],
    [/Version\/([\d.]+).*Safari/, "Safari"],
    [/Safari\/([\d.]+)/, "Safari"]
  ];
  for (const [re, name] of browsers) {
    const m = re.exec(ua);
    if (m) {
      browser = name;
      browserVersion = m[1] || "";
      break;
    }
  }
  let os2 = "inconnu";
  if (/Windows NT 10/.test(ua)) os2 = "Windows 10+";
  else if (/Windows/.test(ua)) os2 = "Windows";
  else if (/Android ([\d.]+)/.test(ua))
    os2 = `Android ${(/Android ([\d.]+)/.exec(ua) || [])[1] || ""}`.trim();
  else if (/iPhone|iPad|iPod/.test(ua)) os2 = "iOS";
  else if (/Mac OS X ([\d_.]+)/.test(ua)) os2 = "macOS";
  else if (/CrOS/.test(ua)) os2 = "ChromeOS";
  else if (/Linux/.test(ua)) os2 = "Linux";
  let device = "ordinateur";
  if (/iPad|Tablet|Android(?!.*Mobile)/i.test(ua)) device = "tablette";
  else if (/Mobi|iPhone|Android.*Mobile/i.test(ua)) device = "t\xE9l\xE9phone";
  const browserLabel = browserVersion ? `${browser} ${browserVersion.split(".")[0]}` : browser;
  return { browser: browserLabel, os: os2, device };
}
var NOTIFY_CATEGORIES = [
  "security",
  "botOffline",
  "downloads",
  "queue",
  "announcements",
  "adminActivity"
];
var NOTIFY_CATEGORY_LABELS = {
  security: "Alertes de s\xE9curit\xE9",
  botOffline: "Bot hors ligne",
  downloads: "\xC9checs de t\xE9l\xE9chargement r\xE9p\xE9t\xE9s",
  queue: "File bloqu\xE9e",
  announcements: "\xC9checs d'annonce",
  adminActivity: "Activit\xE9 administrative importante"
};
var DEFAULT_NOTIFY_SETTINGS = {
  categories: {
    security: { enabled: true, recipients: [] },
    botOffline: { enabled: true, recipients: [] },
    downloads: { enabled: false, recipients: [] },
    queue: { enabled: false, recipients: [] },
    announcements: { enabled: true, recipients: [] },
    adminActivity: { enabled: false, recipients: [] }
  }
};
var NOTIFY_CAP = 500;
function notifyFile() {
  return import_path2.default.join(nvDataDir(), "dashnotify.json");
}
function loadNotifySettings() {
  try {
    const parsed = JSON.parse(import_fs3.default.readFileSync(notifyFile(), "utf8"));
    if (parsed && parsed.settings && typeof parsed.settings === "object") {
      const out = JSON.parse(JSON.stringify(DEFAULT_NOTIFY_SETTINGS));
      for (const cat of NOTIFY_CATEGORIES) {
        const raw = parsed.settings.categories?.[cat];
        if (raw && typeof raw === "object") {
          out.categories[cat].enabled = Boolean(raw.enabled);
          out.categories[cat].recipients = Array.isArray(raw.recipients) ? raw.recipients.map((r) => String(r).slice(0, 64)).slice(0, 20) : [];
        }
      }
      return out;
    }
  } catch (e) {
    console.debug(`[dashauth] loadNotifySettings failed: ${e}`);
  }
  return JSON.parse(JSON.stringify(DEFAULT_NOTIFY_SETTINGS));
}
function saveNotifySettings(settings) {
  const items = listNotifications();
  try {
    import_fs3.default.mkdirSync(nvDataDir(), { recursive: true });
    const tmp = `${notifyFile()}.tmp-${process.pid}`;
    import_fs3.default.writeFileSync(tmp, JSON.stringify({ settings, items }, null, 2), "utf8");
    import_fs3.default.renameSync(tmp, notifyFile());
  } catch (e) {
    console.debug(`[dashauth] saveNotifySettings failed: ${e}`);
  }
}
function listNotifications() {
  try {
    const parsed = JSON.parse(import_fs3.default.readFileSync(notifyFile(), "utf8"));
    if (parsed && Array.isArray(parsed.items)) return parsed.items;
  } catch (e) {
    console.debug(`[dashauth] listNotifications failed: ${e}`);
  }
  return [];
}
function writeNotifications(items, settings) {
  try {
    import_fs3.default.mkdirSync(nvDataDir(), { recursive: true });
    const tmp = `${notifyFile()}.tmp-${process.pid}`;
    import_fs3.default.writeFileSync(tmp, JSON.stringify({ settings, items }, null, 2), "utf8");
    import_fs3.default.renameSync(tmp, notifyFile());
  } catch (e) {
    console.debug(`[dashauth] writeNotifications failed: ${e}`);
  }
}
function pushNotification(category, title, message, extraRecipients = []) {
  const settings = loadNotifySettings();
  const cfg = settings.categories[category] ?? { enabled: false, recipients: [] };
  if (!cfg.enabled && category !== "security") return null;
  const items = listNotifications();
  const recipients = [
    "__owner__",
    ...new Set([...cfg.recipients || [], ...extraRecipients].map((r) => String(r).slice(0, 64)))
  ];
  const item = {
    id: items.reduce((max, i) => Math.max(max, Number(i.id) || 0), 0) + 1,
    at: Date.now(),
    category,
    title: String(title).slice(0, 120),
    message: String(message).slice(0, 600),
    recipients,
    readBy: []
  };
  items.push(item);
  if (items.length > NOTIFY_CAP) items.splice(0, items.length - NOTIFY_CAP);
  writeNotifications(items, settings);
  return item;
}
function markNotificationRead(id, account) {
  const settings = loadNotifySettings();
  const items = listNotifications();
  const idx = items.findIndex((i) => Number(i.id) === Number(id));
  if (idx < 0) return;
  const key = account === "__owner__" ? "__owner__" : account;
  if (!items[idx].readBy.includes(key)) items[idx].readBy.push(key);
  writeNotifications(items, settings);
}
var DEFAULT_DASH_SETTINGS = {
  maintenance: {
    enabled: false,
    message: "Maintenance en cours \u2014 le dashboard est temporairement r\xE9serv\xE9 au propri\xE9taire."
  }
};
function dashSettingsFile() {
  return import_path2.default.join(nvDataDir(), "dashsettings.json");
}
function loadDashSettings() {
  try {
    const parsed = JSON.parse(import_fs3.default.readFileSync(dashSettingsFile(), "utf8"));
    if (parsed && typeof parsed === "object" && parsed.maintenance) {
      return {
        maintenance: {
          enabled: Boolean(parsed.maintenance.enabled),
          message: String(
            parsed.maintenance.message || DEFAULT_DASH_SETTINGS.maintenance.message
          ).slice(0, 300)
        }
      };
    }
  } catch (e) {
    console.debug(`[dashauth] loadDashSettings failed: ${e}`);
  }
  return JSON.parse(JSON.stringify(DEFAULT_DASH_SETTINGS));
}
function saveDashSettings(settings) {
  try {
    import_fs3.default.mkdirSync(nvDataDir(), { recursive: true });
    const tmp = `${dashSettingsFile()}.tmp-${process.pid}`;
    import_fs3.default.writeFileSync(tmp, JSON.stringify(settings, null, 2), "utf8");
    import_fs3.default.renameSync(tmp, dashSettingsFile());
  } catch (e) {
    console.debug(`[dashauth] saveDashSettings failed: ${e}`);
  }
}
var ANNOUNCEMENTS_CAP = 200;
function announcementsFile() {
  return import_path2.default.join(nvDataDir(), "announcements.json");
}
function listAnnouncements() {
  try {
    const parsed = JSON.parse(import_fs3.default.readFileSync(announcementsFile(), "utf8"));
    if (parsed && Array.isArray(parsed.items)) return parsed.items;
  } catch (e) {
    console.debug(`[dashauth] listAnnouncements failed: ${e}`);
  }
  return [];
}
function writeAnnouncements(items) {
  try {
    import_fs3.default.mkdirSync(nvDataDir(), { recursive: true });
    const tmp = `${announcementsFile()}.tmp-${process.pid}`;
    import_fs3.default.writeFileSync(tmp, JSON.stringify({ items }, null, 2), "utf8");
    import_fs3.default.renameSync(tmp, announcementsFile());
  } catch (e) {
    console.debug(`[dashauth] writeAnnouncements failed: ${e}`);
  }
}
function createAnnouncement(input) {
  const title = String(input.title || "").trim().slice(0, 120);
  const body = String(input.body || "").trim().slice(0, 2e3);
  if (!title) return { ok: false, error: "Titre requis." };
  if (!body) return { ok: false, error: "Message requis." };
  const items = listAnnouncements();
  const item = {
    id: items.reduce((max, i) => Math.max(max, Number(i.id) || 0), 0) + 1,
    title,
    body,
    createdBy: String(input.createdBy || "?").slice(0, 64),
    createdAt: Date.now(),
    status: "draft"
  };
  items.push(item);
  if (items.length > ANNOUNCEMENTS_CAP) items.splice(0, items.length - ANNOUNCEMENTS_CAP);
  writeAnnouncements(items);
  return { ok: true, item };
}
function updateAnnouncement(id, patch) {
  const items = listAnnouncements();
  const idx = items.findIndex((i) => Number(i.id) === Number(id));
  if (idx < 0) return;
  items[idx] = { ...items[idx], ...patch };
  writeAnnouncements(items);
}
function createAccount(input) {
  const invalid = validateAccountInput(input);
  if (invalid) return { ok: false, error: invalid };
  if (findAccount(input.username)) return { ok: false, error: "Ce nom d'utilisateur existe d\xE9j\xE0." };
  const twin = findAccountByTgId(input.tgId);
  if (twin) return { ok: false, error: `Id Telegram d\xE9j\xE0 associ\xE9 au compte \xAB ${twin.username} \xBB.` };
  const now = Date.now();
  const account = {
    username: String(input.username).trim(),
    passwordHash: hashPassword(input.password),
    tgId: String(input.tgId).trim(),
    status: "active",
    role: input.role ?? "custom",
    overrides: sanitizeOverrides(input.overrides),
    createdAt: now,
    modifiedAt: now,
    expiresAt: input.expiresAt ?? null,
    sessionLimit: Math.min(10, Math.max(1, Math.floor(Number(input.sessionLimit ?? 2)))),
    mustChangePassword: true
    // premier login : changement obligatoire
  };
  const accounts = listAccounts();
  accounts.push(account);
  writeAccounts(accounts);
  return { ok: true, account };
}
function updateAccount(username, patch) {
  const invalid = validateAccountPatch(patch);
  if (invalid) return { ok: false, error: invalid };
  const accounts = listAccounts();
  const key = String(username || "").trim().toLowerCase();
  const idx = accounts.findIndex((a) => String(a.username).trim().toLowerCase() === key);
  if (idx < 0) return { ok: false, error: "Compte introuvable." };
  const account = accounts[idx];
  const changes = [];
  const before = { ...account };
  if (patch.tgId !== void 0 && patch.tgId !== account.tgId) {
    const twin = findAccountByTgId(patch.tgId);
    if (twin && twin.username !== account.username) {
      return { ok: false, error: `Id Telegram d\xE9j\xE0 associ\xE9 au compte \xAB ${twin.username} \xBB.` };
    }
    changes.push({ field: "tgId", from: maskId(account.tgId), to: maskId(patch.tgId) });
    account.tgId = String(patch.tgId).trim();
  }
  if (patch.role !== void 0 && patch.role !== account.role) {
    changes.push({ field: "profil", from: account.role, to: patch.role });
    account.role = patch.role;
  }
  if (patch.overrides !== void 0) {
    account.overrides = sanitizeOverrides(patch.overrides);
    changes.push({
      field: "permissions",
      from: `${effectivePermissions(before).length} accord\xE9e(s)`,
      to: `${effectivePermissions(account).length} accord\xE9e(s)`
    });
  }
  if (patch.status !== void 0 && patch.status !== account.status) {
    changes.push({ field: "statut", from: account.status, to: patch.status });
    account.status = patch.status;
  }
  if (patch.expiresAt !== void 0) {
    const from = account.expiresAt ? new Date(account.expiresAt).toISOString() : "jamais";
    const to = patch.expiresAt ? new Date(patch.expiresAt).toISOString() : "jamais";
    if (from !== to) changes.push({ field: "expiration", from, to });
    account.expiresAt = patch.expiresAt ?? null;
    account.expiredNotifiedAt = void 0;
  }
  if (patch.sessionLimit !== void 0) {
    const limit = Math.min(10, Math.max(1, Math.floor(Number(patch.sessionLimit))));
    if (limit !== account.sessionLimit) {
      changes.push({
        field: "limite de sessions",
        from: String(account.sessionLimit),
        to: String(limit)
      });
      account.sessionLimit = limit;
    }
  }
  if (patch.password !== void 0 && patch.password !== "") {
    account.passwordHash = hashPassword(patch.password);
    account.mustChangePassword = patch.mustChangePassword ?? true;
    changes.push({ field: "mot de passe", from: "(ancien)", to: "(r\xE9initialis\xE9)" });
  } else if (patch.password === "") {
    account.passwordHash = "";
    account.mustChangePassword = true;
    changes.push({ field: "mot de passe", from: "(ancien)", to: "(non d\xE9fini \u2014 \xE0 d\xE9finir)" });
  }
  if (patch.mustChangePassword !== void 0) account.mustChangePassword = patch.mustChangePassword;
  account.modifiedAt = Date.now();
  accounts[idx] = account;
  writeAccounts(accounts);
  return { ok: true, changes, account };
}
function deleteAccount(username) {
  const accounts = listAccounts();
  const key = String(username || "").trim().toLowerCase();
  const idx = accounts.findIndex((a) => String(a.username).trim().toLowerCase() === key);
  if (idx < 0) return { ok: false, error: "Compte introuvable." };
  accounts.splice(idx, 1);
  writeAccounts(accounts);
  return { ok: true };
}
function maskId(id) {
  const s = String(id ?? "");
  if (!s) return "\u2014";
  if (s.length <= 4) return "\u2022\u2022" + s.slice(-1);
  return `${s.slice(0, 2)}\u2022\u2022\u2022\u2022${s.slice(-2)}`;
}
function buildBackup() {
  const payload = {
    accounts: listAccounts().map(({ passwordHash, ...rest }) => rest),
    // JAMAIS de hash
    notifySettings: loadNotifySettings(),
    dashSettings: loadDashSettings(),
    audit: listAudit(),
    announcements: listAnnouncements()
  };
  return {
    schema: "nv-dash-backup-1",
    createdAt: Date.now(),
    sha256: sha256Canonical(payload),
    payload
  };
}
function sha256Canonical(payload) {
  return import_crypto.default.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}
function parseBackup(data) {
  let parsed;
  try {
    parsed = JSON.parse(String(data));
  } catch (e) {
    console.debug(`[dashauth] parseBackup failed: ${e}`);
    return { ok: false, error: "Fichier illisible (JSON invalide)." };
  }
  if (!parsed || typeof parsed !== "object")
    return { ok: false, error: "Format de sauvegarde invalide." };
  if (parsed.schema !== "nv-dash-backup-1") {
    return {
      ok: false,
      error: "Sch\xE9ma incompatible \u2014 cette sauvegarde ne correspond pas \xE0 ce dashboard."
    };
  }
  const payload = parsed.payload;
  if (!payload || typeof payload !== "object" || !Array.isArray(payload.accounts) || !Array.isArray(payload.audit)) {
    return { ok: false, error: "Sauvegarde incompl\xE8te (comptes/journal manquants)." };
  }
  const expected = sha256Canonical(payload);
  if (String(parsed.sha256 || "") !== expected) {
    return {
      ok: false,
      error: "Int\xE9grit\xE9 INVALIDE (somme de contr\xF4le diff\xE9rente) \u2014 sauvegarde corrompue ou modifi\xE9e."
    };
  }
  return { ok: true, backup: parsed };
}
function applyBackup(backup) {
  const accounts = backup.payload.accounts.filter((a) => a && typeof a.username === "string" && USERNAME_RE.test(a.username)).map((a) => ({
    username: String(a.username),
    passwordHash: "",
    // jamais restauré
    tgId: /^\d+$/.test(String(a.tgId || "")) ? String(a.tgId) : "",
    status: a.status === "disabled" ? "disabled" : "active",
    role: DASH_ROLES.includes(a.role) ? a.role : "custom",
    overrides: sanitizeOverrides(a.overrides),
    createdAt: Number(a.createdAt) || Date.now(),
    modifiedAt: Date.now(),
    expiresAt: a.expiresAt ? Number(a.expiresAt) : null,
    sessionLimit: Math.min(10, Math.max(1, Math.floor(Number(a.sessionLimit) || 2))),
    mustChangePassword: true
  }));
  writeAccounts(accounts);
  const current = listAudit();
  const byId = /* @__PURE__ */ new Map();
  for (const e of [...backup.payload.audit, ...current]) byId.set(Number(e.id) || 0, e);
  const merged = Array.from(byId.values()).sort((a, b) => a.id - b.id).slice(-AUDIT_CAP);
  try {
    import_fs3.default.mkdirSync(nvDataDir(), { recursive: true });
    import_fs3.default.writeFileSync(auditFile(), JSON.stringify({ entries: merged }, null, 2), "utf8");
  } catch (e) {
    console.debug(`[dashauth] applyBackup audit write failed: ${e}`);
  }
  const notify = loadNotifySettings();
  for (const cat of NOTIFY_CATEGORIES) {
    const raw = backup.payload.notifySettings?.categories?.[cat];
    if (raw && typeof raw === "object") {
      notify.categories[cat].enabled = Boolean(raw.enabled);
      notify.categories[cat].recipients = Array.isArray(raw.recipients) ? raw.recipients.map(String).slice(0, 20) : [];
    }
  }
  saveNotifySettings(notify);
  const settings = loadDashSettings();
  if (backup.payload.dashSettings?.maintenance) {
    settings.maintenance = {
      enabled: Boolean(backup.payload.dashSettings.maintenance.enabled),
      message: String(
        backup.payload.dashSettings.maintenance.message || settings.maintenance.message
      ).slice(0, 300)
    };
  }
  saveDashSettings(settings);
  if (Array.isArray(backup.payload.announcements) && backup.payload.announcements.length > 0) {
    writeAnnouncements(backup.payload.announcements.slice(-ANNOUNCEMENTS_CAP));
  }
  return {
    accounts: accounts.length,
    auditMerged: merged.length,
    announcements: Array.isArray(backup.payload.announcements) ? backup.payload.announcements.length : 0,
    notifyCategories: NOTIFY_CATEGORIES.length,
    maintenanceEnabled: settings.maintenance.enabled,
    sessionsRevoked: 0
    // rempli par l'appelant (les sessions vivent en mémoire)
  };
}
function sessionsToEvictForLimit(active, limit, incoming = 0) {
  const alive = active.filter((s) => !s.revokedAt);
  const max = Math.max(incoming > 0 ? 0 : 1, Math.floor(limit));
  const excess = alive.length + Math.max(0, incoming) - max;
  if (excess <= 0) return [];
  return [...alive].sort((a, b) => a.createdAt - b.createdAt).slice(0, excess);
}
function filterLoginEvents(events, filters) {
  return events.filter((e) => {
    if (filters.account && !String(e.account).toLowerCase().includes(filters.account.toLowerCase()))
      return false;
    if (filters.ip && !String(e.ip).includes(filters.ip)) return false;
    if (filters.kind && e.kind !== filters.kind) return false;
    if (filters.from && e.at < filters.from) return false;
    if (filters.to && e.at > filters.to) return false;
    if (filters.status) {
      const revoked = Boolean(e.revokedAt);
      const expired = !revoked && e.expiresAt != null && e.expiresAt <= Date.now();
      const active = !revoked && !expired && Boolean(e.sessionId);
      if (filters.status === "active" && !active) return false;
      if (filters.status === "revoked" && !revoked) return false;
      if (filters.status === "expired" && !expired) return false;
      if (filters.status === "failed" && e.success) return false;
      if (filters.status === "success" && !e.success) return false;
    }
    return true;
  });
}
function loginsToCsv(events) {
  const esc = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const header = [
    "id",
    "compte",
    "type",
    "tgId",
    "succes",
    "date",
    "ip",
    "navigateur",
    "os",
    "appareil",
    "duree_min",
    "derniere_activite",
    "revocation"
  ];
  const rows = events.map((e) => {
    const durationMin = e.logoutAt ? Math.round((e.logoutAt - e.at) / 6e4) : e.revokedAt ? Math.round((e.revokedAt - e.at) / 6e4) : "";
    return [
      e.id,
      e.account,
      e.kind,
      maskId(e.tgId),
      e.success ? "oui" : "non",
      new Date(e.at).toISOString(),
      e.ip,
      e.browser || "",
      e.os || "",
      e.device || "",
      durationMin,
      e.lastActivityAt ? new Date(e.lastActivityAt).toISOString() : "",
      e.revokedReason || ""
    ].map(esc).join(",");
  });
  return [header.map(esc).join(","), ...rows].join("\r\n");
}
function loginsToMarkdown(events) {
  const lines = [
    "# Historique des connexions \u2014 dashboard nv",
    "",
    `G\xE9n\xE9r\xE9 le ${(/* @__PURE__ */ new Date()).toISOString()} \xB7 ${events.length} \xE9v\xE9nement(s)`,
    ""
  ];
  lines.push(
    "| # | Compte | Type | Succ\xE8s | Date | IP | Navigateur | OS | Appareil | Dur\xE9e | Statut |"
  );
  lines.push(
    "|---|--------|------|--------|------|-----|-----------|-----|----------|-------|--------|"
  );
  for (const e of events) {
    const durationMin = e.logoutAt ? Math.round((e.logoutAt - e.at) / 6e4) : e.revokedAt ? Math.round((e.revokedAt - e.at) / 6e4) : "\u2014";
    const status = e.revokedAt ? `r\xE9voqu\xE9e (${e.revokedReason || "?"})` : e.success ? "r\xE9ussie" : `\xE9chec (${e.reason || "?"})`;
    lines.push(
      `| ${e.id} | ${e.account} | ${e.kind} | ${e.success ? "\u2713" : "\u2717"} | ${new Date(e.at).toISOString()} | ${e.ip} | ${e.browser || "\u2014"} | ${e.os || "\u2014"} | ${e.device || "\u2014"} | ${durationMin} min | ${status} |`
    );
  }
  return lines.join("\n");
}

// src/access.ts
function parseAuthorizedIds(raw, ownerId) {
  const owner = String(ownerId ?? "").trim();
  const out = [];
  for (const part of String(raw || "").split(/[,\s]+/)) {
    const id = part.trim();
    if (!id || !/^\d+$/.test(id)) continue;
    if (owner && id === owner) continue;
    if (!out.includes(id)) out.push(id);
  }
  return out;
}

// src/supervisor.ts
var env = readNvEnv();
var log = (message) => console.log(`[nv:sup] ${message}`);
if (!env.panelToken) {
  console.error(`[nv:sup] NV_TOKEN manquant \u2014 r\xE8gle-le dans ${nvEnvFile()} (jeton du dashboard).`);
  process.exit(1);
}
ensureNvDirs();
var BOT_BIN = (() => {
  const beside = import_path3.default.join(moduleDir(), "nv-bot.cjs");
  if (import_fs4.default.existsSync(beside)) return beside;
  return import_path3.default.join(process.cwd(), "dist", "nv-bot.cjs");
})();
var bot = {
  child: null,
  state: "stopped",
  startedAt: 0,
  restarts: 0,
  intentionalStop: true,
  restartTimer: null,
  backoffMs: 0
};
var LOG_RING = [];
var LOG_LIMIT = 600;
function pushLog(line) {
  LOG_RING.push(line);
  if (LOG_RING.length > LOG_LIMIT) LOG_RING.splice(0, LOG_RING.length - LOG_LIMIT);
}
function computeBackoff(restarts) {
  return Math.min(5e3 * Math.pow(2, Math.max(1, restarts) - 1), 6e4);
}
function spawnBot() {
  if (!import_fs4.default.existsSync(BOT_BIN)) {
    log(`bot introuvable : ${BOT_BIN} \u2014 lance le build (nv update).`);
    bot.state = "stopped";
    return false;
  }
  bot.intentionalStop = false;
  bot.state = "starting";
  bot.startedAt = Date.now();
  const child = (0, import_child_process.spawn)(process.execPath, ["--max-old-space-size=128", BOT_BIN], {
    cwd: import_path3.default.dirname(BOT_BIN),
    env: { ...process.env, NV_HOME: nvHome() },
    stdio: ["ignore", "pipe", "pipe"]
  });
  bot.child = child;
  log(`bot lanc\xE9 (PID ${child.pid})`);
  pushLog(`[nv:sup] bot lanc\xE9 (PID ${child.pid})`);
  for (const stream of [child.stdout, child.stderr]) {
    if (!stream) continue;
    import_readline.default.createInterface({ input: stream }).on("line", (line) => {
      pushLog(`[nv:bot] ${line}`);
      console.log(`[nv:bot] ${line}`);
    }).on("error", () => {
    });
  }
  child.on("error", (err) => {
    log(`\xE9chec du lancement : ${err.message}`);
    bot.state = "stopped";
    bot.child = null;
  });
  child.on("exit", (code, signal) => {
    bot.child = null;
    if (bot.intentionalStop) {
      bot.state = "stopped";
      log(`bot arr\xEAt\xE9 (${signal || `code ${code}`})`);
      pushLog(`[nv:sup] bot arr\xEAt\xE9 (${signal || `code ${code}`})`);
      return;
    }
    bot.restarts += 1;
    bot.backoffMs = computeBackoff(bot.restarts);
    bot.state = "backoff";
    log(
      `bot mort (${signal || `code ${code}`}) \u2014 relance dans ${Math.round(bot.backoffMs / 1e3)} s`
    );
    pushNotification(
      "botOffline",
      "Bot hors ligne",
      `Le bot nv s'est arr\xEAt\xE9 (${signal || `code ${code}`}) \u2014 relance automatique dans ${Math.round(bot.backoffMs / 1e3)} s (red\xE9marrage n\xB0${bot.restarts}).`
    );
    pushLog(`[nv:sup] bot mort \u2014 relance dans ${Math.round(bot.backoffMs / 1e3)} s`);
    bot.restartTimer = setTimeout(() => {
      bot.restartTimer = null;
      if (!bot.intentionalStop) spawnBot();
    }, bot.backoffMs);
    bot.restartTimer.unref?.();
  });
  return true;
}
function stopBot() {
  return new Promise((resolve) => {
    if (bot.restartTimer) {
      clearTimeout(bot.restartTimer);
      bot.restartTimer = null;
    }
    const child = bot.child;
    bot.intentionalStop = true;
    bot.state = "stopped";
    if (!child || child.exitCode !== null) {
      resolve();
      return;
    }
    child.once("exit", () => resolve());
    try {
      child.kill("SIGTERM");
    } catch (e) {
      console.debug(`[supervisor] SIGTERM failed: ${e}`);
      resolve();
    }
    setTimeout(() => {
      if (child.exitCode === null) {
        try {
          child.kill("SIGKILL");
        } catch (e) {
          console.debug(`[supervisor] SIGKILL failed: ${e}`);
        }
      }
    }, 5e3).unref();
  });
}
async function startBot() {
  if (process.env.NV_NO_BOT === "1") return { ok: true };
  if (bot.child && bot.child.exitCode === null) return { ok: true };
  return spawnBot() ? { ok: true } : { ok: false, error: `bot introuvable (${BOT_BIN})` };
}
var SESSION_TTL_MS = 24 * 60 * 6e4;
var LOGIN_WINDOW_MS = 6e4;
var LOGIN_MAX = Number(process.env.NV_LOGIN_MAX || 8);
var loginAttempts = /* @__PURE__ */ new Map();
function loginThrottled(peer) {
  const now = Date.now();
  const entry = loginAttempts.get(peer);
  if (!entry || entry.resetAt < now) {
    loginAttempts.set(peer, { count: 1, resetAt: now + LOGIN_WINDOW_MS });
    return false;
  }
  entry.count += 1;
  return entry.count > LOGIN_MAX;
}
var sessions = /* @__PURE__ */ new Map();
function clientIp(req) {
  return String(req.socket.remoteAddress || "?").replace(/^::ffff:/, "");
}
function createSession(kind, username, ip, userAgent) {
  const id = import_crypto2.default.randomBytes(24).toString("hex");
  const now = Date.now();
  const session = {
    id,
    kind,
    username,
    createdAt: now,
    lastSeenAt: now,
    expiresAt: now + SESSION_TTL_MS,
    ip,
    userAgent: String(userAgent || "").slice(0, 256)
  };
  sessions.set(id, session);
  return session;
}
function revokeSession(id, reason) {
  const session = sessions.get(id);
  if (!session || session.revokedAt) return 0;
  session.revokedAt = Date.now();
  session.revokedReason = String(reason).slice(0, 120);
  if (session.loginEventId) {
    updateLoginEvent(session.loginEventId, {
      revokedAt: session.revokedAt,
      revokedReason: session.revokedReason
    });
  }
  return 1;
}
function revokeSessionsOf(username, reason) {
  let count = 0;
  for (const session of sessions.values()) {
    if (session.kind === "subadmin" && session.username === username) {
      count += revokeSession(session.id, reason);
    }
  }
  return count;
}
function activeSessionsOf(username) {
  const now = Date.now();
  return Array.from(sessions.values()).filter(
    (s) => s.kind === "subadmin" && s.username === username && !s.revokedAt && s.expiresAt > now
  );
}
function sessionFromRequest(req) {
  const cookie = String(req.headers.cookie || "");
  const match = /(?:^|;\s*)nv_session=([0-9a-f]{48})/.exec(cookie);
  if (!match) return null;
  const session = sessions.get(match[1]);
  const now = Date.now();
  if (!session || session.revokedAt || session.expiresAt <= now) {
    if (session && !session.revokedAt && session.expiresAt <= now) {
      revokeSession(session.id, "expir\xE9e");
    }
    return null;
  }
  if (session.kind === "subadmin") {
    const account = findAccount(session.username);
    const status = accountStatusEffective(account, now);
    if (!account || status !== "active") {
      revokeSession(
        session.id,
        status === "no-password" ? "mot de passe non d\xE9fini" : `compte ${status}`
      );
      return null;
    }
  }
  session.lastSeenAt = now;
  session.expiresAt = now + SESSION_TTL_MS;
  if (session.loginEventId && now - (session.lastActivityWriteAt ?? 0) > 6e4) {
    session.lastActivityWriteAt = now;
    updateLoginEvent(session.loginEventId, { lastActivityAt: now, expiresAt: session.expiresAt });
  }
  return session;
}
function auditAction(session, action, opts = {}, ip) {
  recordAudit({
    actor: session ? session.kind === "owner" ? "owner" : session.username : "anonyme",
    actorTgId: session && session.kind === "subadmin" ? findAccount(session.username)?.tgId : void 0,
    action,
    target: opts.target,
    result: opts.result ?? "ok",
    reason: opts.reason,
    changes: opts.changes,
    sessionId: session?.id,
    ip: ip ?? (session ? session.ip : void 0)
  });
}
function hasPerm(session, perm) {
  if (!session) return false;
  if (session.kind === "owner") return true;
  const account = findAccount(session.username);
  if (!account || accountStatusEffective(account, Date.now()) !== "active") return false;
  return effectivePermissions(account).includes(perm);
}
function unreadNotificationsOf(session) {
  if (!session) return 0;
  const me = session.kind === "owner" ? "__owner__" : session.username;
  return listNotifications().filter((n) => n.recipients.includes(me) && !n.readBy.includes(me)).length;
}
function isOwnerSession(session) {
  return Boolean(session && session.kind === "owner");
}
function maintenanceBlocks(session) {
  if (!session || session.kind === "owner") return false;
  return loadDashSettings().maintenance.enabled;
}
setInterval(() => {
  const now = Date.now();
  for (const [id, session] of sessions) {
    if (session.revokedAt) {
      sessions.delete(id);
    } else if (session.expiresAt <= now) {
      revokeSession(id, "expir\xE9e");
      sessions.delete(id);
    }
  }
  for (const [peer, a] of loginAttempts) if (a.resetAt < now - 6e4) loginAttempts.delete(peer);
  for (const account of listAccounts()) {
    if (account.expiresAt && account.expiresAt <= now && !account.expiredNotifiedAt) {
      const revoked = revokeSessionsOf(account.username, "compte expir\xE9");
      const accounts = listAccounts();
      const target = accounts.find((a) => a.username === account.username);
      if (target) {
        target.expiredNotifiedAt = now;
        target.modifiedAt = now;
        saveAccounts(accounts);
        recordAudit({
          actor: "syst\xE8me",
          action: "account_expired",
          target: account.username,
          result: "ok",
          changes: [{ field: "expiration", to: new Date(account.expiresAt).toISOString() }]
        });
      }
      pushNotification(
        "security",
        "Compte expir\xE9",
        `Le compte \xAB ${account.username} \xBB (Telegram ${maskId(account.tgId)}) a atteint sa date d'expiration \u2014 ${revoked} session(s) r\xE9voqu\xE9e(s). L'historique et l'audit sont conserv\xE9s.`
      );
    }
  }
}, 6e4).unref();
function bodyReader(req) {
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      resolve(Buffer.concat(chunks).toString("utf-8"));
    };
    const chunks = [];
    req.on("data", (c) => {
      chunks.push(c);
      if (chunks.reduce((sum, c2) => sum + c2.length, 0) > 1e5) req.destroy();
    });
    req.on("end", finish);
    req.on("close", finish);
    req.on("error", () => {
      if (done) return;
      done = true;
      resolve("");
    });
  });
}
function json(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store"
  });
  res.end(body);
}
function proxyJsonToBot(method, botPath, payload, res) {
  return new Promise((resolve) => {
    if (!bot.child || bot.child.exitCode !== null) {
      json(res, 503, { error: "Le bot nv est arr\xEAt\xE9." });
      resolve({ status: 503, body: "" });
      return;
    }
    const body = JSON.stringify(payload ?? {});
    const upstream = import_http.default.request(
      {
        host: "127.0.0.1",
        port: env.mediaPort,
        method: method || "POST",
        path: botPath,
        headers: { "content-type": "application/json", "content-length": Buffer.byteLength(body) }
      },
      (up) => {
        res.writeHead(up.statusCode || 502, up.headers);
        let raw = "";
        up.on("data", (c) => raw += c);
        up.on("end", () => {
          res.end(raw);
          resolve({ status: up.statusCode || 502, body: raw });
        });
      }
    );
    upstream.on("error", () => {
      json(res, 503, { error: "Le bot nv est injoignable." });
      resolve({ status: 503, body: "" });
    });
    upstream.end(body);
  });
}
function proxyToBot(req, res) {
  if (!bot.child || bot.child.exitCode !== null) {
    json(res, 503, { error: "Le bot nv est arr\xEAt\xE9." });
    return;
  }
  const upstream = import_http.default.request(
    {
      host: "127.0.0.1",
      port: env.mediaPort,
      method: req.method,
      path: req.url,
      headers: { accept: req.headers.accept || "", range: req.headers.range || "" }
    },
    (up) => {
      res.writeHead(up.statusCode || 502, up.headers);
      up.pipe(res);
    }
  );
  upstream.on("error", () => json(res, 503, { error: "Le bot nv est injoignable." }));
  req.pipe(upstream);
}
async function botLiveStatus() {
  if (!bot.child || bot.child.exitCode !== null) return { health: null, downloads: null };
  const fetchOne = (p) => new Promise((resolve) => {
    const req = import_http.default.get(
      { host: "127.0.0.1", port: env.mediaPort, path: p, timeout: 2e3 },
      (res) => {
        let raw = "";
        res.on("data", (c) => raw += c);
        res.on("end", () => {
          try {
            resolve(JSON.parse(raw));
          } catch (e) {
            console.debug(`[supervisor] botLiveStatus JSON parse failed: ${e}`);
            resolve(null);
          }
        });
      }
    );
    req.on("error", () => resolve(null));
    req.on("timeout", () => {
      req.destroy();
      resolve(null);
    });
  });
  const health = await fetchOne("/api/health");
  if (health && bot.state === "starting") bot.state = "running";
  const downloads = await fetchOne("/api/downloads");
  return { health, downloads };
}
var dlMonitor = {
  lastFailCount: -1,
  failStreak: 0,
  stuckLabel: "",
  stuckPercent: -1,
  stuckAt: 0,
  queueNotified: false
};
setInterval(async () => {
  try {
    if (!bot.child || bot.child.exitCode !== null) return;
    const live = await botLiveStatus();
    const d = live.downloads;
    if (!d || !Array.isArray(d.recent)) return;
    const failed = d.recent.filter((r) => r?.state === "failed").length;
    if (dlMonitor.lastFailCount >= 0) {
      if (failed > dlMonitor.lastFailCount) {
        dlMonitor.failStreak += failed - dlMonitor.lastFailCount;
        if (dlMonitor.failStreak >= 3) {
          dlMonitor.failStreak = 0;
          pushNotification(
            "downloads",
            "\xC9checs de t\xE9l\xE9chargement r\xE9p\xE9t\xE9s",
            `${failed} lot(s) en \xE9chec r\xE9cemment \u2014 consulte les journaux du bot.`
          );
        }
      } else if (failed < dlMonitor.lastFailCount) {
        dlMonitor.failStreak = 0;
      }
    }
    dlMonitor.lastFailCount = failed;
    const current = d.current ? `${d.current.label}` : "";
    const percent = d.current ? Number(d.current.percent) : -1;
    const queued = Array.isArray(d.queued) ? d.queued.length : 0;
    if (current && queued > 0 && d.current?.state === "running") {
      if (dlMonitor.stuckLabel === current && percent === dlMonitor.stuckPercent) {
        if (!dlMonitor.queueNotified && dlMonitor.stuckAt > 0 && Date.now() - dlMonitor.stuckAt > 12 * 6e4) {
          dlMonitor.queueNotified = true;
          pushNotification(
            "queue",
            "File potentiellement bloqu\xE9e",
            `\xAB ${current} \xBB n'a pas progress\xE9 depuis plus de 12 min (${queued} \xE9pisode(s) en attente).`
          );
        }
      } else {
        dlMonitor.stuckLabel = current;
        dlMonitor.stuckPercent = percent;
        dlMonitor.stuckAt = Date.now();
        dlMonitor.queueNotified = false;
      }
    } else {
      dlMonitor.stickLabel = "";
      dlMonitor.stuckPercent = -1;
      dlMonitor.stuckAt = 0;
      dlMonitor.queueNotified = false;
    }
  } catch (e) {
    console.debug(`[supervisor] dlMonitor interval failed: ${e}`);
  }
}, 6e4).unref();
var updating = false;
function resolveUpdateBranch(configured, currentRef) {
  const cfg = String(configured || "").trim();
  if (cfg && /^[A-Za-z0-9._/-]{1,60}$/.test(cfg)) return cfg;
  const ref = String(currentRef || "").trim();
  return !ref || ref === "HEAD" ? "main" : ref;
}
function updateSafetyPlan(porcelain) {
  const files = String(porcelain || "").split(/\r?\n/).map((l) => l.trim()).filter((l) => l.length > 0).slice(0, 50);
  return files.length === 0 ? { mode: "clean", files } : { mode: "stash", files };
}
async function runUpdate() {
  if (updating) return { ok: false, error: "Une mise \xE0 jour est d\xE9j\xE0 en cours." };
  updating = true;
  pushLog("[nv:sup] UPDATE : arr\xEAt du bot\u2026");
  await stopBot();
  pushLog("[nv:sup] UPDATE : git fetch/reset + build (30-60 s)\u2026");
  const ok = await new Promise((resolve) => {
    const child = (0, import_child_process.spawn)(
      // 9.51 (audit P1.C) : l'update ne DÉTRUIT plus les modifs locales —
      // elles sont STASHÉES avant le reset, restaurées après le build. En cas
      // de conflit au pop, le stash est conservé (git ne le drop pas) et le
      // log l'explique : jamais de perte silencieuse. Racine du dépôt
      // résolue depuis le bundle — jamais cwd (terrain 13/12).
      // 9.51 (audit B7) : branche = NV_UPDATE_BRANCH sinon branche courante.
      "/bin/sh",
      [
        "-c",
        // 9.51 (B7) : branche = $NV_UPDATE_REF (passé par l'env du child,
        // depuis env.updateBranch — déjà validé par resolveUpdateBranch),
        // sinon branche courante, sinon main. Aucune expansion shell exotique.
        'REF="$NV_UPDATE_REF"; if [ -z "$REF" ]; then REF=$(git rev-parse --abbrev-ref HEAD 2>/dev/null); fi; case "$REF" in HEAD|"") REF=main;; esac; echo "[nv:upd] branche : $REF"; DIRTY=$(git status --porcelain 2>/dev/null | head -n 50); STASHED=0; if [ -n "$DIRTY" ]; then   echo "[nv:upd] modifs locales d\xE9tect\xE9es \u2014 mises de c\xF4t\xE9 (git stash) :"; echo "$DIRTY";   if git stash push -u -m "nv-update $(date -u +%FT%TZ)" >/dev/null 2>&1; then STASHED=1;   else echo "[nv:upd] STASH IMPOSSIBLE \u2014 update REFUS\xC9 (modifs locales prot\xE9g\xE9es)."; exit 1; fi; fi; if ! (git fetch origin "$REF" && git reset --hard FETCH_HEAD); then   echo "[nv:upd] fetch/reset impossible.";   if [ "$STASHED" = "1" ]; then git stash pop || echo "[nv:upd] stash conserv\xE9"; fi;   exit 1; fi; if ! npm run build; then   echo "[nv:upd] build \xE9chou\xE9.";   if [ "$STASHED" = "1" ]; then git stash pop || echo "[nv:upd] stash conserv\xE9"; fi;   exit 1; fi; if [ "$STASHED" = "1" ]; then   git stash pop || echo "[nv:upd] CONFLIT au restaurage \u2014 modifs CONSERV\xC9ES dans git stash (r\xE9sous \xE0 la main : git stash list)"; fi; exit 0'
      ],
      {
        cwd: repoRoot(),
        env: { ...process.env, NV_UPDATE_REF: resolveUpdateBranch(env.updateBranch, "") },
        stdio: ["ignore", "pipe", "pipe"]
      }
    );
    for (const stream of [child.stdout, child.stderr]) {
      if (!stream) continue;
      import_readline.default.createInterface({ input: stream }).on("line", (line) => {
        pushLog(`[nv:upd] ${line}`);
        console.log(`[nv:upd] ${line}`);
      }).on("error", () => {
      });
    }
    child.on("error", () => resolve(false));
    child.on("exit", (code) => resolve(code === 0));
  });
  if (!ok) {
    pushLog("[nv:sup] UPDATE \xC9CHOU\xC9E \u2014 relance du bot sur le code actuel.");
    updating = false;
    await startBot();
    return { ok: false, error: "git/build a \xE9chou\xE9 \u2014 voir les logs." };
  }
  pushLog("[nv:sup] UPDATE r\xE9ussie \u2014 relance du bot\u2026");
  updating = false;
  await startBot();
  return { ok: true };
}
function serveDashboardFile(pathname, req, res) {
  if (!/^\/[A-Za-z0-9_-]+\.html$/.test(pathname) && !pathname.startsWith("/assets/")) return false;
  const cleanPath = pathname.split("#")[0].split("?")[0].replace(/\/+$/, "");
  if (!cleanPath) return false;
  const rel = cleanPath.replace(/^\//, "");
  if (!rel) return false;
  const root = import_path3.default.resolve(nvDashboardDir());
  const file = import_path3.default.resolve(root, rel);
  if (file !== root && !file.startsWith(root + import_path3.default.sep)) return false;
  const isAsset = rel.startsWith("assets/");
  const ext = import_path3.default.extname(file).toLowerCase();
  const mimes = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".svg": "image/svg+xml",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".ico": "image/x-icon",
    ".txt": "text/plain; charset=utf-8",
    ".webp": "image/webp",
    ".woff2": "font/woff2"
  };
  const type = mimes[ext];
  if (!type) return false;
  let data;
  try {
    data = import_fs4.default.readFileSync(file);
  } catch (e) {
    console.debug(`[supervisor] serveStatic fs.readFileSync failed: ${e}`);
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("introuvable");
    return true;
  }
  res.writeHead(200, {
    "content-type": type,
    "cache-control": isAsset ? "public, max-age=604800, immutable" : "no-store",
    "x-content-type-options": "nosniff"
  });
  res.end(req.method === "HEAD" ? void 0 : data);
  return true;
}
var server = import_http.default.createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://local");
  let pathname = url.pathname;
  if (/^\/(?:d|api\/media\/download|b|t|p)\//.test(pathname)) {
    proxyToBot(req, res);
    return;
  }
  if (pathname === "/api/health") {
    json(res, 200, {
      status: "ok",
      app: "nv",
      mode: "supervisor",
      botState: updating ? "updating" : bot.state,
      pid: process.pid,
      uptimeSeconds: Math.floor(process.uptime())
    });
    return;
  }
  if (pathname === "/api/auth/login" && req.method === "POST") {
    const ip = clientIp(req);
    const userAgent = String(req.headers["user-agent"] || "");
    if (loginThrottled(ip)) {
      recordLogin({
        account: "?",
        kind: "owner",
        success: false,
        reason: "limite de tentatives (429)",
        ip,
        ua: userAgent
      });
      json(res, 429, { error: "Trop de tentatives \u2014 r\xE9essaie dans une minute." });
      return;
    }
    const body = await bodyReader(req);
    let payload;
    try {
      payload = JSON.parse(body || "{}");
    } catch (e) {
      console.debug(`[supervisor] login JSON parse failed: ${e}`);
      json(res, 400, { error: "Requ\xEAte invalide." });
      return;
    }
    if (payload?.token !== void 0) {
      if (String(payload.token || "") !== env.panelToken) {
        recordLogin({
          account: "owner",
          kind: "owner",
          success: false,
          reason: "jeton invalide",
          ip,
          ua: userAgent
        });
        recordAudit({
          actor: "anonyme",
          action: "login_owner",
          result: "error",
          reason: "jeton invalide",
          ip
        });
        json(res, 401, { error: "Jeton invalide." });
        return;
      }
      const session3 = createSession("owner", "owner", ip, userAgent);
      session3.loginEventId = recordLogin({
        account: "owner",
        kind: "owner",
        success: true,
        ip,
        ua: userAgent,
        sessionId: session3.id,
        expiresAt: session3.expiresAt
      }).id;
      auditAction(session3, "login_owner", {});
      res.writeHead(200, {
        "content-type": "application/json",
        "set-cookie": `nv_session=${session3.id}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_TTL_MS / 1e3}`
      });
      res.end(JSON.stringify({ ok: true, kind: "owner" }));
      return;
    }
    const username = String(payload?.username || "").trim();
    const password = String(payload?.password || "");
    const tgId = String(payload?.tgId || "").trim();
    const account = findAccount(username);
    const credsOk = Boolean(account) && verifyPassword(password, account.passwordHash) && account.tgId === tgId;
    if (!credsOk) {
      recordLogin({
        account: username || "?",
        tgId: account ? maskId(account.tgId) : void 0,
        kind: "subadmin",
        success: false,
        reason: "identifiants invalides",
        ip,
        ua: userAgent
      });
      recordAudit({
        actor: username || "?",
        action: "login_account",
        result: "error",
        reason: "identifiants invalides",
        ip
      });
      const tenMinAgo = Date.now() - 10 * 6e4;
      const recentFails = listLogins().filter(
        (e) => !e.success && e.account.toLowerCase() === (username || "?").toLowerCase() && e.at >= tenMinAgo
      ).length;
      if (recentFails >= 3) {
        pushNotification(
          "security",
          "Tentatives de connexion r\xE9p\xE9t\xE9es",
          `${recentFails} \xE9chec(s) de login en 10 min pour le compte \xAB ${username || "?"} \xBB depuis ${ip}.`
        );
      }
      json(res, 401, { error: "Identifiants invalides." });
      return;
    }
    const status = accountStatusEffective(account, Date.now());
    if (status !== "active") {
      const reason = status === "disabled" ? "compte d\xE9sactiv\xE9" : status === "expired" ? "compte expir\xE9" : "mot de passe non d\xE9fini (r\xE9initialisation n\xE9cessaire)";
      recordLogin({
        account: username,
        tgId: maskId(account.tgId),
        kind: "subadmin",
        success: false,
        reason,
        ip,
        ua: userAgent
      });
      recordAudit({
        actor: username,
        actorTgId: account.tgId,
        action: "login_account",
        result: "error",
        reason,
        ip
      });
      json(res, 403, { error: `Connexion refus\xE9e : ${reason}.` });
      return;
    }
    if (loadDashSettings().maintenance.enabled) {
      recordLogin({
        account: username,
        tgId: maskId(account.tgId),
        kind: "subadmin",
        success: false,
        reason: "maintenance active",
        ip,
        ua: userAgent
      });
      json(res, 503, { error: loadDashSettings().maintenance.message, maintenance: true });
      return;
    }
    const knownIps = new Set(
      listLogins().filter((e) => e.success && e.account.toLowerCase() === username.toLowerCase()).map((e) => e.ip)
    );
    if (!knownIps.has(ip)) {
      pushNotification(
        "security",
        "Connexion depuis une nouvelle adresse IP",
        `Le compte \xAB ${username} \xBB s'est connect\xE9 depuis ${ip}${knownIps.size > 0 ? " (adresse inconnue jusqu'ici)" : " (premi\xE8re connexion)"}.`
      );
    }
    for (const evict of sessionsToEvictForLimit(
      activeSessionsOf(username),
      account.sessionLimit,
      1
    )) {
      revokeSession(evict.id, "limite de sessions atteinte");
      auditAction(null, "session_evicted_limit", {
        target: username,
        reason: "limite de sessions atteinte"
      });
    }
    const session2 = createSession("subadmin", account.username, ip, userAgent);
    session2.loginEventId = recordLogin({
      account: account.username,
      tgId: maskId(account.tgId),
      kind: "subadmin",
      success: true,
      ip,
      ua: userAgent,
      sessionId: session2.id,
      expiresAt: session2.expiresAt
    }).id;
    const accounts = listAccounts();
    const fresh = accounts.find((a) => a.username === account.username);
    if (fresh) {
      fresh.lastLoginAt = Date.now();
      saveAccounts(accounts);
    }
    auditAction(session2, "login_account", {});
    res.writeHead(200, {
      "content-type": "application/json",
      "set-cookie": `nv_session=${session2.id}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_TTL_MS / 1e3}`
    });
    res.end(
      JSON.stringify({
        ok: true,
        kind: "subadmin",
        mustChangePassword: account.mustChangePassword
      })
    );
    return;
  }
  if (pathname === "/api/auth/me" && req.method === "GET") {
    const session2 = sessionFromRequest(req);
    if (!session2) {
      json(res, 401, { error: "Authentification requise." });
      return;
    }
    if (maintenanceBlocks(session2)) {
      json(res, 503, { error: loadDashSettings().maintenance.message, maintenance: true });
      return;
    }
    const maintenance = loadDashSettings().maintenance;
    if (session2.kind === "owner") {
      json(res, 200, {
        ok: true,
        kind: "owner",
        username: "owner",
        permissions: ["*"],
        maintenance,
        notifyCount: unreadNotificationsOf(session2)
      });
      return;
    }
    const account = findAccount(session2.username);
    if (!account) {
      json(res, 401, { error: "Compte introuvable." });
      return;
    }
    json(res, 200, {
      ok: true,
      kind: "subadmin",
      username: account.username,
      tgId: account.tgId,
      permissions: effectivePermissions(account),
      role: account.role,
      mustChangePassword: account.mustChangePassword,
      sessionLimit: account.sessionLimit,
      maintenance,
      notifyCount: unreadNotificationsOf(session2)
    });
    return;
  }
  if (pathname === "/api/auth/logout" && req.method === "POST") {
    const session2 = sessionFromRequest(req);
    if (session2) {
      revokeSession(session2.id, "d\xE9connexion");
      if (session2.loginEventId) updateLoginEvent(session2.loginEventId, { logoutAt: Date.now() });
      auditAction(session2, "logout", {});
    }
    json(res, 200, { ok: true, message: "D\xE9connect\xE9." });
    return;
  }
  if (pathname === "/api/auth/password" && req.method === "POST") {
    const session2 = sessionFromRequest(req);
    if (!session2 || session2.kind !== "subadmin") {
      json(res, 401, { error: "R\xE9serv\xE9 aux comptes administrateurs." });
      return;
    }
    if (maintenanceBlocks(session2)) {
      json(res, 503, { error: loadDashSettings().maintenance.message, maintenance: true });
      return;
    }
    const body = await bodyReader(req);
    try {
      const payload = JSON.parse(body || "{}");
      const current = String(payload?.current || "");
      const next = String(payload?.next || "");
      const account = findAccount(session2.username);
      if (!account || !verifyPassword(current, account.passwordHash)) {
        auditAction(session2, "password_self_change", {
          result: "error",
          reason: "mot de passe actuel incorrect"
        });
        json(res, 401, { error: "Mot de passe actuel incorrect." });
        return;
      }
      if (next.length < 8) {
        json(res, 400, { error: "Nouveau mot de passe trop court (8 caract\xE8res minimum)." });
        return;
      }
      const result = updateAccount(session2.username, { password: next, mustChangePassword: false });
      if (!result.ok) {
        json(res, 400, { error: result.error });
        return;
      }
      let revoked = 0;
      for (const other of activeSessionsOf(session2.username)) {
        if (other.id !== session2.id) revoked += revokeSession(other.id, "mot de passe chang\xE9");
      }
      auditAction(session2, "password_self_change", {
        changes: [{ field: "mot de passe", from: "(ancien)", to: "(chang\xE9 par son titulaire)" }]
      });
      pushNotification(
        "security",
        "Mot de passe modifi\xE9",
        `Le compte \xAB ${session2.username} \xBB a chang\xE9 son mot de passe (${revoked} autre(s) session(s) r\xE9voqu\xE9e(s)).`
      );
      json(res, 200, {
        ok: true,
        message: `Mot de passe chang\xE9 \u2014 ${revoked} autre(s) session(s) d\xE9connect\xE9e(s).`
      });
    } catch (e) {
      console.debug(`[supervisor] password change failed: ${e}`);
      json(res, 400, { error: "Requ\xEAte invalide." });
    }
    return;
  }
  if (req.method === "GET" || req.method === "HEAD") {
    if (pathname === "/" || pathname === "/index.html") pathname = "/dashboard.html";
    if (pathname === "/login") pathname = "/login.html";
    if (serveDashboardFile(pathname, req, res)) return;
  }
  const session = sessionFromRequest(req);
  if (!session) {
    json(res, 401, { error: "Authentification requise." });
    return;
  }
  if (maintenanceBlocks(session)) {
    json(res, 503, { error: loadDashSettings().maintenance.message, maintenance: true });
    return;
  }
  if (pathname === "/api/status" && req.method === "GET") {
    if (!hasPerm(session, "dashboard.overview")) {
      json(res, 403, { error: "Module non autoris\xE9 pour ce compte." });
      return;
    }
    const live = await botLiveStatus();
    json(res, 200, {
      bot: {
        state: updating ? "updating" : bot.state,
        pid: bot.child?.pid ?? null,
        uptimeSeconds: bot.state === "running" || bot.state === "starting" ? Math.floor((Date.now() - bot.startedAt) / 1e3) : 0,
        restarts: bot.restarts,
        configured: {
          ownerId: env.ownerId ? "\u2713" : "\u2717",
          telegram: env.telegramToken ? "\u2713" : "\u2717",
          publicUrl: env.publicUrl || null
        }
      },
      health: live.health,
      downloads: live.downloads
    });
    return;
  }
  if (pathname === "/api/downloads" && req.method === "GET") {
    if (!hasPerm(session, "downloads.view") && !hasPerm(session, "queue.view")) {
      json(res, 403, { error: "Module non autoris\xE9 pour ce compte." });
      return;
    }
    proxyToBot(req, res);
    return;
  }
  if (/^\/api\/users(\/|$)/.test(pathname)) {
    if (req.method === "GET" && pathname === "/api/users") {
      if (!hasPerm(session, "users.view")) {
        json(res, 403, { error: "Module non autoris\xE9 pour ce compte." });
        return;
      }
      proxyToBot(req, res);
      return;
    }
    if (!isOwnerSession(session)) {
      json(res, 403, { error: "Action r\xE9serv\xE9e au propri\xE9taire." });
      return;
    }
    const body = await bodyReader(req);
    try {
      const payload = JSON.parse(body || "{}");
      const action = pathname.split("/").filter(Boolean).pop() || "users";
      auditAction(session, `users_${action}`, {
        target: payload?.tgId != null ? String(payload.tgId) : void 0
      });
      await proxyJsonToBot(req.method, pathname, payload, res);
    } catch (e) {
      console.debug(`[supervisor] users API failed: ${e}`);
      json(res, 400, { error: "Requ\xEAte invalide." });
    }
    return;
  }
  if (pathname === "/api/bot/start" && req.method === "POST") {
    if (!isOwnerSession(session)) {
      json(res, 403, { error: "Action r\xE9serv\xE9e au propri\xE9taire." });
      return;
    }
    const result = await startBot();
    auditAction(session, "bot_start", { result: result.ok ? "ok" : "error", reason: result.error });
    json(res, result.ok ? 200 : 400, result.ok ? { ok: true, message: "Bot lanc\xE9." } : result);
    return;
  }
  if (pathname === "/api/bot/stop" && req.method === "POST") {
    if (!isOwnerSession(session)) {
      json(res, 403, { error: "Action r\xE9serv\xE9e au propri\xE9taire." });
      return;
    }
    await stopBot();
    auditAction(session, "bot_stop", {});
    json(res, 200, { ok: true, message: "Bot arr\xEAt\xE9." });
    return;
  }
  if (pathname === "/api/bot/restart" && req.method === "POST") {
    if (!isOwnerSession(session)) {
      json(res, 403, { error: "Action r\xE9serv\xE9e au propri\xE9taire." });
      return;
    }
    await stopBot();
    const result = await startBot();
    auditAction(session, "bot_restart", { result: result.ok ? "ok" : "error" });
    json(res, result.ok ? 200 : 400, result.ok ? { ok: true, message: "Bot red\xE9marr\xE9." } : result);
    return;
  }
  if (pathname === "/api/system/update" && req.method === "POST") {
    if (!isOwnerSession(session)) {
      json(res, 403, { error: "Action r\xE9serv\xE9e au propri\xE9taire." });
      return;
    }
    auditAction(session, "system_update", {});
    const result = await runUpdate();
    auditAction(session, "system_update", {
      result: result.ok ? "ok" : "error",
      reason: result.error
    });
    json(res, result.ok ? 200 : 400, result);
    return;
  }
  if (pathname === "/api/logs" && req.method === "GET") {
    if (!hasPerm(session, "logs.view")) {
      json(res, 403, { error: "Module non autoris\xE9 pour ce compte." });
      return;
    }
    json(res, 200, {
      lines: LOG_RING.slice(
        -Math.max(1, Math.min(300, Number(url.searchParams.get("tail") || 120)))
      )
    });
    return;
  }
  if (pathname === "/api/metrics" && req.method === "GET") {
    if (!hasPerm(session, "dashboard.statistics")) {
      json(res, 403, { error: "Module non autoris\xE9 pour ce compte." });
      return;
    }
    const mem = process.memoryUsage();
    json(res, 200, {
      supervisor: {
        rssMB: Math.round(mem.rss / 1048576),
        heapMB: Math.round(mem.heapUsed / 1048576),
        pid: process.pid
      },
      host: {
        totalMB: Math.round(import_os.default.totalmem() / 1048576),
        freeMB: Math.round(import_os.default.freemem() / 1048576),
        loadavg1: import_os.default.loadavg()[0]
      },
      botRestarts: bot.restarts
    });
    return;
  }
  if (pathname === "/api/env" && req.method === "GET") {
    if (!isOwnerSession(session)) {
      json(res, 403, { error: "Configuration technique r\xE9serv\xE9e au propri\xE9taire." });
      return;
    }
    json(res, 200, { env: maskNvEnvForDashboard(readNvEnvFile()) });
    return;
  }
  if (pathname === "/api/env" && req.method === "POST") {
    if (!isOwnerSession(session)) {
      json(res, 403, { error: "Configuration technique r\xE9serv\xE9e au propri\xE9taire." });
      return;
    }
    const body = await bodyReader(req);
    try {
      const payload = JSON.parse(body || "{}");
      const current = readNvEnvFile();
      const next = { ...current };
      let applied = 0;
      let skippedEmptySecret = 0;
      for (const key of NV_ENV_KEYS) {
        if (!(key in payload)) continue;
        const value = String(payload[key] ?? "");
        const trimmed = value.trim();
        const isSecret = key === "NV_TELEGRAM_TOKEN" || key === "NV_TOKEN";
        const maskedOut = /^[•·]+$/.test(trimmed);
        if (isSecret && (!trimmed || maskedOut)) {
          skippedEmptySecret++;
          continue;
        }
        if (key === "NV_TELEGRAM_TOKEN" && !/^[0-9]+:[A-Za-z0-9_-]{30,}$/.test(trimmed)) {
          json(res, 400, {
            error: "NV_TELEGRAM_TOKEN invalide \u2014 format 123456789:AAE\u2026 (laisse vide ou \u2022\u2022\u2022\u2022\u2022\u2022\u2022\u2022 pour garder l'actuel)."
          });
          return;
        }
        if (key === "NV_AUTHORIZED_USERS" && trimmed && !/^(\s*\d+\s*)(,\s*\d+\s*)*$/.test(trimmed)) {
          json(res, 400, {
            error: "NV_AUTHORIZED_USERS : ids num\xE9riques s\xE9par\xE9s par des virgules (ex. 111,222) \u2014 vide pour aucun."
          });
          return;
        }
        next[key] = trimmed;
        applied++;
      }
      if (applied === 0) {
        if (skippedEmptySecret > 0) {
          json(res, 200, { ok: true, message: "Aucun changement (secret vide = inchang\xE9)." });
          return;
        }
        json(res, 400, { error: "Aucune cl\xE9 valide fournie." });
        return;
      }
      writeNvEnvFile(next);
      auditAction(session, "env_update", { reason: `${applied} cl\xE9(s)` });
      pushLog(`[nv:sup] env mis \xE0 jour (${applied} cl\xE9(s)) \u2014 red\xE9marrage du bot\u2026`);
      const portChanged = "NV_PORT" in payload && String(payload.NV_PORT ?? "").trim() !== String(env.port);
      await stopBot();
      Object.assign(env, readNvEnv());
      await startBot();
      json(res, 200, {
        ok: true,
        message: portChanged ? "Environnement enregistr\xE9 \u2014 bot red\xE9marr\xE9. \u26A0\uFE0F NV_PORT prendra effet au prochain red\xE9marrage du superviseur (nv restart)." : "Environnement enregistr\xE9 \u2014 bot red\xE9marr\xE9."
      });
    } catch (e) {
      json(res, 400, { error: `Requ\xEAte invalide : ${e?.message || e}` });
    }
    return;
  }
  if (pathname === "/api/dash/tgids" && req.method === "GET") {
    if (!isOwnerSession(session)) {
      json(res, 403, { error: "R\xE9serv\xE9 au propri\xE9taire." });
      return;
    }
    const raw = readNvEnvFile();
    const authorized = parseAuthorizedIds(raw.NV_AUTHORIZED_USERS || "", env.ownerId);
    const accounts = listAccounts();
    const items = authorized.map((id) => {
      const holder = accounts.find((a) => String(a.tgId || "").trim() === id);
      return { tgId: id, inUseBy: holder ? holder.username : null };
    });
    json(res, 200, { ok: true, items, total: items.length });
    return;
  }
  if (pathname === "/api/dash/accounts" && req.method === "GET") {
    if (!isOwnerSession(session)) {
      json(res, 403, { error: "R\xE9serv\xE9 au propri\xE9taire." });
      return;
    }
    const accounts = listAccounts().map((a) => ({
      username: a.username,
      tgId: a.tgId,
      status: a.status,
      effectiveStatus: accountStatusEffective(a, Date.now()),
      role: a.role,
      permissions: effectivePermissions(a),
      overrides: a.overrides,
      createdAt: a.createdAt,
      modifiedAt: a.modifiedAt,
      expiresAt: a.expiresAt ?? null,
      sessionLimit: a.sessionLimit,
      mustChangePassword: a.mustChangePassword || !a.passwordHash,
      lastLoginAt: a.lastLoginAt ?? null,
      activeSessions: activeSessionsOf(a.username).length
    }));
    json(res, 200, { ok: true, accounts });
    return;
  }
  if (pathname === "/api/dash/accounts" && req.method === "POST") {
    if (!isOwnerSession(session)) {
      json(res, 403, { error: "R\xE9serv\xE9 au propri\xE9taire." });
      return;
    }
    const body = await bodyReader(req);
    try {
      const payload = JSON.parse(body || "{}");
      const result = createAccount({
        username: String(payload?.username || ""),
        password: String(payload?.password || ""),
        tgId: String(payload?.tgId || ""),
        role: payload?.role,
        overrides: payload?.overrides,
        expiresAt: payload?.expiresAt ?? null,
        sessionLimit: payload?.sessionLimit
      });
      if (!result.ok) {
        auditAction(session, "account_create", {
          target: String(payload?.username || "?"),
          result: "error",
          reason: result.error
        });
        json(res, 400, { error: result.error });
        return;
      }
      auditAction(session, "account_create", {
        target: result.account.username,
        changes: [
          { field: "profil", to: result.account.role },
          {
            field: "permissions",
            to: `${effectivePermissions(result.account).length} accord\xE9e(s)`
          },
          { field: "limite de sessions", to: String(result.account.sessionLimit) },
          {
            field: "expiration",
            to: result.account.expiresAt ? new Date(result.account.expiresAt).toISOString() : "jamais"
          }
        ]
      });
      pushNotification(
        "security",
        "Nouveau compte administrateur",
        `Le propri\xE9taire a cr\xE9\xE9 le compte \xAB ${result.account.username} \xBB (Telegram ${maskId(result.account.tgId)}, profil ${result.account.role}).`
      );
      json(res, 200, {
        ok: true,
        message: `Compte \xAB ${result.account.username} \xBB cr\xE9\xE9 \u2014 mot de passe \xE0 changer au premier login.`
      });
    } catch (e) {
      console.debug(`[supervisor] account create failed: ${e}`);
      json(res, 400, { error: "Requ\xEAte invalide." });
    }
    return;
  }
  if (pathname === "/api/dash/accounts/update" && req.method === "POST") {
    if (!isOwnerSession(session)) {
      json(res, 403, { error: "R\xE9serv\xE9 au propri\xE9taire." });
      return;
    }
    const body = await bodyReader(req);
    try {
      const payload = JSON.parse(body || "{}");
      const username = String(payload?.username || "");
      const patch = {};
      if (payload?.tgId !== void 0) patch.tgId = String(payload.tgId);
      if (payload?.role !== void 0) patch.role = payload.role;
      if (payload?.overrides !== void 0) patch.overrides = payload.overrides;
      if (payload?.status !== void 0) patch.status = payload.status;
      if (payload?.expiresAt !== void 0)
        patch.expiresAt = payload.expiresAt === null ? null : Number(payload.expiresAt);
      if (payload?.sessionLimit !== void 0) patch.sessionLimit = Number(payload.sessionLimit);
      if (payload?.password !== void 0 && (String(payload.password).length > 0 || payload.password === "")) {
        patch.password = String(payload.password);
      }
      if (payload?.mustChangePassword !== void 0)
        patch.mustChangePassword = Boolean(payload.mustChangePassword);
      const result = updateAccount(username, patch);
      if (!result.ok) {
        auditAction(session, "account_update", {
          target: username,
          result: "error",
          reason: result.error
        });
        json(res, 400, { error: result.error });
        return;
      }
      auditAction(session, "account_update", { target: username, changes: result.changes });
      let revoked = 0;
      if (patch.status === "disabled" || patch.password !== void 0 || patch.tgId !== void 0) {
        revoked = revokeSessionsOf(
          username,
          patch.status === "disabled" ? "compte d\xE9sactiv\xE9" : patch.password !== void 0 ? "mot de passe r\xE9initialis\xE9" : "id Telegram associ\xE9 modifi\xE9"
        );
      }
      if (patch.status !== void 0) {
        pushNotification(
          "security",
          patch.status === "disabled" ? "Compte d\xE9sactiv\xE9" : "Compte r\xE9activ\xE9",
          `Le compte \xAB ${username} \xBB est maintenant ${patch.status === "disabled" ? "d\xE9sactiv\xE9" : "actif"}${revoked ? ` \u2014 ${revoked} session(s) r\xE9voqu\xE9e(s)` : ""}.`
        );
      }
      if (patch.password !== void 0) {
        pushNotification(
          "security",
          "Mot de passe r\xE9initialis\xE9",
          `Le mot de passe du compte \xAB ${username} \xBB a \xE9t\xE9 r\xE9initialis\xE9 par le propri\xE9taire \u2014 ${revoked} session(s) r\xE9voqu\xE9e(s), changement obligatoire au prochain login.`
        );
      }
      if (result.account && accountStatusEffective(result.account, Date.now()) !== "active") {
        revoked += revokeSessionsOf(username, "compte non actif");
      }
      json(res, 200, {
        ok: true,
        message: `Compte \xAB ${username} \xBB mis \xE0 jour${revoked > 0 ? ` \u2014 ${revoked} session(s) r\xE9voqu\xE9e(s)` : ""}.`
      });
    } catch (e) {
      console.debug(`[supervisor] account update failed: ${e}`);
      json(res, 400, { error: "Requ\xEAte invalide." });
    }
    return;
  }
  if (pathname === "/api/dash/accounts/delete" && req.method === "POST") {
    if (!isOwnerSession(session)) {
      json(res, 403, { error: "R\xE9serv\xE9 au propri\xE9taire." });
      return;
    }
    const body = await bodyReader(req);
    try {
      const payload = JSON.parse(body || "{}");
      const username = String(payload?.username || "");
      const revoked = revokeSessionsOf(username, "compte supprim\xE9");
      const result = deleteAccount(username);
      if (!result.ok) {
        auditAction(session, "account_delete", {
          target: username,
          result: "error",
          reason: result.error
        });
        json(res, 400, { error: result.error });
        return;
      }
      auditAction(session, "account_delete", {
        target: username,
        reason: `${revoked} session(s) r\xE9voqu\xE9e(s)`
      });
      pushNotification(
        "security",
        "Compte supprim\xE9",
        `Le compte \xAB ${username} \xBB a \xE9t\xE9 supprim\xE9 (${revoked} session(s) r\xE9voqu\xE9e(s)). Audit et historique conserv\xE9s. Aucune donn\xE9e du bot Telegram n'a \xE9t\xE9 touch\xE9e.`
      );
      json(res, 200, {
        ok: true,
        message: `Compte \xAB ${username} \xBB supprim\xE9 \u2014 ${revoked} session(s) r\xE9voqu\xE9e(s).`
      });
    } catch (e) {
      console.debug(`[supervisor] account delete failed: ${e}`);
      json(res, 400, { error: "Requ\xEAte invalide." });
    }
    return;
  }
  if (pathname === "/api/dash/sessions" && req.method === "GET") {
    if (!isOwnerSession(session)) {
      json(res, 403, { error: "R\xE9serv\xE9 au propri\xE9taire." });
      return;
    }
    const now = Date.now();
    const list = Array.from(sessions.values()).filter((x) => !x.revokedAt && x.expiresAt > now).sort((a, b) => b.lastSeenAt - a.lastSeenAt).map((x) => ({
      id: x.id,
      kind: x.kind,
      username: x.username,
      tgId: x.kind === "subadmin" ? findAccount(x.username)?.tgId ?? null : null,
      createdAt: x.createdAt,
      lastSeenAt: x.lastSeenAt,
      expiresAt: x.expiresAt,
      ip: x.ip,
      ...parseUserAgent(x.userAgent)
    }));
    json(res, 200, { ok: true, sessions: list });
    return;
  }
  if (pathname === "/api/dash/sessions/revoke" && req.method === "POST") {
    if (!isOwnerSession(session)) {
      json(res, 403, { error: "R\xE9serv\xE9 au propri\xE9taire." });
      return;
    }
    const body = await bodyReader(req);
    try {
      const payload = JSON.parse(body || "{}");
      if (payload?.all === true && payload?.username) {
        const username = String(payload.username);
        const count2 = revokeSessionsOf(
          username,
          String(payload.reason || "r\xE9voqu\xE9e par le propri\xE9taire")
        );
        auditAction(session, "session_revoke_all", {
          target: username,
          reason: `${count2} session(s)`
        });
        pushNotification(
          "security",
          "Sessions r\xE9voqu\xE9es",
          `Toutes les sessions du compte \xAB ${username} \xBB ont \xE9t\xE9 r\xE9voqu\xE9es par le propri\xE9taire (${count2}).`
        );
        json(res, 200, { ok: true, message: `${count2} session(s) r\xE9voqu\xE9e(s).` });
        return;
      }
      const id = String(payload?.sessionId || "");
      const target = sessions.get(id);
      if (!target || target.revokedAt) {
        json(res, 400, { error: "Session introuvable ou d\xE9j\xE0 r\xE9voqu\xE9e." });
        return;
      }
      const count = revokeSession(id, String(payload?.reason || "r\xE9voqu\xE9e par le propri\xE9taire"));
      auditAction(session, "session_revoke", {
        target: target.username,
        reason: String(payload?.reason || "r\xE9voqu\xE9e par le propri\xE9taire")
      });
      pushNotification(
        "security",
        "Session r\xE9voqu\xE9e",
        `La session de \xAB ${target.username} \xBB (${target.ip}) a \xE9t\xE9 r\xE9voqu\xE9e par le propri\xE9taire.`
      );
      json(res, 200, { ok: true, message: `${count} session(s) r\xE9voqu\xE9e(s).` });
    } catch (e) {
      console.debug(`[supervisor] session revoke failed: ${e}`);
      json(res, 400, { error: "Requ\xEAte invalide." });
    }
    return;
  }
  if (pathname === "/api/dash/logins" && req.method === "GET") {
    if (!isOwnerSession(session)) {
      json(res, 403, { error: "R\xE9serv\xE9 au propri\xE9taire." });
      return;
    }
    const filters = {
      account: url.searchParams.get("account") || void 0,
      ip: url.searchParams.get("ip") || void 0,
      status: url.searchParams.get("status") || void 0,
      kind: url.searchParams.get("kind") || void 0,
      from: url.searchParams.get("from") ? Number(url.searchParams.get("from")) : void 0,
      to: url.searchParams.get("to") ? Number(url.searchParams.get("to")) : void 0
    };
    const events = filterLoginEvents(listLogins(), filters).sort((a, b) => b.at - a.at);
    const page = Math.max(1, Number(url.searchParams.get("page") || 1));
    const perPage = Math.min(100, Math.max(10, Number(url.searchParams.get("perPage") || 50)));
    const slice = events.slice((page - 1) * perPage, (page - 1) * perPage + perPage);
    json(res, 200, {
      ok: true,
      events: slice,
      total: events.length,
      page,
      pages: Math.max(1, Math.ceil(events.length / perPage))
    });
    return;
  }
  if (pathname === "/api/dash/logins/export" && req.method === "GET") {
    if (!isOwnerSession(session)) {
      json(res, 403, { error: "R\xE9serv\xE9 au propri\xE9taire." });
      return;
    }
    const format = url.searchParams.get("format") === "csv" ? "csv" : "md";
    const filters = {
      account: url.searchParams.get("account") || void 0,
      ip: url.searchParams.get("ip") || void 0,
      status: url.searchParams.get("status") || void 0,
      kind: url.searchParams.get("kind") || void 0,
      from: url.searchParams.get("from") ? Number(url.searchParams.get("from")) : void 0,
      to: url.searchParams.get("to") ? Number(url.searchParams.get("to")) : void 0
    };
    const events = filterLoginEvents(listLogins(), filters).sort((a, b) => b.at - a.at);
    auditAction(session, "logins_export", {
      reason: `format ${format}, ${events.length} \xE9v\xE9nement(s)`
    });
    const stamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-");
    if (format === "csv") {
      res.writeHead(200, {
        "content-type": "text/csv; charset=utf-8",
        "content-disposition": `attachment; filename="nv-connexions-${stamp}.csv"`
      });
      res.end(loginsToCsv(events));
    } else {
      res.writeHead(200, {
        "content-type": "text/markdown; charset=utf-8",
        "content-disposition": `attachment; filename="nv-connexions-${stamp}.md"`
      });
      res.end(loginsToMarkdown(events));
    }
    return;
  }
  if (pathname === "/api/dash/audit" && req.method === "GET") {
    if (!hasPerm(session, "logs.view")) {
      json(res, 403, { error: "Journal d'audit non autoris\xE9 pour ce compte." });
      return;
    }
    const entries = listAudit().slice().sort((a, b) => b.at - a.at);
    const page = Math.max(1, Number(url.searchParams.get("page") || 1));
    const perPage = Math.min(100, Math.max(10, Number(url.searchParams.get("perPage") || 50)));
    const slice = entries.slice((page - 1) * perPage, (page - 1) * perPage + perPage);
    json(res, 200, {
      ok: true,
      entries: slice,
      total: entries.length,
      page,
      pages: Math.max(1, Math.ceil(entries.length / perPage))
    });
    return;
  }
  if (pathname === "/api/dash/activity" && req.method === "GET") {
    if (!hasPerm(session, "activity.view")) {
      json(res, 403, { error: "Module non autoris\xE9 pour ce compte." });
      return;
    }
    const me = session.kind === "owner" ? "owner" : session.username;
    const audit = listAudit().filter((e) => e.actor === me).sort((a, b) => b.at - a.at).slice(0, 100);
    const logins = listLogins().filter((e) => e.account === me).sort((a, b) => b.at - a.at).slice(0, 50);
    json(res, 200, { ok: true, audit, logins });
    return;
  }
  if (pathname === "/api/announcements" && req.method === "GET") {
    if (!hasPerm(session, "announcements.view") && !hasPerm(session, "announcements.history") && !isOwnerSession(session)) {
      json(res, 403, { error: "Module non autoris\xE9 pour ce compte." });
      return;
    }
    json(res, 200, {
      ok: true,
      items: listAnnouncements().slice().sort((a, b) => b.createdAt - a.createdAt)
    });
    return;
  }
  if (pathname === "/api/announcements" && req.method === "POST") {
    if (!hasPerm(session, "announcements.create")) {
      json(res, 403, { error: "Cr\xE9ation d'annonces non autoris\xE9e pour ce compte." });
      return;
    }
    const body = await bodyReader(req);
    try {
      const payload = JSON.parse(body || "{}");
      const actor = session.kind === "owner" ? "owner" : session.username;
      const result = createAnnouncement({
        title: String(payload?.title || ""),
        body: String(payload?.body || ""),
        createdBy: actor
      });
      if (!result.ok) {
        auditAction(session, "announcement_create", { result: "error", reason: result.error });
        json(res, 400, { error: result.error });
        return;
      }
      auditAction(session, "announcement_create", {
        target: `annonce #${result.item.id}`,
        reason: result.item.title
      });
      json(res, 200, {
        ok: true,
        message: "Annonce enregistr\xE9e (brouillon).",
        id: result.item.id
      });
    } catch (e) {
      console.debug(`[supervisor] announcement create failed: ${e}`);
      json(res, 400, { error: "Requ\xEAte invalide." });
    }
    return;
  }
  if (pathname === "/api/announcements/send" && req.method === "POST") {
    if (!hasPerm(session, "announcements.send")) {
      json(res, 403, { error: "Envoi d'annonces non autoris\xE9 pour ce compte." });
      return;
    }
    const body = await bodyReader(req);
    try {
      const payload = JSON.parse(body || "{}");
      const id = Number(payload?.id);
      const chatId = Number(payload?.chatId);
      const item = listAnnouncements().find((a) => Number(a.id) === id);
      if (!item) {
        json(res, 400, { error: "Annonce introuvable." });
        return;
      }
      if (!Number.isFinite(chatId) || chatId <= 0) {
        json(res, 400, { error: "Destinataire invalide (id Telegram/chat num\xE9rique)." });
        return;
      }
      const text = `\u{1F4E3} <b>${item.title.replace(/</g, "&lt;")}</b>

${item.body.replace(/&/g, "&amp;").replace(/</g, "&lt;")}`;
      const result = await proxyJsonToBot("POST", "/api/announce", { chatId, text }, res);
      const sent = result.status === 200;
      updateAnnouncement(
        id,
        sent ? { status: "sent", sentAt: Date.now(), sentTo: String(chatId) } : { status: "failed", error: `bot HTTP ${result.status}` }
      );
      auditAction(session, "announcement_send", {
        target: `annonce #${id} \u2192 ${chatId}`,
        result: sent ? "ok" : "error",
        reason: sent ? void 0 : `bot HTTP ${result.status}`
      });
      if (!sent) {
        pushNotification(
          "announcements",
          "\xC9chec d'envoi d'annonce",
          `L'annonce \xAB ${item.title} \xBB n'a pas pu \xEAtre envoy\xE9e (bot HTTP ${result.status}).`
        );
      }
    } catch (e) {
      console.debug(`[supervisor] announcement send failed: ${e}`);
      json(res, 400, { error: "Requ\xEAte invalide." });
    }
    return;
  }
  if (pathname === "/api/notify" && req.method === "GET") {
    const me = session.kind === "owner" ? "__owner__" : session.username;
    const items = listNotifications().filter((n) => n.recipients.includes(me)).sort((a, b) => b.at - a.at).slice(0, 100).map((n) => ({ ...n, read: n.readBy.includes(me) }));
    json(res, 200, { ok: true, items });
    return;
  }
  if (pathname === "/api/notify/read" && req.method === "POST") {
    const body = await bodyReader(req);
    try {
      const payload = JSON.parse(body || "{}");
      const me = session.kind === "owner" ? "__owner__" : session.username;
      markNotificationRead(Number(payload?.id), me);
      json(res, 200, { ok: true });
    } catch (e) {
      console.debug(`[supervisor] notify read failed: ${e}`);
      json(res, 400, { error: "Requ\xEAte invalide." });
    }
    return;
  }
  if (pathname === "/api/dash/notifysettings" && req.method === "GET") {
    if (!isOwnerSession(session)) {
      json(res, 403, { error: "R\xE9serv\xE9 au propri\xE9taire." });
      return;
    }
    json(res, 200, {
      ok: true,
      settings: loadNotifySettings(),
      accounts: listAccounts().map((a) => a.username)
    });
    return;
  }
  if (pathname === "/api/dash/notifysettings" && req.method === "POST") {
    if (!isOwnerSession(session)) {
      json(res, 403, { error: "R\xE9serv\xE9 au propri\xE9taire." });
      return;
    }
    const body = await bodyReader(req);
    try {
      const payload = JSON.parse(body || "{}");
      const current = loadNotifySettings();
      const validAccounts = new Set(listAccounts().map((a) => a.username));
      const changes = [];
      for (const cat of NOTIFY_CATEGORIES) {
        const raw = payload?.categories?.[cat];
        if (!raw || typeof raw !== "object") continue;
        const before = `${current.categories[cat].enabled ? "activ\xE9e" : "d\xE9sactiv\xE9e"} \u2192 ${current.categories[cat].recipients.length}`;
        current.categories[cat].enabled = Boolean(raw.enabled);
        current.categories[cat].recipients = Array.isArray(raw.recipients) ? raw.recipients.map((r) => String(r)).filter((r) => validAccounts.has(r)).slice(0, 20) : [];
        const after = `${current.categories[cat].enabled ? "activ\xE9e" : "d\xE9sactiv\xE9e"} \u2192 ${current.categories[cat].recipients.length}`;
        if (before !== after)
          changes.push({ field: NOTIFY_CATEGORY_LABELS[cat], from: before, to: after });
      }
      saveNotifySettings(current);
      auditAction(session, "notify_settings_update", { changes });
      json(res, 200, { ok: true, message: "R\xE9glages de notifications enregistr\xE9s." });
    } catch (e) {
      console.debug(`[supervisor] notify settings update failed: ${e}`);
      json(res, 400, { error: "Requ\xEAte invalide." });
    }
    return;
  }
  if (pathname === "/api/maintenance" && req.method === "GET") {
    if (!isOwnerSession(session)) {
      json(res, 403, { error: "R\xE9serv\xE9 au propri\xE9taire." });
      return;
    }
    json(res, 200, { ok: true, ...loadDashSettings() });
    return;
  }
  if (pathname === "/api/maintenance" && req.method === "POST") {
    if (!isOwnerSession(session)) {
      json(res, 403, { error: "R\xE9serv\xE9 au propri\xE9taire." });
      return;
    }
    const body = await bodyReader(req);
    try {
      const payload = JSON.parse(body || "{}");
      const settings = loadDashSettings();
      const enabled = Boolean(payload?.enabled);
      const message = String(payload?.message || settings.maintenance.message).slice(0, 300);
      settings.maintenance = { enabled, message };
      saveDashSettings(settings);
      auditAction(session, "maintenance", {
        changes: [
          {
            field: "mode maintenance",
            from: settings.maintenance.enabled ? "activ\xE9" : "d\xE9sactiv\xE9",
            to: enabled ? "activ\xE9" : "d\xE9sactiv\xE9"
          }
        ]
      });
      pushNotification(
        "adminActivity",
        enabled ? "Maintenance activ\xE9e" : "Maintenance d\xE9sactiv\xE9e",
        enabled ? `Le dashboard est en maintenance : \xAB ${message} \xBB \u2014 les sous-admins sont bloqu\xE9s, le propri\xE9taire garde l'acc\xE8s.` : "Maintenance termin\xE9e \u2014 l'acc\xE8s est restaur\xE9 selon les statuts et permissions de chaque compte."
      );
      json(res, 200, {
        ok: true,
        message: enabled ? "Maintenance activ\xE9e (les sous-admins sont bloqu\xE9s)." : "Maintenance d\xE9sactiv\xE9e."
      });
    } catch (e) {
      console.debug(`[supervisor] maintenance update failed: ${e}`);
      json(res, 400, { error: "Requ\xEAte invalide." });
    }
    return;
  }
  if (pathname === "/api/backup" && req.method === "GET") {
    if (!isOwnerSession(session)) {
      json(res, 403, { error: "R\xE9serv\xE9 au propri\xE9taire." });
      return;
    }
    const backup = buildBackup();
    auditAction(session, "backup_download", {
      reason: `${backup.payload.accounts.length} compte(s)`
    });
    const stamp = (/* @__PURE__ */ new Date()).toISOString().replace(/[:.]/g, "-");
    res.writeHead(200, {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="nv-dashboard-backup-${stamp}.json"`
    });
    res.end(JSON.stringify(backup, null, 2));
    return;
  }
  if (pathname === "/api/backup/restore" && req.method === "POST") {
    if (!isOwnerSession(session)) {
      json(res, 403, { error: "R\xE9serv\xE9 au propri\xE9taire." });
      return;
    }
    const body = await bodyReader(req);
    try {
      const payload = JSON.parse(body || "{}");
      const data = typeof payload?.data === "string" ? payload.data : JSON.stringify(payload?.data ?? null);
      const parsed = parseBackup(data);
      if (!parsed.ok) {
        auditAction(session, "backup_restore", { result: "error", reason: parsed.error });
        json(res, 400, { error: parsed.error });
        return;
      }
      const backup = parsed.backup;
      if (payload?.confirm !== true) {
        json(res, 200, {
          ok: true,
          preview: true,
          createdAt: backup.createdAt,
          accounts: backup.payload.accounts.length,
          auditEntries: backup.payload.audit.length,
          announcements: backup.payload.announcements.length,
          maintenanceEnabled: Boolean(backup.payload.dashSettings?.maintenance?.enabled),
          note: "Application : les comptes restaur\xE9s n'auront AUCUN mot de passe (jamais dans la sauvegarde) \u2014 tu devras les r\xE9initialiser. Toutes les sessions sous-admin seront r\xE9voqu\xE9es. Ton acc\xE8s propri\xE9taire (jeton) est pr\xE9serv\xE9."
        });
        return;
      }
      const summary = applyBackup(backup);
      for (const s of Array.from(sessions.values())) {
        if (s.kind === "subadmin") revokeSession(s.id, "restauration de sauvegarde");
      }
      summary.sessionsRevoked = Array.from(sessions.values()).filter((x) => x.revokedAt).length;
      auditAction(session, "backup_restore", {
        changes: [
          { field: "comptes", to: String(summary.accounts) },
          { field: "audit (fusionn\xE9)", to: String(summary.auditMerged) },
          { field: "annonces", to: String(summary.announcements) }
        ]
      });
      pushNotification(
        "security",
        "Sauvegarde restaur\xE9e",
        `Restauration appliqu\xE9e : ${summary.accounts} compte(s), ${summary.auditMerged} entr\xE9e(s) d'audit, ${summary.sessionsRevoked} session(s) r\xE9voqu\xE9e(s). Les mots de passe doivent \xEAtre r\xE9initialis\xE9s.`
      );
      json(res, 200, { ok: true, message: "Sauvegarde restaur\xE9e.", summary });
    } catch (e) {
      console.debug(`[supervisor] backup restore failed: ${e}`);
      json(res, 400, { error: "Requ\xEAte invalide." });
    }
    return;
  }
  json(res, 404, { error: "not found" });
});
server.listen(env.port, "0.0.0.0", () => {
  log(`dashboard nv pr\xEAt sur http://0.0.0.0:${env.port} (donn\xE9es : ${nvDataDir()})`);
  if (process.env.NV_NO_BOT !== "1") void startBot();
});
var stopping = false;
var shutdown = async () => {
  if (stopping) return;
  stopping = true;
  log("arr\xEAt \u2014 stoppe le bot enfant\u2026");
  await stopBot();
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 8e3).unref();
};
process.on("SIGTERM", shutdown);
process.on("SIGINT", shutdown);
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  resolveUpdateBranch,
  updateSafetyPlan
});
//# sourceMappingURL=nv.cjs.map
