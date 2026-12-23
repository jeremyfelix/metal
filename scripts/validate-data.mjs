// Validates data/*.json against data/source/albums.tsv. Exit 0 on success.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const errs = [];
const err = (m) => errs.push(m);
const load = (f) => {
  try { return JSON.parse(fs.readFileSync(path.join(root, "data", f), "utf8")); }
  catch (e) { err(`${f}: invalid JSON (${e.message})`); return []; }
};
const artists = load("artists.json"), releases = load("releases.json"), events = load("events.json");

const GENRES = ["proto", "punk", "hard-rock", "heavy-metal", "doom", "nwobhm", "thrash", "death", "extreme"];
const TYPES = ["album", "ep", "demo", "live", "compilation"];
const CATS = ["formation", "lineup", "concert", "death", "scene", "industry", "release", "world"];
const PRECS = ["day", "month", "year"];
const ID = /^[a-z0-9]+(-[a-z0-9]+)*$/;

const unique = (rows, what) => {
  const s = new Set();
  for (const r of rows) { if (s.has(r.id)) err(`${what}: duplicate id ${r.id}`); s.add(r.id); if (!ID.test(r.id)) err(`${what}: bad id ${r.id}`); }
};
unique(artists, "artists"); unique(releases, "releases"); unique(events, "events");
const artistIds = new Set(artists.map((a) => a.id));

const dateOk = (d, prec) => {
  if (typeof d !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(d)) return false;
  const [y, m, dd] = d.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, dd));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== dd) return false;
  if (prec === "month") return dd === 1;
  if (prec === "year") return dd === 1 && m === 1;
  return true;
};
const formedOk = (s) => typeof s === "string" && /^\d{4}(-\d{2}(-\d{2})?)?$/.test(s);

for (const a of artists) {
  for (const k of ["id", "name", "origin", "country", "formed", "genre", "blurb"]) if (!a[k]) err(`artist ${a.id}: missing ${k}`);
  if (!/^[A-Z]{2}$/.test(a.country || "")) err(`artist ${a.id}: bad country`);
  if (!GENRES.includes(a.genre)) err(`artist ${a.id}: bad genre ${a.genre}`);
  if (!formedOk(a.formed)) err(`artist ${a.id}: bad formed ${a.formed}`);
  if (a.ended !== null && !formedOk(String(a.ended))) err(`artist ${a.id}: bad ended`);
  if (a.laneFrom !== undefined && !formedOk(a.laneFrom)) err(`artist ${a.id}: bad laneFrom`);
  if (typeof a.inList !== "boolean") err(`artist ${a.id}: inList must be boolean`);
  if (typeof a.wiki !== "string" || !a.wiki.trim()) err(`artist ${a.id}: wiki must be a non-empty string`);
}
for (const a of artists) {
  const has = releases.some((r) => r.artistId === a.id && r.inList === true);
  if (a.inList !== has) err(`artist ${a.id}: inList=${a.inList} but ${has ? "has" : "has no"} inList releases`);
}

for (const r of releases) {
  if (!artistIds.has(r.artistId)) err(`release ${r.id}: unknown artistId ${r.artistId}`);
  if (!TYPES.includes(r.type)) err(`release ${r.id}: bad type`);
  if (!PRECS.includes(r.datePrecision)) err(`release ${r.id}: bad precision`);
  if (!dateOk(r.date, r.datePrecision)) err(`release ${r.id}: date ${r.date} invalid for precision ${r.datePrecision}`);
  if (typeof r.landmark !== "boolean") err(`release ${r.id}: landmark must be boolean`);
  if (r.landmark && !r.note) err(`release ${r.id}: landmark needs note`);
  if (typeof r.inList !== "boolean") err(`release ${r.id}: inList must be boolean`);
  if (r.inList === false && r.listTitle !== null) err(`release ${r.id}: added releases need listTitle null`);
  if (r.inList === true && !r.listTitle) err(`release ${r.id}: inList releases need listTitle`);
  if (!(r.wiki === null || (typeof r.wiki === "string" && r.wiki.trim()))) err(`release ${r.id}: wiki must be string or null`);
  if (r.inList === false && !r.note) err(`release ${r.id}: added releases should have a note`);
  if (!r.title) err(`release ${r.id}: missing title`);
}
for (let i = 1; i < releases.length; i++) if (releases[i].date < releases[i - 1].date) err(`releases not sorted at ${releases[i].id}`);

