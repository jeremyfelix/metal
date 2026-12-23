// Builds data/links.json (direct Apple Music album URLs) from Apple's public iTunes Search API.
// Usage: node scripts/fetch-apple-links.mjs [--missing] [--report path]   (--missing keeps existing links, only looks up new releases)
//   (APPLE_CACHE_DIR sets the cache directory)
// The `songs` map (fetch-apple-songs.mjs) is preserved.
// Only confident matches are written; anything else gets no entry (the site falls back to search). Never guesses.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { get, normTitle, normArtist, artistKeys } from "./apple-client.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (f) => JSON.parse(fs.readFileSync(path.join(root, f), "utf8"));
const artists = new Map(readJson("data/artists.json").map((a) => [a.id, a]));
const releases = readJson("data/releases.json");
const overrides = readJson("scripts/apple-overrides.json");
const reportArg = process.argv.indexOf("--report");
const reportPath = reportArg > 0 ? process.argv[reportArg + 1] : null;
const search = (term, limit = 10) => get("search", { term, entity: "album", country: "US", limit: String(limit) });
// title variants: "Killing Machine (US: Hell Bent for Leather)" -> both names; "Vol. 4" -> also "Black Sabbath Vol. 4"
function titleVariants(r, a) {
  const v = new Set([normTitle(r.title)]);
  const m = r.title.match(/^(.*?)\s*\((?:US:\s*)?([^)]*)\)\s*$/);
  if (m) { v.add(normTitle(m[1])); v.add(normTitle(m[2])); }
  if (/^[a-z]+(?:\s+[a-z]+)?\s+version$/.test(normTitle(r.title))) v.add(normTitle(r.title.replace(/\s*\(.*\)/, "")));
  // Australian / international High Voltage and T.N.T. keep their base names
  v.add(normTitle(r.title.replace(/\s*\((australian|international)[^)]*\)/i, "")));
  return [...v].filter(Boolean);
}
const artistPrefixed = (r, a) => normTitle(`${a.name} ${r.title}`); // exact match only (e.g. "Black Sabbath Vol. 4")
const BAD_WORDS = /\b(live|greatest hits|best of|collection|anthology|box set|essentials|karaoke|tribute|instrumental|demos?|sessions|bootleg|singles|rarities|b sides)\b/;

