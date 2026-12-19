"use strict";
var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __esm = (fn, res) => function __init() {
  return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
};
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

// src/bot/services/samaOrigin.ts
function isOfficialSamaHost(host) {
  return OFFICIAL_SAMA_HOST_RE.test(host);
}
function normalizeSamaOrigin(raw) {
  try {
    const u = new URL(String(raw || ""));
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return `${u.protocol}//${u.host}`;
  } catch {
    return null;
  }
}
function parseLauncherOrigin(html, baseUrl) {
  try {
    const $ = cheerio.load(String(html || ""));
    const btn = $(".btn-primary").attr("href");
    if (btn) {
      const o = normalizeSamaOrigin(new URL(btn, baseUrl).href);
      if (o) return o;
    }
    for (const href of $("a[href]").map((_, el) => $(el).attr("href") || "").get()) {
      try {
        const u = new URL(href, baseUrl);
        if (isOfficialSamaHost(u.host)) return normalizeSamaOrigin(u.href);
      } catch {
      }
    }
    return null;
  } catch {
    return null;
  }
}
function samaPrimaryOrigin() {
  return FALLBACK_ORIGIN;
}
function samaOrigin() {
  const env2 = (process.env.NEBULA_SAMA_ORIGIN || "").trim();
  if (env2) return normalizeSamaOrigin(env2) || FALLBACK_ORIGIN;
  if (cached && Date.now() - cached.at < SAMA_TTL_MS) return cached.origin;
  return cached?.origin || FALLBACK_ORIGIN;
}
function samaTrustedHosts() {
  const hosts = /* @__PURE__ */ new Set();
  for (const o of [FALLBACK_ORIGIN, samaOrigin()]) {
    const n = normalizeSamaOrigin(o);
    if (n) {
      try {
        hosts.add(new URL(n).host);
      } catch {
      }
    }
  }
  return [...hosts];
}
async function ensureSamaOrigin(force = false) {
  if (inflight) return inflight;
  if (!force && cached && Date.now() - cached.at < SAMA_TTL_MS) return cached.origin;
  inflight = resolveFromLauncher().finally(() => {
    inflight = null;
  });
  return inflight;
}
async function probeSamaContent(stream) {
  try {
    const src = stream;
    if (!src || typeof src.on !== "function") return "unknown";
    const on = src.on.bind(src);
    const head = await new Promise((resolve) => {
      let data = "";
      let done = false;
      const finish = (v) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve(v);
      };
      const timer = setTimeout(() => finish(data.length > 0 ? data : null), 2500);
      on("data", (c) => {
        data += String(c ?? "");
        if (data.length >= 16384) {
          try {
            src.destroy?.();
          } catch {
          }
          finish(data);
        }
      });
      on("end", () => finish(data));
      on("error", () => finish(null));
    });
    if (head === null) return "unknown";
    return /\/catalogue\//i.test(head) ? "ok" : "reject";
  } catch {
    return "unknown";
  }
}
async function resolveFromLauncher() {
  try {
    const res = await import_axios.default.get(LAUNCHER_URL, {
      timeout: SAMA_TIMEOUT_MS,
      headers: { "User-Agent": "Mozilla/5.0" },
      validateStatus: () => true
    });
    const fromButton = parseLauncherOrigin(String(res?.data || ""), LAUNCHER_URL);
    if (!fromButton) return cached?.origin || FALLBACK_ORIGIN;
    try {
      const probe = await import_axios.default.get(fromButton, {
        timeout: SAMA_TIMEOUT_MS,
        maxRedirects: 5,
        responseType: "stream",
        headers: { "User-Agent": "Mozilla/5.0" },
        validateStatus: () => true
      });
      const finalUrl = probe?.request?.res?.responseUrl || fromButton;
      const verdict = await probeSamaContent(probe?.data);
      try {
        probe?.data?.destroy?.();
      } catch {
      }
      if (verdict === "reject") {
        cached = null;
        return FALLBACK_ORIGIN;
      }
      cached = { origin: normalizeSamaOrigin(finalUrl) || fromButton, at: Date.now() };
    } catch {
      cached = null;
      return FALLBACK_ORIGIN;
    }
    return cached.origin;
  } catch {
    return cached?.origin || FALLBACK_ORIGIN;
  }
}
var import_axios, cheerio, LAUNCHER_URL, FALLBACK_ORIGIN, SAMA_TTL_MS, SAMA_TIMEOUT_MS, cached, inflight, OFFICIAL_SAMA_TLDS, SAMA_LABEL, OFFICIAL_SAMA_HOST_RE;
var init_samaOrigin = __esm({
  "src/bot/services/samaOrigin.ts"() {
    "use strict";
    import_axios = __toESM(require("axios"), 1);
    cheerio = __toESM(require("cheerio"), 1);
    LAUNCHER_URL = "https://anime-sama.pw";
    FALLBACK_ORIGIN = "https://anime-sama.tv";
    SAMA_TTL_MS = 24 * 60 * 60 * 1e3;
    SAMA_TIMEOUT_MS = 8e3;
    cached = null;
    inflight = null;
    OFFICIAL_SAMA_TLDS = ["tv", "si", "fr", "to", "org", "eu"];
    SAMA_LABEL = new URL(FALLBACK_ORIGIN).hostname.replace(/^www\./i, "").split(".")[0];
    OFFICIAL_SAMA_HOST_RE = new RegExp(`^(?:[a-z0-9-]+\\.)*${SAMA_LABEL}\\.(${OFFICIAL_SAMA_TLDS.join("|")})$`, "i");
  }
});

// src/bot/urlSafety.ts
function isPrivateIpv4(ip) {
  return IPV4_PRIVATE_PATTERNS.some((pattern) => pattern.test(ip));
}
function extractEmbeddedIpv4(ipv6) {
  const lower = ipv6.toLowerCase();
  const dotted = lower.match(/::ffff:(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/);
  if (dotted) return dotted[1];
  const hexPair = lower.match(/::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  const hexSingle = lower.match(/::ffff:([0-9a-f]{1,8})$/);
  let raw = "";
  if (hexPair) raw = `${hexPair[1].padStart(4, "0")}${hexPair[2].padStart(4, "0")}`;
  else if (hexSingle) raw = hexSingle[1].padStart(8, "0");
  if (raw) {
    const bytes = [0, 2, 4, 6].map((i) => parseInt(raw.slice(i, i + 2), 16));
    if (bytes.every((b) => Number.isInteger(b) && b >= 0 && b <= 255)) {
      return bytes.join(".");
    }
  }
  return null;
}
function isPrivateIpv6(ip) {
  const normalized = ip.toLowerCase();
  if (normalized === "::1") return true;
  if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
  if (normalized.startsWith("fe8") || normalized.startsWith("fe9") || normalized.startsWith("fea") || normalized.startsWith("feb")) return true;
  if (normalized.startsWith("::ffff:")) {
    const embedded = extractEmbeddedIpv4(normalized);
    if (embedded) return isPrivateIpv4(embedded);
    return false;
  }
  const legacy = normalized.match(/::(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})$/);
  if (legacy) return isPrivateIpv4(legacy[1]);
  if (normalized.startsWith("2001:db8:")) return true;
  return false;
}
function isPrivateIpAddress(ip) {
  const cleaned = ip.replace(/^\[|\]$/g, "");
  if (cleaned.includes(":")) return isPrivateIpv6(cleaned);
  return isPrivateIpv4(cleaned);
}
async function isSafeDownloadUrl(rawUrl) {
  let url;
  try {
    url = new import_url.URL(rawUrl);
  } catch {
    return false;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return false;
  const hostname = url.hostname.toLowerCase();
  const cached2 = safeHostCache.get(hostname);
  if (cached2 && Date.now() - cached2.at < SAFE_HOST_CACHE_TTL_MS) {
    return cached2.ok;
  }
  const remember = (ok) => {
    safeHostCache.set(hostname, { ok, at: Date.now() });
    return ok;
  };
  const trustedHosts = [...TRUSTED_STREAM_HOSTS, ...samaTrustedHosts()];
  if (trustedHosts.some((h) => hostname === h || hostname.endsWith("." + h))) {
    return remember(true);
  }
  if (hostname === "localhost" || hostname.endsWith(".local") || hostname.endsWith(".internal")) {
    return remember(false);
  }
  const isLiteralIp = /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname) || hostname.includes(":");
  if (isLiteralIp) {
    return remember(!isPrivateIpAddress(hostname));
  }
  try {
    const addresses = await import_promises.default.lookup(hostname, { all: true });
    if (addresses.length === 0) return remember(false);
    return remember(addresses.every((addr) => !isPrivateIpAddress(addr.address)));
  } catch {
    return remember(false);
  }
}
async function resolvePinnedAddresses(hostname) {
  const trustedHosts = [...TRUSTED_STREAM_HOSTS, ...samaTrustedHosts()];
  const isTrusted = trustedHosts.some((h) => hostname === h || hostname.endsWith("." + h));
  if (!isTrusted && (hostname === "localhost" || hostname.endsWith(".local") || hostname.endsWith(".internal"))) {
    throw new Error("Blocked unsafe URL (private or non-http(s) destination).");
  }
  let addresses;
  try {
    addresses = await import_promises.default.lookup(hostname, { all: true, verbatim: true });
  } catch (err) {
    if (isTrusted) {
      return [{ address: "1.1.1.1", family: 4 }];
    }
    throw new Error("Blocked unsafe URL (DNS resolution failed).", { cause: err });
  }
  if (!isTrusted && (addresses.length === 0 || addresses.some((a) => isPrivateIpAddress(a.address)))) {
    throw new Error("Blocked unsafe URL (private or non-http(s) destination).");
  }
  return addresses.map((a) => ({ address: a.address, family: a.family }));
}
function makePinnedLookup(pinned) {
  return (_hostname, options, callback) => {
    const family = typeof options.family === "number" && options.family !== 0 ? options.family : 0;
    const candidates = pinned.filter((a) => family === 0 || a.family === family);
    if (candidates.length === 0) {
      callback(new Error("Blocked unsafe URL (no validated address for requested family)."), "", 0);
      return;
    }
    if (options.all === true) {
      callback(null, candidates, candidates.length);
      return;
    }
    const pick = candidates[Math.floor(Math.random() * candidates.length)];
    callback(null, pick.address, pick.family);
  };
}
async function createKeepAliveDownloadAgent(url, maxSockets) {
  const parsed = new import_url.URL(url);
  const hostname = parsed.hostname.toLowerCase();
  const isLiteralIp = /^(\d{1,3}\.){3}\d{1,3}$/.test(hostname) || hostname.includes(":");
  const pinned = isLiteralIp ? [{ address: hostname.replace(/^\[|\]$/g, ""), family: hostname.includes(":") ? 6 : 4 }] : await resolvePinnedAddresses(hostname);
  if (pinned.length === 0) {
    throw new Error(`No validated address for download host ${hostname}.`);
  }
  const agentOptions = {
    keepAlive: true,
    keepAliveMsecs: 3e4,
    maxSockets: Math.max(1, Math.floor(maxSockets)),
    lookup: makePinnedLookup(pinned)
  };
  const agent = parsed.protocol === "https:" ? new import_https.default.Agent(agentOptions) : new import_http.default.Agent(agentOptions);
  return {
    agent,
    hostname,
    destroy: () => {
      try {
        agent.destroy();
      } catch {
      }
    }
  };
}
async function safeAxiosGet(url, config = {}, maxRedirects = 5) {
  const resp = await import_axios2.default.get(url, { ...config, maxRedirects: 0, validateStatus: () => true });
  if (resp.status >= 300 && resp.status < 400) {
    const loc = resp.headers?.[["l", "o", "c", "a", "t", "i", "o", "n"].join("")];
    if (!loc || maxRedirects <= 0) {
      throw new Error(`Refused redirect (${resp.status}) without usable Location from ${url}`);
    }
    const next = new import_url.URL(String(loc), url).toString();
    if (!await isSafeDownloadUrl(next).catch(() => false)) {
      throw new Error(`Blocked redirect to unsafe target from ${url} -> ${next}`);
    }
    return safeAxiosGet(next, config, maxRedirects - 1);
  }
  const callerRule = config.validateStatus;
  if (callerRule && !callerRule(resp.status)) {
    const err = new Error(`Request failed with status code ${resp.status}`);
    err.response = resp;
    throw err;
  }
  return resp;
}
var import_promises, import_axios2, import_http, import_https, import_url, IPV4_PRIVATE_PATTERNS, SAFE_HOST_CACHE_TTL_MS, safeHostCache, TRUSTED_STREAM_HOSTS;
var init_urlSafety = __esm({
  "src/bot/urlSafety.ts"() {
    "use strict";
    import_promises = __toESM(require("dns/promises"), 1);
    import_axios2 = __toESM(require("axios"), 1);
    import_http = __toESM(require("http"), 1);
    import_https = __toESM(require("https"), 1);
    import_url = require("url");
    init_samaOrigin();
    IPV4_PRIVATE_PATTERNS = [
      /^0\./,
      // "this" network
      /^10\./,
      // RFC1918
      /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./,
      // CGNAT 100.64/10
      /^127\./,
      // loopback
      /^169\.254\./,
      // link-local
      /^172\.(1[6-9]|2\d|3[01])\./,
      // RFC1918
      /^192\.0\.0\./,
      // IETF protocol assignments
      /^192\.0\.2\./,
      // TEST-NET-1 (documentation)
      /^192\.168\./,
      // RFC1918
      /^198\.(1[89])\./,
      // benchmarking 198.18.0.0/15
      /^198\.51\.100\./,
      // TEST-NET-2 (documentation)
      /^203\.0\.113\./,
      // TEST-NET-3 (documentation)
      /^224\./,
      // multicast
      /^240\./
      // reserved (incl. 255.255.255.255 broadcast)
    ];
    SAFE_HOST_CACHE_TTL_MS = 5 * 60 * 1e3;
    safeHostCache = /* @__PURE__ */ new Map();
    TRUSTED_STREAM_HOSTS = [
      // Écosystème animés (anime-sama / nakanime) — 9.34 : domaine principal
      // .tv + redirection .si (ancien repli .to conservé pour les vieux liens).
      "anime-sama.tv",
      "anime-sama.si",
      "anime-sama.to",
      "smoothpre.com",
      "sibnet.ru",
      "sendvid.com",
      "vidmoly.to",
      "vidmoly.me",
      "vidmoly.net",
      "ansembed.net",
      "vmpx.org",
      "dramiyos.com",
      "streampre.com",
      "smoothstream.com",
      "embed4me.com",
      "uqload.is",
      "minochinos.com",
      "nakanime.tv",
      "movearnpre.com",
      "ovaltinecdn.com",
      "vidzy.live",
      "vidzy.org",
      "luluvdo.com",
      "lulustream.com",
      "oneupload.net",
      "oneupload.to",
      "mivalyo.com",
      "dingtezuni.com",
      "filemoon.sx",
      "bysesukior.com",
      "voir-anime.to",
      "voembed.net",
      // Écosystème films (catalogue 9.18wwww+ — API réelle du 30/10)
      "vidzy.cc",
      "uqload.vc",
      "uqload.com",
      "doods.pro",
      "dood.to",
      "dood.watch",
      "voe.sx",
      "kokoflix.lol",
      "fsvid.lol"
    ];
  }
});

// src/bot/services/scrapingProxy.ts
function parseProxyUrl(raw) {
  const s = (raw || "").trim();
  if (!s) return void 0;
  let u;
  try {
    u = new URL(s);
  } catch {
    return void 0;
  }
  if (u.protocol === "socks5:" || u.protocol === "socks5h:" || u.protocol === "socks4:" || u.protocol === "socks4a:") {
    return { kind: "socks", url: s };
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return void 0;
  const port = Number(u.port) || (u.protocol === "https:" ? 443 : 80);
  const cfg = {
    protocol: u.protocol.replace(":", ""),
    host: u.hostname,
    port
  };
  if (u.username) {
    cfg.auth = {
      username: decodeURIComponent(u.username),
      password: decodeURIComponent(u.password || "")
    };
  }
  return { kind: "http", axios: cfg };
}
function socksAgentFor(url) {
  let agent = socksAgents.get(url);
  if (!agent) {
    agent = new import_socks_proxy_agent.SocksProxyAgent(url);
    socksAgents.set(url, agent);
  }
  return agent;
}
function animeProxyOptions(raw = process.env[ANIME_PROXY_ENV]) {
  const parsed = parseProxyUrl(raw);
  if (!parsed) return {};
  if (parsed.kind === "http") return { proxy: parsed.axios };
  const agent = socksAgentFor(parsed.url);
  return { httpAgent: agent, httpsAgent: agent };
}
var import_socks_proxy_agent, ANIME_PROXY_ENV, socksAgents;
var init_scrapingProxy = __esm({
  "src/bot/services/scrapingProxy.ts"() {
    "use strict";
    import_socks_proxy_agent = require("socks-proxy-agent");
    ANIME_PROXY_ENV = "NEBULA_ANIME_PROXY";
    socksAgents = /* @__PURE__ */ new Map();
  }
});

// src/bot/services/voiranimeClient.ts
function parseVoiranimeNewsId(ficheUrl) {
  const s = String(ficheUrl || "");
  let m = s.match(/[?&]newsid=(\d+)/);
  if (m) return parseInt(m[1], 10);
  m = s.match(/\/(\d+)-[^/?#]*\.html/);
  if (m) return parseInt(m[1], 10);
  return null;
}
async function fetchEpisodesMap(newsId) {
  const hit = episodesCache.get(newsId);
  if (hit && Date.now() - hit.at < EPISODES_CACHE_TTL_MS) return hit.map;
  await vaPace("episodes");
  try {
    const res = await safeAxiosGet(`${VOIRANIME_ORIGIN}/engine/ajax/manga_episodes_api.php?id=${newsId}`, {
      headers: { "User-Agent": UA, Referer: `${VOIRANIME_ORIGIN}/`, Accept: "application/json, text/plain, */*" },
      timeout: API_TIMEOUT_MS,
      validateStatus: (st) => st === 200,
      ...animeProxyOptions()
    });
    const raw = typeof res.data === "string" ? res.data : JSON.stringify(res.data ?? {});
    const parsed = parseVoiranimeEpisodesApi(raw);
    if (!parsed) return null;
    const entry = { at: Date.now(), map: parsed };
    episodesCache.set(newsId, entry);
    if (episodesCache.size > EPISODES_CACHE_MAX) {
      const oldest = [...episodesCache.entries()].sort((a, b) => a[1].at - b[1].at)[0];
      if (oldest) episodesCache.delete(oldest[0]);
    }
    lastEpisodesFailure = null;
    return parsed;
  } catch (e) {
    if (isVa429(e)) noteVa429();
    lastEpisodesFailure = String(e?.response?.status ? `HTTP ${e.response.status}` : e?.code || e?.message || e);
    console.warn(`[NOVABOX] voiranime API episodes : ${lastEpisodesFailure} (newsid ${newsId})`);
    return null;
  }
}
function parseVoiranimeEpisodesApi(raw) {
  try {
    const j = JSON.parse(raw);
    const pick = (o) => o && typeof o === "object" ? Object.fromEntries(
      Object.entries(o).filter(([, v]) => v && typeof v === "object").map(([k, v]) => [k, v])
    ) : {};
    const vf = pick(j?.vf);
    const vostfr = pick(j?.vostfr);
    if (!Object.keys(vf).length && !Object.keys(vostfr).length) return null;
    return { vf, vostfr };
  } catch {
    return null;
  }
}
async function voiranimeSeasonLanguages(ficheUrl) {
  const id = parseVoiranimeNewsId(ficheUrl);
  if (!id) return null;
  const map = await fetchEpisodesMap(id);
  if (!map) return null;
  return { hasVf: Object.keys(map.vf).length > 0, hasVostfr: Object.keys(map.vostfr).length > 0 };
}
function parseVoiranimeSearch(html) {
  const $ = cheerio2.load(html || "");
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  $(".search-item").each((_, el) => {
    const onclick = $(el).attr("onclick") || "";
    const m = onclick.match(/location\.href\s*=\s*['"]([^'"]+)['"]/);
    if (!m) return;
    const href = m[1].replace(/&amp;/g, "&");
    const rm = href.match(/^\/?(\d+)-([^/?#'"]+)\.html/);
    if (!rm) return;
    const slug = `${rm[1]}-${rm[2]}`;
    if (seen.has(slug)) return;
    seen.add(slug);
    const title = ($(el).find(".search-title").text() || $(el).find("img").attr("alt") || slug).trim();
    out.push({ title, url: `${VOIRANIME_ORIGIN}/${slug}.html`, slug, isVf: false });
  });
  return out;
}
async function vaPace(label) {
  if (Date.now() < va429Until) {
    const err = new Error(
      `limite de d\xE9bit du catalogue \u2014 nouvel essai dans ${Math.ceil((va429Until - Date.now()) / 1e3)} s`
    );
    err.vaRateLimited = true;
    throw err;
  }
  const wait = Math.max(0, VA_REQUEST_MIN_SPACING_MS - (Date.now() - lastVaRequestAt));
  if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastVaRequestAt = Date.now();
}
function noteVa429() {
  va429Until = Math.max(va429Until, Date.now() + VA_429_BACKOFF_MS);
}
function isVa429(e) {
  return Boolean(e?.response?.status === 429);
}
function lastVoiranimeEpisodesFailure() {
  return lastEpisodesFailure;
}
async function postSearch(query) {
  await vaPace("search");
  const body = new URLSearchParams();
  body.append("query", query);
  body.append("page", "1");
  const res = await import_axios3.default.post(`${VOIRANIME_ORIGIN}/engine/ajax/search.php`, body, {
    headers: {
      "User-Agent": UA,
      "Content-Type": "application/x-www-form-urlencoded",
      "X-Requested-With": "XMLHttpRequest",
      Referer: `${VOIRANIME_ORIGIN}/`,
      Origin: VOIRANIME_ORIGIN
    },
    timeout: PAGE_TIMEOUT_MS,
    ...animeProxyOptions()
  });
  return typeof res.data === "string" ? res.data : "";
}
async function searchWithLanguages(query) {
  const html = await postSearch(query);
  const items = parseVoiranimeSearch(html);
  if (!items.length) return [];
  const out = [];
  const probeSlice = items.slice(0, LANGUAGE_PROBE_LIMIT);
  const probed = await Promise.all(
    probeSlice.map(async (it) => ({ it, langs: await voiranimeSeasonLanguages(it.url) }))
  );
  const langBySlug = new Map(probed.map((p) => [p.it.slug, p.langs]));
  for (const it of items) {
    const langs = langBySlug.get(it.slug) || null;
    if (!langs) {
      out.push({ ...it, language: null });
      continue;
    }
    if (langs.hasVf) out.push({ ...it, isVf: true, language: "VF" });
    if (langs.hasVostfr) {
      out.push(
        langs.hasVf ? { ...it, slug: `${it.slug}~vostfr`, isVf: false, language: "VOSTFR" } : { ...it, isVf: false, language: "VOSTFR" }
      );
    }
  }
  return out;
}
async function voiranimeSearch(query) {
  try {
    return await searchWithLanguages(query);
  } catch (e) {
    console.log(`[NOVABOX] recherche voiranime indisponible : ${e instanceof Error ? e.message : e}`);
    if (e?.vaRateLimited || isVa429(e)) {
      if (isVa429(e)) noteVa429();
      throw e;
    }
    return [];
  }
}
function voiranimeSlugFamily(slug) {
  const s = (slug || "").toLowerCase().replace(/~vostfr$/, "").replace(/^\/?(\d+)-/, "").replace(/\.html$/, "");
  let language = null;
  if (/~vostfr$/.test((slug || "").toLowerCase())) language = "VOSTFR";
  let season = null;
  const m = s.match(/-saison-(\d+)(?:-|$)/) || s.match(/-s(\d+)(?:-|$)/);
  if (m) season = parseInt(m[1], 10);
  const base = s.replace(/-saison-\d+/, "").replace(/-\d{4}$/, "");
  return { base, season, language };
}
async function completeVoiranimeFranchises(results) {
  if (!results.length) return results;
  const families = /* @__PURE__ */ new Map();
  for (const r of results) {
    if (!r.slug) continue;
    const base = voiranimeSlugFamily(r.slug).base;
    if (!base) continue;
    const list = families.get(base);
    if (list) list.push(r);
    else families.set(base, [r]);
  }
  const seen = new Set(results.map((r) => `${r.slug}|${r.url}`));
  const additions = await Promise.all(
    Array.from(families.entries()).slice(0, 3).map(async ([base, members]) => {
      try {
        const title = members.map((m) => m.title.replace(/\s*\(\d{4}\)\s*$/, "").trim()).map((t) => t.replace(/\s*[-–]\s*saison\s*\d+\s*$/i, "").trim()).filter((t) => t.length >= 3).sort((a, b) => a.length - b.length)[0];
        if (!title) return [];
        const fresh = (await searchWithLanguages(title)).filter((f) => {
          const key = `${f.slug}|${f.url}`;
          if (seen.has(key)) return false;
          const fb = voiranimeSlugFamily(f.slug).base;
          return fb === base || fb.startsWith(`${base}-`);
        });
        for (const f of fresh) seen.add(`${f.slug}|${f.url}`);
        if (fresh.length) {
          console.log(
            `[NOVABOX] compl\xE9tion \xAB ${title} \xBB : +${fresh.length} entr\xE9e(s) \u2014 saisons retrouv\xE9es via le titre de la franchise`
          );
        }
        return fresh;
      } catch {
        return [];
      }
    })
  );
  const flat = additions.flat().slice(0, 40 - results.length);
  return flat.length ? [...results, ...flat] : results;
}
function voiranimeEpisodesFromMap(map, ficheUrl, langKey) {
  const nums = Object.keys(map).map((k) => parseInt(k, 10)).filter((n) => Number.isFinite(n) && n > 0).sort((a, b) => a - b);
  return nums.map((n) => ({
    n,
    url: `${ficheUrl}#vaep=${langKey}:${n}`,
    label: `\xC9pisode ${n}`
  }));
}
function handleOf(url) {
  const m = String(url || "").match(/#vaep=(vf|vostfr):(\d+)$/);
  if (!m) return null;
  const newsId = parseVoiranimeNewsId(url);
  if (!newsId) return null;
  return { newsId, lang: m[1], n: parseInt(m[2], 10) };
}
async function voiranimeEpisodes(animeUrl, lang) {
  const newsId = parseVoiranimeNewsId(animeUrl);
  if (!newsId) return [];
  const map = await fetchEpisodesMap(newsId);
  if (!map) return [];
  const wantLang = String(lang || "").trim().toUpperCase();
  const want = wantLang === "VOSTFR" ? "vostfr" : wantLang === "VF" ? "vf" : Object.keys(map.vf).length ? "vf" : "vostfr";
  const chosen = Object.keys(map[want]).length ? map[want] : Object.keys(map.vf).length ? map.vf : map.vostfr;
  const langKey = chosen === map.vf ? "vf" : "vostfr";
  const base = String(animeUrl || "").split("#")[0];
  return voiranimeEpisodesFromMap(chosen, base, langKey);
}
function rankPlayer(host) {
  const h = (host || "").toLowerCase();
  const i = PLAYER_PREFERENCE.findIndex((p) => h.includes(p));
  return i === -1 ? PLAYER_PREFERENCE.length : i;
}
async function voiranimeEpisodeMirrors(episodeUrl2) {
  const h = handleOf(episodeUrl2);
  if (!h) return [];
  const map = await fetchEpisodesMap(h.newsId);
  if (!map) return [];
  const ep = map[h.lang][String(h.n)];
  if (!ep) return [];
  return Object.entries(ep).sort((a, b) => rankPlayer(a[0]) - rankPlayer(b[0]) || a[0].localeCompare(b[0])).map(([, url]) => url).filter(Boolean);
}
var import_axios3, cheerio2, VOIRANIME_ORIGIN, UA, PAGE_TIMEOUT_MS, API_TIMEOUT_MS, LANGUAGE_PROBE_LIMIT, EPISODES_CACHE_TTL_MS, EPISODES_CACHE_MAX, episodesCache, VA_REQUEST_MIN_SPACING_MS, VA_429_BACKOFF_MS, lastVaRequestAt, va429Until, lastEpisodesFailure, PLAYER_PREFERENCE;
var init_voiranimeClient = __esm({
  "src/bot/services/voiranimeClient.ts"() {
    "use strict";
    import_axios3 = __toESM(require("axios"), 1);
    cheerio2 = __toESM(require("cheerio"), 1);
    init_urlSafety();
    init_scrapingProxy();
    VOIRANIME_ORIGIN = process.env.NEBULA_VOIRANIME_URL || "https://voiranime.homes";
    UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
    PAGE_TIMEOUT_MS = 12e3;
    API_TIMEOUT_MS = 1e4;
    LANGUAGE_PROBE_LIMIT = 8;
    EPISODES_CACHE_TTL_MS = 10 * 60 * 1e3;
    EPISODES_CACHE_MAX = 80;
    episodesCache = /* @__PURE__ */ new Map();
    VA_REQUEST_MIN_SPACING_MS = 350;
    VA_429_BACKOFF_MS = 6e4;
    lastVaRequestAt = 0;
    va429Until = 0;
    lastEpisodesFailure = null;
    PLAYER_PREFERENCE = ["vidzy", "luluvid", "lplaygo", "luluvdo", "lulustream", "filemoon", "uqload", "sibnet"];
  }
});

// src/bot/config.ts
function getDataDir() {
  return process.env.NEBULA_DATA_DIR || import_path3.default.join(process.cwd(), "database");
}
function getConfigFile() {
  return import_path3.default.join(getDataDir(), "config.json");
}
function loadConfig() {
  try {
    if (import_fs5.default.existsSync(getConfigFile())) {
      const parsed = JSON.parse(import_fs5.default.readFileSync(getConfigFile(), "utf-8"));
      const merged = { ...defaultConfig, ...parsed };
      delete merged.sessionString;
      return merged;
    }
  } catch (e) {
    console.error("[Config] Failed to load config file, using defaults:", e?.message || e);
  }
  return { ...defaultConfig };
}
var import_fs5, import_path3, defaultConfig, currentConfig;
var init_config = __esm({
  "src/bot/config.ts"() {
    "use strict";
    import_fs5 = __toESM(require("fs"), 1);
    import_path3 = __toESM(require("path"), 1);
    defaultConfig = {
      botName: "Nebula Bot",
      prefix: ".",
      botImage: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=600&q=80",
      // Empty by default: the engine only notifies the owner when a valid number is configured.
      ownerNumber: "",
      ownerName: "",
      ownerTelegram: "",
      newsletterUrl: "https://whatsapp.com/channel/0029VaNebulaChannel",
      newsletterName: "Nebula Bot Official News",
      timezone: "UTC",
      browserPlatform: "Ubuntu",
      browserName: "Chrome",
      browserVersion: "22.04.4"
    };
    currentConfig = loadConfig();
  }
});

// src/bot/services/episodeWatchService.ts
var import_moment_timezone;
var init_episodeWatchService = __esm({
  "src/bot/services/episodeWatchService.ts"() {
    "use strict";
    import_moment_timezone = __toESM(require("moment-timezone"), 1);
    init_voiranimeClient();
    init_config();
  }
});

// src/bot/diskClaims.ts
var diskClaims_exports = {};
__export(diskClaims_exports, {
  acquireDiskClaim: () => acquireDiskClaim,
  availableForNewClaims: () => availableForNewClaims,
  claimsDir: () => claimsDir,
  listDiskClaims: () => listDiskClaims,
  releaseDiskClaim: () => releaseDiskClaim
});
function minFreeBytes() {
  return Math.max(0, Number(process.env.NEBULA_MIN_FREE_DISK_MB ?? 500)) * 1024 * 1024;
}
function guardEnabled() {
  return String(process.env.NEBULA_DISK_GUARD ?? "on").toLowerCase() !== "off";
}
function claimsDir() {
  return process.env.NEBULA_CLAIMS_DIR || import_path4.default.join(import_os.default.tmpdir(), "nebula-disk-claims");
}
function claimFile(jobId) {
  const safe = jobId.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 80);
  return import_path4.default.join(claimsDir(), `${safe}.json`);
}
function isPidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e?.code === "EPERM";
  }
}
function readClaim(file) {
  try {
    const claim = JSON.parse(import_fs6.default.readFileSync(file, "utf-8"));
    if (typeof claim?.jobId !== "string" || !Number.isFinite(claim?.expectedBytes)) return null;
    return {
      jobId: claim.jobId,
      botId: String(claim.botId || "unknown"),
      pid: Number(claim.pid) || 0,
      expectedBytes: Math.max(0, Number(claim.expectedBytes)),
      createdAt: Number(claim.createdAt) || 0
    };
  } catch {
    return null;
  }
}
function listDiskClaims() {
  const dir = claimsDir();
  let files = [];
  try {
    files = import_fs6.default.readdirSync(dir);
  } catch {
    return [];
  }
  const live = [];
  for (const file of files) {
    if (!file.endsWith(".json")) continue;
    const full = import_path4.default.join(dir, file);
    const claim = readClaim(full);
    const stale = !claim || !isPidAlive(claim.pid) || claim.createdAt > 0 && Date.now() - claim.createdAt > CLAIM_STALE_MS;
    if (stale) {
      try {
        import_fs6.default.unlinkSync(full);
      } catch {
      }
      continue;
    }
    live.push(claim);
  }
  return live;
}
function readFreeBytes() {
  try {
    const stats = import_fs6.default.statfsSync(import_os.default.tmpdir());
    return Number(stats.bavail) * Number(stats.bsize);
  } catch {
    return null;
  }
}
function formatMB(bytes) {
  return String(Math.max(0, Math.round(bytes / (1024 * 1024))));
}
function acquireDiskClaim(jobId, expectedBytes) {
  if (!guardEnabled()) return { ok: true };
  const bytes = Math.max(0, Math.floor(expectedBytes));
  const dir = claimsDir();
  try {
    import_fs6.default.mkdirSync(dir, { recursive: true });
  } catch {
    return { ok: false, error: "Garde disque : impossible de pr\xE9parer le dossier de r\xE9clamations." };
  }
  const live = listDiskClaims();
  const claimedByOthers = live.filter((c) => c.jobId !== jobId).reduce((sum, c) => sum + c.expectedBytes, 0);
  const freeBytes = readFreeBytes();
  if (freeBytes === null) {
    return {
      ok: false,
      error: "Garde disque : espace libre illisible \u2014 nouveau batch refus\xE9 par s\xE9curit\xE9 (NEBULA_DISK_GUARD=off pour contourner)."
    };
  }
  if (freeBytes - (claimedByOthers + bytes) < minFreeBytes()) {
    return {
      ok: false,
      error: `Espace disque insuffisant : ${formatMB(freeBytes)} Mo libres, ${formatMB(claimedByOthers)} Mo d\xE9j\xE0 r\xE9serv\xE9s par d'autres t\xE9l\xE9chargements, ${formatMB(bytes)} Mo n\xE9cessaires. Attends la fin des batchs en cours puis r\xE9essaie.`,
      freeBytes,
      claimedBytes: claimedByOthers
    };
  }
  const claim = {
    jobId,
    botId: process.env.NEBULA_BOT_ID || "nebula",
    pid: process.pid,
    expectedBytes: bytes,
    createdAt: Date.now()
  };
  try {
    const tmp = claimFile(jobId) + ".tmp";
    import_fs6.default.writeFileSync(tmp, JSON.stringify(claim), { encoding: "utf-8" });
    import_fs6.default.renameSync(tmp, claimFile(jobId));
  } catch {
    return { ok: false, error: "Garde disque : impossible d'enregistrer la r\xE9servation disque." };
  }
  return { ok: true, freeBytes, claimedBytes: claimedByOthers };
}
function availableForNewClaims() {
  const freeBytes = readFreeBytes();
  if (freeBytes === null) return null;
  return Math.max(0, freeBytes - minFreeBytes());
}
function releaseDiskClaim(jobId) {
  try {
    import_fs6.default.unlinkSync(claimFile(jobId));
    return true;
  } catch {
    return false;
  }
}
var import_fs6, import_os, import_path4, CLAIM_STALE_MS;
var init_diskClaims = __esm({
  "src/bot/diskClaims.ts"() {
    "use strict";
    import_fs6 = __toESM(require("fs"), 1);
    import_os = __toESM(require("os"), 1);
    import_path4 = __toESM(require("path"), 1);
    CLAIM_STALE_MS = 12 * 60 * 60 * 1e3;
  }
});

// src/bot/services/tmpDebris.ts
function isTmpRootDebrisCandidate(name, isDir) {
  if (PROTECTED_ROOT_NAMES.has(name)) return false;
  for (const p of TMP_DEBRIS_PREFIXES) {
    if (name.startsWith(p)) return true;
  }
  if (!isDir) {
    const dot = name.lastIndexOf(".");
    if (dot > 0) {
      return DEBRIS_FILE_EXTENSIONS.includes(name.slice(dot).toLowerCase());
    }
  }
  return false;
}
function scanTmpRoot(root) {
  const out = [];
  try {
    for (const name of import_fs7.default.readdirSync(root)) {
      if (PROTECTED_ROOT_NAMES.has(name)) continue;
      const fullPath = import_path5.default.join(root, name);
      try {
        const st = import_fs7.default.statSync(fullPath);
        if (!isTmpRootDebrisCandidate(name, st.isDirectory())) continue;
        out.push({ name, fullPath, mtimeMs: st.mtimeMs, isDir: st.isDirectory(), sizeBytes: st.size });
      } catch {
      }
    }
  } catch {
  }
  return out;
}
function planTmpRootDebris(candidates, opts) {
  const now = opts.now ?? Date.now();
  const minAgeMs = opts.minAgeMs ?? 0;
  const oldestClaimStart = opts.liveClaims.length ? Math.min(...opts.liveClaims.map((c) => c.createdAt)) : null;
  const toDelete = [];
  let spared = 0;
  for (const e of candidates) {
    if (oldestClaimStart !== null && e.mtimeMs > oldestClaimStart) {
      spared++;
      continue;
    }
    if (now - e.mtimeMs < minAgeMs) {
      spared++;
      continue;
    }
    toDelete.push(e);
  }
  return { toDelete, spared };
}
var import_fs7, import_path5, PROTECTED_ROOT_NAMES, TMP_DEBRIS_PREFIXES, DEBRIS_FILE_EXTENSIONS;
var init_tmpDebris = __esm({
  "src/bot/services/tmpDebris.ts"() {
    "use strict";
    import_fs7 = __toESM(require("fs"), 1);
    import_path5 = __toESM(require("path"), 1);
    PROTECTED_ROOT_NAMES = /* @__PURE__ */ new Set(["nebula_temp_downloads", "nebula-disk-claims"]);
    TMP_DEBRIS_PREFIXES = [
      "cat_catch_",
      "batch_zip_",
      "batch_",
      "comp_",
      "batch_sim_",
      "nebula_ytdlp_",
      "nebula_in_",
      "nebula_out_",
      "gce_"
    ];
    DEBRIS_FILE_EXTENSIONS = [
      ".mp4",
      ".mkv",
      ".webm",
      ".avi",
      ".mov",
      ".m4a",
      ".mp3",
      ".aac",
      ".ogg",
      ".opus",
      ".ts",
      ".zip"
    ];
  }
});

// src/bot/tempDownloadManager.ts
function getTempMaxTotalBytes() {
  const raw = Number(process.env.NEBULA_TEMP_MAX_BYTES);
  return Number.isFinite(raw) && raw > 0 ? raw : 2 * 1024 * 1024 * 1024;
}
function wouldExceedTempQuota(sizeBytes) {
  try {
    const currentTotal = getTempStorageStats().totalMB * 1024 * 1024;
    return currentTotal + sizeBytes > getTempMaxTotalBytes();
  } catch {
    return false;
  }
}
function getLinkTtlMinutes() {
  const raw = Number(process.env.NEBULA_LINK_TTL_MIN);
  const v = Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 30;
  return Math.min(120, Math.max(5, v));
}
function sidecarPath(token) {
  return import_path6.default.join(TEMP_DOWNLOAD_DIR, `${token}.json`);
}
function writeSidecar(record) {
  if (!record.filePath.startsWith(TEMP_DOWNLOAD_DIR)) return;
  try {
    record.sidecarAt = Date.now();
    const tmp = `${sidecarPath(record.token)}.tmp`;
    import_fs8.default.writeFileSync(tmp, JSON.stringify(record));
    import_fs8.default.renameSync(tmp, sidecarPath(record.token));
  } catch {
  }
}
function shouldRewriteSidecar(sidecarAt, now = Date.now()) {
  return now - (sidecarAt ?? 0) >= SIDECAR_REWRITE_MIN_MS;
}
function removeSidecar(token) {
  try {
    import_fs8.default.rmSync(sidecarPath(token), { force: true });
  } catch {
  }
}
function loadPersistedTempRegistry() {
  let restored = 0;
  try {
    if (!import_fs8.default.existsSync(TEMP_DOWNLOAD_DIR)) return 0;
    for (const file of import_fs8.default.readdirSync(TEMP_DOWNLOAD_DIR)) {
      if (!file.endsWith(".json")) continue;
      const full = import_path6.default.join(TEMP_DOWNLOAD_DIR, file);
      try {
        const rec = JSON.parse(import_fs8.default.readFileSync(full, "utf-8"));
        const tokenOk = !!rec?.token && rec.token === file.replace(/\.json$/, "");
        const now = Date.now();
        const expired = now > Number(rec?.expiresAt) || now > Number(rec?.createdAt) + MAX_LIFETIME_MS;
        const fileThere = !!rec?.filePath && import_fs8.default.existsSync(rec.filePath);
        if (!tokenOk || expired || !fileThere) {
          if (tokenOk && expired && fileThere && rec.filePath.startsWith(TEMP_DOWNLOAD_DIR)) {
            try {
              import_fs8.default.unlinkSync(rec.filePath);
            } catch {
            }
          }
          import_fs8.default.rmSync(full, { force: true });
          continue;
        }
        if (!activeDownloads.has(rec.token)) {
          activeDownloads.set(rec.token, rec);
          restored++;
        }
      } catch {
        try {
          import_fs8.default.rmSync(full, { force: true });
        } catch {
        }
      }
    }
  } catch {
  }
  if (restored > 0) {
    console.log(
      `[TempDownload] \u267B\uFE0F ${restored} lien(s) restaur\xE9(s) apr\xE8s red\xE9marrage \u2014 les t\xE9l\xE9chargements livr\xE9s survivent au crash.`
    );
  }
  return restored;
}
function normalizePublicBaseUrl(url) {
  const clean = String(url || "").trim().replace(/\/+$/, "");
  if (!clean) return "";
  return /^[a-zA-Z][a-zA-Z0-9+.\-]*:\/\//.test(clean) ? clean : `https://${clean}`;
}
function updateServerBaseUrl(url) {
  if (!url) return;
  const cleanUrl = normalizePublicBaseUrl(url);
  const isLocal = cleanUrl.includes("localhost") || cleanUrl.includes("127.0.0.1") || cleanUrl.includes("0.0.0.0");
  if (!detectedServerBaseUrl || detectedServerBaseUrl.includes("localhost") && !isLocal) {
    detectedServerBaseUrl = cleanUrl;
  }
}
function getServerBaseUrl() {
  if (process.env.APP_URL) {
    return normalizePublicBaseUrl(process.env.APP_URL);
  }
  if (process.env.PUBLIC_URL) {
    return normalizePublicBaseUrl(process.env.PUBLIC_URL);
  }
  if (detectedServerBaseUrl) {
    return normalizePublicBaseUrl(detectedServerBaseUrl);
  }
  return "";
}
function listTempRecords() {
  return Array.from(activeDownloads.values());
}
function purgeTempRecords(tokens) {
  let deletedCount = 0;
  let deletedBytes = 0;
  let failedCount = 0;
  for (const token of tokens) {
    const record = activeDownloads.get(token);
    if (!record) continue;
    try {
      let size = 0;
      try {
        size = import_fs8.default.statSync(record.filePath).size;
        import_fs8.default.rmSync(record.filePath, { force: true });
      } catch {
      }
      activeDownloads.delete(token);
      removeSidecar(token);
      deletedCount++;
      deletedBytes += size;
    } catch {
      failedCount++;
    }
  }
  return { deletedCount, deletedBytes, failedCount };
}
function registerTempDownload(sourcePath, filename, options) {
  if (!import_fs8.default.existsSync(sourcePath)) {
    throw new Error(`Source file does not exist at: ${sourcePath}`);
  }
  const isZip = filename.toLowerCase().endsWith(".zip") || options?.mimeType === "application/zip";
  const stat = import_fs8.default.statSync(sourcePath);
  const sizeBytes = stat.size;
  const sizeMB = Number((sizeBytes / 1e6).toFixed(2));
  const requestedTtl = options?.ttlMinutes;
  const ttlMinutes = requestedTtl !== void 0 ? Math.min(120, Math.max(5, Math.floor(requestedTtl))) : getLinkTtlMinutes();
  const mimeType = options?.mimeType || (isZip ? "application/zip" : filename.endsWith(".mp4") ? "video/mp4" : "application/octet-stream");
  if (activeDownloads.size >= TEMP_MAX_RECORDS) {
    throw new Error("Temporary download storage is full (record limit). Please try again later.");
  }
  if (!options?.noCopy) {
    const currentTotal = getTempStorageStats().totalMB * 1024 * 1024;
    if (currentTotal + sizeBytes > getTempMaxTotalBytes()) {
      throw new Error("Temporary download storage quota reached. Please try again later.");
    }
  }
  const token = import_crypto.default.randomBytes(24).toString("hex");
  const sanitizedName = filename.replace(/[^a-zA-Z0-9._-]/g, "_");
  const destinationPath = options?.noCopy ? import_path6.default.resolve(sourcePath) : import_path6.default.join(TEMP_DOWNLOAD_DIR, `${token}_${sanitizedName}`);
  if (options?.noCopy) {
  } else if (options?.moveFile) {
    try {
      import_fs8.default.renameSync(sourcePath, destinationPath);
    } catch {
      import_fs8.default.copyFileSync(sourcePath, destinationPath);
      try {
        import_fs8.default.unlinkSync(sourcePath);
      } catch {
      }
    }
  } else {
    import_fs8.default.copyFileSync(sourcePath, destinationPath);
  }
  const now = Date.now();
  const expiresAt = now + ttlMinutes * 60 * 1e3;
  const record = {
    token,
    filePath: destinationPath,
    filename: sanitizedName,
    mimeType,
    sizeBytes,
    sizeMB,
    createdAt: now,
    expiresAt,
    downloadCount: 0,
    meta: options?.meta,
    jobId: options?.jobId,
    ...options?.ownerTgId ? { ownerTgId: Math.floor(options.ownerTgId) } : {}
  };
  activeDownloads.set(token, record);
  writeSidecar(record);
  const baseUrl = getServerBaseUrl();
  const downloadUrl = baseUrl ? `${baseUrl}/api/media/download/${token}` : `/api/media/download/${token}`;
  console.log(`[TempDownload] Registered temporary download: ${sanitizedName} (${sizeMB} MB), Token: ${token}, TTL: ${ttlMinutes}m (Expires at ${new Date(expiresAt).toLocaleTimeString()})`);
  return {
    token,
    downloadUrl,
    expiresAt,
    ttlMinutes,
    sizeMB,
    sizeBytes,
    filename: sanitizedName,
    filePath: destinationPath
  };
}
function touchTempDownload(token) {
  const record = activeDownloads.get(token);
  if (!record) return false;
  const now = Date.now();
  if (now > record.expiresAt) return false;
  try {
    if (!import_fs8.default.existsSync(record.filePath)) return false;
  } catch {
    return false;
  }
  record.expiresAt = Math.min(now + getLinkTtlMinutes() * 60 * 1e3, record.createdAt + MAX_LIFETIME_MS);
  if (shouldRewriteSidecar(record.sidecarAt, now)) {
    writeSidecar(record);
  }
  return true;
}
function peekTempDownload(token) {
  const record = activeDownloads.get(token);
  if (!record) return null;
  const now = Date.now();
  if (now > record.expiresAt) return null;
  try {
    if (!import_fs8.default.existsSync(record.filePath)) return null;
  } catch {
    return null;
  }
  return record;
}
function getTempDownload(token) {
  const record = activeDownloads.get(token);
  if (!record) return null;
  const now = Date.now();
  if (now > record.expiresAt) {
    try {
      if (import_fs8.default.existsSync(record.filePath)) {
        import_fs8.default.unlinkSync(record.filePath);
      }
    } catch {
    }
    activeDownloads.delete(token);
    removeSidecar(token);
    return null;
  }
  if (!import_fs8.default.existsSync(record.filePath)) {
    activeDownloads.delete(token);
    removeSidecar(token);
    return null;
  }
  record.downloadCount++;
  return record;
}
function cleanupExpiredZipFiles() {
  const now = Date.now();
  let cleanedFiles = 0;
  let freedBytes = 0;
  for (const [token, record] of activeDownloads) {
    const isExpired = now > record.expiresAt;
    if (isExpired) {
      try {
        if (import_fs8.default.existsSync(record.filePath)) {
          const stats = import_fs8.default.statSync(record.filePath);
          freedBytes += stats.size;
          import_fs8.default.unlinkSync(record.filePath);
          cleanedFiles++;
        }
      } catch (err) {
        console.warn(`[TempDownload] Error removing expired file ${record.filePath}:`, err.message);
      }
      activeDownloads.delete(token);
      removeSidecar(token);
    }
  }
  const livePaths = /* @__PURE__ */ new Set();
  for (const record of activeDownloads.values()) livePaths.add(record.filePath);
  try {
    if (import_fs8.default.existsSync(TEMP_DOWNLOAD_DIR)) {
      const files = import_fs8.default.readdirSync(TEMP_DOWNLOAD_DIR);
      for (const file of files) {
        const fullPath = import_path6.default.join(TEMP_DOWNLOAD_DIR, file);
        if (livePaths.has(fullPath)) continue;
        try {
          const stats = import_fs8.default.statSync(fullPath);
          const ageMs = now - stats.mtimeMs;
          const maxAge = ORPHAN_MAX_AGE_MS;
          if (ageMs >= maxAge) {
            freedBytes += stats.size;
            import_fs8.default.unlinkSync(fullPath);
            cleanedFiles++;
            console.log(`[TempDownload] \u{1F9F9} Purged orphaned file from temp storage: ${file} (Age: ${Math.round(ageMs / 6e4)}m)`);
          }
        } catch {
        }
      }
    }
  } catch (err) {
    console.warn("[TempDownload] Error scanning TEMP_DOWNLOAD_DIR:", err.message);
  }
  try {
    const debrisPlan = planTmpRootDebris(scanTmpRoot(import_os2.default.tmpdir()), {
      liveClaims: listDiskClaims().map((c) => ({ jobId: c.jobId, createdAt: c.createdAt })),
      now,
      minAgeMs: ORPHAN_MAX_AGE_MS
    });
    for (const e of debrisPlan.toDelete) {
      try {
        import_fs8.default.rmSync(e.fullPath, { recursive: true, force: true });
        freedBytes += e.sizeBytes;
        cleanedFiles++;
        console.log(`[TempDownload] \u{1F9F9} Purged tmp root debris: ${e.name} (Age: ${Math.round((now - e.mtimeMs) / 6e4)}m)`);
      } catch {
      }
    }
  } catch {
  }
  const freedMB = Number((freedBytes / (1024 * 1024)).toFixed(2));
  if (cleanedFiles > 0) {
    console.log(`[TempDownload] \u{1F9F9} Automated Cleanup Completed: ${cleanedFiles} expired file(s) deleted, ${freedMB} MB freed from server storage.`);
  }
  return { cleanedFiles, freedBytes, freedMB };
}
function sweepExpiredDownloads() {
  cleanupExpiredZipFiles();
}
function getTempStorageStats() {
  let totalBytes = 0;
  let zipCount = 0;
  let otherCount = 0;
  let oldestZipAgeMinutes = 0;
  const now = Date.now();
  try {
    if (import_fs8.default.existsSync(TEMP_DOWNLOAD_DIR)) {
      const files = import_fs8.default.readdirSync(TEMP_DOWNLOAD_DIR);
      for (const file of files) {
        if (file.endsWith(".json")) continue;
        const fullPath = import_path6.default.join(TEMP_DOWNLOAD_DIR, file);
        try {
          const stats = import_fs8.default.statSync(fullPath);
          totalBytes += stats.size;
          if (file.toLowerCase().endsWith(".zip")) {
            zipCount++;
            const ageMin = Math.round((now - stats.mtimeMs) / 6e4);
            if (ageMin > oldestZipAgeMinutes) oldestZipAgeMinutes = ageMin;
          } else {
            otherCount++;
          }
        } catch {
        }
      }
    }
  } catch {
  }
  return {
    totalFiles: zipCount + otherCount,
    zipCount,
    otherCount,
    totalMB: Number((totalBytes / (1024 * 1024)).toFixed(2)),
    oldestZipAgeMinutes,
    zipRetentionLimitMinutes: 60,
    activeTokensCount: activeDownloads.size,
    tempDirectory: TEMP_DOWNLOAD_DIR
  };
}
function purgeStartupOrphans() {
  let cleanedItems = 0;
  let freedBytes = 0;
  const liveClaims = listDiskClaims().map((c) => ({ jobId: c.jobId, createdAt: c.createdAt }));
  const oldestClaimStart = liveClaims.length ? Math.min(...liveClaims.map((c) => c.createdAt)) : null;
  const livePaths = /* @__PURE__ */ new Set();
  for (const record of activeDownloads.values()) livePaths.add(record.filePath);
  try {
    if (import_fs8.default.existsSync(TEMP_DOWNLOAD_DIR)) {
      for (const file of import_fs8.default.readdirSync(TEMP_DOWNLOAD_DIR)) {
        if (file.endsWith(".json")) continue;
        const fullPath = import_path6.default.join(TEMP_DOWNLOAD_DIR, file);
        if (livePaths.has(fullPath)) continue;
        try {
          const st = import_fs8.default.statSync(fullPath);
          if (oldestClaimStart !== null && st.mtimeMs >= oldestClaimStart) {
            continue;
          }
          freedBytes += st.size;
          import_fs8.default.rmSync(fullPath, { recursive: true, force: true });
          cleanedItems++;
        } catch {
        }
      }
    }
  } catch {
  }
  try {
    const debrisPlan = planTmpRootDebris(scanTmpRoot(import_os2.default.tmpdir()), {
      liveClaims,
      now: Date.now(),
      minAgeMs: 0
    });
    for (const e of debrisPlan.toDelete) {
      try {
        freedBytes += e.sizeBytes;
        import_fs8.default.rmSync(e.fullPath, { recursive: true, force: true });
        cleanedItems++;
      } catch {
      }
    }
  } catch {
  }
  if (cleanedItems > 0) {
    console.log(
      `[TempDownload] \u{1F9F9} Startup purge: ${cleanedItems} orphaned item(s) removed, ${(freedBytes / 1048576).toFixed(2)} MB freed.`
    );
  }
  return { cleanedItems, freedBytes };
}
var import_fs8, import_path6, import_os2, import_crypto, TEMP_DOWNLOAD_DIR, MAX_LIFETIME_MS, TEMP_MAX_RECORDS, ORPHAN_MAX_AGE_MS, activeDownloads, SIDECAR_REWRITE_MIN_MS, detectedServerBaseUrl, cleanupTimer;
var init_tempDownloadManager = __esm({
  "src/bot/tempDownloadManager.ts"() {
    "use strict";
    import_fs8 = __toESM(require("fs"), 1);
    import_path6 = __toESM(require("path"), 1);
    import_os2 = __toESM(require("os"), 1);
    import_crypto = __toESM(require("crypto"), 1);
    init_diskClaims();
    init_tmpDebris();
    TEMP_DOWNLOAD_DIR = import_path6.default.join(import_os2.default.tmpdir(), "nebula_temp_downloads");
    MAX_LIFETIME_MS = 2 * 60 * 60 * 1e3;
    TEMP_MAX_RECORDS = 200;
    ORPHAN_MAX_AGE_MS = 3 * 60 * 60 * 1e3;
    try {
      import_fs8.default.mkdirSync(TEMP_DOWNLOAD_DIR, { recursive: true });
    } catch (err) {
      console.warn("[TempDownload] Warning creating temp download directory:", err.message);
    }
    activeDownloads = /* @__PURE__ */ new Map();
    SIDECAR_REWRITE_MIN_MS = 6e4;
    detectedServerBaseUrl = process.env.APP_URL || process.env.PUBLIC_URL || "";
    cleanupTimer = setInterval(sweepExpiredDownloads, 5 * 60 * 1e3);
    cleanupTimer.unref();
    if (!process.env.VITEST) {
      loadPersistedTempRegistry();
      purgeStartupOrphans();
      sweepExpiredDownloads();
    }
  }
});

// src/bot/services/mediaReuseStore.ts
function isReuseEnabled() {
  return (process.env.NEBULA_REUSE_ENABLED || "").trim() !== "0";
}
function reuseTtlHours() {
  const raw = Number(process.env.NEBULA_REUSE_TTL_HOURS);
  return Number.isFinite(raw) && raw > 0 ? Math.min(168, Math.max(1, Math.floor(raw))) : 24;
}
function reuseMaxBytes() {
  const raw = Number(process.env.NEBULA_UPLOAD_MAX_MB);
  const mb = Number(process.env.NEBULA_REUSE_MAX_MB);
  const value = Number.isFinite(mb) && mb > 0 ? Math.min(4096, Math.max(64, Math.floor(mb))) : 4096;
  return value * 1024 * 1024;
}
function reuseDir() {
  return process.env.NEBULA_REUSE_DIR || import_path7.default.join(import_os3.default.tmpdir(), "nebula_media_reuse");
}
function indexPath() {
  return import_path7.default.join(reuseDir(), "index.json");
}
function loadIndex() {
  const dir = reuseDir();
  if (cachedIndex && cachedIndexDir === dir) return cachedIndex;
  const map = /* @__PURE__ */ new Map();
  try {
    const raw = import_fs9.default.readFileSync(indexPath(), "utf-8");
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      for (const e of parsed) {
        if (e && typeof e.key === "string" && typeof e.filePath === "string") {
          map.set(e.key, {
            key: e.key,
            filePath: e.filePath,
            filename: String(e.filename || "media"),
            bytes: Number(e.bytes) || 0,
            createdAt: Number(e.createdAt) || Date.now(),
            lastHitAt: Number(e.lastHitAt) || Number(e.createdAt) || Date.now()
          });
        }
      }
    }
  } catch {
  }
  cachedIndex = map;
  cachedIndexDir = dir;
  return map;
}
function saveIndex(map) {
  try {
    import_fs9.default.mkdirSync(reuseDir(), { recursive: true });
    const tmp = import_path7.default.join(reuseDir(), `.index-${process.pid}.tmp`);
    import_fs9.default.writeFileSync(tmp, JSON.stringify([...map.values()]));
    import_fs9.default.renameSync(tmp, indexPath());
  } catch {
  }
}
function normalizeTitleForReuse(title) {
  return String(title || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
function animeReuseKey(title, season, episode, lang, resolution) {
  const t = normalizeTitleForReuse(title) || "inconnu";
  const s = String(season || "01").replace(/\D/g, "").replace(/^0+/, "") || "1";
  const l = String(lang || "VOSTFR").toUpperCase().trim();
  const r = String(resolution || "480P").toUpperCase().replace(/[^0-9P]/g, "") || "480P";
  return `a|${t}|s${s}|e${episode}|${l}|${r}`;
}
function isServedByVault(filePath) {
  try {
    return listTempRecords().some((r) => r.filePath === filePath && r.expiresAt > Date.now());
  } catch {
    return false;
  }
}
function removeEntryFile(filePath) {
  try {
    import_fs9.default.rmSync(filePath, { force: true });
  } catch {
  }
}
function pruneMediaReuse() {
  const map = loadIndex();
  const now = Date.now();
  const defaultTtlMs = reuseTtlHours() * 3600 * 1e3;
  let expired = 0;
  let missing = 0;
  let evicted = 0;
  let freedBytes = 0;
  for (const [key, e] of [...map.entries()]) {
    const ttlMs = e.ttlMs && e.ttlMs > 0 ? e.ttlMs : defaultTtlMs;
    if (now - e.lastHitAt > ttlMs) {
      removeEntryFile(e.filePath);
      map.delete(key);
      expired++;
      freedBytes += e.bytes;
      continue;
    }
    let ok = false;
    try {
      ok = import_fs9.default.statSync(e.filePath).size > 0;
    } catch {
    }
    if (!ok) {
      map.delete(key);
      missing++;
    }
  }
  let total = 0;
  for (const e of map.values()) total += e.bytes;
  if (total > reuseMaxBytes()) {
    const byLru = [...map.values()].sort((a, b) => a.lastHitAt - b.lastHitAt);
    for (const e of byLru) {
      if (total <= reuseMaxBytes()) break;
      if (isServedByVault(e.filePath)) continue;
      removeEntryFile(e.filePath);
      map.delete(e.key);
      total -= e.bytes;
      freedBytes += e.bytes;
      evicted++;
    }
  }
  try {
    for (const f of import_fs9.default.readdirSync(reuseDir())) {
      if (f.startsWith("index") || f.startsWith(".index")) continue;
      const p = import_path7.default.join(reuseDir(), f);
      if (![...map.values()].some((e) => e.filePath === p)) removeEntryFile(p);
    }
  } catch {
  }
  saveIndex(map);
  return { expired, missing, evicted, freedBytes };
}
function lookupMediaReuse(key) {
  if (!isReuseEnabled() || !key) return null;
  const now = Date.now();
  if (now - lastPruneAt > 5 * 60 * 1e3) {
    lastPruneAt = now;
    try {
      pruneMediaReuse();
    } catch {
    }
  }
  const map = loadIndex();
  const e = map.get(key);
  if (!e) return null;
  const ttlMs = e.ttlMs && e.ttlMs > 0 ? e.ttlMs : reuseTtlHours() * 3600 * 1e3;
  if (now - e.lastHitAt > ttlMs) return null;
  let size = 0;
  try {
    size = import_fs9.default.statSync(e.filePath).size;
  } catch {
    return null;
  }
  if (size <= 0) return null;
  e.lastHitAt = now;
  e.bytes = size;
  saveIndex(map);
  return { filePath: e.filePath, filename: e.filename, bytes: size };
}
function storeMediaReuse(key, sourcePath, filename, opts) {
  if (!isReuseEnabled() || !key) return null;
  try {
    const size = import_fs9.default.statSync(sourcePath).size;
    if (size <= 0) return null;
    const dir = reuseDir();
    import_fs9.default.mkdirSync(dir, { recursive: true });
    const ext = import_path7.default.extname(filename) || import_path7.default.extname(sourcePath) || ".mp4";
    const target = import_path7.default.join(dir, import_crypto2.default.createHash("sha1").update(key).digest("hex") + ext);
    try {
      import_fs9.default.linkSync(sourcePath, target);
    } catch {
      const map2 = loadIndex();
      let total = 0;
      for (const e of map2.values()) total += e.bytes;
      if (total + size > reuseMaxBytes()) return null;
      import_fs9.default.copyFileSync(sourcePath, target);
    }
    const now = Date.now();
    const map = loadIndex();
    const previous = map.get(key);
    if (previous && previous.filePath !== target) removeEntryFile(previous.filePath);
    const entry = {
      key,
      filePath: target,
      filename: String(filename || "media"),
      bytes: size,
      createdAt: previous?.createdAt || now,
      lastHitAt: now,
      ttlMs: opts?.ttlMs && opts.ttlMs > 0 ? opts.ttlMs : void 0
    };
    map.set(key, entry);
    saveIndex(map);
    try {
      pruneMediaReuse();
    } catch {
    }
    return { filePath: target, filename: entry.filename, bytes: size };
  } catch (err) {
    console.warn(`[REUSE] insertion ignor\xE9e (${err?.message || err})`);
    return null;
  }
}
var import_fs9, import_os3, import_path7, import_crypto2, cachedIndex, cachedIndexDir, SOCIAL_REUSE_TTL_MS, lastPruneAt;
var init_mediaReuseStore = __esm({
  "src/bot/services/mediaReuseStore.ts"() {
    "use strict";
    import_fs9 = __toESM(require("fs"), 1);
    import_os3 = __toESM(require("os"), 1);
    import_path7 = __toESM(require("path"), 1);
    import_crypto2 = __toESM(require("crypto"), 1);
    init_tempDownloadManager();
    cachedIndex = null;
    cachedIndexDir = "";
    SOCIAL_REUSE_TTL_MS = 5 * 60 * 60 * 1e3;
    lastPruneAt = 0;
  }
});

// src/bot/services/downloadPage.ts
var init_downloadPage = __esm({
  "src/bot/services/downloadPage.ts"() {
    "use strict";
    init_tempDownloadManager();
  }
});

// src/bot/services/batchRecap.ts
function fastLaneMismatch(requestedRes, sizeBytes, height) {
  if (requestedRes !== "480P" && requestedRes !== "360P") return null;
  if (!Number.isFinite(sizeBytes) || sizeBytes <= FASTLANE_HONEST_MAX_BYTES) return null;
  if (height === null || height <= 0) return "SOURCE";
  if (height >= 1e3) return "1080P";
  if (height >= 700) return "720P";
  return null;
}
var FASTLANE_HONEST_MAX_BYTES;
var init_batchRecap = __esm({
  "src/bot/services/batchRecap.ts"() {
    "use strict";
    FASTLANE_HONEST_MAX_BYTES = 250 * 1024 * 1024;
  }
});

// src/bot/services/samaEpisodes.ts
function parseSamaSeasonRefs(html) {
  const src = String(html || "");
  const jeton = (src.match(JETON_RE) || [])[1];
  const lists = {};
  let sawRef = false;
  EPS_LIST_RE.lastIndex = 0;
  let m;
  while ((m = EPS_LIST_RE.exec(src)) !== null) {
    const listId = parseInt(m[1], 10);
    if (!Number.isFinite(listId)) continue;
    const entries = [];
    ENTRY_RE.lastIndex = 0;
    let e;
    while ((e = ENTRY_RE.exec(m[2])) !== null) {
      const v = e[1] || e[2];
      if (!v) continue;
      if (v.startsWith("lien:")) {
        sawRef = true;
        entries.push(v);
      } else if (/^https?:\/\//i.test(v)) {
        entries.push(v);
      }
    }
    if (entries.length) lists[listId] = entries;
  }
  if (!jeton || !sawRef || !Object.keys(lists).length) return null;
  return { jeton, lists };
}
function lienId(entry) {
  const m = /^lien:(\d+)$/.exec(entry || "");
  return m ? m[1] : null;
}
async function resolveOne(origin, jeton, id, referer) {
  const url = `${origin}/api/lien.php?j=${encodeURIComponent(jeton)}&l=${encodeURIComponent(id)}`;
  try {
    const res = await import_axios4.default.get(url, {
      headers: { "User-Agent": UA2, Referer: referer, Accept: "application/json, text/plain, */*" },
      timeout: API_TIMEOUT_MS2,
      validateStatus: (st) => st === 200,
      ...animeProxyOptions()
    });
    const data = res.data;
    let u;
    if (data && typeof data === "object") u = data.u;
    else if (typeof data === "string") {
      try {
        u = JSON.parse(data).u;
      } catch {
        u = void 0;
      }
    }
    return typeof u === "string" && /^https?:\/\//i.test(u) ? u : null;
  } catch {
    return null;
  }
}
async function resolveSamaLienRefs(seasonUrl, refs) {
  let origin;
  try {
    origin = new URL(seasonUrl).origin;
  } catch {
    return {};
  }
  const ids = Array.from(
    new Set(Object.values(refs.lists).flat().map(lienId).filter((x) => !!x))
  );
  const resolved = /* @__PURE__ */ new Map();
  for (let i = 0; i < ids.length; i += RESOLVE_CONCURRENCY) {
    const chunk = ids.slice(i, i + RESOLVE_CONCURRENCY);
    await Promise.all(
      chunk.map(async (id) => {
        resolved.set(id, await resolveOne(origin, refs.jeton, id, seasonUrl));
      })
    );
  }
  const failed = ids.filter((id) => !resolved.get(id));
  for (const id of failed) {
    resolved.set(id, await resolveOne(origin, refs.jeton, id, seasonUrl));
  }
  const out = {};
  let resolvedCount = 0;
  let refCount = 0;
  for (const [listIdStr, entries] of Object.entries(refs.lists)) {
    const urls = [];
    for (const entry of entries) {
      const id = lienId(entry);
      if (!id) {
        urls.push(entry);
        continue;
      }
      refCount++;
      const u = resolved.get(id);
      if (u) {
        urls.push(u);
        resolvedCount++;
      }
    }
    if (urls.length) out[parseInt(listIdStr, 10)] = urls;
  }
  if (refCount) {
    console.log(
      `[NOVABOX] sama episodes (page saison) : ${Object.keys(out).length} liste(s), ${resolvedCount}/${refCount} lien(s) r\xE9solu(s) via api/lien.php` + (resolvedCount < refCount ? ` \u2014 ${refCount - resolvedCount} abandonn\xE9(s)` : "")
    );
  }
  return out;
}
var import_axios4, UA2, API_TIMEOUT_MS2, RESOLVE_CONCURRENCY, EPS_LIST_RE, JETON_RE, ENTRY_RE;
var init_samaEpisodes = __esm({
  "src/bot/services/samaEpisodes.ts"() {
    "use strict";
    import_axios4 = __toESM(require("axios"), 1);
    init_scrapingProxy();
    UA2 = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
    API_TIMEOUT_MS2 = 8e3;
    RESOLVE_CONCURRENCY = 8;
    EPS_LIST_RE = /(?:var|\/\/var|\/\/\/var)\s+eps(\d+)\s*=\s*\[([^\]]*)\]\s*;/gi;
    JETON_RE = /var\s+epsJeton\s*=\s*["']([^"']+)["']/;
    ENTRY_RE = /'([^']+)'|"([^"]+)"/g;
  }
});

// src/bot/services/nakanimeClient.ts
function deriveNakanimeKey(pathWithQuery) {
  const n = XORMAGIC + pathWithQuery;
  const key = Buffer.alloc(32);
  for (let v = 0; v < 32; v++) {
    let g = 0;
    for (let q = 0; q < n.length; q++) {
      g = g * 31 + n.charCodeAt(q) + v & 255;
    }
    key[v] = g;
  }
  return key;
}
function decodeNakanimeResponse(body, pathWithQuery) {
  try {
    const key = deriveNakanimeKey(pathWithQuery);
    const out = Buffer.alloc(body.length);
    for (let i = 0; i < body.length; i++) {
      out[i] = body[i] ^ key[i % key.length];
    }
    return out.toString("utf8");
  } catch {
    return null;
  }
}
function isNakanimeUrl(url) {
  return typeof url === "string" && url.toLowerCase().includes("nakanime.tv");
}
async function nakanimeGetBytes(pathWithQuery, timeout = 1e4) {
  const url = `${NAKANIME_ORIGIN}${pathWithQuery}`;
  if (!await isSafeDownloadUrl(url).catch(() => false)) return null;
  try {
    const resp = await import_axios5.default.get(url, {
      headers: { "User-Agent": UA3, Accept: "*/*", Referer: `${NAKANIME_ORIGIN}/` },
      timeout,
      responseType: "arraybuffer",
      validateStatus: (s) => s === 200,
      ...animeProxyOptions()
    });
    return Buffer.from(resp.data);
  } catch {
    return null;
  }
}
function parseNakanimeSeasonsScript(html) {
  const out = /* @__PURE__ */ new Map();
  const scripts = html.match(/<script[^>]*>([\s\S]*?)<\/script>/gi) || [];
  for (const raw of scripts) {
    const body = raw.replace(/<\/?script[^>]*>/gi, "").trim();
    if (!body.includes("animeId") || !body.includes("seasons")) continue;
    try {
      const data = JSON.parse(body);
      for (const season of data?.seasons || []) {
        const num = Number(season?.number);
        if (!Number.isFinite(num)) continue;
        const eps = (season?.episodes || []).map((e) => ({ number: Number(e?.number), id: e?.id !== void 0 ? Number(e.id) : void 0 })).filter((e) => Number.isFinite(e.number));
        out.set(num, eps);
      }
      if (out.size > 0) break;
    } catch {
    }
  }
  return out;
}
async function loadSeasonIndex(animeId) {
  const cacheKey = String(animeId);
  const cached2 = seasonCache.get(cacheKey);
  if (cached2) return cached2;
  try {
    const pagePath = `/anime/${animeId}/season/1/episode/1`;
    const url = `${NAKANIME_ORIGIN}${pagePath}`;
    if (await isSafeDownloadUrl(url).catch(() => false)) {
      const resp = await import_axios5.default.get(url, {
        headers: { "User-Agent": UA3, Referer: `${NAKANIME_ORIGIN}/` },
        timeout: 1e4,
        validateStatus: (s) => s === 200,
        ...animeProxyOptions()
      });
      const bySeason = parseNakanimeSeasonsScript(typeof resp.data === "string" ? resp.data : "");
      if (bySeason.size > 0) {
        const entry = {
          numbers: [...bySeason.keys()].sort((a, b) => a - b),
          episodesBySeason: bySeason
        };
        seasonCache.set(cacheKey, entry);
        return entry;
      }
    }
  } catch {
  }
  const epsPath = `/api/anime/${animeId}/episodes`;
  const body = await nakanimeGetBytes(epsPath, 15e3);
  if (body) {
    const text = decodeNakanimeResponse(body, epsPath);
    if (text) {
      try {
        const json = JSON.parse(text);
        const items = Array.isArray(json?.data) ? json.data : [];
        const bySeason = /* @__PURE__ */ new Map();
        for (const it of items) {
          const s = Number(it?.seasonNumber ?? 1) || 1;
          const ep = { number: Number(it?.number ?? 1) || 1 };
          if (!bySeason.has(s)) bySeason.set(s, []);
          bySeason.get(s).push(ep);
        }
        for (const [, eps] of bySeason) eps.sort((a, b) => a.number - b.number);
        if (bySeason.size > 0) {
          const entry = {
            numbers: [...bySeason.keys()].sort((a, b) => a - b),
            episodesBySeason: bySeason
          };
          seasonCache.set(cacheKey, entry);
          return entry;
        }
      } catch {
      }
    }
  }
  return null;
}
async function nakanimeSeasons(animeUrl) {
  const m = animeUrl.match(/\/anime\/(\d+)/);
  if (!m) return [];
  const animeId = Number(m[1]);
  const index = await loadSeasonIndex(animeId);
  if (!index) return [];
  return index.numbers.map((n) => ({
    name: `Saison ${n}`,
    subPath: `season/${n}`,
    // Trailing slash so `season.url + "episodes.js"` builds a clean URL
    // (novabox concatenates directly; anime-sama season URLs end with "/").
    url: `${NAKANIME_ORIGIN}/anime/${animeId}/season/${n}/`
  }));
}
function normalizeNakanimeEpisodeRefs(refs) {
  const seen = /* @__PURE__ */ new Set();
  const out = [];
  const sorted = (refs || []).slice().sort((a, b) => a.number - b.number);
  for (const r of sorted) {
    if (!Number.isFinite(r.number) || r.number <= 0) continue;
    if (seen.has(r.number)) continue;
    seen.add(r.number);
    out.push(r);
  }
  return out;
}
async function fetchEpisodePlayerUrls(animeId, season, ep) {
  try {
    let episodeId = ep.id;
    if (!episodeId) {
      const pagePath = `/anime/${animeId}/season/${season}/episode/${ep.number}`;
      const pageUrl = `${NAKANIME_ORIGIN}${pagePath}`;
      if (!await isSafeDownloadUrl(pageUrl).catch(() => false)) return [];
      const resp2 = await import_axios5.default.get(pageUrl, {
        headers: { "User-Agent": UA3, Referer: `${NAKANIME_ORIGIN}/` },
        timeout: 1e4,
        validateStatus: (s) => s === 200,
        ...animeProxyOptions()
      });
      const html = typeof resp2.data === "string" ? resp2.data : "";
      const m = html.match(/data-episode-id=["'](\d+)["']/i);
      if (!m) return [];
      episodeId = Number(m[1]);
    }
    const srcPath = "/api/sources/anime";
    const srcUrl = `${NAKANIME_ORIGIN}${srcPath}`;
    if (!await isSafeDownloadUrl(srcUrl).catch(() => false)) return [];
    const resp = await import_axios5.default.post(
      srcUrl,
      { anime_id: animeId, episode_id: episodeId, turnstile_token: "" },
      {
        headers: { "User-Agent": UA3, "Content-Type": "application/json", Referer: `${NAKANIME_ORIGIN}/` },
        timeout: 1e4,
        responseType: "arraybuffer",
        validateStatus: (s) => s === 200,
        ...animeProxyOptions()
      }
    );
    const text = decodeNakanimeResponse(Buffer.from(resp.data), srcPath);
    if (!text) return [];
    const json = JSON.parse(text);
    const items = Array.isArray(json) ? json : Array.isArray(json?.data) ? json.data : [];
    return items.filter((it) => typeof it?.url === "string" && it.url.startsWith("http")).map((it) => ({ host: String(it.host || "lecteur"), language: String(it.language || ""), url: it.url }));
  } catch {
    return [];
  }
}
async function nakanimeEpisodePlayersDetailed(seasonUrl) {
  const cacheKey = seasonUrl.replace(/\/$/, "").toLowerCase();
  const hit = playersCache.get(cacheKey);
  if (hit && Date.now() - hit.at < PLAYERS_CACHE_TTL_MS) {
    return hit.entry;
  }
  const idMatch = seasonUrl.match(/\/anime\/(\d+)/);
  const seasonMatch = seasonUrl.match(/\/season\/(\d+)/);
  if (!idMatch) return { lists: {}, labels: {} };
  const animeId = Number(idMatch[1]);
  const season = seasonMatch ? Number(seasonMatch[1]) : 1;
  const index = await loadSeasonIndex(animeId);
  if (!index) return { lists: {}, labels: {} };
  const eps = normalizeNakanimeEpisodeRefs(index.episodesBySeason.get(season) || []).slice(0, MAX_EPISODE_LOOKUPS);
  if (eps.length === 0) return { lists: {}, labels: {} };
  const listKeys = /* @__PURE__ */ new Map();
  const labels = {};
  const lists = {};
  let cursor = 0;
  const worker = async () => {
    while (cursor < eps.length) {
      const epIndex = cursor++;
      const ep = eps[epIndex];
      const sources = await fetchEpisodePlayerUrls(animeId, season, ep);
      for (const src of sources) {
        const key = `${src.host} (${src.language})`.toLowerCase();
        if (!listKeys.has(key)) listKeys.set(key, listKeys.size + 1);
        const listNum = listKeys.get(key);
        if (!lists[listNum]) lists[listNum] = [];
        lists[listNum][epIndex] = src.url;
        labels[listNum] = { host: src.host, language: src.language };
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(LOOKUP_CONCURRENCY, eps.length) }, () => worker()));
  for (const k of Object.keys(lists)) {
    const n = Number(k);
    for (let i = 0; i < eps.length; i++) {
      if (!lists[n][i]) lists[n][i] = lists[n][i] || "";
    }
  }
  const entry = { lists, labels };
  playersCache.set(cacheKey, { at: Date.now(), entry });
  return entry;
}
async function nakanimeEpisodePlayers(seasonUrl) {
  return (await nakanimeEpisodePlayersDetailed(seasonUrl)).lists;
}
var import_axios5, NAKANIME_ORIGIN, XORMAGIC, UA3, MAX_EPISODE_LOOKUPS, LOOKUP_CONCURRENCY, seasonCache, playersCache, PLAYERS_CACHE_TTL_MS;
var init_nakanimeClient = __esm({
  "src/bot/services/nakanimeClient.ts"() {
    "use strict";
    import_axios5 = __toESM(require("axios"), 1);
    init_urlSafety();
    init_scrapingProxy();
    NAKANIME_ORIGIN = "https://nakanime.tv";
    XORMAGIC = "nkapiv1";
    UA3 = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
    MAX_EPISODE_LOOKUPS = 120;
    LOOKUP_CONCURRENCY = 4;
    seasonCache = /* @__PURE__ */ new Map();
    playersCache = /* @__PURE__ */ new Map();
    PLAYERS_CACHE_TTL_MS = 10 * 60 * 1e3;
  }
});

// src/bot/services/animeChoices.ts
var init_animeChoices = __esm({
  "src/bot/services/animeChoices.ts"() {
    "use strict";
  }
});

// src/bot/utils/quickAnimeParser.ts
var init_quickAnimeParser = __esm({
  "src/bot/utils/quickAnimeParser.ts"() {
    "use strict";
  }
});

// src/bot/services/jetanimesClient.ts
function jetanimesOrigins() {
  const env2 = (process.env.NEBULA_JETANIMES_URL || "").trim().replace(/\/+$/, "");
  const all = env2 ? [env2, JT_ORIGIN_PRIMARY, JT_ORIGIN_SECONDARY] : [JT_ORIGIN_PRIMARY, JT_ORIGIN_SECONDARY];
  return [...new Set(all)];
}
function isJetanimesPageUrl(url) {
  return /^https?:\/\/[^/]*(jetanimes|hdsanime)\./i.test(url || "");
}
function swapJetanimesOrigin(url, toOrigin) {
  try {
    const u = new URL(url);
    return `${toOrigin.replace(/\/+$/, "")}${u.pathname}${u.search}`;
  } catch {
    return url;
  }
}
async function fetchJtHtml(url) {
  const origins = jetanimesOrigins();
  const targets = [];
  if (/^https?:\/\//i.test(url)) {
    targets.push(url);
    if (isJetanimesPageUrl(url)) {
      for (const o of origins) {
        const swapped = swapJetanimesOrigin(url, o);
        if (!targets.includes(swapped)) targets.push(swapped);
      }
    }
  } else {
    for (const o of origins) targets.push(`${o}/${url.replace(/^\/+/, "")}`);
  }
  for (const target of targets.slice(0, origins.length + 1)) {
    try {
      const resp = await safeAxiosGet(target, {
        headers: { "User-Agent": UA4, Referer: `${new URL(target).origin}/`, Accept: "text/html" },
        timeout: PAGE_TIMEOUT_MS2,
        validateStatus: (s) => s === 200,
        ...animeProxyOptions()
      });
      if (typeof resp.data === "string" && resp.data.trim().length > 0) return resp.data;
    } catch {
    }
  }
  return "";
}
function parseJetanimesSearch(html) {
  if (!html) return [];
  const $ = cheerio3.load(html);
  const out = [];
  const seen = /* @__PURE__ */ new Set();
  $("a[href]").each((_, el) => {
    if (out.length >= 30) return;
    const href = $(el).attr("href") || "";
    const m = href.match(/^(?:https?:\/\/[^/]+)?\/(serie|films?|movies)\/([a-z0-9%-]+)\/?$/i);
    if (!m) return;
    const kind = m[1].toLowerCase();
    const slug = decodeURIComponent(m[2]).toLowerCase();
    if (slug === "serie" || slug === "films" || slug === "film" || slug === "movies" || seen.has(slug)) return;
    const title = $(el).attr("title")?.trim() || $(el).find("img").attr("alt")?.trim() || $(el).text().replace(/\s+/g, " ").trim();
    if (!title || title.length < 2) return;
    const inArticle = $(el).closest("article, .result-item, .item, .post").length > 0;
    if (!inArticle && title.length < 3) return;
    seen.add(slug);
    const origin = href.match(/^https?:\/\/[^/]+/i)?.[0] || JT_ORIGIN_PRIMARY;
    out.push({
      title,
      url: `${origin}/${kind}/${m[2]}/`,
      slug,
      isFilm: kind !== "serie"
    });
  });
  return out;
}
async function jetanimesSearch(query) {
  const html = await fetchJtHtml(`/?s=${encodeURIComponent(query)}`);
  const parsed = parseJetanimesSearch(html);
  if (parsed.length === 0 && !html) {
    throw new Error("jetanimes: search unreachable on every origin");
  }
  return parsed;
}
function parseJetanimesSeries(html) {
  if (!html) return [];
  const $ = cheerio3.load(html);
  const bySeason = /* @__PURE__ */ new Map();
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href") || "";
    const m = href.match(/^(?:https?:\/\/[^/]+)?\/episodes\/([a-z0-9%-]+?)-saison-(\d+)-episode-(\d+)\/?$/i);
    if (!m) return;
    const seasonNumber = parseInt(m[2], 10);
    const epNumber = parseInt(m[3], 10);
    if (!Number.isFinite(seasonNumber) || !Number.isFinite(epNumber)) return;
    const origin = href.match(/^https?:\/\/[^/]+/i)?.[0] || JT_ORIGIN_PRIMARY;
    const url = `${origin}/episodes/${m[1]}-saison-${seasonNumber}-episode-${epNumber}/`;
    const scope = $(el).closest("li, .item");
    const scopeText = `${scope.text()} ${$(el).text()}`.toLowerCase();
    let language = null;
    if (/\bvostfr\b|\bvost\b/.test(scopeText)) language = "VOSTFR";
    else if (/(^|[^a-z])vf([^a-z]|$)/.test(scopeText)) language = "VF";
    let list = bySeason.get(seasonNumber);
    if (!list) {
      list = [];
      bySeason.set(seasonNumber, list);
    }
    if (!list.some((e) => e.n === epNumber)) {
      list.push({ n: epNumber, url, label: `\xC9pisode ${epNumber}`, language });
    }
  });
  const seasons = [];
  for (const [seasonNumber, episodes] of [...bySeason.entries()].sort((a, b) => a[0] - b[0])) {
    episodes.sort((a, b) => a.n - b.n);
    const withLang = episodes.filter((e) => e.language);
    const vf = withLang.filter((e) => e.language === "VF").length;
    const vostfr = withLang.filter((e) => e.language === "VOSTFR").length;
    const mixed = vf > 0 && vostfr > 0;
    const language = mixed ? null : vf > 0 ? "VF" : vostfr > 0 ? "VOSTFR" : null;
    seasons.push({ seasonNumber, episodes, language, mixed });
  }
  return seasons;
}
function languageFromRestClasses(classList) {
  const classes = Array.isArray(classList) ? classList.map(String) : [String(classList || "")];
  const joined = classes.join(" ").toLowerCase();
  if (/dtquality--[^"']*vostfr/.test(joined) || /\bvostfr\b/.test(joined)) return "VOSTFR";
  if (/dtquality--[^"']*\bvf\b/.test(joined) || /(^|[^a-z])vf([^a-z]|$)/.test(joined)) return "VF";
  return null;
}
async function jetanimesEpisodeLanguageByRest(episodeSlug) {
  const html = await fetchJtHtml(`/wp-json/wp/v2/episodes?slug=${encodeURIComponent(episodeSlug)}`);
  if (!html) return null;
  try {
    const data = JSON.parse(html);
    const first = Array.isArray(data) ? data[0] : data;
    return languageFromRestClasses(first?.class_list);
  } catch {
    return null;
  }
}
async function jetanimesSeasons(seriesUrl) {
  const html = await fetchJtHtml(seriesUrl);
  const seasons = parseJetanimesSeries(html);
  for (const season of seasons) {
    if (season.language !== null || season.episodes.length === 0) continue;
    const firstSlug = season.episodes[0].url.match(/\/episodes\/([a-z0-9%-]+)\/?$/i)?.[1];
    if (!firstSlug) continue;
    const lang = await jetanimesEpisodeLanguageByRest(firstSlug);
    if (lang) {
      season.language = lang;
      season.episodes.forEach((e) => {
        if (e.language == null) e.language = lang;
      });
    }
  }
  return seasons;
}
var import_axios6, cheerio3, JT_ORIGIN_PRIMARY, JT_ORIGIN_SECONDARY, UA4, PAGE_TIMEOUT_MS2;
var init_jetanimesClient = __esm({
  "src/bot/services/jetanimesClient.ts"() {
    "use strict";
    import_axios6 = __toESM(require("axios"), 1);
    cheerio3 = __toESM(require("cheerio"), 1);
    init_urlSafety();
    init_scrapingProxy();
    JT_ORIGIN_PRIMARY = "https://on.jetanimes.com";
    JT_ORIGIN_SECONDARY = "https://www.hdsanime.com";
    UA4 = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
    PAGE_TIMEOUT_MS2 = 12e3;
  }
});

// src/bot/services/animeSources.ts
function envDefaultAnimeSource() {
  const raw = String(process.env[DEFAULT_ANIME_SOURCE_ENV_KEY] || "").trim().toLowerCase();
  if (raw === "as" || raw === "va" || raw === "jt") return raw;
  if (raw) console.warn(`[NOVABOX] ${DEFAULT_ANIME_SOURCE_ENV_KEY} invalide \xAB ${raw} \xBB \u2014 as utilis\xE9 (valeurs : as, va, jt)`);
  return DEFAULT_ANIME_SOURCE;
}
function effectiveDefaultSource() {
  const chosen = envDefaultAnimeSource();
  if (chosen === "as" && process.env.NEBULA_SAMA_DISABLED === "1") return "va";
  if (chosen === "va" && process.env.NEBULA_VOIRANIME_DISABLED === "1") return "as";
  if (chosen === "jt" && process.env.NEBULA_JETANIMES_DISABLED === "1") return "as";
  return chosen;
}
function sourceLogLabel(source) {
  return source === "va" ? "voir-anime" : source === "jt" ? "jetanimes" : "anime-sama";
}
function otherFlagOf(source) {
  if (source === "jt") return "va";
  return source === "as" ? "va" : "as";
}
function foldTitleDiacritics(s) {
  return s.replace(/[ōŌ]/g, "ou").replace(/[ūŪ]/g, "uu").replace(/[āĀ]/g, "aa").replace(/[īĪ]/g, "ii").replace(/[ēĒ]/g, "ee").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
}
function samaSubPathLanguage(subPath) {
  const s = (subPath || "").toLowerCase();
  if (/(^|[-/_])vost(fr)?([-/_]|$)/.test(s)) return "VOSTFR";
  if (/(^|[-/_])vf([-/_]|$)/.test(s)) return "VF";
  return null;
}
function classifyByLanguage(items) {
  const vf = [];
  const vostfr = [];
  const other = [];
  for (const item of items || []) {
    if (item.language === "VF") vf.push(item);
    else if (item.language === "VOSTFR") vostfr.push(item);
    else other.push(item);
  }
  return { vf, vostfr, other };
}
function languagesOf(items) {
  const { vf, vostfr, other } = classifyByLanguage(items);
  const langs = [];
  if (vf.length > 0) langs.push("VF");
  if (vostfr.length > 0 || other.length > 0) langs.push("VOSTFR");
  return langs;
}
function applyLanguagePolicy(items, wantLang, source) {
  const { vf, vostfr, other } = classifyByLanguage(items);
  if (wantLang === "VOSTFR") {
    if (vostfr.length > 0) return { status: "ok", seasons: vostfr, language: "VOSTFR" };
    const hasVfNote = vf.length > 0 ? "\n\n_\u2139\uFE0F Ce titre existe en VF sur ce catalogue._" : "";
    return {
      status: "missing",
      message: `\u274C *Aucun VOSTFR pour ce titre sur ce catalogue.*

\u{1F4A1} *Essaie l'autre catalogue :* \`.a ${otherFlagOf(source)} <titre> vostfr\`` + hasVfNote
    };
  }
  if (vf.length > 0) return { status: "ok", seasons: vf, language: "VF" };
  if (vostfr.length > 0) {
    return {
      status: "ok",
      seasons: vostfr,
      language: "VOSTFR",
      header: "\u2139\uFE0F *Aucune VF pour ce titre sur ce catalogue* \u2014 saisons VOSTFR disponibles :",
      guideHint: `_(Tu peux aussi essayer l'autre catalogue : \`.a ${otherFlagOf(source)} <titre>\`)_`
    };
  }
  if (other.length > 0) {
    return {
      status: "ok",
      seasons: other,
      language: "VOSTFR",
      header: "\u2139\uFE0F *Ce catalogue ne pr\xE9cise pas la langue de ce titre* \u2014 saisons disponibles :"
    };
  }
  return {
    status: "missing",
    message: "\u274C *Aucune saison trouv\xE9e pour cet anime sur ce catalogue.*"
  };
}
function isTransientNetworkError(err) {
  const e = err;
  const code = String(e?.code || "");
  if (["ECONNABORTED", "ETIMEDOUT", "ECONNRESET", "ECONNREFUSED"].includes(code)) return true;
  return /timeout/i.test(String(e?.message || "")) && !e?.response;
}
async function withNetworkRetry(fn, opts = {}) {
  const attempts = Math.max(1, opts.attempts ?? 2);
  const delayMs = opts.delayMs ?? 1500;
  const sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (i === attempts - 1 || !isTransientNetworkError(err)) throw err;
      console.log(
        `[NOVABOX] ${opts.label ?? "requ\xEAte"} : erreur r\xE9seau passag\xE8re (${err?.code || err?.message}) \u2014 nouvel essai dans ${delayMs} ms`
      );
      await sleep(delayMs);
    }
  }
  throw lastErr;
}
function decodeSamaText(raw) {
  return String(raw || "").replace(/&amp;/g, "&").replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ").replace(/&#(\d+);/g, (_, d) => {
    try {
      return String.fromCharCode(parseInt(d, 10));
    } catch {
      return "";
    }
  }).replace(/\s+/g, " ").trim();
}
function parseSamaCatalog(html, pageUrl) {
  const entries = [];
  const seen = /* @__PURE__ */ new Set();
  const aRe = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = aRe.exec(html)) !== null) {
    let u;
    try {
      u = new URL(m[1], pageUrl);
    } catch {
      continue;
    }
    if (!isOfficialSamaHost(u.host)) continue;
    const sm = /^\/catalogue\/([a-z0-9-]+)\/?$/i.exec(u.pathname);
    if (!sm) continue;
    const slug = sm[1].toLowerCase();
    if (slug.length < 2 || seen.has(slug)) continue;
    const body = m[2] || "";
    let posterUrl;
    const poster = /(?:src|data-src)=["']([^"']*\/thumb\/[^"']+\.(?:webp|jpe?g|png))["']/i.exec(body);
    if (poster) {
      try {
        posterUrl = new URL(poster[1], pageUrl).toString();
      } catch {
      }
    }
    const langs = [];
    if (/flag_jp\.(?:png|webp)/i.test(body)) langs.push("VOSTFR");
    if (/flag_fr\.(?:png|webp)/i.test(body)) langs.push("VF");
    if (/flag_en\.(?:png|webp)/i.test(body)) langs.push("VASTFR");
    if (/flag_cn\.(?:png|webp)/i.test(body)) langs.push("VCN");
    const text = decodeSamaText(body.replace(/<[^>]+>/g, " "));
    const type = [
      /\bAnime\b/.test(text) ? "Anime" : "",
      /\bScans\b/.test(text) ? "Scans" : "",
      /\bFilm\b/.test(text) ? "Film" : "",
      /\bWebtoon\b/.test(text) ? "Webtoon" : ""
    ].filter(Boolean).join("");
    const cands = [];
    const titleRe = /<(?:p|h3|h4|strong|b)[^>]*>([^<>\n]{1,140})<\/(?:p|h3|h4|strong|b)>/gi;
    let t;
    while ((t = titleRe.exec(body)) !== null) {
      const c = decodeSamaText(t[1]);
      if (c.length >= 2 && !TYPE_ONLY_RE.test(c)) cands.push(c);
    }
    let title = cands.length > 0 ? cands[cands.length - 1] : "";
    if (!title) {
      const leftover = text.replace(/\b(?:Anime|Scans|Film|Webtoon)\b/g, " ").trim();
      if (leftover.length >= 2) title = leftover;
    }
    if (!title) {
      title = slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
    }
    seen.add(slug);
    entries.push({
      title,
      url: `${u.origin}/catalogue/${slug}/`,
      subtitle: [type, langs.join("/")].filter(Boolean).join(" \xB7 "),
      ...posterUrl ? { posterUrl } : {}
    });
    if (entries.length >= 1e3) break;
  }
  return entries;
}
function samaNorm(s) {
  return String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}
function searchSamaCatalog(entries, query) {
  const nq = samaNorm(query);
  if (!nq) return [];
  const words = nq.split(" ").filter(Boolean);
  const scored = [];
  for (const e of entries) {
    const nt = samaNorm(e.title);
    const slug = /\/catalogue\/([a-z0-9-]+)/i.exec(e.url)?.[1] ?? "";
    const ns = samaNorm(slug.replace(/-/g, " "));
    const hay = `${nt} ${ns}`;
    if (!words.every((w) => hay.includes(w))) continue;
    let score = 1;
    if (nt === nq) score = 4;
    else if (nt.startsWith(nq)) score = 3;
    else if (words.every((w) => new RegExp(`(?:^| )${w}`).test(nt))) score = 2;
    scored.push({
      r: {
        title: e.title,
        subtitle: e.subtitle,
        url: e.url,
        language: null,
        ...e.posterUrl ? { posterUrl: e.posterUrl } : {}
      },
      score
    });
  }
  scored.sort((a, b) => b.score - a.score || a.r.title.localeCompare(b.r.title));
  return scored.slice(0, 20).map((x) => x.r);
}
function titleFromSlug(slug) {
  return slug.split("-").filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}
function parseSamaSitemap(xml, origin) {
  const entries = [];
  const seen = /* @__PURE__ */ new Set();
  const base = String(origin || "").replace(/\/+$/, "");
  const locRe = /<loc>\s*([^<\s]+)\s*<\/loc>/gi;
  let m;
  while ((m = locRe.exec(String(xml || ""))) !== null) {
    let u;
    try {
      u = new URL(m[1], `${base}/`);
    } catch {
      continue;
    }
    if (!isOfficialSamaHost(u.host)) continue;
    const sm = /^\/catalogue\/([a-z0-9.-]+)\/?$/i.exec(u.pathname);
    if (!sm) continue;
    const slug = sm[1].toLowerCase().replace(/\.+$/, "");
    if (slug.length < 2 || seen.has(slug)) continue;
    seen.add(slug);
    entries.push({
      title: titleFromSlug(slug),
      url: `${u.origin}/catalogue/${slug}/`,
      subtitle: ""
    });
    if (entries.length >= 1e4) break;
  }
  return entries;
}
function samaCatalogStorePath() {
  return import_path8.default.join(process.env.NEBULA_DATA_DIR || import_path8.default.join(process.cwd(), "database"), "sama_catalog.json");
}
function sanitizeSamaCatalogDiskEntries(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.entries)) return null;
  const out = [];
  for (const e of raw.entries) {
    if (!e || typeof e !== "object") continue;
    let u;
    try {
      u = new URL(String(e.url || ""));
    } catch {
      continue;
    }
    const sm = /^\/catalogue\/([a-z0-9.-]+)\/?$/i.exec(u.pathname);
    if (!sm || !isOfficialSamaHost(u.host)) continue;
    const slug = sm[1].toLowerCase();
    out.push({
      title: String(e.title || titleFromSlug(slug)).slice(0, 200),
      url: `${u.origin}/catalogue/${slug}/`,
      subtitle: ""
    });
    if (out.length >= 1e4) break;
  }
  return out.length > 0 ? out : null;
}
function loadSamaCatalogDisk() {
  samaCatalogDiskLoaded = true;
  try {
    const parsed = JSON.parse(import_fs10.default.readFileSync(samaCatalogStorePath(), "utf-8"));
    const entries = sanitizeSamaCatalogDiskEntries(parsed);
    if (entries && typeof parsed.at === "number" && Number.isFinite(parsed.at)) {
      if (!samaCatalogCache || samaCatalogCache.at < parsed.at) {
        samaCatalogCache = { at: parsed.at, entries };
        console.log(`[NOVABOX] anime-sama catalogue (disque) : ${entries.length} fiches restaur\xE9es`);
      }
    }
  } catch {
  }
}
function persistSamaCatalog(entries) {
  try {
    import_fs10.default.mkdirSync(import_path8.default.dirname(samaCatalogStorePath()), { recursive: true });
    const tmp = `${samaCatalogStorePath()}.tmp`;
    import_fs10.default.writeFileSync(tmp, JSON.stringify({ at: Date.now(), entries }), "utf-8");
    import_fs10.default.renameSync(tmp, samaCatalogStorePath());
  } catch (e) {
    console.warn(`[NOVABOX] catalogue : index non persist\xE9 (${e instanceof Error ? e.message : e})`);
  }
}
function markSamaCatalogRefreshFailure(err) {
  samaCatalogFailedAt = Date.now();
  samaCatalogLastError = err;
}
function serveSamaCatalogStale(reason, entries) {
  if (Date.now() - samaCatalogStaleLoggedAt > 6e4) {
    samaCatalogStaleLoggedAt = Date.now();
    const ageH = samaCatalogCache ? ((Date.now() - samaCatalogCache.at) / 36e5).toFixed(1) : "?";
    console.warn(`[NOVABOX] anime-sama catalogue : index connu servi (${entries.length} fiches, \xE2g\xE9 de ${ageH} h \u2014 ${reason})`);
  }
  return entries;
}
async function getSamaCatalog(samaBase) {
  if (samaCatalogCache && Date.now() - samaCatalogCache.at < SAMA_CATALOG_TTL_MS) {
    return samaCatalogCache.entries;
  }
  if (!samaCatalogDiskLoaded) loadSamaCatalogDisk();
  if (samaCatalogCache && Date.now() - samaCatalogCache.at < SAMA_CATALOG_TTL_MS) {
    return samaCatalogCache.entries;
  }
  if (samaCatalogInflight) return samaCatalogInflight;
  samaCatalogInflight = (async () => {
    if (Date.now() - samaCatalogFailedAt < SAMA_CATALOG_FAIL_BACKOFF_MS) {
      const known = samaCatalogCache?.entries ?? null;
      if (known) return serveSamaCatalogStale("rafra\xEEchissement en pause apr\xE8s \xE9chec", known);
      if (samaCatalogLastError) throw samaCatalogLastError;
    }
    try {
      const res = await withNetworkRetry(
        () => import_axios7.default.get(`${samaBase}/sitemap.xml`, {
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
          },
          timeout: 15e3,
          validateStatus: () => true,
          ...animeProxyOptions()
        }),
        { label: "lecture sitemap" }
      );
      if (res.status === 200) {
        const entries = parseSamaSitemap(String(res.data ?? ""), samaBase);
        if (entries.length > 0) {
          samaCatalogCache = { at: Date.now(), entries };
          samaCatalogFailedAt = 0;
          samaCatalogLastError = null;
          persistSamaCatalog(entries);
          console.log(`[NOVABOX] anime-sama catalogue (sitemap) : ${entries.length} fiches index\xE9es`);
          return entries;
        }
        console.warn(`[NOVABOX] anime-sama sitemap : 200 mais ${entries.length} fiche(s) \u2014 structure chang\xE9e ?`);
      }
    } catch (e) {
      console.warn(`[nv] sitemap indisponible : ${e?.code || e?.message || e} \u2014 repli page catalogue`);
      markSamaCatalogRefreshFailure(e);
    }
    try {
      const res = await withNetworkRetry(
        () => import_axios7.default.get(`${samaBase}/catalogue/`, {
          headers: {
            "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
          },
          timeout: 1e4,
          validateStatus: () => true,
          ...animeProxyOptions()
        }),
        { label: "lecture catalogue" }
      );
      if (res.status !== 200) {
        console.warn(`[NOVABOX] anime-sama catalogue : HTTP ${res.status}`);
        markSamaCatalogRefreshFailure(
          Object.assign(new Error(`HTTP ${res.status} (catalogue)`), { response: { status: res.status } })
        );
        if (samaCatalogCache) return serveSamaCatalogStale("\xE9chec r\xE9seau", samaCatalogCache.entries);
        throw samaCatalogLastError;
      }
      const html = String(res.data ?? "");
      const entries = parseSamaCatalog(html, `${samaBase}/catalogue/`);
      if (entries.length === 0) {
        console.warn(`[NOVABOX] anime-sama catalogue : 200 mais 0 fiche (${html.length} o) \u2014 structure chang\xE9e ?`);
        markSamaCatalogRefreshFailure(new Error("catalogue illisible (structure chang\xE9e ?)"));
        if (samaCatalogCache) return serveSamaCatalogStale("structure chang\xE9e", samaCatalogCache.entries);
        throw samaCatalogLastError;
      }
      samaCatalogCache = { at: Date.now(), entries };
      samaCatalogFailedAt = 0;
      samaCatalogLastError = null;
      persistSamaCatalog(entries);
      console.log(`[NOVABOX] anime-sama catalogue : ${entries.length} fiches index\xE9es`);
      return entries;
    } catch (e) {
      console.warn(`[NOVABOX] anime-sama catalogue indisponible : ${e?.code || e?.message || e}`);
      markSamaCatalogRefreshFailure(e);
      if (samaCatalogCache) return serveSamaCatalogStale("\xE9chec r\xE9seau", samaCatalogCache.entries);
      throw e;
    } finally {
      samaCatalogInflight = null;
    }
  })();
  return samaCatalogInflight;
}
async function warmSamaCatalog() {
  const primary = samaPrimaryOrigin();
  const resolved = normalizeSamaOrigin(await ensureSamaOrigin());
  for (const base of [primary, ...resolved && resolved !== primary ? [resolved] : []]) {
    try {
      const entries = await getSamaCatalog(base);
      if (entries.length > 0) return entries.length;
    } catch {
    }
  }
  return 0;
}
async function searchAnimeSama(query) {
  const primary = samaPrimaryOrigin();
  const bases = [primary];
  const resolved = normalizeSamaOrigin(await ensureSamaOrigin());
  if (resolved && resolved !== primary) bases.push(resolved);
  let lastError = null;
  for (const samaBase of bases) {
    try {
      const entries = await getSamaCatalog(samaBase);
      if (entries.length > 0) return searchSamaCatalog(entries, query);
    } catch (e) {
      lastError = e;
    }
  }
  throw lastError instanceof Error ? lastError : new Error("catalogue indisponible");
}
function searchQueryVariants(query) {
  const q = String(query || "").trim().replace(/\s+/g, " ");
  if (!q) return [];
  const variants = [q];
  const push = (v) => {
    const t = v.trim().replace(/\s+/g, " ");
    if (t && !variants.includes(t)) variants.push(t);
  };
  const bare = q.replace(QUERY_LEADING_ARTICLE_RE, "").trim();
  if (bare) push(bare);
  if (/^re[a-z]{4,}$/i.test(q)) push(`re ${q.slice(2)}`);
  const words = (bare || q).split(" ");
  const inflectable = (w) => w.length >= 4 && !QUERY_NO_INFLECT.has(w.toLowerCase());
  push(words.map((w) => inflectable(w) && /s$/i.test(w) && !/(?:ss|us|is)$/i.test(w) ? w.slice(0, -1) : w).join(" "));
  push(words.map((w) => inflectable(w) && !/s$/i.test(w) ? `${w}s` : w).join(" "));
  return variants.slice(0, 4);
}
async function searchAnimeBySource(query, source) {
  if (source === "va") {
    if (process.env.NEBULA_VOIRANIME_DISABLED === "1") {
      throw new Error(VA_DISABLED_CODE);
    }
    const vaVariants = searchQueryVariants(foldTitleDiacritics(query));
    let rawResults = [];
    for (let i = 0; i < vaVariants.length; i++) {
      rawResults = await voiranimeSearch(vaVariants[i]);
      if (rawResults.length) {
        if (i > 0) console.log(`[NOVABOX] recherche \xE9largie \xAB ${vaVariants[i]} \xBB : ${rawResults.length} r\xE9sultat(s)`);
        break;
      }
    }
    rawResults = await completeVoiranimeFranchises(rawResults);
    const results = rawResults;
    const withLang = results.map((r) => {
      const language = r.language ?? (r.isVf ? "VF" : null);
      return {
        title: r.title,
        subtitle: language ?? "",
        url: r.url,
        slug: r.slug,
        language,
        isVf: r.isVf
      };
    });
    return [
      ...withLang.filter((r) => r.language === "VF"),
      ...withLang.filter((r) => r.language !== "VF")
    ];
  }
  if (source === "jt") {
    if (process.env.NEBULA_JETANIMES_DISABLED === "1") {
      throw new Error(JT_DISABLED_CODE);
    }
    const jtVariants = searchQueryVariants(foldTitleDiacritics(query));
    for (let i = 0; i < jtVariants.length; i++) {
      const raw = await jetanimesSearch(jtVariants[i]);
      if (raw.length) {
        if (i > 0) console.log(`[NOVABOX] recherche \xE9largie \xAB ${jtVariants[i]} \xBB : ${raw.length} r\xE9sultat(s)`);
        return raw.map((r) => ({
          title: r.title,
          subtitle: r.isFilm ? "Film" : "",
          url: r.url,
          slug: r.slug,
          language: null
        }));
      }
    }
    return [];
  }
  if (process.env.NEBULA_SAMA_DISABLED === "1") {
    throw new Error(SAMA_DISABLED_CODE);
  }
  const samaVariants = searchQueryVariants(query);
  for (let i = 0; i < samaVariants.length; i++) {
    const results = await searchAnimeSama(samaVariants[i]);
    if (results.length) {
      if (i > 0) console.log(`[NOVABOX] recherche \xE9largie \xAB ${samaVariants[i]} \xBB : ${results.length} r\xE9sultat(s)`);
      return results;
    }
  }
  return [];
}
var import_axios7, import_fs10, import_path8, DEFAULT_ANIME_SOURCE, DEFAULT_ANIME_SOURCE_ENV_KEY, VA_DISABLED_CODE, JT_DISABLED_CODE, SAMA_DISABLED_CODE, TYPE_ONLY_RE, SAMA_CATALOG_TTL_MS, samaCatalogCache, samaCatalogInflight, SAMA_CATALOG_FAIL_BACKOFF_MS, samaCatalogDiskLoaded, samaCatalogFailedAt, samaCatalogLastError, samaCatalogStaleLoggedAt, QUERY_LEADING_ARTICLE_RE, QUERY_NO_INFLECT;
var init_animeSources = __esm({
  "src/bot/services/animeSources.ts"() {
    "use strict";
    init_quickAnimeParser();
    import_axios7 = __toESM(require("axios"), 1);
    import_fs10 = __toESM(require("fs"), 1);
    import_path8 = __toESM(require("path"), 1);
    init_samaOrigin();
    init_voiranimeClient();
    init_jetanimesClient();
    init_scrapingProxy();
    DEFAULT_ANIME_SOURCE = "as";
    DEFAULT_ANIME_SOURCE_ENV_KEY = "NEBULA_DEFAULT_ANIME_SOURCE";
    VA_DISABLED_CODE = "NEBULA_VA_DISABLED";
    JT_DISABLED_CODE = "NEBULA_JT_DISABLED";
    SAMA_DISABLED_CODE = "NEBULA_SAMA_DISABLED";
    TYPE_ONLY_RE = /^(?:\\s|Anime|Scans|Film|Webtoon|VF|VOSTFR|VASTFR|VCN|[·/\\-])+$/i;
    SAMA_CATALOG_TTL_MS = 6 * 60 * 6e4;
    samaCatalogCache = null;
    samaCatalogInflight = null;
    SAMA_CATALOG_FAIL_BACKOFF_MS = 9e4;
    samaCatalogDiskLoaded = false;
    samaCatalogFailedAt = 0;
    samaCatalogLastError = null;
    samaCatalogStaleLoggedAt = 0;
    QUERY_LEADING_ARTICLE_RE = /^(?:the|le|la|les|l'|l’|un|une|des|a|an)\s+/i;
    QUERY_NO_INFLECT = /* @__PURE__ */ new Set([
      "the",
      "le",
      "la",
      "les",
      "l",
      "un",
      "une",
      "des",
      "a",
      "an",
      "of",
      "de",
      "du",
      "et",
      "and",
      "no",
      "not",
      "in",
      "en",
      "to",
      "au",
      "aux",
      "dans",
      "sur",
      "for"
    ]);
  }
});

// src/bot/services/jikanClient.ts
var CACHE_TTL_MS;
var init_jikanClient = __esm({
  "src/bot/services/jikanClient.ts"() {
    "use strict";
    CACHE_TTL_MS = 10 * 60 * 1e3;
  }
});

// src/bot/utils/JsonStore.ts
function createJsonStore(name, options = {}) {
  const dir = options.dir || import_path9.default.join(import_os4.default.tmpdir(), "nebula-json-store", name);
  const debounceMs = options.debounceMs ?? 500;
  const ttlMs = options.ttlMs;
  const serialize = options.serialize ?? JSON.stringify;
  const deserialize = options.deserialize ?? JSON.parse;
  const beforeWrite = options.beforeWrite ?? ((v) => v);
  import_fs11.default.mkdirSync(dir, { recursive: true });
  const pendingWrites = /* @__PURE__ */ new Map();
  const memoryCache = /* @__PURE__ */ new Map();
  function filePath(key) {
    const safe = key.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 200);
    return import_path9.default.join(dir, `${safe}.json`);
  }
  function isExpired(entry) {
    return ttlMs !== void 0 && Date.now() > entry.expiresAt;
  }
  function stripMeta(obj) {
    if (!obj || typeof obj !== "object") return obj;
    const { _meta, ...rest } = obj;
    return rest;
  }
  async function readFromDisk(key) {
    const fp = filePath(key);
    try {
      const content = await import_fs11.default.promises.readFile(fp, "utf-8");
      const parsed = deserialize(content);
      if (ttlMs && parsed._meta?.expiresAt && Date.now() > parsed._meta.expiresAt) {
        await import_fs11.default.promises.unlink(fp).catch(() => {
        });
        return null;
      }
      return stripMeta(parsed);
    } catch (e) {
      if (e.code === "ENOENT") return null;
      throw e;
    }
  }
  async function writeToDisk(key, value) {
    const fp = filePath(key);
    const tmp = `${fp}.tmp`;
    const toWrite = beforeWrite(value);
    const data = serialize(ttlMs ? { ...toWrite, _meta: { expiresAt: Date.now() + ttlMs } } : toWrite);
    await import_fs11.default.promises.writeFile(tmp, data, "utf-8");
    await import_fs11.default.promises.rename(tmp, fp);
  }
  return {
    /**
     * Get a value by key. Checks memory cache first, then disk.
     */
    async get(key) {
      const cached2 = memoryCache.get(key);
      if (cached2 && !isExpired(cached2)) return cached2.value;
      const value = await readFromDisk(key);
      if (value !== null) {
        memoryCache.set(key, { value, expiresAt: Date.now() + (ttlMs ?? 864e5) });
      }
      return value;
    },
    /**
     * Set a value. Writes are debounced.
     */
    async set(key, value) {
      memoryCache.set(key, { value, expiresAt: Date.now() + (ttlMs ?? 864e5) });
      const existing = pendingWrites.get(key);
      if (existing) clearTimeout(existing);
      const timeout = setTimeout(async () => {
        pendingWrites.delete(key);
        await writeToDisk(key, value);
      }, debounceMs);
      pendingWrites.set(key, timeout);
    },
    /**
     * Set a value and flush immediately (no debounce).
     */
    async setSync(key, value) {
      memoryCache.set(key, { value, expiresAt: Date.now() + (ttlMs ?? 864e5) });
      const existing = pendingWrites.get(key);
      if (existing) clearTimeout(existing);
      pendingWrites.delete(key);
      await writeToDisk(key, value);
    },
    /**
     * Delete a value from memory and disk.
     */
    async delete(key) {
      memoryCache.delete(key);
      const existing = pendingWrites.get(key);
      if (existing) {
        clearTimeout(existing);
        pendingWrites.delete(key);
      }
      await import_fs11.default.promises.unlink(filePath(key)).catch(() => {
      });
    },
    /**
     * Check if a key exists (memory or disk).
     */
    async has(key) {
      const cached2 = memoryCache.get(key);
      if (cached2 && !isExpired(cached2)) return true;
      try {
        await import_fs11.default.promises.access(filePath(key));
        return true;
      } catch {
        return false;
      }
    },
    /**
     * Get all keys in the store.
     */
    async keys() {
      const files = await import_fs11.default.promises.readdir(dir).catch(() => []);
      return files.filter((f) => f.endsWith(".json")).map((f) => f.slice(0, -5));
    },
    /**
     * Get all entries as key-value pairs.
     * Includes in-memory entries that haven't been flushed to disk yet.
     */
    async entries() {
      const diskKeys = await this.keys();
      const result = [];
      const seen = /* @__PURE__ */ new Set();
      for (const k of diskKeys) {
        const v = await this.get(k);
        if (v !== null) {
          result.push([k, v]);
          seen.add(k);
        }
      }
      for (const [k, cached2] of memoryCache) {
        if (!seen.has(k) && !isExpired(cached2)) {
          result.push([k, cached2.value]);
        }
      }
      return result;
    },
    /**
     * Clear all entries (memory and disk).
     */
    async clear() {
      memoryCache.clear();
      for (const t of pendingWrites.values()) clearTimeout(t);
      pendingWrites.clear();
      await import_fs11.default.promises.rm(dir, { recursive: true, force: true });
      import_fs11.default.mkdirSync(dir, { recursive: true });
    },
    /**
     * Flush all pending debounced writes.
     */
    async flush() {
      const promises = [];
      for (const [key, timeout] of pendingWrites) {
        clearTimeout(timeout);
        const cached2 = memoryCache.get(key);
        if (cached2) {
          promises.push(writeToDisk(key, cached2.value));
        }
      }
      pendingWrites.clear();
      await Promise.all(promises);
    },
    /**
     * Clean up expired entries from disk (call periodically).
     */
    async gc() {
      if (!ttlMs) return 0;
      const files = await import_fs11.default.promises.readdir(dir).catch(() => []);
      let removed = 0;
      for (const f of files) {
        if (!f.endsWith(".json")) continue;
        try {
          const content = await import_fs11.default.promises.readFile(import_path9.default.join(dir, f), "utf-8");
          const parsed = JSON.parse(content);
          if (parsed._meta?.expiresAt && Date.now() > parsed._meta.expiresAt) {
            await import_fs11.default.promises.unlink(import_path9.default.join(dir, f));
            removed++;
          }
        } catch {
        }
      }
      return removed;
    },
    /** Store directory path (for debugging) */
    get dir() {
      return dir;
    }
  };
}
function createMapStore(name, options = {}) {
  const store = createJsonStore(name, options);
  return {
    async get(key) {
      const v = await store.get(key);
      return v ?? void 0;
    },
    async set(key, value) {
      await store.set(key, value);
    },
    async setSync(key, value) {
      await store.setSync(key, value);
    },
    async has(key) {
      return store.has(key);
    },
    async delete(key) {
      const existed = await store.has(key);
      await store.delete(key);
      return existed;
    },
    async keys() {
      return store.keys();
    },
    async values() {
      const entries = await store.entries();
      return entries.map(([, v]) => v);
    },
    async entries() {
      return store.entries();
    },
    async size() {
      return (await store.keys()).length;
    },
    async clear() {
      await store.clear();
    },
    async flush() {
      await store.flush();
    }
  };
}
var import_fs11, import_path9, import_os4;
var init_JsonStore = __esm({
  "src/bot/utils/JsonStore.ts"() {
    "use strict";
    import_fs11 = __toESM(require("fs"), 1);
    import_path9 = __toESM(require("path"), 1);
    import_os4 = __toESM(require("os"), 1);
  }
});

// src/bot/services/streamingZipWriter.ts
function crc32Update(register, data) {
  let c = register;
  for (let i = 0; i < data.length; i++) {
    c = c >>> 8 ^ CRC_TABLE[(c ^ data[i]) & 255];
  }
  return c >>> 0;
}
function dosDateTime(d) {
  let year = d.getFullYear();
  if (year < 1980) year = 1980;
  if (year > 2107) year = 2107;
  const time = d.getHours() << 11 | d.getMinutes() << 5 | Math.floor(d.getSeconds() / 2) & 31;
  const date = year - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate();
  return { time: (time & 65535) >>> 0, date: (date & 65535) >>> 0 };
}
async function writeZipArchiveStream(outputPath, entries, onEntry) {
  if (!entries || entries.length === 0) {
    throw new Error("No entries to archive");
  }
  if (entries.length > 65535) {
    throw new Error(`Too many entries for a classic zip archive (${entries.length})`);
  }
  const writer = import_fs12.default.createWriteStream(outputPath);
  let failed = null;
  let writerError = null;
  writer.on("error", (err) => {
    writerError = err;
    failed = failed ?? err;
    writer.emit("drain");
  });
  const writeChunk = async (chunk) => {
    if (failed) return;
    if (!writer.write(chunk)) {
      await new Promise((resolveDrain) => writer.once("drain", () => resolveDrain()));
      if (writerError) throw writerError;
    }
  };
  const centralRecords = [];
  let offset = 0;
  let totalBytes = 0;
  try {
    for (const entry of entries) {
      if (failed) break;
      const nameBuf = Buffer.from(entry.entryName, "utf-8");
      if (nameBuf.length === 0 || nameBuf.length > 1024) {
        throw new Error(`Invalid zip entry name length: "${entry.entryName}"`);
      }
      let dataStream;
      let size;
      let crc = 4294967295;
      if (entry.data) {
        dataStream = import_stream.Readable.from(entry.data);
        size = entry.data.length;
        crc = crc32Update(crc, entry.data);
      } else if (entry.filePath) {
        const stat = await import_fs12.default.promises.stat(entry.filePath);
        if (!stat.isFile()) {
          throw new Error(`Not a regular file: ${entry.filePath}`);
        }
        size = stat.size;
        const crcHandle = import_fs12.default.promises.open(entry.filePath, "r");
        const crcFd = await crcHandle;
        try {
          const chunk = Buffer.alloc(CHUNK_SIZE);
          let readTotal = 0;
          while (readTotal < size) {
            const { bytesRead } = await crcFd.read(chunk, 0, Math.min(CHUNK_SIZE, size - readTotal), readTotal);
            if (bytesRead <= 0) break;
            crc = crc32Update(crc, chunk.subarray(0, bytesRead));
            readTotal += bytesRead;
          }
        } finally {
          await crcFd.close();
        }
        dataStream = import_fs12.default.createReadStream(entry.filePath, { highWaterMark: CHUNK_SIZE });
      } else {
        throw new Error(`Zip entry "${entry.entryName}" has neither filePath nor data`);
      }
      crc = (crc ^ 4294967295) >>> 0;
      if (size > CLASSIC_ZIP_MAX || offset > CLASSIC_ZIP_MAX) {
        throw new Error(`Archive exceeds the 4 GB classic zip limit (zip64 unsupported): ${entry.entryName}`);
      }
      const { time, date } = dosDateTime(entry.mtime ?? /* @__PURE__ */ new Date());
      const lfh = Buffer.alloc(30);
      lfh.writeUInt32LE(LOCAL_HEADER_SIG, 0);
      lfh.writeUInt16LE(VERSION, 4);
      lfh.writeUInt16LE(UTF8_FLAG, 6);
      lfh.writeUInt16LE(STORE_METHOD, 8);
      lfh.writeUInt16LE(time, 10);
      lfh.writeUInt16LE(date, 12);
      lfh.writeUInt32LE(crc, 14);
      lfh.writeUInt32LE(size, 18);
      lfh.writeUInt32LE(size, 22);
      lfh.writeUInt16LE(nameBuf.length, 26);
      lfh.writeUInt16LE(0, 28);
      await writeChunk(lfh);
      await writeChunk(nameBuf);
      const localOffset = offset;
      offset += 30 + nameBuf.length;
      for await (const chunk of dataStream) {
        const buf = chunk;
        offset += buf.length;
        totalBytes += buf.length;
        await writeChunk(buf);
      }
      centralRecords.push({ nameBuf, crc, size, time, date, offset: localOffset });
      onEntry?.(entry.entryName, size);
    }
    if (!failed) {
      const cdStart = offset;
      for (const rec of centralRecords) {
        const cdh = Buffer.alloc(46);
        cdh.writeUInt32LE(CENTRAL_HEADER_SIG, 0);
        cdh.writeUInt16LE(VERSION_MADE_BY, 4);
        cdh.writeUInt16LE(VERSION, 6);
        cdh.writeUInt16LE(UTF8_FLAG, 8);
        cdh.writeUInt16LE(STORE_METHOD, 10);
        cdh.writeUInt16LE(rec.time, 12);
        cdh.writeUInt16LE(rec.date, 14);
        cdh.writeUInt32LE(rec.crc, 16);
        cdh.writeUInt32LE(rec.size, 20);
        cdh.writeUInt32LE(rec.size, 24);
        cdh.writeUInt16LE(rec.nameBuf.length, 28);
        cdh.writeUInt16LE(0, 30);
        cdh.writeUInt16LE(0, 32);
        cdh.writeUInt16LE(0, 34);
        cdh.writeUInt16LE(0, 36);
        cdh.writeUInt32LE(EXTERNAL_ATTRS, 38);
        cdh.writeUInt32LE(rec.offset, 42);
        await writeChunk(cdh);
        await writeChunk(rec.nameBuf);
        offset += 46 + rec.nameBuf.length;
      }
      const cdSize = offset - cdStart;
      if (cdStart > CLASSIC_ZIP_MAX || cdSize > CLASSIC_ZIP_MAX) {
        throw new Error("Central directory exceeds the 4 GB classic zip limit");
      }
      const eocd = Buffer.alloc(22);
      eocd.writeUInt32LE(EOCD_SIG, 0);
      eocd.writeUInt16LE(0, 4);
      eocd.writeUInt16LE(0, 6);
      eocd.writeUInt16LE(centralRecords.length, 8);
      eocd.writeUInt16LE(centralRecords.length, 10);
      eocd.writeUInt32LE(cdSize, 12);
      eocd.writeUInt32LE(cdStart, 16);
      eocd.writeUInt16LE(0, 20);
      await writeChunk(eocd);
    }
    await new Promise((resolveClose, rejectClose) => {
      writer.end((err) => {
        if (err) rejectClose(err);
        else resolveClose();
      });
    });
    return { entryCount: centralRecords.length, totalBytes };
  } catch (err) {
    failed = err;
    try {
      writer.destroy();
    } catch {
    }
    try {
      if (import_fs12.default.existsSync(outputPath)) import_fs12.default.unlinkSync(outputPath);
    } catch {
    }
    throw err;
  }
}
var import_fs12, import_stream, CRC_TABLE, LOCAL_HEADER_SIG, CENTRAL_HEADER_SIG, EOCD_SIG, UTF8_FLAG, STORE_METHOD, VERSION, VERSION_MADE_BY, EXTERNAL_ATTRS, CHUNK_SIZE, CLASSIC_ZIP_MAX;
var init_streamingZipWriter = __esm({
  "src/bot/services/streamingZipWriter.ts"() {
    "use strict";
    import_fs12 = __toESM(require("fs"), 1);
    import_stream = require("stream");
    CRC_TABLE = (() => {
      const table = new Uint32Array(256);
      for (let n = 0; n < 256; n++) {
        let c = n;
        for (let k = 0; k < 8; k++) {
          c = c & 1 ? 3988292384 ^ c >>> 1 : c >>> 1;
        }
        table[n] = c >>> 0;
      }
      return table;
    })();
    LOCAL_HEADER_SIG = 67324752;
    CENTRAL_HEADER_SIG = 33639248;
    EOCD_SIG = 101010256;
    UTF8_FLAG = 2048;
    STORE_METHOD = 0;
    VERSION = 20;
    VERSION_MADE_BY = 3 << 8 | 20;
    EXTERNAL_ATTRS = 33188 << 16 >>> 0;
    CHUNK_SIZE = 1024 * 1024;
    CLASSIC_ZIP_MAX = 4294967295;
  }
});

// src/bot/services/batchZipManager.ts
var batchZipManager_exports = {};
__export(batchZipManager_exports, {
  BatchZipManager: () => BatchZipManager,
  calculatePaddingDigits: () => calculatePaddingDigits,
  default: () => batchZipManager_default,
  formatBatchEpisodeFilename: () => formatBatchEpisodeFilename,
  padEpisodeNumber: () => padEpisodeNumber,
  sanitizeAndFormatEpisodeFilename: () => sanitizeAndFormatEpisodeFilename,
  sanitizeFilename: () => sanitizeFilename
});
function sanitizeFilename(name) {
  if (!name) return "unnamed_file";
  return name.replace(/[<>:"/\\|?*\x00-\x1F]/g, "_").replace(/\.\.+/g, ".").replace(/__+/g, "_").replace(/^[\s._-]+|[\s._-]+$/g, "") || "file";
}
function padEpisodeNumber(epNum, minDigits = 2) {
  const safeNum = Math.max(0, Math.floor(epNum || 0));
  return String(safeNum).padStart(minDigits, "0");
}
function calculatePaddingDigits(totalEpisodes, minDigits = 2) {
  if (!totalEpisodes || totalEpisodes < 100) {
    return Math.max(2, minDigits);
  }
  return Math.max(String(totalEpisodes).length, minDigits);
}
function formatBatchEpisodeFilename(options) {
  const {
    title,
    season,
    episodeNumber,
    totalEpisodes,
    minPaddingDigits = 2,
    style = "simple",
    extension = "mp4",
    resolution,
    language
  } = options;
  const ext = (extension || "mp4").replace(/^\./, "");
  const paddingWidth = calculatePaddingDigits(totalEpisodes, minPaddingDigits);
  const paddedEp = padEpisodeNumber(episodeNumber, paddingWidth);
  if (style === "short") {
    return `Ep${paddedEp}.${ext}`;
  }
  if (style === "simple") {
    return `Episode ${paddedEp}.${ext}`;
  }
  const parts = [];
  if (title) {
    parts.push(sanitizeFilename(title).replace(/\s+/g, "_"));
  }
  if (season !== void 0 && season !== null) {
    const rawSeason = String(season);
    const seasonNumMatch = rawSeason.match(/\d+/);
    const seasonDigits = seasonNumMatch ? padEpisodeNumber(parseInt(seasonNumMatch[0], 10), 2) : "01";
    parts.push(`S${seasonDigits}`);
  }
  parts.push(`Ep${paddedEp}`);
  if (resolution) {
    parts.push(sanitizeFilename(resolution).replace(/\s+/g, ""));
  }
  if (language) {
    parts.push(sanitizeFilename(language).replace(/\s+/g, ""));
  }
  const baseName = parts.length > 0 ? parts.join("_") : `Episode_${paddedEp}`;
  return `${sanitizeFilename(baseName)}.${ext}`;
}
function sanitizeAndFormatEpisodeFilename(episodeNumber, options) {
  return formatBatchEpisodeFilename({
    episodeNumber,
    ...options
  });
}
var import_fs13, import_path10, import_os5, import_crypto3, BatchZipManager, batchZipManager_default;
var init_batchZipManager = __esm({
  "src/bot/services/batchZipManager.ts"() {
    "use strict";
    import_fs13 = __toESM(require("fs"), 1);
    import_path10 = __toESM(require("path"), 1);
    import_os5 = __toESM(require("os"), 1);
    import_crypto3 = __toESM(require("crypto"), 1);
    init_streamingZipWriter();
    init_tempDownloadManager();
    init_batchDownloadManager();
    BatchZipManager = class {
      /**
       * Packages downloaded episode files into a single ZIP archive, ensuring properly padded
       * episode numbering in entry filenames, registering the output in the temp download manager,
       * and returning the temporary download link details.
       */
      static async packageEpisodes(options) {
        const {
          episodes,
          animeTitle = "Batch_Download",
          season = "S01",
          resolution = "720p",
          language = "VF",
          // 8.83 : plus de défaut codé dur — undefined laisse le TTL glissant
          // de tempDownloadManager s'appliquer (NEBULA_LINK_TTL_MIN, 30 min).
          ttlMinutes = void 0,
          cleanupSourceFiles = false,
          includeManifest = true,
          namingStyle = "simple",
          batchJobId,
          meta = {}
        } = options;
        if (!episodes || episodes.length === 0) {
          if (batchJobId) {
            updateJobStatus(batchJobId, "failed", "Cannot create ZIP archive: No episodes provided");
          }
          return {
            success: false,
            zipFilename: "",
            zipFilePath: "",
            token: "",
            downloadUrl: "",
            sizeMB: 0,
            sizeBytes: 0,
            expiresAt: 0,
            episodesCount: 0,
            archivedFiles: [],
            error: "No episodes provided for packaging"
          };
        }
        if (batchJobId) {
          updateJobStatus(batchJobId, "packaging", `\u{1F4E6} Compressing ${episodes.length} episodes into ZIP archive...`);
        }
        const sortedEpisodes = [...episodes].sort((a, b) => a.episodeNumber - b.episodeNumber);
        const totalEpisodes = sortedEpisodes.length;
        const paddingWidth = calculatePaddingDigits(
          Math.max(totalEpisodes, sortedEpisodes[sortedEpisodes.length - 1]?.episodeNumber || 1)
        );
        const safeTitle = sanitizeFilename(animeTitle).replace(/\s+/g, "_");
        const rawSeasonStr = String(season);
        const seasonMatch = rawSeasonStr.match(/\d+/);
        const seasonFormatted = seasonMatch ? `S${padEpisodeNumber(parseInt(seasonMatch[0], 10), 2)}` : "S01";
        const safeResolution = sanitizeFilename(resolution).replace(/\s+/g, "");
        const finalZipFilename = options.zipFilename ? sanitizeFilename(options.zipFilename.replace(/\.zip$/i, "")) + ".zip" : `${safeTitle}_${seasonFormatted}_Complete_${safeResolution}.zip`;
        const zipTempDir = import_path10.default.join(import_os5.default.tmpdir(), `batch_zip_${Date.now()}_${import_crypto3.default.randomBytes(4).toString("hex")}`);
        const zipLocalPath = import_path10.default.join(import_os5.default.tmpdir(), `${Date.now()}_${finalZipFilename}`);
        const archivedFiles = [];
        try {
          import_fs13.default.mkdirSync(zipTempDir, { recursive: true });
          const entries = [];
          if (includeManifest) {
            const manifestText = `# ${animeTitle} - ${seasonFormatted} (${language})
==================================================
Quality / Resolution : ${resolution}
Total Episodes       : ${totalEpisodes}
Archive Created      : ${(/* @__PURE__ */ new Date()).toISOString()}
Package Name         : ${finalZipFilename}

Contents:
` + sortedEpisodes.map((ep) => {
              const ext = ep.filePath ? import_path10.default.extname(ep.filePath).replace(/^\./, "") || "mp4" : "mp4";
              const entry = ep.entryName || formatBatchEpisodeFilename({
                title: animeTitle,
                season,
                episodeNumber: ep.episodeNumber,
                totalEpisodes,
                minPaddingDigits: paddingWidth,
                style: namingStyle,
                extension: ext,
                resolution
              });
              return `  \u2022 ${entry}`;
            }).join("\n") + `

Downloaded via Nebula WhatsApp Bot Media Center.`;
            entries.push({ entryName: "README.txt", data: Buffer.from(manifestText, "utf-8") });
            archivedFiles.push("README.txt");
          }
          for (const ep of sortedEpisodes) {
            if (!import_fs13.default.existsSync(ep.filePath)) {
              console.warn(`[BatchZipManager] Episode file not found on disk: ${ep.filePath}`);
              continue;
            }
            const ext = import_path10.default.extname(ep.filePath).replace(/^\./, "") || "mp4";
            const entryName = ep.entryName || formatBatchEpisodeFilename({
              title: animeTitle,
              season,
              episodeNumber: ep.episodeNumber,
              totalEpisodes,
              minPaddingDigits: paddingWidth,
              style: namingStyle,
              extension: ext,
              resolution
            });
            entries.push({ entryName, filePath: ep.filePath });
            archivedFiles.push(entryName);
          }
          const startedAt = Date.now();
          const writeResult = await writeZipArchiveStream(zipLocalPath, entries, (entryName, bytes) => {
            console.log(`[BatchZipManager] Archived ${entryName} (${(bytes / 1048576).toFixed(2)} MB)`);
          });
          console.log(
            `[BatchZipManager] Streaming zip complete: ${writeResult.entryCount} entries, ${(writeResult.totalBytes / 1048576).toFixed(2)} MB in ${((Date.now() - startedAt) / 1e3).toFixed(1)}s.`
          );
          try {
            import_fs13.default.rmSync(zipTempDir, { recursive: true, force: true });
          } catch {
          }
          if (cleanupSourceFiles) {
            for (const ep of sortedEpisodes) {
              try {
                if (import_fs13.default.existsSync(ep.filePath)) {
                  import_fs13.default.unlinkSync(ep.filePath);
                }
              } catch {
              }
            }
          }
          const tempRecord = registerTempDownload(
            zipLocalPath,
            finalZipFilename,
            {
              ttlMinutes,
              moveFile: true,
              mimeType: "application/zip",
              meta: {
                batchId: batchJobId,
                animeTitle,
                season: seasonFormatted,
                totalEpisodes: archivedFiles.length - (includeManifest ? 1 : 0),
                archivedFiles,
                ...meta
              }
            }
          );
          if (batchJobId) {
            completeBatchJob(batchJobId, {
              zipDownloadUrl: tempRecord.downloadUrl,
              zipFilename: tempRecord.filename,
              zipSizeMB: tempRecord.sizeMB,
              zipToken: tempRecord.token,
              expiresAt: tempRecord.expiresAt
            });
          }
          console.log(
            `[BatchZipManager] Successfully packaged ${archivedFiles.length} files into ${tempRecord.filename} (${tempRecord.sizeMB} MB). Expiry: ${new Date(tempRecord.expiresAt).toLocaleTimeString()}`
          );
          return {
            success: true,
            zipFilename: tempRecord.filename,
            zipFilePath: tempRecord.filePath,
            token: tempRecord.token,
            downloadUrl: tempRecord.downloadUrl,
            sizeMB: tempRecord.sizeMB,
            sizeBytes: tempRecord.sizeBytes,
            expiresAt: tempRecord.expiresAt,
            episodesCount: archivedFiles.length - (includeManifest ? 1 : 0),
            archivedFiles
          };
        } catch (err) {
          console.error("[BatchZipManager] Error packaging batch ZIP archive:", err);
          try {
            if (import_fs13.default.existsSync(zipTempDir)) import_fs13.default.rmSync(zipTempDir, { recursive: true, force: true });
            if (import_fs13.default.existsSync(zipLocalPath)) import_fs13.default.unlinkSync(zipLocalPath);
          } catch {
          }
          if (batchJobId) {
            updateJobStatus(batchJobId, "failed", "ZIP packaging failed", err.message);
          }
          return {
            success: false,
            zipFilename: finalZipFilename,
            zipFilePath: "",
            token: "",
            downloadUrl: "",
            sizeMB: 0,
            sizeBytes: 0,
            expiresAt: 0,
            episodesCount: 0,
            archivedFiles: [],
            error: err.message || "Failed to package ZIP archive"
          };
        }
      }
      /**
       * Helper method to generate a list of properly padded episode filenames for a range of episodes.
       */
      static generateFilenameList(totalEpisodes, options) {
        const list = [];
        for (let i = 1; i <= totalEpisodes; i++) {
          list.push(
            formatBatchEpisodeFilename({
              episodeNumber: i,
              totalEpisodes,
              ...options
            })
          );
        }
        return list;
      }
    };
    batchZipManager_default = BatchZipManager;
  }
});

// src/bot/batchJobStore.ts
async function createBatchJob(params) {
  const id = "batch_" + import_crypto4.default.randomBytes(8).toString("hex");
  const now = Date.now();
  const epNumbers = params.episodeNumbers || Array.from({ length: params.totalEpisodes }, (_, i) => i + 1);
  const { formatBatchEpisodeFilename: formatBatchEpisodeFilename3 } = await Promise.resolve().then(() => (init_batchZipManager(), batchZipManager_exports));
  const episodes = epNumbers.map((epNum) => ({
    epNum,
    filename: formatBatchEpisodeFilename3({
      title: params.animeTitle,
      season: params.season,
      episodeNumber: epNum,
      totalEpisodes: epNumbers.length,
      resolution: params.resolution || "720p",
      style: "full"
    }),
    status: "pending",
    progressPercent: 0,
    sizeMB: 0
  }));
  const job = {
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
    updatedAt: now
  };
  await jobStore.set(id, job);
  await pruneOldJobs();
  return job;
}
async function updateEpisodeProgress(jobId, epNum, updates) {
  const job = await jobStore.get(jobId);
  if (!job) return;
  const ep = job.episodes.find((e) => e.epNum === epNum);
  if (ep) {
    Object.assign(ep, updates);
  }
  const completed = job.episodes.filter((e) => e.status === "completed").length;
  const totalEpProgress = job.episodes.reduce((sum, e) => sum + (e.progressPercent || 0), 0);
  job.completedEpisodes = completed;
  const dlProgress = Math.round(totalEpProgress / (job.totalEpisodes * 100) * 90);
  if (job.status === "downloading" || job.status === "queued") {
    job.progressPercent = Math.min(90, dlProgress);
    job.currentEpisode = epNum;
  }
  job.updatedAt = Date.now();
  await jobStore.set(jobId, job);
}
async function updateJobStatus(jobId, status, statusText, error) {
  const job = await jobStore.get(jobId);
  if (!job) return;
  job.status = status;
  if (statusText) job.currentStatusText = statusText;
  if (error) job.error = error;
  if (status === "packaging") {
    job.progressPercent = 92;
  }
  job.updatedAt = Date.now();
  if (status === "completed" || status === "failed" || status === "cancelled") {
    const { releaseDiskClaim: releaseDiskClaim2 } = await Promise.resolve().then(() => (init_diskClaims(), diskClaims_exports));
    releaseDiskClaim2(jobId);
  }
  await jobStore.set(jobId, job);
}
async function completeBatchJob(jobId, zipInfo) {
  const job = await jobStore.get(jobId);
  if (!job) return;
  const { releaseDiskClaim: releaseDiskClaim2 } = await Promise.resolve().then(() => (init_diskClaims(), diskClaims_exports));
  releaseDiskClaim2(jobId);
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
  await jobStore.setSync(jobId, job);
}
async function getAllBatchJobs() {
  const entries = await jobStore.entries();
  return entries.map(([, job]) => job).sort((a, b) => b.createdAt - a.createdAt);
}
async function getBatchJob(id) {
  const job = await jobStore.get(id);
  return job ?? null;
}
async function pruneOldJobs() {
  const entries = await jobStore.entries();
  if (entries.length > MAX_JOBS) {
    const sorted = entries.sort((a, b) => a[1].createdAt - b[1].createdAt);
    const toDelete = sorted.slice(0, entries.length - MAX_JOBS);
    for (const [k] of toDelete) {
      await jobStore.delete(k);
      const { releaseDiskClaim: releaseDiskClaim2 } = await Promise.resolve().then(() => (init_diskClaims(), diskClaims_exports));
      releaseDiskClaim2(k);
    }
  }
}
var import_crypto4, STORE_NAME, MAX_JOBS, JOB_TTL_MS, jobStore;
var init_batchJobStore = __esm({
  "src/bot/batchJobStore.ts"() {
    "use strict";
    init_JsonStore();
    import_crypto4 = __toESM(require("crypto"), 1);
    STORE_NAME = "batch-jobs";
    MAX_JOBS = 50;
    JOB_TTL_MS = 7 * 24 * 60 * 60 * 1e3;
    jobStore = createMapStore(STORE_NAME, {
      ttlMs: JOB_TTL_MS,
      debounceMs: 300
      // Faster persistence for active jobs
    });
  }
});

// src/bot/batchDownloadManager.ts
var init_batchDownloadManager = __esm({
  "src/bot/batchDownloadManager.ts"() {
    "use strict";
    init_batchJobStore();
    init_batchZipManager();
    init_batchZipManager();
    init_batchJobStore();
  }
});

// src/bot/services/spawnRegistry.ts
function trackSpawn(child) {
  try {
    tracked.add(child);
    child.once("exit", () => tracked.delete(child));
    child.once("error", () => tracked.delete(child));
  } catch {
    try {
      tracked.delete(child);
    } catch {
    }
  }
  return child;
}
var tracked;
var init_spawnRegistry = __esm({
  "src/bot/services/spawnRegistry.ts"() {
    "use strict";
    tracked = /* @__PURE__ */ new Set();
  }
});

// src/bot/ffmpeg.ts
function resolveFfmpegPath() {
  const override = process.env.FFMPEG_BIN;
  if (override && override.trim()) return override.trim();
  try {
    (0, import_child_process.execSync)("ffmpeg -version", { stdio: "ignore" });
    return "ffmpeg";
  } catch {
    try {
      const p = require2("ffmpeg-static");
      if (p) return p;
    } catch {
    }
  }
  return "ffmpeg";
}
var import_child_process, import_module, import_meta2, require2, resolvedFfmpegPath;
var init_ffmpeg = __esm({
  "src/bot/ffmpeg.ts"() {
    "use strict";
    import_child_process = require("child_process");
    import_module = require("module");
    import_meta2 = {};
    require2 = (0, import_module.createRequire)(
      typeof __filename !== "undefined" ? __filename : import_meta2.url
    );
    resolvedFfmpegPath = resolveFfmpegPath();
  }
});

// src/bot/services/hlsDownloader.ts
function hlsSegmentConcurrency() {
  const parsed = Number(process.env.NEBULA_HLS_CONCURRENCY);
  if (Number.isFinite(parsed) && parsed >= 1) return Math.min(32, Math.floor(parsed));
  return 16;
}
function buildConcatDemuxerList(segmentFilenames) {
  return segmentFilenames.map((name) => `file '${String(name).replace(/'/g, "'\\''")}'`).join("\n") + "\n";
}
function resolveAbsoluteUrl(parentUrl, relativePath) {
  try {
    const parentObj = new URL(parentUrl);
    const resolvedUrlObj = new URL(relativePath, parentUrl);
    parentObj.searchParams.forEach((val, key) => {
      if (!resolvedUrlObj.searchParams.has(key)) {
        resolvedUrlObj.searchParams.set(key, val);
      }
    });
    return resolvedUrlObj.toString();
  } catch {
    return relativePath;
  }
}
function isVidmolyCdnUrl(url) {
  const l = url.toLowerCase();
  return l.includes("/hls2/") || l.includes("vmpx.") || l.includes("vidmoly.") || l.includes("ansembed.") || l.includes("topembed.") || l.includes("vmeas.") || l.includes("vmget.") || l.includes("vmnow.") || l.includes("vmbox.") || l.includes("vmcld.");
}
function getHeaderCandidates(url, baseHeaders) {
  const userAgent = baseHeaders["User-Agent"] || baseHeaders["user-agent"] || "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";
  const standardBrowser = {
    "User-Agent": userAgent,
    "Accept": "*/*",
    "Accept-Language": "en-US,en;q=0.9,fr;q=0.8",
    "Sec-Fetch-Dest": "empty",
    "Sec-Fetch-Mode": "cors",
    "Sec-Fetch-Site": "cross-site"
  };
  const candidates = [];
  candidates.push({ ...standardBrowser, ...baseHeaders });
  if (isVidmolyCdnUrl(url)) {
    candidates.push({
      ...standardBrowser,
      "Referer": "https://vidmoly.biz/",
      "Origin": "https://vidmoly.biz"
    });
    candidates.push({
      ...standardBrowser,
      "Referer": "https://vidmoly.to/",
      "Origin": "https://vidmoly.to"
    });
    candidates.push({
      ...standardBrowser,
      "Referer": "https://vidmoly.net/",
      "Origin": "https://vidmoly.net"
    });
    candidates.push({
      ...standardBrowser,
      "Referer": "https://vmpx.online/",
      "Origin": "https://vmpx.online"
    });
    candidates.push({
      ...standardBrowser,
      "Referer": "https://ansembed.net/",
      "Origin": "https://ansembed.net"
    });
    candidates.push({
      ...standardBrowser,
      "Referer": `${samaOrigin()}/`,
      "Origin": samaOrigin()
    });
  } else {
    try {
      const parsed = new URL(url);
      candidates.push({
        ...standardBrowser,
        "Referer": `${parsed.protocol}//${parsed.host}/`,
        "Origin": `${parsed.protocol}//${parsed.host}`
      });
      candidates.push({
        ...standardBrowser,
        "Referer": `${samaOrigin()}/`
      });
    } catch {
    }
  }
  candidates.push({ "User-Agent": userAgent, "Accept": "*/*" });
  return candidates;
}
function deriveSubVariantUrls(masterUrl) {
  const variants = [];
  try {
    if (masterUrl.includes(".urlset/")) {
      const match = masterUrl.match(/([^/]+)_,([a-zA-Z0-9,]+),\.urlset\/master\.(m3u8|txt)(\?.*)?$/);
      if (match) {
        const prefix = match[1];
        const qualities = match[2].split(",");
        const ext = match[3];
        const query = match[4] || "";
        const base = masterUrl.substring(0, masterUrl.indexOf(`${prefix}_,`));
        for (const q of [...qualities].reverse()) {
          if (!q) continue;
          variants.push(`${base}${prefix}_${q}/index-v1-a1.${ext}${query}`);
          variants.push(`${base}${prefix}_${q}/index-f1-v1-a1.${ext}${query}`);
          variants.push(`${base}${prefix}_${q}/index.${ext}${query}`);
          variants.push(`${base}${prefix}_${q}.${ext}${query}`);
        }
        variants.push(`${base}${prefix}/index-v1-a1.${ext}${query}`);
        variants.push(`${base}${prefix}/index.${ext}${query}`);
      }
    }
    if (masterUrl.includes("master.txt")) {
      const baseUrl = masterUrl.substring(0, masterUrl.lastIndexOf("/") + 1);
      const query = masterUrl.includes("?") ? masterUrl.substring(masterUrl.indexOf("?")) : "";
      variants.push(`${baseUrl}index-f1-v1-a1.txt${query}`);
      variants.push(`${baseUrl}index-f2-v1-a1.txt${query}`);
      variants.push(`${baseUrl}index-f3-v1-a1.txt${query}`);
    }
  } catch {
  }
  return variants;
}
async function robustFetchText(url, headers) {
  if (!url || !await isSafeDownloadUrl(url).catch(() => false)) {
    console.warn(`[ROBUST_FETCH] Blocked non-public destination: ${url}`);
    return null;
  }
  const isValid = (body) => typeof body === "string" && body.trim().length > 0;
  const headerCandidates = getHeaderCandidates(url, headers);
  for (let i = 0; i < headerCandidates.length; i++) {
    const candidateHeaders = headerCandidates[i];
    try {
      const resp = await safeAxiosGet(url, { headers: candidateHeaders, timeout: 1e4, validateStatus: (status) => status === 200, ...animeProxyOptions() });
      if (isValid(resp.data)) return resp.data;
    } catch (err) {
      if (process.env.DEBUG_MEDIA === "true") {
        console.warn(`[ROBUST_FETCH] Candidate ${i + 1} (Axios) failed for ${url}: ${err.message}`);
      }
    }
    try {
      const resp = await fetch(url, { headers: candidateHeaders, signal: AbortSignal.timeout(1e4) });
      if (resp.ok) {
        const text = await resp.text();
        if (isValid(text)) return text;
      }
    } catch (err) {
      if (process.env.DEBUG_MEDIA === "true") {
        console.warn(`[ROBUST_FETCH] Candidate ${i + 1} (Native) failed for ${url}: ${err.message}`);
      }
    }
  }
  const subVariants = deriveSubVariantUrls(url);
  for (const subUrl of subVariants) {
    for (const h of headerCandidates.slice(0, 5)) {
      try {
        const resp = await safeAxiosGet(subUrl, { headers: h, timeout: 8e3, validateStatus: (s) => s === 200, ...animeProxyOptions() });
        if (isValid(resp.data) && resp.data.includes("#EXT")) {
          console.log(`[ROBUST_FETCH] Sub-variant fallback succeeded for: ${subUrl}`);
          return resp.data;
        }
      } catch {
      }
    }
  }
  return null;
}
async function fetchTextOnce(url, headers, timeoutMs = 6e3) {
  if (!await isSafeDownloadUrl(url).catch(() => false)) return null;
  try {
    const resp = await import_axios8.default.get(url, {
      headers,
      timeout: timeoutMs,
      validateStatus: (status) => status === 200,
      ...animeProxyOptions()
    });
    if (typeof resp.data === "string" && resp.data.trim().length > 0) return resp.data;
  } catch {
  }
  try {
    const resp = await fetch(url, { headers, signal: AbortSignal.timeout(timeoutMs) });
    if (resp.ok) {
      const text = await resp.text();
      if (text.trim().length > 0) return text;
    }
  } catch {
  }
  return null;
}
function extractVidmolyFileSlug(url) {
  try {
    const embed = url.match(/embed-([a-z0-9]{8,15})\.html/i);
    if (embed) return embed[1].toLowerCase();
    const cdn = url.match(/\/([a-z0-9]{10,12})(?=[_,.])/i);
    if (cdn) return cdn[1].toLowerCase();
  } catch {
  }
  return null;
}
function markDeadFileSlug(url) {
  const slug = extractVidmolyFileSlug(url);
  if (!slug) return;
  if (deadFileSlugs.size >= DEAD_SLUG_MAX) {
    const oldest = [...deadFileSlugs.entries()].sort((a, b) => a[1] - b[1])[0];
    if (oldest) deadFileSlugs.delete(oldest[0]);
  }
  deadFileSlugs.set(slug, Date.now());
}
function isDeadFileSlug(url) {
  const slug = extractVidmolyFileSlug(url);
  if (!slug) return false;
  const at = deadFileSlugs.get(slug);
  if (!at) return false;
  if (Date.now() - at > DEAD_SLUG_TTL_MS) {
    deadFileSlugs.delete(slug);
    return false;
  }
  return true;
}
async function resolveVidmolyUrlset(masterUrl, baseHeaders) {
  if (!masterUrl.includes(".urlset/")) return null;
  if (isDeadFileSlug(masterUrl)) {
    console.warn(`[VIDMOLY_URLSET] Skipping known-dead file (recent full failure): ${masterUrl.split("?")[0]}`);
    return null;
  }
  const referers = getHeaderCandidates(masterUrl, baseHeaders);
  let attempts = 0;
  for (const h of referers) {
    if (attempts >= VIDMOLY_URLSET_ATTEMPT_BUDGET) break;
    attempts++;
    const content = await fetchTextOnce(masterUrl, h, 6e3);
    if (content && content.includes("#EXT")) {
      console.log(`[VIDMOLY_URLSET] Master unblocked with referer ${h.Referer || "(base)"}.`);
      return { mediaPlaylistUrl: masterUrl, headers: h };
    }
  }
  const variants = deriveSubVariantUrls(masterUrl).slice(0, 6);
  for (const v of variants) {
    for (const h of referers) {
      if (attempts >= VIDMOLY_URLSET_ATTEMPT_BUDGET) break;
      attempts++;
      const content = await fetchTextOnce(v, h, 6e3);
      if (content && content.includes("#EXT")) {
        console.log(
          `[VIDMOLY_URLSET] Master 403 bypassed: variant ${v.split("?")[0].split("/").pop()} answers with referer ${h.Referer || "(base)"}.`
        );
        return { mediaPlaylistUrl: v, headers: h };
      }
    }
    if (attempts >= VIDMOLY_URLSET_ATTEMPT_BUDGET) break;
  }
  console.warn(
    `[VIDMOLY_URLSET] Unresolved after ${attempts} attempt(s) (${variants.length} variant shape(s) \xD7 ${referers.length} referer(s)): ${masterUrl.split("?")[0]}`
  );
  return null;
}
function hostnameOf(url) {
  try {
    return new URL(url).hostname.toLowerCase();
  } catch {
    return "";
  }
}
async function robustFetchBuffer(url, headers, keepAlive) {
  if (!url || !await isSafeDownloadUrl(url).catch(() => false)) {
    console.warn(`[ROBUST_BUFFER] Blocked non-public destination: ${url}`);
    return null;
  }
  const isValid = (buf) => buf && Buffer.isBuffer(buf) && buf.length > 0;
  const headerCandidates = getHeaderCandidates(url, headers);
  let keepAliveConfig = {};
  if (keepAlive && keepAlive.hostname === hostnameOf(url)) {
    keepAliveConfig = url.toLowerCase().startsWith("https:") ? { httpsAgent: keepAlive.agent } : { httpAgent: keepAlive.agent };
  }
  for (let i = 0; i < headerCandidates.length; i++) {
    const candidateHeaders = headerCandidates[i];
    try {
      const resp = await safeAxiosGet(url, { headers: candidateHeaders, timeout: 15e3, responseType: "arraybuffer", validateStatus: (status) => status >= 200 && status < 300, ...keepAliveConfig, ...animeProxyOptions() });
      const buf = Buffer.from(resp.data);
      if (isValid(buf)) return buf;
    } catch (err) {
      if (process.env.DEBUG_MEDIA === "true") {
        console.warn(`[ROBUST_BUFFER] Candidate ${i + 1} (Axios) failed for ${url}: ${err.message}`);
      }
    }
    try {
      const resp = await fetch(url, { headers: candidateHeaders, signal: AbortSignal.timeout(15e3) });
      if (resp.ok) {
        const arrayBuffer = await resp.arrayBuffer();
        const buf = Buffer.from(arrayBuffer);
        if (isValid(buf)) return buf;
      }
    } catch (err) {
      if (process.env.DEBUG_MEDIA === "true") {
        console.warn(`[ROBUST_BUFFER] Candidate ${i + 1} (Native) failed for ${url}: ${err.message}`);
      }
    }
  }
  return null;
}
async function resolveMediaPlaylistUrl(inputUrl, headers, preferredRes) {
  let currentUrl = inputUrl;
  let attempts = 0;
  while (attempts < 4) {
    attempts++;
    let content = await robustFetchText(currentUrl, headers);
    if (!content) {
      const subVariants = deriveSubVariantUrls(currentUrl);
      for (const sub of subVariants) {
        const subContent = await robustFetchText(sub, headers);
        if (subContent && (subContent.includes("#EXT") || subContent.includes("#EXTM3U") || subContent.includes("#EXTINF"))) {
          currentUrl = sub;
          content = subContent;
          break;
        }
      }
    }
    if (!content || !content.includes("#EXT") && !content.includes("#EXTM3U") && !content.includes("#EXTINF")) {
      console.warn(`[RESOLVE_HLS] Could not fetch valid HLS content for: ${currentUrl}`);
      return null;
    }
    if (content.includes("#EXT-X-STREAM-INF")) {
      console.log(`[RESOLVE_HLS] Detected Master Playlist at: ${currentUrl}. Extracting media stream variants...`);
      const lines = content.split(/\r?\n/);
      const variants = [];
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (line.startsWith("#EXT-X-STREAM-INF")) {
          const bwMatch = line.match(/BANDWIDTH=(\d+)/i);
          const resMatch = line.match(/RESOLUTION=(\d+x\d+)/i);
          const bw = bwMatch ? parseInt(bwMatch[1], 10) : 1e6;
          const res = resMatch ? resMatch[1] : "";
          let nextIdx = i + 1;
          while (nextIdx < lines.length && (!lines[nextIdx].trim() || lines[nextIdx].trim().startsWith("#"))) {
            nextIdx++;
          }
          if (nextIdx < lines.length) {
            const rawVariantUrl = lines[nextIdx].trim();
            const absoluteVariantUrl = resolveAbsoluteUrl(currentUrl, rawVariantUrl);
            variants.push({ url: absoluteVariantUrl, bandwidth: bw, resolution: res });
          }
        }
      }
      if (variants.length > 0) {
        let chosen = variants[0];
        if (preferredRes) {
          const target = preferredRes.toUpperCase().replace("P", "");
          const match = variants.find((v) => v.resolution.includes(target) || target === "480" && v.bandwidth <= 9e5);
          if (match) chosen = match;
        } else {
          const p720 = variants.find((v) => v.resolution.includes("720") || v.bandwidth >= 1e6 && v.bandwidth <= 22e5);
          const p480 = variants.find((v) => v.resolution.includes("480") || v.bandwidth >= 5e5 && v.bandwidth < 1e6);
          chosen = p720 || p480 || variants[0];
        }
        console.log(`[RESOLVE_HLS] Selected variant stream (${chosen.resolution || chosen.bandwidth + "bps"}): ${chosen.url}`);
        currentUrl = chosen.url;
        continue;
      }
    }
    return { mediaPlaylistUrl: currentUrl, content };
  }
  return null;
}
async function downloadHlsAppLevel(playlistUrl, outputPath, headers, timeoutMs = 24e4, progressCallback, maxTotalBytes) {
  const tempDir = import_path11.default.join(import_os6.default.tmpdir(), `cat_catch_${import_crypto5.default.randomBytes(8).toString("hex")}`);
  try {
    await import_promises2.default.mkdir(tempDir, { recursive: true });
    const startedAtMs = Date.now();
    const resolved = await resolveMediaPlaylistUrl(playlistUrl, headers);
    if (!resolved || !resolved.content) {
      console.warn(`[CAT_CATCH_DOWNLOAD] Failed to fetch or parse HLS playlist.`);
      return false;
    }
    const playlistMs = Date.now() - startedAtMs;
    const dlT0 = Date.now();
    const { mediaPlaylistUrl, content: playlistContent } = resolved;
    const lines = playlistContent.split(/\r?\n/);
    const segments = [];
    let mediaSequence = 0;
    let initSegmentUrl = null;
    for (const line of lines) {
      if (line.startsWith("#EXT-X-MEDIA-SEQUENCE:")) {
        const match = line.match(/#EXT-X-MEDIA-SEQUENCE:(\d+)/);
        if (match) mediaSequence = parseInt(match[1], 10);
      }
      if (line.startsWith("#EXT-X-MAP:")) {
        const mapMatch = line.match(/URI=["']([^"']+)["']/i);
        if (mapMatch && mapMatch[1]) {
          initSegmentUrl = resolveAbsoluteUrl(mediaPlaylistUrl, mapMatch[1]);
        }
      }
    }
    let currentKeyInfo = null;
    let seqCounter = mediaSequence;
    let pendingByteRange = void 0;
    let currentByteOffset = 0;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;
      if (line.startsWith("#")) {
        if (line.startsWith("#EXT-X-KEY:")) {
          const methodMatch = line.match(/METHOD=([^,]+)/i);
          const uriMatch = line.match(/URI=["']([^"']+)["']/i);
          const ivMatch = line.match(/IV=0x([0-9a-fA-F]+)/i);
          if (methodMatch && methodMatch[1].toUpperCase() === "AES-128" && uriMatch && uriMatch[1]) {
            const absoluteKeyUrl = resolveAbsoluteUrl(mediaPlaylistUrl, uriMatch[1]);
            let iv = void 0;
            if (ivMatch) {
              iv = Buffer.from(ivMatch[1], "hex");
            }
            currentKeyInfo = {
              method: "AES-128",
              url: absoluteKeyUrl,
              iv
            };
          } else {
            currentKeyInfo = null;
          }
        } else if (line.startsWith("#EXT-X-BYTERANGE:")) {
          const rangeMatch = line.match(/#EXT-X-BYTERANGE:\s*(\d+)(?:@(\d+))?/i);
          if (rangeMatch) {
            const length = parseInt(rangeMatch[1], 10);
            const offset = rangeMatch[2] !== void 0 ? parseInt(rangeMatch[2], 10) : currentByteOffset;
            pendingByteRange = { offset, length };
            currentByteOffset = offset + length;
          }
        }
        continue;
      }
      const segmentUrl = resolveAbsoluteUrl(mediaPlaylistUrl, line);
      segments.push({
        index: segments.length,
        url: segmentUrl,
        sequenceNumber: seqCounter++,
        byteRange: pendingByteRange
      });
      pendingByteRange = void 0;
    }
    if (segments.length === 0) {
      console.warn(`[CAT_CATCH_DOWNLOAD] No video segments found in the playlist.`);
      return false;
    }
    console.log(`[CAT_CATCH_DOWNLOAD] Starting parallel download of ${segments.length} HLS segments (concurrence ${hlsSegmentConcurrency()}). AES encrypted: ${!!currentKeyInfo}. Init map: ${!!initSegmentUrl}`);
    const CONCURRENCY = hlsSegmentConcurrency();
    let downloadedBytes = 0;
    const proxyActive = Object.keys(animeProxyOptions()).length > 0;
    let keepAliveAgent = null;
    if (!proxyActive && segments.length > 0) {
      try {
        keepAliveAgent = await createKeepAliveDownloadAgent(segments[0].url, CONCURRENCY);
      } catch {
      }
    }
    let decryptionKey = null;
    if (currentKeyInfo) {
      console.log(`[CAT_CATCH_DOWNLOAD] Fetching AES decryption key from: ${currentKeyInfo.url}`);
      decryptionKey = await robustFetchBuffer(currentKeyInfo.url, headers);
      if (!decryptionKey) {
        console.error(`[CAT_CATCH_DOWNLOAD] Failed to retrieve HLS AES-128 decryption key!`);
        return false;
      }
      if (decryptionKey.length !== 16) {
        console.warn(`[CAT_CATCH_DOWNLOAD] Warning: Retrieved key size is ${decryptionKey.length} bytes (expected 16). Adjusting key length.`);
        if (decryptionKey.length > 16) {
          decryptionKey = decryptionKey.subarray(0, 16);
        } else {
          const padded = Buffer.alloc(16);
          decryptionKey.copy(padded);
          decryptionKey = padded;
        }
      }
    }
    if (initSegmentUrl) {
      const initBuf = await robustFetchBuffer(initSegmentUrl, headers);
      if (initBuf && initBuf.length > 0) {
        await import_promises2.default.writeFile(import_path11.default.join(tempDir, "init_segment.mp4"), initBuf);
      }
    }
    let activeWorkers = 0;
    let nextIndex = 0;
    let downloadedCount = 0;
    let hasFailed = false;
    const DOWNLOAD_TIMEOUT_MS = Number(process.env.NEBULA_DOWNLOAD_TIMEOUT_MS || 10 * 60 * 1e3);
    const deadlineAt = Date.now() + DOWNLOAD_TIMEOUT_MS;
    let deadlineLogged = false;
    const deadlineReached = () => {
      if (Date.now() <= deadlineAt) return false;
      if (!deadlineLogged) {
        deadlineLogged = true;
        console.error(
          `[CAT_CATCH_DOWNLOAD] Global download timeout (${Math.round(DOWNLOAD_TIMEOUT_MS / 1e3)}s) reached \u2014 ${downloadedCount}/${segments.length} segments done. Aborting this mirror attempt.`
        );
      }
      return true;
    };
    const downloadSegment = async (segment) => {
      let retries = 5;
      let delay = 250;
      let success = false;
      let buffer = null;
      const segmentHeaders = { ...headers };
      if (segment.byteRange) {
        segmentHeaders["Range"] = `bytes=${segment.byteRange.offset}-${segment.byteRange.offset + segment.byteRange.length - 1}`;
      }
      while (retries > 0 && !success && !hasFailed && !deadlineReached()) {
        try {
          buffer = await robustFetchBuffer(segment.url, segmentHeaders, keepAliveAgent || void 0);
          if (buffer && buffer.length > 0) {
            success = true;
            downloadedBytes += buffer.length;
            if (maxTotalBytes && downloadedBytes > maxTotalBytes) {
              console.error(
                `[CAT_CATCH_DOWNLOAD] Byte cap exceeded: ${downloadedBytes} > ${maxTotalBytes} bytes after segment ${segment.index} \u2014 aborting.`
              );
              hasFailed = true;
              return false;
            }
          }
        } catch (err) {
          if (process.env.DEBUG_MEDIA === "true") {
            console.warn(`[CAT_CATCH_WORKER] Failed segment index ${segment.index}: ${err.message}. Retries left: ${retries - 1}`);
          }
        }
        if (!success) {
          retries--;
          await new Promise((r) => setTimeout(r, delay));
          delay = Math.min(delay * 2, 3e3);
        }
      }
      if (!success || !buffer) {
        console.error(`[CAT_CATCH_DOWNLOAD] Failed to download segment ${segment.index} after all retries! url: ${segment.url}`);
        return false;
      }
      if (currentKeyInfo && decryptionKey) {
        try {
          let iv = currentKeyInfo.iv;
          if (!iv) {
            iv = Buffer.alloc(16);
            iv.writeUInt32BE(segment.sequenceNumber, 12);
          }
          const decipher = import_crypto5.default.createDecipheriv("aes-128-cbc", decryptionKey, iv);
          decipher.setAutoPadding(true);
          const decrypted = Buffer.concat([decipher.update(buffer), decipher.final()]);
          buffer = decrypted;
        } catch (decErr) {
          console.error(`[CAT_CATCH_DECRYPT] Error decrypting segment ${segment.index}:`, decErr.message);
          return false;
        }
      }
      const segmentFile = import_path11.default.join(tempDir, `segment_${String(segment.index).padStart(6, "0")}.ts`);
      await import_promises2.default.writeFile(segmentFile, buffer);
      return true;
    };
    const poolPromise = new Promise((resolvePool) => {
      const runNext = async () => {
        if (hasFailed) return;
        if (nextIndex >= segments.length) {
          if (activeWorkers === 0) resolvePool(true);
          return;
        }
        const currentSegment = segments[nextIndex++];
        activeWorkers++;
        const success = await downloadSegment(currentSegment);
        activeWorkers--;
        if (!success) {
          hasFailed = true;
          resolvePool(false);
          return;
        }
        downloadedCount++;
        if (progressCallback) {
          const pct = Math.floor(downloadedCount / segments.length * 100);
          progressCallback(pct, {
            bytesDone: downloadedBytes,
            segmentsDone: downloadedCount,
            segmentsTotal: segments.length
          });
        }
        runNext();
      };
      for (let i = 0; i < Math.min(CONCURRENCY, segments.length); i++) {
        runNext();
      }
    });
    const poolResult = await poolPromise;
    keepAliveAgent?.destroy();
    keepAliveAgent = null;
    if (!poolResult || hasFailed) {
      console.error(`[CAT_CATCH_DOWNLOAD] Segment download pool failed or was interrupted.`);
      return false;
    }
    const dlMs = Date.now() - dlT0;
    console.log(`[CAT_CATCH_DOWNLOAD] Successfully downloaded and decrypted all ${segments.length} segments!`);
    const fusionT0 = Date.now();
    const initPath = import_path11.default.join(tempDir, "init_segment.mp4");
    const hasInitSegment = import_fs14.default.existsSync(initPath);
    const buildConsolidatedInput = async () => {
      const consolidatedPath = import_path11.default.join(tempDir, "consolidated_stream.ts");
      const writer = import_fs14.default.createWriteStream(consolidatedPath);
      if (hasInitSegment) {
        const initBuf = await import_promises2.default.readFile(initPath);
        writer.write(initBuf);
      }
      for (let i = 0; i < segments.length; i++) {
        const segmentFile = import_path11.default.join(tempDir, `segment_${String(i).padStart(6, "0")}.ts`);
        const buffer = await import_promises2.default.readFile(segmentFile);
        if (!writer.write(buffer)) {
          await new Promise((resolveDrain) => writer.once("drain", () => resolveDrain()));
        }
      }
      await new Promise((resolveWriter, rejectWriter) => {
        writer.end((err) => {
          if (err) rejectWriter(err);
          else resolveWriter();
        });
      });
      return consolidatedPath;
    };
    let ffmpegInputArgs;
    let inputKind;
    if (hasInitSegment) {
      ffmpegInputArgs = ["-i", await buildConsolidatedInput()];
      inputKind = "consolidated";
    } else {
      const listPath = import_path11.default.join(tempDir, "concat_list.txt");
      await import_promises2.default.writeFile(
        listPath,
        buildConcatDemuxerList(segments.map((s) => `segment_${String(s.index).padStart(6, "0")}.ts`)),
        "utf8"
      );
      ffmpegInputArgs = ["-f", "concat", "-safe", "0", "-i", listPath];
      inputKind = "concat-list";
    }
    const fusionMs = Date.now() - fusionT0;
    console.log(
      `[CAT_CATCH_DOWNLOAD] FFmpeg input: ${inputKind} (pr\xEAt en ${(fusionMs / 1e3).toFixed(1)} s). Running offline FFmpeg conversion...`
    );
    const runFfmpegConvert = (args) => {
      return new Promise((resolveFfmpeg) => {
        const proc = (0, import_child_process2.spawn)(resolvedFfmpegPath, args, { stdio: ["ignore", "ignore", "pipe"] });
        trackSpawn(proc);
        let stderrLog = "";
        proc.stderr?.on("data", (chunk) => {
          stderrLog += chunk.toString();
        });
        const timer = setTimeout(() => {
          try {
            proc.kill("SIGKILL");
          } catch {
          }
          resolveFfmpeg(false);
        }, 12e4);
        proc.on("close", (code) => {
          clearTimeout(timer);
          if (code === 0 && import_fs14.default.existsSync(outputPath) && import_fs14.default.statSync(outputPath).size > 1e3) {
            resolveFfmpeg(true);
          } else {
            console.warn(`[CAT_CATCH_DOWNLOAD] FFmpeg conversion failed (code ${code}). Stderr:`, stderrLog);
            resolveFfmpeg(false);
          }
        });
        proc.on("error", (err) => {
          clearTimeout(timer);
          console.error(`[CAT_CATCH_DOWNLOAD] FFmpeg startup error:`, err.message);
          resolveFfmpeg(false);
        });
      });
    };
    const remuxT0 = Date.now();
    let remuxTierUsed = 1;
    let ffmpegSuccess = await runFfmpegConvert([
      "-y",
      ...ffmpegInputArgs,
      "-c",
      "copy",
      "-bsf:a",
      "aac_adtstoasc",
      "-movflags",
      "+faststart",
      outputPath
    ]);
    if (!ffmpegSuccess && inputKind === "concat-list") {
      console.warn(
        `[CAT_CATCH_DOWNLOAD] Concat demuxer failed at tier 1 \u2014 rebuilding consolidated stream (proven path) and retrying copy...`
      );
      ffmpegInputArgs = ["-i", await buildConsolidatedInput()];
      inputKind = "consolidated";
      ffmpegSuccess = await runFfmpegConvert([
        "-y",
        ...ffmpegInputArgs,
        "-c",
        "copy",
        "-bsf:a",
        "aac_adtstoasc",
        "-movflags",
        "+faststart",
        outputPath
      ]);
    }
    if (!ffmpegSuccess) {
      console.warn(`[CAT_CATCH_DOWNLOAD] Direct stream copy failed. Attempting audio re-encode fallback...`);
      remuxTierUsed = 2;
      ffmpegSuccess = await runFfmpegConvert([
        "-y",
        ...ffmpegInputArgs,
        "-c:v",
        "copy",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-movflags",
        "+faststart",
        outputPath
      ]);
    }
    if (!ffmpegSuccess) {
      console.warn(`[CAT_CATCH_DOWNLOAD] Audio copy failed. Attempting ultrafast complete transcode fallback...`);
      remuxTierUsed = 3;
      ffmpegSuccess = await runFfmpegConvert([
        "-y",
        ...ffmpegInputArgs,
        "-c:v",
        "libx264",
        "-preset",
        "ultrafast",
        "-crf",
        "24",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-movflags",
        "+faststart",
        outputPath
      ]);
    }
    const remuxMs = Date.now() - remuxT0;
    const dlSeconds = dlMs / 1e3;
    const dlRateMoS = dlSeconds > 0 ? (downloadedBytes / 1048576 / dlSeconds).toFixed(1) : "?";
    console.log(
      `[CAT_CATCH_DOWNLOAD] \u23F1\uFE0F ${segments.length} segments | r\xE9solution ${(playlistMs / 1e3).toFixed(1)} s | dl ${dlSeconds.toFixed(1)} s (${dlRateMoS} Mo/s) | fusion ${(fusionMs / 1e3).toFixed(1)} s (${inputKind}) | remux ${(remuxMs / 1e3).toFixed(1)} s (palier ${remuxTierUsed}) | total ${((Date.now() - startedAtMs) / 1e3).toFixed(1)} s`
    );
    return ffmpegSuccess;
  } catch (err) {
    console.error(`[CAT_CATCH_DOWNLOAD] General failure:`, err.message);
    return false;
  } finally {
    try {
      await import_promises2.default.rm(tempDir, { recursive: true, force: true });
    } catch {
    }
  }
}
var import_axios8, import_fs14, import_promises2, import_path11, import_os6, import_crypto5, import_child_process2, deadFileSlugs, DEAD_SLUG_TTL_MS, DEAD_SLUG_MAX, VIDMOLY_URLSET_ATTEMPT_BUDGET;
var init_hlsDownloader = __esm({
  "src/bot/services/hlsDownloader.ts"() {
    "use strict";
    import_axios8 = __toESM(require("axios"), 1);
    import_fs14 = __toESM(require("fs"), 1);
    import_promises2 = __toESM(require("fs/promises"), 1);
    import_path11 = __toESM(require("path"), 1);
    import_os6 = __toESM(require("os"), 1);
    import_crypto5 = __toESM(require("crypto"), 1);
    import_child_process2 = require("child_process");
    init_spawnRegistry();
    init_urlSafety();
    init_scrapingProxy();
    init_samaOrigin();
    init_ffmpeg();
    deadFileSlugs = /* @__PURE__ */ new Map();
    DEAD_SLUG_TTL_MS = 30 * 60 * 1e3;
    DEAD_SLUG_MAX = 200;
    VIDMOLY_URLSET_ATTEMPT_BUDGET = 34;
  }
});

// src/bot/services/progressMessenger.ts
var YTDL_UNIT, PROGRESS_ANCHOR_MAX_MS;
var init_progressMessenger = __esm({
  "src/bot/services/progressMessenger.ts"() {
    "use strict";
    YTDL_UNIT = { KiB: 1024, MiB: 1024 ** 2, GiB: 1024 ** 3 };
    PROGRESS_ANCHOR_MAX_MS = 13 * 60 * 1e3;
  }
});

// src/bot/liveSocket.ts
var init_liveSocket = __esm({
  "src/bot/liveSocket.ts"() {
    "use strict";
  }
});

// src/bot/services/mediaToolkit.ts
function probeVideoInfo(filePath, timeoutMs = 8e3) {
  return new Promise((resolve) => {
    const fallback = { durationSec: null, height: null, hasAudio: false, sizeBytes: 0 };
    try {
      const sizeBytes = import_fs15.default.existsSync(filePath) ? import_fs15.default.statSync(filePath).size : 0;
      const p = (0, import_child_process3.spawn)("ffprobe", [
        "-v",
        "error",
        "-select_streams",
        "v:0",
        "-show_entries",
        "stream=height",
        "-show_entries",
        "format=duration",
        "-of",
        "default=noprint_wrappers=1",
        filePath
      ]);
      trackSpawn(p);
      let out = "";
      p.stdout.on("data", (d) => out += d.toString());
      p.on("error", () => resolve(fallback));
      const pa = (0, import_child_process3.spawn)("ffprobe", ["-v", "error", "-select_streams", "a", "-show_entries", "stream=codec_type", "-of", "csv=p=0", filePath]);
      trackSpawn(pa);
      let audioOut = "";
      pa.stdout.on("data", (d) => audioOut += d.toString());
      pa.on("error", () => {
      });
      let done = false;
      const finish = () => {
        if (done) return;
        done = true;
        const heightMatch = out.match(/height=(\d+)/i);
        const durationMatch = out.match(/duration=([\d.]+)/i);
        resolve({
          durationSec: durationMatch ? parseFloat(durationMatch[1]) : null,
          height: heightMatch ? parseInt(heightMatch[1], 10) : null,
          hasAudio: audioOut.includes("audio"),
          sizeBytes
        });
      };
      const timer = setTimeout(() => {
        try {
          p.kill();
        } catch {
        }
        try {
          pa.kill();
        } catch {
        }
        finish();
      }, timeoutMs);
      p.on("close", () => {
        clearTimeout(timer);
        finish();
      });
    } catch {
      resolve(fallback);
    }
  });
}
var import_child_process3, import_fs15;
var init_mediaToolkit = __esm({
  "src/bot/services/mediaToolkit.ts"() {
    "use strict";
    import_child_process3 = require("child_process");
    init_spawnRegistry();
    import_fs15 = __toESM(require("fs"), 1);
    init_ffmpeg();
  }
});

// src/bot/services/memoryGuard.ts
var memoryGuard_exports = {};
__export(memoryGuard_exports, {
  CONTAINER_CRITICAL_FRACTION: () => CONTAINER_CRITICAL_FRACTION,
  CONTAINER_PAUSE_FRACTION: () => CONTAINER_PAUSE_FRACTION,
  RSS_CRITICAL_MB: () => RSS_CRITICAL_MB,
  RSS_PAUSE_THRESHOLD_MB: () => RSS_PAUSE_THRESHOLD_MB,
  containerPressure: () => containerPressure,
  effectiveTotalMemBytes: () => effectiveTotalMemBytes,
  enforceMemoryHeadroom: () => enforceMemoryHeadroom,
  memoryPressure: () => memoryPressure,
  pickEffectiveMemBytes: () => pickEffectiveMemBytes,
  readCgroupMemLimitBytes: () => readCgroupMemLimitBytes,
  readCgroupMemUsageBytes: () => readCgroupMemUsageBytes,
  readCgroupPageCacheBytes: () => readCgroupPageCacheBytes,
  rssCriticalThresholdMb: () => rssCriticalThresholdMb,
  rssMb: () => rssMb,
  rssPauseThresholdMb: () => rssPauseThresholdMb
});
function readCgroupMemLimitBytes(readFile = (p) => import_fs16.default.readFileSync(p, "utf-8")) {
  try {
    const t = (readFile("/sys/fs/cgroup/memory.max") || "").trim();
    if (/^\d+$/.test(t)) {
      const v = Number(t);
      if (v > 0 && v < CGROUP_UNLIMITED_BYTES) return v;
    }
  } catch {
  }
  try {
    const t = (readFile("/sys/fs/cgroup/memory/memory.limit_in_bytes") || "").trim();
    if (/^\d+$/.test(t)) {
      const v = Number(t);
      if (v > 0 && v < CGROUP_UNLIMITED_BYTES) return v;
    }
  } catch {
  }
  return null;
}
function pickEffectiveMemBytes(totalMemBytes, cgroupBytes) {
  if (cgroupBytes !== null && cgroupBytes > 0 && cgroupBytes < totalMemBytes) return cgroupBytes;
  return totalMemBytes;
}
function effectiveTotalMemBytes() {
  return pickEffectiveMemBytes(import_os7.default.totalmem(), readCgroupMemLimitBytes());
}
function readCgroupMemUsageBytes(readFile = (p) => import_fs16.default.readFileSync(p, "utf-8")) {
  try {
    const t = (readFile("/sys/fs/cgroup/memory.current") || "").trim();
    if (/^\d+$/.test(t)) return Number(t);
  } catch {
  }
  try {
    const t = (readFile("/sys/fs/cgroup/memory/memory.usage_in_bytes") || "").trim();
    if (/^\d+$/.test(t)) return Number(t);
  } catch {
  }
  return null;
}
function readCgroupPageCacheBytes(readFile = (p) => import_fs16.default.readFileSync(p, "utf-8")) {
  try {
    const stat = readFile("/sys/fs/cgroup/memory.stat");
    const m = stat.match(/^inactive_file (\d+)$/m);
    if (m) {
      const a = stat.match(/^active_file (\d+)$/m);
      return Number(m[1]) + (a ? Number(a[1]) : 0);
    }
  } catch {
  }
  try {
    const stat = readFile("/sys/fs/cgroup/memory/memory.stat");
    const m = stat.match(/^total_inactive_file (\d+)$/m);
    if (m) {
      const a = stat.match(/^total_active_file (\d+)$/m);
      return Number(m[1]) + (a ? Number(a[1]) : 0);
    }
  } catch {
  }
  return 0;
}
function containerPressure(usageMb, limitMb) {
  const envPause = Number(process.env.NEBULA_RSS_PAUSE_MB);
  const envCritical = Number(process.env.NEBULA_RSS_CRITICAL_MB);
  const pause = Number.isFinite(envPause) && envPause > 0 ? envPause : Math.round(limitMb * CONTAINER_PAUSE_FRACTION);
  const critical = Number.isFinite(envCritical) && envCritical > 0 ? envCritical : Math.round(limitMb * CONTAINER_CRITICAL_FRACTION);
  if (usageMb >= critical) return "critical";
  if (usageMb >= pause) return "high";
  return "ok";
}
function rssPauseThresholdMb(totalMemBytes = effectiveTotalMemBytes()) {
  const env2 = Number(process.env.NEBULA_RSS_PAUSE_MB);
  if (Number.isFinite(env2) && env2 > 0) return Math.floor(env2);
  if (totalMemBytes >= SMALL_HOST_BYTES) return RSS_PAUSE_THRESHOLD_MB;
  return Math.max(200, Math.round(totalMemBytes / 1048576 * 0.42));
}
function rssCriticalThresholdMb(totalMemBytes = effectiveTotalMemBytes()) {
  const env2 = Number(process.env.NEBULA_RSS_CRITICAL_MB);
  if (Number.isFinite(env2) && env2 > 0) return Math.floor(env2);
  if (totalMemBytes >= SMALL_HOST_BYTES) return RSS_CRITICAL_MB;
  return Math.max(260, Math.round(totalMemBytes / 1048576 * 0.5));
}
function rssMb() {
  return Math.round(process.memoryUsage().rss / 1048576);
}
function memoryPressure(currentRssMb, totalMemBytes = effectiveTotalMemBytes()) {
  if (currentRssMb >= rssCriticalThresholdMb(totalMemBytes)) return "critical";
  if (currentRssMb >= rssPauseThresholdMb(totalMemBytes)) return "high";
  return "ok";
}
async function enforceMemoryHeadroom(label, totalMemBytes) {
  const limitBytes = totalMemBytes ?? effectiveTotalMemBytes();
  const useContainer = totalMemBytes === void 0;
  const measure = () => {
    if (useContainer) {
      const usage = readCgroupMemUsageBytes();
      if (usage !== null) {
        const cache = readCgroupPageCacheBytes();
        const wsMb = Math.max(0, Math.round((usage - cache) / 1048576));
        const limitMb = Math.floor(limitBytes / 1048576);
        const rawMb = Math.round(usage / 1048576);
        const cacheMb = Math.round(cache / 1048576);
        return {
          mb: wsMb,
          level: containerPressure(wsMb, limitMb),
          describe: `usage conteneur=${wsMb} MB (brut ${rawMb} MB, dont cache fichier ${cacheMb} MB) / limite ${limitMb} MB`
        };
      }
    }
    const mb2 = rssMb();
    return { mb: mb2, level: memoryPressure(mb2, limitBytes), describe: `rss=${mb2} MB` };
  };
  let { level, describe, mb } = measure();
  if (level === "ok") {
    console.log(`[MEM] ${label}: ${describe} \u2014 ok`);
    return level;
  }
  console.warn(`[MEM] ${label}: ${describe} \u2014 ${level}, forcing GC and pausing\u2026`);
  for (let attempt = 0; attempt < 2 && level !== "ok"; attempt++) {
    const mbBeforeWait = mb;
    const waitMs = level === "high" && attempt === 0 ? 3e3 : 5e3;
    try {
      globalThis.gc?.();
    } catch {
    }
    await new Promise((r) => setTimeout(r, waitMs));
    ({ level, describe, mb } = measure());
    if (level === "high" && attempt === 0 && mb < mbBeforeWait) {
      console.warn(`[MEM] ${label}: improving (${mbBeforeWait} \u2192 ${mb} MB) \u2014 skipping the second headroom wait.`);
      break;
    }
  }
  console.warn(`[MEM] ${label}: ${describe} after headroom wait \u2014 ${level}`);
  return level;
}
var import_os7, import_fs16, RSS_PAUSE_THRESHOLD_MB, RSS_CRITICAL_MB, SMALL_HOST_BYTES, CGROUP_UNLIMITED_BYTES, CONTAINER_PAUSE_FRACTION, CONTAINER_CRITICAL_FRACTION;
var init_memoryGuard = __esm({
  "src/bot/services/memoryGuard.ts"() {
    "use strict";
    import_os7 = __toESM(require("os"), 1);
    import_fs16 = __toESM(require("fs"), 1);
    RSS_PAUSE_THRESHOLD_MB = 700;
    RSS_CRITICAL_MB = 820;
    SMALL_HOST_BYTES = 1.4 * 1024 * 1024 * 1024;
    CGROUP_UNLIMITED_BYTES = 1024 * 1024 * 1024 * 1024;
    CONTAINER_PAUSE_FRACTION = 0.7;
    CONTAINER_CRITICAL_FRACTION = 0.8;
  }
});

// src/bot/services/videoSlim.ts
var chain;
var init_videoSlim = __esm({
  "src/bot/services/videoSlim.ts"() {
    "use strict";
    init_memoryGuard();
    init_mediaToolkit();
    chain = Promise.resolve();
  }
});

// src/bot/services/slimOffer.ts
var TTL_MS;
var init_slimOffer = __esm({
  "src/bot/services/slimOffer.ts"() {
    "use strict";
    TTL_MS = 10 * 60 * 1e3;
  }
});

// src/bot/services/animeStreamExtractor.ts
function decodeJsStringLiteral(literal) {
  const trimmed = literal.trim();
  const quote = trimmed[0];
  if (quote !== '"' && quote !== "'" || trimmed[trimmed.length - 1] !== quote) {
    return trimmed;
  }
  const body = trimmed.slice(1, -1);
  let out = "";
  for (let i = 0; i < body.length; i++) {
    const ch = body[i];
    if (ch !== "\\") {
      out += ch;
      continue;
    }
    const next = body[i + 1];
    if (next === void 0) {
      out += "\\";
      break;
    }
    switch (next) {
      case "n":
        out += "\n";
        i++;
        break;
      case "r":
        out += "\r";
        i++;
        break;
      case "t":
        out += "	";
        i++;
        break;
      case "\\":
        out += "\\";
        i++;
        break;
      case "'":
        out += "'";
        i++;
        break;
      case '"':
        out += '"';
        i++;
        break;
      case "x": {
        const hex = body.slice(i + 2, i + 4);
        if (/^[0-9a-fA-F]{2}$/.test(hex)) {
          out += String.fromCharCode(parseInt(hex, 16));
          i += 3;
        } else {
          out += "x";
        }
        break;
      }
      case "u": {
        const hex = body.slice(i + 2, i + 6);
        if (/^[0-9a-fA-F]{4}$/.test(hex)) {
          out += String.fromCharCode(parseInt(hex, 16));
          i += 5;
        } else {
          out += "u";
        }
        break;
      }
      default:
        out += next;
        i++;
    }
  }
  return out;
}
function unpackDeanEdwards(html) {
  if (!html) return "";
  let result = html;
  const packedRegex = /eval\(function\(p,a,c,k,e,d\)\{[\s\S]*?return\s+p;?\}\((?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")\s*,\s*(\d+)\s*,\s*(\d+)\s*,\s*(?:'((?:[^'\\]|\\.)*)'|"((?:[^"\\]|\\.)*)")\.split\(['"]\|['"]\)(?:\s*,\s*[^)]*)?\)/gi;
  let match;
  while ((match = packedRegex.exec(html)) !== null) {
    try {
      const pRaw = match[1] !== void 0 ? match[1] : match[2];
      const aVal = parseInt(match[3], 10);
      const cVal = parseInt(match[4], 10);
      const kRaw = match[5] !== void 0 ? match[5] : match[6];
      const kVal = kRaw.split("|");
      const pVal = decodeJsStringLiteral("'" + pRaw + "'");
      let count = cVal;
      let unpacked = pVal;
      while (count--) {
        if (kVal[count]) {
          unpacked = unpacked.replace(new RegExp("\\b" + count.toString(aVal) + "\\b", "g"), kVal[count]);
        }
      }
      result += "\n" + unpacked;
    } catch {
    }
  }
  return result;
}
function decryptEmbed4MeResponse(hexBody) {
  try {
    let hex = (hexBody || "").trim();
    if (hex.startsWith('"') && hex.endsWith('"')) hex = hex.slice(1, -1);
    if (!/^[0-9a-fA-F]+$/.test(hex) || hex.length % 32 !== 0) return null;
    const decipher = import_crypto6.default.createDecipheriv("aes-128-cbc", EMBED4ME_AES_KEY, EMBED4ME_AES_IV);
    const decrypted = Buffer.concat([decipher.update(Buffer.from(hex, "hex")), decipher.final()]).toString("utf8");
    const data = JSON.parse(decrypted);
    const source = data?.cfNative || data?.cf || data?.hls || data?.source || data?.url || data?.file;
    return typeof source === "string" && source.length > 0 ? source : null;
  } catch {
    return null;
  }
}
function hostPriority(url) {
  const l = (url || "").toLowerCase();
  if (l.includes("vidmoly") || l.includes("vmpx") || l.includes("topembed")) return 1;
  if (l.includes("voembed")) return 2;
  if (l.includes("ansembed")) return 3;
  if (l.includes("embed4me") || l.includes("lpayer")) return 4;
  if (l.includes("sibnet")) return 5;
  if (l.includes("sendvid")) return 6;
  if (l.includes("smoothpre") || l.includes("dramiyos") || l.includes("movearnpre") || l.includes("ovaltinecdn")) return 6;
  if (l.includes("uqload") || l.includes("vidzy") || l.includes("luluvdo") || l.includes("lulustream") || l.includes("lplaygo")) return 7;
  if (l.includes("oneupload") || l.includes("filemoon") || l.includes("bysesukior") || l.includes("mivalyo") || l.includes("dingtezuni")) return 8;
  if (l.includes("doods") || l.includes("veev") || l.includes("kinoger") || l.includes("poophq")) return 7;
  if (l.includes("voe")) return 9;
  return 10;
}
function b64UrlSafeDecode(s) {
  let t = (s || "").replace(/-/g, "+").replace(/_/g, "/");
  const r = t.length % 4;
  if (r) t += "=".repeat(4 - r);
  return Buffer.from(t, "base64");
}
function rot13(s) {
  let out = "";
  for (const c of s) {
    const o = c.charCodeAt(0);
    if (o >= 65 && o <= 90) out += String.fromCharCode((o - 65 + 13) % 26 + 65);
    else if (o >= 97 && o <= 122) out += String.fromCharCode((o - 97 + 13) % 26 + 97);
    else out += c;
  }
  return out;
}
function decodeVoePayload(payload) {
  try {
    if (!payload) return null;
    let s = rot13(payload);
    for (const op of ["@$", "^^", "~@", "%?", "*~", "!!", "#&"]) {
      s = s.split(op).join("");
    }
    s = b64UrlSafeDecode(s).toString("utf8");
    s = Array.from(s, (c) => String.fromCharCode(c.charCodeAt(0) - 3)).join("");
    s = s.split("").reverse().join("");
    s = b64UrlSafeDecode(s).toString("utf8");
    return JSON.parse(s);
  } catch {
    return null;
  }
}
function xuploadHostSeed(hostname) {
  let seed = 0;
  for (const ch of hostname || "") seed = seed + ch.charCodeAt(0) & 255;
  return seed;
}
function decodeXUploadBlob(b64, seed, bc) {
  try {
    const raw = b64UrlSafeDecode(b64);
    const out = Buffer.alloc(raw.length);
    for (let i = 0; i < raw.length; i++) {
      out[i] = raw[raw.length - 1 - i] ^ 61 + i * 89 + seed + bc & 255;
    }
    const decoded = out.toString("utf8");
    return decoded.includes("\uFFFD") ? null : decoded;
  } catch {
    return null;
  }
}
function extractXUploadStreamUrls(html, hostname, unpacked) {
  if (!html) return [];
  const texts = [html];
  const up = unpacked !== void 0 ? unpacked : unpackDeanEdwards(html);
  if (up && up !== html) texts.push(up);
  const urls = [];
  const push = (u) => {
    if (u && XUPLOAD_URL_RE.test(u) && !urls.includes(u)) urls.push(u);
  };
  const seed = xuploadHostSeed(hostname);
  const combined = texts.join("\n");
  const blobs = [];
  for (const text of texts) {
    for (const m of text.matchAll(/\}\)\(\s*["']([^"']{50,})["']\s*\)/g)) {
      if (m[1].length > 4096) continue;
      if (!blobs.includes(m[1])) blobs.push(m[1]);
      if (blobs.length >= 8) break;
    }
    if (blobs.length >= 8) break;
  }
  if (blobs.length > 0) {
    const bcValues = [];
    const width = combined.match(/1in\s*\+\s*(\d+)px/);
    if (width) bcValues.push(Math.floor((96 + parseInt(width[1], 10)) / 2));
    const hasBrowserCheck = /offsetWidth|\+BC/.test(combined);
    for (let bc = 0; bc < 256; bc++) if (!bcValues.includes(bc)) bcValues.push(bc);
    for (const blob of blobs) {
      for (const bc of bcValues) {
        const url = decodeXUploadBlob(blob, seed, bc);
        if (url && XUPLOAD_URL_RE.test(url)) {
          push(url);
          break;
        }
        if (!hasBrowserCheck) break;
      }
    }
  }
  for (const text of texts) {
    for (const m of text.matchAll(/sources\s*:\s*\[\s*\{\s*(?:src|file)\s*:\s*["']([^"']+)["']/gi)) {
      push(m[1]);
    }
  }
  return urls;
}
async function probeStreamCandidate(url, headers) {
  try {
    const looksHls = /\.m3u8/i.test(url) || /\.txt(?:$|\?)/i.test(url);
    const resp = await import_axios9.default.get(url, {
      headers: { ...headers, ...looksHls ? {} : { Range: "bytes=0-2047" } },
      timeout: 8e3,
      validateStatus: () => true,
      maxRedirects: 5,
      // playlist = petit texte ; fichier direct = FLUX (jamais bufferisé —
      // un serveur qui ignore le Range ne doit pas charger 300 Mo en RAM).
      responseType: looksHls ? "text" : "stream",
      maxContentLength: looksHls ? 1024 * 1024 : void 0,
      ...animeProxyOptions()
    });
    const closeStream = () => {
      const data = resp.data;
      if (data && typeof data.destroy === "function") {
        try {
          data.destroy();
        } catch {
        }
      }
    };
    if (resp.status !== 200 && resp.status !== 206) {
      closeStream();
      return { ok: false };
    }
    const contentType = String(resp.headers?.["content-type"] || "").toLowerCase();
    if (contentType.includes("text/html")) {
      closeStream();
      return { ok: false };
    }
    if (looksHls) {
      const body = typeof resp.data === "string" ? resp.data : "";
      return { ok: body.includes("#EXTM3U") };
    }
    let totalBytes = 0;
    const cr = String(resp.headers?.["content-range"] || "");
    const crMatch = cr.match(/\/(\d+)\s*$/);
    if (crMatch) totalBytes = parseInt(crMatch[1], 10);
    if (!totalBytes) totalBytes = parseInt(String(resp.headers?.["content-length"] || "0"), 10) || 0;
    closeStream();
    if (totalBytes > 0 && totalBytes < 1024 * 1024) return { ok: false };
    return { ok: true, totalBytes: totalBytes || void 0 };
  } catch {
    return { ok: false };
  }
}
async function extractXUploadFamilyStream(playerUrl, options = {}) {
  try {
    const originMatch = playerUrl.match(/^(https?:\/\/[^/]+)/i);
    if (!originMatch) return null;
    const playerOrigin = originMatch[1];
    let hostname = "";
    try {
      hostname = new URL(playerUrl).hostname;
    } catch {
      return null;
    }
    const refererCandidates = [];
    for (const r of [options.refererHint, `${playerOrigin}/`, ...XUPLOAD_FALLBACK_REFERERS]) {
      if (r && !refererCandidates.includes(r)) refererCandidates.push(r);
    }
    let html = "";
    let servedHost = hostname;
    for (const referer of refererCandidates) {
      const resp = await import_axios9.default.get(playerUrl, {
        headers: {
          "User-Agent": DEFAULT_USER_AGENT,
          Referer: referer,
          "Accept-Language": "fr-FR,fr;q=0.9,en;q=0.6"
        },
        timeout: 8e3,
        validateStatus: () => true,
        maxRedirects: 5,
        ...animeProxyOptions()
      });
      if (resp.status !== 200) continue;
      const body = typeof resp.data === "string" ? resp.data : "";
      if (!body || body.includes(EMBED_RESTRICTED_MARKER)) continue;
      html = body;
      const finalUrl = resp.request?.res?.responseUrl || playerUrl;
      try {
        servedHost = new URL(finalUrl).hostname;
      } catch {
        servedHost = hostname;
      }
      break;
    }
    if (!html) return null;
    const candidates = extractXUploadStreamUrls(html, servedHost || hostname);
    if (candidates.length === 0) return null;
    const headers = {
      "User-Agent": DEFAULT_USER_AGENT,
      Referer: `${playerOrigin}/`,
      Origin: playerOrigin
    };
    for (const candidate of candidates) {
      const isHls = /\.m3u8/i.test(candidate);
      const verdict = await probeStreamCandidate(candidate, headers);
      if (!verdict.ok) continue;
      let tracks = [];
      if (isHls) {
        try {
          tracks = await fetchHlsTracksAndSizes(candidate, `${playerOrigin}/`, playerOrigin, options.fallbackDurationSec ?? 1440);
        } catch {
        }
      }
      return {
        hostName: hostname.replace(/^www\./, ""),
        url: candidate,
        type: isHls ? "hls" : "direct_mp4",
        headers,
        availableTracks: tracks,
        estimatedSizeMB: !isHls && verdict.totalBytes ? Math.round(verdict.totalBytes / (1024 * 1024)) : void 0
      };
    }
    return null;
  } catch {
    return null;
  }
}
function vidzyXorDecode(encodedB64, keyBytes) {
  const raw = b64UrlSafeDecode(encodedB64);
  const key = Buffer.from(keyBytes.filter((n) => Number.isFinite(n) && n >= 0 && n <= 255));
  const out = Buffer.allocUnsafe(raw.length);
  for (let i = 0; i < raw.length; i++) {
    out[i] = raw[i] ^ key[i % key.length];
  }
  return out.toString("utf8");
}
function decryptFilemoonPayload(versionStr, keyParts, ivB64, payloadB64) {
  try {
    if (!versionStr || !Array.isArray(keyParts) || !ivB64 || !payloadB64) return null;
    const version = parseInt(versionStr, 10);
    if (isNaN(version)) return null;
    const aIdx = version;
    const iIdx = 31 - version;
    if (aIdx < 1 || aIdx > keyParts.length || iIdx < 1 || iIdx > keyParts.length) return null;
    const key = Buffer.concat([
      b64UrlSafeDecode(String(keyParts[aIdx - 1])),
      b64UrlSafeDecode(String(keyParts[iIdx - 1]))
    ]);
    const iv = b64UrlSafeDecode(String(ivB64));
    const payload = b64UrlSafeDecode(String(payloadB64));
    if (payload.length < 16 || iv.length < 8) return null;
    const tag = payload.subarray(payload.length - 16);
    const ciphertext = payload.subarray(0, payload.length - 16);
    const algo = key.length === 32 ? "aes-256-gcm" : key.length === 16 ? "aes-128-gcm" : key.length === 24 ? "aes-192-gcm" : null;
    if (!algo) return null;
    const decipher = import_crypto6.default.createDecipheriv(algo, key, iv, { authTagLength: 16 });
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString("utf8");
    return JSON.parse(decrypted);
  } catch {
    return null;
  }
}
function isVoeStyleUrl(url) {
  const l = (url || "").toLowerCase();
  if (!l) return false;
  if (l.includes("voe")) return true;
  if (/^https?:\/\/[^\/]+\/e\/[a-z0-9]+/.test(l)) {
    const knownOthers = [
      "sibnet",
      "vidmoly",
      "lulustream",
      "luluvdo",
      "lplaygo",
      "vidzy",
      "filemoon",
      "bysesukior",
      "uqload",
      "ansembed",
      "embed4me",
      "sendvid",
      "oneupload",
      "movearnpre"
    ];
    return !knownOthers.some((p) => l.includes(p));
  }
  return false;
}
function scanPlayerHtmlForStreams(html, playerOrigin) {
  if (!html) return null;
  const combined = html + "\n" + unpackDeanEdwards(html);
  const absMatches = combined.match(/https?:\/\/[^\s"'<>|]+\.(?:m3u8|txt)(?:[^\s"'<>|]*)/gi) || [];
  const firstAbs = absMatches[0];
  if (firstAbs) {
    const master = absMatches.find((u) => u.toLowerCase().includes("master.m3u8")) || firstAbs;
    return { url: master, type: "hls" };
  }
  const rel = combined.match(/["'\s=(](\/[^\s"'<>|]+\.(?:m3u8|txt)(?:\?[^\s"'<>|]*)?)/i);
  if (rel && rel[1] && playerOrigin) {
    return { url: playerOrigin.replace(/\/$/, "") + rel[1], type: "hls" };
  }
  const kMatch = combined.match(/var\s+k\s*=\s*\[([\d\s,]+)\]/);
  const sMatch = combined.match(/\}\)\(["']([A-Za-z0-9+/=]+)["']\)/);
  if (kMatch && sMatch) {
    try {
      const keyBytes = kMatch[1].split(",").map((x) => parseInt(x.trim(), 10));
      const decoded = vidzyXorDecode(sMatch[1], keyBytes);
      const abs = decoded.match(/https?:\/\/[^\s"'|]+\.(?:m3u8|mp4)[^\s"'|]*/i);
      if (abs) {
        return { url: abs[0], type: abs[0].includes(".m3u8") ? "hls" : "direct_mp4" };
      }
      const relX = decoded.match(/[^\s"']*\/[^\s"']*\.(?:m3u8|mp4)[^\s"']*/i);
      if (relX && relX[0].startsWith("/") && playerOrigin) {
        return { url: playerOrigin.replace(/\/$/, "") + relX[0], type: relX[0].includes(".m3u8") ? "hls" : "direct_mp4" };
      }
    } catch {
    }
  }
  const mp4 = combined.match(/https?:\/\/[^\s"'<>|]+\.mp4(?:[^\s"'<>|]*)/i);
  if (mp4) {
    return { url: mp4[0], type: "direct_mp4" };
  }
  return null;
}
async function probeGenericPlayerPage(playerUrl, hostLabel) {
  try {
    const originMatch = playerUrl.match(/^(https?:\/\/[^/]+)/i);
    if (!originMatch) return null;
    const playerOrigin = originMatch[1];
    const resp = await safeAxiosGet(playerUrl, {
      headers: {
        "User-Agent": DEFAULT_USER_AGENT,
        "Referer": `${playerOrigin}/`
      },
      timeout: 8e3,
      validateStatus: () => true,
      ...animeProxyOptions()
    });
    if (resp.status !== 200) return null;
    const rawHtml = typeof resp.data === "string" ? resp.data : "";
    if (!rawHtml) return null;
    const scan = scanPlayerHtmlForStreams(rawHtml, playerOrigin);
    if (!scan) return null;
    const headers = {
      "User-Agent": DEFAULT_USER_AGENT,
      "Referer": `${playerOrigin}/`,
      "Origin": playerOrigin
    };
    let tracks = [];
    if (scan.type === "hls") {
      try {
        tracks = await fetchHlsTracksAndSizes(scan.url, `${playerOrigin}/`, playerOrigin);
      } catch {
      }
    }
    let host = hostLabel || "";
    if (!host) {
      try {
        host = new URL(playerUrl).hostname.replace(/^www\./, "");
      } catch {
        host = "Packed Player";
      }
    }
    return {
      hostName: host,
      url: scan.url,
      type: scan.type,
      headers,
      availableTracks: tracks
    };
  } catch (err) {
    if (process.env.DEBUG_MEDIA) console.debug(`[STREAM_EXTRACTOR] generic probe error (${playerUrl}):`, err.message);
    return null;
  }
}
function normalizeQualityLabel(raw) {
  if (typeof raw !== "string") return void 0;
  const t = raw.trim();
  if (!t || t.length > 12) return void 0;
  if (/^\d{3,4}$/i.test(t)) return `${t.toUpperCase()}P`;
  if (/^\d{3,4}p$/i.test(t)) return t.toUpperCase();
  return void 0;
}
async function extractVoeStreamFull(voeUrl, depth = 0, referer) {
  const voeHost = (() => {
    try {
      return new URL(voeUrl).hostname;
    } catch {
      return voeUrl.slice(0, 40);
    }
  })();
  try {
    const resp = await safeAxiosGet(voeUrl, {
      headers: {
        "User-Agent": DEFAULT_USER_AGENT,
        // 9.21b : le referer du CATALOGUE appelant quand on l a (le nakanime
        // historique est un domaine mort — certains fronts voe le rejettent).
        ...referer === null ? {} : { "Referer": referer || "https://nakanime.tv/" }
      },
      timeout: 8e3,
      validateStatus: () => true,
      ...animeProxyOptions()
    });
    if (resp.status !== 200) {
      console.warn(
        `[STREAM_EXTRACTOR] voe : page ${resp.status} sur ${voeHost}${referer === null ? " (sans r\xE9f\xE9rent)" : ""} \u2014 front bloqu\xE9 ou injoignable.`
      );
      return null;
    }
    const html = typeof resp.data === "string" ? resp.data : "";
    const loc = html.match(/window\.location\.(?:href|replace|assign)\s*[=(]\s*["']([^"']+)["']/) || html.match(/(?:^|[;\n])\s*location\s*=\s*["']([^"']+)["']/) || html.match(/<meta[^>]+http-equiv=["']refresh["'][^>]+url=([^"'>]+)/i);
    if (loc && loc[1] && loc[1] !== voeUrl && depth < 3) {
      let next = loc[1];
      if (!next.startsWith("http")) {
        try {
          next = new URL(next, voeUrl).href;
        } catch {
          next = "";
        }
      }
      if (next) {
        const nested = await extractVoeStreamFull(next, depth + 1, referer);
        if (nested) return nested;
      }
    }
    const jsonBlocks = [
      ...html.matchAll(
        /<script\b[^>]*\btype\s*=\s*["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi
      )
    ];
    for (const block of jsonBlocks) {
      let candidates = [];
      try {
        const parsed = JSON.parse(block[1].trim());
        if (Array.isArray(parsed)) candidates = parsed;
        else if (typeof parsed === "string") candidates = [parsed];
        else if (parsed && typeof parsed === "object") {
          candidates = Object.values(parsed);
        }
      } catch {
        continue;
      }
      for (const cand of candidates) {
        if (typeof cand !== "string" || !cand) continue;
        const data = decodeVoePayload(cand);
        const src = data?.source || data?.direct_access_url;
        if (typeof src !== "string" || !src || /bigbuckbunny|sample/i.test(src)) continue;
        const label = normalizeQualityLabel(
          data?.file_tag ?? data?.label ?? data?.quality ?? data?.file_label
        );
        const total = typeof data?.total === "number" && data.total > 0 ? data.total : void 0;
        const multi = [];
        if (Array.isArray(data?.sources)) {
          for (const s of data.sources) {
            const file = typeof s?.file === "string" ? s.file : "";
            if (!file || /bigbuckbunny|sample/i.test(file)) continue;
            const l = normalizeQualityLabel(s?.label);
            if (l) multi.push({ resolution: l, url: file, type: "direct_mp4" });
          }
        }
        console.log(
          `[STREAM_EXTRACTOR] voe : fichier ${label || "(\xE9tiquette absente)"}` + (total ? `, ${Math.round(total / 1048576)} Mo` : "") + (multi.length ? `, ${multi.length} qualit\xE9(s) list\xE9e(s)` : "")
        );
        return { url: src, label, sizeBytes: total, ...multi.length ? { multi } : {} };
      }
    }
    for (const m of html.matchAll(/["'](https?:\/\/[^\s"']+\.m3u8[^\s"']*)["']/gi)) {
      if (!/bigbuckbunny|sample/i.test(m[1])) return { url: m[1] };
    }
    try {
      const voePageOrigin = new URL(voeUrl).origin;
      const packedScan = scanPlayerHtmlForStreams(html, voePageOrigin);
      if (packedScan?.type === "hls" && !/bigbuckbunny|sample/i.test(packedScan.url)) {
        console.log(`[STREAM_EXTRACTOR] voe : m3u8 rep\xEAch\xE9 par scan g\xE9n\xE9rique sur ${voeHost} (page pack\xE9e).`);
        return { url: packedScan.url };
      }
    } catch {
    }
    console.warn(
      `[STREAM_EXTRACTOR] voe : ${voeHost} lu mais aucun payload/m3u8 exploitable (${jsonBlocks.length} bloc(s) json essay\xE9(s)).`
    );
    return null;
  } catch (err) {
    console.warn(`[STREAM_EXTRACTOR] voe : fetch \xE9chou\xE9 sur ${voeHost} \u2014 ${err?.message || err}.`);
    return null;
  }
}
async function extractMultiHostStream(playerUrl, options = {}) {
  try {
    if (!playerUrl) return null;
    const lowerUrl = playerUrl.toLowerCase();
    if (lowerUrl.includes("embed4me") || lowerUrl.includes("lpayer")) {
      try {
        const idMatch = playerUrl.match(/#([a-zA-Z0-9]+)/) || playerUrl.match(/[?&]id=([a-zA-Z0-9]+)/);
        const originMatch = playerUrl.match(/^(https?:\/\/[^/]+)/i);
        const origin = originMatch ? originMatch[1] : "https://lpayer.embed4me.com";
        if (idMatch && idMatch[1]) {
          const apiUrl = `${origin}/api/v1/video?id=${idMatch[1]}&w=1920&h=1080&r=${origin}/`;
          const resp = await import_axios9.default.get(apiUrl, {
            headers: { "User-Agent": DEFAULT_USER_AGENT, Referer: `${origin}/` },
            timeout: 8e3,
            validateStatus: () => true,
            ...animeProxyOptions()
          });
          if (resp.status === 200 && typeof resp.data === "string") {
            const rawSource = decryptEmbed4MeResponse(resp.data);
            if (rawSource) {
              const streamUrl = rawSource.startsWith("/") ? origin + rawSource : rawSource;
              const streamHeaders = { "User-Agent": DEFAULT_USER_AGENT, Referer: `${origin}/`, Origin: origin };
              const parsedTracks = await fetchHlsTracksAndSizes(streamUrl, `${origin}/`, origin);
              return {
                hostName: "Embed4me",
                url: streamUrl,
                type: streamUrl.split("?")[0].endsWith(".mp4") ? "direct_mp4" : "hls",
                headers: streamHeaders,
                availableTracks: parsedTracks
              };
            }
          }
        }
      } catch (err) {
        if (process.env.DEBUG_MEDIA) console.debug(`[STREAM_EXTRACTOR] Embed4me probe error:`, err.message);
      }
    }
    if (lowerUrl.includes("filemoon") || lowerUrl.includes("bysesukior")) {
      try {
        const codeMatch = playerUrl.match(/\/(?:e|d|download|play|v)\/([a-zA-Z0-9]+)/i);
        let code = codeMatch ? codeMatch[1] : "";
        if (!code) {
          const parts = playerUrl.split("?")[0].split("/").filter(Boolean);
          code = parts[parts.length - 1] || "";
        }
        const fmOriginMatch = playerUrl.match(/^(https?:\/\/[^/]+)/i);
        const fmOrigin = fmOriginMatch ? fmOriginMatch[1] : "https://bysesukior.com";
        if (code) {
          const resp = await import_axios9.default.get(`${fmOrigin}/api/videos/${code}`, {
            headers: {
              "User-Agent": DEFAULT_USER_AGENT,
              "Referer": "https://nakanime.tv/",
              "Accept": "application/json, text/plain, */*"
            },
            timeout: 8e3,
            validateStatus: () => true,
            ...animeProxyOptions()
          });
          if (resp.status === 200 && resp.data) {
            const playback = resp.data?.playback || resp.data;
            const decrypted = decryptFilemoonPayload(
              String(playback?.version ?? ""),
              playback?.key_parts,
              playback?.iv,
              playback?.payload
            );
            const sources = Array.isArray(decrypted?.sources) ? decrypted.sources : [];
            const first = sources.find((s) => typeof s?.url === "string" && s.url.length > 0);
            if (first) {
              const isHls = /\.m3u8/i.test(first.url);
              let fmTracks = [];
              if (isHls) {
                try {
                  fmTracks = await fetchHlsTracksAndSizes(first.url, `${fmOrigin}/`, fmOrigin);
                } catch {
                }
              }
              return {
                hostName: "Filemoon",
                url: first.url,
                type: isHls ? "hls" : "direct_mp4",
                headers: {
                  "User-Agent": DEFAULT_USER_AGENT,
                  "Referer": `${fmOrigin}/`,
                  "Origin": fmOrigin
                },
                availableTracks: fmTracks
              };
            }
          }
        }
      } catch (err) {
        if (process.env.DEBUG_MEDIA) console.debug(`[STREAM_EXTRACTOR] Filemoon probe error:`, err.message);
      }
      const fmPage = await probeGenericPlayerPage(playerUrl, "Filemoon");
      if (fmPage) return fmPage;
    }
    if (/(?:veev|kinoger|poophq|doods)\.(?:to|pw|com)/i.test(playerUrl)) {
      const veevStream = await extractVeevFamilyStream(playerUrl);
      if (veevStream) return veevStream;
    }
    if (isVoeStyleUrl(playerUrl)) {
      const voeRefererAttempts = [
        options.refererHint || "https://nakanime.tv/",
        null
      ];
      let voe = null;
      for (const voeRef of voeRefererAttempts) {
        voe = await extractVoeStreamFull(playerUrl, 0, voeRef);
        if (voe) break;
      }
      if (voe) {
        const isHls = /\.m3u8/i.test(voe.url);
        const voeOriginMatch = playerUrl.match(/^(https?:\/\/[^/]+)/i);
        const voeOrigin = voeOriginMatch ? voeOriginMatch[1] : "https://voembed.net";
        const voeHeaders = {
          "User-Agent": DEFAULT_USER_AGENT,
          "Referer": `${voeOrigin}/`,
          "Origin": voeOrigin
        };
        let voeTracks = [];
        if (isHls) {
          try {
            voeTracks = await fetchHlsTracksAndSizes(voe.url, `${voeOrigin}/`, voeOrigin);
          } catch {
          }
          console.log(
            `[STREAM_EXTRACTOR] voe : pistes HLS ${voeTracks.length ? voeTracks.map((t) => t.resolution).join(" / ") : "ILLISIBLES (0 variante \u2014 CDN ou r\xE9f\xE9rent refus\xE9)"}`
          );
        } else if (voe.multi && voe.multi.length) {
          voeTracks = voe.multi.map((t) => ({ ...t, headers: voeHeaders }));
        } else if (voe.label) {
          voeTracks = [
            {
              resolution: voe.label,
              url: voe.url,
              type: "direct_mp4",
              fileSizeBytes: voe.sizeBytes,
              headers: voeHeaders
            }
          ];
        }
        return {
          hostName: "Voe",
          url: voe.url,
          type: isHls ? "hls" : "direct_mp4",
          headers: voeHeaders,
          availableTracks: voeTracks
        };
      }
    }
    if (/(?:vidzy|fsvid|uqload|luluvdo|lulustream|lplaygo)/i.test(playerUrl)) {
      const xuStream = await extractXUploadFamilyStream(playerUrl, options);
      if (xuStream) return xuStream;
    }
    if (NAKANIME_GENERIC_PLAYER_HINTS.some((h) => lowerUrl.includes(h)) || lowerUrl.includes("embed") || lowerUrl.includes("player")) {
      const legacyLabel = lowerUrl.includes("smoothpre") || lowerUrl.includes("dramiyos") ? "Smoothpre" : void 0;
      const generic = await probeGenericPlayerPage(playerUrl, legacyLabel);
      if (generic) return generic;
    }
    if (lowerUrl.includes("sibnet.ru")) {
      try {
        const resp = await import_axios9.default.get(playerUrl, {
          headers: {
            "User-Agent": DEFAULT_USER_AGENT,
            "Referer": "https://video.sibnet.ru/"
          },
          timeout: 6e3,
          validateStatus: () => true,
          ...animeProxyOptions()
        });
        if (resp.status === 200) {
          const html = typeof resp.data === "string" ? resp.data : "";
          const match = html.match(/player\.src\(\[\{src:\s*["']([^"']+)["']/i) || html.match(/src:\s*["'](\/v\/[^"']+)["']/i);
          if (match && match[1]) {
            let streamPath = match[1];
            if (streamPath.startsWith("//")) {
              streamPath = "https:" + streamPath;
            } else if (streamPath.startsWith("/")) {
              streamPath = "https://video.sibnet.ru" + streamPath;
            }
            let sibnetSize = 0;
            try {
              const head = await import_axios9.default.head(streamPath, {
                headers: { "User-Agent": DEFAULT_USER_AGENT, Referer: playerUrl },
                timeout: 5e3,
                validateStatus: () => true,
                ...animeProxyOptions()
              });
              const len = parseInt(String(head.headers?.["content-length"] || "0"), 10);
              if (!isNaN(len) && len > 0) sibnetSize = len;
            } catch {
            }
            const sibnetHeaders = { "User-Agent": DEFAULT_USER_AGENT, "Referer": playerUrl };
            return {
              hostName: "Sibnet",
              url: streamPath,
              type: "direct_mp4",
              headers: sibnetHeaders,
              availableTracks: [
                {
                  resolution: "Original",
                  url: streamPath,
                  fileSizeBytes: sibnetSize || void 0,
                  type: "direct_mp4",
                  headers: sibnetHeaders
                }
              ]
            };
          }
        }
      } catch (err) {
        if (process.env.DEBUG_MEDIA) console.debug(`[STREAM_EXTRACTOR] Sibnet probe error:`, err.message);
      }
    }
    if (lowerUrl.includes("sendvid.com")) {
      try {
        await ensureSamaOrigin();
        const resp = await import_axios9.default.get(playerUrl, {
          headers: {
            "User-Agent": DEFAULT_USER_AGENT,
            "Referer": `${samaOrigin()}/`
          },
          timeout: 6e3,
          validateStatus: () => true,
          ...animeProxyOptions()
        });
        if (resp.status === 200) {
          const html = typeof resp.data === "string" ? resp.data : "";
          const videoSrcMatch = html.match(/<source\s+src="([^"]+)"\s+type="video\/mp4"/i) || html.match(/var\s+video_source\s*=\s*["']([^"']+)["']/i);
          if (videoSrcMatch && videoSrcMatch[1]) {
            const streamUrl = videoSrcMatch[1];
            return {
              hostName: "Sendvid",
              url: streamUrl,
              type: "direct_mp4",
              headers: {
                "User-Agent": DEFAULT_USER_AGENT,
                "Referer": playerUrl
              },
              availableTracks: [
                {
                  resolution: "480P",
                  url: streamUrl,
                  fileSizeBytes: 80 * 1024 * 1024,
                  type: "direct_mp4",
                  headers: { "User-Agent": DEFAULT_USER_AGENT, "Referer": playerUrl }
                },
                {
                  resolution: "360P",
                  url: streamUrl,
                  fileSizeBytes: 50 * 1024 * 1024,
                  type: "direct_mp4",
                  headers: { "User-Agent": DEFAULT_USER_AGENT, "Referer": playerUrl }
                }
              ]
            };
          }
        }
      } catch (err) {
        if (process.env.DEBUG_MEDIA) console.debug(`[STREAM_EXTRACTOR] Sendvid probe error:`, err.message);
      }
    }
    if (lowerUrl.includes("vidmoly.") || lowerUrl.includes("ansembed.") || lowerUrl.includes("topembed.") || lowerUrl.includes("vmpx.")) {
      try {
        await ensureSamaOrigin();
        const resp = await import_axios9.default.get(playerUrl, {
          headers: {
            "User-Agent": DEFAULT_USER_AGENT,
            "Referer": `${samaOrigin()}/`
          },
          timeout: 6e3,
          validateStatus: () => true,
          ...animeProxyOptions()
        });
        if (resp.status === 200) {
          const html = typeof resp.data === "string" ? resp.data : "";
          const unpacked = unpackDeanEdwards(html);
          const combined = html + "\n" + unpacked;
          const sourcesMatch = combined.match(/sources:\s*\[([\s\S]*?)\]/i) || combined.match(/file:\s*["'](https?:\/\/[^"']+\.(?:m3u8|txt)[^"']*)["']/i);
          let fileUrl = "";
          if (sourcesMatch) {
            if (sourcesMatch[1].startsWith("http")) {
              fileUrl = sourcesMatch[1];
            } else {
              const fileInArr = sourcesMatch[1].match(/file:\s*["']([^"']+)["']/i);
              if (fileInArr) fileUrl = fileInArr[1];
            }
          }
          if (!fileUrl) {
            const anyM3u8 = combined.match(/https?:\/\/[^"\x27\s<>]+\.(?:m3u8|txt)[^"\x27\s<>]*/i);
            if (anyM3u8) fileUrl = anyM3u8[0];
          }
          if (fileUrl) {
            const originMatch = playerUrl.match(/^(https?:\/\/[^/]+)/i);
            const playerOrigin = originMatch ? originMatch[1] : "https://vidmoly.to";
            let streamUrl = fileUrl;
            let streamHeaders = {
              "User-Agent": DEFAULT_USER_AGENT,
              "Referer": playerUrl,
              "Origin": playerOrigin
            };
            if (fileUrl.includes(".urlset/")) {
              try {
                const resolvedUrlset = await resolveVidmolyUrlset(fileUrl, streamHeaders);
                if (resolvedUrlset) {
                  streamUrl = resolvedUrlset.mediaPlaylistUrl;
                  streamHeaders = { ...streamHeaders, ...resolvedUrlset.headers };
                }
              } catch {
              }
            }
            const parsedTracks = await fetchHlsTracksAndSizes(streamUrl, streamHeaders.Referer, streamHeaders.Origin);
            return {
              hostName: "VidMoly",
              url: streamUrl,
              type: "hls",
              headers: streamHeaders,
              availableTracks: parsedTracks
            };
          }
        }
      } catch (err) {
        if (process.env.DEBUG_MEDIA) console.debug(`[STREAM_EXTRACTOR] VidMoly probe error:`, err.message);
      }
    }
    {
      const lastResort = await probeGenericPlayerPage(playerUrl);
      if (lastResort) {
        if (process.env.DEBUG_MEDIA) console.debug(`[STREAM_EXTRACTOR] last-resort generic probe HIT for ${playerUrl}`);
        return lastResort;
      }
    }
  } catch (err) {
    if (process.env.DEBUG_MEDIA) {
      console.debug(`[STREAM_EXTRACTOR] Probe note for ${playerUrl}:`, err.message);
    }
  }
  return null;
}
async function resolvePlaylistDurationSeconds(playlistUrl, headers) {
  try {
    const resp = await import_axios9.default.get(playlistUrl, {
      headers,
      timeout: 6e3,
      validateStatus: (st) => st === 200,
      ...animeProxyOptions()
    });
    const body = typeof resp.data === "string" ? resp.data : "";
    if (!body.includes("#EXTINF")) return null;
    let total = 0;
    for (const m of body.matchAll(/#EXTINF:([\d.]+)/g)) {
      total += parseFloat(m[1]);
    }
    return total > 0 ? total : null;
  } catch {
    return null;
  }
}
async function fetchHlsTracksAndSizes(masterUrl, refererUrl, originUrl, fallbackDurationSec = 1440) {
  const tracks = [];
  const reqHeaders = {
    "User-Agent": DEFAULT_USER_AGENT,
    "Referer": refererUrl
  };
  if (originUrl) {
    reqHeaders["Origin"] = originUrl;
  }
  try {
    const resp = await import_axios9.default.get(masterUrl, {
      headers: reqHeaders,
      timeout: 8e3,
      ...animeProxyOptions()
    });
    const manifest = typeof resp.data === "string" ? resp.data : "";
    const lines = manifest.split("\n");
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (line.startsWith("#EXT-X-STREAM-INF")) {
        const bwMatch = line.match(/BANDWIDTH=(\d+)/i);
        const resMatch = line.match(/RESOLUTION=\d+x(\d+)/i);
        const nextUrlLine = lines[i + 1]?.trim();
        if (nextUrlLine && !nextUrlLine.startsWith("#")) {
          const streamUrl = resolveAbsoluteUrl(masterUrl, nextUrlLine);
          const height = resMatch ? parseInt(resMatch[1], 10) : 0;
          const bandwidth = bwMatch ? parseInt(bwMatch[1], 10) : 8e5;
          const durationSeconds = await resolvePlaylistDurationSeconds(streamUrl, reqHeaders) ?? fallbackDurationSec;
          const fileSizeBytes = Math.round(bandwidth * durationSeconds / 8);
          let label = "480P";
          if (height >= 1e3) label = "1080P";
          else if (height >= 700) label = "720P";
          else if (height >= 450) label = "480P";
          else if (height > 0) label = "360P";
          if (!tracks.some((t) => t.resolution === label)) {
            tracks.push({
              resolution: label,
              url: streamUrl,
              bandwidth,
              fileSizeBytes,
              type: "hls",
              headers: reqHeaders
            });
          }
        }
      }
    }
  } catch (err) {
    if (process.env.DEBUG_MEDIA) {
      console.warn(`[STREAM_EXTRACTOR] Error inspecting HLS master:`, err.message);
    }
  }
  const orderMap = { "480P": 1, "360P": 2, "720P": 3, "1080P": 4, "ORIGINAL": 5 };
  tracks.sort((a, b) => (orderMap[a.resolution.toUpperCase()] || 99) - (orderMap[b.resolution.toUpperCase()] || 99));
  return tracks;
}
async function collectMirrorQualityTracks(mirrorUrls, options = {}, probe = (url) => extractMultiHostStream(url, options)) {
  const sorted = [...mirrorUrls || []].sort((a, b) => hostPriority(a) - hostPriority(b));
  let best = null;
  const byLabel = /* @__PURE__ */ new Map();
  const hosts = [];
  for (const mirror of sorted) {
    let extracted = null;
    try {
      extracted = await probe(mirror);
    } catch {
      extracted = null;
    }
    if (!extracted || !extracted.url) continue;
    if (!best) best = extracted;
    const tracks = extracted.availableTracks && extracted.availableTracks.length ? extracted.availableTracks : [];
    let contributed = false;
    for (const t of tracks) {
      const label = (t.resolution || "").toUpperCase();
      if (!label || !t.url || byLabel.has(label)) continue;
      byLabel.set(label, { ...t, headers: t.headers || extracted.headers });
      contributed = true;
    }
    if (contributed && !hosts.includes(extracted.hostName || "miroir")) {
      hosts.push(extracted.hostName || "miroir");
    }
  }
  return { best, tracks: Array.from(byLabel.values()), hosts };
}
function trackHeight(res) {
  const m = (res || "").match(/(\d{3,4})/);
  return m ? parseInt(m[1], 10) : 720;
}
function fastLaneDowngrade(tracks, match) {
  const candidates = tracks.filter((t) => t.url && trackHeight(t.resolution) <= 480);
  if (candidates.length === 0) return null;
  const sizeKey = (t) => t.fileSizeBytes ?? Number.MAX_SAFE_INTEGER;
  const sorted = [...candidates].sort((a, b) => sizeKey(a) - sizeKey(b));
  const lightest = sorted[0];
  if (!lightest || sizeKey(lightest) === Number.MAX_SAFE_INTEGER || lightest === match) return null;
  return lightest;
}
function pickOptimalStream(tracks, requestedRes) {
  if (!tracks || tracks.length === 0) {
    return { resolution: "480P", url: "", type: "hls" };
  }
  if (requestedRes) {
    const wanted = requestedRes.toUpperCase();
    const match = tracks.find((t) => (t.resolution || "").toUpperCase() === wanted);
    if (match) {
      if ((wanted === "480P" || wanted === "360P") && match.fileSizeBytes && match.fileSizeBytes > FAST_LANE_MAX_BYTES) {
        const alt = fastLaneDowngrade(tracks, match);
        if (alt) {
          console.warn(
            `[STREAM_EXTRACTOR] Fast-lane "${wanted}" track is ${(match.fileSizeBytes / 1048576).toFixed(0)} MB (>200 MB) - using lighter ${(alt.resolution || "").toUpperCase()} variant (${((alt.fileSizeBytes || 0) / 1048576).toFixed(0)} MB)`
          );
          return alt;
        }
      }
      return match;
    }
    const byHeight = [...tracks].sort((a, b) => trackHeight(a.resolution) - trackHeight(b.resolution));
    const under = byHeight.filter((t) => trackHeight(t.resolution) <= trackHeight(wanted));
    if (under.length > 0) return under[under.length - 1];
    return byHeight[0];
  }
  const p480 = tracks.find((t) => t.resolution.toUpperCase() === "480P");
  if (p480) return p480;
  const p360 = tracks.find((t) => t.resolution.toUpperCase() === "360P");
  if (p360) return p360;
  const p720 = tracks.find((t) => t.resolution.toUpperCase() === "720P");
  if (p720) return p720;
  return tracks[0];
}
async function resolveCanonicalQualityTrack(mirrorUrls, canonical, probe, options = {}) {
  const realProbe = probe || ((url) => extractMultiHostStream(url, options));
  if (!mirrorUrls || mirrorUrls.length === 0) return null;
  const sorted = [...mirrorUrls].sort((a, b) => hostPriority(a) - hostPriority(b));
  let fallback = null;
  for (const mirror of sorted) {
    let extracted = null;
    try {
      extracted = await realProbe(mirror);
    } catch {
      extracted = null;
    }
    if (!extracted || !extracted.url) continue;
    if (options.requireRealLabel && !(extracted.availableTracks && extracted.availableTracks.length > 0)) {
      console.warn(
        `[STREAM_EXTRACTOR] ${extracted.hostName || "miroir"} : flux sans \xE9tiquette r\xE9elle \u2014 ignor\xE9 (mode strict, ${canonical}).`
      );
      continue;
    }
    const tracks = extracted.availableTracks && extracted.availableTracks.length > 0 ? extracted.availableTracks : [
      {
        resolution: extracted.type === "direct_mp4" ? "Original" : "720P",
        url: extracted.url,
        headers: extracted.headers,
        type: extracted.type
      }
    ];
    const exact = tracks.find((t) => t.url && (t.resolution || "").toUpperCase() === canonical.toUpperCase());
    if (exact) {
      if ((canonical.toUpperCase() === "480P" || canonical.toUpperCase() === "360P") && exact.fileSizeBytes && exact.fileSizeBytes > FAST_LANE_MAX_BYTES) {
        const alt2 = fastLaneDowngrade(tracks, exact);
        if (alt2 && alt2.url) {
          console.warn(
            `[STREAM_EXTRACTOR] Quick "${canonical}" exact match is ${(exact.fileSizeBytes / 1048576).toFixed(0)} MB (>200 MB) - using lighter ${(alt2.resolution || "").toUpperCase()} variant`
          );
          return {
            url: alt2.url,
            headers: alt2.headers || extracted.headers,
            label: (alt2.resolution || canonical).toUpperCase(),
            exact: false,
            mirror
          };
        }
      }
      return {
        url: exact.url,
        headers: exact.headers || extracted.headers,
        label: (exact.resolution || canonical).toUpperCase(),
        exact: true,
        mirror
      };
    }
    const alt = pickOptimalStream(tracks, canonical);
    if (alt && alt.url && !fallback) {
      fallback = {
        url: alt.url,
        headers: alt.headers || extracted.headers,
        label: (alt.resolution || canonical).toUpperCase(),
        exact: false,
        mirror
      };
    }
  }
  if (fallback) return fallback;
  return null;
}
async function downloadWithAllMirrorsFallback(mirrorUrls, preferredRes, outputPath, timeoutMs = 24e4, onProgress) {
  if (!mirrorUrls || mirrorUrls.length === 0) {
    return { success: false, hostName: "None", usedUrl: "" };
  }
  const sortedMirrors = [...mirrorUrls].sort((a, b) => hostPriority(a) - hostPriority(b));
  for (let i = 0; i < sortedMirrors.length; i++) {
    const mirrorUrl = sortedMirrors[i];
    if (isDeadFileSlug(mirrorUrl)) {
      console.warn(`[MIRROR_FALLBACK] Skipping mirror ${i + 1}/${sortedMirrors.length} (file known dead from a recent attempt)`);
      continue;
    }
    try {
      console.log(`[MIRROR_FALLBACK] Probing mirror ${i + 1}/${sortedMirrors.length}: ${mirrorUrl}`);
      const extracted = await extractMultiHostStream(mirrorUrl);
      if (!extracted || !extracted.url) {
        console.warn(`[MIRROR_FALLBACK] Could not extract stream from mirror ${mirrorUrl}`);
        continue;
      }
      let targetStream = extracted;
      if (extracted.availableTracks && extracted.availableTracks.length > 0) {
        const picked = pickOptimalStream(extracted.availableTracks, preferredRes);
        if (picked && picked.url) {
          targetStream = {
            ...extracted,
            url: picked.url,
            type: picked.type || extracted.type,
            headers: picked.headers || extracted.headers
          };
        }
      }
      console.log(`[MIRROR_FALLBACK] Attempting download with host "${targetStream.hostName}" on URL: ${targetStream.url}`);
      const dlSuccess = await executeDirectOrFfmpegDownload(targetStream, outputPath, timeoutMs, onProgress);
      if (dlSuccess && import_fs17.default.existsSync(outputPath) && import_fs17.default.statSync(outputPath).size > 1e3) {
        console.log(`[MIRROR_FALLBACK] Mirror ${targetStream.hostName} succeeded! Size: ${import_fs17.default.statSync(outputPath).size} bytes`);
        return { success: true, hostName: targetStream.hostName, usedUrl: targetStream.url };
      }
      console.warn(`[MIRROR_FALLBACK] Mirror ${targetStream.hostName} download failed or produced empty file. Trying next mirror...`);
      markDeadFileSlug(mirrorUrl);
    } catch (err) {
      console.warn(`[MIRROR_FALLBACK] Error on mirror ${mirrorUrl}: ${err.message}. Trying next mirror...`);
      markDeadFileSlug(mirrorUrl);
    }
  }
  return { success: false, hostName: "Failed", usedUrl: "" };
}
async function prepareLocalHlsPlaylist(playlistUrl, headers) {
  try {
    const resolved = await resolveMediaPlaylistUrl(playlistUrl, headers);
    if (!resolved || !resolved.content) {
      console.warn(`[HLS_PREPARE] Invalid or unreachable playlist content from: ${playlistUrl}`);
      return null;
    }
    const { mediaPlaylistUrl, content: playlistContent } = resolved;
    const lines = playlistContent.split(/\r?\n/);
    const modifiedLines = [];
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) {
        modifiedLines.push(line);
        continue;
      }
      if (trimmed.startsWith("#")) {
        if (trimmed.startsWith("#EXT-X-KEY:")) {
          const uriMatch = trimmed.match(/URI=["']([^"']+)["']/i);
          if (uriMatch && uriMatch[1]) {
            const keyUri = uriMatch[1];
            const absoluteKeyUrl = resolveAbsoluteUrl(mediaPlaylistUrl, keyUri);
            const rewrittenKey = trimmed.replace(uriMatch[1], absoluteKeyUrl);
            modifiedLines.push(rewrittenKey);
            continue;
          }
        }
        if (trimmed.startsWith("#EXT-X-MAP:")) {
          const mapMatch = trimmed.match(/URI=["']([^"']+)["']/i);
          if (mapMatch && mapMatch[1]) {
            const absoluteMapUrl = resolveAbsoluteUrl(mediaPlaylistUrl, mapMatch[1]);
            const rewrittenMap = trimmed.replace(mapMatch[1], absoluteMapUrl);
            modifiedLines.push(rewrittenMap);
            continue;
          }
        }
        modifiedLines.push(line);
      } else {
        const absoluteSegmentUrl = resolveAbsoluteUrl(mediaPlaylistUrl, trimmed);
        modifiedLines.push(absoluteSegmentUrl);
      }
    }
    const tempFilename = `auth_playlist_${import_crypto6.default.randomBytes(8).toString("hex")}.m3u8`;
    const tempPath = import_path12.default.join(import_os8.default.tmpdir(), tempFilename);
    import_fs17.default.writeFileSync(tempPath, modifiedLines.join("\n"), "utf-8");
    if (process.env.DEBUG_MEDIA !== "false") {
      console.log(`[HLS_PREPARE] Generated local authenticated HLS playlist at: ${tempPath}`);
    }
    return tempPath;
  } catch (err) {
    console.error(`[HLS_PREPARE] Error preparing local HLS playlist:`, err.message);
    return null;
  }
}
async function executeDirectOrFfmpegDownload(stream, outputPath, timeoutMs = 4e4, onProgress) {
  try {
    if (!stream.url) return false;
    if (isDeadFileSlug(stream.url)) {
      console.warn(`[STREAM_EXTRACTOR] Skipping known-dead file: ${stream.url.split("?")[0]}`);
      return false;
    }
    if (stream.url.includes(".urlset/")) {
      try {
        const resolvedUrlset = await resolveVidmolyUrlset(stream.url, stream.headers || {});
        if (resolvedUrlset) {
          stream = {
            ...stream,
            url: resolvedUrlset.mediaPlaylistUrl,
            headers: { ...stream.headers, ...resolvedUrlset.headers }
          };
        }
      } catch {
      }
    }
    if (stream.type === "direct_mp4" || stream.url.endsWith(".mp4")) {
      const writer = import_fs17.default.createWriteStream(outputPath);
      const response = await (0, import_axios9.default)({
        method: "get",
        url: stream.url,
        responseType: "stream",
        headers: stream.headers || {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        },
        timeout: timeoutMs,
        ...animeProxyOptions()
      });
      response.data.pipe(writer);
      return new Promise((resolve) => {
        writer.on("finish", () => {
          if (import_fs17.default.existsSync(outputPath) && import_fs17.default.statSync(outputPath).size > 1e3) {
            resolve(true);
          } else {
            resolve(false);
          }
        });
        writer.on("error", () => resolve(false));
      });
    }
    const headers = stream.headers || {};
    try {
      console.log(`[STREAM_EXTRACTOR] Launching primary Cat-Catch style HLS downloader for: ${stream.url}`);
      const catCatchSuccess = await downloadHlsAppLevel(stream.url, outputPath, headers, 24e4, (pct, detail) => {
        if (onProgress) onProgress(pct, detail?.bytesDone);
      });
      if (catCatchSuccess && import_fs17.default.existsSync(outputPath) && import_fs17.default.statSync(outputPath).size > 1e3) {
        console.log(`[STREAM_EXTRACTOR] Primary Cat-Catch HLS download succeeded! Output size: ${import_fs17.default.statSync(outputPath).size} bytes`);
        return true;
      }
      console.warn(`[STREAM_EXTRACTOR] Primary Cat-Catch HLS download failed or returned invalid file. Falling back to legacy network FFmpeg...`);
    } catch (catErr) {
      console.warn(`[STREAM_EXTRACTOR] Error in primary Cat-Catch HLS downloader: ${catErr.message}. Falling back to legacy network FFmpeg...`);
    }
    let userAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
    let headerStr = "";
    for (const [key, value] of Object.entries(headers)) {
      if (key.toLowerCase() === "user-agent") {
        userAgent = value;
      } else {
        headerStr += `${key}: ${value}\r
`;
      }
    }
    const localPlaylistPath = await prepareLocalHlsPlaylist(stream.url, headers);
    const ffmpegInput = localPlaylistPath || stream.url;
    return new Promise((resolve) => {
      const args = [
        "-y",
        // 9.18aaaa : sans whitelist explicite, le demuxer HLS bloque les
        // segments https d'une playlist locale (défaut file,crypto,data).
        "-protocol_whitelist",
        HLS_FFMPEG_PROTOCOL_WHITELIST,
        "-user_agent",
        userAgent,
        "-headers",
        headerStr,
        "-reconnect",
        "1",
        "-reconnect_at_eof",
        "1",
        "-reconnect_streamed",
        "1",
        "-reconnect_delay_max",
        "3",
        "-rw_timeout",
        "10000000",
        "-analyzeduration",
        "5M",
        "-probesize",
        "5M",
        "-i",
        ffmpegInput,
        "-c",
        "copy",
        "-bsf:a",
        "aac_adtstoasc",
        "-movflags",
        "+faststart",
        outputPath
      ];
      const proc = (0, import_child_process4.spawn)(resolvedFfmpegPath, args, { stdio: ["ignore", "ignore", "pipe"] });
      trackSpawn(proc);
      let stderrLog = "";
      proc.stderr?.on("data", (chunk) => {
        stderrLog += chunk.toString();
      });
      const timer = setTimeout(() => {
        try {
          proc.kill("SIGKILL");
        } catch {
        }
        if (localPlaylistPath && import_fs17.default.existsSync(localPlaylistPath)) {
          try {
            import_fs17.default.unlinkSync(localPlaylistPath);
          } catch {
          }
        }
        resolve(false);
      }, timeoutMs);
      proc.on("close", (code) => {
        clearTimeout(timer);
        if (localPlaylistPath && import_fs17.default.existsSync(localPlaylistPath)) {
          try {
            import_fs17.default.unlinkSync(localPlaylistPath);
          } catch {
          }
        }
        if (code === 0 && import_fs17.default.existsSync(outputPath) && import_fs17.default.statSync(outputPath).size > 1e3) {
          resolve(true);
        } else {
          console.warn(`[STREAM_EXTRACTOR] Secondary FFmpeg fallback close code: ${code}. Output size: ${import_fs17.default.existsSync(outputPath) ? import_fs17.default.statSync(outputPath).size : 0} bytes. stderr:`, stderrLog);
          resolve(false);
        }
      });
      proc.on("error", () => {
        clearTimeout(timer);
        if (localPlaylistPath && import_fs17.default.existsSync(localPlaylistPath)) {
          try {
            import_fs17.default.unlinkSync(localPlaylistPath);
          } catch {
          }
        }
        resolve(false);
      });
    });
  } catch (err) {
    console.warn("[STREAM_EXTRACTOR] Download error:", err.message);
    return false;
  }
}
function veevLzwDecode(etext) {
  const lut = /* @__PURE__ */ new Map();
  for (let i = 0; i < 256; i++) lut.set(i, String.fromCharCode(i));
  let n = 256;
  if (!etext) return "";
  let c = etext[0];
  const result = [c];
  for (const char of etext.slice(1)) {
    const code = char.charCodeAt(0);
    const entry = lut.has(code) ? lut.get(code) : c + c[0];
    result.push(entry);
    lut.set(n, c + entry[0]);
    n++;
    c = entry;
  }
  return result.join("");
}
function veevParseRules(ch) {
  const chars = (ch || "").split("");
  let i = 0;
  const nextInt = () => {
    if (i >= chars.length) return 0;
    const t = chars[i++];
    return /\d/.test(t) ? parseInt(t, 10) : 0;
  };
  const count = nextInt();
  if (count === 0) return [];
  const row = [];
  for (let k = 0; k < count; k++) row.push(nextInt());
  return row.reverse();
}
function veevDecodeFinal(encoded, rules) {
  let text = encoded;
  for (const r of rules) {
    if (r === 1) text = text.split("").reverse().join("");
    if (/^[0-9a-fA-F]+$/.test(text) && text.length % 2 === 0) {
      const buf = Buffer.from(text, "hex");
      const dec = buf.toString("utf8");
      if (Buffer.from(dec, "utf8").equals(buf)) text = dec;
    }
    text = text.replace(/dXRmOA==/g, "");
  }
  return text;
}
function buildVeevApiUrl(mediaId, ch) {
  return `https://veev.to/dl?op=player_api&cmd=gi&file_code=${mediaId}&r=https://veev.to&ch=${encodeURIComponent(ch)}&ie=1`;
}
async function extractVeevFamilyStream(playerUrl) {
  try {
    const idMatch = (playerUrl || "").match(/(?:(?:\/\/|\.)|(?:^https?:\/\/))(?:veev|kinoger|poophq|doods)\.(?:to|pw|com)\/[ed]\/([0-9A-Za-z]+)/i);
    if (!idMatch) return null;
    const mediaId = idMatch[1];
    const pageResp = await import_axios9.default.get(`https://veev.to/e/${mediaId}`, {
      headers: { "User-Agent": DEFAULT_USER_AGENT, Referer: "https://veev.to/" },
      timeout: 1e4,
      validateStatus: () => true,
      ...animeProxyOptions()
    });
    if (pageResp.status !== 200 || typeof pageResp.data !== "string") return null;
    const html = pageResp.data;
    const tokenRe = /[.\s'](?:fc|_vvto\[[^\]]*)(?:['\]]*)?\s*[:=]\s*['"]([^'"]+)/g;
    const found = [...html.matchAll(tokenRe)].map((m) => m[1]);
    if (found.length === 0) return null;
    for (const f of [...found].reverse()) {
      const ch = veevLzwDecode(f);
      if (ch === f) continue;
      const apiResp = await import_axios9.default.get(buildVeevApiUrl(mediaId, ch), {
        headers: { "User-Agent": DEFAULT_USER_AGENT, Referer: "https://veev.to/" },
        timeout: 1e4,
        validateStatus: () => true,
        ...animeProxyOptions()
      });
      const file = apiResp.data?.file;
      if (!file || file.file_status !== "OK" || !Array.isArray(file.dv) || file.dv.length === 0) continue;
      const dvString = file.dv[0]?.s;
      if (typeof dvString !== "string" || !dvString) continue;
      const finalLink = veevDecodeFinal(veevLzwDecode(dvString), veevParseRules(ch));
      if (!/^https?:\/\//i.test(finalLink)) continue;
      const isHls = /\.m3u8/i.test(finalLink);
      let tracks = [];
      if (isHls) {
        try {
          tracks = await fetchHlsTracksAndSizes(finalLink, "https://veev.to/", "https://veev.to");
        } catch {
        }
      }
      return {
        hostName: "Dood",
        url: finalLink,
        type: isHls ? "hls" : "direct_mp4",
        headers: { "User-Agent": DEFAULT_USER_AGENT, Referer: "https://veev.to/" },
        availableTracks: tracks
      };
    }
    return null;
  } catch (err) {
    if (process.env.DEBUG_MEDIA) console.debug(`[STREAM_EXTRACTOR] veev/doods probe error (${playerUrl}):`, err.message);
    return null;
  }
}
var import_axios9, import_child_process4, import_fs17, import_os8, import_path12, import_crypto6, EMBED4ME_AES_KEY, EMBED4ME_AES_IV, DEFAULT_USER_AGENT, NAKANIME_GENERIC_PLAYER_HINTS, XUPLOAD_URL_RE, EMBED_RESTRICTED_MARKER, XUPLOAD_FALLBACK_REFERERS, FAST_LANE_MAX_BYTES, HLS_FFMPEG_PROTOCOL_WHITELIST;
var init_animeStreamExtractor = __esm({
  "src/bot/services/animeStreamExtractor.ts"() {
    "use strict";
    import_axios9 = __toESM(require("axios"), 1);
    init_urlSafety();
    init_samaOrigin();
    import_child_process4 = require("child_process");
    init_spawnRegistry();
    import_fs17 = __toESM(require("fs"), 1);
    import_os8 = __toESM(require("os"), 1);
    import_path12 = __toESM(require("path"), 1);
    import_crypto6 = __toESM(require("crypto"), 1);
    init_hlsDownloader();
    init_scrapingProxy();
    init_ffmpeg();
    EMBED4ME_AES_KEY = Buffer.from("kiemtienmua911ca", "utf8");
    EMBED4ME_AES_IV = Buffer.from("1234567890oiuytr", "utf8");
    DEFAULT_USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
    NAKANIME_GENERIC_PLAYER_HINTS = [
      "movearnpre",
      "ovaltinecdn",
      "uqload",
      "vidzy",
      "luluvdo",
      "lulustream",
      "lplaygo",
      "oneupload",
      "mivalyo",
      "dingtezuni",
      "smoothpre",
      "dramiyos"
    ];
    XUPLOAD_URL_RE = /^https?:\/\/[^\s"'\\]+$/;
    EMBED_RESTRICTED_MARKER = "Video embed restricted";
    XUPLOAD_FALLBACK_REFERERS = ["https://lecteurvideo.com/"];
    FAST_LANE_MAX_BYTES = 200 * 1024 * 1024;
    HLS_FFMPEG_PROTOCOL_WHITELIST = "file,crypto,data,https,http,tcp,tls";
  }
});

// src/bot/commands/novabox.ts
function estimateBatchNeedMB(perEpisodeMB, episodes) {
  const per = Math.max(1, Number(perEpisodeMB) || 75);
  const count = Math.max(1, Number(episodes) || 1);
  return Math.min(MAX_BATCH_TOTAL_MB, Math.max(50, Math.ceil(per * count * 1.5)));
}
function sanitizeFilename2(name) {
  return name.replace(/[^a-zA-Z0-9_\-\[\]]/g, "_").replace(/__+/g, "_").replace(/^_+|_+$/g, "");
}
function buildEpisodeFilename(animeClean, lang, res, formattedSeason, formattedEpisode) {
  return sanitizeFilename2(`${animeClean}_${lang}_${res}_${formattedSeason}_${formattedEpisode}`) + ".mp4";
}
async function isPublicFetchTarget(rawUrl, label) {
  try {
    if (await isSafeDownloadUrl(rawUrl)) return true;
  } catch {
  }
  console.warn(`[NOVABOX] Blocked unsafe ${label}: ${rawUrl}`);
  return false;
}
function parseLeadingSourceFlag(raw) {
  const q = String(raw || "").trim();
  const m = /^(as|va|jt)[ \t]+(.+)$/i.exec(q);
  if (m && m[2].trim().length >= 2) {
    return { source: m[1].toLowerCase(), rest: m[2].trim() };
  }
  return { source: effectiveDefaultSource(), rest: q };
}
async function searchAnime(query, source = effectiveDefaultSource()) {
  let results;
  try {
    results = await searchAnimeBySource(query, source);
  } catch (err) {
    const status = err?.response?.status;
    if (status !== 403 && status !== 503) throw err;
    console.warn(`[NOVABOX] ${sourceLogLabel(source)} : HTTP ${status} sur \xAB ${query} \xBB \u2014 nouvel essai dans 1,5 s`);
    await new Promise((resolve) => setTimeout(resolve, 1500));
    results = await searchAnimeBySource(query, source);
  }
  console.log(`[NOVABOX] ${sourceLogLabel(source)} search: ${results.length} result(s) for "${query}"`);
  return results;
}
async function getSamaPageWithRetry(url, timeoutMs = 12e3) {
  const attempt = async () => {
    const res = await import_axios10.default.get(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
      },
      timeout: timeoutMs,
      ...animeProxyOptions()
    });
    return String(res.data ?? "");
  };
  try {
    return await attempt();
  } catch (e) {
    const status = e?.response?.status;
    const transient = !status || status === 429 || status === 502 || status === 503 || status === 504;
    if (!transient) throw e;
    console.warn(
      `[NOVABOX] page catalogue ${status ?? (e?.code || e?.message)} (transitoire) \u2014 nouvel essai dans 1,5 s : ${url}`
    );
    await new Promise((r) => setTimeout(r, 1500));
    return await attempt();
  }
}
async function parseSeasons(animeUrl) {
  if (isNakanimeUrl(animeUrl)) {
    return nakanimeSeasons(animeUrl);
  }
  if (!await isPublicFetchTarget(animeUrl, "season page")) return [];
  const html = await getSamaPageWithRetry(animeUrl);
  const seasons = [];
  const regex = /panneauAnime\s*\(\s*["']([^"']+)["']\s*,\s*["']([^"']+)["']\s*\)/g;
  let match;
  while ((match = regex.exec(html)) !== null) {
    const name = match[1];
    const subPath = match[2];
    if (name.toLowerCase() === "nom" || subPath.toLowerCase() === "url") {
      continue;
    }
    const baseUrl = animeUrl.endsWith("/") ? animeUrl : animeUrl + "/";
    seasons.push({
      name,
      subPath,
      url: baseUrl + subPath + "/"
    });
  }
  return seasons;
}
function samaSiblingLanguageSubPath(subPath, wantLang) {
  const want = wantLang === "VF" ? "vf" : "vostfr";
  const parts = String(subPath || "").split("/").filter(Boolean);
  if (parts.length === 0) return null;
  const last = parts[parts.length - 1].toLowerCase();
  if (last === want) return null;
  if (last === "vf" || last === "vostfr" || last === "vost") {
    parts[parts.length - 1] = want;
    return parts.join("/");
  }
  return parts.join("/") + "/" + want;
}
function samaSeasonPageLooksReal(html) {
  const h = String(html || "");
  if (!h) return false;
  if (/Page introuvable/i.test(h)) return false;
  return /lien:|epsJeton|panneauAnime/i.test(h);
}
async function defaultSamaLanguageProbe(url) {
  const attempt = async () => {
    try {
      if (!await isPublicFetchTarget(url, "language probe")) return { ok: false, failure: "cible non publique" };
      const res = await import_axios10.default.get(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        },
        timeout: 8e3,
        ...animeProxyOptions()
      });
      if (res.status !== 200) return { ok: false, status: res.status, failure: `HTTP ${res.status}` };
      return { ok: true, status: 200, html: String(res.data ?? "") };
    } catch (e) {
      const status = e?.response?.status;
      return { ok: false, status, failure: status ? `HTTP ${status}` : String(e?.code || e?.message || e) };
    }
  };
  const waitMs = Math.max(0, 350 - (Date.now() - lastSamaLanguageProbeAt));
  if (waitMs > 0) await new Promise((r) => setTimeout(r, waitMs));
  lastSamaLanguageProbeAt = Date.now();
  let result = await attempt();
  if (!result.ok && result.status !== 404) {
    await new Promise((r) => setTimeout(r, 1200));
    lastSamaLanguageProbeAt = Date.now();
    const retried = await attempt();
    if (!retried.ok) {
      console.warn(`[NOVABOX] sonde langue : ${url} \u2192 ${retried.failure} (apr\xE8s retry) \u2014 saison non ajout\xE9e`);
      return false;
    }
    result = retried;
  } else if (!result.ok) {
    return false;
  }
  const looksReal = samaSeasonPageLooksReal(result.html || "");
  if (!looksReal) {
    console.log(`[NOVABOX] sonde langue : ${url} \u2192 200 sans signature d'\xE9pisodes (page coquille ?)`);
  }
  return looksReal;
}
async function enrichSamaSeasons(seasons, wantLang, baseUrl, probe = defaultSamaLanguageProbe) {
  if (seasons.some((s) => s.language === wantLang)) return seasons;
  const base = baseUrl.endsWith("/") ? baseUrl : baseUrl + "/";
  const known = new Set(seasons.map((s) => s.subPath));
  const out = [...seasons];
  let probes = 0;
  for (const s of seasons) {
    if (probes >= SAMA_LANGUAGE_PROBE_CAP) break;
    const sibling = samaSiblingLanguageSubPath(s.subPath, wantLang);
    if (!sibling || known.has(sibling)) continue;
    known.add(sibling);
    probes++;
    let exists = false;
    try {
      exists = await probe(base + sibling + "/");
    } catch {
      exists = false;
    }
    if (exists) {
      out.push({ name: s.name, subPath: sibling, url: base + sibling + "/", language: wantLang });
      console.log(
        `[NOVABOX] sonde langue ${wantLang} : ${sibling} existe (hors panneauAnime) \u2014 saison ajout\xE9e`
      );
    }
  }
  return out;
}
async function parseEpisodes(jsUrl) {
  if (isNakanimeUrl(jsUrl)) {
    return nakanimeEpisodePlayers(jsUrl.replace(/episodes\.js$/, "").replace(/\/$/, ""));
  }
  const samaSeasonUrl = jsUrl.replace(/episodes\.js.*$/, "");
  try {
    if (await isPublicFetchTarget(samaSeasonUrl, "season page")) {
      const html = await getSamaPageWithRetry(samaSeasonUrl);
      const refs = parseSamaSeasonRefs(html);
      if (refs) return await resolveSamaLienRefs(samaSeasonUrl, refs);
    }
  } catch (e) {
    console.log(`[NOVABOX] page saison (episodes 9.20) indisponible : ${e instanceof Error ? e.message : e}`);
    return {};
  }
  if (!await isPublicFetchTarget(jsUrl, "episode list")) return {};
  try {
    const res = await import_axios10.default.get(jsUrl, {
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
      },
      timeout: 8e3,
      ...animeProxyOptions()
    });
    const jsContent = res.data;
    const regex = /(?:var|\/\/var|\/\/\/var)\s+eps(\d+)\s*=\s*\[([\s\S]*?)\]\s*;/gi;
    let match;
    const episodeLists = {};
    while ((match = regex.exec(jsContent)) !== null) {
      const listId = parseInt(match[1]);
      const arrayStr = match[2];
      const urlRegex = /'([^']+)'|"([^"]+)"/g;
      let urlMatch;
      const urls = [];
      while ((urlMatch = urlRegex.exec(arrayStr)) !== null) {
        urls.push(urlMatch[1] || urlMatch[2]);
      }
      if (urls.length > 0) {
        episodeLists[listId] = urls;
      }
    }
    return episodeLists;
  } catch (e) {
    console.log(`[NOVABOX] episodes.js indisponible : ${e instanceof Error ? e.message : e}`);
    return {};
  }
}
function isNakanimeVfLabel(language) {
  const l = (language || "").toUpperCase().replace(/\s+/g, "");
  return l.includes("VF") && !l.includes("VOSTFR") && !l.includes("VOST");
}
function splitMirrorsByLanguage(episodes, labels, epIndex, language) {
  const primary = [];
  const secondary = [];
  const wantVf = (language || "").toUpperCase() === "VF";
  const hasLabels = !!labels && Object.keys(labels).length > 0;
  for (const listId of Object.keys(episodes || {}).map(Number).sort((a, b) => a - b)) {
    const url = episodes?.[listId]?.[epIndex];
    if (!url) continue;
    const listIsVf = hasLabels ? isNakanimeVfLabel(labels[listId]?.language || "") : false;
    const bucket = listIsVf === wantVf || !hasLabels ? primary : secondary;
    if (!bucket.includes(url)) bucket.push(url);
  }
  if (primary.length === 0) return { primary: secondary, secondary: [] };
  return { primary, secondary };
}
function voiranimeSelectableEpisodes(all) {
  const numbered = all.filter((e) => e.n > 0);
  return numbered.length > 0 ? numbered : all;
}
async function fillVoiranimePlayers(session, indices) {
  if (!session.voiranimeEpisodes || !session.voiranimeAnimeUrl) return;
  const lists = session.episodes || { 1: new Array(session.voiranimeEpisodes.length).fill("") };
  const labels = session.episodeListLabels || {};
  const MIRROR_LISTS = [1, 2, 3];
  for (const k of MIRROR_LISTS) {
    lists[k] = lists[k] && lists[k].length === session.voiranimeEpisodes.length ? lists[k] : new Array(session.voiranimeEpisodes.length).fill("");
  }
  try {
    for (const idx of indices) {
      const ep = session.voiranimeEpisodes[idx];
      if (!ep) continue;
      const mirrors = await voiranimeEpisodeMirrors(ep.url);
      MIRROR_LISTS.forEach((k, i) => {
        const url = mirrors[i];
        if (url) lists[k][idx] = url;
      });
    }
  } catch {
  }
  for (const k of MIRROR_LISTS) {
    if ((lists[k] || []).some(Boolean)) {
      const first = (lists[k] || []).find(Boolean) || "";
      let host = "miroir";
      try {
        host = new URL(first).hostname;
      } catch {
      }
      labels[k] = { host, language: session.selectedLanguage || "VF" };
    }
  }
  session.episodes = lists;
  session.episodeListLabels = labels;
}
function applyPolicyToSession(session, wantLang) {
  const result = applyLanguagePolicy(session.sourceSeasons || [], wantLang, session.source);
  if (result.status === "ok") {
    session.seasons = result.seasons;
    session.languages = languagesOf(session.sourceSeasons || []);
    session.selectedLanguage = result.language;
  }
  return result;
}
async function wireSessionSeasons(session, chosen, wantLang) {
  if (session.source === "va") {
    const entries = session.fullVaResults || session.searchResults || [];
    session.sourceSeasons = entries.map((e, i) => ({
      name: e.title,
      subPath: e.slug || `${i}`,
      url: e.url,
      isVoiranime: true,
      language: e.language ?? null
    }));
    session.animeUrl = chosen.url;
  } else if (session.source === "jt") {
    const seasons = await jetanimesSeasons(chosen.url);
    session.sourceSeasons = [];
    for (const s of seasons) {
      const push = (name, subPath, language) => {
        session.sourceSeasons.push({
          name,
          subPath,
          url: chosen.url,
          isJetanimes: true,
          jtSeason: s.seasonNumber,
          jtLanguage: language,
          language
        });
      };
      if (s.mixed) {
        push(`Saison ${s.seasonNumber} (VF)`, `saison${s.seasonNumber}/vf`, "VF");
        push(`Saison ${s.seasonNumber} (VOSTFR)`, `saison${s.seasonNumber}/vostfr`, "VOSTFR");
      } else {
        push(`Saison ${s.seasonNumber}`, `saison${s.seasonNumber}`, s.language);
      }
    }
    session.animeUrl = chosen.url;
  } else {
    const parsed = await parseSeasons(chosen.url);
    let seasons = parsed.map((s) => ({ ...s, language: samaSubPathLanguage(s.subPath) }));
    seasons = await enrichSamaSeasons(seasons, wantLang, chosen.url);
    session.sourceSeasons = seasons;
  }
  const result = applyPolicyToSession(session, wantLang);
  if (result.status === "ok") {
    console.log(
      `[NOVABOX] ${sourceLogLabel(session.source)} wiring: ${result.seasons.length} season(s) in ${result.language}${result.header ? " (langue demand\xE9e absente \u2014 autre langue list\xE9e)" : ""}`
    );
  }
  return result;
}
var import_axios10, SESSION_TIMEOUT, MAX_BATCH_EPISODES, MAX_BATCH_TOTAL_MB, BATCH_ADVICE_THRESHOLD, lastSamaLanguageProbeAt, SAMA_LANGUAGE_PROBE_CAP;
var init_novabox = __esm({
  "src/bot/commands/novabox.ts"() {
    "use strict";
    init_episodeWatchService();
    import_axios10 = __toESM(require("axios"), 1);
    init_tempDownloadManager();
    init_mediaReuseStore();
    init_downloadPage();
    init_batchRecap();
    init_scrapingProxy();
    init_samaEpisodes();
    init_samaOrigin();
    init_nakanimeClient();
    init_animeChoices();
    init_animeSources();
    init_voiranimeClient();
    init_jetanimesClient();
    init_jikanClient();
    init_urlSafety();
    init_batchDownloadManager();
    init_diskClaims();
    init_batchZipManager();
    init_hlsDownloader();
    init_progressMessenger();
    init_liveSocket();
    init_mediaToolkit();
    init_videoSlim();
    init_slimOffer();
    init_voiranimeClient();
    init_memoryGuard();
    init_animeStreamExtractor();
    init_quickAnimeParser();
    init_animeSources();
    SESSION_TIMEOUT = 10 * 60 * 1e3;
    MAX_BATCH_EPISODES = Math.max(1, Number(process.env.NEBULA_NOVABOX_MAX_EPISODES || 12));
    MAX_BATCH_TOTAL_MB = Math.max(1, Number(process.env.NEBULA_NOVABOX_MAX_BATCH_MB || 2048));
    BATCH_ADVICE_THRESHOLD = Math.max(1, Number(process.env.NEBULA_NOVABOX_BATCH_ADVICE || 5));
    lastSamaLanguageProbeAt = 0;
    SAMA_LANGUAGE_PROBE_CAP = 24;
  }
});

// src/pipeline.ts
var pipeline_exports = {};
__export(pipeline_exports, {
  applyLanguagePolicy: () => applyLanguagePolicy,
  buildEpisodeFilename: () => buildEpisodeFilename,
  effectiveDefaultSource: () => effectiveDefaultSource,
  enrichSamaSeasons: () => enrichSamaSeasons,
  estimateBatchNeedMB: () => estimateBatchNeedMB,
  fillVoiranimePlayers: () => fillVoiranimePlayers,
  isNakanimeVfLabel: () => isNakanimeVfLabel,
  isVoiranimeEntryUrl: () => isVoiranimeEntryUrl,
  languagesOf: () => languagesOf,
  lastVoiranimeEpisodesFailure: () => lastVoiranimeEpisodesFailure,
  nvEpisodeFilename: () => nvEpisodeFilename,
  parseEpisodes: () => parseEpisodes,
  parseLeadingSourceFlag: () => parseLeadingSourceFlag,
  parseSeasons: () => parseSeasons,
  samaSeasonPageLooksReal: () => samaSeasonPageLooksReal,
  samaSiblingLanguageSubPath: () => samaSiblingLanguageSubPath,
  samaSubPathLanguage: () => samaSubPathLanguage,
  searchAnime: () => searchAnime,
  splitMirrorsByLanguage: () => splitMirrorsByLanguage,
  voiranimeEpisodes: () => voiranimeEpisodes,
  voiranimeSeasonLanguages: () => voiranimeSeasonLanguages,
  voiranimeSelectableEpisodes: () => voiranimeSelectableEpisodes,
  wireSessionSeasons: () => wireSessionSeasons
});
function isVoiranimeEntryUrl(url) {
  try {
    const host = new URL(String(url)).hostname.toLowerCase();
    if (host.replace(/[-_.]/g, "").startsWith("voiranime")) return true;
    const raw = String(process.env.NEBULA_VOIRANIME_URL || "").trim();
    if (raw) {
      try {
        if (new URL(raw).hostname.toLowerCase() === host) return true;
      } catch (e) {
        console.debug(`[isVoiranimeEntryUrl] invalid NEBULA_VOIRANIME_URL: ${e}`);
      }
    }
    return false;
  } catch (e) {
    console.debug(`[isVoiranimeEntryUrl] invalid URL input: ${e}`);
    return false;
  }
}
function nvEpisodeFilename(anime, lang, res, seasonNum, episode) {
  const seasonTag = typeof seasonNum === "number" ? "S" + String(seasonNum).padStart(2, "0") : /^s/i.test(seasonNum) ? seasonNum.toUpperCase() : "S" + seasonNum;
  const formattedEpisode = "E" + String(episode).padStart(2, "0");
  return buildEpisodeFilename(anime, lang, res, seasonTag, formattedEpisode);
}
var init_pipeline = __esm({
  "src/pipeline.ts"() {
    "use strict";
    init_novabox();
    init_novabox();
    init_animeSources();
    init_voiranimeClient();
  }
});

// src/bot.ts
var bot_exports = {};
__export(bot_exports, {
  setSubAdmin: () => setSubAdmin
});
module.exports = __toCommonJS(bot_exports);
var import_fs26 = __toESM(require("fs"), 1);
var import_crypto10 = require("crypto");

// src/emoji.ts
var import_fs3 = __toESM(require("fs"), 1);

// src/env.ts
var import_fs2 = __toESM(require("fs"), 1);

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
  if (dir.endsWith(import_path.default.join("nv", "src"))) return import_path.default.resolve(dir, "..");
  return process.cwd();
}
function nvHome() {
  return process.env.NV_HOME || repoRoot();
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
function ensureNvDirs() {
  import_fs.default.mkdirSync(nvDataDir(), { recursive: true });
  import_fs.default.mkdirSync(nvDownloadsDir(), { recursive: true });
}

// src/env.ts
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

// src/emoji.ts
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
    mtime = import_fs3.default.statSync(nvEnvFile()).mtimeMs;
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
function inlineKeyboard(rows) {
  return { inline_keyboard: rows.filter((r) => r.length > 0) };
}
function nextPollDelayMs(consecutiveFailures) {
  const fails = Math.max(1, Math.floor(consecutiveFailures));
  return Math.min(3e3 * 2 ** Math.min(fails - 1, 5), 6e4);
}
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
var NV_MENU_BUTTONS = [
  [{ text: "\u{1F50E} Rechercher" }, { text: "\u{1F525} Trends" }],
  [{ text: "\u{1F3B2} Random" }, { text: "\u{1F4DA} Biblioth\xE8que" }],
  [{ text: "\u{1F514} Mes suivis" }, { text: "\u{1F4E5} T\xE9l\xE9chargements" }],
  [{ text: "\u2699\uFE0F Param\xE8tres" }, { text: "\u2754 Aide" }]
];
function menuReplyMarkup() {
  return { keyboard: NV_MENU_BUTTONS, resize_keyboard: true, is_persistent: true };
}
function hiddenReplyMarkup() {
  return { remove_keyboard: true };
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
    const fs27 = await import("fs");
    const { Readable: Readable2 } = await import("stream");
    let size;
    try {
      size = fs27.statSync(filePath).size;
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
        for await (const chunk of fs27.createReadStream(filePath, { highWaterMark: 1 << 16 })) {
          yield chunk;
        }
        yield postamble;
      }
      return Readable2.toWeb(Readable2.from(gen()));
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

// src/access.ts
function isOwnerFrom(fromId, ownerId) {
  if (!ownerId) return false;
  return String(fromId ?? "") === String(ownerId.trim());
}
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
function isSubAdminFrom(fromId, subAdminIds2) {
  const id = String(fromId ?? "");
  return subAdminIds2.some((s) => String(s).trim() === id);
}
function isAdminFrom(fromId, ownerId, subAdminIds2) {
  return isOwnerFrom(fromId, ownerId) || isSubAdminFrom(fromId, subAdminIds2);
}

// src/users.ts
var import_fs4 = __toESM(require("fs"), 1);
var import_path2 = __toESM(require("path"), 1);
function usersFile() {
  return import_path2.default.join(nvDataDir(), "users.json");
}
function readAll() {
  try {
    const parsed = JSON.parse(import_fs4.default.readFileSync(usersFile(), "utf8"));
    if (parsed && typeof parsed === "object" && parsed.users && typeof parsed.users === "object") {
      return parsed.users;
    }
  } catch (e) {
    console.debug(`[nv users] readAll failed: ${e}`);
  }
  return {};
}
function writeAll(users) {
  try {
    import_fs4.default.mkdirSync(nvDataDir(), { recursive: true });
    const tmp = `${usersFile()}.tmp-${process.pid}`;
    import_fs4.default.writeFileSync(tmp, JSON.stringify({ users }, null, 2), "utf8");
    import_fs4.default.renameSync(tmp, usersFile());
  } catch (e) {
    console.warn(`[nv] registre utilisateurs non sauvegard\xE9 : ${e?.message || e}`);
  }
}
function listUserRecords() {
  return Object.values(readAll()).filter((u) => u && Number.isFinite(Number(u.tgId)));
}
function findUserRecord(tgId) {
  return readAll()[String(Number(tgId))];
}
function bannedStatus(record, now) {
  const ban = record?.banned;
  if (!ban) return false;
  if (ban.kind === "temp") {
    const until = Number(ban.until);
    if (!Number.isFinite(until) || until <= now) return false;
    return ban;
  }
  return ban;
}
function isUserBanned(tgId, now) {
  const status = bannedStatus(findUserRecord(tgId), now);
  return status ? status : null;
}
function touchUser(from) {
  const tgId = Number(from?.id);
  if (!Number.isFinite(tgId) || tgId <= 0) return;
  const now = Date.now();
  const users = readAll();
  const key = String(tgId);
  const prev = users[key];
  const firstName = String(from.first_name ?? "").slice(0, 64) || void 0;
  const lastName = String(from.last_name ?? "").slice(0, 64) || void 0;
  const username = String(from.username ?? "").slice(0, 64) || void 0;
  const identityChanged = !prev || prev.firstName !== firstName || prev.lastName !== lastName || prev.username !== username;
  if (!prev) {
    users[key] = {
      tgId,
      firstName,
      lastName,
      username,
      firstSeenAt: now,
      lastSeenAt: now,
      searches: 0,
      downloads: 0,
      episodes: 0
    };
    writeAll(users);
    return;
  }
  if (identityChanged) {
    prev.firstName = firstName;
    prev.lastName = lastName;
    prev.username = username;
    prev.lastSeenAt = now;
    writeAll(users);
    return;
  }
  if (now - Number(prev.lastSeenAt || 0) > 6e4) {
    prev.lastSeenAt = now;
    writeAll(users);
  }
}
function bumpUserStats(tgId, delta) {
  const key = String(Number(tgId));
  if (key === "NaN" || key === "0") return;
  const users = readAll();
  const prev = users[key];
  if (!prev) return;
  if (delta.searches) prev.searches = Math.max(0, (prev.searches || 0) + delta.searches);
  if (delta.downloads) prev.downloads = Math.max(0, (prev.downloads || 0) + delta.downloads);
  if (delta.episodes) prev.episodes = Math.max(0, (prev.episodes || 0) + delta.episodes);
  writeAll(users);
}
function parseBanDuration(text, now) {
  const raw = String(text || "").trim().toLowerCase();
  if (!raw) return null;
  if (raw === "perm" || raw === "permanent" || raw === "definitif" || raw === "d\xE9finitif" || raw === "def") {
    return { kind: "perm" };
  }
  const m = /^(?:(\d+)j)?(?:(\d+)h)?(?:(\d+)m?)?$/.exec(raw.replace(/\s+/g, ""));
  if (!m || !m[1] && !m[2] && !m[3]) return null;
  const days = Number(m[1] || 0);
  const hours = Number(m[2] || 0);
  const minutes = Number(m[3] || 0);
  if (days === 0 && hours === 0 && minutes === 0) return null;
  const ms = ((days * 24 + hours) * 60 + minutes) * 6e4;
  return { kind: "temp", until: now + ms };
}
function banUser(tgId, ban, protectedIds) {
  const key = String(Number(tgId));
  if (key === "NaN" || key === "0") return { ok: false, error: "Id Telegram invalide." };
  if (protectedIds.map(String).includes(key)) {
    return { ok: false, error: "Le propri\xE9taire ne peut pas \xEAtre banni." };
  }
  const users = readAll();
  const prev = users[key] ?? {
    tgId: Number(tgId),
    firstSeenAt: Date.now(),
    lastSeenAt: Date.now(),
    searches: 0,
    downloads: 0,
    episodes: 0
  };
  prev.banned = ban;
  users[key] = prev;
  writeAll(users);
  return { ok: true };
}
function unbanUser(tgId, protectedIds) {
  const key = String(Number(tgId));
  if (key === "NaN" || key === "0") return { ok: false, error: "Id Telegram invalide." };
  if (protectedIds.map(String).includes(key)) {
    return { ok: false, error: "Le statut du propri\xE9taire est prot\xE9g\xE9." };
  }
  const users = readAll();
  const prev = users[key];
  if (!prev || !prev.banned) return { ok: false, error: "Cet utilisateur n'est pas banni." };
  delete prev.banned;
  writeAll(users);
  return { ok: true };
}
function roleOf(tgId, ownerId, subAdminIds2) {
  if (String(ownerId || "").trim() === String(Number(tgId))) return "owner";
  if (subAdminIds2.map(String).includes(String(Number(tgId)))) return "subadmin";
  return "guest";
}
function userViews(ownerId, subAdminIds2, now = Date.now()) {
  return listUserRecords().map((u) => {
    const role = roleOf(u.tgId, ownerId, subAdminIds2);
    const ban = role === "owner" ? false : bannedStatus(u, now);
    return {
      tgId: Number(u.tgId),
      role,
      firstName: u.firstName,
      lastName: u.lastName,
      username: u.username,
      firstSeenAt: Number(u.firstSeenAt || 0),
      lastSeenAt: Number(u.lastSeenAt || 0),
      searches: Number(u.searches || 0),
      downloads: Number(u.downloads || 0),
      episodes: Number(u.episodes || 0),
      banned: ban ? { ...ban } : false
    };
  });
}
function wipeUserPersonalData(tgId, protectedIds, deps) {
  const chatId = Number(tgId);
  const favorites = deps.removeFavoritesOf(chatId);
  const watchlist = deps.removeWatchOf(chatId);
  const history = deps.wipeHistoryOf(chatId);
  const ban = isUserBanned(chatId, Date.now());
  const record = {
    tgId: chatId,
    favorites,
    watchlist,
    historyViews: history.views,
    historySearches: history.searches,
    historyDownloads: history.downloads,
    userRecord: "removed",
    banStillActive: Boolean(ban)
  };
  const key = String(chatId);
  const isProtected = protectedIds.map(String).includes(key);
  if (isProtected) {
    record.userRecord = "protected";
    return record;
  }
  const users = readAll();
  const prev = users[key];
  if (!prev) {
    record.userRecord = "removed";
    return record;
  }
  if (ban) {
    users[key] = { tgId: prev.tgId, firstSeenAt: prev.firstSeenAt, lastSeenAt: prev.lastSeenAt, searches: 0, downloads: 0, episodes: 0, banned: prev.banned };
    writeAll(users);
    record.userRecord = "kept-banned";
    return record;
  }
  delete users[key];
  writeAll(users);
  return record;
}

// src/cb.ts
function encodeCb(cb) {
  switch (cb.scope) {
    case "res":
      return `r|${cb.index}`;
    case "lang":
      return `l|${cb.lang}`;
    case "sez":
      return `s|${cb.index}`;
    case "ep":
      return `e|${cb.episode}`;
    case "pg":
      return `g|${cb.page}`;
    case "go":
      return "o";
    case "all":
      return "a";
    case "rng":
      return "R";
    case "clr":
      return "c";
    case "dl":
      return `d|${cb.quality}`;
    case "back":
      return `b|${cb.to}`;
    case "menu":
      return "m";
    case "status":
      return "t";
    case "purge":
      return "p";
    case "purge!":
      return "P";
    case "purgeall":
      return "pa";
    case "purgeall!":
      return "PA";
    case "cancel":
      return "x";
    case "keyboard":
      return "K";
    case "hidekb":
      return "k";
    case "trends":
      return "tr";
    // "t" est pris par "status" (collision détectée par le test codec)
    case "trendspage":
      return `T|${cb.page}`;
    case "random":
      return "D";
    case "library":
      return "B";
    case "settings":
      return "S";
    case "setlang":
      return `sd|${cb.lang}`;
    case "notify":
      return "n";
    case "watch":
      return "w+";
    case "unwatch":
      return "w-";
    case "watchopen":
      return `wo|${cb.index}`;
    case "watchdel":
      return `wx|${cb.index}`;
    case "watchnotify":
      return `wn|${cb.index}`;
    case "fav":
      return "f+";
    case "unfav":
      return "f-";
    case "favmenu":
      return "F";
    case "favpage":
      return `Fp|${cb.page}`;
    case "favopen":
      return `Fo|${cb.index}`;
    case "favdel":
      return `Fx|${cb.index}`;
    case "favset":
      return `Fs|${cb.key}=${cb.value}`;
    case "favsearch":
      return "FR";
    case "hist":
      return `H|${cb.tab === "search" ? "s" : cb.tab === "view" ? "v" : "d"}`;
    case "histopen":
      return `Ho|${cb.at ?? cb.index}`;
    case "histsearch":
      return `Hq|${cb.at ?? cb.index}`;
    case "histdel":
      return cb.at != null && cb.tab ? `Hx|${cb.tab === "search" ? "s" : "v"}|${cb.at}` : `Hx|${cb.index}`;
    case "histdl":
      return `HD|${cb.at ?? cb.index}`;
    case "histdlpage":
      return `HP|${cb.at ?? cb.index}|${cb.page}`;
    case "histclear":
      return "HC";
    case "histclear!":
      return "HX";
    case "profile":
      return "u";
    case "watchmenu":
      return "W";
    case "dlretry":
      return "R2";
    case "userlist":
      return "ul";
    case "userpage":
      return `up|${cb.page}`;
    case "userstats":
      return "us";
    case "flgo":
      return "fl";
    case "flno":
      return "flx";
  }
}
var AT_MARK = 1e12;
function decodeCb(data) {
  const parts = String(data || "").split("|");
  switch (parts[0]) {
    case "r":
      return parts.length === 2 && /^\d+$/.test(parts[1]) ? { scope: "res", index: Number(parts[1]) } : null;
    case "l":
      return parts[1] === "VF" || parts[1] === "VOSTFR" ? { scope: "lang", lang: parts[1] } : null;
    case "s":
      return parts.length === 2 && /^\d+$/.test(parts[1]) ? { scope: "sez", index: Number(parts[1]) } : null;
    case "e":
      return parts.length === 2 && /^\d+$/.test(parts[1]) ? { scope: "ep", episode: Number(parts[1]) } : null;
    case "g":
      return parts.length === 2 && /^\d+$/.test(parts[1]) ? { scope: "pg", page: Number(parts[1]) } : null;
    case "o":
      return { scope: "go" };
    case "a":
      return { scope: "all" };
    case "R":
      return { scope: "rng" };
    case "c":
      return { scope: "clr" };
    case "d":
      return parts.length === 2 && parts[1] ? { scope: "dl", quality: parts[1] } : null;
    case "b":
      return parts[1] === "res" || parts[1] === "lang" || parts[1] === "sez" || parts[1] === "grid" ? { scope: "back", to: parts[1] } : null;
    case "m":
      return { scope: "menu" };
    case "t":
      return { scope: "status" };
    case "p":
      return { scope: "purge" };
    case "P":
      return { scope: "purge!" };
    case "pa":
      return { scope: "purgeall" };
    case "PA":
      return { scope: "purgeall!" };
    case "x":
      return { scope: "cancel" };
    case "K":
      return { scope: "keyboard" };
    case "k":
      return { scope: "hidekb" };
    case "tr":
      return { scope: "trends" };
    case "T":
      return parts.length === 2 && /^\d+$/.test(parts[1]) ? { scope: "trendspage", page: Number(parts[1]) } : null;
    case "D":
      return { scope: "random" };
    case "B":
      return { scope: "library" };
    case "S":
      return { scope: "settings" };
    case "sd":
      return parts[1] === "VF" || parts[1] === "VOSTFR" ? { scope: "setlang", lang: parts[1] } : null;
    case "n":
      return { scope: "notify" };
    case "w+":
      return { scope: "watch" };
    case "w-":
      return { scope: "unwatch" };
    case "wo":
      return parts.length === 2 && /^\d+$/.test(parts[1]) ? { scope: "watchopen", index: Number(parts[1]) } : null;
    case "wx":
      return parts.length === 2 && /^\d+$/.test(parts[1]) ? { scope: "watchdel", index: Number(parts[1]) } : null;
    case "wn":
      return parts.length === 2 && /^\d+$/.test(parts[1]) ? { scope: "watchnotify", index: Number(parts[1]) } : null;
    case "f+":
      return { scope: "fav" };
    case "f-":
      return { scope: "unfav" };
    case "F":
      return { scope: "favmenu" };
    case "Fp":
      return parts.length === 2 && /^\d+$/.test(parts[1]) ? { scope: "favpage", page: Number(parts[1]) } : null;
    case "Fo":
      return parts.length === 2 && /^\d+$/.test(parts[1]) ? { scope: "favopen", index: Number(parts[1]) } : null;
    case "Fx":
      return parts.length === 2 && /^\d+$/.test(parts[1]) ? { scope: "favdel", index: Number(parts[1]) } : null;
    case "Fs": {
      if (parts.length !== 2) return null;
      const m = /^(lang|format|sort)=(.+)$/.exec(parts[1]);
      if (!m) return null;
      return { scope: "favset", key: m[1], value: m[2] };
    }
    case "FR":
      return { scope: "favsearch" };
    case "H":
      return parts[1] === "s" || parts[1] === "v" || parts[1] === "d" ? { scope: "hist", tab: parts[1] === "s" ? "search" : parts[1] === "v" ? "view" : "dl" } : { scope: "hist", tab: "view" };
    // 9.51 (audit B5) : un nombre ≥ AT_MARK (horodatage ~1,7e12) = identifiant
    // STABLE ; en dessous = indice legacy des boutons d'avant le fix. Les
    // VIEUX écrans restent cliquables (dégradation gracieuse).
    case "Ho":
      if (parts.length === 2 && /^\d+$/.test(parts[1])) {
        const n = Number(parts[1]);
        return n >= AT_MARK ? { scope: "histopen", at: n } : { scope: "histopen", index: n };
      }
      return null;
    case "Hq":
      if (parts.length === 2 && /^\d+$/.test(parts[1])) {
        const n = Number(parts[1]);
        return n >= AT_MARK ? { scope: "histsearch", at: n } : { scope: "histsearch", index: n };
      }
      return null;
    case "Hx":
      if (parts.length === 3 && /^[sv]$/.test(parts[1]) && /^\d+$/.test(parts[2])) {
        return {
          scope: "histdel",
          tab: parts[1] === "s" ? "search" : "view",
          at: Number(parts[2])
        };
      }
      return parts.length === 2 && /^\d+$/.test(parts[1]) ? { scope: "histdel", index: Number(parts[1]) } : null;
    case "HD":
      if (parts.length === 2 && /^\d+$/.test(parts[1])) {
        const n = Number(parts[1]);
        return n >= AT_MARK ? { scope: "histdl", at: n } : { scope: "histdl", index: n };
      }
      return null;
    case "HP":
      if (parts.length === 3 && /^\d+$/.test(parts[1]) && /^\d+$/.test(parts[2])) {
        const n = Number(parts[1]);
        return n >= AT_MARK ? { scope: "histdlpage", at: n, page: Number(parts[2]) } : { scope: "histdlpage", index: n, page: Number(parts[2]) };
      }
      return null;
    case "HC":
      return { scope: "histclear" };
    case "HX":
      return { scope: "histclear!" };
    case "u":
      return { scope: "profile" };
    case "W":
      return { scope: "watchmenu" };
    case "R2":
      return { scope: "dlretry" };
    case "ul":
      return { scope: "userlist" };
    case "up":
      return parts.length === 2 && /^\d+$/.test(parts[1]) ? { scope: "userpage", page: Number(parts[1]) } : null;
    case "us":
      return { scope: "userstats" };
    case "fl":
      return parts.length === 1 ? { scope: "flgo" } : null;
    case "flx":
      return parts.length === 1 ? { scope: "flno" } : null;
    default:
      return null;
  }
}
var EPISODES_PER_PAGE = 30;
var EPISODES_PER_ROW = 5;
var MAX_RESULT_BUTTONS = 8;
function parseEpisodeRange(input, total) {
  const out = /* @__PURE__ */ new Set();
  for (const chunk of String(input || "").split(/[,;\s]+/)) {
    if (!chunk) continue;
    const m = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(chunk);
    if (!m) return [];
    const a = Number(m[1]);
    const b = m[2] ? Number(m[2]) : a;
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    if (hi < 1 || lo > total) continue;
    for (let ep = Math.max(1, lo); ep <= Math.min(total, hi); ep++) out.add(ep);
  }
  return Array.from(out).sort((x, y) => x - y);
}
function episodeGridRows(total, page, selected) {
  const sel = selected ?? /* @__PURE__ */ new Set();
  const start = page * EPISODES_PER_PAGE + 1;
  const end = Math.min(total, start + EPISODES_PER_PAGE - 1);
  const row = [];
  for (let ep = start; ep <= end; ep++) row.push(sel.has(ep) ? `\u2705${ep}` : String(ep));
  const rows = [];
  for (let i = 0; i < row.length; i += EPISODES_PER_ROW) {
    rows.push(row.slice(i, i + EPISODES_PER_ROW));
  }
  return rows;
}
function pageCountFor(total) {
  return Math.max(1, Math.ceil(total / EPISODES_PER_PAGE));
}
function paginationRow(total, page) {
  const pages = pageCountFor(total);
  if (pages <= 1) return [];
  const buttons = [];
  if (page > 0) buttons.push({ label: "\u23EA", page: page - 1 });
  buttons.push({ label: `${page + 1}/${pages}`, page: -1 });
  if (page < pages - 1) buttons.push({ label: "\u23E9", page: page + 1 });
  return buttons;
}

// src/bot.ts
init_pipeline();

// src/delivery.ts
init_batchDownloadManager();

// src/EpisodePipeline.ts
var import_fs18 = __toESM(require("fs"), 1);
var import_os9 = __toESM(require("os"), 1);
var import_path13 = __toESM(require("path"), 1);
init_animeStreamExtractor();
init_mediaToolkit();
init_mediaReuseStore();
init_batchRecap();
init_pipeline();
init_pipeline();
init_batchDownloadManager();
init_tempDownloadManager();
var DEFAULT_TIMEOUT_MS = 24e4;
var MIN_FILE_SIZE = 1e3;
function qualityRankOf(label) {
  const m = /(\d{3,4})/.exec(String(label || ""));
  return m ? parseInt(m[1], 10) : 0;
}
function honestQualityLabel(requestedRes, realHeight) {
  const wanted = /480/.test(requestedRes || "") ? 480 : /720/.test(requestedRes || "") ? 720 : /1080/.test(requestedRes || "") ? 1080 : /360/.test(requestedRes || "") ? 360 : 480;
  const h = Math.floor(Number(realHeight) || 0);
  if (h <= 0) return null;
  const palier = h >= 1e3 ? 1080 : h >= 700 ? 720 : h >= 430 ? 480 : h >= 340 ? 360 : null;
  if (palier == null || palier === wanted) return null;
  return `${palier}P`;
}
var EpisodePipeline = class {
  constructor(params, jobId, deps = {}) {
    this.params = params;
    this.jobId = jobId;
    this.deps = {
      download: deps.download ?? downloadWithAllMirrorsFallback,
      probe: deps.probe ?? probeVideoInfo,
      onProgress: deps.onProgress ?? (() => {
      }),
      onLog: deps.onLog ?? ((msg) => console.log(`[EpisodePipeline] ${msg}`))
    };
  }
  log(msg) {
    this.deps.onLog(msg);
  }
  /** Execute the pipeline for a single episode. */
  async run(epNum) {
    const epIndex = epNum - 1;
    const { animeTitle, seasonTag, lang, resolution } = this.params;
    const reuseKey = animeReuseKey(animeTitle, seasonTag, epNum, lang, resolution);
    try {
      const cached2 = lookupMediaReuse(reuseKey);
      if (cached2) {
        const cacheOutcome = await this.tryServeFromCache(cached2, reuseKey, epNum, resolution);
        if (cacheOutcome) return cacheOutcome;
      }
    } catch (e) {
      this.log(`cache lookup failed for E${String(epNum).padStart(2, "0")}: ${String(e).slice(0, 100)} \u2014 proceeding to download`);
    }
    const downloadOutcome = await this.downloadEpisode(epNum, epIndex, resolution);
    if (downloadOutcome) return downloadOutcome;
    return { kind: "fail", epNum, error: "All mirrors exhausted" };
  }
  /** Try to serve episode from reuse cache. Returns outcome if served, null if cache rejected. */
  async tryServeFromCache(cached2, reuseKey, epNum, requestedRes) {
    const { animeTitle, seasonTag, lang } = this.params;
    const probe = this.deps.probe;
    let realCache = null;
    try {
      const probedCache = await probe(cached2.filePath);
      realCache = honestQualityLabel(requestedRes, probedCache.height) ?? fastLaneMismatch(requestedRes, cached2.bytes, probedCache.height);
    } catch (e) {
      this.log(`cache probe failed for E${String(epNum).padStart(2, "0")}: ${String(e).slice(0, 120)} \u2014 proceeding without cache honesty check`);
    }
    if (realCache && qualityRankOf(realCache) > qualityRankOf(requestedRes)) {
      this.log(`cache ${requestedRes} rejected for E${String(epNum).padStart(2, "0")}: real file is ${realCache} \u2014 re-downloading requested quality`);
      return null;
    }
    let filename = nvEpisodeFilename(animeTitle, lang, requestedRes, seasonTag, epNum);
    let honestLabel;
    if (realCache) {
      filename = nvEpisodeFilename(animeTitle, lang, realCache, seasonTag, epNum);
      honestLabel = realCache;
    }
    const rec = registerTempDownload(cached2.filePath, filename, {
      noCopy: true,
      jobId: this.jobId,
      ownerTgId: this.params.ownerTgId
    });
    await updateEpisodeProgress(this.jobId, epNum, {
      status: "completed",
      progressPercent: 100,
      sizeMB: rec.sizeMB,
      downloadUrl: rec.downloadUrl
    });
    return {
      kind: "link",
      epNum,
      filename,
      downloadUrl: rec.downloadUrl,
      sizeMB: rec.sizeMB,
      expiresAt: rec.expiresAt,
      fromCache: true,
      honestLabel
    };
  }
  /** Download episode from mirror tiers with quality resolution. */
  async downloadEpisode(epNum, epIndex, resolution) {
    const { animeTitle, seasonTag, lang, episodes, labels, refererHint } = this.params;
    await updateEpisodeProgress(this.jobId, epNum, { status: "downloading", progressPercent: 35 });
    const filename = nvEpisodeFilename(animeTitle, lang, resolution, seasonTag, epNum);
    const localPath = import_path13.default.join(import_os9.default.tmpdir(), `nv_${Date.now()}_${epNum}_${filename}`);
    const resolveOpts = refererHint ? { refererHint } : {};
    const { primary, secondary } = splitMirrorsByLanguage(episodes, labels, epIndex, lang);
    let success = false;
    let lastError = "Stream unavailable";
    let finalFilename = filename;
    let honestLabel;
    let downloadedBytes = 0;
    for (const tier of [primary, secondary]) {
      if (success || tier.length === 0) continue;
      if (/^720P$/i.test(resolution)) {
        const voeOutcome = await this.tryVoeMirrors(tier, resolution, localPath, epNum, resolveOpts);
        if (voeOutcome) {
          success = true;
          lastError = "";
          downloadedBytes = import_fs18.default.statSync(localPath).size;
          break;
        }
      }
      const canonicalOutcome = await this.tryCanonicalTrack(tier, resolution, localPath, epNum, resolveOpts);
      if (canonicalOutcome) {
        success = true;
        lastError = "";
        downloadedBytes = import_fs18.default.statSync(localPath).size;
        break;
      }
      if (!success && /^720P$/i.test(resolution)) {
        const fallbackOutcome2 = await this.try720FallbackChain(tier, localPath, epNum, resolveOpts);
        if (fallbackOutcome2) {
          success = true;
          lastError = "";
          downloadedBytes = import_fs18.default.statSync(localPath).size;
          break;
        }
      }
      const fallbackOutcome = await this.tryFallbackDownload(tier, resolution, localPath, epNum);
      if (fallbackOutcome.success) {
        success = true;
        lastError = "";
        downloadedBytes = import_fs18.default.statSync(localPath).size;
        break;
      }
      if (fallbackOutcome.error) {
        lastError = fallbackOutcome.error;
      }
    }
    if (!success) {
      if (import_fs18.default.existsSync(localPath)) {
        try {
          import_fs18.default.unlinkSync(localPath);
        } catch (e) {
          this.log(`failed to cleanup partial download for E${String(epNum).padStart(2, "0")}: ${String(e).slice(0, 100)}`);
        }
      }
      await updateEpisodeProgress(this.jobId, epNum, { status: "failed", progressPercent: 0, error: lastError });
      return { kind: "fail", epNum, error: lastError };
    }
    const honestyResult = await this.verifyAndFixQuality(localPath, resolution, animeTitle, lang, seasonTag, epNum);
    finalFilename = honestyResult.filename;
    honestLabel = honestyResult.honestLabel;
    const reuseKey = animeReuseKey(animeTitle, seasonTag, epNum, lang, resolution);
    try {
      storeMediaReuse(reuseKey, localPath, finalFilename);
    } catch (e) {
      this.log(`storeMediaReuse failed for ${reuseKey}: ${String(e).slice(0, 100)} \u2014 cache not updated`);
    }
    if (honestLabel) {
      try {
        storeMediaReuse(
          animeReuseKey(animeTitle, seasonTag, epNum, lang, honestLabel),
          localPath,
          finalFilename
        );
      } catch (e) {
        this.log(`storeMediaReuse (honestLabel) failed for ${honestLabel}: ${String(e).slice(0, 100)}`);
      }
    }
    const episodeBytes = downloadedBytes || import_fs18.default.statSync(localPath).size;
    let tempDownload = null;
    if (wouldExceedTempQuota(episodeBytes)) {
      const cachedNow = lookupMediaReuse(reuseKey);
      if (cachedNow) {
        try {
          tempDownload = registerTempDownload(cachedNow.filePath, finalFilename, {
            noCopy: true,
            jobId: this.jobId,
            ownerTgId: this.params.ownerTgId
          });
          this.log(`\u{1F5C4}\uFE0F Coffre plein \u2014 \xE9p. ${epNum} servi sans copie depuis le cache.`);
        } catch (e) {
          this.log(`registerTempDownload (noCopy) failed: ${String(e).slice(0, 100)} \u2014 will try moveFile`);
        }
      }
    }
    if (!tempDownload) {
      try {
        tempDownload = registerTempDownload(localPath, finalFilename, {
          moveFile: true,
          jobId: this.jobId,
          ownerTgId: this.params.ownerTgId
        });
      } catch (err) {
        if (import_fs18.default.existsSync(localPath)) {
          try {
            import_fs18.default.unlinkSync(localPath);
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
      downloadUrl: tempDownload.downloadUrl
    });
    return {
      kind: "link",
      epNum,
      filename: finalFilename,
      downloadUrl: tempDownload.downloadUrl,
      sizeMB: tempDownload.sizeMB,
      expiresAt: tempDownload.expiresAt,
      fromCache: false,
      honestLabel
    };
  }
  /** Try VOE mirrors for 720P (exact file_tag label required). */
  async tryVoeMirrors(tier, resolution, localPath, epNum, resolveOpts) {
    const { onLog, onProgress } = this.deps;
    const voeOnly = tier.filter((u) => isVoeStyleUrl(u));
    if (voeOnly.length === 0) {
      onLog(`${resolution}: no VOE mirrors in tier (${tier.length} total)`);
      return false;
    }
    try {
      const voeTrack = await resolveCanonicalQualityTrack(voeOnly, resolution, void 0, {
        ...resolveOpts,
        requireRealLabel: true
      });
      if (voeTrack?.url && voeTrack.exact) {
        const ok = await executeDirectOrFfmpegDownload(
          { url: voeTrack.url, headers: voeTrack.headers ?? {} },
          localPath,
          DEFAULT_TIMEOUT_MS,
          (pct) => onProgress(epNum, pct)
        );
        if (ok && import_fs18.default.existsSync(localPath) && import_fs18.default.statSync(localPath).size > MIN_FILE_SIZE) {
          onLog(`piste ${resolution} VOE: \xE9tiquette exacte (file_tag) via ${voeTrack.mirror}`);
          return true;
        }
        onLog(`${resolution} VOE: download failed via ${voeTrack.mirror} \u2014 continuing`);
      } else if (voeTrack?.url) {
        onLog(`${resolution} VOE: no exact label (found ${voeTrack.label}) \u2014 continuing`);
      } else {
        onLog(`${resolution} VOE: no track extracted (${voeOnly.length} VOE mirrors)`);
      }
    } catch (e) {
      onLog(`${resolution} VOE: probe failed (${String(e).slice(0, 100)}) \u2014 continuing`);
    }
    return false;
  }
  /** Try canonical quality track (exact label match). */
  async tryCanonicalTrack(tier, resolution, localPath, epNum, resolveOpts) {
    const { onLog, onProgress } = this.deps;
    const is720 = /^720P$/i.test(resolution);
    try {
      const canonicalOpts = is720 ? { ...resolveOpts, requireRealLabel: true } : resolveOpts;
      const canonical = await resolveCanonicalQualityTrack(tier, resolution, void 0, canonicalOpts);
      if (canonical?.url) {
        if (!is720 || canonical.exact) {
          const ok = await executeDirectOrFfmpegDownload(
            { url: canonical.url, headers: canonical.headers ?? {} },
            localPath,
            DEFAULT_TIMEOUT_MS,
            (pct) => onProgress(epNum, pct)
          );
          if (ok && import_fs18.default.existsSync(localPath) && import_fs18.default.statSync(localPath).size > MIN_FILE_SIZE) {
            onLog(`piste exacte ${resolution}: ${canonical.exact ? "exact label" : `best approx (${canonical.label})`} via ${canonical.mirror}`);
            return true;
          }
        } else {
          onLog(`${resolution}: no exact label on mirrors (approx ${canonical.label} available) \u2014 will try in fallback chain`);
        }
      }
    } catch (e) {
      onLog(`${resolution}: canonical probe failed (${String(e).slice(0, 100)}) \u2014 continuing`);
    }
    return false;
  }
  /** 720P fallback chain: 720 → 480 exact → 1080 approx. */
  async try720FallbackChain(tier, localPath, epNum, resolveOpts) {
    const { onLog, onProgress } = this.deps;
    try {
      const alt480 = await resolveCanonicalQualityTrack(tier, "480P", void 0, resolveOpts);
      if (alt480?.url && alt480.exact) {
        const ok = await executeDirectOrFfmpegDownload(
          { url: alt480.url, headers: alt480.headers ?? {} },
          localPath,
          DEFAULT_TIMEOUT_MS,
          (pct) => onProgress(epNum, pct)
        );
        if (ok && import_fs18.default.existsSync(localPath) && import_fs18.default.statSync(localPath).size > MIN_FILE_SIZE) {
          onLog(`720P unavailable \u2192 480P served (chain 720\u2192480\u21921080) via ${alt480.mirror}`);
          return true;
        }
      }
    } catch (e) {
      onLog(`480P fallback: probe failed (${String(e).slice(0, 100)})`);
    }
    try {
      const alt1080 = await resolveCanonicalQualityTrack(tier, "1080P", void 0, {
        ...resolveOpts,
        requireRealLabel: false
        // Allow approximation for final fallback
      });
      if (alt1080?.url) {
        const ok = await executeDirectOrFfmpegDownload(
          { url: alt1080.url, headers: alt1080.headers ?? {} },
          localPath,
          DEFAULT_TIMEOUT_MS,
          (pct) => onProgress(epNum, pct)
        );
        if (ok && import_fs18.default.existsSync(localPath) && import_fs18.default.statSync(localPath).size > MIN_FILE_SIZE) {
          onLog(`720P unavailable \u2192 1080P approx served (chain 720\u2192480\u21921080) via ${alt1080.mirror}`);
          return true;
        }
      }
    } catch (e) {
      onLog(`1080P approx fallback: probe failed (${String(e).slice(0, 100)})`);
    }
    return false;
  }
  /** Final fallback: downloadWithAllMirrorsFallback (original novabox behavior). */
  async tryFallbackDownload(tier, resolution, localPath, epNum) {
    const { download, onProgress, onLog } = this.deps;
    try {
      const result = await download(
        tier,
        resolution,
        localPath,
        DEFAULT_TIMEOUT_MS,
        (pct) => onProgress(epNum, pct)
      );
      if (result.success && import_fs18.default.existsSync(localPath) && import_fs18.default.statSync(localPath).size > MIN_FILE_SIZE) {
        return { success: true };
      }
      if (!result.success) {
        const error = result.hostName ? `mirrors ${result.hostName} unavailable` : "Stream unavailable";
        return { success: false, error };
      }
    } catch (e) {
      const error = String(e?.message || e);
      onLog(`fallback download error: ${error}`);
      return { success: false, error };
    }
    return { success: false, error: "Stream unavailable" };
  }
  /** Verify downloaded file quality with ffprobe, fix filename if mismatch. */
  async verifyAndFixQuality(localPath, requestedRes, animeTitle, lang, seasonTag, epNum) {
    const { onLog } = this.deps;
    const probe = this.deps.probe;
    let filename = nvEpisodeFilename(animeTitle, lang, requestedRes, seasonTag, epNum);
    let honestLabel;
    try {
      const stSize = import_fs18.default.statSync(localPath).size;
      const probed = await probe(localPath).catch(() => null);
      const real = (probed ? honestQualityLabel(requestedRes, probed.height) : null) ?? (probed ? null : fastLaneMismatch(requestedRes, stSize, null)) ?? (probed ? fastLaneMismatch(requestedRes, stSize, probed.height) : null);
      if (real) {
        filename = nvEpisodeFilename(animeTitle, lang, real, seasonTag, epNum);
        honestLabel = real;
        onLog(`Quality real E${String(epNum).padStart(2, "0")}: ${real} (requested ${requestedRes}, ${Math.round(stSize / 1e6)} MB) \u2014 label corrected`);
      }
    } catch (e) {
      onLog(`quality verification failed for E${String(epNum).padStart(2, "0")}: ${String(e).slice(0, 100)}`);
    }
    return { filename, honestLabel };
  }
};
function createEpisodePipeline(params, jobId, deps) {
  return new EpisodePipeline(params, jobId, deps);
}

// src/delivery.ts
init_diskClaims();
init_tempDownloadManager();
init_pipeline();
var MAX_BATCH_TOTAL_MB2 = Math.max(1, Number(process.env.NEBULA_NOVABOX_MAX_BATCH_MB || 2048));
function initNvDelivery(publicBaseUrl) {
  updateServerBaseUrl(normalizePublicBaseUrl(publicBaseUrl));
  loadPersistedTempRegistry();
  purgeStartupOrphans();
  sweepExpiredDownloads();
}
async function activeJobIds() {
  const jobs = await getAllBatchJobs();
  return new Set(
    jobs.filter((j) => j.status === "downloading" || j.status === "packaging").map((j) => j.id)
  );
}
async function nvPurgeOwnedBy(ownerTgId) {
  const active = await activeJobIds();
  const records = listTempRecords();
  const mine = records.filter((r) => r.ownerTgId === Number(ownerTgId));
  const mineActive = mine.filter((r) => r.jobId && active.has(r.jobId));
  const minePurgeable = mine.filter((r) => !(r.jobId && active.has(r.jobId)));
  const othersCount = records.filter(
    (r) => r.ownerTgId !== void 0 && r.ownerTgId !== Number(ownerTgId)
  ).length;
  const unknownCount = records.filter((r) => r.ownerTgId === void 0).length;
  const result = purgeTempRecords(minePurgeable.map((r) => r.token));
  return {
    deletedCount: result.deletedCount,
    freedMB: Math.round(result.deletedBytes / 1048576 * 10) / 10,
    failedCount: result.failedCount,
    activeSkipped: mineActive.length,
    othersCount,
    unknownCount
  };
}
async function nvPurgeAll() {
  const active = await activeJobIds();
  const records = listTempRecords();
  const purgeable = records.filter((r) => !(r.jobId && active.has(r.jobId)));
  const activeSkipped = records.length - purgeable.length;
  const result = purgeTempRecords(purgeable.map((r) => r.token));
  const zip = cleanupExpiredZipFiles();
  const freedBytes = result.deletedBytes + zip.freedBytes;
  return {
    deletedCount: result.deletedCount + zip.cleanedFiles,
    freedMB: Math.round(freedBytes / 1048576 * 10) / 10,
    failedCount: result.failedCount,
    activeSkipped,
    othersCount: 0,
    unknownCount: 0,
    sweptCount: zip.cleanedFiles
  };
}
function nvDeliveryStats() {
  const stats = getTempStorageStats();
  return { totalMB: stats.totalMB, links: listTempRecords().length };
}
async function nvRecentJobs() {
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
      sizeMB: e.sizeMB
    })),
    error: j.error
  }));
}
async function nvIsJobActive(jobId) {
  if (!jobId) return false;
  const job = await getBatchJob(jobId);
  return job !== null && (job.status === "downloading" || job.status === "packaging");
}
function nvDiskGuard(jobId, episodeNumbers, perEpisodeMB) {
  const needMB = estimateBatchNeedMB(perEpisodeMB, episodeNumbers.length);
  const claim = acquireDiskClaim(jobId, needMB * 1024 * 1024);
  if (claim.ok) return { ok: true };
  const availableBytes = availableForNewClaims();
  const perEpisodeNeedMB = estimateBatchNeedMB(perEpisodeMB, 1);
  const maxFits = availableBytes === null ? 0 : Math.floor(availableBytes / (perEpisodeNeedMB * 1024 * 1024));
  return { ok: false, error: claim.error || "Garde disque : r\xE9clamation refus\xE9e.", maxFits };
}
async function runNvEpisode(params, epNum, jobId, deps = {}) {
  const pipelineParams = {
    animeTitle: params.animeTitle,
    seasonTag: params.seasonTag,
    lang: params.lang,
    resolution: params.resolution,
    episodeNumbers: params.episodeNumbers,
    episodes: params.episodes,
    labels: params.labels,
    ownerTgId: params.ownerTgId ? Number(params.ownerTgId) : void 0,
    refererHint: params.refererHint
  };
  const pipeline = createEpisodePipeline(pipelineParams, jobId, {
    download: deps.download,
    probe: deps.probe,
    onProgress: deps.onProgress,
    onLog: (msg) => console.log(`[runNvEpisode] ${msg}`)
  });
  const outcome = await pipeline.run(epNum);
  return outcome;
}
async function runNvBatch(params, deps = {}) {
  const batchJob = await createBatchJob({
    animeTitle: params.animeTitle,
    season: params.seasonName,
    resolution: params.resolution,
    language: params.lang,
    totalEpisodes: params.episodeNumbers.length,
    episodeNumbers: params.episodeNumbers
  });
  await updateJobStatus(
    batchJob.id,
    "downloading",
    `Traitement de ${params.episodeNumbers.length} \xE9pisode(s)`
  );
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
      totalMB: 0
    };
  }
  const links = [];
  const failed = [];
  const deferred = [];
  const qualityLies = [];
  let totalMB = 0;
  let quotaExceeded = false;
  const retriedEpisodes = /* @__PURE__ */ new Set();
  const TRANSIENT_EPISODE_ERROR = /timeout|timed?[\s-]?out|econn|etimedout|eai_again|enotfound|ehostunreach|enetunreach|socket[\s-]?hang[\s-]?up|network|502|503|429/i;
  for (const epNum of params.episodeNumbers) {
    const { enforceMemoryHeadroom: enforceMemoryHeadroom2 } = await Promise.resolve().then(() => (init_memoryGuard(), memoryGuard_exports));
    const level = await enforceMemoryHeadroom2(`nv batch E${String(epNum).padStart(2, "0")}`);
    if (level === "critical") {
      deferred.push({ epNum, reason: "Pression RAM critique \u2014 r\xE9essaie dans quelques minutes" });
      continue;
    }
    if (quotaExceeded) {
      deferred.push({ epNum, reason: `Quota du lot atteint (${MAX_BATCH_TOTAL_MB2} Mo)` });
      continue;
    }
    let outcome = await runNvEpisode(params, epNum, batchJob.id, deps);
    if (outcome.kind === "fail" && !retriedEpisodes.has(epNum) && TRANSIENT_EPISODE_ERROR.test(outcome.error)) {
      retriedEpisodes.add(epNum);
      console.warn(
        `[nv] E${String(epNum).padStart(2, "0")} \xE9chec transitoire (${outcome.error}) \u2014 nouvel essai dans 1,5 s`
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
        expiresAt: outcome.expiresAt
      });
      totalMB += outcome.sizeMB;
      if (totalMB > MAX_BATCH_TOTAL_MB2) quotaExceeded = true;
      if (outcome.honestLabel) {
        qualityLies.push({
          epNum: outcome.epNum,
          real: outcome.honestLabel,
          sizeMB: Math.round(outcome.sizeMB)
        });
      }
    } else if (outcome.kind === "fail") {
      failed.push(outcome.epNum);
    } else {
      deferred.push({ epNum, reason: outcome.reason });
    }
    deps.onEpisode?.(outcome);
    await enforceMemoryHeadroom2(`nv batch E${String(epNum).padStart(2, "0")} done`);
  }
  await updateJobStatus(
    batchJob.id,
    links.length > 0 ? "completed" : "failed",
    deferred.length > 0 ? `Lot pr\xEAt (partiel \u2014 ${deferred.length} diff\xE9r\xE9(s))` : links.length > 0 ? "Batch download ready" : "No streams could be resolved"
  );
  return { jobId: batchJob.id, diskGuard, links, failed, deferred, qualityLies, totalMB };
}

// src/bot.ts
init_tempDownloadManager();
init_animeStreamExtractor();

// src/ui.ts
var NV_MARK = "\u25C6 <b>nv</b>";
var NV_RULE = "\u25AC\u25AC\u25AC\u25AC\u25AC\u25AC\u25AC\u25AC\u25AC\u25AC";
function esc(text) {
  return String(text ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function cut(text, max) {
  const s = String(text ?? "");
  return s.length > max ? `${s.slice(0, max - 1)}\u2026` : s;
}
function bar(pct, width = 10) {
  const p = Math.max(0, Math.min(100, Math.round(pct)));
  const filled = Math.round(p / 100 * width);
  return "\u25B0".repeat(filled) + "\u25B1".repeat(width - filled);
}
function watchStamp(ts, timeZone) {
  const date = new Date(ts);
  const tz = String(timeZone || "").trim();
  for (const candidate of tz ? [tz, void 0] : [void 0]) {
    try {
      const fmt = new Intl.DateTimeFormat("fr-FR", {
        day: "2-digit",
        month: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        ...candidate ? { timeZone: candidate } : {}
      });
      return fmt.format(date);
    } catch (e) {
      console.debug(`[ui] watchStamp Intl failed for tz=${candidate}: ${e}`);
    }
  }
  return `${String(date.getDate()).padStart(2, "0")}/${String(date.getMonth() + 1).padStart(2, "0")} ${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}
function epTag(n) {
  return `E${String(n).padStart(2, "0")}`;
}
function qualityDot(label) {
  switch (String(label || "").toUpperCase()) {
    case "1080P":
    case "2160P":
      return "\u{1F7E3}";
    case "720P":
      return "\u{1F535}";
    case "480P":
    case "360P":
      return "\u26A1";
    default:
      return "\u25C6";
  }
}
function fmtMB(mb) {
  const v = Math.round(mb);
  if (v >= 1024) return `${(v / 1024).toFixed(1).replace(".", ",")} Go`;
  return `${v} Mo`;
}
function kv(key, value) {
  return `${key} ${value}`;
}
function episodeList(numbers, max = 24) {
  const sorted = [...numbers].sort((a, b) => a - b);
  const parts = [];
  let start = 0;
  for (let i = 1; i <= sorted.length; i++) {
    if (i === sorted.length || sorted[i] !== sorted[i - 1] + 1) {
      const a = sorted[start];
      const b = sorted[i - 1];
      parts.push(a === b ? epTag(a) : `${epTag(a)}\u2013${epTag(b)}`);
      start = i;
    }
  }
  if (parts.length > max) return `${parts.slice(0, max).join(" \xB7 ")} \u2026`;
  return parts.join(" \xB7 ");
}
function pageSlice(total, page, perPage = 30) {
  const start = page * perPage + 1;
  const end = Math.min(total, start + perPage - 1);
  const pages = Math.max(1, Math.ceil(total / perPage));
  return `\xC9pisodes ${start}\u2013${end} \xB7 page ${page + 1}/${pages}`;
}

// src/store.ts
var import_fs19 = __toESM(require("fs"), 1);
var import_path14 = __toESM(require("path"), 1);
function settingsFile() {
  return import_path14.default.join(nvDataDir(), "settings.json");
}
function loadSettings(fallback) {
  try {
    const raw = import_fs19.default.readFileSync(settingsFile(), "utf8");
    const parsed = JSON.parse(raw);
    return {
      defaultLang: parsed.defaultLang === "VOSTFR" ? "VOSTFR" : parsed.defaultLang === "VF" ? "VF" : fallback.defaultLang,
      notify: typeof parsed.notify === "boolean" ? parsed.notify : fallback.notify
    };
  } catch (e) {
    console.debug(`[nv store] loadSettings fallback: ${e}`);
    return { ...fallback };
  }
}
function saveSettings(settings) {
  try {
    import_fs19.default.mkdirSync(nvDataDir(), { recursive: true });
    import_fs19.default.writeFileSync(settingsFile(), JSON.stringify(settings, null, 2));
  } catch (e) {
    console.warn(`[nv] param\xE8tres non sauvegard\xE9s : ${e?.message || e}`);
  }
}

// src/trends.ts
var import_axios11 = __toESM(require("axios"), 1);
init_scrapingProxy();

// src/http.ts
var BROWSER_UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

// src/trends.ts
init_samaOrigin();
var TRENDS_CACHE_TTL = 30 * 6e4;
var trendsCache = null;
var trendsError = null;
function lastTrendsError() {
  return trendsError;
}
function extractNextOrigin(html, baseUrl) {
  const patterns = [
    /<meta[^>]+http-equiv=["']?refresh["']?[^>]+content=["']?\s*\d+\s*;\s*url=([^"'\s>]+)/i,
    /location\.(?:replace|href|assign)\(\s*["']([^"']+)["']/i
  ];
  for (const re of patterns) {
    const m = re.exec(html);
    if (m) {
      try {
        const o = normalizeSamaOrigin(new URL(m[1], baseUrl).href);
        if (o) return o;
      } catch (e) {
        console.debug(`[trends] resolveSamaOrigin pattern failed: ${e}`);
      }
    }
  }
  try {
    const pageHost = new URL(baseUrl).host;
    const aRe = /<a\b[^>]*href=["']([^"']+)["']/gi;
    let m;
    while ((m = aRe.exec(html)) !== null) {
      try {
        const u = new URL(m[1], baseUrl);
        if (u.host !== pageHost && isOfficialSamaHost(u.host)) return normalizeSamaOrigin(u.href);
      } catch (e) {
        console.debug(`[trends] resolveSamaOrigin link scan failed: ${e}`);
      }
    }
  } catch (e) {
    console.debug(`[trends] resolveSamaOrigin outer failed: ${e}`);
  }
  return null;
}
function pageShape(html) {
  return `${html.length} o \xB7 ${(html.match(/<a\b/gi) || []).length} lien(s) \xB7 ${(html.match(/<img\b/gi) || []).length} image(s)`;
}
var LAUNCHER_URL2 = "https://anime-sama.pw";
var BROWSER_UA2 = BROWSER_UA;
function slugToTitle(slug) {
  return slug.split("-").filter(Boolean).map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(" ");
}
function stripTags(text) {
  return String(text || "").replace(/<[^>]+>/g, "").replace(/&amp;/g, "&").replace(/&#0?39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}
function extractPlanningEntries(html, pageUrl) {
  const posters = /* @__PURE__ */ new Map();
  const posterRe = /<img[^>]+(?:src|data-src|data-lazy-src)=["']([^"']*\/(?:IMG@)?img\/[a-z]+\/([a-z0-9-]+)-1280\.(?:webp|jpe?g|png))["']/gi;
  let m;
  while ((m = posterRe.exec(html)) !== null) {
    try {
      const url = new URL(m[1], pageUrl).toString();
      if (!posters.has(m[2])) posters.set(m[2], { url, at: m.index });
    } catch (e) {
      console.debug(`[trends] extractPlanningEntries poster parse failed: ${e}`);
    }
  }
  const infos = /* @__PURE__ */ new Map();
  const order = [];
  const anchorRe = /<a\b[^>]*href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
  while ((m = anchorRe.exec(html)) !== null) {
    let u;
    try {
      u = new URL(m[1], pageUrl);
    } catch {
      continue;
    }
    if (!/^https?:$/.test(u.protocol)) continue;
    if (!isOfficialSamaHost(u.host)) continue;
    const sm = /^\/catalogue\/([a-z0-9-]+)\/(saison\d+|film|oav)\/(vostfr|vf)\/?$/i.exec(u.pathname);
    if (!sm) continue;
    const slug = sm[1].toLowerCase();
    const lang = sm[3].toLowerCase() === "vf" ? "VF" : "VOSTFR";
    let info = infos.get(slug);
    if (!info) {
      info = { origin: u.origin, langs: /* @__PURE__ */ new Set(), maxSeason: 0, firstAt: m.index };
      infos.set(slug, info);
      order.push(slug);
    }
    info.langs.add(lang);
    const seasonNum = /saison(\d+)/i.exec(sm[2]);
    if (seasonNum) info.maxSeason = Math.max(info.maxSeason, parseInt(seasonNum[1], 10));
  }
  const finalOrder = [
    ...Array.from(posters.keys()).filter((slug) => infos.has(slug)),
    ...order.filter((slug) => !posters.has(slug))
  ];
  const h2s = [];
  const h2Re = /<h2[^>]*>([\s\S]*?)<\/h2>/gi;
  while ((m = h2Re.exec(html)) !== null) {
    const text = stripTags(m[1]);
    if (text.length >= 2 && text.length <= 90) h2s.push({ at: m.index, text });
  }
  const statuses = [];
  const statusRe = /Saison\s+\d+\s+en\s+cours/gi;
  while ((m = statusRe.exec(html)) !== null) {
    statuses.push({ at: m.index, text: stripTags(m[0]) });
  }
  const firstAfter = (list, from) => list.find((x) => x.at > from);
  const entries = [];
  for (const slug of finalOrder) {
    const info = infos.get(slug);
    if (!info) continue;
    const poster = posters.get(slug);
    const title = (poster ? firstAfter(h2s, poster.at)?.text : void 0) || slugToTitle(slug);
    const status = poster ? firstAfter(statuses, poster.at)?.text : void 0;
    entries.push({
      title,
      url: `${info.origin}/catalogue/${slug}/`,
      ...poster ? { posterUrl: poster.url } : {},
      ...status ? { status } : {},
      langs: Array.from(info.langs).sort()
    });
    if (entries.length >= 120) break;
  }
  return entries;
}
async function probeFinalOrigin(origin) {
  try {
    const probe = await import_axios11.default.get(origin, {
      timeout: 8e3,
      maxRedirects: 5,
      responseType: "stream",
      headers: { "User-Agent": BROWSER_UA2 },
      validateStatus: () => true,
      ...animeProxyOptions()
    });
    const finalUrl = probe?.request?.res?.responseUrl || origin;
    try {
      probe?.data?.destroy?.();
    } catch (e) {
      console.debug(`[trends] probeFinalOrigin destroy failed: ${e}`);
    }
    return normalizeSamaOrigin(finalUrl) || origin;
  } catch (e) {
    console.debug(`[trends] probeFinalOrigin failed: ${e}`);
    return null;
  }
}
async function launcherCandidateOrigins() {
  try {
    const res = await import_axios11.default.get(LAUNCHER_URL2, {
      timeout: 8e3,
      headers: { "User-Agent": BROWSER_UA2 },
      validateStatus: () => true,
      ...animeProxyOptions()
    });
    const html = String(res.data ?? "");
    const origins = [];
    for (const m of html.matchAll(/href=["']([^"']+)["']/gi)) {
      if (origins.length >= 4) break;
      let u;
      try {
        u = new URL(m[1], `${LAUNCHER_URL2}/`);
      } catch (e) {
        console.debug(`[trends] launcherCandidateOrigins URL parse failed: ${e}`);
        continue;
      }
      if (!isOfficialSamaHost(u.host)) continue;
      const target = await probeFinalOrigin(u.origin) ?? u.origin;
      if (!origins.includes(target)) origins.push(target);
    }
    return origins;
  } catch (e) {
    console.debug(`[trends] launcherCandidateOrigins failed: ${e}`);
    return [];
  }
}
async function fetchHomeAndExtract(origin) {
  const base = `${origin.replace(/\/+$/, "")}/`;
  try {
    const res = await import_axios11.default.get(base, {
      headers: { "User-Agent": BROWSER_UA2 },
      timeout: 9e3,
      maxRedirects: 5,
      validateStatus: () => true,
      ...animeProxyOptions()
    });
    if (res.status !== 200) {
      trendsError = `HTTP ${res.status} \xB7 ${origin}`;
      console.warn(`[nv] trends : ${trendsError}`);
      return { entries: [], next: null };
    }
    const html = String(res.data ?? "");
    const entries = extractPlanningEntries(html, base);
    if (entries.length > 0) {
      trendsError = null;
      console.log(`[nv] trends : ${entries.length} anim\xE9s en diffusion (${base})`);
      return { entries, next: null };
    }
    const next = extractNextOrigin(html, base);
    trendsError = `page 200 sans entr\xE9es \xB7 ${pageShape(html)} \xB7 ${origin}${next ? ` \u2192 essai ${next}` : ""}`;
    console.warn(`[nv] trends : ${trendsError}`);
    return { entries: [], next };
  } catch (e) {
    trendsError = `${e?.response?.status ?? ""}${e?.response?.status ? " " : ""}${e?.code || e?.message || e} \xB7 ${origin}`;
    console.warn(`[nv] trends indisponibles : ${trendsError}`);
    return { entries: [], next: null };
  }
}
async function fetchTrending(force = false) {
  if (!force && trendsCache && Date.now() - trendsCache.at < TRENDS_CACHE_TTL) {
    return trendsCache.entries;
  }
  const primary = samaPrimaryOrigin();
  const primaryGot = await fetchHomeAndExtract(primary);
  if (primaryGot.entries.length > 0) {
    trendsCache = { at: Date.now(), entries: primaryGot.entries };
    return primaryGot.entries;
  }
  if (primaryGot.next) {
    const hop = await fetchHomeAndExtract(primaryGot.next);
    if (hop.entries.length > 0) {
      trendsCache = { at: Date.now(), entries: hop.entries };
      return hop.entries;
    }
  }
  const candidates = [];
  for (const o of [await ensureSamaOrigin(), ...await launcherCandidateOrigins()]) {
    const n = normalizeSamaOrigin(o);
    if (n && n !== primary && !candidates.includes(n)) candidates.push(n);
  }
  for (const origin of candidates.slice(0, 2)) {
    const got = await fetchHomeAndExtract(origin);
    if (got.entries.length > 0) {
      trendsCache = { at: Date.now(), entries: got.entries };
      return got.entries;
    }
    if (got.next) {
      const hop = await fetchHomeAndExtract(got.next);
      if (hop.entries.length > 0) {
        trendsCache = { at: Date.now(), entries: hop.entries };
        return hop.entries;
      }
    }
  }
  return trendsCache?.entries ?? [];
}
function pickRandom(pool, avoid = []) {
  if (pool.length === 0) return null;
  const avoidSet = new Set(avoid);
  const candidates = pool.filter((e) => !avoidSet.has(e.url));
  const list = candidates.length > 0 ? candidates : pool;
  return list[Math.floor(Math.random() * list.length)];
}

// src/bot.ts
init_animeSources();

// src/inline.ts
var import_crypto7 = require("crypto");
function inlineId(url) {
  return (0, import_crypto7.createHash)("sha1").update(String(url || "")).digest("hex").slice(0, 16);
}
function slugOf(url) {
  try {
    const u = new URL(String(url || ""));
    const m = /^\/catalogue\/([a-z0-9-]+)\/?$/i.exec(u.pathname);
    return m ? m[1].toLowerCase() : null;
  } catch (e) {
    console.debug(`[inline] slugOf failed: ${e}`);
    return null;
  }
}
function deepLink(botUsername2, slug) {
  if (!botUsername2 || !slug) return null;
  return `https://t.me/${botUsername2}?start=${slug}`;
}
function inlinePage(items, offset, per = 10) {
  const start = Math.max(0, parseInt(String(offset ?? "0"), 10) || 0);
  const slice = items.slice(start, start + per);
  const nextOffset = start + per < items.length ? String(start + per) : null;
  return { slice, nextOffset };
}
var INLINE_CAPTION_MAX = 1024;
var CAPTION_CONSIGNE = "\u25B6 Ouvre le bot en priv\xE9 : saisons, \xE9pisodes, t\xE9l\xE9chargement.";
function inlineCaption(title, subtitle) {
  const t = String(title ?? "").trim().slice(0, 200);
  let sub = subtitle ? String(subtitle).trim() : "";
  const headLen = `\u25C6 nv \xB7 ${t}`.length + 1;
  const tailLen = CAPTION_CONSIGNE.length + 1;
  const subPrefix = "\u2139\uFE0F ";
  const budget = sub ? INLINE_CAPTION_MAX - headLen - tailLen - subPrefix.length : 0;
  if (sub.length > budget) sub = budget > 0 ? sub.slice(0, budget) : "";
  const lines = [`\u25C6 nv \xB7 <b>${esc(t)}</b>`];
  if (sub) lines.push(`\u2139\uFE0F ${esc(sub)}`);
  lines.push(CAPTION_CONSIGNE);
  return lines.join("\n");
}
function buildInlineResults(items, botUsername2, opts) {
  return items.map((it) => {
    const slug = slugOf(it.url);
    const link = slug ? deepLink(botUsername2, slug) : null;
    const poster = it.posterUrl ?? null;
    const cached2 = opts?.cachedPhotoFor?.(it) ?? null;
    if (cached2 && cached2.fileId) {
      const cachedPhoto = {
        type: "photo",
        id: inlineId(it.url),
        photo_file_id: cached2.fileId,
        title: it.title,
        description: it.subtitle ? String(it.subtitle).slice(0, 64) : "Catalogue anime-sama",
        caption: inlineCaption(it.title, it.subtitle),
        parse_mode: "HTML"
      };
      if (link) {
        cachedPhoto.reply_markup = {
          inline_keyboard: [[{ text: "\u25B6\uFE0F Ouvrir dans nv", url: link }]]
        };
      }
      return cachedPhoto;
    }
    const photoUrl = opts?.photoUrlFor?.(it) ?? null;
    if (photoUrl) {
      const photo = {
        type: "photo",
        id: inlineId(it.url),
        photo_url: photoUrl,
        thumbnail_url: opts?.thumbnailUrlFor?.(it) ?? photoUrl,
        title: it.title,
        description: it.subtitle ? String(it.subtitle).slice(0, 64) : "Catalogue anime-sama",
        caption: inlineCaption(it.title, it.subtitle),
        parse_mode: "HTML"
      };
      const size = opts?.photoSizeFor?.(it) ?? null;
      if (size && size.width > 0 && size.height > 0) {
        photo.photo_width = size.width;
        photo.photo_height = size.height;
      }
      if (link) {
        photo.reply_markup = {
          inline_keyboard: [[{ text: "\u25B6\uFE0F Ouvrir dans nv", url: link }]]
        };
      }
      return photo;
    }
    const thumb = opts?.thumbnailUrlFor?.(it) ?? null;
    const lines = [`\u25C6 nv \xB7 <b>${esc(it.title)}</b>`];
    if (it.subtitle) lines.push(`\u2139\uFE0F ${esc(it.subtitle)}`);
    lines.push("\u25B6 Ouvre le bot en priv\xE9 : saisons, \xE9pisodes, t\xE9l\xE9chargement.");
    const result = {
      type: "article",
      id: inlineId(it.url),
      title: it.title,
      description: it.subtitle ? String(it.subtitle).slice(0, 64) : "Catalogue anime-sama",
      input_message_content: {
        message_text: lines.join("\n"),
        parse_mode: "HTML",
        // 9.58 : aperçu = NOTRE image (grande, AU-DESSUS du texte) quand le
        // builder existe ; sinon l'affiche directe si connue (ancien
        // comportement) ; jamais d'aperçu coupé sans raison.
        link_preview_options: thumb ? { url: thumb, show_above_text: true } : poster ? { url: poster, show_above_text: true } : { is_disabled: true }
      }
    };
    const thumbnail = thumb ?? poster ?? null;
    if (thumbnail) result.thumbnail_url = thumbnail;
    if (link) {
      result.reply_markup = {
        inline_keyboard: [[{ text: "\u25B6\uFE0F Ouvrir dans nv", url: link }]]
      };
    }
    return result;
  });
}

// src/thumbs.ts
var import_fs20 = __toESM(require("fs"), 1);
var import_path15 = __toESM(require("path"), 1);
var import_axios13 = __toESM(require("axios"), 1);

// src/poster.ts
var import_axios12 = __toESM(require("axios"), 1);
init_scrapingProxy();
var POSTER_CACHE_TTL = 30 * 6e4;
var POSTER_CACHE_MAX = 300;
var posterCache = /* @__PURE__ */ new Map();
var posterInflight = /* @__PURE__ */ new Map();
var BROWSER_UA3 = BROWSER_UA;
function extractPosterUrl(html, pageUrl) {
  const raw = /<meta[^>]+property=["']og:image["'][^>]*content=["']([^"']+)["']/i.exec(html)?.[1] || /<meta[^>]+content=["']([^"']+)["'][^>]*property=["']og:image["']/i.exec(html)?.[1] || /<img[^>]+class=["'][^"']*(?:affiche|poster)[^"']*["'][^>]*src=["']([^"']+)["']/i.exec(html)?.[1] || /<img[^>]+src=["']([^"']+)["'][^>]*class=["'][^"']*(?:affiche|poster)/i.exec(html)?.[1] || null;
  if (!raw) return null;
  try {
    const url = new URL(raw, pageUrl);
    if (!/^https?:$/.test(url.protocol)) return null;
    return url.toString();
  } catch (e) {
    console.debug(`[poster] extractPosterUrl failed: ${e}`);
    return null;
  }
}
async function fetchAnimePoster(animeUrl) {
  const key = String(animeUrl || "").trim();
  if (!/^https?:\/\//i.test(key)) return null;
  const hit = posterCache.get(key);
  if (hit && Date.now() - hit.at < POSTER_CACHE_TTL) return hit.url;
  const inflight4 = posterInflight.get(key);
  if (inflight4) return inflight4;
  const task = (async () => {
    let url = null;
    let definitive = false;
    try {
      const res = await import_axios12.default.get(key, {
        headers: { "User-Agent": BROWSER_UA3 },
        timeout: 6e3,
        ...animeProxyOptions()
      });
      if (res.status === 200) {
        url = extractPosterUrl(String(res.data ?? ""), key);
        definitive = true;
      }
    } catch (e) {
      console.debug(`[poster] fetchAnimePoster axios failed: ${e}`);
      url = null;
    } finally {
      posterInflight.delete(key);
    }
    if (definitive) {
      posterCache.set(key, { at: Date.now(), url });
      if (posterCache.size > POSTER_CACHE_MAX) {
        const oldest = posterCache.keys().next().value;
        if (oldest !== void 0) posterCache.delete(oldest);
      }
    }
    if (url) console.log(`[nv] affiche : ${url.slice(0, 90)}`);
    return url;
  })();
  posterInflight.set(key, task);
  return task;
}

// src/thumbs.ts
init_scrapingProxy();
var THUMB_MAX_FILES = 300;
var THUMB_TTL_MS = 7 * 24 * 60 * 6e4;
var THUMB_MAX_BYTES = 2 * 1024 * 1024;
var REGISTRY_MAX = 500;
var PLACEHOLDER_JPEG_BASE64 = "/9j/2wBDAAkGBwgHBgkIBwgKCgkLDRYPDQwMDRsUFRAWIB0iIiAdHx8kKDQsJCYxJx8fLT0tMTU3Ojo6Iys/RD84QzQ5Ojf/2wBDAQoKCg0MDRoPDxo3JR8lNzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzc3Nzf/wAARCABkAGQDASIAAhEBAxEB/8QAGgABAQEAAwEAAAAAAAAAAAAAAAcGAgMEBf/EACsQAAICAQMDAwQBBQAAAAAAAAACAQMEBQYRISLREkFRExQxUgcyQmGhwf/EABkBAQACAwAAAAAAAAAAAAAAAAABAwIEBf/EAB8RAQABBAMBAQEAAAAAAAAAAAABAgMEEhEiMVFhIf/aAAwDAQACEQMRAD8AkwANlIAAAAAAAAAAAAAAAAAAAAAHZRTbkXJTQjWWPPCqsdZkUU25FyU0I1ljzwqrHWZKhtTbVWjUxdfC2Zrx3N7JHxHkus2Zuz+EQwuubaztGpquvhbK3iPUyfhG+J8nxS5X015FL03or1vHDK0cxMEu3XtqzRrpuohnwnntb8yk/E+S7IxtO1PiZhngAaaAAAAAAAAA7KKbci5KaEayx54VVjrMiim3IuSmhGsseeFVY6zJUNqbaq0amLr4WzNeO5vZI+I8l1mzN2fwiDam2qtGpi6+FszXjub2SPiPJoQeDW9XxtGw/ucrmeZ9KIv5afg60RTap+RDN7zhfTXkUvTeivW8cMrRzEwZbSd84udmJjZGM2N9RvSj+v1Rz7c9I4NYTRcouRzTPIle69tWaNdN1EM+E89rfmUn4nyZ4uV9NeRS9N6K9bxwytHMTBLt17as0a6bqIZ8J57W/MpPxPk52TjadqfGMwzwANNAAAAAA+1tXWK9G1KLr6VsrePQzcdyR8wVjHuqyaUuodbKnjlWWekwQ00O1NyW6Nd9G+WswnnuX3Sf2jwbmNkadavExKqGT/kLTMnOwce/FRrPt2b1osczxPHXj/HH+zU491WTSl1DrZU8cqyz0mDmdG5RFyiafrJGtH0rL1POrox6n/qj1vx0SPeZksoBXYsRaif7zyiI4DN7y1/G07DfD9CX5NycfSaOYWJ92/5Bz3XuWrRqZpolbM147V9kj5nwS++63Iue692sseeWZp6zJTk5GvSn0mXWADmMQAAAAAAAGh2puS3Rrvo3y1mE89y+6T+0eCo491WTSl1DrZU8cqyz0mCGmh2puS3Rrvo3y1mE89y+6T+0eDcxsnTrV4mJVQz269y1aNTNNErZmvHavskfM+DhuPdeNp2Gn2NiX5NyeqvieYWJ/unwTK+63Iue692sseeWZp6zJfkZMUxrR6mZL7rci57r3ayx55ZmnrMnWAcxiAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/9k=";
function placeholderThumb() {
  return Buffer.from(PLACEHOLDER_JPEG_BASE64, "base64");
}
function thumbIdOf(animeUrl) {
  return inlineId(animeUrl);
}
function thumbPublicUrl(publicUrl, id) {
  return `${String(publicUrl || "").replace(/\/+$/, "")}/t/${id}`;
}
function sniffImageType(bytes) {
  if (!bytes || bytes.length < 12) return null;
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "image/jpeg";
  if (bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71)
    return "image/png";
  if (bytes[0] === 71 && bytes[1] === 73 && bytes[2] === 70 && bytes[3] === 56)
    return "image/gif";
  if (bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP")
    return "image/webp";
  return null;
}
function pickThumbEvictions(files, keep) {
  if (files.length <= keep) return [];
  return [...files].sort((a, b) => a.mtime - b.mtime).slice(0, files.length - keep).map((f) => f.file);
}
var registry = /* @__PURE__ */ new Map();
function registerThumbSource(animeUrl, posterUrl) {
  const key = String(animeUrl || "");
  const id = thumbIdOf(key);
  registry.delete(id);
  registry.set(id, { animeUrl: key, ...posterUrl ? { posterUrl: String(posterUrl) } : {} });
  if (registry.size > REGISTRY_MAX) {
    const oldest = registry.keys().next().value;
    if (oldest !== void 0) registry.delete(oldest);
  }
  return id;
}
var defaultFetchImage = async (url) => {
  try {
    const res = await import_axios13.default.get(url, {
      headers: { "User-Agent": BROWSER_UA },
      timeout: 8e3,
      responseType: "arraybuffer",
      validateStatus: () => true,
      ...animeProxyOptions()
    });
    if (res.status !== 200) return null;
    const bytes = Buffer.from(res.data ?? []);
    if (bytes.length === 0 || bytes.length > THUMB_MAX_BYTES) return null;
    if (sniffImageType(bytes) === null) return null;
    return bytes;
  } catch (e) {
    console.debug(`[thumbs] fetchThumb axios failed: ${e}`);
    return null;
  }
};
function thumbCacheDir() {
  return import_path15.default.join(nvDataDir(), "thumbs");
}
var inflight2 = /* @__PURE__ */ new Map();
function cacheFileFor(id) {
  return import_path15.default.join(thumbCacheDir(), id);
}
function readCachedThumb(id) {
  try {
    const file = cacheFileFor(id);
    const stat = import_fs20.default.statSync(file);
    if (Date.now() - stat.mtimeMs > THUMB_TTL_MS) return null;
    const buffer = import_fs20.default.readFileSync(file);
    const contentType = sniffImageType(buffer);
    if (!contentType) return null;
    return { buffer, contentType };
  } catch (e) {
    console.debug(`[thumbs] readCachedThumb failed: ${e}`);
    return null;
  }
}
function writeCachedThumb(id, buffer) {
  try {
    const dir = thumbCacheDir();
    import_fs20.default.mkdirSync(dir, { recursive: true });
    const tmp = `${cacheFileFor(id)}.tmp-${process.pid}`;
    import_fs20.default.writeFileSync(tmp, buffer);
    import_fs20.default.renameSync(tmp, cacheFileFor(id));
    const files = import_fs20.default.readdirSync(dir).filter((f) => /^[0-9a-f]{16}$/.test(f)).map((f) => {
      try {
        return { file: import_path15.default.join(dir, f), mtime: import_fs20.default.statSync(import_path15.default.join(dir, f)).mtimeMs };
      } catch (e) {
        console.debug(`[thumbs] writeCachedThumb stat failed: ${e}`);
        return { file: import_path15.default.join(dir, f), mtime: 0 };
      }
    });
    for (const victim of pickThumbEvictions(files, THUMB_MAX_FILES)) {
      try {
        import_fs20.default.rmSync(victim);
      } catch (e) {
        console.debug(`[thumbs] writeCachedThumb rmSync failed: ${e}`);
      }
    }
  } catch (e) {
    console.debug(`[thumbs] writeCachedThumb failed: ${e}`);
  }
}
function getThumbBytes(id, io = {}) {
  const entry = registry.get(String(id || ""));
  if (!entry) return Promise.resolve(null);
  const running = inflight2.get(id);
  if (running) return running;
  const task = (async () => {
    const cached2 = readCachedThumb(id);
    if (cached2) return cached2;
    const fetchPoster = io.fetchPoster ?? fetchAnimePoster;
    const fetchImage = io.fetchImage ?? defaultFetchImage;
    let posterUrl = entry.posterUrl ?? null;
    if (!posterUrl) posterUrl = await fetchPoster(entry.animeUrl);
    let bytes = null;
    if (posterUrl) bytes = await fetchImage(posterUrl);
    if (bytes && sniffImageType(bytes)) {
      writeCachedThumb(id, bytes);
      return { buffer: bytes, contentType: sniffImageType(bytes) };
    }
    console.warn(
      `[nv] vignette introuvable pour ${entry.animeUrl.slice(0, 80)} \u2014 image de remplacement servie`
    );
    return { buffer: placeholderThumb(), contentType: "image/jpeg" };
  })().catch(() => ({ buffer: placeholderThumb(), contentType: "image/jpeg" })).finally(() => inflight2.delete(id));
  inflight2.set(id, task);
  return task;
}
var POSTER_JPEG_MAX_BYTES = 5 * 1024 * 1024;
var POSTER_JPEG_TARGET_BYTES = 1024 * 1024;
var POSTER_FULL_MAX_W = 800;
var POSTER_FULL_MAX_H = 1200;
var POSTER_THUMB_MAX_W = 320;
var POSTER_THUMB_MAX_H = 320;
var POSTER_MAX_PIXELS = 4e7;
var POSTER_MEDIA_MAX_FILES = 200;
function posterPublicUrl(publicUrl, id) {
  return `${String(publicUrl || "").replace(/\/+$/, "")}/p/${id}`;
}
function fitWithin(w, h, maxW, maxH) {
  if (!(w > 0) || !(h > 0)) return { width: 0, height: 0 };
  const scale = Math.min(maxW / w, maxH / h, 1);
  return { width: Math.max(1, Math.round(w * scale)), height: Math.max(1, Math.round(h * scale)) };
}
var canvasModule;
async function getCanvas() {
  if (canvasModule === void 0) {
    try {
      canvasModule = await import("@napi-rs/canvas");
    } catch {
      canvasModule = null;
    }
  }
  return canvasModule;
}
async function encodeJpeg(bytes, maxW, maxH) {
  if (!bytes || !bytes.length || sniffImageType(bytes) === null) return null;
  const canvas = await getCanvas();
  if (!canvas) return null;
  try {
    const img = await canvas.loadImage(bytes);
    if (!img || !(img.width > 0) || !(img.height > 0)) return null;
    if (img.width * img.height > POSTER_MAX_PIXELS) return null;
    const target = fitWithin(img.width, img.height, maxW, maxH);
    if (!target.width || !target.height) return null;
    const cv = canvas.createCanvas(target.width, target.height);
    const ctx = cv.getContext("2d");
    ctx.drawImage(img, 0, 0, target.width, target.height);
    let best = null;
    for (const quality of [82, 68, 55, 42]) {
      const out = cv.toBuffer("image/jpeg", quality);
      if (!out || !out.length || sniffImageType(out) !== "image/jpeg") continue;
      best = out;
      if (out.length <= POSTER_JPEG_TARGET_BYTES) break;
    }
    if (!best || best.length > POSTER_JPEG_MAX_BYTES) return null;
    return { buffer: best, width: target.width, height: target.height };
  } catch {
    return null;
  }
}
function posterMediaCacheDir() {
  return import_path15.default.join(nvDataDir(), "media");
}
function mediaFilesFor(id) {
  const base = import_path15.default.join(posterMediaCacheDir(), id);
  return { full: `${base}.jpg`, thumb: `${base}.t.jpg`, meta: `${base}.json` };
}
var posterSizes = /* @__PURE__ */ new Map();
function posterSizeFor(id) {
  const e = posterSizes.get(String(id || ""));
  return e && e.width > 0 && e.height > 0 ? { width: e.width, height: e.height } : null;
}
function rememberPosterSize(id, w, h) {
  if (!(w > 0) || !(h > 0)) return;
  posterSizes.delete(id);
  posterSizes.set(id, { width: w, height: h });
  if (posterSizes.size > REGISTRY_MAX) {
    const oldest = posterSizes.keys().next().value;
    if (oldest !== void 0) posterSizes.delete(oldest);
  }
}
function readCachedMedia(id) {
  try {
    const files = mediaFilesFor(id);
    const stat = import_fs20.default.statSync(files.full);
    if (Date.now() - stat.mtimeMs > THUMB_TTL_MS) return null;
    const full = import_fs20.default.readFileSync(files.full);
    const thumb = import_fs20.default.readFileSync(files.thumb);
    if (sniffImageType(full) !== "image/jpeg" || sniffImageType(thumb) !== "image/jpeg")
      return null;
    let width = 0;
    let height = 0;
    try {
      const meta = JSON.parse(import_fs20.default.readFileSync(files.meta, "utf8"));
      width = Number(meta.w) || 0;
      height = Number(meta.h) || 0;
    } catch {
    }
    rememberPosterSize(id, width, height);
    return { full, thumb, width, height };
  } catch {
    return null;
  }
}
function writeCachedMedia(id, media) {
  try {
    const dir = posterMediaCacheDir();
    import_fs20.default.mkdirSync(dir, { recursive: true });
    const files = mediaFilesFor(id);
    const tmp = `${files.full}.tmp-${process.pid}`;
    import_fs20.default.writeFileSync(tmp, media.full);
    import_fs20.default.renameSync(tmp, files.full);
    import_fs20.default.writeFileSync(files.thumb, media.thumb);
    import_fs20.default.writeFileSync(files.meta, JSON.stringify({ w: media.width, h: media.height }));
    const entries = import_fs20.default.readdirSync(dir).filter((f) => /^[0-9a-f]{16}\.jpg$/.test(f)).map((f) => {
      try {
        return { file: import_path15.default.join(dir, f), mtime: import_fs20.default.statSync(import_path15.default.join(dir, f)).mtimeMs };
      } catch {
        return { file: import_path15.default.join(dir, f), mtime: 0 };
      }
    });
    for (const victim of pickThumbEvictions(entries, POSTER_MEDIA_MAX_FILES)) {
      const base = victim.slice(0, victim.length - ".jpg".length);
      for (const suffix of [".jpg", ".t.jpg", ".json"]) {
        try {
          import_fs20.default.rmSync(base + suffix);
        } catch {
        }
      }
    }
  } catch {
  }
}
var mediaInflight = /* @__PURE__ */ new Map();
async function resolveRawBytes(id, entry, io) {
  const legacy = readCachedThumb(id);
  if (legacy) return legacy.buffer;
  const fetchPoster = io.fetchPoster ?? fetchAnimePoster;
  const fetchImage = io.fetchImage ?? defaultFetchImage;
  let posterUrl = entry.posterUrl ?? null;
  if (!posterUrl) posterUrl = await fetchPoster(entry.animeUrl);
  if (!posterUrl) return null;
  return fetchImage(posterUrl);
}
function placeholderMedia() {
  const ph = placeholderThumb();
  return { full: ph, thumb: ph, width: 100, height: 100 };
}
function getPosterMedia(id, io = {}) {
  const key = String(id || "");
  const running = mediaInflight.get(key);
  if (running) return running;
  const task = (async () => {
    const cached2 = readCachedMedia(key);
    if (cached2) return cached2;
    const entry = registry.get(key);
    if (!entry) return null;
    const raw = await resolveRawBytes(key, entry, io);
    const full = raw ? await encodeJpeg(raw, POSTER_FULL_MAX_W, POSTER_FULL_MAX_H) : null;
    const thumb = raw ? await encodeJpeg(raw, POSTER_THUMB_MAX_W, POSTER_THUMB_MAX_H) : null;
    if (full && thumb) {
      const media = {
        full: full.buffer,
        thumb: thumb.buffer,
        width: full.width,
        height: full.height
      };
      writeCachedMedia(key, media);
      rememberPosterSize(key, media.width, media.height);
      return media;
    }
    if (raw) {
      console.warn(
        `[nv] conversion JPEG impossible (${entry.animeUrl.slice(0, 80)}) \u2014 image de remplacement servie`
      );
    } else {
      console.warn(
        `[nv] affiche introuvable (${entry.animeUrl.slice(0, 80)}) \u2014 image de remplacement servie`
      );
    }
    return placeholderMedia();
  })().catch(() => placeholderMedia()).finally(() => mediaInflight.delete(key));
  mediaInflight.set(key, task);
  return task;
}

// src/tgmedia.ts
var import_fs21 = __toESM(require("fs"), 1);
var import_path16 = __toESM(require("path"), 1);
var import_crypto8 = require("crypto");
var TG_MEDIA_VERSION = 2;
var TG_MEDIA_MAX_ENTRIES = 2e3;
var TG_MEDIA_FAIL_BACKOFF_MS = 10 * 6e4;
function bestPhotoSize(photo) {
  if (!Array.isArray(photo)) return null;
  let best = null;
  for (const p of photo) {
    if (!p || typeof p !== "object") continue;
    const fileId = p.file_id;
    if (typeof fileId !== "string" || !fileId) continue;
    const width = Number(p.width) || 0;
    const height = Number(p.height) || 0;
    const fileUniqueId = p.file_unique_id;
    if (!best || width * height >= best.width * best.height) {
      best = {
        fileId,
        width,
        height,
        ...typeof fileUniqueId === "string" && fileUniqueId ? { fileUniqueId } : {}
      };
    }
  }
  return best;
}
function storageConfigured(chatId) {
  return /^-?\d{1,32}$/.test(String(chatId || "").trim()) || /^@[A-Za-z0-9_]{4,64}$/.test(String(chatId || "").trim());
}
function tgMediaFile(botKey) {
  const safe = String(botKey || "default").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40) || "default";
  return import_path16.default.join(nvDataDir(), `tgmedia-${safe}.json`);
}
function pickTgMediaEvictions(entries, keep) {
  if (entries.length <= keep) return [];
  return entries.slice(0, entries.length - keep);
}
var stores = /* @__PURE__ */ new Map();
var inflight3 = /* @__PURE__ */ new Map();
var warnOnce = false;
function getStore(botKey) {
  let st = stores.get(botKey);
  if (st) {
    try {
      const mtime = import_fs21.default.statSync(tgMediaFile(botKey)).mtimeMs;
      if (mtime !== st.mtime) {
        stores.delete(botKey);
        st = void 0;
      }
    } catch (e) {
      console.debug(`[tgmedia] getStore mtime check failed: ${e}`);
      stores.delete(botKey);
      st = void 0;
    }
  }
  if (!st) {
    const entries = /* @__PURE__ */ new Map();
    const failed = /* @__PURE__ */ new Map();
    try {
      const raw = JSON.parse(import_fs21.default.readFileSync(tgMediaFile(botKey), "utf8"));
      if (raw && Array.isArray(raw.entries)) {
        for (const e of raw.entries) {
          if (e && typeof e.animeUrl === "string" && typeof e.fileId === "string" && e.fileId) {
            entries.set(e.animeUrl, e);
          }
        }
      }
      if (raw && Array.isArray(raw.failed)) {
        for (const [k, v] of raw.failed) {
          if (typeof k === "string" && typeof v === "number") {
            failed.set(k, v);
          }
        }
      }
    } catch (e) {
      console.debug(`[tgmedia] getStore read failed: ${e}`);
    }
    const mtime = (() => {
      try {
        return import_fs21.default.statSync(tgMediaFile(botKey)).mtimeMs;
      } catch (e) {
        console.debug(`[tgmedia] getStore stat failed: ${e}`);
        return 0;
      }
    })();
    st = { entries, failed, ...{ mtime } };
    st.mtime = mtime;
    stores.set(botKey, st);
  }
  return st;
}
function persistStore(botKey, st) {
  try {
    import_fs21.default.mkdirSync(nvDataDir(), { recursive: true });
    const file = tgMediaFile(botKey);
    const tmp = `${file}.tmp-${process.pid}`;
    const list = [...st.entries.values()];
    const failed = [...st.failed.entries()];
    import_fs21.default.writeFileSync(tmp, JSON.stringify({ version: TG_MEDIA_VERSION, entries: list, failed }), "utf8");
    import_fs21.default.renameSync(tmp, file);
    try {
      st.mtime = import_fs21.default.statSync(file).mtimeMs;
    } catch (e) {
      console.debug(`[tgmedia] persistStore stat failed: ${e}`);
    }
  } catch (e) {
    console.warn(`[tgmedia] persistStore failed: ${e}`);
  }
}
function cachedTgPhoto(botKey, animeUrl) {
  const e = getStore(botKey).entries.get(String(animeUrl || ""));
  if (!e || e.version !== TG_MEDIA_VERSION) return null;
  return {
    fileId: e.fileId,
    ...e.width ? { width: e.width } : {},
    ...e.height ? { height: e.height } : {}
  };
}
function ensureTgPhoto(botKey, animeUrl, storageChatId, io = {}) {
  const key = String(animeUrl || "");
  if (!key) return Promise.resolve(null);
  const running = inflight3.get(key);
  if (running) return running;
  const task = (async () => {
    if (!storageConfigured(storageChatId)) {
      if (!warnOnce) {
        warnOnce = true;
        console.warn(
          "[nv] inline photos : NV_MEDIA_STORAGE_CHAT_ID n'est pas configur\xE9 \u2014 cr\xE9e un canal priv\xE9, invite le bot (admin, droit de publication) puis r\xE8gle NV_MEDIA_STORAGE_CHAT_ID (id num\xE9rique ou @nom du canal). Sans cela, les r\xE9sultats inline retombent sur les photos par URL publique."
        );
      }
      return null;
    }
    if (!io.uploadPhoto) return null;
    const st = getStore(botKey);
    const getMedia = io.getMedia ?? ((id2) => getPosterMedia(id2));
    const upload = (jpeg) => io.uploadPhoto(jpeg);
    const failedAt = st.failed.get(key);
    if (failedAt !== void 0 && Date.now() - failedAt < TG_MEDIA_FAIL_BACKOFF_MS) return null;
    const id = thumbIdOf(key);
    const cached2 = st.entries.get(key);
    const media = await getMedia(id);
    if (!media) return null;
    const sha = (0, import_crypto8.createHash)("sha256").update(media.full).digest("hex");
    if (cached2 && cached2.version === TG_MEDIA_VERSION && cached2.sha256 === sha) {
      st.failed.delete(key);
      return cached2;
    }
    let message = null;
    try {
      message = await upload(media.full);
    } catch (e) {
      console.warn(
        `[nv] inline photos : upload refus\xE9 (${String(e?.message || e).slice(0, 120)}) \u2014 destination joignable ? (NV_MEDIA_STORAGE_CHAT_ID)`
      );
    }
    const best = bestPhotoSize(message?.photo);
    if (!best) {
      st.failed.set(key, Date.now());
      persistStore(botKey, st);
      console.warn(
        `[nv] inline photos : upload impossible pour ${key.slice(0, 80)} \u2014 la destination de stockage est-elle joignable ? (NV_MEDIA_STORAGE_CHAT_ID)`
      );
      return null;
    }
    const entry = {
      animeUrl: key,
      id,
      fileId: best.fileId,
      ...best.fileUniqueId ? { fileUniqueId: best.fileUniqueId } : {},
      sha256: sha,
      width: media.width || best.width,
      height: media.height || best.height,
      createdAt: Date.now(),
      version: TG_MEDIA_VERSION
    };
    st.entries.delete(key);
    st.entries.set(key, entry);
    st.failed.delete(key);
    const evictions = pickTgMediaEvictions([...st.entries.values()], TG_MEDIA_MAX_ENTRIES);
    for (const victim of evictions) st.entries.delete(victim.animeUrl);
    persistStore(botKey, st);
    return entry;
  })().catch(() => null).finally(() => inflight3.delete(key));
  inflight3.set(key, task);
  return task;
}
function ensureTgPhotoForAnime(botKey, animeUrl, posterUrl, storageChatId, io = {}) {
  registerThumbSource(animeUrl, posterUrl ?? void 0);
  return ensureTgPhoto(botKey, animeUrl, storageChatId, io);
}

// src/filelinks.ts
var TG_FILE_MAX_BYTES = 20 * 1024 * 1024;
var BASKET_WINDOW_MS = 5 * 6e4;
var BASKET_MAX_ITEMS = 20;
var FILE_NAME_MAX = 80;
function attachmentOf(msg) {
  if (!msg || typeof msg !== "object") return null;
  const m = msg;
  const meta = (v) => {
    if (!v || typeof v !== "object") return null;
    const fileId = v.file_id;
    if (typeof fileId !== "string" || !fileId) return null;
    const fileName = v.file_name;
    const file_size = v.file_size;
    const mime = v.mime_type;
    return {
      fileId,
      fileName: typeof fileName === "string" && fileName ? fileName : null,
      sizeBytes: typeof file_size === "number" && Number.isFinite(file_size) && file_size >= 0 ? file_size : null,
      mimeType: typeof mime === "string" && mime ? mime : null
    };
  };
  const mg = typeof m.media_group_id === "string" && m.media_group_id ? m.media_group_id : null;
  for (const kind of ["document", "video", "audio"]) {
    const info = meta(m[kind]);
    if (info) return { ...info, kind, mediaGroupId: mg };
  }
  for (const kind of ["voice", "video_note"]) {
    const info = meta(m[kind]);
    if (info) return { ...info, fileName: null, kind, mediaGroupId: mg };
  }
  if (Array.isArray(m.photo) && m.photo.length > 0) {
    let best = null;
    for (const p of m.photo) {
      if (!p || typeof p !== "object") continue;
      const fileId = p.file_id;
      if (typeof fileId !== "string" || !fileId) continue;
      const w = Number(p.width) || 0;
      const h = Number(p.height) || 0;
      if (!best || w * h >= best.w * best.h) best = { fileId, w, h };
    }
    if (best) {
      const size = meta(m.photo[m.photo.length - 1]);
      return {
        fileId: best.fileId,
        kind: "photo",
        fileName: null,
        sizeBytes: size?.sizeBytes ?? null,
        mimeType: "image/jpeg",
        // Telegram : photos = JPEG
        mediaGroupId: mg
      };
    }
  }
  return null;
}
var WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\.|$)/i;
function sanitizeFileName(raw, maxLen = FILE_NAME_MAX) {
  let name = String(raw || "");
  name = name.replace(/[\\\\/:\*\?"<>\|]/g, " ").replace(
    // eslint-disable-next-line no-control-regex -- contrôles → espace (voulu)
    /[\u0000-\u001f\u007f]/g,
    " "
  );
  name = name.replace(/\s+/g, " ").trim().replace(/[. ]+$/g, "").replace(/^[. ]+/g, "");
  if (!name) return "fichier";
  if (WINDOWS_RESERVED.test(name)) name = `_${name}`;
  if (name.length > maxLen) {
    let cut2 = name.slice(0, maxLen);
    const last = cut2.charCodeAt(cut2.length - 1);
    if (last >= 55296 && last <= 56319) cut2 = cut2.slice(0, -1);
    name = cut2.trim().replace(/[. ]+$/g, "");
  }
  if (!name) return "fichier";
  return name;
}
function sniffHouseSignature(bytes) {
  if (!bytes || bytes.length < 4) return null;
  const b = bytes;
  if (b[0] === 255 && b[1] === 216 && b[2] === 255) return { mime: "image/jpeg", ext: "jpg" };
  if (b[0] === 137 && b[1] === 80 && b[2] === 78 && b[3] === 71)
    return { mime: "image/png", ext: "png" };
  if (b[0] === 71 && b[1] === 73 && b[2] === 70) return { mime: "image/gif", ext: "gif" };
  if (b[0] === 82 && b[1] === 73 && b[2] === 70 && b[3] === 70 && b[8] === 87 && b[9] === 69)
    return { mime: "image/webp", ext: "webp" };
  if (b[0] === 80 && b[1] === 75 && (b[2] === 3 || b[2] === 5 || b[2] === 7))
    return { mime: "application/zip", ext: "zip" };
  if (b[0] === 37 && b[1] === 80 && b[2] === 68 && b[3] === 70)
    return { mime: "application/pdf", ext: "pdf" };
  if (b[0] === 26 && b[1] === 69 && b[2] === 223 && b[3] === 163)
    return { mime: "video/webm", ext: "webm" };
  if (b[0] === 79 && b[1] === 103 && b[2] === 103 && b[3] === 83)
    return { mime: "audio/ogg", ext: "ogg" };
  if (b[0] === 73 && b[1] === 68 && b[2] === 51) return { mime: "audio/mpeg", ext: "mp3" };
  return null;
}
var fileTypePromise = null;
async function sniffFileType(bytes) {
  try {
    if (!fileTypePromise) {
      fileTypePromise = import("file-type").catch(() => null);
    }
    const ft = await fileTypePromise;
    if (ft?.fileTypeFromBuffer) {
      const r = await ft.fileTypeFromBuffer(bytes);
      if (r?.mime && r?.ext) return { mime: r.mime, ext: r.ext };
    }
  } catch (e) {
    console.debug(`[filelinks] fileTypePromise failed: ${e}`);
  }
  return sniffHouseSignature(bytes);
}
function extOf(name) {
  const m = /\.([A-Za-z0-9]{1,10})$/.exec(name);
  return m ? m[1].toLowerCase() : null;
}
function baseOf(name) {
  const i = name.lastIndexOf(".");
  return i > 0 ? name.slice(0, i) : name;
}
function pad2(n) {
  return String(n).padStart(2, "0");
}
function compactStamp(now) {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}-${pad2(now.getHours())}${pad2(now.getMinutes())}${pad2(now.getSeconds())}`;
}
function finalizeIncomingName(opts) {
  const now = opts.now ?? /* @__PURE__ */ new Date();
  const stamp = compactStamp(now);
  if (!opts.originalName) {
    const ext2 = opts.sniffed ? `.${opts.sniffed.ext}` : "";
    const prefix = opts.kind === "photo" ? "photo" : opts.kind === "voice" ? "message-vocal" : opts.kind === "video_note" ? "note-video" : opts.kind === "audio" ? "audio" : opts.kind === "video" ? "video" : "fichier";
    return sanitizeFileName(`${prefix}-${stamp}${ext2}`);
  }
  const clean = sanitizeFileName(opts.originalName);
  if (!opts.sniffed) return clean;
  const ext = extOf(clean);
  if (!ext) return sanitizeFileName(`${clean}.${opts.sniffed.ext}`);
  if (ext === opts.sniffed.ext.toLowerCase()) return clean;
  return sanitizeFileName(`${baseOf(clean)}.${opts.sniffed.ext}`);
}
function dedupeFileName(name, taken) {
  const vaultKey = (n) => n.replace(/[^a-zA-Z0-9._-]/g, "_");
  if (!taken.has(vaultKey(name))) {
    taken.add(vaultKey(name));
    return name;
  }
  const ext = extOf(name);
  const base = ext ? baseOf(name) : name;
  for (let i = 2; i < 1e3; i++) {
    const candidate = `${base}-${i}${ext ? `.${ext}` : ""}`;
    if (!taken.has(vaultKey(candidate))) {
      taken.add(vaultKey(candidate));
      return candidate;
    }
  }
  const last = `${base}-${Date.now()}${ext ? `.${ext}` : ""}`;
  taken.add(vaultKey(last));
  return last;
}
function escHtml(s) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function fmtSize(bytes) {
  const v = Number(bytes);
  if (!Number.isFinite(v) || v < 0) return "?";
  if (v < 1e3) return `${Math.round(v)} o`;
  if (v < 1e6) return `${Math.round(v / 1e3)} Ko`;
  return fmtMB(v / 1e6);
}
function basketItemLabel(att) {
  if (att.fileName) return sanitizeFileName(att.fileName);
  if (att.kind === "photo") return "photo";
  if (att.kind === "voice") return "message vocal";
  if (att.kind === "video_note") return "note vid\xE9o";
  return att.kind;
}
function basketQuestionText(items, ttlMinutes, extra) {
  const ok = items.filter((i) => !i.tooBig);
  const big = items.filter((i) => i.tooBig);
  const known = ok.filter((i) => i.att.sizeBytes != null);
  const totalBytes = known.reduce((acc, i) => acc + (i.att.sizeBytes ?? 0), 0);
  const sizeLabel = known.length === 0 ? "taille inconnue" : fmtSize(totalBytes);
  const lines = [`\u{1F4E6} <b>${items.length} fichier(s) re\xE7u(s)</b> \u2014 ${sizeLabel}`];
  if (big.length > 0) {
    const labels = big.map(
      (i) => `${escHtml(basketItemLabel(i.att))}${i.att.sizeBytes != null ? ` (${fmtSize(i.att.sizeBytes)})` : ""}`
    ).join(", ");
    lines.push(`\u26A0\uFE0F ${big.length} trop volumineux (limite Telegram : 20 Mo) \u2014 ${labels}`);
  }
  lines.push(
    "",
    `G\xE9n\xE9rer des liens temporaires de t\xE9l\xE9chargement (${ttlMinutes} min glissantes \u2014 chaque t\xE9l\xE9chargement relance le d\xE9lai) ?`,
    "\u{1F449} Appuie sur le bouton ci-dessous pour obtenir les liens.",
    "Tu peux envoyer d'autres fichiers d'abord pour les ajouter (5 min)."
  );
  if (extra) lines.push(extra);
  return lines.join("\n");
}
function basketResultText(outcomes, ttlMinutes) {
  const ok = outcomes.filter((o) => o.ok);
  const bad = outcomes.filter((o) => !o.ok);
  const lines = [];
  if (ok.length > 0) {
    lines.push(
      `\u{1F517} <b>${ok.length} lien(s) g\xE9n\xE9r\xE9(s)</b> \u2014 valables ${ttlMinutes} min (chaque t\xE9l\xE9chargement relance le d\xE9lai) :`
    );
    for (const o of ok) {
      const size = typeof o.sizeBytes === "number" ? ` \u2014 ${fmtSize(o.sizeBytes)}` : "";
      lines.push(`\u2022 <a href="${escHtml(String(o.url))}">${escHtml(o.name)}</a>${size}`);
    }
  }
  if (bad.length > 0) {
    if (lines.length > 0) lines.push("");
    lines.push(`\u274C <b>${bad.length} refus\xE9(s)</b> :`);
    for (const o of bad)
      lines.push(`\u2022 ${escHtml(o.name)} \u2014 ${escHtml(String(o.reason ?? "\xE9chec"))}`);
  }
  if (ok.length === 0) lines.push("", "Aucun lien g\xE9n\xE9r\xE9 \u2014 r\xE9essaie avec des fichiers \u2264 20 Mo.");
  return lines.join("\n");
}

// src/bot.ts
var import_os10 = __toESM(require("os"), 1);
var import_path20 = __toESM(require("path"), 1);
init_samaOrigin();

// src/watchlist.ts
var import_fs22 = __toESM(require("fs"), 1);
var import_path17 = __toESM(require("path"), 1);
function watchTickMs(intervalMin) {
  const raw = Math.floor(Number(intervalMin));
  const min = Number.isFinite(raw) && raw > 0 ? raw : 30;
  return Math.min(120, Math.max(5, min)) * 6e4;
}
function watchKey(url, lang, seasonName) {
  return `${String(url || "").replace(/\/+$/, "")}|${String(lang || "").toUpperCase()}|${String(seasonName || "")}`;
}
function watchlistFile() {
  return import_path17.default.join(nvDataDir(), "watchlist.json");
}
function listWatch() {
  try {
    const raw = import_fs22.default.readFileSync(watchlistFile(), "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    console.debug(`[watchlist] listWatch failed: ${e}`);
    return [];
  }
}
function saveWatch(entries) {
  try {
    import_fs22.default.mkdirSync(nvDataDir(), { recursive: true });
    import_fs22.default.writeFileSync(watchlistFile(), JSON.stringify(entries, null, 2));
  } catch (e) {
    console.warn(`[nv] suivis non sauvegard\xE9s : ${e?.message || e}`);
  }
}
function findWatch(entries, key) {
  return entries.find((e) => e.key === key);
}
function addWatch(entries, entry) {
  const key = watchKey(entry.url, entry.lang, entry.seasonName);
  if (entries.some((e) => e.key === key)) return { entries, added: false };
  const full = { ...entry, key, addedAt: Date.now() };
  const next = [...entries, full];
  saveWatch(next);
  return { entries: next, added: true };
}
function removeWatch(entries, key) {
  if (!entries.some((e) => e.key === key)) return { entries, removed: false };
  const next = entries.filter((e) => e.key !== key);
  saveWatch(next);
  return { entries: next, removed: true };
}
function countWatchOf(chatId) {
  return listWatch().filter((e) => Number(e.chatId) === Number(chatId)).length;
}
function removeWatchOf(chatId) {
  const entries = listWatch();
  const next = entries.filter((e) => Number(e.chatId) !== Number(chatId));
  if (next.length === entries.length) return 0;
  saveWatch(next);
  return entries.length - next.length;
}
function toggleWatchNotify(entries, key) {
  const idx = entries.findIndex((e) => e.key === key);
  if (idx < 0) return { entries, on: null };
  const next = [...entries];
  next[idx] = { ...next[idx], notify: !next[idx].notify };
  saveWatch(next);
  return { entries: next, on: next[idx].notify };
}
async function checkWatchUpdates(entries, parseFn) {
  const updates = [];
  for (const entry of entries) {
    if (!entry.seasonUrl) continue;
    let lists = {};
    try {
      lists = await parseFn(`${entry.seasonUrl.replace(/\/+$/, "")}/episodes.js`);
    } catch (e) {
      console.debug(`[watchlist] checkWatchUpdates parseFn failed for ${entry.seasonUrl}: ${e}`);
      continue;
    }
    const total = Math.max(0, ...Object.values(lists ?? {}).map((arr) => arr?.length ?? 0));
    if (total <= 0) continue;
    if (entry.lastTotal == null) {
      updates.push({ entry, newEpisodes: [], total });
      continue;
    }
    if (total > entry.lastTotal) {
      const newEpisodes = [];
      for (let ep = entry.lastTotal + 1; ep <= total; ep++) newEpisodes.push(ep);
      updates.push({ entry, newEpisodes, total });
    } else if (total < entry.lastTotal) {
      updates.push({ entry, newEpisodes: [], total });
    }
  }
  return updates;
}
function applyTotals(entries, updates) {
  const byKey = new Map(updates.map((u) => [u.entry.key, u.total]));
  const next = entries.map((e) => byKey.has(e.key) ? { ...e, lastTotal: byKey.get(e.key) } : e);
  saveWatch(next);
  return next;
}

// src/personal.ts
var import_fs23 = __toESM(require("fs"), 1);
var import_path18 = __toESM(require("path"), 1);
var SEARCHES_CAP = 15;
var VIEWS_CAP = 20;
var DOWNLOADS_CAP = 20;
var FAVORITES_PER_PAGE = 6;
function favoritesFile() {
  return import_path18.default.join(nvDataDir(), "favorites.json");
}
function historyFile() {
  return import_path18.default.join(nvDataDir(), "history.json");
}
function readJson(file, fallback) {
  try {
    return JSON.parse(import_fs23.default.readFileSync(file, "utf8"));
  } catch (e) {
    console.debug(`[personal] readJson failed for ${file}: ${e}`);
    return fallback;
  }
}
function writeJson(file, data) {
  try {
    import_fs23.default.mkdirSync(nvDataDir(), { recursive: true });
    import_fs23.default.writeFileSync(file, JSON.stringify(data, null, 2));
  } catch (e) {
    console.warn(`[nv] persistance personnelle impossible : ${e?.message || e}`);
  }
}
function favKey(url) {
  return String(url || "").replace(/\/+$/, "");
}
function listFavorites(chatId) {
  const all = readJson(favoritesFile(), []);
  return all.filter((e) => e && e.chatId === chatId);
}
function findFavorite(chatId, url) {
  const key = favKey(url);
  return listFavorites(chatId).find((e) => e.key === key);
}
function addFavorite(entry) {
  const all = readJson(favoritesFile(), []);
  const key = favKey(entry.url);
  if (all.some((e) => e.chatId === entry.chatId && e.key === key)) return { added: false };
  all.push({ ...entry, key, addedAt: Date.now() });
  writeJson(favoritesFile(), all);
  return { added: true };
}
function removeFavorite(chatId, url) {
  const all = readJson(favoritesFile(), []);
  const key = favKey(url);
  const next = all.filter((e) => !(e.chatId === chatId && e.key === key));
  if (next.length === all.length) return false;
  writeJson(favoritesFile(), next);
  return true;
}
function emptyHistory() {
  return { searches: [], views: [], downloads: [] };
}
function listHistory() {
  const data = readJson(historyFile(), emptyHistory());
  return {
    searches: Array.isArray(data.searches) ? data.searches : [],
    views: Array.isArray(data.views) ? data.views : [],
    downloads: Array.isArray(data.downloads) ? data.downloads : []
  };
}
function recordSearch(q, chatId) {
  const data = listHistory();
  data.searches = [{ q: String(q || "").slice(0, 80), at: Date.now(), ...chatId != null ? { chatId: Number(chatId) } : {} }, ...data.searches.filter((s) => s.q !== q)].slice(0, SEARCHES_CAP);
  writeJson(historyFile(), data);
}
function recordView(view) {
  const data = listHistory();
  data.views = [{ ...view, at: Date.now() }, ...data.views.filter((v) => v.url !== view.url)].slice(0, VIEWS_CAP);
  writeJson(historyFile(), data);
}
function recordDownload(dl) {
  const data = listHistory();
  data.downloads = [{ ...dl, at: Date.now() }, ...data.downloads].slice(0, DOWNLOADS_CAP);
  writeJson(historyFile(), data);
}
function listDownloadHistory(chatId) {
  return listHistory().downloads.filter((e) => e.chatId == null || Number(e.chatId) === Number(chatId));
}
function viewsOf(chatId) {
  return listHistory().views.filter((v) => v.chatId == null || Number(v.chatId) === Number(chatId));
}
function searchesOf(chatId) {
  return listHistory().searches.filter((s) => s.chatId == null || Number(s.chatId) === Number(chatId));
}
function countFavoritesOf(chatId) {
  const all = readJson(favoritesFile(), []);
  return all.filter((e) => e && Number(e.chatId) === Number(chatId)).length;
}
function removeFavoritesOf(chatId) {
  const all = readJson(favoritesFile(), []);
  const next = all.filter((e) => !(Number(e?.chatId) === Number(chatId)));
  if (next.length === all.length) return 0;
  writeJson(favoritesFile(), next);
  return all.length - next.length;
}
function wipeHistoryOf(chatId) {
  const data = listHistory();
  const viewsBefore = data.views.length;
  const searchesBefore = data.searches.length;
  const downloadsBefore = data.downloads.length;
  data.views = data.views.filter((v) => Number(v.chatId) !== Number(chatId));
  data.searches = data.searches.filter((s) => !(s.chatId != null && Number(s.chatId) === Number(chatId)));
  data.downloads = data.downloads.filter((d) => Number(d.chatId) !== Number(chatId));
  writeJson(
    historyFile(),
    data
  );
  return {
    views: viewsBefore - data.views.length,
    searches: searchesBefore - data.searches.length,
    downloads: downloadsBefore - data.downloads.length
  };
}
function findSearchByAt(at) {
  return listHistory().searches.find((e) => Number(e.at) === Number(at));
}
function findViewByAt(at) {
  return listHistory().views.find((e) => Number(e.at) === Number(at));
}
function findDownloadByAt(chatId, at) {
  return listDownloadHistory(chatId).find((e) => Number(e.at) === Number(at));
}
function deleteHistoryByAt(tab, at) {
  const data = listHistory();
  const before = tab === "search" ? data.searches.length : data.views.length;
  if (tab === "search") data.searches = data.searches.filter((e) => Number(e.at) !== Number(at));
  else data.views = data.views.filter((e) => Number(e.at) !== Number(at));
  const after = tab === "search" ? data.searches.length : data.views.length;
  if (after === before) return false;
  writeJson(historyFile(), data);
  return true;
}
function deleteHistoryItem(tab, index) {
  const data = listHistory();
  if (index < 0) return;
  if (tab === "search" && index < data.searches.length) data.searches.splice(index, 1);
  if (tab === "view" && index < data.views.length) data.views.splice(index, 1);
  if (tab === "dl" && index < data.downloads.length) data.downloads.splice(index, 1);
  writeJson(historyFile(), data);
}
function clearHistoryOf(chatId) {
  const data = listHistory();
  const before = { views: data.views.length, searches: data.searches.length, downloads: data.downloads.length };
  data.views = data.views.filter((v) => Number(v.chatId) !== Number(chatId));
  data.searches = data.searches.filter((s) => !(s.chatId != null && Number(s.chatId) === Number(chatId)));
  data.downloads = data.downloads.filter((d) => Number(d.chatId) !== Number(chatId));
  writeJson(historyFile(), data);
  return {
    views: before.views - data.views.length,
    searches: before.searches - data.searches.length,
    downloads: before.downloads - data.downloads.length
  };
}
var DEFAULT_FAV_FILTERS = { lang: "ALL", format: "ALL", sort: "recent" };
function formatFromSeasonName(name) {
  const n = String(name || "").toLowerCase();
  if (!n) return void 0;
  if (n.startsWith("film")) return "film";
  if (n.startsWith("oav")) return "oav";
  if (n.startsWith("saison")) return "saison";
  return void 0;
}
function filterFavorites(entries, filters) {
  const out = entries.filter((e) => {
    if (filters.lang !== "ALL" && (e.lang ?? "VOSTFR") !== filters.lang) return false;
    if (filters.format !== "ALL" && (e.format ?? "saison") !== filters.format) return false;
    return true;
  });
  if (filters.sort === "alpha") out.sort((a, b) => a.title.localeCompare(b.title, "fr"));
  else out.sort((a, b) => b.addedAt - a.addedAt);
  return out;
}
function favPage(entries, page) {
  const pages = Math.max(1, Math.ceil(entries.length / FAVORITES_PER_PAGE));
  const safe = Math.max(0, Math.min(page, pages - 1));
  return { slice: entries.slice(safe * FAVORITES_PER_PAGE, safe * FAVORITES_PER_PAGE + FAVORITES_PER_PAGE), page: safe, pages };
}

// src/directdl.ts
var EP_MAX = 5e3;
var SEASON_MAX = 99;
function cutSpan(text, span) {
  const at = text.toLowerCase().indexOf(span.toLowerCase());
  if (at < 0) return text;
  return text.slice(0, at) + " " + text.slice(at + span.length);
}
function cleanTitle(raw) {
  return raw.replace(/[\s._,:;·|/-]+/g, " ").replace(/\s+/g, " ").trim();
}
function parseDirectRequest(input) {
  let text = String(input || "").replace(/\s+/g, " ").trim();
  if (!text || text.startsWith("/")) return null;
  let lang;
  const langVost = /\bVOSTFR\b|\bVOST\b/i.exec(text);
  const langVf = langVost ? null : /(?:^|[\s,(])VF(?:$|[\s,)!])/i.exec(text);
  if (langVost) {
    lang = "VOSTFR";
    text = cutSpan(text, langVost[0]);
  } else if (langVf) {
    lang = "VF";
    text = cutSpan(text, langVf[0]);
  }
  let quality;
  const qual = /\b(2160|1080|720|480)\s?P\b/i.exec(text);
  if (qual) {
    quality = `${qual[1]}P`;
    text = cutSpan(text, qual[0]);
  }
  let season;
  let episode;
  const EDGE_L = "(?:^|[^A-Za-z0-9])";
  const EDGE_R = "(?=$|[^A-Za-z0-9])";
  const sE = new RegExp(String.raw`${EDGE_L}S\s?(\d{1,2})\s?[- ]?\s?(?:EP?|ÉP(?:ISODE)?|EPISODE)\s?(\d{1,4})${EDGE_R}`, "i").exec(text);
  const cross = sE ? null : /\b(\d{1,2})\s?[xX]\s?(\d{1,4})\b/.exec(text);
  const epWord = new RegExp(String.raw`${EDGE_L}(?:EP|ÉP(?:ISODE)?|EPISODE)\s?#?(\d{1,4})${EDGE_R}`, "i").exec(text);
  if (sE) {
    season = Number(sE[1]);
    episode = Number(sE[2]);
    text = cutSpan(text, sE[0]);
  } else if (cross) {
    season = Number(cross[1]);
    episode = Number(cross[2]);
    text = cutSpan(text, cross[0]);
  } else if (epWord) {
    episode = Number(epWord[1]);
    text = cutSpan(text, epWord[0]);
    const saisonWord = new RegExp(String.raw`${EDGE_L}(?:SAISON|SEASON)\s?#?(\d{1,2})${EDGE_R}`, "i").exec(text);
    if (saisonWord) {
      season = Number(saisonWord[1]);
      text = cutSpan(text, saisonWord[0]);
    } else {
      const sBare = /\bS(\d{1,2})\b/.exec(text);
      if (sBare) {
        season = Number(sBare[1]);
        text = cutSpan(text, sBare[0]);
      }
    }
  }
  if (!episode) return null;
  if (episode < 1 || episode > EP_MAX) return null;
  if (season != null && (season < 1 || season > SEASON_MAX)) return null;
  const title = cleanTitle(text);
  const letters = (title.match(/[A-Za-zÀ-ÿ]/g) || []).length;
  if (title.length < 3 || letters < 2) return null;
  return { title, season, episode, quality, lang };
}

// src/botserver.ts
var import_fs25 = __toESM(require("fs"), 1);
var import_http5 = __toESM(require("http"), 1);

// src/batchpages.ts
var import_fs24 = __toESM(require("fs"), 1);
var import_path19 = __toESM(require("path"), 1);
var import_crypto9 = require("crypto");
init_tempDownloadManager();
var MANIFESTS_CAP = 30;
var STALE_MS = 24 * 60 * 60 * 1e3;
function newBatchId() {
  return (0, import_crypto9.randomBytes)(16).toString("hex");
}
function tokenOf(downloadUrl) {
  try {
    return String(downloadUrl || "").split("/").filter(Boolean).pop() || "";
  } catch (e) {
    console.debug(`[batchpages] tokenOf failed: ${e}`);
    return "";
  }
}
function batchPageUrl(publicUrl, id) {
  return `${String(publicUrl || "").replace(/\/+$/, "")}/b/${id}`;
}
function episodeUrl(publicUrl, token, mode) {
  const q = mode === "dl" ? "dl=1" : "inline=true";
  return `${String(publicUrl || "").replace(/\/+$/, "")}/api/media/download/${token}?${q}`;
}
function isValidBatchId(id) {
  return /^[0-9a-f]{32}$/.test(String(id || ""));
}
function buildBatchManifest(input) {
  return {
    id: newBatchId(),
    jobId: String(input.jobId || ""),
    chatId: Number(input.chatId),
    title: String(input.title || "Anim\xE9"),
    seasonName: String(input.seasonName || ""),
    seasonTag: String(input.seasonTag || ""),
    lang: String(input.lang || ""),
    quality: String(input.quality || ""),
    createdAt: Date.now(),
    episodes: input.links.map((l) => ({
      ep: Number(l.epNum),
      token: tokenOf(l.downloadUrl),
      filename: String(l.filename || ""),
      sizeMB: Number(l.sizeMB) || 0,
      expiresAt: Number(l.expiresAt) || 0
    })),
    failed: (input.failed || []).slice(0, 200)
  };
}
function shouldSendBatchPage(requestedEpisodes, successCount) {
  return requestedEpisodes >= 2 && successCount >= 1;
}
function manifestsFile() {
  return import_path19.default.join(nvDataDir(), "batchpages.json");
}
function readManifests() {
  try {
    const raw = JSON.parse(import_fs24.default.readFileSync(manifestsFile(), "utf8"));
    return Array.isArray(raw) ? raw.filter((m) => m && m.id && Array.isArray(m.episodes)) : [];
  } catch (e) {
    console.debug(`[batchpages] readManifests failed: ${e}`);
    return [];
  }
}
function writeManifests(list) {
  try {
    import_fs24.default.mkdirSync(nvDataDir(), { recursive: true });
    import_fs24.default.writeFileSync(manifestsFile(), JSON.stringify(list, null, 2));
  } catch (e) {
    console.warn(`[nv] persistance pages de lot impossible : ${e?.message || e}`);
  }
}
function saveBatchManifest(manifest) {
  const list = readManifests().filter((m) => m.id !== manifest.id);
  list.unshift(manifest);
  writeManifests(list.slice(0, MANIFESTS_CAP));
}
function getBatchManifest(id) {
  if (!isValidBatchId(id)) return null;
  return readManifests().find((m) => m.id === id) ?? null;
}
function pruneBatchManifests(now = Date.now()) {
  const list = readManifests();
  const keep = list.filter((m) => {
    const allExpired = (m.episodes || []).every((e) => Number(e.expiresAt) < now);
    if (!allExpired) return true;
    return now - Number(m.createdAt) < STALE_MS;
  });
  if (keep.length !== list.length) writeManifests(keep.slice(0, MANIFESTS_CAP));
  return list.length - keep.length;
}
function escapeHtml(text) {
  return String(text ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function revalidateEpisodes(manifest, deps = {}) {
  const resolve = deps.resolve ?? ((t) => peekTempDownload(t));
  const exists = deps.exists ?? ((p) => import_fs24.default.existsSync(p));
  return (manifest.episodes || []).map((ref) => {
    const rec = resolve(ref.token);
    const alive = !!rec && !!rec.filePath && exists(rec.filePath);
    return { ep: ref.ep, state: alive ? "active" : "expired", filename: ref.filename, sizeMB: ref.sizeMB };
  });
}
function fmtMBs(mb) {
  return `${(Math.round(mb * 10) / 10).toString().replace(".", ",")} Mo`;
}
function fmtDate(ms) {
  const d = new Date(ms);
  return `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()} ${String(
    d.getHours()
  ).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}
function renderBatchPage(manifest, publicUrl, deps = {}) {
  const eps = revalidateEpisodes(manifest, deps);
  const active = eps.filter((e) => e.state === "active");
  const expired = eps.filter((e) => e.state === "expired");
  const failed = manifest.failed || [];
  const byEp = new Map(manifest.episodes.map((ref) => [ref.ep, ref]));
  const cards = eps.map((e) => {
    const num = `\xC9pisode ${e.ep}`;
    const ref = byEp.get(e.ep);
    if (e.state === "active" && ref) {
      const safeToken = encodeURIComponent(ref.token);
      return `<div class="card ok"><div class="epnum">${escapeHtml(num)}</div><div class="meta">${escapeHtml(
        e.filename
      )} \xB7 ${fmtMBs(e.sizeMB)}</div><div class="actions"><a class="btn" href="${episodeUrl(
        publicUrl,
        safeToken,
        "dl"
      )}">\u2B07\uFE0F T\xE9l\xE9charger</a><a class="btn ghost" href="${episodeUrl(
        publicUrl,
        safeToken,
        "inline"
      )}">\u25B6\uFE0F Lire en ligne</a></div></div>`;
    }
    return `<div class="card dead"><div class="epnum">${escapeHtml(num)}</div><div class="meta">\u23F3 Lien expir\xE9 \u2014 demande un nouveau t\xE9l\xE9chargement au bot.</div></div>`;
  }).join("\n");
  const failedCard = failed.length > 0 ? `<div class="card dead"><div class="epnum">\xC9pisodes non livr\xE9s</div><div class="meta">\u274C ${escapeHtml(
    failed.join(", ")
  )} \u2014 \xE9chec(s) de la source lors du lot. Aucun lien n'est fabriqu\xE9 pour eux.</div></div>` : "";
  const status = active.length > 0 ? `<p class="summary">\u2705 ${active.length} lien(s) actif(s)${expired.length > 0 ? ` \xB7 \u23F3 ${expired.length} expir\xE9(s)` : ""}${failed.length > 0 ? ` \xB7 \u274C ${failed.length} \xE9chou\xE9(s)` : ""} \u2014 chaque lien suit sa propre expiration (30 min glissantes par t\xE9l\xE9chargement).</p>` : `<p class="summary">\u23F3 Tous les liens de ce lot sont expir\xE9s \u2014 demande un nouveau t\xE9l\xE9chargement au bot pour en obtenir d'autres.</p>`;
  const title = escapeHtml(manifest.title);
  const season = escapeHtml(manifest.seasonName);
  const lang = escapeHtml(manifest.lang);
  const quality = escapeHtml(manifest.quality);
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${title} \u2014 lot nv</title><style>
:root{--bg:#0B0912;--surface:#1C1728;--accent:#8B5CF6;--accent2:#69E5EA;--text:#F4F2FA;--muted:#9C96B0;--line:#2A2340;--danger:#F0705A;--ok:#4ADE80}
*{box-sizing:border-box}body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:var(--bg);color:var(--text);margin:0;padding:24px 14px;line-height:1.45}
.wrap{max-width:640px;margin:0 auto}
h1{font-size:22px;margin:0 0 4px;word-break:break-word}
.sub{color:var(--muted);font-size:14px;margin:0 0 18px}
.summary{font-size:14px;color:var(--muted);margin:0 0 18px}
.card{background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:16px;margin-bottom:12px}
.card.ok{border-left:3px solid var(--accent)}
.card.dead{opacity:.75}
.epnum{font-weight:700;font-size:16px;margin-bottom:2px}
.meta{color:var(--muted);font-size:13px;word-break:break-all;margin-bottom:12px}
.card.dead .meta{margin-bottom:0}
.actions{display:flex;gap:10px;flex-wrap:wrap}
.btn{flex:1 1 140px;text-align:center;padding:12px 14px;border-radius:10px;text-decoration:none;font-weight:600;font-size:15px;background:var(--accent);color:#fff}
.btn.ghost{background:transparent;color:var(--accent2);border:1px solid var(--line)}
.badge{display:inline-block;padding:2px 8px;border-radius:99px;font-size:12px;border:1px solid var(--line);color:var(--muted);margin-right:6px}
footer{margin-top:22px;color:var(--muted);font-size:12px;text-align:center}
</style></head><body><div class="wrap">
<h1>${title}</h1>
<p class="sub">${season ? `\u{1F4D6} ${season} \xB7 ` : ""}${lang ? `${lang} \xB7 ` : ""}${quality ? `${quality} \xB7 ` : ""}lot du ${fmtDate(manifest.createdAt)}</p>
${status}
${cards}
${failedCard}
<footer>\u25C6 nv \u2014 liens temporaires du coffre, expiration propre \xE0 chaque \xE9pisode. Rien n'est stock\xE9 ici : la page ne fait que r\xE9f\xE9rencer les liens livr\xE9s par le bot.</footer>
</div></body></html>`;
}
function batchPageNotFoundHtml() {
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>Lot introuvable \u2014 nv</title><style>body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#0B0912;color:#F4F2FA;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:20px}.card{background:#1C1728;border:1px solid #2A2340;border-radius:14px;padding:36px;max-width:420px;width:100%;text-align:center}h1{font-size:20px;color:#F0705A;margin:0 0 8px}p{color:#9C96B0;font-size:14px}</style></head><body><div class="card"><div style="font-size:40px">\u{1F4E6}</div><h1>Lot introuvable</h1><p>Cette page de lot n'existe pas (ou a \xE9t\xE9 purg\xE9e).<br>Demande un nouveau t\xE9l\xE9chargement au bot.</p></div></body></html>`;
}

// src/botserver.ts
async function readJsonBody(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 16384) return null;
    chunks.push(chunk);
  }
  try {
    const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch (e) {
    console.debug(`[botserver] bodyReader JSON parse failed: ${e}`);
    return null;
  }
}
function adminError(res, code, message) {
  res.writeHead(code, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify({ ok: false, error: message }));
}
function landingPage(record) {
  const sizeMB = (record.sizeBytes / 1048576).toFixed(1).replace(".", ",");
  const safe = String(record.filename).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const isVideo = String(record.mimeType || "").startsWith("video/");
  const playBtn = isVideo ? `<a class="play" href="?inline=true">\u25B6\uFE0F Lire dans le navigateur</a>` : "";
  return `<!DOCTYPE html><html lang="fr"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${safe} \u2014 nv</title><style>body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;background:#0b0b0c;color:#f4f4f5;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:20px}.card{background:#141416;border:1px solid #26262a;border-radius:14px;padding:36px;max-width:520px;width:100%;text-align:center}h1{color:#a2e3cb;font-size:20px;word-break:break-all;margin:0 0 6px}.meta{color:#a1a1aa;font-size:14px;margin-bottom:26px}a.btn{display:block;padding:14px;border-radius:10px;text-decoration:none;font-weight:600;font-size:16px;background:#a2e3cb;color:#0b0b0c}a.play{display:block;margin-top:12px;padding:12px;border-radius:10px;text-decoration:none;font-weight:600;background:#1e1e22;color:#a2e3cb;border:1px solid #26262a}</style></head><body><div class="card"><div style="font-size:44px">\u{1F3AC}</div><h1>${safe}</h1><p class="meta">${sizeMB} Mo \xB7 lien temporaire (30 min glissantes)</p><a class="btn" href="?dl=1">\u2B07\uFE0F T\xE9l\xE9charger</a>${playBtn}</div></body></html>`;
}
function contentDisposition(filename) {
  const ascii = filename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}
function pipeGuarded(filePath, res, deps, start, end) {
  const stream = import_fs25.default.createReadStream(filePath, start != null ? { start, end } : void 0);
  stream.on("error", (err) => {
    deps.log(`flux m\xE9dia interrompu : ${String(err?.message || err)}`);
    res.destroy();
  });
  stream.pipe(res);
}
function serveBatchPage(id, res, deps) {
  const manifest = deps.getBatchManifest(id);
  if (!manifest) {
    res.writeHead(404, { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-cache, no-store, must-revalidate" });
    res.end(batchPageNotFoundHtml());
    return;
  }
  res.writeHead(200, { "content-type": "text/html; charset=utf-8", "cache-control": "private, no-cache, no-store, must-revalidate" });
  res.end(renderBatchPage(manifest, deps.publicUrl));
}
function serveToken(token, req, res, deps) {
  const record = deps.getTempDownload(token);
  if (!record || !import_fs25.default.existsSync(record.filePath)) {
    res.writeHead(410, { "content-type": "text/html; charset=utf-8" });
    res.end("<h1>\u23F3 Lien expir\xE9</h1><p>Demande un nouveau t\xE9l\xE9chargement au bot.</p>");
    return;
  }
  deps.touchTempDownload(token);
  const url = new URL(req.url || "/", "http://local");
  const wantsDownload = url.searchParams.get("dl") !== null;
  const wantsInline = url.searchParams.get("inline") !== null;
  const wantsLanding = req.method === "GET" && !wantsDownload && !wantsInline && !req.headers.range && String(req.headers.accept || "").includes("text/html");
  if (wantsLanding) {
    res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    res.end(landingPage(record));
    return;
  }
  let fileSize = record.sizeBytes;
  try {
    fileSize = import_fs25.default.statSync(record.filePath).size;
  } catch (e) {
    console.debug(`[botserver] fs.statSync failed for ${record.filePath}: ${e}`);
  }
  res.setHeader("Accept-Ranges", "bytes");
  res.setHeader("Content-Type", record.mimeType || "video/mp4");
  res.setHeader("Cache-Control", "private, no-cache, no-store, must-revalidate");
  if (wantsDownload) res.setHeader("Content-Disposition", contentDisposition(record.filename));
  const range = req.headers.range;
  if (range) {
    const parts = range.replace("bytes=", "").split("-");
    const start = parseInt(parts[0], 10);
    const end = parts[1] ? parseInt(parts[1], 10) : fileSize - 1;
    if (isNaN(start) || start >= fileSize || start > end) {
      res.writeHead(416, { "Content-Range": `bytes */${fileSize}` });
      res.end();
      return;
    }
    res.writeHead(206, { "Content-Range": `bytes ${start}-${end}/${fileSize}`, "Content-Length": end - start + 1 });
    pipeGuarded(record.filePath, res, deps, start, end);
    return;
  }
  res.setHeader("Content-Length", fileSize);
  if (req.method === "HEAD") {
    res.writeHead(200);
    res.end();
    return;
  }
  res.writeHead(200);
  pipeGuarded(record.filePath, res, deps);
}
function startBotServer(deps) {
  const server2 = import_http5.default.createServer(async (req, res) => {
    try {
      await handleBotRequest(req, res, deps);
    } catch (err) {
      deps.log(`erreur serveur interne : ${String(err?.message || err)}`);
      if (!res.headersSent) adminError(res, 500, "Erreur interne du serveur du bot.");
      else res.destroy();
    }
  });
  async function handleBotRequest(req, res, deps2) {
    const url = new URL(req.url || "/", "http://local");
    if (url.pathname === "/api/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ status: "ok", app: "nv-bot", pid: process.pid, uptimeSeconds: Math.floor(process.uptime()) }));
      return;
    }
    if (url.pathname === "/api/downloads") {
      const jobs = await deps2.recentJobs();
      const running = jobs.find((j) => j.status === "downloading" || j.status === "packaging") ?? null;
      const current = running ? (() => {
        const ep = running.episodes.find((e) => e.status === "downloading") ?? running.episodes.find((e) => e.status === "pending");
        return ep ? { id: `${running.id}:${ep.epNum}`, label: `${running.animeTitle} \u2014 E${ep.epNum}`, state: "running", percent: ep.progressPercent } : null;
      })() : null;
      const queued = running ? running.episodes.filter((e) => e.status === "pending").map((e) => ({ id: `${running.id}:${e.epNum}`, label: `E${e.epNum}`, state: "queued", percent: 0 })) : [];
      const recent = jobs.map((j) => ({
        id: j.id,
        label: `${j.animeTitle} \u2014 ${j.season} (${j.totalEpisodes} \xE9p.)`,
        state: j.status === "completed" ? "done" : j.status === "failed" ? "failed" : "running",
        percent: Math.round(j.episodes.filter((e) => e.status === "completed").length / Math.max(1, j.totalEpisodes) * 100)
      }));
      res.writeHead(200, { "content-type": "application/json" });
      res.end(
        JSON.stringify({
          current,
          queued,
          recent,
          links: deps2.listTempRecords().map((l) => ({ filename: l.filename, expiresAt: l.expiresAt, downloadCount: l.downloadCount }))
        })
      );
      return;
    }
    if (url.pathname === "/api/users" && req.method === "GET") {
      if (!deps2.userManager) {
        adminError(res, 503, "User Manager indisponible.");
        return;
      }
      res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: true, users: deps2.userManager.listUsers() }));
      return;
    }
    if (url.pathname === "/api/announce" && req.method === "POST") {
      if (!deps2.sendAnnouncement) {
        adminError(res, 503, "Envoi d'annonces indisponible.");
        return;
      }
      const body = await readJsonBody(req);
      const chatId = Math.floor(Number(body?.chatId));
      const text = String(body?.text || "");
      if (!Number.isFinite(chatId) || chatId <= 0) {
        adminError(res, 400, "Destinataire invalide (chatId num\xE9rique > 0).");
        return;
      }
      if (!text.trim() || text.length > 4e3) {
        adminError(res, 400, "Texte requis (4000 caract\xE8res max).");
        return;
      }
      const result = await deps2.sendAnnouncement(chatId, text);
      if (!result.ok) {
        adminError(res, 502, result.error || "\xC9chec d'envoi Telegram.");
        return;
      }
      res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }
    if (url.pathname === "/api/users/ban" && req.method === "POST") {
      if (!deps2.userManager) {
        adminError(res, 503, "User Manager indisponible.");
        return;
      }
      const body = await readJsonBody(req);
      const tgId = Math.floor(Number(body?.tgId));
      const kind = body?.kind === "perm" ? "perm" : body?.kind === "temp" ? "temp" : null;
      const minutes = Number(body?.minutes);
      const reason = String(body?.reason || "").slice(0, 120) || void 0;
      if (!Number.isFinite(tgId) || tgId <= 0 || !kind) {
        adminError(res, 400, "Param\xE8tres invalides (tgId num\xE9rique + kind temp|perm).");
        return;
      }
      if (kind === "temp" && (!Number.isFinite(minutes) || minutes <= 0)) {
        adminError(res, 400, "Bannissement temporaire : dur\xE9e en minutes requise (> 0).");
        return;
      }
      const result = deps2.userManager.ban(tgId, kind, Number.isFinite(minutes) && minutes > 0 ? minutes : void 0, reason);
      if (!result.ok) {
        adminError(res, 400, result.error || "Bannissement refus\xE9.");
        return;
      }
      res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: true, message: "Bannissement appliqu\xE9." }));
      return;
    }
    if (url.pathname === "/api/users/unban" && req.method === "POST") {
      if (!deps2.userManager) {
        adminError(res, 503, "User Manager indisponible.");
        return;
      }
      const body = await readJsonBody(req);
      const tgId = Math.floor(Number(body?.tgId));
      if (!Number.isFinite(tgId) || tgId <= 0) {
        adminError(res, 400, "tgId invalide.");
        return;
      }
      const result = deps2.userManager.unban(tgId);
      if (!result.ok) {
        adminError(res, 400, result.error || "D\xE9bannissement refus\xE9.");
        return;
      }
      res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: true, message: "Utilisateur d\xE9banni." }));
      return;
    }
    if (url.pathname === "/api/users/subadmin" && req.method === "POST") {
      if (!deps2.userManager) {
        adminError(res, 503, "User Manager indisponible.");
        return;
      }
      const body = await readJsonBody(req);
      const tgId = Math.floor(Number(body?.tgId));
      const on = body?.on === true || body?.on === "true";
      if (!Number.isFinite(tgId) || tgId <= 0) {
        adminError(res, 400, "tgId invalide.");
        return;
      }
      const result = deps2.userManager.subadmin(tgId, on);
      if (!result.ok) {
        adminError(res, 400, result.error || "Modification refus\xE9e.");
        return;
      }
      res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: true, message: on ? "Sous-administrateur ajout\xE9." : "Sous-administrateur retir\xE9.", count: result.count ?? 0 }));
      return;
    }
    if (url.pathname === "/api/users/wipe" && req.method === "POST") {
      if (!deps2.userManager) {
        adminError(res, 503, "User Manager indisponible.");
        return;
      }
      const body = await readJsonBody(req);
      const tgId = Math.floor(Number(body?.tgId));
      if (!Number.isFinite(tgId) || tgId <= 0) {
        adminError(res, 400, "tgId invalide.");
        return;
      }
      const result = deps2.userManager.wipe(tgId);
      if (!result.ok) {
        adminError(res, 400, result.error || "Suppression refus\xE9e.");
        return;
      }
      res.writeHead(200, { "content-type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ ok: true, message: "Donn\xE9es personnelles supprim\xE9es.", report: result.report }));
      return;
    }
    const media = /^\/(?:d|api\/media\/download)\/([0-9a-f]{16,64})$/.exec(url.pathname);
    if (media) {
      serveToken(media[1], req, res, deps2);
      return;
    }
    const batch = /^\/b\/([0-9a-f]{16,64})$/.exec(url.pathname);
    if (batch) {
      serveBatchPage(batch[1], res, deps2);
      return;
    }
    const imageId = /^\/(?:t|p)\/([0-9a-f]{16})$/.exec(url.pathname);
    if (imageId) {
      const isPhoto = url.pathname.startsWith("/p/");
      if ((isPhoto || !deps2.getThumb) && !deps2.getPosterMedia) {
        res.writeHead(404, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "not found" }));
        return;
      }
      if (req.method !== "GET" && req.method !== "HEAD") {
        res.writeHead(405, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "method not allowed" }));
        return;
      }
      let bytes = null;
      let contentType = "image/jpeg";
      if (isPhoto) {
        bytes = (await deps2.getPosterMedia?.(imageId[1]))?.full ?? null;
      } else if (deps2.getPosterMedia) {
        bytes = (await deps2.getPosterMedia(imageId[1]))?.thumb ?? null;
      } else {
        const image = await deps2.getThumb?.(imageId[1]);
        bytes = image?.buffer ?? null;
        contentType = image?.contentType || "image/jpeg";
      }
      if (!bytes) {
        res.writeHead(404, { "content-type": "application/json" });
        res.end(JSON.stringify({ error: "not found" }));
        return;
      }
      res.writeHead(200, {
        "content-type": contentType,
        "content-length": bytes.length,
        "cache-control": "public, max-age=604800"
        // 7 j — cache disque côté bot aligné
      });
      if (req.method === "HEAD") {
        res.end();
        return;
      }
      res.end(bytes);
      return;
    }
    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "not found" }));
  }
  server2.listen(deps.mediaPort, "127.0.0.1", () => {
    deps.log(`HTTP interne pr\xEAt sur 127.0.0.1:${deps.mediaPort}`);
  });
  return server2;
}

// src/bot.ts
var env = readNvEnv();
var tgMediaBotKey = (0, import_crypto10.createHash)("sha1").update(`bot:${env.telegramToken}`).digest("hex").slice(0, 12);
var log = (message) => console.log(`[nv] ${message}`);
var subAdminIds = parseAuthorizedIds(env.authorizedUsers, env.ownerId);
var envMtimeMs = 0;
try {
  envMtimeMs = import_fs26.default.statSync(nvEnvFile()).mtimeMs;
} catch (e) {
  console.debug(`[bot] initial envMtimeMs failed: ${e}`);
}
function refreshEnv() {
  try {
    const mtime = import_fs26.default.statSync(nvEnvFile()).mtimeMs;
    if (mtime === envMtimeMs) return;
    envMtimeMs = mtime;
    const next = readNvEnv();
    const nextSubs = parseAuthorizedIds(next.authorizedUsers, next.ownerId);
    const ownerChanged = next.ownerId !== env.ownerId;
    env = next;
    subAdminIds = nextSubs;
    log(`nv/.env recharg\xE9 \xE0 chaud${ownerChanged ? " (NV_OWNER_ID a chang\xE9 \u2014 red\xE9marre pour un effet complet)" : ""} : ${subAdminIds.length} sous-admin(s)`);
  } catch (e) {
    console.debug(`[bot] refreshEnv failed: ${e}`);
  }
}
var roleOfFrom = (fromId) => roleOf(fromId, env.ownerId, subAdminIds);
var isOwner = (fromId) => isOwnerFrom(fromId, env.ownerId);
var isAdmin = (fromId) => isAdminFrom(fromId, env.ownerId, subAdminIds);
if (!env.telegramToken) {
  console.error(`[nv] NV_TELEGRAM_TOKEN manquant \u2014 r\xE8gle-le dans ${nvEnvFile()} puis relance.`);
  process.exit(1);
}
if (!env.ownerId) {
  console.error(`[nv] NV_OWNER_ID manquant \u2014 ton id Telegram (@userinfobot), dans ${nvEnvFile()}.`);
  process.exit(1);
}
ensureNvDirs();
if (env.samaDisabled) process.env.NEBULA_SAMA_DISABLED = "1";
if (env.voiranimeDisabled) process.env.NEBULA_VOIRANIME_DISABLED = "1";
if (env.defaultAnimeSource) process.env.NEBULA_DEFAULT_ANIME_SOURCE = env.defaultAnimeSource;
if (env.animeProxy) process.env.NEBULA_ANIME_PROXY = env.animeProxy;
initNvDelivery(env.publicUrl);
var api = new TelegramApi(env.telegramToken);
var botUsername = "";
var rtConfig = loadSettings({ defaultLang: env.defaultLang, notify: true });
var sessions = /* @__PURE__ */ new Map();
var sessionsOf = (chatId) => {
  let session = sessions.get(chatId);
  if (!session) {
    session = { selected: /* @__PURE__ */ new Set(), total: 0, awaitRange: false, lastRandomPicks: [], favFilters: { ...DEFAULT_FAV_FILTERS } };
    sessions.set(chatId, session);
  }
  session.lastUsedAt = Date.now();
  return session;
};
var SESSION_IDLE_MS = 2 * 60 * 60 * 1e3;
function sweepIdleSessions(now = Date.now()) {
  let removed = 0;
  for (const [chatId, session] of sessions) {
    if (session.batchInFlight) continue;
    if (now - (session.lastUsedAt ?? now) > SESSION_IDLE_MS) {
      sessions.delete(chatId);
      removed += 1;
    }
  }
  return removed;
}
var sessionSweeper = setInterval(() => {
  const removed = sweepIdleSessions();
  if (removed > 0) log(`${removed} session(s) m\xE9moire inutilis\xE9e(s) retir\xE9e(s)`);
}, 10 * 6e4);
sessionSweeper.unref();
function newNovaboxSession(animeTitle, animeUrl) {
  return {
    step: "select_anime",
    source: "as",
    animeTitle,
    animeUrl,
    languages: [],
    seasons: [],
    timer: null
  };
}
var langFlag = (lang) => String(lang).toUpperCase() === "VF" ? "\u{1F1EB}\u{1F1F7} VF" : "\u{1F1EF}\u{1F1F5} VOSTFR";
var truncate = (text, max) => text.length > max ? `${text.slice(0, max - 1)}\u2026` : text;
var closeRow = [{ text: "\u2716 Fermer", callback_data: encodeCb({ scope: "cancel" }) }];
async function sendScreen(chatId, chat, text, rows) {
  const message = await api.sendMessage(chatId, text, inlineKeyboard([...rows, closeRow]));
  chat.screen = { messageId: message.message_id, kind: "text" };
  return message.message_id;
}
async function editScreen(chatId, chat, messageId, text, rows) {
  const keyboard = inlineKeyboard([...rows, closeRow]);
  if (chat.screen?.messageId === messageId && chat.screen.kind === "photo") {
    if (await api.editMessageCaption(chatId, messageId, text, keyboard, true)) return;
    await sendScreen(chatId, chat, text, rows);
    return;
  }
  if (await api.editMessageText(chatId, messageId, text, keyboard, true)) {
    chat.screen = { messageId, kind: "text" };
    return;
  }
  await sendScreen(chatId, chat, text, rows);
}
async function showMenu(chatId, chat, messageId, fromId) {
  const rows = [];
  if (env.publicUrl) rows.push([{ text: "\u{1F4CA} Dashboard", url: `${env.publicUrl}/` }]);
  rows.push([
    { text: "\u{1F4E5} File & liens", callback_data: encodeCb({ scope: "status" }) },
    { text: "\u{1F9F9} Purge", callback_data: encodeCb({ scope: "purge" }) }
  ]);
  if (fromId != null && isAdmin(fromId)) {
    rows.push([
      { text: "\u{1F465} Utilisateurs", callback_data: encodeCb({ scope: "userlist" }) },
      { text: "\u{1F4CA} Statistiques", callback_data: encodeCb({ scope: "userstats" }) }
    ]);
  }
  if (botUsername) {
    rows.push([{ text: `\u{1F50E} Mode Inline (@${truncate(botUsername, 20)})`, switch_inline_query: "" }]);
  }
  const text = `${NV_MARK} \xB7 <i>anime, en priv\xE9</i>

Tape le <b>nom d'un anim\xE9</b> \u2014 tout le reste est guid\xE9.

\u{1F7E3} VF par d\xE9faut, bascule VOSTFR en un clic
\u26AB S\xE9lection multiple \xB7 plages \xB7 lot
\u26A1 Chaque \xE9pisode livr\xE9 d\xE8s qu'il est pr\xEAt
\u2696\uFE0F Qualit\xE9 r\xE9elle v\xE9rifi\xE9e sur le fichier`;
  if (messageId) {
    await editScreen(chatId, chat, messageId, text, rows);
  } else {
    await api.sendMessageWithReplyMarkup(chatId, text, menuReplyMarkup());
    chat.screen = void 0;
  }
}
async function startSearch(chatId, query, fromId) {
  const chat = sessionsOf(chatId);
  chat.selected.clear();
  chat.randomPulse = false;
  recordSearch(query, fromId);
  if (fromId) bumpUserStats(fromId, { searches: 1 });
  const { source, rest } = parseLeadingSourceFlag(query);
  const q = truncate(rest, 60);
  const probeText = `${NV_MARK} \u{1F50E} Recherche <b>\xAB ${esc(q)} \xBB</b>\u2026`;
  if (chat.screen?.kind === "photo") {
    const m = await api.sendMessage(chatId, probeText);
    await api.deleteMessage(chatId, chat.screen.messageId);
    chat.screen = { messageId: m.message_id, kind: "text" };
  } else if (chat.screen?.messageId) {
    const ok = await api.editMessageText(chatId, chat.screen.messageId, probeText, inlineKeyboard([closeRow]));
    if (!ok) {
      const m = await api.sendMessage(chatId, probeText);
      chat.screen = { messageId: m.message_id, kind: "text" };
    }
  } else {
    const m = await api.sendMessage(chatId, probeText);
    chat.screen = { messageId: m.message_id, kind: "text" };
  }
  const probeId = chat.screen.messageId;
  try {
    const results = await searchAnime(rest, source);
    if (results.length === 0) {
      const altHint = source === "as" ? "\n\u{1F4A1} Autre catalogue : retape avec \xAB va \xBB devant le titre." : "";
      await editScreen(
        chatId,
        chat,
        probeId,
        `${NV_MARK} \u{1F50E} <b>\xAB ${esc(q)} \xBB</b> \u2014 0 titre

V\xE9rifie l'orthographe ou essaie le <i>titre romaji</i>.${altHint}`,
        []
      );
      return;
    }
    chat.novabox = {
      ...newNovaboxSession("", ""),
      userSearchQuery: query,
      searchResults: results.map((r) => ({
        title: r.title,
        subtitle: r.subtitle,
        url: r.url,
        language: r.language ?? void 0,
        slug: r.slug
      }))
    };
    if (results.length === 1) {
      await selectAnime(chatId, chat, { title: results[0].title, url: results[0].url }, void 0, void 0, fromId);
      return;
    }
    const shown = Math.min(results.length, MAX_RESULT_BUTTONS);
    const buttons = [];
    for (let i = 0; i < shown; i++) {
      const r = results[i];
      buttons.push({
        text: truncate(`${i + 1} \u25B8 ${r.title}`, 34),
        callback_data: encodeCb({ scope: "res", index: i })
      });
    }
    const rows = [];
    for (let i = 0; i < buttons.length; i += 2) rows.push(buttons.slice(i, i + 2));
    const extra = results.length > shown ? `
<i>+${results.length - shown} autres \u2014 affine ta recherche.</i>` : "";
    await editScreen(
      chatId,
      chat,
      probeId,
      `${NV_MARK} \u{1F50E} <b>\xAB ${esc(q)} \xBB</b> \u2014 ${results.length} titres
<i>Choisis ton anim\xE9 :</i>${extra}`,
      rows
    );
  } catch (e) {
    await editScreen(
      chatId,
      chat,
      probeId,
      `${NV_MARK} \u274C Recherche impossible
<i>${esc(truncate(String(e?.message || e), 120))}</i>
R\xE9essaie \u2014 le catalogue est parfois capricieux.${source === "as" ? "\n\u{1F4A1} Autre catalogue : retape avec \xAB va \xBB devant le titre." : source === "va" ? "\n\u{1F4A1} Essaie aussi sans le \xAB va \xBB (catalogue par d\xE9faut)." : ""}`,
      [[{ text: "\u25C6 Menu", callback_data: encodeCb({ scope: "menu" }) }]]
    );
  }
}
var normTitle = (t) => String(t || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
async function runDirectDownload(chatId, chat, direct, fromId) {
  if (chat.batchInFlight) {
    await api.sendMessage(
      chatId,
      `${NV_MARK} \u23F3 <b>Un lot est d\xE9j\xE0 en cours</b>
Attends sa fin \u2014 les \xE9pisodes d\xE9j\xE0 livr\xE9s restent actifs.`
    );
    return;
  }
  const { source, rest } = parseLeadingSourceFlag(direct.title);
  const title = truncate(rest, 60);
  const probeText = `${NV_MARK} \u26A1 <b>T\xE9l\xE9chargement direct</b>
\u{1F50E} \xAB ${esc(title)} \xBB \xB7 ${direct.season ? `S${direct.season} \xB7 ` : ""}E${direct.episode}${direct.quality ? ` \xB7 ${direct.quality}` : ""}${direct.lang ? ` \xB7 ${direct.lang}` : ""} \u2014 recherche\u2026`;
  if (chat.screen?.kind === "photo") {
    const m = await api.sendMessage(chatId, probeText);
    await api.deleteMessage(chatId, chat.screen.messageId);
    chat.screen = { messageId: m.message_id, kind: "text" };
  } else if (chat.screen?.messageId) {
    const ok = await api.editMessageText(chatId, chat.screen.messageId, probeText, inlineKeyboard([closeRow]));
    if (!ok) {
      const m = await api.sendMessage(chatId, probeText);
      chat.screen = { messageId: m.message_id, kind: "text" };
    }
  } else {
    const m = await api.sendMessage(chatId, probeText);
    chat.screen = { messageId: m.message_id, kind: "text" };
  }
  const probeId = chat.screen.messageId;
  let results;
  try {
    results = await searchAnime(title, source);
  } catch (e) {
    await editScreen(
      chatId,
      chat,
      probeId,
      `${NV_MARK} \u274C Recherche impossible
<i>${esc(truncate(String(e?.message || e), 120))}</i>
R\xE9essaie, ou navigue normalement (envoie juste le titre).`,
      [[{ text: "\u25C6 Menu", callback_data: encodeCb({ scope: "menu" }) }]]
    );
    return;
  }
  if (results.length === 0) {
    const altHint = source === "as" ? "\n\u{1F4A1} Autre catalogue : retape avec \xAB va \xBB devant le titre." : "";
    await editScreen(
      chatId,
      chat,
      probeId,
      `${NV_MARK} \u26A1 <b>\xAB ${esc(title)} \xBB</b> \u2014 0 titre
V\xE9rifie l'orthographe ou essaie le <i>titre romaji</i>.${altHint}`,
      []
    );
    return;
  }
  const wanted = normTitle(direct.title);
  const strong = results.filter((r) => {
    const n = normTitle(r.title);
    return n === wanted || n.replace(/\s/g, "").startsWith(wanted.replace(/\s/g, ""));
  });
  const chosen = strong.length === 1 ? strong[0] : results.length === 1 ? results[0] : void 0;
  if (!chosen) {
    chat.novabox = {
      ...newNovaboxSession("", ""),
      userSearchQuery: direct.title,
      searchResults: results.map((r) => ({
        title: r.title,
        subtitle: r.subtitle,
        url: r.url,
        language: r.language ?? void 0,
        slug: r.slug
      }))
    };
    const shown = Math.min(results.length, MAX_RESULT_BUTTONS);
    const buttons = [];
    for (let i = 0; i < shown; i++) {
      buttons.push({ text: truncate(`${i + 1} \u25B8 ${results[i].title}`, 34), callback_data: encodeCb({ scope: "res", index: i }) });
    }
    const rows = [];
    for (let i = 0; i < buttons.length; i += 2) rows.push(buttons.slice(i, i + 2));
    await editScreen(
      chatId,
      chat,
      probeId,
      `${NV_MARK} \u26A1 <b>\xAB ${esc(title)} \xBB</b> \u2014 ${results.length} titres proches
<i>Plusieurs correspondent \u2014 choisis le bon, puis s\xE9lectionne E${direct.episode} \xE0 la grille :</i>`,
      rows
    );
    return;
  }
  await selectAnime(chatId, chat, chosen, direct.lang ?? rtConfig.defaultLang, direct, fromId);
}
async function continueDirectDownload(chatId, chat, direct, fromId) {
  const novabox = chat.novabox;
  if (!novabox) return;
  const seasons = novabox.seasons ?? [];
  if (seasons.length === 0) {
    await api.sendMessage(chatId, `${NV_MARK} \u274C Aucune saison trouv\xE9e pour ce titre.`);
    return;
  }
  let seasonIndex = -1;
  if (direct.season != null) {
    seasonIndex = seasons.findIndex((x) => Number(String(x.name).match(/\d+/)?.[0] ?? -1) === direct.season);
    if (seasonIndex < 0) {
      await api.sendMessage(
        chatId,
        `${NV_MARK} \u26A0\uFE0F Saison ${direct.season} introuvable \u2014 saisons r\xE9elles ci-dessous. Choisis-la, puis E${direct.episode} \xE0 la grille.`
      );
      await showSeasons(chatId, chat);
      return;
    }
  } else if (seasons.length === 1) {
    seasonIndex = 0;
  } else {
    await api.sendMessage(
      chatId,
      `${NV_MARK} \u2139\uFE0F Ce titre a plusieurs saisons \u2014 choisis-la, puis s\xE9lectionne E${direct.episode} \xE0 la grille (ou retape avec <b>S2</b>).`
    );
    await showSeasons(chatId, chat);
    return;
  }
  await selectSeason(chatId, chat, seasonIndex);
  const total = chat.total;
  if (direct.episode > total || direct.episode < 1) {
    await api.sendMessage(
      chatId,
      `${NV_MARK} \u26A0\uFE0F E${direct.episode} indisponible \u2014 cette saison compte <b>${total}</b> \xE9pisode(s). Choisis dans la grille ci-dessus.`
    );
    return;
  }
  chat.selected = /* @__PURE__ */ new Set([direct.episode]);
  if (direct.quality) {
    const scan = await qualityScanFor(chat, novabox, direct.episode);
    if (scan.labels.length > 0 && !scan.labels.includes(direct.quality)) {
      await api.sendMessage(
        chatId,
        `${NV_MARK} \u26A0\uFE0F <b>${direct.quality}</b> indisponible pour cette source \u2014 r\xE9ellement servies : <b>${scan.labels.join(
          ", "
        )}</b>. Choisis :`
      );
      const screenId = chat.screen?.messageId;
      if (screenId) await showQualityScreen(chatId, chat, screenId);
      return;
    }
    await startBatch(chatId, chat, direct.quality, void 0, fromId);
    return;
  }
  const defaultQuality = env.defaultQuality === "720P" ? "720P" : "480P";
  await startBatch(chatId, chat, defaultQuality, void 0, fromId);
}
async function selectAnime(chatId, chat, chosen, preferLang, direct, fromId) {
  const novabox = newNovaboxSession(chosen.title, chosen.url);
  novabox.userSearchQuery = chat.novabox?.userSearchQuery;
  const isVaEntry = isVoiranimeEntryUrl(chosen.url);
  if (isVaEntry) novabox.source = "va";
  novabox.searchResults = chat.novabox?.searchResults;
  chat.novabox = novabox;
  chat.selected.clear();
  chat.posterUrl = void 0;
  const waitText = `${NV_MARK} \u23F3 <b>${esc(truncate(chosen.title, 60))}</b>
Analyse des saisons\u2026`;
  if (chat.screen?.kind === "text" && chat.screen.messageId) {
    if (!await api.editMessageText(chatId, chat.screen.messageId, waitText, inlineKeyboard([closeRow]))) {
      const m = await api.sendMessage(chatId, waitText);
      chat.screen = { messageId: m.message_id, kind: "text" };
    }
  } else {
    const m = await api.sendMessage(chatId, waitText);
    if (chat.screen?.kind === "photo") await api.deleteMessage(chatId, chat.screen.messageId);
    chat.screen = { messageId: m.message_id, kind: "text" };
  }
  const waitId = chat.screen.messageId;
  try {
    if (isVaEntry && !(novabox.searchResults ?? []).some((e) => e.url === chosen.url)) {
      try {
        const langs = await voiranimeSeasonLanguages(chosen.url);
        if (langs) {
          const entries = [];
          if (langs.hasVf) {
            entries.push({ title: `${chosen.title} VF`, subtitle: "VF", url: chosen.url, language: "VF" });
          }
          if (langs.hasVostfr) {
            entries.push({ title: `${chosen.title} VOSTFR`, subtitle: "VOSTFR", url: chosen.url, language: "VOSTFR" });
          }
          if (entries.length > 0) novabox.searchResults = entries;
        }
      } catch (e) {
        console.debug(`[bot] searchResults populate failed: ${e}`);
      }
    }
    const [result, poster] = await Promise.all([
      wireSessionSeasons(novabox, chosen, preferLang ?? rtConfig.defaultLang),
      fetchAnimePoster(chosen.url)
    ]);
    chat.posterUrl = poster;
    recordView({ chatId, title: chosen.title, url: chosen.url, posterUrl: poster ?? null });
    if (result.status !== "ok") {
      await editScreen(
        chatId,
        chat,
        waitId,
        `${NV_MARK} \u274C <b>${esc(truncate(chosen.title, 40))}</b>
${esc(
          truncate(String(result.message ?? "langue indisponible").replace(/\*/g, ""), 160)
        )}`,
        [[{ text: "\u2B05\uFE0F Recommencer", callback_data: encodeCb({ scope: "menu" }) }]]
      );
      return;
    }
    if (poster) {
      const photo = await api.sendPhotoUrl(chatId, poster, waitText);
      if (photo) {
        chat.screen = { messageId: photo.message_id, kind: "photo" };
        await api.deleteMessage(chatId, waitId);
      }
    }
    if (direct) {
      await continueDirectDownload(chatId, chat, direct, fromId);
      return;
    }
    await showSeasons(chatId, chat, result.header ? result.header.replace(/\*/g, "") : void 0);
  } catch (e) {
    const target = chat.screen?.messageId ?? waitId;
    await editScreen(
      chatId,
      chat,
      target,
      `${NV_MARK} \u274C <b>${esc(truncate(chosen.title, 40))}</b>
Lecture impossible : ${esc(truncate(String(e?.message || e), 100))}`,
      [[{ text: "\u25C6 Menu", callback_data: encodeCb({ scope: "menu" }) }]]
    );
  }
}
async function showSeasons(chatId, chat, note) {
  const novabox = chat.novabox;
  if (!novabox) return;
  const seasons = novabox.seasons ?? [];
  if (seasons.length === 0) {
    await api.sendMessage(chatId, "\u25C6 \u274C Aucune saison trouv\xE9e pour ce titre.");
    return;
  }
  if (seasons.length === 1) {
    await selectSeason(chatId, chat, 0);
    return;
  }
  const src = novabox.sourceSeasons ?? [];
  const langs = ["VF", "VOSTFR"].filter((l) => src.some((x) => x.language === l));
  const buttons = seasons.map((s, i) => ({
    text: truncate(`\u25B6 ${s.name}`, 20),
    callback_data: encodeCb({ scope: "sez", index: i })
  }));
  const rows = [];
  for (let i = 0; i < buttons.length; i += 2) rows.push(buttons.slice(i, i + 2));
  const other = (novabox.selectedLanguage || "").toUpperCase() === "VF" ? "VOSTFR" : "VF";
  const otherListed = src.some((s) => s.language === other);
  rows.push([
    otherListed ? { text: `\u{1F501} ${other === "VF" ? "\u{1F1EB}\u{1F1F7} VF" : "\u{1F1EF}\u{1F1F5} VOSTFR"}`, callback_data: encodeCb({ scope: "lang", lang: other }) } : { text: `\u{1F50E} ${other} (sonde)`, callback_data: encodeCb({ scope: "lang", lang: other }) },
    { text: "\u2B05\uFE0F R\xE9sultats", callback_data: encodeCb({ scope: "back", to: "res" }) }
  ]);
  if (chat.randomPulse) {
    rows.push([{ text: "\u{1F3B2} Autre pioche", callback_data: encodeCb({ scope: "random" }) }]);
  }
  const trackSeason = seasons[seasons.length - 1];
  if (trackSeason) {
    const wKey = watchKey(novabox.animeUrl, (novabox.selectedLanguage || "VOSTFR").toUpperCase(), trackSeason.name);
    const followed = findWatch(listWatch(), wKey);
    rows.push([
      followed ? { text: `\u{1F515} Suivi \xB7 ${truncate(trackSeason.name, 16)}`, callback_data: encodeCb({ scope: "unwatch" }) } : { text: `\u{1F514} Suivre \xB7 ${truncate(trackSeason.name, 16)}`, callback_data: encodeCb({ scope: "watch" }) }
    ]);
  }
  const isFav = findFavorite(chatId, novabox.animeUrl) != null;
  rows.push([
    isFav ? { text: "\u2605 En favori \u2014 retirer", callback_data: encodeCb({ scope: "unfav" }) } : { text: "\u2B50 Ajouter aux favoris", callback_data: encodeCb({ scope: "fav" }) }
  ]);
  const text = `${NV_MARK} <b>${esc(truncate(novabox.animeTitle, 50))}</b>
\u{1F39E} ${seasons.length} saison(s) \xB7 ${langs.map((l) => langFlag(l)).join(" \xB7 ") || "langues inconnues"}
${NV_RULE}
Version : <b>${langFlag(novabox.selectedLanguage)}</b> \u2014 choisis ta saison :` + (note ? `
\u2139\uFE0F ${esc(truncate(note, 120))}` : "");
  const targetId = chat.screen?.messageId;
  if (targetId) await editScreen(chatId, chat, targetId, text, rows);
  else await sendScreen(chatId, chat, text, rows);
}
async function switchLang(chatId, chat, lang) {
  const novabox = chat.novabox;
  if (!novabox || !novabox.sourceSeasons?.length) return;
  const allSeasons = novabox.sourceSeasons;
  const targetId = chat.screen?.messageId;
  if (targetId) {
    await editScreen(chatId, chat, targetId, `${NV_MARK} \u{1F50E} ${langFlag(lang)} \u2014 sondage de la langue\u2026`, []);
  } else {
    await api.sendMessage(chatId, `\u{1F50E} ${lang}\u2026`);
  }
  try {
    if (!allSeasons.some((s) => s.language === lang)) {
      const { enrichSamaSeasons: enrichSamaSeasons2 } = await Promise.resolve().then(() => (init_pipeline(), pipeline_exports));
      novabox.sourceSeasons = await enrichSamaSeasons2(allSeasons, lang, novabox.animeUrl);
    }
    const result = applyLanguagePolicy(novabox.sourceSeasons, lang, novabox.source);
    if (result.status !== "ok") {
      if (targetId) {
        await editScreen(chatId, chat, targetId, `${NV_MARK} \u274C ${esc(result.message?.replace(/\*/g, "") ?? "langue indisponible")}`, [
          [{ text: "\u2B05\uFE0F Saisons", callback_data: encodeCb({ scope: "back", to: "sez" }) }]
        ]);
      } else {
        await api.sendMessage(chatId, `\u274C ${result.message?.replace(/\*/g, "")}`);
      }
      return;
    }
    novabox.seasons = result.seasons;
    novabox.languages = novabox.sourceSeasons.map((s) => s.language).filter(Boolean);
    novabox.selectedLanguage = result.language;
    await showSeasons(chatId, chat, result.header ? result.header.replace(/\*/g, "") : void 0);
  } catch (e) {
    if (targetId) {
      await editScreen(chatId, chat, targetId, `${NV_MARK} \u274C Erreur langue : ${esc(truncate(String(e?.message || e), 100))}`, [
        [{ text: "\u2B05\uFE0F Saisons", callback_data: encodeCb({ scope: "back", to: "sez" }) }]
      ]);
    } else {
      await api.sendMessage(chatId, `\u274C Erreur langue : ${truncate(String(e?.message || e), 100)}`);
    }
  }
}
async function selectSeason(chatId, chat, index) {
  const novabox = chat.novabox;
  if (!novabox) return;
  const season = (novabox.seasons ?? [])[index] ?? (novabox.seasons ?? [])[0];
  if (!season) return;
  novabox.selectedSeason = season;
  chat.selected.clear();
  chat.awaitRange = false;
  const waitText = `${NV_MARK} \u23F3 <b>${esc(truncate(novabox.animeTitle, 40))}</b>
\u{1F4D6} ${esc(truncate(season.name, 40))} \u2014 chargement des \xE9pisodes\u2026`;
  const waitId = chat.screen?.messageId;
  if (waitId) await editScreen(chatId, chat, waitId, waitText, []);
  try {
    let lists;
    if (season.isVoiranime) {
      const vaEps = voiranimeSelectableEpisodes(
        await voiranimeEpisodes(season.url, season.language ?? novabox.selectedLanguage ?? "VF")
      );
      novabox.voiranimeAnimeUrl = season.url;
      novabox.voiranimeEpisodes = vaEps;
      lists = { 1: new Array(vaEps.length).fill("") };
      console.log(`[nv] \xE9pisodes DLE : ${vaEps.length} (langue ${season.language ?? novabox.selectedLanguage ?? "?"})`);
      if (vaEps.length === 0) {
        const cause = lastVoiranimeEpisodesFailure();
        if (cause) console.warn(`[nv] \xE9pisodes DLE indisponibles : ${cause}`);
      }
    } else {
      novabox.voiranimeEpisodes = void 0;
      novabox.voiranimeAnimeUrl = void 0;
      lists = await parseEpisodes(season.url + "episodes.js");
    }
    novabox.episodes = lists;
    const total = Math.max(0, ...Object.values(lists ?? {}).map((arr) => arr?.length ?? 0));
    if (total === 0) {
      const vaCause = season.isVoiranime ? lastVoiranimeEpisodesFailure() : null;
      const text = vaCause ? `${NV_MARK} \u23F3 <b>${esc(truncate(novabox.animeTitle, 40))}</b>
\u{1F4D6} ${esc(season.name)} \u2014 \xE9pisodes momentan\xE9ment indisponibles.
<i>${esc(vaCause)}</i>
R\xE9essaie dans un instant.` : `${NV_MARK} \u274C <b>${esc(truncate(novabox.animeTitle, 40))}</b>
\u{1F4D6} ${esc(season.name)} \u2014 aucun \xE9pisode disponible.`;
      const rows = [[{ text: "\u2B05\uFE0F Saisons", callback_data: encodeCb({ scope: "back", to: "sez" }) }]];
      if (waitId) await editScreen(chatId, chat, waitId, text, rows);
      else await sendScreen(chatId, chat, text, rows);
      return;
    }
    chat.total = total;
    await showEpisodeGrid(chatId, chat, 0);
  } catch (e) {
    const text = `${NV_MARK} \u274C Erreur \xE9pisodes : ${esc(truncate(String(e?.message || e), 120))}`;
    const rows = [[{ text: "\u2B05\uFE0F Saisons", callback_data: encodeCb({ scope: "back", to: "sez" }) }]];
    if (waitId) await editScreen(chatId, chat, waitId, text, rows);
    else await sendScreen(chatId, chat, text, rows);
  }
}
async function showEpisodeGrid(chatId, chat, page, messageId) {
  const novabox = chat.novabox;
  if (!novabox) return;
  const total = chat.total;
  const pages = pageCountFor(total);
  const safePage = Math.max(0, Math.min(page, pages - 1));
  const rows = episodeGridRows(total, safePage, chat.selected).map(
    (row) => row.map((label) => {
      const ep = Number(label.replace("\u2705", ""));
      return { text: label, callback_data: encodeCb({ scope: "ep", episode: ep }) };
    })
  );
  const sel = chat.selected.size;
  const actions = [];
  if (sel > 0) {
    actions.push({ text: `\u{1F7E3} Lancer ${sel}`, callback_data: encodeCb({ scope: "go" }) });
    actions.push({ text: "\u2716 Vider", callback_data: encodeCb({ scope: "clr" }) });
  } else {
    actions.push({ text: "\u26AB Tout", callback_data: encodeCb({ scope: "all" }) });
    actions.push({ text: "\u{1F522} Plage", callback_data: encodeCb({ scope: "rng" }) });
  }
  rows.push(actions);
  const nav = paginationRow(total, safePage).filter((b) => b.page >= 0).map((b) => ({ text: b.label, callback_data: encodeCb({ scope: "pg", page: b.page }) }));
  if (nav.length > 0) rows.push(nav);
  rows.push([
    { text: "\u2B05\uFE0F Saisons", callback_data: encodeCb({ scope: "back", to: "sez" }) },
    { text: "\u{1F501} Langue", callback_data: encodeCb({ scope: "back", to: "lang" }) }
  ]);
  if (novabox.selectedSeason) {
    const wKey = watchKey(novabox.animeUrl, (novabox.selectedLanguage || "VOSTFR").toUpperCase(), novabox.selectedSeason.name);
    const followed = findWatch(listWatch(), wKey);
    rows.push([
      followed ? { text: `\u{1F515} Suivi \xB7 ${truncate(novabox.selectedSeason.name, 16)}`, callback_data: encodeCb({ scope: "unwatch" }) } : { text: `\u{1F514} Suivre \xB7 ${truncate(novabox.selectedSeason.name, 16)}`, callback_data: encodeCb({ scope: "watch" }) }
    ]);
  }
  const text = `${NV_MARK} <b>${esc(truncate(novabox.animeTitle, 40))}</b> \xB7 ${langFlag(novabox.selectedLanguage)}
\u{1F4D6} ${esc(novabox.selectedSeason?.name ?? "\u2014")} \xB7 ${total} \xE9pisodes
` + (sel > 0 ? `\u2611 <b>${sel}</b> s\xE9lectionn\xE9(s) \u2014 ${sel <= 16 ? episodeList(Array.from(chat.selected)) : "s\xE9lection \xE9parses"}
` : "") + `<i>${pageSlice(total, safePage)} \u2014 tape aussi une liste : 1,3,5-8</i>`;
  const targetId = messageId ?? chat.screen?.messageId;
  if (targetId) await editScreen(chatId, chat, targetId, text, rows);
  else await sendScreen(chatId, chat, text, rows);
}
async function qualityScanFor(chat, novabox, firstEpisode, onProbe) {
  const cacheKey = `${novabox.selectedSeason?.name ?? ""}|${novabox.selectedLanguage ?? ""}|${firstEpisode}`;
  const fresh = chat.qualityScan && chat.qualityScan.key === cacheKey && Date.now() - chat.qualityScan.at < 10 * 6e4;
  if (fresh && chat.qualityScan) return chat.qualityScan;
  if (onProbe) await onProbe();
  const probed = await probeRealQualities(novabox, firstEpisode);
  const scan = { key: cacheKey, at: Date.now(), ...probed };
  chat.qualityScan = scan;
  return scan;
}
async function showQualityScreen(chatId, chat, messageId) {
  const novabox = chat.novabox;
  const sel = Array.from(chat.selected).sort((a, b) => a - b);
  if (sel.length === 0 || !novabox) {
    await api.editMessageText(chatId, messageId, "Aucun \xE9pisode s\xE9lectionn\xE9.");
    return;
  }
  const header = `${NV_MARK} <b>${esc(truncate(novabox.animeTitle, 40))}</b>
\u{1F4D6} ${esc(novabox.selectedSeason?.name ?? "\u2014")} \xB7 ${langFlag(novabox.selectedLanguage)} \xB7 ${sel.length} \xE9p.
\u2611 ${sel.length <= 16 ? episodeList(sel) : `${sel.length} \xE9pisodes`}
${NV_RULE}
`;
  const scan = await qualityScanFor(chat, novabox, sel[0], async () => {
    await api.editMessageText(chatId, messageId, `${header}\u{1F50E} Inspection des flux r\xE9els de la source\u2026`);
  });
  if (scan.labels.length > 0) {
    const buttons = scan.labels.map((label) => {
      const size = scan.sizesMB[label];
      const text = scan.labels.length === 1 ? `${qualityDot(label)} ${label}${size ? ` \xB7 ${fmtMB(size)}` : ""} (seul flux servi)` : `${qualityDot(label)} ${label}${size ? ` \xB7 ${fmtMB(size)}` : ""}`;
      return { text, callback_data: encodeCb({ scope: "dl", quality: label }) };
    });
    const rows2 = [];
    for (let i = 0; i < buttons.length; i += 2) rows2.push(buttons.slice(i, i + 2));
    rows2.push([{ text: "\u2B05\uFE0F \xC9pisodes", callback_data: encodeCb({ scope: "back", to: "grid" }) }]);
    const qualityText = scan.labels.length === 1 ? `Qualit\xE9 r\xE9elle de la source : <b>${scan.labels[0]}</b> \u2014 la source ne sert qu'UN flux pour cet \xE9pisode.
<i>L'\xE9tiquette du fichier livr\xE9 sera exacte.</i>` : `Qualit\xE9s r\xE9ellement servies par la source (sond\xE9es) :
${scan.labels.map((l) => `${qualityDot(l)} <b>${l}</b>${scan.sizesMB[l] ? ` \u2014 ~${fmtMB(scan.sizesMB[l])}` : ""}`).join("\n")}`;
    const maskedNote = scan.masked720 ? `
\u26A0\uFE0F <b>720P masqu\xE9e</b> \u2014 ${esc(scan.masked720)} ; une demande 720P serait servie en 480P puis 1080P.` : "";
    await editScreen(chatId, chat, messageId, `${header}Quelle qualit\xE9 ?
${qualityText}${maskedNote}`, rows2);
    return;
  }
  const first = env.defaultQuality === "720P" ? "720P" : "480P";
  const second = first === "480P" ? "720P" : "480P";
  const rows = [
    [
      { text: `${qualityDot(first)} ${first}${first === "480P" ? " (rapide)" : ""}`, callback_data: encodeCb({ scope: "dl", quality: first }) },
      { text: `${qualityDot(second)} ${second}`, callback_data: encodeCb({ scope: "dl", quality: second }) }
    ],
    [{ text: "\u2B05\uFE0F \xC9pisodes", callback_data: encodeCb({ scope: "back", to: "grid" }) }]
  ];
  await editScreen(
    chatId,
    chat,
    messageId,
    `${header}Quelle qualit\xE9 ?
<i>\u26A0\uFE0F Qualit\xE9s r\xE9elles non lisibles (playlist prot\xE9g\xE9e) \u2014 l'\xE9tiquette est v\xE9rifi\xE9e sur le fichier livr\xE9, corrig\xE9e honn\xEAtement si la source ment.</i>`,
    rows
  );
}
var nvQualityRank = (label) => {
  const order = { "480P": 1, "360P": 2, "720P": 3, "1080P": 4 };
  return order[label.toUpperCase()] || 5;
};
async function probeRealQualities(novobox, firstEpisode) {
  const mirrorUrls = [];
  for (const listId of Object.keys(novobox.episodes || {}).map(Number)) {
    const url = novobox.episodes?.[listId]?.[firstEpisode - 1];
    if (url && !mirrorUrls.includes(url)) mirrorUrls.push(url);
  }
  if (mirrorUrls.length === 0) return { labels: [], sizesMB: {}, hosts: [] };
  try {
    const scan = await collectMirrorQualityTracks(mirrorUrls, {
      refererHint: novobox.selectedSeason?.url || void 0
    });
    let labels = [];
    const sizesMB = {};
    for (const t of scan.tracks) {
      const label = (t.resolution || "").toUpperCase();
      if (!label || labels.includes(label)) continue;
      labels.push(label);
      if (t.fileSizeBytes) sizesMB[label] = Math.round(t.fileSizeBytes / (1024 * 1024));
    }
    labels.sort((a, b) => nvQualityRank(a) - nvQualityRank(b));
    let masked720;
    if (labels.includes("720P")) {
      const voeMirrors = mirrorUrls.filter((u) => isVoeStyleUrl(u));
      let voeOk = null;
      let voeWhy = "pas de piste 720P exacte sur voe";
      if (voeMirrors.length > 0) {
        try {
          const t = await resolveCanonicalQualityTrack(voeMirrors, "720P", void 0, {
            refererHint: novobox.selectedSeason?.url || void 0,
            // 9.63d : une étiquette synthétique ne « vérifie » JAMAIS la
            // 720P — seul un file_tag ou une variante réelle du master compte.
            requireRealLabel: true
          });
          if (t?.exact) voeOk = t.mirror;
          else if (t) voeWhy = `voe sond\xE9 mais sans piste 720P exacte (info : ${t.label})`;
          else voeWhy = "voe muet (extraction voe \xE9chou\xE9e \u2014 d\xE9tails dans [STREAM_EXTRACTOR] voe)";
        } catch (e) {
          console.debug(`[bot] voe 720P probe failed: ${e}`);
          voeWhy = `voe probe error: ${e}`;
        }
      }
      if (voeOk) {
        log(`sonde qualit\xE9s : 720P v\xE9rifi\xE9e sur voe (${voeOk}) \u2014 livrable.`);
      } else {
        labels = labels.filter((l) => l !== "720P");
        delete sizesMB["720P"];
        log(
          `sonde qualit\xE9s : 720P masqu\xE9e \u2014 ${voeWhy} (${voeMirrors.length} miroir(s) voe sur ${mirrorUrls.length}); une demande 720P passera sur 480P puis 1080P.`
        );
        masked720 = voeWhy;
      }
    }
    if (labels.length > 0) {
      log(`sonde qualit\xE9s r\xE9elles : ${labels.join(" / ")} (h\xF4tes : ${scan.hosts.join(" + ") || "?"})`);
    }
    return { labels, sizesMB, hosts: scan.hosts, masked720: masked720 ?? void 0 };
  } catch (e) {
    console.warn(`[nv] sonde qualit\xE9s r\xE9elles \xE9chou\xE9e : ${e?.message || e}`);
    return { labels: [], sizesMB: {}, hosts: [] };
  }
}
async function startBatch(chatId, chat, quality, screenMessageId, fromId) {
  const novabox = chat.novabox;
  const sel = Array.from(chat.selected).sort((a, b) => a - b);
  if (sel.length === 0 || !novabox || !novabox.episodes || !novabox.selectedSeason) return;
  if (chat.batchInFlight) {
    await api.sendMessage(
      chatId,
      `${NV_MARK} \u23F3 <b>Un lot est d\xE9j\xE0 en cours</b>
Attends sa fin (carte de lot ci-dessus) \u2014 les \xE9pisodes d\xE9j\xE0 livr\xE9s restent actifs.`
    );
    return;
  }
  const lang = novabox.selectedLanguage || "VOSTFR";
  const seasonTag = `S${(novabox.selectedSeason.name.match(/\d+/)?.[0] ?? "1").padStart(2, "0")}`;
  const header = `${NV_MARK} <b>${esc(truncate(novabox.animeTitle, 40))}</b>
\u{1F4D6} ${esc(novabox.selectedSeason.name)} \xB7 ${langFlag(lang)} \xB7 ${qualityDot(quality)} ${quality} \xB7 ${sel.length} \xE9p.`;
  const message = await api.sendMessage(chatId, `${header}
\u26AB Lot de ${sel.length} \xE9pisodes \u2014 \u23F3 pr\xE9paration\u2026`);
  const messageId = message.message_id;
  if (screenMessageId) {
    await editScreen(
      chatId,
      chat,
      screenMessageId,
      `${NV_MARK} \u23F3 Lot lanc\xE9 \u2014 ${sel.length} \xE9pisode(s) en file.
La progression suit sur la carte de lot ; chaque \xE9pisode arrive d\xE8s qu'il est pr\xEAt.`,
      [[{ text: "\u{1F4CA} Suivre", callback_data: encodeCb({ scope: "status" }) }]]
    );
  }
  chat.batchInFlight = true;
  chat.deliveryFailures = 0;
  if (novabox.voiranimeEpisodes?.length && novabox.voiranimeAnimeUrl) {
    await fillVoiranimePlayers(novabox, sel.map((n) => n - 1));
  }
  const params = {
    animeTitle: novabox.animeTitle,
    seasonName: novabox.selectedSeason.name,
    seasonTag,
    lang,
    resolution: quality,
    episodeNumbers: sel,
    episodes: novabox.episodes,
    labels: novabox.episodeListLabels,
    // 9.63c : la livraison sonde les lecteurs avec le MÊME référent que la
    // sonde qualité (page saison) — conditions identiques, pistes identiques.
    refererHint: novabox.selectedSeason?.url ?? void 0
  };
  void runBatchTask(chatId, chat, { ...params, ownerTgId: fromId }, messageId, header, sel, quality);
}
async function runBatchTask(chatId, chat, params, messageId, header, sel, quality) {
  let delivered = 0;
  let lastCardEditAt = 0;
  try {
    const result = await runNvBatch(
      params,
      {
        onProgress: (epNum, pct) => {
          const now = Date.now();
          if (now - lastCardEditAt < 2500) return;
          lastCardEditAt = now;
          void api.editMessageText(
            chatId,
            messageId,
            `${header}
${bar(pct)} ${Math.round(pct)} % \xB7 ${epTag(epNum)} en cours
\u2705 ${delivered} livr\xE9(s)`
          );
        },
        onEpisode: (outcome) => {
          if (outcome.kind === "link") delivered += 1;
          void deliverOutcome(chatId, header, messageId, outcome).then((sent) => {
            if (!sent) chat.deliveryFailures = (chat.deliveryFailures ?? 0) + 1;
          });
        }
      }
    );
    if (!result.diskGuard.ok) {
      const advice = result.diskGuard.maxFits >= 1 ? `Avec l'espace libre actuel, essaie plut\xF4t ${result.diskGuard.maxFits} \xE9pisode(s) maximum.` : `R\xE9essaie plus tard, quand de l'espace sera lib\xE9r\xE9.`;
      await api.editMessageText(
        chatId,
        messageId,
        `${header}
\u26A0\uFE0F Espace disque insuffisant pour ce lot.
\u{1F4A1} ${advice}
\u{1F9F9} /purge lib\xE8re les anciens t\xE9l\xE9chargements.`
      );
      return;
    }
    const lines = [`${header} \u2014 <b>lot termin\xE9</b>`, ""];
    lines.push(`\u2705 Livr\xE9s : <b>${result.links.length}/${sel.length}</b>`);
    if (result.qualityLies.length > 0) {
      const lies = result.qualityLies.map((q) => `${epTag(q.epNum)} \u2192 ${q.real} (${fmtMB(q.sizeMB)})`).join(" \xB7 ");
      lines.push(`\u2696\uFE0F Qualit\xE9 r\xE9elle : ${lies}`);
    }
    if (result.deferred.length > 0) {
      lines.push(`\u23F8\uFE0F Diff\xE9r\xE9s : ${result.deferred.map((d) => epTag(d.epNum)).join(", ")} \u2014 ${result.deferred[0].reason}`);
    }
    if (result.failed.length > 0) {
      lines.push(`\u274C \xC9chou\xE9s : ${result.failed.map((n) => epTag(n)).join(", ")} \u2014 la source les refuse pour le moment.`);
    }
    if ((chat.deliveryFailures ?? 0) > 0) {
      lines.push(`\u26A0\uFE0F ${chat.deliveryFailures} message(s) non envoy\xE9(s) (Telegram) \u2014 les \xE9pisodes sont PR\xCATS : reprends leurs liens depuis l'historique (\u{1F517}).`);
    }
    lines.push(`\u{1F517} Liens valables ${getLinkTtlMinutes()} min \u2014 chaque t\xE9l\xE9chargement relance le d\xE9lai.`);
    const recapRows = [];
    if (result.failed.length > 0) {
      chat.retryFailed = { quality, episodes: [...result.failed] };
      recapRows.push([
        { text: `\u21BB Relancer ${result.failed.length} \xE9chou\xE9(s)`, callback_data: encodeCb({ scope: "dlretry" }) }
      ]);
    }
    await editScreen(chatId, chat, messageId, lines.join("\n"), recapRows);
    const histEps = result.links.map((l) => ({
      ep: l.epNum,
      token: tokenOf(l.downloadUrl),
      filename: l.filename,
      sizeMB: l.sizeMB,
      expiresAt: l.expiresAt
    }));
    let batchId;
    if (env.publicUrl && shouldSendBatchPage(sel.length, result.links.length)) {
      try {
        const manifest = buildBatchManifest({
          jobId: result.jobId,
          chatId,
          title: params.animeTitle,
          seasonName: params.seasonName,
          seasonTag: params.seasonTag,
          lang: params.lang,
          quality,
          links: result.links,
          failed: result.failed
        });
        pruneBatchManifests();
        saveBatchManifest(manifest);
        batchId = manifest.id;
        await api.sendMessage(
          chatId,
          `${NV_MARK} \u{1F4E6} <b>Tous les \xE9pisodes sont pr\xEAts !</b>
Une page rassemble les ${result.links.length} lien(s) du lot :`,
          inlineKeyboard([[{ text: "\u{1F310} Ouvrir tous les t\xE9l\xE9chargements", url: batchPageUrl(env.publicUrl, manifest.id) }]])
        );
      } catch (e) {
        log(`page de lot impossible : ${String(e?.message || e)}`);
      }
    }
    recordDownload({
      title: params.animeTitle,
      season: params.seasonName,
      lang: params.lang,
      quality,
      episodes: result.links.length,
      at: Date.now(),
      chatId,
      eps: histEps,
      failedEps: result.failed,
      batchId
    });
    if (params.ownerTgId) {
      bumpUserStats(params.ownerTgId, { downloads: 1, episodes: result.links.length });
    }
    chat.selected.clear();
    chat.awaitRange = false;
  } catch (e) {
    log(`lot \xAB ${params.animeTitle} \xBB interrompu : ${String(e?.message || e)}`);
    await api.editMessageText(
      chatId,
      messageId,
      `${header}
\u26A0\uFE0F Lot interrompu (${esc(truncate(String(e?.message || e), 80))}) \u2014 les \xE9pisodes d\xE9j\xE0 livr\xE9s restent valables.`
    );
  } finally {
    chat.batchInFlight = false;
  }
}
async function deliverOutcome(chatId, header, messageId, outcome) {
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      await deliverOutcomeOnce(chatId, header, messageId, outcome);
      return true;
    } catch (e) {
      const tag = outcome.kind === "link" || outcome.kind === "fail" ? epTag(outcome.epNum) : "?";
      log(`livraison ${tag} : tentative ${attempt}/2 \xE9chou\xE9e \u2014 ${String(e?.message || e)}`);
      if (attempt < 2) await new Promise((r) => setTimeout(r, 12e3));
    }
  }
  return false;
}
async function deliverOutcomeOnce(chatId, header, messageId, outcome) {
  if (outcome.kind === "link") {
    const tag = epTag(outcome.epNum);
    const honest = outcome.honestLabel ? `
\u2696\uFE0F Qualit\xE9 r\xE9elle : <b>${outcome.honestLabel}</b> (\xE9tiquette corrig\xE9e)` : "";
    const prefix = outcome.fromCache ? "\u26A1" : "\u2705";
    if (/^https?:\/\//.test(outcome.downloadUrl)) {
      await api.sendMessage(
        chatId,
        `${prefix} <b>${tag}</b> \xB7 ${fmtMB(outcome.sizeMB)} \xB7 lien 30 min${honest}`,
        inlineKeyboard([
          [{ text: `\u2B07\uFE0F T\xE9l\xE9charger ${tag}`, url: `${outcome.downloadUrl}${outcome.downloadUrl.includes("?") ? "&" : "?"}dl=1` }],
          [{ text: `\u25B6\uFE0F Lire ${tag} en ligne`, url: `${outcome.downloadUrl}${outcome.downloadUrl.includes("?") ? "&" : "?"}inline=true` }]
        ])
      );
    } else {
      const sent = outcome.sizeMB <= 45 ? await trySendFile(chatId, outcome) : false;
      if (!sent) {
        await api.sendMessage(
          chatId,
          `\u26A0\uFE0F <b>${tag}</b> pr\xEAt (${fmtMB(outcome.sizeMB)}) mais sans URL publique : r\xE8gle NV_PUBLIC_URL pour les liens.`
        );
      }
    }
    return;
  }
  if (outcome.kind === "fail") {
    const tag = epTag(outcome.epNum);
    await api.sendMessage(chatId, `\u274C <b>${tag}</b> \xE9chou\xE9 \u2014 ${esc(truncate(String(outcome.error), 120))}`);
    return;
  }
}
async function trySendFile(chatId, outcome) {
  const token = outcome.downloadUrl.split("/").pop() || "";
  const record = getTempDownload(token);
  if (!record) return false;
  return api.sendDocument(chatId, record.filePath, outcome.filename);
}
async function showStatus(chatId, chat, messageId) {
  const stats = nvDeliveryStats();
  const jobs = await nvRecentJobs();
  const lines = [`${NV_MARK} \u{1F4E5} <b>T\xE9l\xE9chargements</b>`, ""];
  const running = jobs.find((j) => j.status === "downloading" || j.status === "packaging");
  if (running) {
    const done = running.episodes.filter((e) => e.status === "completed").length;
    const pct = Math.round(done / Math.max(1, running.totalEpisodes) * 100);
    const current = running.episodes.find((e) => e.status === "downloading");
    const queued = running.episodes.filter((e) => e.status === "pending").length;
    lines.push(`<b>\u25B6\uFE0F En cours</b> \u2014 ${esc(cut(running.animeTitle, 30))} \xB7 ${esc(running.season)}`);
    lines.push(`${bar(pct)} ${pct} % \xB7 ${done}/${running.totalEpisodes} livr\xE9(s)`);
    if (current) lines.push(kv("\u23EC", `E${current.epNum} en cours \xB7 ${current.progressPercent} %`));
    if (queued > 0) lines.push(kv("\u23F3", `${queued} \xE9pisode(s) en attente`));
  } else {
    lines.push("\u25B6\uFE0F Aucun lot en cours");
  }
  const completed = jobs.filter((j) => j.status === "completed").slice(0, 3);
  if (completed.length > 0) {
    lines.push("", "<b>\u2705 Termin\xE9s</b>");
    for (const job of completed) {
      const size = job.episodes.reduce((acc, e) => acc + (e.sizeMB ?? 0), 0);
      lines.push(
        `\u2022 ${esc(cut(job.animeTitle, 26))} \xB7 ${esc(job.season)} \xB7 ${job.episodes.filter((e) => e.status === "completed").length}/${job.totalEpisodes} \xE9p.${size > 0 ? ` \xB7 ${fmtMB(size)}` : ""}`
      );
    }
  }
  const failed = jobs.filter((j) => j.status === "failed").slice(0, 3);
  if (failed.length > 0) {
    lines.push("", "<b>\u274C \xC9checs</b>");
    for (const job of failed) {
      const failedEps = job.episodes.filter((e) => e.status === "failed").length;
      lines.push(`\u2022 ${esc(cut(job.animeTitle, 26))} \xB7 ${esc(job.season)} \xB7 ${failedEps} \xE9chec(s) \u2014 ${esc(job.error ?? "source indisponible")}`);
    }
    if (chat.retryFailed && chat.retryFailed.episodes.length > 0) {
      lines.push(`<i>\u21BB relance possible depuis le r\xE9cap du lot concern\xE9.</i>`);
    }
  }
  lines.push("");
  lines.push(kv("\u{1F517}", `Liens actifs : <b>${stats.links}</b> \xB7 30 min glissantes`));
  lines.push(kv("\u{1F4BE}", `Coffre : <b>${fmtMB(stats.totalMB)}</b>`));
  const rows = [
    [{ text: "\u{1F504} Actualiser", callback_data: encodeCb({ scope: "status" }) }],
    [
      { text: "\u{1F4DA} Biblioth\xE8que", callback_data: encodeCb({ scope: "library" }) },
      { text: "\u{1F9F9} Purger", callback_data: encodeCb({ scope: "purge" }) }
    ],
    [{ text: "\u25C6 Menu", callback_data: encodeCb({ scope: "menu" }) }]
  ];
  if (messageId) await editScreen(chatId, chat, messageId, lines.join("\n"), rows);
  else await sendScreen(chatId, chat, lines.join("\n"), rows);
}
async function showPurgeConfirm(chatId, chat, fromId, messageId) {
  const records = listTempRecords();
  const mine = records.filter((r) => r.ownerTgId === fromId);
  const mineMB = mine.reduce((acc, r) => acc + (r.sizeMB || 0), 0);
  let activeMine = 0;
  for (const r of mine) {
    if (r.jobId && await jobIsActive(r.jobId)) activeMine++;
  }
  const stats = nvDeliveryStats();
  const owner = isOwner(fromId);
  const text = `${NV_MARK} \u{1F9F9} <b>Purge \u2014 tes fichiers</b>

\u2022 <b>${mine.length}</b> fichier(s) \xE0 toi au coffre \xB7 ${fmtMB(Math.round(mineMB * 10) / 10)}
` + (activeMine > 0 ? `\u2022 \u23F3 ${activeMine} en cours de lot \u2014 \xE9pargn\xE9s
` : "") + `\u2022 Les fichiers des autres utilisateurs ne sont <b>jamais</b> touch\xE9s.
` + (owner ? `
\u{1F451} Coffre complet : ${stats.links} lien(s) \xB7 ${fmtMB(stats.totalMB)} \u2014 <b>/purgeall</b> pour tout purger.` : "") + `

<i>Imm\xE9diat et irr\xE9versible. Les liens expir\xE9s ne sont jamais r\xE9activ\xE9s.</i>`;
  const rows = [
    [
      { text: "\u{1F534} Purger mes fichiers", callback_data: encodeCb({ scope: "purge!" }) },
      { text: "Annuler", callback_data: encodeCb({ scope: "cancel" }) }
    ]
  ];
  if (owner) {
    rows.push([
      { text: "\u{1F5D1}\uFE0F Purger TOUT le coffre", callback_data: encodeCb({ scope: "purgeall" }) }
    ]);
  }
  if (messageId) await editScreen(chatId, chat, messageId, text, rows);
  else await sendScreen(chatId, chat, text, rows);
}
async function jobIsActive(jobId) {
  return nvIsJobActive(jobId);
}
async function runPurge(chatId, chat, messageId, fromId) {
  const result = await nvPurgeOwnedBy(fromId);
  const lines = [`${NV_MARK} \u{1F9F9} <b>Purge personnelle effectu\xE9e</b>`];
  lines.push(`\u{1F5D1}\uFE0F ${result.deletedCount} fichier(s) supprim\xE9(s) \xB7 ${fmtMB(result.freedMB)} lib\xE9r\xE9s`);
  if (result.activeSkipped > 0) lines.push(`\u23F3 ${result.activeSkipped} fichier(s) \xE9pargn\xE9(s) \u2014 lot en cours`);
  if (result.failedCount > 0) lines.push(`\u26A0\uFE0F ${result.failedCount} suppression(s) \xE9chou\xE9e(s)`);
  if (result.othersCount > 0 || result.unknownCount > 0) {
    lines.push(`\u{1F512} Fichiers non concern\xE9s : ${result.othersCount} d'autres utilisateur(s) \xB7 ${result.unknownCount} sans propri\xE9taire identifiable`);
  }
  await api.editMessageText(chatId, messageId, lines.join("\n"));
  chat.screen = void 0;
}
async function showPurgeAllConfirm(chatId, chat, messageId) {
  const stats = nvDeliveryStats();
  const records = listTempRecords();
  let active = 0;
  for (const r of records) {
    if (r.jobId && await jobIsActive(r.jobId)) active++;
  }
  const text = `${NV_MARK} \u{1F5D1}\uFE0F <b>Purge GLOBALE du coffre</b>

\u2022 ${stats.links} lien(s) \xB7 ${fmtMB(stats.totalMB)} \u2014 TOUS les utilisateurs
` + (active > 0 ? `\u2022 \u23F3 ${active} fichier(s) de lot(s) en cours seront \xE9pargn\xE9s
` : "") + `\u2022 Suivie du nettoyage global (expir\xE9s, orphelins, d\xE9bris tmp).

<i>Imm\xE9diat et irr\xE9versible \u2014 action de propri\xE9taire.</i>`;
  const rows = [
    [
      { text: "\u{1F534} Purger tout le coffre", callback_data: encodeCb({ scope: "purgeall!" }) },
      { text: "Annuler", callback_data: encodeCb({ scope: "cancel" }) }
    ]
  ];
  if (messageId) await editScreen(chatId, chat, messageId, text, rows);
  else await sendScreen(chatId, chat, text, rows);
}
async function runPurgeAll(chatId, messageId, fromId) {
  if (!isOwner(fromId)) {
    await api.editMessageText(chatId, messageId, "\u26D4 Purge globale r\xE9serv\xE9e au propri\xE9taire.");
    return;
  }
  const result = await nvPurgeAll();
  const lines = [`${NV_MARK} \u{1F5D1}\uFE0F <b>Purge globale effectu\xE9e</b>`];
  lines.push(`\u{1F5D1}\uFE0F ${result.deletedCount} \xE9l\xE9ment(s) supprim\xE9(s) \xB7 ${fmtMB(result.freedMB)} lib\xE9r\xE9s`);
  if (result.sweptCount > 0) lines.push(`\u{1F9F9} dont ${result.sweptCount} expir\xE9(s)/orphelin(s)`);
  if (result.activeSkipped > 0) lines.push(`\u23F3 ${result.activeSkipped} fichier(s) \xE9pargn\xE9(s) \u2014 lot(s) en cours`);
  if (result.failedCount > 0) lines.push(`\u26A0\uFE0F ${result.failedCount} suppression(s) \xE9chou\xE9e(s)`);
  await api.editMessageText(chatId, messageId, lines.join("\n"));
  log(`purge globale par owner ${fromId} : ${result.deletedCount} \xE9l\xE9ment(s), ${result.freedMB} Mo`);
}
var USERS_PER_PAGE = 8;
var ROLE_LABEL = { owner: "\u{1F451} owner", subadmin: "\u{1F6E1}\uFE0F sous-admin", guest: "\u{1F464} guest" };
function banLabel(ban) {
  if (!ban) return "actif";
  if (ban.kind === "perm") return "\u26D4 banni (permanent)";
  const left = Math.max(0, Math.ceil(((ban.until ?? 0) - Date.now()) / 6e4));
  return `\u26D4 banni (${left} min restant${left > 1 ? "s" : ""})`;
}
async function tempFilesOf(tgId) {
  const recs = listTempRecords().filter((r) => r.ownerTgId === tgId);
  let active = 0;
  for (const r of recs) {
    if (r.jobId && await jobIsActive(r.jobId)) active++;
  }
  return {
    count: recs.length,
    mb: Math.round(recs.reduce((acc, r) => acc + (r.sizeMB || 0), 0) * 10) / 10,
    active
  };
}
async function showAdminStats(chatId, chat, messageId) {
  const views = userViews(env.ownerId, subAdminIds);
  const stats = nvDeliveryStats();
  const jobs = await nvRecentJobs();
  const running = jobs.find((j) => j.status === "downloading" || j.status === "packaging");
  const banned = views.filter((u) => u.banned).length;
  const lines = [`${NV_MARK} \u{1F4CA} <b>Statistiques du bot</b>`, ""];
  lines.push(kv("\u{1F465}", `${views.length} utilisateur(s) connu(s)`));
  lines.push(kv("\u{1F451}", `${views.filter((u) => u.role === "owner").length} owner \xB7 ${views.filter((u) => u.role === "subadmin").length} sous-admin \xB7 ${views.filter((u) => u.role === "guest").length} guest`));
  lines.push(kv("\u26D4", `${banned} banni(s)`));
  lines.push(kv("\u2B07\uFE0F", `${views.reduce((a, u) => a + u.downloads, 0)} lot(s) \xB7 ${views.reduce((a, u) => a + u.episodes, 0)} \xE9pisode(s) livr\xE9(s)`));
  lines.push(kv("\u{1F50E}", `${views.reduce((a, u) => a + u.searches, 0)} recherche(s)`));
  lines.push(kv("\u{1F517}", `${stats.links} lien(s) actif(s) \xB7 ${fmtMB(stats.totalMB)} au coffre`));
  if (running) lines.push(kv("\u25B6\uFE0F", `Lot en cours : ${esc(cut(running.animeTitle, 26))} \xB7 ${running.episodes.filter((e) => e.status === "completed").length}/${running.totalEpisodes}`));
  else lines.push(kv("\u25B6\uFE0F", "Aucun lot en cours"));
  const rows = [
    [
      { text: "\u{1F465} Utilisateurs", callback_data: encodeCb({ scope: "userlist" }) },
      { text: "\u{1F504} Actualiser", callback_data: encodeCb({ scope: "userstats" }) }
    ],
    [{ text: "\u25C6 Menu", callback_data: encodeCb({ scope: "menu" }) }]
  ];
  const text = lines.join("\n");
  if (messageId) await editScreen(chatId, chat, messageId, text, rows);
  else await sendScreen(chatId, chat, text, rows);
}
async function showUserList(chatId, chat, page, messageId) {
  const views = userViews(env.ownerId, subAdminIds).sort((a, b) => b.lastSeenAt - a.lastSeenAt);
  const pages = Math.max(1, Math.ceil(views.length / USERS_PER_PAGE));
  const safe = Math.max(0, Math.min(page, pages - 1));
  const slice = views.slice(safe * USERS_PER_PAGE, safe * USERS_PER_PAGE + USERS_PER_PAGE);
  const lines = [`${NV_MARK} \u{1F465} <b>Utilisateurs</b> \u2014 ${views.length} connu(s)`, ""];
  if (slice.length === 0) lines.push("Aucun utilisateur enregistr\xE9 pour l'instant.");
  for (const u of slice) {
    const name = u.username ? `@${u.username}` : esc(cut(u.firstName || String(u.tgId), 18));
    lines.push(`${ROLE_LABEL[u.role]} \xB7 <b>${name}</b> \xB7 <code>${u.tgId}</code>
   ${banLabel(u.banned)} \xB7 ${u.downloads} lot(s) \xB7 vu ${watchStamp(u.lastSeenAt, env.watchTz)}`);
  }
  if (pages > 1) lines.push("", `<i>Page ${safe + 1}/${pages}</i>`);
  lines.push("", "<i>Fiche : /userinfo &lt;id&gt; \xB7 bannissement : /ban (owner)</i>");
  const rows = [];
  if (pages > 1) {
    const nav = [];
    if (safe > 0) nav.push({ text: "\u23EA", callback_data: encodeCb({ scope: "userpage", page: safe - 1 }) });
    if (safe < pages - 1) nav.push({ text: "\u23E9", callback_data: encodeCb({ scope: "userpage", page: safe + 1 }) });
    if (nav.length > 0) rows.push(nav);
  }
  rows.push([{ text: "\u{1F4CA} Statistiques", callback_data: encodeCb({ scope: "userstats" }) }]);
  rows.push([{ text: "\u25C6 Menu", callback_data: encodeCb({ scope: "menu" }) }]);
  const text = lines.join("\n");
  if (messageId) await editScreen(chatId, chat, messageId, text, rows);
  else await sendScreen(chatId, chat, text, rows);
}
async function showUserCard(chatId, chat, tgId, messageId) {
  const view = userViews(env.ownerId, subAdminIds).find((u) => u.tgId === tgId);
  if (!view) {
    await api.sendMessage(chatId, `\u25C6 Utilisateur ${tgId} inconnu (il n'a jamais utilis\xE9 le bot).`);
    return;
  }
  const temp = await tempFilesOf(tgId);
  const lines = [`${NV_MARK} \u{1F464} <b>Fiche utilisateur</b>`, ""];
  lines.push(kv("\u{1F194}", `<code>${view.tgId}</code>`));
  if (view.firstName || view.lastName) lines.push(kv("Nom", `${esc(cut([view.firstName, view.lastName].filter(Boolean).join(" "), 40))}`));
  if (view.username) lines.push(kv("Pseudo", `@${esc(view.username)}`));
  lines.push(kv("R\xF4le", ROLE_LABEL[view.role]));
  lines.push(kv("Statut", banLabel(view.banned)));
  if (view.banned) {
    lines.push(kv("Depuis", watchStamp(view.banned.since, env.watchTz)));
    if (view.banned.until) lines.push(kv("Jusqu'\xE0", watchStamp(view.banned.until, env.watchTz)));
    if (view.banned.reason) lines.push(kv("Motif", esc(cut(view.banned.reason, 60))));
    if (view.banned.by) lines.push(kv("Par", `<code>${view.banned.by}</code>`));
  }
  lines.push(kv("\u{1F50E}", `${view.searches} recherche(s)`));
  lines.push(kv("\u2B07\uFE0F", `${view.downloads} lot(s) \xB7 ${view.episodes} \xE9pisode(s)`));
  lines.push(kv("\u2B50", `${countFavoritesOf(tgId)} favori(s)`));
  lines.push(kv("\u{1F514}", `${countWatchOf(tgId)} suivi(s)`));
  lines.push(kv("\u{1F4E5}", `${temp.count} fichier(s) au coffre \xB7 ${fmtMB(temp.mb)}${temp.active > 0 ? ` \xB7 ${temp.active} en cours` : ""}`));
  lines.push(kv("Vu", `${watchStamp(view.lastSeenAt, env.watchTz)} (1\u02B3\u1D49 fois ${watchStamp(view.firstSeenAt, env.watchTz)})`));
  const rows = [[
    { text: "\u{1F465} Liste", callback_data: encodeCb({ scope: "userlist" }) },
    { text: "\u25C6 Menu", callback_data: encodeCb({ scope: "menu" }) }
  ]];
  const text = lines.join("\n");
  if (messageId) await editScreen(chatId, chat, messageId, text, rows);
  else await sendScreen(chatId, chat, text, rows);
}
async function handleBanCommand(chatId, trimmed, fromId) {
  const parts = trimmed.split(/\s+/);
  const target = parts[1] || "";
  if (!/^\d+$/.test(target)) {
    await api.sendMessage(
      chatId,
      "\u25C6 Usage : <b>/ban &lt;id&gt; [dur\xE9e] [motif]</b>\nDur\xE9e : <code>30m</code> \xB7 <code>2h</code> \xB7 <code>1j</code> \xB7 <code>7j</code> \xB7 <code>perm</code> (d\xE9faut si absent : permanent)\nExemple : <code>/ban 111222333 2h spam</code>"
    );
    return;
  }
  const durationArg = parts[2] || "perm";
  const parsed = parseBanDuration(durationArg, Date.now());
  if (!parsed) {
    await api.sendMessage(chatId, "\u25C6 Dur\xE9e incomprise \u2014 formats : <code>30m</code>, <code>1h30</code>, <code>2h</code>, <code>7j</code>, <code>perm</code>.");
    return;
  }
  const reason = parts.slice(3).join(" ").slice(0, 120) || void 0;
  const result = banUser(Number(target), { kind: parsed.kind, since: Date.now(), ...parsed.until ? { until: parsed.until } : {}, ...reason ? { reason } : {}, by: fromId }, [env.ownerId]);
  if (!result.ok) {
    await api.sendMessage(chatId, `\u26A0\uFE0F ${result.error}`);
    return;
  }
  const until = parsed.until ? ` \u2014 expire ${watchStamp(parsed.until, env.watchTz)}` : " \u2014 permanent";
  await api.sendMessage(chatId, `\u2705 Utilisateur <code>${target}</code> banni${until}${reason ? `
\u{1F4DD} Motif : ${esc(reason)}` : ""}`);
  log(`ban ${target} (${parsed.kind}) par owner ${fromId}`);
}
async function handleSubAdminCommand(chatId, trimmed) {
  const parts = trimmed.split(/\s+/);
  const target = parts[1] || "";
  const action = (parts[2] || "").toLowerCase();
  if (!/^\d+$/.test(target) || action !== "on" && action !== "off") {
    await api.sendMessage(chatId, "\u25C6 Usage : <b>/subadmin &lt;id&gt; on|off</b>\nExemple : <code>/subadmin 111222333 on</code>");
    return;
  }
  const result = setSubAdmin(Number(target), action === "on");
  if (!result.ok) {
    await api.sendMessage(chatId, `\u26A0\uFE0F ${result.error}`);
    return;
  }
  await api.sendMessage(
    chatId,
    action === "on" ? `\u2705 <code>${target}</code> est sous-administrateur (${result.count} au total) \u2014 effectif imm\xE9diatement.` : `\u2705 <code>${target}</code> n'est plus sous-administrateur (${result.count} restant(s)).`
  );
}
function setSubAdmin(tgId, on) {
  const id = String(Math.floor(Number(tgId)));
  if (!/^\d+$/.test(id) || id === "0") return { ok: false, error: "Id Telegram invalide.", count: 0 };
  if (id === String(env.ownerId || "").trim()) {
    return { ok: false, error: "Le propri\xE9taire a d\xE9j\xE0 tous les droits (r\xF4le distinct).", count: 0 };
  }
  let values = {};
  try {
    values = readNvEnvFile();
  } catch (e) {
    console.debug(`[bot] setSubAdmin readNvEnvFile failed: ${e}`);
    values = {};
  }
  const current = parseAuthorizedIds(values.NV_AUTHORIZED_USERS || "", env.ownerId);
  const next = on ? current.includes(id) ? current : [...current, id] : current.filter((x) => x !== id);
  values.NV_AUTHORIZED_USERS = next.join(",");
  writeNvEnvFile(values);
  envMtimeMs = 0;
  refreshEnv();
  return { ok: true, count: subAdminIds.length };
}
async function showSettings(chatId, chat, messageId, fromId) {
  const lang = rtConfig.defaultLang === "VF" ? "\u{1F1EB}\u{1F1F7} VF" : "\u{1F1EF}\u{1F1F5} VOSTFR";
  const notify = rtConfig.notify ? "\u{1F514} Activ\xE9es" : "\u{1F515} D\xE9sactiv\xE9es";
  const admin = fromId != null && isAdmin(fromId);
  const text = `${NV_MARK} \u2699\uFE0F <b>Param\xE8tres</b>

\u{1F310} Langue par d\xE9faut : <b>${lang}</b>
\u{1F514} Notifications de suivi : <b>${notify}</b>
\u2328\uFE0F Clavier de navigation : <i>masquable ci-dessous</i>
` + (admin ? "" : "\n<i>\u{1F310}/\u{1F514} : r\xE9glages globaux \u2014 administrateurs uniquement.</i>\n") + `
<i>Le clavier se r\xE9-affiche avec /start.</i>`;
  const rows = [];
  if (admin) {
    rows.push([
      { text: "\u{1F1EB}\u{1F1F7} VF", callback_data: encodeCb({ scope: "setlang", lang: "VF" }) },
      { text: "\u{1F1EF}\u{1F1F5} VOSTFR", callback_data: encodeCb({ scope: "setlang", lang: "VOSTFR" }) }
    ]);
    rows.push([
      { text: rtConfig.notify ? "\u{1F515} D\xE9sactiver les notifications" : "\u{1F514} Activer les notifications", callback_data: encodeCb({ scope: "notify" }) }
    ]);
  }
  rows.push([{ text: "\u2328\uFE0F Masquer le clavier", callback_data: encodeCb({ scope: "hidekb" }) }]);
  rows.push([{ text: "\u25C6 Menu", callback_data: encodeCb({ scope: "menu" }) }]);
  if (messageId) await editScreen(chatId, chat, messageId, text, rows);
  else await sendScreen(chatId, chat, text, rows);
}
async function showLibrary(chatId, chat, messageId) {
  const favCount = listFavorites(chatId).length;
  const watchCount = listWatch().filter((e) => e.chatId === chatId).length;
  const history = {
    searches: searchesOf(chatId),
    views: viewsOf(chatId),
    downloads: listDownloadHistory(chatId)
  };
  const stats = nvDeliveryStats();
  const text = `${NV_MARK} \u{1F4DA} <b>Biblioth\xE8que</b>
\u2B50 ${favCount} favori(s) \xB7 \u{1F514} ${watchCount} suivi(s)
\u{1F558} historique : ${history.searches.length} recherche(s), ${history.views.length} consult\xE9(s), ${history.downloads.length} lot(s)
\u{1F517} ${stats.links} lien(s) actif(s) \xB7 ${fmtMB(stats.totalMB)}`;
  const rows = [
    [
      { text: `\u2B50 Favoris (${favCount})`, callback_data: encodeCb({ scope: "favmenu" }) },
      { text: `\u{1F514} Suivis (${watchCount})`, callback_data: encodeCb({ scope: "watchmenu" }) }
    ],
    [
      { text: "\u{1F558} Historique", callback_data: encodeCb({ scope: "hist", tab: "view" }) },
      { text: "\u{1F464} Mon profil", callback_data: encodeCb({ scope: "profile" }) }
    ],
    [
      { text: "\u{1F4E5} T\xE9l\xE9chargements", callback_data: encodeCb({ scope: "status" }) },
      { text: "\u{1F9F9} Purger", callback_data: encodeCb({ scope: "purge" }) }
    ],
    [{ text: "\u25C6 Menu", callback_data: encodeCb({ scope: "menu" }) }]
  ];
  if (messageId) await editScreen(chatId, chat, messageId, text, rows);
  else await sendScreen(chatId, chat, text, rows);
}
function currentFavorites(chatId, chat) {
  let entries = listFavorites(chatId);
  const q = (chat.favSearchQuery || "").trim().toLowerCase();
  if (q) entries = entries.filter((e) => e.title.toLowerCase().includes(q));
  return filterFavorites(entries, chat.favFilters);
}
async function showFavorites(chatId, chat, page, messageId) {
  const all = listFavorites(chatId);
  const filtered = currentFavorites(chatId, chat);
  const { slice, page: safePage, pages } = favPage(filtered, page);
  chat.favSnapshot = filtered;
  const f = chat.favFilters;
  const langLabel = f.lang === "ALL" ? "\u{1F310} Toutes" : f.lang === "VF" ? "\u{1F1EB}\u{1F1F7} VF" : "\u{1F1EF}\u{1F1F5} VOSTFR";
  const formatLabel = f.format === "ALL" ? "\u{1F39E} Tous" : f.format === "saison" ? "\u{1F4FA} Saisons" : f.format === "film" ? "\u{1F3AC} Films" : "\u{1F4BF} OAV";
  const sortLabel = f.sort === "recent" ? "\u2195 R\xE9cents" : "\u2195 A\u2192Z";
  const lines = [`${NV_MARK} \u2B50 <b>Favoris</b> \u2014 ${filtered.length}/${all.length}`];
  if (chat.favSearchQuery) lines.push(`\u{1F50E} \xAB ${esc(chat.favSearchQuery)} \xBB`);
  lines.push(
    `<i>Filtres : ${langLabel} \xB7 ${formatLabel} \xB7 ${sortLabel} \u2014 genres/ann\xE9e/score non publi\xE9s par la source.</i>`
  );
  if (filtered.length === 0) {
    lines.push("", "Aucun favori ici.", "Ouvre une fiche et presse <b>\u2B50 Ajouter aux favoris</b>.");
  }
  const rows = [];
  slice.forEach((e, k) => {
    rows.push([
      { text: truncate(`\u25B6 ${e.title}`, 30), callback_data: encodeCb({ scope: "favopen", index: safePage * 6 + k }) },
      { text: "\u2716", callback_data: encodeCb({ scope: "favdel", index: safePage * 6 + k }) }
    ]);
  });
  if (pages > 1) {
    const nav = [];
    if (safePage > 0) nav.push({ text: "\u25C0\uFE0F", callback_data: encodeCb({ scope: "favpage", page: safePage - 1 }) });
    nav.push({ text: `${safePage + 1}/${pages}`, callback_data: encodeCb({ scope: "favmenu" }) });
    if (safePage < pages - 1) nav.push({ text: "\u25B6\uFE0F", callback_data: encodeCb({ scope: "favpage", page: safePage + 1 }) });
    rows.push(nav);
  }
  rows.push([
    { text: langLabel, callback_data: encodeCb({ scope: "favset", key: "lang", value: f.lang }) },
    { text: formatLabel, callback_data: encodeCb({ scope: "favset", key: "format", value: f.format }) },
    { text: sortLabel, callback_data: encodeCb({ scope: "favset", key: "sort", value: f.sort }) }
  ]);
  rows.push([
    { text: "\u{1F50E} Chercher", callback_data: encodeCb({ scope: "favsearch" }) },
    ...chat.favSearchQuery ? [{ text: "\u2716 Effacer recherche", callback_data: encodeCb({ scope: "favmenu" }) }] : []
  ]);
  rows.push([{ text: "\u2B05\uFE0F Biblioth\xE8que", callback_data: encodeCb({ scope: "library" }) }]);
  const text = lines.join("\n");
  if (messageId) await editScreen(chatId, chat, messageId, text, rows);
  else await sendScreen(chatId, chat, text, rows);
}
async function showProfile(chatId, chat, messageId) {
  const favCount = listFavorites(chatId).length;
  const watch = listWatch().filter((e) => e.chatId === chatId);
  const history = {
    searches: searchesOf(chatId),
    views: viewsOf(chatId),
    downloads: listDownloadHistory(chatId)
  };
  const stats = nvDeliveryStats();
  const lines = [`${NV_MARK} \u{1F464} <b>Mon profil</b>`, ""];
  lines.push(kv("\u2B50", `${favCount} favori(s)`));
  lines.push(kv("\u{1F514}", `${watch.length} anim\xE9(s) suivi(s) \xB7 ${watch.filter((w) => w.notify).length} notifi\xE9(s)`));
  lines.push(kv("\u{1F558}", `${history.searches.length} recherches \xB7 ${history.views.length} consult\xE9s \xB7 ${history.downloads.length} lots`));
  lines.push(kv("\u{1F4E5}", `${stats.links} lien(s) actif(s) \xB7 ${fmtMB(stats.totalMB)} au coffre`));
  lines.push("");
  lines.push(kv("\u{1F310}", `Langue par d\xE9faut : <b>${rtConfig.defaultLang === "VF" ? "\u{1F1EB}\u{1F1F7} VF" : "\u{1F1EF}\u{1F1F5} VOSTFR"}</b>`));
  lines.push(kv("\u{1F515}", `Notifications : <b>${rtConfig.notify ? "activ\xE9es" : "d\xE9sactiv\xE9es"}</b>`));
  const recent = history.views.slice(0, 3);
  if (recent.length > 0) {
    lines.push("", "<i>Derni\xE8res consultations</i>");
    for (const v of recent) lines.push(`\u2022 ${esc(cut(v.title, 34))}`);
  }
  const rows = [
    [
      { text: "\u2B50 Favoris", callback_data: encodeCb({ scope: "favmenu" }) },
      { text: "\u{1F514} Suivis", callback_data: encodeCb({ scope: "watchmenu" }) }
    ],
    [
      { text: "\u{1F558} Historique", callback_data: encodeCb({ scope: "hist", tab: "view" }) },
      { text: "\u2699\uFE0F Param\xE8tres", callback_data: encodeCb({ scope: "settings" }) }
    ],
    [{ text: "\u2B05\uFE0F Biblioth\xE8que", callback_data: encodeCb({ scope: "library" }) }]
  ];
  if (messageId) await editScreen(chatId, chat, messageId, lines.join("\n"), rows);
  else await sendScreen(chatId, chat, lines.join("\n"), rows);
}
var TRENDS_PER_PAGE = 10;
async function showTrends(chatId, chat, page, messageId) {
  const entries = await fetchTrending();
  if (entries.length === 0) {
    const reason = lastTrendsError() ?? "cause inconnue";
    const text2 = `${NV_MARK} \u{1F525} <b>Tendances indisponibles</b>

La page d'accueil anime-sama n'a pas pu \xEAtre lue.
Cause : <i>${esc(cut(reason, 90))}</i>
<i>La recherche libre, elle, fonctionne toujours.</i>`;
    if (messageId) await editScreen(chatId, chat, messageId, text2, []);
    else await sendScreen(chatId, chat, text2, [[{ text: "\u25C6 Menu", callback_data: encodeCb({ scope: "menu" }) }]]);
    return;
  }
  const pages = Math.max(1, Math.ceil(entries.length / TRENDS_PER_PAGE));
  const safePage = Math.max(0, Math.min(page, pages - 1));
  const slice = entries.slice(safePage * TRENDS_PER_PAGE, safePage * TRENDS_PER_PAGE + TRENDS_PER_PAGE);
  chat.novabox = {
    ...newNovaboxSession("", ""),
    userSearchQuery: "\u{1F525} Trends",
    searchResults: entries.map((e) => ({
      title: e.title,
      subtitle: [e.status, (e.langs ?? []).join("+")].filter(Boolean).join(" \xB7 ") || "En diffusion",
      url: e.url
    }))
  };
  chat.randomPulse = false;
  const buttons = slice.map((e, k) => ({
    text: truncate(`${safePage * TRENDS_PER_PAGE + k + 1} \u25B8 ${e.title}`, 34),
    callback_data: encodeCb({ scope: "res", index: entries.indexOf(e) })
  }));
  const rows = [];
  for (let i = 0; i < buttons.length; i += 2) rows.push(buttons.slice(i, i + 2));
  const nav = [];
  if (safePage > 0) nav.push({ text: "\u25C0\uFE0F", callback_data: encodeCb({ scope: "trendspage", page: safePage - 1 }) });
  nav.push({ text: `${safePage + 1}/${pages}`, callback_data: encodeCb({ scope: "trends" }) });
  if (safePage < pages - 1) nav.push({ text: "\u25B6\uFE0F", callback_data: encodeCb({ scope: "trendspage", page: safePage + 1 }) });
  rows.push(nav);
  rows.push([{ text: "\u{1F3B2} Piocher au hasard", callback_data: encodeCb({ scope: "random" }) }]);
  const start = safePage * TRENDS_PER_PAGE + 1;
  const end = Math.min(entries.length, start + TRENDS_PER_PAGE - 1);
  const text = `${NV_MARK} \u{1F525} <b>Tendances</b>
<i>Anim\xE9s en cours de diffusion \u2014 page d'accueil anime-sama</i>
#${start}\u2013${end} sur ${entries.length} \xB7 page ${safePage + 1}/${pages}`;
  if (messageId) await editScreen(chatId, chat, messageId, text, rows);
  else await sendScreen(chatId, chat, text, rows);
}
async function randomPick(chatId, chat, fromId) {
  const pool = await fetchTrending();
  if (pool.length === 0) {
    await api.sendMessage(
      chatId,
      `${NV_MARK} \u{1F3B2} <b>Pioche impossible</b> \u2014 le vivier (animes en cours de diffusion) est momentan\xE9ment injoignable.`
    );
    return;
  }
  const entry = pickRandom(pool, chat.lastRandomPicks);
  if (!entry) return;
  chat.lastRandomPicks.push(entry.url);
  if (chat.lastRandomPicks.length > 6) chat.lastRandomPicks.shift();
  chat.randomPulse = true;
  chat.posterUrl = entry.posterUrl ?? void 0;
  log(`random : ${entry.title}${entry.status ? ` (${entry.status})` : ""}`);
  await selectAnime(chatId, chat, { title: entry.title, url: entry.url }, void 0, void 0, fromId);
}
function watchTargetOf(chat) {
  const novabox = chat.novabox;
  if (!novabox) return null;
  const season = novabox.selectedSeason ?? (novabox.seasons ?? [])[(novabox.seasons ?? []).length - 1];
  if (!season) return null;
  const lang = (novabox.selectedLanguage || "VOSTFR").toUpperCase() === "VF" ? "VF" : "VOSTFR";
  return {
    title: novabox.animeTitle,
    url: novabox.animeUrl,
    lang,
    seasonName: season.name,
    seasonUrl: season.url,
    posterUrl: chat.posterUrl ?? void 0
  };
}
async function showWatchlist(chatId, chat, messageId) {
  const entries = listWatch();
  chat.watchSnapshot = entries;
  const lines = [
    `${NV_MARK} \u{1F514} <b>Mes suivis</b> \u2014 ${entries.length} \xB7 <i>v\xE9rif toutes les ${Math.round(WATCH_TICK_MS / 6e4)} min</i>`,
    ""
  ];
  if (entries.length === 0) {
    lines.push("Aucun suivi pour l'instant.\nOuvre une fiche et presse <b>\u{1F514} Suivre</b>.");
  } else {
    for (const e of entries.slice(0, 8)) {
      const last = e.lastTotal != null ? `E${String(e.lastTotal).padStart(2, "0")} connu` : "\xE9pisodes \xE0 relever";
      lines.push(
        `${e.notify ? "\u{1F514}" : "\u{1F515}"} ${esc(cut(e.title, 28))} \xB7 ${langFlag(e.lang)} \xB7 ${esc(cut(e.seasonName ?? "\u2014", 18))} \xB7 ${last}`
      );
    }
    if (entries.length > 8) lines.push(`<i>+${entries.length - 8} autres\u2026</i>`);
    if (!rtConfig.notify) lines.push("", "<i>\u26A0\uFE0F Notifications globalement d\xE9sactiv\xE9es (\u2699\uFE0F Param\xE8tres).</i>");
  }
  const rows = [];
  entries.slice(0, 8).forEach((e, i) => {
    rows.push([
      { text: truncate(`\u25B6 ${e.title}`, 24), callback_data: encodeCb({ scope: "watchopen", index: i }) },
      { text: e.notify ? "\u{1F514}" : "\u{1F515}", callback_data: encodeCb({ scope: "watchnotify", index: i }) },
      { text: "\u2716", callback_data: encodeCb({ scope: "watchdel", index: i }) }
    ]);
  });
  rows.push([{ text: "\u25C6 Menu", callback_data: encodeCb({ scope: "menu" }) }]);
  if (messageId) await editScreen(chatId, chat, messageId, lines.join("\n"), rows);
  else await sendScreen(chatId, chat, lines.join("\n"), rows);
}
async function sendWatchNotification(chatId, update, snapshot) {
  const e = update.entry;
  const eps = update.newEpisodes;
  const epsText = eps.length === 1 ? epTag(eps[0]) : `${epTag(eps[0])}\u2013${epTag(eps[eps.length - 1])}`;
  const chat = sessionsOf(chatId);
  chat.watchSnapshot = snapshot;
  const idx = snapshot.findIndex((x) => x.key === e.key);
  const rows = [[{ text: "\u25B6 Ouvrir la fiche", callback_data: encodeCb({ scope: "watchopen", index: idx }) }]];
  const stamp = watchStamp(Date.now(), env.watchTz);
  await api.sendMessage(
    chatId,
    `${NV_MARK} \u{1F514} <b>${esc(cut(e.title, 40))}</b> \xB7 ${langFlag(e.lang)} \xB7 ${esc(cut(e.seasonName ?? "", 20))}
\u25B6 <b>${epsText}</b> disponible sur la source.
\u{1F550} rep\xE9r\xE9 \xE0 ${stamp}${env.watchTz ? ` (${env.watchTz})` : ""}`,
    inlineKeyboard(rows)
  );
}
var WATCH_TICK_MS = watchTickMs(env.watchIntervalMin);
var WATCH_FIRST_TICK_MS = 3 * 6e4;
var WATCH_PACING_MS = 1500;
var WATCH_CHECK_CAP = 10;
var watchBusy = false;
async function watchlistTick() {
  if (watchBusy || !rtConfig.notify) return;
  watchBusy = true;
  try {
    const all = listWatch();
    const toCheck = all.filter((e) => e.notify && e.seasonUrl).slice(0, WATCH_CHECK_CAP);
    if (toCheck.length === 0) return;
    const updates = [];
    for (const entry of toCheck) {
      const countFn = isVoiranimeEntryUrl(entry.seasonUrl || "") ? async (url) => {
        const eps = await voiranimeEpisodes(url, entry.lang);
        const n = voiranimeSelectableEpisodes(eps).length;
        return { [1]: new Array(n).fill("") };
      } : (url) => parseEpisodes(url);
      const [u] = await checkWatchUpdates([entry], countFn);
      if (u) updates.push(u);
      await new Promise((r) => setTimeout(r, WATCH_PACING_MS));
    }
    let entries = all;
    for (const u of updates) {
      if (u.newEpisodes.length > 0) {
        await sendWatchNotification(u.entry.chatId, u, entries);
      }
    }
    entries = applyTotals(entries, updates);
    if (updates.some((u) => u.newEpisodes.length > 0)) {
      log(`suivis : ${updates.filter((u) => u.newEpisodes.length > 0).length} notification(s) envoy\xE9e(s)`);
    }
  } catch (e) {
    log(`boucle suivis : ${String(e?.message || e)}`);
  } finally {
    watchBusy = false;
  }
}
var INLINE_SEARCH_TTL = 5 * 6e4;
var inlineSearchCache = /* @__PURE__ */ new Map();
async function withDeadline(p, ms, fallback) {
  let timer;
  try {
    return await Promise.race([
      p,
      new Promise((r) => {
        timer = setTimeout(() => r(fallback), ms);
      })
    ]);
  } finally {
    clearTimeout(timer);
  }
}
async function handleInlineQuery(queryId, fromId, query, offset) {
  refreshEnv();
  if (fromId && isUserBanned(fromId, Date.now())) {
    await api.answerInlineQuery(queryId, []);
    return;
  }
  const q = query.trim().slice(0, 80);
  try {
    let items;
    if (q === "") {
      const trends = await withDeadline(fetchTrending(), 4e3, []);
      items = trends.map((e) => ({
        title: e.title,
        url: e.url,
        subtitle: [e.status, (e.langs ?? []).join("+")].filter(Boolean).join(" \xB7 ") || "En diffusion",
        ...e.posterUrl ? { posterUrl: e.posterUrl } : {}
      }));
    } else if (q.length < 2) {
      await api.answerInlineQuery(queryId, []);
      return;
    } else {
      const key = q.toLowerCase();
      const hit = inlineSearchCache.get(key);
      if (hit && Date.now() - hit.at < INLINE_SEARCH_TTL) {
        items = hit.items;
      } else {
        const { source: inlineSource, rest: inlineRest } = parseLeadingSourceFlag(q);
        let resolved = false;
        const results2 = await withDeadline(
          searchAnime(inlineRest, inlineSource).then((r) => {
            resolved = true;
            return r;
          }),
          7500,
          []
        );
        items = results2.map((r) => ({
          title: r.title,
          subtitle: r.subtitle || void 0,
          url: r.url,
          ...r.posterUrl ? { posterUrl: r.posterUrl } : {}
        }));
        if (resolved) {
          inlineSearchCache.set(key, { at: Date.now(), items });
          if (inlineSearchCache.size > 40) {
            const oldest = inlineSearchCache.keys().next().value;
            if (oldest) inlineSearchCache.delete(oldest);
          }
        } else {
          log(`inline \xAB ${q} \xBB : recherche lente \u2014 r\xE9sultat non cach\xE9`);
        }
      }
    }
    const { slice, nextOffset } = inlinePage(items, offset);
    const registeredIds = /* @__PURE__ */ new Map();
    const registerFor = (it) => {
      let id = registeredIds.get(it.url);
      if (!id) {
        id = registerThumbSource(it.url, it.posterUrl ?? void 0);
        registeredIds.set(it.url, id);
      }
      return id;
    };
    const photoUrlFor = env.publicUrl ? (it) => posterPublicUrl(env.publicUrl, registerFor(it)) : void 0;
    const storageOk = storageConfigured(env.mediaStorageChatId);
    const cachedPhotoFor = storageOk ? (it) => cachedTgPhoto(tgMediaBotKey, it.url) : void 0;
    const thumbnailUrlFor = env.publicUrl ? (it) => thumbPublicUrl(env.publicUrl, registerFor(it)) : void 0;
    const photoSizeFor = (it) => posterSizeFor(inlineId(it.url));
    const results = buildInlineResults(slice, botUsername, {
      ...cachedPhotoFor ? { cachedPhotoFor } : {},
      ...photoUrlFor ? { photoUrlFor, thumbnailUrlFor, photoSizeFor } : {}
    });
    await api.answerInlineQuery(queryId, results, {
      ...nextOffset ? { next_offset: nextOffset } : {}
    });
    if ((parseInt(offset, 10) || 0) === 0) {
      log(`inline \xAB ${q} \xBB : ${slice.length} r\xE9sultat(s)${nextOffset ? " (+suite)" : ""}`);
      runGuarded("pr\xE9chargement affiches", async () => {
        for (const it of slice.slice(0, 6)) {
          if (env.publicUrl) {
            await getPosterMedia(registerFor(it));
            if (storageOk) {
              await ensureTgPhotoForAnime(tgMediaBotKey, it.url, it.posterUrl ?? void 0, env.mediaStorageChatId, {
                uploadPhoto: (jpeg) => api.sendPhotoFile(env.mediaStorageChatId, jpeg, { disableNotification: true, protectContent: true })
              });
            } else {
              log(
                "inline photos : NV_MEDIA_STORAGE_CHAT_ID absent \u2014 r\xE9sultats en photos par URL (cr\xE9e un canal priv\xE9, invite le bot en admin puis r\xE8gle NV_MEDIA_STORAGE_CHAT_ID)"
              );
            }
          } else if (!it.posterUrl) {
            const poster = await fetchAnimePoster(it.url);
            if (poster) registerThumbSource(it.url, poster);
          }
        }
      });
    }
  } catch (e) {
    await api.answerInlineQuery(queryId, [
      {
        type: "article",
        id: "nv-error",
        title: "Recherche indisponible",
        description: "R\xE9essaie dans un instant",
        input_message_content: {
          message_text: `${NV_MARK} \u{1F50E} Recherche momentan\xE9ment indisponible \u2014 r\xE9essaie.`,
          parse_mode: "HTML",
          link_preview_options: { is_disabled: true }
        }
      }
    ]);
    log(`inline erreur : ${String(e?.message || e)}`);
  }
}
var HIST_PER_TAB = 8;
async function showHistory(chatId, chat, tab, messageId, confirmClear = false) {
  const history = {
    searches: searchesOf(chatId),
    views: viewsOf(chatId),
    downloads: listDownloadHistory(chatId)
  };
  const tabs = [
    { id: "search", label: "\u{1F50E} Recherches", count: history.searches.length },
    { id: "view", label: "\u{1F441} Consult\xE9s", count: history.views.length },
    { id: "dl", label: "\u2B07\uFE0F Lots", count: history.downloads.length }
  ];
  const safeTab = tabs.some((t) => t.id === tab) ? tab : "view";
  chat.histTab = safeTab;
  const lines = [`${NV_MARK} \u{1F558} <b>Historique</b> \u2014 ${tabs.map((t) => `${t.count}`).join(" \xB7 ")}`];
  const rows = [tabs.map((t) => ({ text: `${t.label} (${t.count})`, callback_data: encodeCb({ scope: "hist", tab: t.id }) }))];
  if (confirmClear) {
    lines.push("", "\u{1F5D1} <b>Effacer tout cet onglet ?</b>", "<i>Action imm\xE9diate et irr\xE9versible.</i>");
    rows.push([
      { text: "\u{1F534} Effacer", callback_data: encodeCb({ scope: "histclear!" }) },
      { text: "Annuler", callback_data: encodeCb({ scope: "hist", tab: safeTab }) }
    ]);
    rows.push([{ text: "\u2B05\uFE0F Biblioth\xE8que", callback_data: encodeCb({ scope: "library" }) }]);
    const text2 = lines.join("\n");
    if (messageId) await editScreen(chatId, chat, messageId, text2, rows);
    else await sendScreen(chatId, chat, text2, rows);
    return;
  }
  if (safeTab === "search") {
    if (history.searches.length === 0) lines.push("", "Aucune recherche enregistr\xE9e.");
    else lines.push("", "<i>\u21BB relance la recherche \xB7 \u2716 supprime</i>");
    history.searches.slice(0, HIST_PER_TAB).forEach((e) => {
      rows.push([
        { text: truncate(`\u21BB ${e.q}`, 32), callback_data: encodeCb({ scope: "histsearch", at: e.at }) },
        { text: "\u2716", callback_data: encodeCb({ scope: "histdel", tab: "search", at: e.at }) }
      ]);
    });
  } else if (safeTab === "view") {
    if (history.views.length === 0) lines.push("", "Aucun anim\xE9 consult\xE9.");
    else lines.push("", "<i>\u25B6 ouvre la fiche \xB7 \u2716 supprime</i>");
    history.views.slice(0, HIST_PER_TAB).forEach((e) => {
      rows.push([
        { text: truncate(`\u25B6 ${e.title}`, 32), callback_data: encodeCb({ scope: "histopen", at: e.at }) },
        { text: "\u2716", callback_data: encodeCb({ scope: "histdel", tab: "view", at: e.at }) }
      ]);
    });
  } else {
    const dls = listDownloadHistory(chatId).slice(0, HIST_PER_TAB);
    if (dls.length === 0) lines.push("", "Aucun lot termin\xE9.");
    else lines.push("", "<i>Lots les plus r\xE9cents \u2014 \u{1F517} ouvre les liens</i>");
    dls.forEach((e) => {
      lines.push(`\u2022 ${esc(cut(e.title, 26))} \xB7 ${esc(cut(e.season, 14))} \xB7 ${langFlag(e.lang)} \xB7 ${e.episodes} \xE9p. \xB7 ${e.quality}`);
      rows.push([
        { text: `\u{1F517} ${truncate(cut(e.title, 24), 26)}`, callback_data: encodeCb({ scope: "histdl", at: e.at }) }
      ]);
    });
  }
  if (safeTab !== "dl" && tabs.find((t) => t.id === safeTab).count > 0) {
    rows.push([{ text: "\u{1F5D1} Effacer l'onglet", callback_data: encodeCb({ scope: "histclear" }) }]);
  }
  rows.push([{ text: "\u2B05\uFE0F Biblioth\xE8que", callback_data: encodeCb({ scope: "library" }) }]);
  const text = lines.join("\n");
  if (messageId) await editScreen(chatId, chat, messageId, text, rows);
  else await sendScreen(chatId, chat, text, rows);
}
async function showHistoryDl(chatId, chat, ref, page, messageId) {
  const scoped = listDownloadHistory(chatId);
  const entry = ref.at != null ? findDownloadByAt(chatId, ref.at) : scoped[ref.index ?? -1];
  if (!entry) {
    await api.sendMessage(chatId, "\u25C6 Entr\xE9e d'historique expir\xE9e.");
    return;
  }
  if (entry.chatId != null && Number(entry.chatId) !== Number(chatId)) {
    await api.sendMessage(chatId, "\u26D4 Ce t\xE9l\xE9chargement n'est pas accessible depuis ce compte.");
    return;
  }
  const when = new Date(entry.at);
  const dateStr = `${String(when.getDate()).padStart(2, "0")}/${String(when.getMonth() + 1).padStart(2, "0")} ${String(
    when.getHours()
  ).padStart(2, "0")}:${String(when.getMinutes()).padStart(2, "0")}`;
  const lines = [
    `${NV_MARK} \u{1F517} <b>Liens du lot</b>`,
    `<b>${esc(truncate(entry.title, 40))}</b> \xB7 ${esc(cut(entry.season, 18))}`,
    `${langFlag(entry.lang)} \xB7 ${entry.quality} \xB7 ${entry.episodes} \xE9p. livr\xE9(s) \xB7 ${dateStr}`
  ];
  const rows = [];
  const eps = entry.eps ?? [];
  if (eps.length === 0) {
    lines.push("", "\u{1F517} Liens individuels indisponibles pour ce t\xE9l\xE9chargement ancien.", "<i>Redemande l'\xE9pisode au bot pour un lien frais.</i>");
  } else if (!env.publicUrl) {
    lines.push("", "\u26A0\uFE0F Liens indisponibles : NV_PUBLIC_URL n'est pas configur\xE9.");
  } else {
    const PER_PAGE = 24;
    const pages = Math.max(1, Math.ceil(eps.length / PER_PAGE));
    const safePage = Math.max(0, Math.min(page, pages - 1));
    const slice = eps.slice(safePage * PER_PAGE, safePage * PER_PAGE + PER_PAGE);
    const expiredList = [];
    for (const ref2 of slice) {
      const alive = !!peekTempDownload(ref2.token);
      if (!alive) {
        expiredList.push(ref2.ep);
        continue;
      }
      rows.push([
        { text: `\u2B07\uFE0F E${ref2.ep}`, url: episodeUrl(env.publicUrl, ref2.token, "dl") },
        { text: `\u25B6\uFE0F E${ref2.ep}`, url: episodeUrl(env.publicUrl, ref2.token, "inline") }
      ]);
    }
    if (expiredList.length > 0) {
      lines.push("", `\u23F3 Expir\xE9(s) : ${expiredList.map((n) => `E${n}`).join(", ")} \u2014 redemande-les au bot.`);
    }
    if ((entry.failedEps ?? []).length > 0) {
      lines.push(`\u274C Non livr\xE9(s) \xE0 l'\xE9poque : ${(entry.failedEps ?? []).map((n) => `E${n}`).join(", ")}.`);
    }
    if (pages > 1) {
      lines.push("", `<i>Page ${safePage + 1}/${pages} \u2014 ${eps.length} lien(s) au total</i>`);
      const nav = [];
      if (safePage > 0) nav.push({ text: "\u23EA", callback_data: encodeCb({ scope: "histdlpage", at: entry.at, index: ref.index, page: safePage - 1 }) });
      if (safePage < pages - 1) nav.push({ text: "\u23E9", callback_data: encodeCb({ scope: "histdlpage", at: entry.at, index: ref.index, page: safePage + 1 }) });
      if (nav.length > 0) rows.push(nav);
    }
  }
  if (entry.batchId && env.publicUrl) {
    rows.push([{ text: "\u{1F310} Page du lot (tous les \xE9pisodes)", url: batchPageUrl(env.publicUrl, entry.batchId) }]);
  }
  rows.push([{ text: "\u2B05\uFE0F Historique", callback_data: encodeCb({ scope: "hist", tab: "dl" }) }]);
  const text = lines.join("\n");
  if (messageId) await editScreen(chatId, chat, messageId, text, rows);
  else await sendScreen(chatId, chat, text, rows);
}
var BOT_COMMANDS = [
  { command: "start", description: "\u25C6 Menu principal" },
  { command: "aide", description: "\u25C6 Mode d'emploi" },
  { command: "etat", description: "\u25C6 File, liens, disque" },
  { command: "purge", description: "\u25C6 Vider le coffre et les liens" },
  { command: "annuler", description: "\u25C6 Annuler la recherche en cours" },
  { command: "ping", description: "\u25C6 Test" }
];
async function sendHelp(chatId, fromId) {
  const role = fromId != null ? roleOfFrom(fromId) : "guest";
  const adminLines = role === "guest" ? "" : `
<b>Administration</b>
\u{1F465} /users \u2014 utilisateurs \xB7 /userinfo &lt;id&gt; \u2014 fiche
\u{1F4CA} /stats \u2014 statistiques du bot` + (role === "owner" ? `
\u{1F6E1}\uFE0F /ban &lt;id&gt; [dur\xE9e] [motif] \xB7 /unban &lt;id&gt; \u2014 bannissements
\u{1F465} /subadmin &lt;id&gt; on|off \u2014 sous-admins
\u{1F5D1}\uFE0F /purgeall \u2014 purge globale du coffre` : "");
  await api.sendMessage(
    chatId,
    `${NV_MARK} <b>Mode d'emploi</b>

\u2328\uFE0F Le clavier sous le champ de saisie est le menu principal (\u{1F50E} Trends \u{1F3B2} \u{1F514} \u2026).
1\uFE0F\u20E3 \xC9cris le nom d'un anim\xE9 \u2014 <b>langue par d\xE9faut : ${rtConfig.defaultLang === "VF" ? "\u{1F1EB}\u{1F1F7} VF" : "\u{1F1EF}\u{1F1F5} VOSTFR"}</b> (bascule possible aux \xE9crans saisons).
2\uFE0F\u20E3 Choisis les \xE9pisodes dans la grille (s\xE9lection multiple, <b>Tout</b>, <b>Plage</b> 1-12).
3\uFE0F\u20E3 Choisis la qualit\xE9 \u2014 chaque \xE9pisode arrive <b>d\xE8s qu'il est pr\xEAt</b> (lien 30 min).
4\uFE0F\u20E3 L'\xE9tiquette qualit\xE9 est <b>v\xE9rifi\xE9e sur le fichier livr\xE9</b>, corrig\xE9e si la source ment.

\u{1F9F9} /purge supprime TES fichiers du coffre (jamais ceux des autres).
Commandes : /etat \xB7 /purge \xB7 /annuler${adminLines}`
  );
}
async function handleMessage(chatId, text, fromId) {
  const trimmed = text.trim();
  const chat = sessionsOf(chatId);
  const cmd = trimmed.split(/[\s@]/)[0].toLowerCase();
  const role = roleOfFrom(fromId);
  switch (trimmed) {
    case "\u{1F50E} Rechercher": {
      const recent = searchesOf(chatId).slice(0, 6);
      if (recent.length === 0) {
        await api.sendMessage(chatId, "\u{1F50E} Envoie le <b>nom de l'anim\xE9</b> \xE0 chercher :");
        return;
      }
      const rows = [];
      const buttons = recent.map((e) => ({
        text: truncate(`\u21BB ${e.q}`, 30),
        callback_data: encodeCb({ scope: "histsearch", at: e.at })
      }));
      for (let i = 0; i < buttons.length; i += 2) rows.push(buttons.slice(i, i + 2));
      await sendScreen(chatId, chat, `${NV_MARK} \u{1F50E} <b>Rechercher</b>
<i>Tes derni\xE8res recherches \u2014 ou envoie un nouveau titre :</i>`, rows);
      return;
    }
    case "\u{1F525} Trends":
      await showTrends(chatId, chat, 0);
      return;
    case "\u{1F3B2} Random":
      await randomPick(chatId, chat, fromId);
      return;
    case "\u{1F4DA} Biblioth\xE8que":
      await showLibrary(chatId, chat);
      return;
    case "\u{1F514} Mes suivis":
      await showWatchlist(chatId, chat);
      return;
    case "\u{1F4E5} T\xE9l\xE9chargements":
      await showStatus(chatId, chat);
      return;
    case "\u2699\uFE0F Param\xE8tres":
      await showSettings(chatId, chat, void 0, fromId);
      return;
    case "\u2754 Aide":
      await sendHelp(chatId, fromId);
      return;
  }
  if (cmd === "/start" || cmd === "/menu") {
    const payload = (() => {
      try {
        return decodeURIComponent(trimmed.split(/\s+/)[1] || "");
      } catch (e) {
        console.debug(`[bot] /start deep-link decode failed: ${e}`);
        return "";
      }
    })();
    if (payload && payload !== "inline" && /^[a-z0-9-]{2,60}$/i.test(payload)) {
      const url = `${samaOrigin().replace(/\/?$/, "/")}catalogue/${payload.toLowerCase()}/`;
      await selectAnime(chatId, chat, { title: slugToTitle(payload.toLowerCase()), url }, void 0, void 0, fromId);
      return;
    }
    await showMenu(chatId, chat, void 0, fromId);
    if (botUsername) {
      await api.sendMessage(
        chatId,
        `${NV_MARK} \u{1F50E} <b>Mode Inline</b>
\xC9cris <b>@${esc(botUsername)} naruto</b> dans n'importe quelle conversation \u2014 les r\xE9sultats apparaissent dans ta zone de saisie.`,
        inlineKeyboard([
          [{ text: "\u{1F50E} Essayer la recherche Inline", switch_inline_query: "" }]
        ])
      );
    }
    return;
  }
  if (cmd === "/aide" || cmd === "/help") {
    await sendHelp(chatId, fromId);
    return;
  }
  if (cmd === "/etat" || cmd === "/status") {
    await showStatus(chatId, chat);
    return;
  }
  if (cmd === "/purge") {
    await showPurgeConfirm(chatId, chat, fromId);
    return;
  }
  if (cmd === "/purgeall") {
    if (role !== "owner") {
      await api.sendMessage(chatId, "\u26D4 /purgeall est r\xE9serv\xE9e au propri\xE9taire \u2014 /purge ne supprime que TES fichiers.");
      return;
    }
    await showPurgeAllConfirm(chatId, chat);
    return;
  }
  if (cmd === "/stats") {
    if (role === "guest") {
      await api.sendMessage(chatId, "\u26D4 Statistiques r\xE9serv\xE9es aux administrateurs.");
      return;
    }
    await showAdminStats(chatId, chat);
    return;
  }
  if (cmd === "/users") {
    if (role === "guest") {
      await api.sendMessage(chatId, "\u26D4 Liste des utilisateurs r\xE9serv\xE9e aux administrateurs.");
      return;
    }
    await showUserList(chatId, chat, 0);
    return;
  }
  if (cmd === "/userinfo") {
    if (role === "guest") {
      await api.sendMessage(chatId, "\u26D4 Fiche utilisateur r\xE9serv\xE9e aux administrateurs.");
      return;
    }
    const target = Number(trimmed.split(/\s+/)[1]);
    if (!/^\d+$/.test(String(trimmed.split(/\s+/)[1] || ""))) {
      await api.sendMessage(chatId, "\u25C6 Usage : <b>/userinfo &lt;id Telegram&gt;</b> (id num\xE9rique, cf. /users).");
      return;
    }
    await showUserCard(chatId, chat, target);
    return;
  }
  if (cmd === "/ban") {
    if (role !== "owner") {
      await api.sendMessage(chatId, "\u26D4 Le bannissement est r\xE9serv\xE9 au propri\xE9taire.");
      return;
    }
    await handleBanCommand(chatId, trimmed, fromId);
    return;
  }
  if (cmd === "/unban") {
    if (role !== "owner") {
      await api.sendMessage(chatId, "\u26D4 Le d\xE9bannissement est r\xE9serv\xE9 au propri\xE9taire.");
      return;
    }
    const target = trimmed.split(/\s+/)[1] || "";
    if (!/^\d+$/.test(target)) {
      await api.sendMessage(chatId, "\u25C6 Usage : <b>/unban &lt;id Telegram&gt;</b>");
      return;
    }
    const result = unbanUser(Number(target), [env.ownerId]);
    await api.sendMessage(
      chatId,
      result.ok ? `\u2705 Utilisateur ${target} d\xE9banni.` : `\u26A0\uFE0F ${result.error}`
    );
    if (result.ok) log(`unban ${target} par owner ${fromId}`);
    return;
  }
  if (cmd === "/subadmin") {
    if (role !== "owner") {
      await api.sendMessage(chatId, "\u26D4 La gestion des sous-administrateurs est r\xE9serv\xE9e au propri\xE9taire.");
      return;
    }
    await handleSubAdminCommand(chatId, trimmed);
    return;
  }
  if (cmd === "/annuler" || cmd === "/cancel") {
    sessions.delete(chatId);
    await api.sendMessage(chatId, "\u25C6 Annul\xE9 \u2014 le nom d'un anim\xE9 suffit pour recommencer.");
    return;
  }
  if (cmd === "/ping") {
    await api.sendMessage(chatId, "\u25C6 pong");
    return;
  }
  if (trimmed.startsWith("/")) {
    await api.sendMessage(chatId, "\u25C6 Commande inconnue \u2014 tape / pour la liste, ou envoie un nom d'anim\xE9.");
    return;
  }
  if (botUsername && trimmed.toLowerCase().startsWith(`@${botUsername.toLowerCase()}`)) {
    const inlineQuery = trimmed.slice(botUsername.length + 1).trim();
    await api.sendMessage(
      chatId,
      `${NV_MARK} \u{1F50E} <b>Mode Inline</b>
Il s'utilise dans les <b>autres conversations</b> : tape <b>@${esc(botUsername)} &lt;titre&gt;</b> n'importe o\xF9.

Ici, envoie simplement le <b>titre</b> de l'anim\xE9.`,
      inlineKeyboard([[{ text: "\u{1F50E} Essayer la recherche Inline", switch_inline_query: inlineQuery }]])
    );
    return;
  }
  if (chat.awaitFavSearch) {
    chat.awaitFavSearch = false;
    chat.favSearchQuery = trimmed.slice(0, 60);
    await showFavorites(chatId, chat, 0);
    return;
  }
  if (chat.awaitRange) {
    const episodes = parseEpisodeRange(trimmed, chat.total);
    if (episodes.length === 0) {
      await api.sendMessage(chatId, "\u25C6 Plage incomprise \u2014 format : <b>1-12</b> ou <b>1,3,5-8</b> (ou /annuler).");
      return;
    }
    chat.selected = new Set(episodes);
    chat.awaitRange = false;
    await showEpisodeGrid(chatId, chat, 0);
    return;
  }
  const direct = parseDirectRequest(trimmed);
  if (direct) {
    await runDirectDownload(chatId, chat, direct, fromId);
    return;
  }
  await startSearch(chatId, trimmed.slice(0, 80), fromId);
}
var fileBaskets = /* @__PURE__ */ new Map();
function basketKeyboard() {
  return inlineKeyboard([
    [{ text: "\u{1F517} G\xE9n\xE9rer les liens", callback_data: encodeCb({ scope: "flgo" }) }],
    [{ text: "\u2716\uFE0F Annuler", callback_data: encodeCb({ scope: "flno" }) }]
  ]);
}
async function closeFileBasket(chatId, text) {
  const basket = fileBaskets.get(chatId);
  if (!basket) return;
  clearTimeout(basket.timer);
  fileBaskets.delete(chatId);
  const edited = await api.editMessageText(chatId, basket.questionMsgId, text, { inline_keyboard: [] }, true).catch(() => false);
  if (!edited) await api.sendMessage(chatId, text).catch(() => {
  });
}
async function handleIncomingFile(chatId, msg, fromId) {
  const att = attachmentOf(msg);
  if (!att) return;
  const tooBig = (att.sizeBytes ?? 0) > TG_FILE_MAX_BYTES;
  let basket = fileBaskets.get(chatId);
  if (basket && basket.fromId !== fromId) {
    await closeFileBasket(chatId, "\u23F9\uFE0F Panier ferm\xE9 \u2014 aucun fichier conserv\xE9.");
    basket = void 0;
  }
  let extra;
  if (basket && basket.items.length >= BASKET_MAX_ITEMS) {
    extra = `\u26A0\uFE0F Panier plein (${BASKET_MAX_ITEMS}) \u2014 ${basketItemLabel(att)} ignor\xE9 : g\xE9n\xE8re d'abord les liens courants.`;
  } else if (basket) {
    basket.items.push({ att, tooBig });
  } else {
    basket = { items: [{ att, tooBig }], questionMsgId: 0, fromId, timer: void 0 };
    fileBaskets.set(chatId, basket);
    const question = await api.sendMessage(chatId, basketQuestionText(basket.items, getLinkTtlMinutes()), basketKeyboard()).catch(() => null);
    if (!question) {
      fileBaskets.delete(chatId);
      return;
    }
    basket.questionMsgId = question.message_id;
  }
  if (basket.timer) clearTimeout(basket.timer);
  basket.timer = setTimeout(() => {
    basket.timer = void 0;
    void closeFileBasket(chatId, "\u23F9\uFE0F Panier ferm\xE9 (5 min sans nouveau fichier) \u2014 aucun fichier conserv\xE9. Renvoie un fichier pour recommencer.");
  }, BASKET_WINDOW_MS);
  basket.timer.unref?.();
  if (basket.questionMsgId && (basket.items.length > 1 || extra)) {
    await api.editMessageText(chatId, basket.questionMsgId, basketQuestionText(basket.items, getLinkTtlMinutes(), extra), basketKeyboard()).catch(() => {
    });
  }
}
async function processBasketItem(item, fromId, taken) {
  const att = item.att;
  const label = basketItemLabel(att);
  if (item.tooBig) {
    return {
      name: label,
      ok: false,
      reason: `trop volumineux (${att.sizeBytes != null ? fmtMB(att.sizeBytes / 1e6) : "?"} \u2014 limite Telegram Bot API : 20 Mo)`
    };
  }
  const ref = await api.getFile(att.fileId);
  if (!ref?.file_path) {
    log(`fichiers re\xE7us : getFile refus\xE9 pour \xAB ${label} \xBB (limite 20 Mo ou file_id expir\xE9)`);
    return { name: label, ok: false, reason: "indisponible c\xF4t\xE9 Telegram (trop volumineux > 20 Mo ou expir\xE9)" };
  }
  const bytes = await api.downloadTgFile(ref.file_path, TG_FILE_MAX_BYTES);
  if (!bytes) {
    log(`fichiers re\xE7us : t\xE9l\xE9chargement \xE9chou\xE9 pour \xAB ${label} \xBB (r\xE9seau)`);
    return { name: label, ok: false, reason: "t\xE9l\xE9chargement \xE9chou\xE9 (r\xE9seau)" };
  }
  const sniffed = await sniffFileType(bytes);
  const finalName = dedupeFileName(
    finalizeIncomingName({ originalName: att.fileName, sniffed, kind: att.kind }),
    taken
  );
  const tmpPath = import_path20.default.join(import_os10.default.tmpdir(), `nv_in_${Date.now()}_${Math.random().toString(16).slice(2)}`);
  try {
    import_fs26.default.writeFileSync(tmpPath, bytes);
    const rec = registerTempDownload(tmpPath, finalName, {
      moveFile: true,
      ownerTgId: fromId,
      ...sniffed ? { mimeType: sniffed.mime } : {}
    });
    return { name: finalName, ok: true, url: rec.downloadUrl, sizeBytes: rec.sizeBytes };
  } catch (e) {
    try {
      import_fs26.default.rmSync(tmpPath, { force: true });
    } catch (e2) {
      console.debug(`[bot] cleanup tmp failed: ${e2}`);
    }
    return { name: finalName, ok: false, reason: `coffre indisponible (${truncate(String(e?.message || e), 90)})` };
  }
}
async function generateFileLinks(chatId, messageId, fromId, callbackId) {
  const basket = fileBaskets.get(chatId);
  if (!basket) {
    const expired = "\u23F9\uFE0F Panier expir\xE9 \u2014 renvoie le fichier pour recommencer.";
    const edited2 = await api.editMessageText(chatId, messageId, expired, { inline_keyboard: [] }, true).catch(() => false);
    if (!edited2) await api.sendMessage(chatId, expired).catch(() => {
    });
    return;
  }
  if (basket.fromId !== fromId) {
    if (callbackId) await api.answerCallbackQuery(callbackId, "Ce panier n'est pas le tien");
    return;
  }
  clearTimeout(basket.timer);
  fileBaskets.delete(chatId);
  if (!env.publicUrl) {
    await api.editMessageText(chatId, basket.questionMsgId, "\u26A0\uFE0F Liens indisponibles : NV_PUBLIC_URL n'est pas configur\xE9 \u2014 aucun fichier conserv\xE9. R\xE8gle-la pour activer les liens web.").catch(() => {
    });
    return;
  }
  const n = basket.items.length;
  await api.editMessageText(chatId, basket.questionMsgId, `\u23F3 Pr\xE9paration des ${n} lien(s)\u2026 (0/${n})`).catch(() => {
  });
  const outcomes = [];
  const taken = /* @__PURE__ */ new Set();
  let done = 0;
  for (const item of basket.items) {
    outcomes.push(await processBasketItem(item, fromId, taken));
    done++;
    if (done < n && (n <= 6 || done % 3 === 0)) {
      await api.editMessageText(chatId, basket.questionMsgId, `\u23F3 Pr\xE9paration des ${n} lien(s)\u2026 (${done}/${n})`).catch(() => {
      });
    }
  }
  const finalText = basketResultText(outcomes, getLinkTtlMinutes());
  const edited = await api.editMessageText(chatId, basket.questionMsgId, finalText, { inline_keyboard: [] }, true).catch(() => false);
  if (!edited) {
    const sent = await api.sendMessage(chatId, finalText).then(
      () => true,
      () => false
    );
    if (!sent) {
      log(`fichiers re\xE7us : CRITIQUE \u2014 livraison impossible (chat ${chatId}, ${outcomes.length} r\xE9sultat(s))`);
      return;
    }
  }
  for (const o of outcomes.filter((x) => !x.ok)) {
    log(`fichiers re\xE7us : \xE9chec \xAB ${o.name} \xBB \u2014 ${o.reason ?? "?"}`);
  }
  if (outcomes.some((o) => o.ok)) {
    log(`fichiers re\xE7us : ${outcomes.filter((o) => o.ok).length}/${outcomes.length} lien(s) g\xE9n\xE9r\xE9(s) (chat ${chatId})`);
  }
}
async function handleCallback(chatId, messageId, data, callbackId, fromId) {
  const cb = decodeCb(data);
  if (!cb) {
    await api.answerCallbackQuery(callbackId);
    return;
  }
  const chat = sessionsOf(chatId);
  try {
    switch (cb.scope) {
      case "res": {
        const results = chat.novabox?.searchResults ?? [];
        const chosen = results[cb.index];
        if (chosen) {
          await api.answerCallbackQuery(callbackId);
          await selectAnime(chatId, chat, { title: chosen.title, url: chosen.url }, void 0, void 0, fromId);
        } else {
          await api.answerCallbackQuery(callbackId, "R\xE9sultat expir\xE9 \u2014 refais ta recherche");
        }
        return;
      }
      case "lang":
        await api.answerCallbackQuery(callbackId, `\u2192 ${cb.lang}`);
        await switchLang(chatId, chat, cb.lang);
        return;
      case "sez":
        await api.answerCallbackQuery(callbackId);
        await selectSeason(chatId, chat, cb.index);
        return;
      case "pg":
        await api.answerCallbackQuery(callbackId);
        await showEpisodeGrid(chatId, chat, cb.page, messageId);
        return;
      case "ep": {
        const ep = cb.episode;
        if (chat.selected.has(ep)) {
          chat.selected.delete(ep);
          await api.answerCallbackQuery(callbackId, `E${ep} retir\xE9`);
        } else {
          chat.selected.add(ep);
          await api.answerCallbackQuery(callbackId, `E${ep} s\xE9lectionn\xE9 \u2713`);
        }
        await showEpisodeGrid(chatId, chat, Math.floor((ep - 1) / 30), messageId);
        return;
      }
      case "all":
        for (let ep = 1; ep <= chat.total; ep++) chat.selected.add(ep);
        await api.answerCallbackQuery(callbackId, `${chat.total} \xE9pisodes s\xE9lectionn\xE9s`);
        await showEpisodeGrid(chatId, chat, 0, messageId);
        return;
      case "clr":
        chat.selected.clear();
        await api.answerCallbackQuery(callbackId, "S\xE9lection vid\xE9e");
        await showEpisodeGrid(chatId, chat, 0, messageId);
        return;
      case "rng":
        chat.awaitRange = true;
        await api.answerCallbackQuery(callbackId, "Envoie la plage");
        await api.sendMessage(chatId, "\u{1F522} Envoie la plage (ex : <b>1-12</b> ou <b>1,3,5-8</b>) \u2014 elle remplace la s\xE9lection :");
        return;
      case "go":
        await api.answerCallbackQuery(callbackId);
        await showQualityScreen(chatId, chat, messageId);
        return;
      case "dl":
        await api.answerCallbackQuery(callbackId, "Lot lanc\xE9");
        await startBatch(chatId, chat, cb.quality, messageId, fromId);
        return;
      case "back":
        await api.answerCallbackQuery(callbackId);
        if (cb.to === "res") {
          if ((chat.novabox?.searchResults ?? []).length > 1) await startSearch(chatId, chat.novabox?.userSearchQuery || "anime");
          else await showMenu(chatId, chat, messageId, fromId);
        } else if (cb.to === "lang" || cb.to === "sez") {
          await showSeasons(chatId, chat);
        } else {
          await showEpisodeGrid(chatId, chat, 0, messageId);
        }
        return;
      case "menu":
        await api.answerCallbackQuery(callbackId);
        await showMenu(chatId, chat, messageId, fromId);
        return;
      case "status":
        await api.answerCallbackQuery(callbackId);
        await showStatus(chatId, chat, messageId);
        return;
      case "purge":
        await api.answerCallbackQuery(callbackId);
        await showPurgeConfirm(chatId, chat, fromId, messageId);
        return;
      case "purge!":
        await api.answerCallbackQuery(callbackId, "Purge\u2026");
        await runPurge(chatId, chat, messageId, fromId);
        return;
      case "purgeall":
        if (!isOwner(fromId)) {
          await api.answerCallbackQuery(callbackId, "\u26D4 R\xE9serv\xE9 au propri\xE9taire");
          return;
        }
        await api.answerCallbackQuery(callbackId);
        await showPurgeAllConfirm(chatId, chat, messageId);
        return;
      case "purgeall!":
        if (!isOwner(fromId)) {
          await api.answerCallbackQuery(callbackId, "\u26D4 R\xE9serv\xE9 au propri\xE9taire");
          return;
        }
        await api.answerCallbackQuery(callbackId, "Purge globale\u2026");
        await runPurgeAll(chatId, messageId, fromId);
        return;
      case "keyboard":
        await api.answerCallbackQuery(callbackId);
        await api.sendMessageWithReplyMarkup(chatId, "\u25C6 Clavier de navigation activ\xE9.", menuReplyMarkup());
        return;
      case "hidekb":
        await api.answerCallbackQuery(callbackId, "Clavier masqu\xE9 (/start le r\xE9-affiche)");
        await api.sendMessageWithReplyMarkup(chatId, "\u25C6 Clavier masqu\xE9 \u2014 <b>/start</b> le r\xE9-affiche.", hiddenReplyMarkup());
        return;
      case "settings":
        await api.answerCallbackQuery(callbackId);
        await showSettings(chatId, chat, messageId, fromId);
        return;
      case "setlang":
        if (!isAdmin(fromId)) {
          await api.answerCallbackQuery(callbackId, "\u26D4 R\xE9glage global \u2014 administrateurs uniquement");
          return;
        }
        rtConfig.defaultLang = cb.lang;
        saveSettings(rtConfig);
        await api.answerCallbackQuery(callbackId, `Langue par d\xE9faut : ${cb.lang}`);
        await showSettings(chatId, chat, messageId, fromId);
        return;
      case "notify":
        if (!isAdmin(fromId)) {
          await api.answerCallbackQuery(callbackId, "\u26D4 R\xE9glage global \u2014 administrateurs uniquement");
          return;
        }
        rtConfig.notify = !rtConfig.notify;
        saveSettings(rtConfig);
        await api.answerCallbackQuery(callbackId, rtConfig.notify ? "Notifications activ\xE9es" : "Notifications d\xE9sactiv\xE9es");
        await showSettings(chatId, chat, messageId, fromId);
        return;
      case "library":
        await api.answerCallbackQuery(callbackId);
        await showLibrary(chatId, chat, messageId);
        return;
      case "trends":
        await api.answerCallbackQuery(callbackId);
        await showTrends(chatId, chat, 0, messageId);
        return;
      case "trendspage":
        await api.answerCallbackQuery(callbackId);
        await showTrends(chatId, chat, cb.page, messageId);
        return;
      case "random":
        await api.answerCallbackQuery(callbackId, "\u{1F3B2} Autre pioche\u2026");
        await randomPick(chatId, chat, fromId);
        return;
      case "watch": {
        const target = watchTargetOf(chat);
        if (!target) {
          await api.answerCallbackQuery(callbackId, "Aucune saison \xE0 suivre");
          return;
        }
        const { added } = addWatch(listWatch(), { ...target, chatId, notify: true });
        await api.answerCallbackQuery(
          callbackId,
          added ? `Suivi : ${truncate(target.seasonName, 24)} (notifications activ\xE9es)` : "D\xE9j\xE0 suivi"
        );
        if (chat.total > 0 && chat.novabox?.selectedSeason) await showEpisodeGrid(chatId, chat, 0, messageId);
        else await showSeasons(chatId, chat);
        return;
      }
      case "unwatch": {
        const target = watchTargetOf(chat);
        if (!target) {
          await api.answerCallbackQuery(callbackId);
          return;
        }
        const { removed } = removeWatch(listWatch(), watchKey(target.url, target.lang, target.seasonName));
        await api.answerCallbackQuery(callbackId, removed ? "Suivi retir\xE9" : "Ce n'\xE9tait pas suivi");
        if (chat.total > 0 && chat.novabox?.selectedSeason) await showEpisodeGrid(chatId, chat, 0, messageId);
        else await showSeasons(chatId, chat);
        return;
      }
      case "watchopen": {
        const snapshot = chat.watchSnapshot ?? listWatch();
        const entry = snapshot[cb.index];
        await api.answerCallbackQuery(callbackId);
        if (entry) {
          await selectAnime(chatId, chat, { title: entry.title, url: entry.url }, entry.lang, void 0, fromId);
        } else {
          await api.sendMessage(chatId, "\u25C6 Ce suivi n'existe plus \u2014 affiche \u{1F514} Mes suivis \xE0 nouveau.");
        }
        return;
      }
      case "watchdel": {
        const snapshot = chat.watchSnapshot ?? listWatch();
        const entry = snapshot[cb.index];
        if (!entry) {
          await api.answerCallbackQuery(callbackId);
          return;
        }
        removeWatch(listWatch(), entry.key);
        await api.answerCallbackQuery(callbackId, "Suivi retir\xE9");
        await showWatchlist(chatId, chat, messageId);
        return;
      }
      case "watchnotify": {
        const snapshot = chat.watchSnapshot ?? listWatch();
        const entry = snapshot[cb.index];
        if (!entry) {
          await api.answerCallbackQuery(callbackId);
          return;
        }
        const { on } = toggleWatchNotify(listWatch(), entry.key);
        await api.answerCallbackQuery(callbackId, on ? "\u{1F514} Notifications activ\xE9es" : "\u{1F515} Notifications coup\xE9es");
        await showWatchlist(chatId, chat, messageId);
        return;
      }
      case "fav": {
        const novabox = chat.novabox;
        if (!novabox) {
          await api.answerCallbackQuery(callbackId, "Ouvre d'abord une fiche");
          return;
        }
        const { added } = addFavorite({
          chatId,
          title: novabox.animeTitle,
          url: novabox.animeUrl,
          posterUrl: chat.posterUrl ?? null,
          lang: (novabox.selectedLanguage || "VOSTFR").toUpperCase() === "VF" ? "VF" : "VOSTFR",
          format: formatFromSeasonName(novabox.selectedSeason?.name)
        });
        await api.answerCallbackQuery(callbackId, added ? "\u2B50 Ajout\xE9 aux favoris" : "D\xE9j\xE0 en favori");
        await showSeasons(chatId, chat);
        return;
      }
      case "unfav": {
        const novabox = chat.novabox;
        if (!novabox) {
          await api.answerCallbackQuery(callbackId);
          return;
        }
        removeFavorite(chatId, novabox.animeUrl);
        await api.answerCallbackQuery(callbackId, "Retir\xE9 des favoris");
        await showSeasons(chatId, chat);
        return;
      }
      case "favmenu":
        await api.answerCallbackQuery(callbackId);
        chat.awaitFavSearch = false;
        await showFavorites(chatId, chat, 0, messageId);
        return;
      case "favpage":
        await api.answerCallbackQuery(callbackId);
        await showFavorites(chatId, chat, cb.page, messageId);
        return;
      case "favopen": {
        const entry = chat.favSnapshot?.[cb.index];
        await api.answerCallbackQuery(callbackId);
        if (entry) await selectAnime(chatId, chat, { title: entry.title, url: entry.url }, entry.lang, void 0, fromId);
        else await api.sendMessage(chatId, "\u25C6 Favori expir\xE9 \u2014 r\xE9affiche la liste.");
        return;
      }
      case "favdel": {
        const entry = chat.favSnapshot?.[cb.index];
        if (!entry) {
          await api.answerCallbackQuery(callbackId);
          return;
        }
        removeFavorite(chatId, entry.url);
        await api.answerCallbackQuery(callbackId, "Retir\xE9 des favoris");
        await showFavorites(chatId, chat, 0, messageId);
        return;
      }
      case "favset": {
        const cycle = (arr, cur) => arr[(arr.indexOf(cur) + 1) % arr.length];
        if (cb.key === "lang") chat.favFilters.lang = cycle(["ALL", "VF", "VOSTFR"], chat.favFilters.lang);
        if (cb.key === "format") chat.favFilters.format = cycle(["ALL", "saison", "film", "oav"], chat.favFilters.format);
        if (cb.key === "sort") chat.favFilters.sort = cycle(["recent", "alpha"], chat.favFilters.sort);
        await api.answerCallbackQuery(callbackId, "Filtre mis \xE0 jour");
        await showFavorites(chatId, chat, 0, messageId);
        return;
      }
      case "favsearch":
        chat.awaitFavSearch = true;
        await api.answerCallbackQuery(callbackId, "Envoie le titre cherch\xE9");
        await api.sendMessage(chatId, "\u{1F50E} Chercher DANS tes favoris \u2014 envoie un mot du titre (ou /annuler) :");
        return;
      case "hist":
        await api.answerCallbackQuery(callbackId);
        await showHistory(chatId, chat, cb.tab, messageId);
        return;
      case "histopen": {
        const entry = cb.at != null ? findViewByAt(cb.at) : listHistory().views[cb.index ?? -1];
        await api.answerCallbackQuery(callbackId);
        if (entry) await selectAnime(chatId, chat, { title: entry.title, url: entry.url }, void 0, void 0, fromId);
        else await api.sendMessage(chatId, "\u25C6 Entr\xE9e d'historique expir\xE9e.");
        return;
      }
      case "histsearch": {
        const entry = cb.at != null ? findSearchByAt(cb.at) : listHistory().searches[cb.index ?? -1];
        await api.answerCallbackQuery(callbackId);
        if (entry) await startSearch(chatId, entry.q);
        else await api.sendMessage(chatId, "\u25C6 Recherche expir\xE9e.");
        return;
      }
      case "histdl":
        await api.answerCallbackQuery(callbackId);
        await showHistoryDl(chatId, chat, { at: cb.at, index: cb.index }, 0, messageId);
        return;
      case "histdlpage":
        await api.answerCallbackQuery(callbackId);
        await showHistoryDl(chatId, chat, { at: cb.at, index: cb.index }, cb.page, messageId);
        return;
      case "histdel": {
        const removed = cb.at != null && cb.tab ? deleteHistoryByAt(cb.tab, cb.at) : deleteHistoryItem(chat.histTab ?? "view", cb.index ?? -1);
        await api.answerCallbackQuery(callbackId, removed ? "Supprim\xE9" : "D\xE9j\xE0 supprim\xE9");
        await showHistory(chatId, chat, chat.histTab ?? "view", messageId);
        return;
      }
      case "histclear":
        await api.answerCallbackQuery(callbackId);
        await showHistory(chatId, chat, chat.histTab ?? "view", messageId, true);
        return;
      case "histclear!": {
        const cleared = clearHistoryOf(chatId);
        const total = cleared.views + cleared.searches + cleared.downloads;
        await api.answerCallbackQuery(callbackId, total > 0 ? `${total} entr\xE9e(s) effac\xE9e(s)` : "Rien \xE0 effacer");
        await showHistory(chatId, chat, "view", messageId);
        return;
      }
      case "profile":
        await api.answerCallbackQuery(callbackId);
        await showProfile(chatId, chat, messageId);
        return;
      case "watchmenu":
        await api.answerCallbackQuery(callbackId);
        await showWatchlist(chatId, chat, messageId);
        return;
      case "dlretry": {
        const retry = chat.retryFailed;
        if (!retry || retry.episodes.length === 0) {
          await api.answerCallbackQuery(callbackId, "Plus rien \xE0 relancer");
          return;
        }
        await api.answerCallbackQuery(callbackId, `Relance de ${retry.episodes.length} \xE9pisode(s)\u2026`);
        chat.selected = new Set(retry.episodes);
        chat.retryFailed = void 0;
        await startBatch(chatId, chat, retry.quality, void 0, fromId);
        return;
      }
      case "userlist":
      case "userpage":
        if (!isAdmin(fromId)) {
          await api.answerCallbackQuery(callbackId, "\u26D4 R\xE9serv\xE9 aux administrateurs");
          return;
        }
        await api.answerCallbackQuery(callbackId);
        await showUserList(chatId, chat, cb.scope === "userpage" ? cb.page : 0, messageId);
        return;
      case "userstats":
        if (!isAdmin(fromId)) {
          await api.answerCallbackQuery(callbackId, "\u26D4 R\xE9serv\xE9 aux administrateurs");
          return;
        }
        await api.answerCallbackQuery(callbackId);
        await showAdminStats(chatId, chat, messageId);
        return;
      case "flgo":
        await api.answerCallbackQuery(callbackId, "\u23F3 G\xE9n\xE9ration des liens\u2026");
        await generateFileLinks(chatId, messageId, fromId, callbackId);
        return;
      case "flno":
        await api.answerCallbackQuery(callbackId, "Annul\xE9 \u2014 rien n'est conserv\xE9");
        await closeFileBasket(chatId, "\u2716\uFE0F Annul\xE9 \u2014 aucun fichier conserv\xE9.");
        return;
      case "cancel":
        sessions.delete(chatId);
        await api.editMessageText(chatId, messageId, "\u25C6 Ferm\xE9 \u2014 le nom d'un anim\xE9 suffit pour relancer.");
        return;
    }
  } catch (e) {
    log(`erreur flux : ${String(e?.message || e)}`);
    await api.answerCallbackQuery(callbackId, "Erreur \u2014 r\xE9essaie");
  }
  await api.answerCallbackQuery(callbackId);
}
var server = startBotServer({
  mediaPort: env.mediaPort,
  publicUrl: env.publicUrl,
  getTempDownload,
  touchTempDownload,
  getBatchManifest,
  recentJobs: nvRecentJobs,
  listTempRecords,
  log,
  // 9.57 : vignettes inline — servies par CE serveur (route publique /t/:id),
  // résolution+cache via thumbs.ts (registre rempli à la construction des
  // résultats inline).
  getThumb: (id) => getThumbBytes(id),
  getPosterMedia: (id) => getPosterMedia(id),
  // 9.54 : annonces du dashboard — envoi via l'API Telegram de CE bot
  // (api.sendMessage). Le texte est déjà assemblé/échappé par le superviseur ;
  // ici on retourne juste {ok, error} pour la réponse interne.
  sendAnnouncement: async (chatId, text) => {
    try {
      await api.sendMessage(chatId, text);
      return { ok: true };
    } catch (err) {
      return { ok: false, error: String(err?.message || err).slice(0, 200) };
    }
  },
  // 9.53 : User Manager — les actions passent par le serveur interne
  // (127.0.0.1), proxifié par le SUPERVISEUR derrière SA session owner.
  // Toutes les vérifications de rôle/propriétaire sont refaites ICI.
  userManager: {
    listUsers: () => {
      const records = listTempRecords();
      return userViews(env.ownerId, subAdminIds).map((u) => {
        const mine = records.filter((r) => r.ownerTgId === u.tgId);
        return {
          ...u,
          favorites: countFavoritesOf(u.tgId),
          watch: countWatchOf(u.tgId),
          tempFiles: {
            count: mine.length,
            mb: Math.round(mine.reduce((acc, r) => acc + (r.sizeMB || 0), 0) * 10) / 10,
            active: mine.filter((r) => jobIsActive(r.jobId)).length
          }
        };
      });
    },
    ban: (tgId, kind, minutes, reason) => {
      const until = kind === "temp" && minutes ? Date.now() + minutes * 6e4 : void 0;
      return banUser(tgId, { kind, since: Date.now(), ...until ? { until } : {}, ...reason ? { reason } : {}, by: Number(env.ownerId) || void 0 }, [env.ownerId]);
    },
    unban: (tgId) => unbanUser(tgId, [env.ownerId]),
    subadmin: (tgId, on) => setSubAdmin(tgId, on),
    wipe: (tgId) => {
      const result = wipeUserPersonalData(tgId, [env.ownerId], {
        removeFavoritesOf,
        removeWatchOf,
        wipeHistoryOf
      });
      sessions.delete(tgId);
      return { ok: true, report: result };
    }
  }
});
var stopping = false;
process.on("uncaughtException", (err) => {
  log(`erreur non captur\xE9e (ignor\xE9e, le bot continue) : ${err?.message || err}`);
});
process.on("unhandledRejection", (reason) => {
  log(`rejet non g\xE9r\xE9 (ignor\xE9, le bot continue) : ${String(reason)}`);
});
process.on("SIGTERM", () => {
  if (stopping) return;
  stopping = true;
  log("arr\xEAt demand\xE9 (SIGTERM)");
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3e3).unref();
});
async function connectForever() {
  let delay = 3e3;
  while (!stopping) {
    let me = null;
    let reason = "r\xE9seau injoignable";
    try {
      me = await api.getMe();
    } catch (e) {
      if (e instanceof TelegramError) {
        if (e.httpStatus === 401 || e.httpStatus === 404) {
          reason = `jeton REJET\xC9 (HTTP ${e.httpStatus}) \u2014 v\xE9rifie NV_TELEGRAM_TOKEN dans ${nvEnvFile()} (nv env)`;
        } else if (e.httpStatus === 429) {
          reason = `flood Telegram \u2014 ${e.message}`;
        } else {
          reason = `HTTP ${e.httpStatus} \u2014 ${String(e.message).slice(0, 80)}`;
        }
      } else {
        reason = String(e?.message || e).slice(0, 80);
      }
    }
    if (me) {
      botUsername = me.username ?? "";
      log(
        `bot Telegram connect\xE9 : @${botUsername || "?"} (owner ${env.ownerId} \xB7 ${subAdminIds.length} sous-admin(s) \xB7 acc\xE8s public, bannis refus\xE9s)`
      );
      return;
    }
    log(`getMe indisponible : ${reason} \u2014 nouvel essai dans ${Math.round(delay / 1e3)} s`);
    await new Promise((r) => setTimeout(r, delay));
    delay = Math.min(delay * 2, 6e4);
  }
}
async function main() {
  await connectForever();
  log(`mode lien : ${env.publicUrl ? env.publicUrl : "envoi direct seul (< 45 Mo)"}`);
  await api.setMyCommands(BOT_COMMANDS);
  log(`commandes enregistr\xE9es (${BOT_COMMANDS.length})`);
  runGuarded("pr\xE9chauffage catalogue", async () => {
    const n = await warmSamaCatalog();
    if (n > 0) log(`catalogue pr\xEAt : ${n} fiches (sitemap)`);
  });
  setTimeout(() => void watchlistTick(), WATCH_FIRST_TICK_MS).unref();
  setInterval(() => void watchlistTick(), WATCH_TICK_MS);
  log(`suivis : ${listWatch().length} anim\xE9(s) sous surveillance (v\xE9rification toutes les ${Math.round(WATCH_TICK_MS / 6e4)} min${env.watchTz ? ` \xB7 fuseau ${env.watchTz}` : ""})`);
  let pollFails = 0;
  while (!stopping) {
    let updates = null;
    try {
      updates = await api.pollUpdates(25);
    } catch (e) {
      updates = null;
      pollFails += 1;
      const delay = nextPollDelayMs(pollFails);
      if (pollFails === 1 || pollFails % 10 === 0) {
        log(`getUpdates \xE9chec n\xB0${pollFails} \u2014 ${truncate(String(e?.message || e), 90)} (pause ${Math.round(delay / 1e3)} s)`);
      }
      await new Promise((r) => setTimeout(r, delay));
      continue;
    }
    if (pollFails > 0) {
      log(`getUpdates r\xE9tabli apr\xE8s ${pollFails} \xE9chec(s) cons\xE9cutif(s)`);
      pollFails = 0;
    }
    for (const update of updates) {
      dispatchUpdate(update);
    }
  }
}
var chatTaskChains = /* @__PURE__ */ new Map();
var chatPendingCount = /* @__PURE__ */ new Map();
var MAX_CHAT_PENDING = 40;
function runGuarded(label, task) {
  void (async () => {
    try {
      await task();
    } catch (e) {
      log(`erreur ${label} : ${String(e?.message || e)}`);
    }
  })();
}
function enqueueChatTask(chatId, task) {
  const pending = chatPendingCount.get(chatId) ?? 0;
  if (pending >= MAX_CHAT_PENDING) {
    log(`file ${chatId} satur\xE9e (${pending} en attente) \u2014 update abandonn\xE9`);
    return;
  }
  chatPendingCount.set(chatId, pending + 1);
  const prev = chatTaskChains.get(chatId) ?? Promise.resolve();
  const run = async () => {
    try {
      await task();
    } catch (e) {
      log(`erreur update : ${String(e?.message || e)}`);
    } finally {
      const rest = Math.max(0, (chatPendingCount.get(chatId) ?? 1) - 1);
      if (rest === 0) chatPendingCount.delete(chatId);
      else chatPendingCount.set(chatId, rest);
    }
  };
  const next = prev.then(run, run);
  chatTaskChains.set(chatId, next);
  void next.then(() => {
    if (chatTaskChains.get(chatId) === next) chatTaskChains.delete(chatId);
  });
}
var lastLaunchTap = /* @__PURE__ */ new Map();
function isDuplicateLaunch(chatId, data) {
  const now = Date.now();
  const last = lastLaunchTap.get(chatId);
  lastLaunchTap.set(chatId, { data, at: now });
  if (lastLaunchTap.size > 64) {
    const oldest = lastLaunchTap.keys().next().value;
    if (oldest !== void 0) lastLaunchTap.delete(oldest);
  }
  return Boolean(last && last.data === data && now - last.at < 1200);
}
var bannedSeen = 0;
var bannedLastLogAt = 0;
function dispatchUpdate(update) {
  refreshEnv();
  if (update.inline_query) {
    const q = update.inline_query;
    runGuarded(
      "inline",
      () => handleInlineQuery(q.id, q.from?.id ?? 0, q.query ?? "", q.offset ?? "")
    );
    return;
  }
  const from = update.message?.from ?? update.callback_query?.from;
  const fromId = from?.id;
  const chatId = update.message?.chat?.id ?? update.callback_query?.message?.chat?.id;
  if (fromId == null || chatId == null) return;
  const ban = isUserBanned(fromId, Date.now());
  if (ban) {
    bannedSeen += 1;
    const now = Date.now();
    if (now - bannedLastLogAt > 6e4) {
      const remaining = ban.until ? ` \u2014 expire ${new Date(ban.until).toISOString()}` : " \u2014 permanent";
      log(`refus\xE9 : ${bannedSeen} update(s) d'utilisateur(s) banni(s) en 60 s${remaining}`);
      bannedSeen = 0;
      bannedLastLogAt = now;
    }
    return;
  }
  touchUser(from ?? { id: fromId });
  if (update.callback_query?.data) {
    const cb = update.callback_query;
    const data = cb.data || "";
    const decoded = decodeCb(data);
    if (decoded && (decoded.scope === "dl" || decoded.scope === "dlretry") && isDuplicateLaunch(chatId, data)) {
      void api.answerCallbackQuery(cb.id);
      return;
    }
    enqueueChatTask(
      chatId,
      () => handleCallback(chatId, cb.message?.message_id ?? 0, data, cb.id, fromId)
    );
    return;
  }
  if (update.message?.text) {
    enqueueChatTask(chatId, () => handleMessage(chatId, update.message.text, fromId));
    return;
  }
  if (update.message && update.message.chat?.type === "private" && !from?.is_bot) {
    const msg = update.message;
    enqueueChatTask(chatId, () => handleIncomingFile(chatId, msg, fromId));
  }
}
void main();
// Annotate the CommonJS export names for ESM import in node:
0 && (module.exports = {
  setSubAdmin
});
//# sourceMappingURL=nv-bot.cjs.map