const lines = fs.readFileSync(path.join(root, "data/source/albums.tsv"), "utf8").split(/\r?\n/).filter(Boolean).slice(1);
const listed = releases.filter((r) => r.inList === true);
if (lines.length !== listed.length) err(`TSV has ${lines.length} rows but releases.json has ${listed.length} inList releases`);
const used = new Set();
for (const line of lines) {
  const [title, , date] = line.split("\t");
  const hits = listed.filter((r) => r.listTitle === title);
  if (hits.length !== 1) { err(`TSV row "${title}" maps to ${hits.length} releases`); continue; }
  if (used.has(hits[0].id)) err(`release ${hits[0].id} matched twice`);
  used.add(hits[0].id);
  if (date) { if (hits[0].date !== date) err(`"${title}": date ${hits[0].date} != TSV ${date}`); }
}

for (const e of events) {
  if (!CATS.includes(e.category)) err(`event ${e.id}: bad category`);
  if (!PRECS.includes(e.datePrecision)) err(`event ${e.id}: bad precision`);
  if (!dateOk(e.date, e.datePrecision)) err(`event ${e.id}: date ${e.date} invalid for precision ${e.datePrecision}`);
  if (![1, 2, 3].includes(e.importance)) err(`event ${e.id}: bad importance`);
  if (!Array.isArray(e.artistIds)) err(`event ${e.id}: artistIds must be array`);
  else for (const id of e.artistIds) if (!artistIds.has(id)) err(`event ${e.id}: unknown artist ${id}`);
  if (!e.title || !e.description) err(`event ${e.id}: missing title/description`);
}
for (let i = 1; i < events.length; i++) if (events[i].date < events[i - 1].date) err(`events not sorted at ${events[i].id}`);

// images.json (optional until generated)
const imgPath = path.join(root, "data/images.json");
let imgCounts = "", imgSongs = [];
if (fs.existsSync(imgPath)) {
  let img = null;
  try { img = JSON.parse(fs.readFileSync(imgPath, "utf8")); } catch (e) { err(`images.json: invalid JSON (${e.message})`); }
  if (img) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(img.generated || "")) err("images.json: bad generated date");
    const HOST = /^https:\/\/(upload|thumb)\.wikimedia\.org\//;
    const WIKI = /^https:\/\/en\.wikipedia\.org\/wiki\//;
    const relIds = new Set(releases.map((r) => r.id));
    for (const [id, v] of Object.entries(img.artists || {})) {
      if (!artistIds.has(id)) err(`images.json: unknown artist ${id}`);
      if (!HOST.test(v.src || "")) err(`images.json artist ${id}: bad src`);
      if (!(v.width > 0 && v.height > 0)) err(`images.json artist ${id}: bad size`);
      if (!WIKI.test(v.page || "")) err(`images.json artist ${id}: bad page`);
      if (!/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/.test(v.file || "")) err(`images.json artist ${id}: bad file`);
      if (!v.credit || v.credit.length > 120) err(`images.json artist ${id}: bad credit`);
      if (!v.license) err(`images.json artist ${id}: missing license`);
      if (!(v.licenseUrl === null || /^https?:\/\//.test(v.licenseUrl))) err(`images.json artist ${id}: bad licenseUrl`);
    }
    for (const [id, v] of Object.entries(img.releases || {})) {
      if (!relIds.has(id)) err(`images.json: unknown release ${id}`);
      if (!HOST.test(v.src || "")) err(`images.json release ${id}: bad src`);
      if (!(v.width > 0 && v.height > 0)) err(`images.json release ${id}: bad size`);
      if (!WIKI.test(v.page || "")) err(`images.json release ${id}: bad page`);
    }
    for (const [id, v] of Object.entries(img.songs || {})) { // covers for playlist songs whose album is not on the timeline
      if (!HOST.test(v.src || "")) err(`images.json song ${id}: bad src`);
      if (!(v.width > 0 && v.height > 0)) err(`images.json song ${id}: bad size`);
      if (!WIKI.test(v.page || "")) err(`images.json song ${id}: bad page`);
    }
    imgSongs = Object.keys(img.songs || {});
    imgCounts = `, images: ${Object.keys(img.artists || {}).length} artists / ${Object.keys(img.releases || {}).length} releases / ${imgSongs.length} songs`;
  }
}

// links.json (optional)
const linksPath = path.join(root, "data/links.json");
let linkCounts = "";
if (fs.existsSync(linksPath)) {
  let lk = null;
  try { lk = JSON.parse(fs.readFileSync(linksPath, "utf8")); } catch (e) { err(`links.json: invalid JSON (${e.message})`); }
  if (lk) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(lk.generated || "")) err("links.json: bad generated date");
    const ids = new Set(releases.map((r) => r.id));
    for (const [id, u] of Object.entries(lk.apple || {})) {
      if (!ids.has(id)) err(`links.json: unknown release ${id}`);
      if (!/^https:\/\/music\.apple\.com\/us\/album\/[^?#]+\/\d+$/.test(u)) err(`links.json: bad Apple URL for ${id}: ${u}`);
    }
    linkCounts = `, apple links ${Object.keys(lk.apple || {}).length}`;
  }
}

