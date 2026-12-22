// Shared by the Apple link scripts: the cached, spaced iTunes Search API client and name normalization.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawnSync } from "node:child_process";

// Node's fetch ignores proxy variables unless told to at startup, so re-run the calling script with that set.
if ((process.env.HTTPS_PROXY || process.env.https_proxy) && !process.env.NODE_USE_ENV_PROXY) {
  const r = spawnSync(process.execPath, ["--no-warnings", ...process.argv.slice(1)], { stdio: "inherit", env: { ...process.env, NODE_USE_ENV_PROXY: "1" } });
  process.exit(r.status ?? 1);
}

const cacheDir = process.env.APPLE_CACHE_DIR || path.join(os.tmpdir(), "metal-apple-cache");
fs.mkdirSync(cacheDir, { recursive: true });

const SPACING_MS = 3200;
let last = 0;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export async function get(endpoint, params) {
  const qs = new URLSearchParams(params).toString();
  const file = path.join(cacheDir, crypto.createHash("sha1").update(endpoint === "search" ? qs : endpoint + qs).digest("hex") + ".json");
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, "utf8")).results ?? [];
  for (let attempt = 0; attempt < 8; attempt++) {
    const wait = last + SPACING_MS - Date.now();
    if (wait > 0) await sleep(wait);
    try {
      const res = await fetch(`https://itunes.apple.com/${endpoint}?${qs}`, { headers: { "User-Agent": "metal-timeline-build/1.0 (static site link index)", Accept: "application/json" } });
      last = Date.now();
      if (res.status === 403 || res.status === 429 || res.status >= 500) { await sleep(Math.min(120000, 20000 * 2 ** attempt)); continue; }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      fs.writeFileSync(file, JSON.stringify(json));
      return json.results ?? [];
    } catch (e) { last = Date.now(); await sleep(5000 * (attempt + 1)); }
  }
  throw new Error(`giving up on ${endpoint}?${qs}`);
}

// ---------- normalization ----------
const strip = (s) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase();
const EDITION = /\s*[\(\[][^\)\]]*(remaster|deluxe|expanded|edition|bonus|version|anniversary|reissue|mono|stereo|explicit|original|mix)[^\)\]]*[\)\]]/gi;
export function normTitle(t) {
  let s = strip(t).replace(/\s+-\s+(ep|single)\s*$/i, "").replace(EDITION, "");
  s = s.replace(/&/g, " and ").replace(/['’`.]/g, "").replace(/[^a-z0-9]+/g, " ").trim();
  s = s.replace(/\bpt\b/g, "part").replace(/\bpart (i{1,3})\b/g, (m, r) => `part ${r.length}`);
  return s;
}
export const normArtist = (a) => strip(a).replace(/&/g, "and").replace(/^the\s+/, "").replace(/[^a-z0-9]+/g, "");
const ARTIST_ALIASES = {
  "the-stooges": ["stooges", "iggyandthestooges"], "sod": ["stormtroopersofdeath", "sod"], dri: ["dri", "dirtyrottenimbeciles"], gbh: ["gbh", "chargedgbh"],
  "jimi-hendrix": ["jimihendrix", "jimihendrixexperience"], rainbow: ["rainbow", "ritchieblackmoresrainbow"],
  "ac-dc": ["acdc"], "motley-crue": ["motleycrue"], motorhead: ["motorhead"], "ozzy-osbourne": ["ozzyosbourne"],
  "guns-n-roses": ["gunsnroses", "gunsandroses"], "blue-oyster-cult": ["blueoystercult"], "alice-cooper": ["alicecooper"],
};
export const artistKeys = (a) => new Set([normArtist(a.name), ...(ARTIST_ALIASES[a.id] ?? [])]);