function evaluate(r, a, cand) {
  if (cand.collectionType !== "Album") return null;
  if (!artistKeys(a).has(normArtist(cand.artistName))) return null;
  const rawName = cand.collectionName;
  if (/\s-\s+single\s*$/i.test(rawName)) return null;
  const isEp = /\s-\s+ep\s*$/i.test(rawName);
  if (isEp && r.type !== "ep") return null;
  const name = normTitle(rawName);
  if (BAD_WORDS.test(name) && !BAD_WORDS.test(normTitle(r.title)) && r.type !== "live" && r.type !== "compilation") return null;
  const nameParts = rawName.split(/:\s+/).map(normTitle); // "The $5.98 E.P.: Garage Days Re-Revisited"
  let score = 0, exact = false;
  if (name === artistPrefixed(r, a)) { exact = true; score = 20; }
  else if (nameParts.length > 1 && nameParts.slice(1).some((p) => titleVariants(r, a).includes(p))) { exact = false; score = 15; }
  else for (const v of titleVariants(r, a)) {
    if (name === v) { exact = true; score = 20; break; }
    // spacing differences only: "Nothing Face" vs "Nothingface", "Pinups" vs "Pin Ups"
    if (name.replace(/ /g, "") === v.replace(/ /g, "")) { exact = true; score = Math.max(score, 18); }
    const [s, l] = name.length < v.length ? [name, v] : [v, name];
    if (s.length >= 12 && l.startsWith(s + " ")) score = Math.max(score, 8);
  }
  if (!score) return null;
  const edition = /[\(\[]/.test(rawName.replace(/\s-\s+ep\s*$/i, ""));
  if (!edition) score += 3; else if (/remaster/i.test(rawName)) score += 2;
  const y = +String(cand.releaseDate).slice(0, 4), ry = +r.date.slice(0, 4);
  const dy = Math.abs(y - ry);
  score += dy <= 1 ? 3 : dy <= 2 ? 1 : -4;
  if (cand.trackCount && cand.trackCount < 3 && r.type !== "ep") score -= 5;
  return { score, exact, dy, cand, id: cand.collectionId };
}
const cleanUrl = (u) => u.replace(/[?#].*$/, "");

// Full catalogue per artist via the lookup endpoint (the album search is sparse for some catalogues).
const catalogs = new Map();
async function artistCatalog(a) {
  if (catalogs.has(a.id)) return catalogs.get(a.id);
  const keys = artistKeys(a);
  const found = (await get("search", { term: a.name, entity: "musicArtist", country: "US", limit: "8" }))
    .filter((x) => keys.has(normArtist(x.artistName))).slice(0, 3);
  const all = [];
  for (const art of found) {
    const res = await get("lookup", { id: String(art.artistId), entity: "album", country: "US", limit: "200" });
    all.push(...res.filter((x) => x.wrapperType === "collection"));
  }
  catalogs.set(a.id, all);
  return all;
}
const artistScans = new Map();
async function scanArtist(a) {
  if (!artistScans.has(a.id)) artistScans.set(a.id, await search(a.name, 200));
  return artistScans.get(a.id);
}

const linksFile = path.join(root, "data/links.json");
const existing = fs.existsSync(linksFile) ? JSON.parse(fs.readFileSync(linksFile, "utf8")) : {};
const previous = existing.apple ?? {};
// Track-level check: albums whose tracks are all isStreamable=false show no playable songs in Apple Music,
// even though album-level fields look normal.
const streamCache = new Map();
async function streamInfo(collectionId) {
  const key = String(collectionId);
  if (!streamCache.has(key)) {
    const res = await get("lookup", { id: key, entity: "song", country: "US", limit: "200" });
    const tracks = res.filter((x) => x.wrapperType === "track");
    streamCache.set(key, { total: tracks.length, streamable: tracks.filter((t) => t.isStreamable).length });
  }
  return streamCache.get(key);
}
const mostlyStreamable = (i) => i.total > 0 && i.streamable * 2 >= i.total;
const idOfUrl = (u) => (u.match(/\/(\d+)$/) || [])[1];

const onlyMissing = process.argv.includes("--missing");
const links = {}, report = [];
let done = 0;
for (const r of releases) {
  done++;
  const a = artists.get(r.artistId);
  const entry = { id: r.id, ours: `${a.name} - ${r.title} (${r.date.slice(0, 4)})`, previous: previous[r.id] ?? null };
  if (onlyMissing && previous[r.id]) { links[r.id] = previous[r.id]; continue; }
  if (overrides.skip.includes(r.id)) { entry.result = "skipped (override)"; report.push(entry); continue; }
  if (overrides.url[r.id]) {
    links[r.id] = overrides.url[r.id]; entry.result = "override url"; entry.url = links[r.id];
    const id = idOfUrl(links[r.id]); if (id) { const i = await streamInfo(id); entry.streamable = `${i.streamable}/${i.total}`; entry.notStreamable = !mostlyStreamable(i); }
    report.push(entry); continue;
  }
  const pool = new Map(); let tried = [];
  const consider = (results) => {
    for (const c of results) {
      const e = evaluate(r, a, c);
      if (!e) continue;
      if (overrides.pick[r.id] && String(c.collectionId) !== String(overrides.pick[r.id])) continue;
      if (!pool.has(c.collectionId) || pool.get(c.collectionId).score < e.score) pool.set(c.collectionId, e);
    }
  };
  tried.push("catalog");
  consider(await artistCatalog(a));
  if (!pool.size) { tried.push("q1"); consider(await search(`${a.name} ${r.title}`.replace(/\s+/g, " "), 10)); }
  if (!pool.size && r.type !== "demo") { tried.push("title"); consider(await search(r.title, 25)); }
  if (!pool.size && r.type !== "demo") { tried.push("artist-scan"); consider(await scanArtist(a)); }
  const ranked = [...pool.values()].sort((x, y) => y.score - x.score);
  if (ranked.length) {
    const first = ranked[0];
    let chosen = null, chosenInfo = null, firstInfo = null;
    for (const cand of ranked.slice(0, 8)) {
      const info = await streamInfo(cand.cand.collectionId);
      if (cand === first) firstInfo = info;
      if (mostlyStreamable(info)) { chosen = cand; chosenInfo = info; break; }
      if (overrides.pick[r.id]) break;
    }
    const notStreamable = !chosen;
    if (!chosen) { chosen = first; chosenInfo = firstInfo; }
    const c = chosen.cand;
    links[r.id] = cleanUrl(c.collectionViewUrl);
    Object.assign(entry, { result: "match", apple: `${c.artistName} - ${c.collectionName} (${String(c.releaseDate).slice(0, 4)})`, exact: chosen.exact, yearDiff: chosen.dy, tracks: c.trackCount, url: links[r.id], tried: tried.join(","), streamable: `${chosenInfo.streamable}/${chosenInfo.total}`, notStreamable });
    if (chosen !== first) Object.assign(entry, { replacedBest: `${first.cand.collectionName} (${first.cand.collectionId}) streamable ${firstInfo.streamable}/${firstInfo.total}` });
  } else Object.assign(entry, { result: "no match", tried: tried.join(",") });
  report.push(entry);
  if (done % 25 === 0) console.log(`${done}/${releases.length} processed, ${Object.keys(links).length} matched`);
}

const sorted = Object.fromEntries(releases.filter((r) => links[r.id]).map((r) => [r.id, links[r.id]]));
// `songs` belongs to fetch-apple-songs.mjs: carry it over.
fs.writeFileSync(path.join(root, "data/links.json"), JSON.stringify({ generated: new Date().toISOString().slice(0, 10), apple: sorted, ...(existing.songs && { songs: existing.songs }) }, null, 2) + "\n");
if (reportPath) fs.writeFileSync(reportPath, JSON.stringify(report, null, 1));
const flagged = report.filter((e) => e.result === "match" && (!e.exact || e.yearDiff > 2));
console.log(`matched ${Object.keys(sorted).length}/${releases.length}; flagged (non-exact title or year diff > 2): ${flagged.length}`);
for (const e of flagged) console.log(`  FLAG ${e.id}: ${e.ours} -> ${e.apple} [exact=${e.exact}, dy=${e.yearDiff}]`);
const changed = report.filter((e) => e.url && e.previous && e.url !== e.previous);
console.log(`links changed vs previous run: ${changed.length}`);
for (const e of changed) console.log(`  CHANGED ${e.id}: ${e.previous} -> ${e.url} [${e.apple ?? "override"}; streamable ${e.streamable}]`);
const ns = report.filter((e) => e.notStreamable);
console.log(`not streamable: ${ns.length}`);
for (const e of ns) console.log(`  NOSTREAM ${e.id}: ${e.apple ?? e.url} [${e.streamable}]`);
console.log("unmatched: " + report.filter((e) => e.result === "no match").map((e) => e.id).join(", "));