// playlists.json
const plPath = path.join(root, "data/playlists.json");
let plCounts = "";
if (!fs.existsSync(plPath)) err("playlists.json is missing");
else {
  let pls = [];
  try { pls = JSON.parse(fs.readFileSync(plPath, "utf8")); } catch (e) { err(`playlists.json: invalid JSON (${e.message})`); }
  if (!Array.isArray(pls)) { err("playlists.json: must be an array"); pls = []; }
  unique(pls, "playlists");
  const relById = new Map(releases.map((r) => [r.id, r]));
  const songIds = new Set();
  const APPLE_PL = /^https:\/\/music\.apple\.com\/[a-z]{2}\/playlist\/[^?#]+\/pl\.[A-Za-z0-9.-]+$/;
  const checkSongs = (p) => {
    if (!(p.appleUrl === null || APPLE_PL.test(p.appleUrl))) err(`playlist ${p.id}: bad appleUrl ${p.appleUrl}`);
    const seen = new Set();
    for (const it of p.items) {
      for (const k of ["songId", "song", "artist", "album", "note"]) if (typeof it[k] !== "string" || !it[k].trim()) err(`playlist ${p.id}: ${it.songId}: empty ${k}`);
      if (!(Number.isInteger(it.year) && it.year >= 1960 && it.year <= 1996)) err(`playlist ${p.id}: ${it.songId}: bad year ${it.year}`);
      if (!(it.releaseId === null || relById.has(it.releaseId))) err(`playlist ${p.id}: unknown release ${it.releaseId}`);
      if (seen.has(it.songId)) err(`playlist ${p.id}: duplicate song ${it.songId}`);
      seen.add(it.songId); songIds.add(it.songId);
    }
  };
  for (const p of pls) {
    if (!p.title || !p.description) err(`playlist ${p.id}: missing title/description`);
    if (!Array.isArray(p.items) || p.items.length < 1) { err(`playlist ${p.id}: needs 1+ items`); continue; }
    if (p.kind !== undefined && p.kind !== "songs") err(`playlist ${p.id}: unknown kind ${p.kind}`);
    if (p.kind === "songs") { checkSongs(p); continue; }
    const seen = new Set();
    for (const it of p.items) {
      if (!relById.has(it.releaseId)) err(`playlist ${p.id}: unknown release ${it.releaseId}`);
      if (seen.has(it.releaseId)) err(`playlist ${p.id}: duplicate release ${it.releaseId}`);
      seen.add(it.releaseId);
      if (!(it.note === null || (typeof it.note === "string" && it.note.trim()))) err(`playlist ${p.id}: bad note for ${it.releaseId}`);
    }
  }
  for (const id of imgSongs) if (!songIds.has(id)) err(`images.json: unknown song ${id}`);
  // links.json `songs` (optional): exact Apple Music track URLs, keyed by songId
  if (fs.existsSync(linksPath)) {
    let songs = {};
    try { songs = JSON.parse(fs.readFileSync(linksPath, "utf8")).songs ?? {}; } catch { /* reported above */ }
    for (const [id, u] of Object.entries(songs)) {
      if (!songIds.has(id)) err(`links.json: unknown song ${id}`);
      if (!/^https:\/\/music\.apple\.com\/us\/album\/[^?#]+\/\d+\?i=\d+$/.test(u)) err(`links.json: bad Apple song URL for ${id}: ${u}`);
    }
    linkCounts += `, song links ${Object.keys(songs).length}`;
  }
  plCounts = `, playlists ${pls.length} (${pls.map((p) => p.items.length).join("/")} items)`;
}

const lm = releases.filter((r) => r.landmark).length;
const i3 = events.filter((e) => e.importance === 3).length;
const rel = events.filter((e) => e.category === "release").length;
if (lm > releases.length * 0.2) err(`too many landmarks (${lm} of ${releases.length}, max 20%)`);
if (rel > 20) err(`too many release-category events (${rel})`);
console.log(`artists ${artists.length}, releases ${releases.length} (${listed.length} listed, landmarks ${lm}), events ${events.length} (importance 3: ${i3}, release-category: ${rel})${imgCounts}${plCounts}${linkCounts}`);
if (errs.length) { console.error(errs.join("\n")); console.error(`FAILED: ${errs.length} problem(s)`); process.exit(1); }
import { spawnSync } from "node:child_process";
const us = spawnSync(process.execPath, [path.join(root, "scripts/check-us-english.mjs")], { encoding: "utf8" });
process.stdout.write(us.stdout || "");
if (us.status !== 0) { process.stderr.write(us.stderr || ""); console.error("FAILED: US English check"); process.exit(1); }
console.log("OK");
