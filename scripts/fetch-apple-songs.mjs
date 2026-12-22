// Adds the `songs` map (direct Apple Music track URLs) to data/links.json for the song playlists.
// Usage: node scripts/fetch-apple-songs.mjs [--missing] [--report path]   (--missing keeps existing links, only looks up new songs)
//   (APPLE_CACHE_DIR sets the cache directory)
// Only confident matches are written; anything else gets no entry (the site falls back to search). Never guesses.
// Run generate-data.mjs first; the `apple` album map is preserved.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { get, normTitle, normArtist, artistKeys } from "./apple-client.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readJson = (f) => JSON.parse(fs.readFileSync(path.join(root, f), "utf8"));
const releases = new Map(readJson("data/releases.json").map((r) => [r.id, r]));
const songs = new Map(readJson("data/playlists.json").filter((p) => p.kind === "songs").flatMap((p) => p.items).map((s) => [s.songId, s]));
const linksFile = path.join(root, "data/links.json");
const links = fs.existsSync(linksFile) ? readJson("data/links.json") : {};
const previous = links.songs ?? {};
const fixed = readJson("scripts/apple-overrides.json").songs ?? {}; // hand-checked URLs for songs Apple's API does not list
const reportArg = process.argv.indexOf("--report");
const reportPath = reportArg > 0 ? process.argv[reportArg + 1] : null;
const onlyMissing = process.argv.includes("--missing");

// Apple marks variants in parentheses, brackets or after " - ". Only those parts are inspected, so that
// a title or album such as "Long Live Rock 'n' Roll" is not mistaken for a live take.
const extras = (name) => (name.match(/[\(\[][^\)\]]*[\)\]]|\s-\s.*$/g) || []).join(" ");
const VARIANT = /\b(live|demos?|bbc|re-?mix(ed)?|mix|instrumental|re-?record(ed|ing)?|karaoke|alternate|rehearsal|sessions?|acoustic)\b/i;
const REMASTER = /\s*([\(\[][^\)\]]*remaster[^\)\]]*[\)\]]|-\s[^-]*remaster.*$)/gi;
const sameTitle = (t, s) => normTitle(t.trackName.replace(REMASTER, "")) === normTitle(s.song);
const usable = (t) => t.wrapperType === "track" && t.kind === "song" && t.isStreamable && !VARIANT.test(extras(t.trackName));
const annotated = (t) => (extras(t.trackName.replace(REMASTER, "")) ? 1 : 0); // plain studio title first
const position = (a, b) => annotated(a) - annotated(b) || a.discNumber - b.discNumber || a.trackNumber - b.trackNumber;

async function match(s) {
  const rel = s.releaseId ? releases.get(s.releaseId) : null;
  const keys = artistKeys({ id: rel?.artistId, name: s.artist });
  const byArtist = (t) => keys.has(normArtist(t.artistName));
  const albumId = rel && links.apple?.[rel.id]?.match(/\/(\d+)$/)?.[1];
  if (albumId) {
    const tracks = await get("lookup", { id: albumId, entity: "song", country: "US", limit: "200" });
    const hit = tracks.filter((t) => usable(t) && byArtist(t) && sameTitle(t, s)).sort(position)[0];
    if (hit) return { hit, via: "album" };
  }
  // No album link, or the album on Apple lacks the track: exact artist and title only.
  const found = (await get("search", { term: `${s.artist} ${s.song}`, entity: "song", country: "US", limit: "50" }))
    .filter((t) => usable(t) && byArtist(t) && sameTitle(t, s) && !/\b(karaoke|tribute|bbc|live (at|in|from))\b|[\(\[]live\b/i.test(t.collectionName));
  const rank = (t) => [normTitle(t.collectionName) === normTitle(s.album) ? 0 : 1, Math.abs(+String(t.releaseDate).slice(0, 4) - s.year) <= 1 ? 0 : 1];
  const hit = found.sort((a, b) => rank(a)[0] - rank(b)[0] || rank(a)[1] - rank(b)[1] || position(a, b))[0];
  // Neither our album nor our year: too likely to be a later re-recording.
  if (!hit || rank(hit).every(Boolean)) return { hit: null, via: "search" };
  return { hit, via: "search" };
}

const trackUrl = (t) => `${t.trackViewUrl.replace(/[?#].*$/, "")}?i=${t.trackId}`;
const length = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, "0")}`;
const out = {}, report = [];
for (const [id, s] of songs) {
  const ours = `${s.artist} - ${s.song} (${s.album}, ${s.year})`;
  if (fixed[id]) { out[id] = fixed[id]; console.log(`${ours} => ${out[id]} [override]`); continue; }
  if (onlyMissing && previous[id]) { out[id] = previous[id]; continue; }
  const { hit, via } = await match(s);
  const entry = { id, ours, via, previous: previous[id] ?? null };
  if (hit) {
    out[id] = trackUrl(hit);
    Object.assign(entry, { apple: `${hit.artistName} - ${hit.trackName}`, album: hit.collectionName, year: String(hit.releaseDate).slice(0, 4), length: length(hit.trackTimeMillis), url: out[id] });
    console.log(`${ours} => ${entry.apple} | ${entry.album} | ${entry.year} | ${entry.length} | ${entry.url} [${via}]`);
  } else console.log(`${ours} => NO MATCH`);
  report.push(entry);
}

fs.writeFileSync(linksFile, JSON.stringify({ generated: new Date().toISOString().slice(0, 10), apple: links.apple ?? {}, songs: out }, null, 2) + "\n");
if (reportPath) fs.writeFileSync(reportPath, JSON.stringify(report, null, 1));
console.log(`matched ${Object.keys(out).length}/${songs.size}`);
console.log("unmatched: " + [...songs.keys()].filter((id) => !out[id]).join(", "));
