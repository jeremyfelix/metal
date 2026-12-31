// The swimlane timeline (SVG). Layout:
//   .tl-head  (fixed)   era strip + year axis                       -> <svg>
//                       events track                                -> <svg>
//   .tl-body  (scrolls vertically) genre headers + one lane / artist -> <svg>
// In short mode (a phone in landscape, see SHORT_MQ) the events <svg> is the first child of .tl-body
// and scrolls with the lanes; lane y values are relative to the lanes <svg>, so add `evOff` to scroll.
// All SVGs share one x-scale. Panning/zooming never rebuilds the DOM: each frame only updates
// `transform`s / a few attributes of existing nodes (see render()). The artist-name gutter lives
// outside the time-dependent coordinates, so it is "sticky" while panning.
import { DAY, YEAR, MONTH_NAMES, toDecimalYear, fromDecimalYear, formatDate } from './dates.js';
import { makeImg } from './images.js';
import { genreClass, genreMeta, catClass, catMeta, typeMeta, releasePath, eventPath, ERAS } from './meta.js';

const NS = 'http://www.w3.org/2000/svg';
const el = (tag, attrs, parent) => {
  const n = document.createElementNS(NS, tag);
  if (attrs) for (const k in attrs) n.setAttribute(k, attrs[k]);
  if (parent) parent.appendChild(n);
  return n;
};

// Geometry
const ERA_H = 20, AXIS_TOP = 22, AXIS_BOT = 46;
// Events track: one band per importance level. Crowded bands spill into extra sub-rows; once those are
// full, lower-importance events are hidden until you zoom in, and key events merge into count badges
// (see packEvents()). Capped, never unbounded.
const EV_LAYOUT = {
  // w = world events (outside music), kept on their own row above the music events
  wide: { head: 225, rows: { w: [64, 81], 3: [105, 124], 2: [146, 161, 176], 1: [197, 211] } },
  narrow: { head: 183, rows: { w: [64], 3: [86, 105], 2: [127, 142], 1: [164] } },
};
let HEAD_H = EV_LAYOUT.wide.head;
let EV_ROW_Y = EV_LAYOUT.wide.rows;
const EV_R = { 3: 8, 2: 6, 1: 4.4 };
const BADGE_R = 9;
const GROUP_H = 30, SUM_H = 30, LANE_H = 36, TOP_PAD = 4, BOTTOM_PAD = 20;
const MIN_SPAN = 100 * DAY;
export const SHORT_MQ = '(max-height: 520px) and (min-width: 560px)'; // same query as in the CSS
const EV_SEP = 2; // border under the events track when it sits in .tl-body

let measureCtx = null;
const widthCache = new Map();
function textWidth(text, font) {
  if (!measureCtx) measureCtx = document.createElement('canvas').getContext('2d');
  const key = font + '|' + text;
  let w = widthCache.get(key);
  if (w === undefined) { measureCtx.font = font; w = measureCtx.measureText(text).width; widthCache.set(key, w); }
  return w;
}
/** Fit a name into maxW px over at most two lines (truncating with an ellipsis). */
function fitLines(text, maxW, font) {
  if (textWidth(text, font) <= maxW) return [text];
  const words = text.split(/\s+/);
  let l1 = '';
  let i = 0;
  while (i < words.length && textWidth((l1 ? l1 + ' ' : '') + words[i], font) <= maxW) { l1 = (l1 ? l1 + ' ' : '') + words[i]; i++; }
  if (!l1) { l1 = words[0]; i = 1; }
  let l2 = words.slice(i).join(' ');
  const trunc = (s) => { if (textWidth(s, font) <= maxW) return s; while (s.length > 1 && textWidth(s + '…', font) > maxW) s = s.slice(0, -1); return s + '…'; };
  return l2 ? [trunc(l1), trunc(l2)] : [trunc(l1)];
}

export function createTimeline({ root, model, getState, filter, tooltip, reducedMotion, onSelect, onArtist, onToggleGroup, onViewChange }) {
  // ---------- DOM skeleton ----------
  root.replaceChildren();
  const head = document.createElement('div'); head.className = 'tl-head';
  const body = document.createElement('div'); body.className = 'tl-body';
  const empty = document.createElement('p'); empty.className = 'tl-empty'; empty.hidden = true;
  empty.textContent = 'No lanes to show. Re-enable a genre or turn off “Landmarks only”.';
  root.append(head, body, empty);
  const headSvg = el('svg', { class: 'tl-svg', role: 'img', 'aria-label': 'Eras and time axis' });
  head.appendChild(headSvg);
  const evSvg = el('svg', { class: 'tl-svg tl-events', role: 'group', 'aria-label': 'World and key events track' });
  head.appendChild(evSvg);
  const bodySvg = el('svg', { class: 'tl-svg', role: 'group', 'aria-label': 'Artist lanes with releases' });
  body.appendChild(bodySvg);

  // ---------- state ----------
  let W = 0, G = 168, plotW = 0, bodyH = 0;
  const shortMq = window.matchMedia(SHORT_MQ);
  let isShort = false, evOff = 0; // evOff: height of the events track inside .tl-body
  let built = false;
  const [D0, D1] = model.domain;
  const MAX_SPAN = D1 - D0;
  const view = { t0: D0, t1: D1 };
  let fontFamily = 'sans-serif';
  const bodyFont = () => `500 11px ${fontFamily}`;
  let groupY = new Map(); // genre id -> y of its header
  let lanes = [];        // {artist, y, barEl, nodes[], labelNodes[]}
  let nodes = [];        // all interactive/positioned nodes
  const byKey = new Map(); // item key -> nodes[]
  let navRows = [];
  let rowsForLabels = []; // arrays of marker nodes per label row
  let evNodes = [];
  const badges = new Map(); // first member's key -> count badge standing in for colliding key events
  let badgeList = [];       // badges currently in use
  let homeGroup = null;     // genre group the page opened on (keeps the Tab stop there across rebuilds)
  let focusAfterZoom = null; // event to focus once a keyboard-activated badge has split
  let rafId = 0, anim = 0;
  let roving = null;
  let suppressClick = false;
  let selectedKey = null;

  // static head parts
  const headDefs = el('defs', null, headSvg);
  const headClip = el('clipPath', { id: 'clip-head' }, headDefs); const headClipRect = el('rect', { y: 0, height: AXIS_BOT }, headClip);
  const headBg = el('rect', { class: 'head-bg', x: 0, y: 0, height: AXIS_BOT }, headSvg);
  const headPlot = el('g', { 'clip-path': 'url(#clip-head)' }, headSvg);
  const eraG = el('g', { class: 'eras' }, headPlot);
  const axisPath = el('path', { class: 'ax-ticks' }, headPlot);
  const axisPathMajor = el('path', { class: 'ax-ticks major' }, headPlot);
  const axisLabels = el('g', { class: 'ax-labels' }, headPlot);
  const headGutter = el('g', { class: 'gutter' }, headSvg);
  const headGutterBg = el('rect', { class: 'gutter-bg', x: 0, y: 0, height: AXIS_BOT }, headGutter);
  const headGutterEdge = el('line', { class: 'gutter-edge', y1: 0, y2: AXIS_BOT }, headGutter);
  const capTitle = el('text', { class: 'cap-title', x: 12, y: 14 }, headGutter); capTitle.textContent = 'Era';
  const capAx = el('text', { class: 'cap-title', x: 12, y: 40 }, headGutter); capAx.textContent = 'Year';

  // static events-track parts (y starts at AXIS_BOT, via the viewBox)
  const evDefs = el('defs', null, evSvg);
  const evClip = el('clipPath', { id: 'clip-events' }, evDefs); const evClipRect = el('rect', { y: AXIS_BOT }, evClip);
  const evBg = el('rect', { class: 'head-bg', x: 0, y: AXIS_BOT }, evSvg);
  const evPlot = el('g', { 'clip-path': 'url(#clip-events)' }, evSvg);
  const worldBand = el('rect', { class: 'world-band' }, evPlot);
  const evRowLines = el('path', { class: 'ev-rowlines' }, evPlot);
  const evG = el('g', { class: 'events' }, evPlot);
  const evLabelG = el('g', { class: 'ev-labels' }, evPlot);
  const evGutter = el('g', { class: 'gutter' }, evSvg);
  const evGutterBg = el('rect', { class: 'gutter-bg', x: 0, y: AXIS_BOT }, evGutter);
  const evGutterEdge = el('line', { class: 'gutter-edge', y1: AXIS_BOT }, evGutter);
  [['World', 'w'], ['Key events', 3], ['Notable', 2], ['Minor', 1]].forEach(([t, i]) => { const c = el('text', { class: 'cap-row' }, evGutter); c.textContent = t; c.dataset.imp = i; });

  // pools for axis labels / eras
  const axTexts = [];
  const eraEls = ERAS.map((e) => ({ rect: el('rect', { class: 'era-rect era-' + e.id, y: 2, height: ERA_H - 4 }, eraG), text: Object.assign(el('text', { class: 'era-label', y: 15 }, eraG), { textContent: `${e.label} ${e.range}` }), era: e }));

  // ---------- building ----------
  function measureEnv() {
    const cs = getComputedStyle(root);
    fontFamily = cs.getPropertyValue('--font-body').trim() || getComputedStyle(document.body).fontFamily;
    widthCache.clear();
  }

  function layoutSize() {
    W = Math.max(280, Math.floor(root.clientWidth));
    G = W < 640 ? 104 : 184;
    plotW = W - G;
    const lay = W < 640 ? EV_LAYOUT.narrow : EV_LAYOUT.wide;
    HEAD_H = lay.head; EV_ROW_Y = lay.rows;
    const evH = HEAD_H - AXIS_BOT;
    headSvg.setAttribute('width', W); headSvg.setAttribute('height', AXIS_BOT);
    headClipRect.setAttribute('x', G); headClipRect.setAttribute('width', plotW);
    headBg.setAttribute('width', W);
    headGutterBg.setAttribute('width', G); headGutterEdge.setAttribute('x1', G); headGutterEdge.setAttribute('x2', G);
    evSvg.setAttribute('width', W); evSvg.setAttribute('height', evH); evSvg.setAttribute('viewBox', `0 ${AXIS_BOT} ${W} ${evH}`);
    evClipRect.setAttribute('x', G); evClipRect.setAttribute('width', plotW); evClipRect.setAttribute('height', evH);
    for (const r of [evBg, evGutterBg]) r.setAttribute('height', evH);
    evBg.setAttribute('width', W);
    evGutterBg.setAttribute('width', G); evGutterEdge.setAttribute('x1', G); evGutterEdge.setAttribute('x2', G); evGutterEdge.setAttribute('y2', HEAD_H);
    evGutter.querySelectorAll('.cap-row').forEach((c) => { c.setAttribute('x', G - 10); c.setAttribute('y', EV_ROW_Y[c.dataset.imp][0] + 4); });
    isShort = shortMq.matches;
    evOff = isShort ? evH + EV_SEP : 0;
    if (isShort) { if (evSvg.parentNode !== body) body.prepend(evSvg); }
    else if (evSvg.parentNode !== head) head.appendChild(evSvg);
    eraEls.forEach((e) => { e.text.setAttribute('x', 0); });
  }

  /** (Re)build lanes + event nodes. Called on load, resize and layout-affecting filter changes. */
  function rebuild() {
    const st = getState();
    let scrollTop = body.scrollTop;
    const prevOff = evOff;
    layoutSize();
    if (built) scrollTop = Math.max(0, scrollTop + evOff - prevOff); // the same lane stays put
    built = true;
    measureEnv();
    // clear previous
    nodes = []; byKey.clear(); groupY = new Map(); lanes = []; rowsForLabels = []; navRows = []; roving = null;
    evG.replaceChildren(); evLabelG.replaceChildren(); badges.clear(); badgeList = [];

    // --- events track nodes
    evNodes = [];
    const evRows = { w: [], 1: [], 2: [], 3: [] };
    for (const it of model.events) {
      const imp = it.importance;
      const rk = it.category === 'world' ? 'w' : imp;
      const n = makeEventNode(it, EV_ROW_Y[rk][0], EV_R[imp], evG, evLabelG, imp);
      n.imp = imp; n.rk = rk;
      n.kind = 'event'; n.t = it.t; evNodes.push(n); evRows[rk].push(n); nodes.push(n);
      addByKey(it.key, n);
    }
    for (const i of ['w', 3, 2, 1]) rowsForLabels.push({ nodes: evRows[i], y: EV_ROW_Y[i][0], kind: 'event' });
    // the events row is read live: members of a badge are represented by the badge
    navRows.push({ isEvents: true, get nodes() { return [...evNodes.filter((n) => !n.ph), ...badgeList].sort((a, b) => a.t - b.t); } });
    const rw = EV_ROW_Y.w, r2 = EV_ROW_Y[2], r1 = EV_ROW_Y[1];
    const sepW = (rw[rw.length - 1] + EV_ROW_Y[3][0]) / 2;
    evRowLines.setAttribute('d', `M${G} ${sepW}H${W}M${G} ${(EV_ROW_Y[3][0] + r2[0]) / 2}H${W}M${G} ${(r2[r2.length - 1] + r1[0]) / 2}H${W}`);
    worldBand.setAttribute('y', AXIS_BOT); worldBand.setAttribute('height', sepW - AXIS_BOT); worldBand.setAttribute('x', G); worldBand.setAttribute('width', plotW);

    // --- lanes
    bodySvg.replaceChildren();
    const defs = el('defs', null, bodySvg);
    const clip = el('clipPath', { id: 'clip-body' }, defs); const clipRect = el('rect', { x: G, y: 0, width: plotW }, clip);
    const plot = el('g', { 'clip-path': 'url(#clip-body)' }, bodySvg);
    const gridMinor = el('path', { class: 'grid-minor' }, plot);
    const gridMajor = el('path', { class: 'grid-major' }, plot);
    const gutter = el('g', { class: 'gutter' }, bodySvg);
    const gBg = el('rect', { class: 'gutter-bg', x: 0, y: 0, width: G }, gutter);
    const gEdge = el('line', { class: 'gutter-edge', x1: G, x2: G, y1: 0 }, gutter);
    bodyRefs = { gridMinor, gridMajor, clipRect, gBg, gEdge, plot };

    let y = TOP_PAD;
    let laneCount = 0;
    // a release is laid out unless "landmarks only" / "my list only" exclude it
    const layoutPass = (r) => (!st.lm || r.landmark) && !(st.ol && r.inList === false);
    for (const gid of model.genreIds) {
      if (st.hg.has(gid)) continue;
      const arts = model.laneArtists.filter((a) => a.genre === gid && a.releases.some(layoutPass));
      if (!arts.length) continue;
      const laneT = (a) => (Number.isFinite(a.laneT) ? a.laneT : a.releases[0].t);
      arts.sort((a, b) => laneT(a) - laneT(b) || a.name.localeCompare(b.name)); // by first release, or laneFrom
      const gm = genreMeta(gid);
      const gcls = genreClass(gid);
      const collapsed = st.cg.has(gid);
      const relCount = arts.reduce((n, a) => n + a.releases.filter(layoutPass).length, 0);
      groupY.set(gid, y);
      // group header: full-width band in the plot + a focusable header in the gutter
      const hdr = el('g', { class: 'grp ' + gcls }, plot);
      el('rect', { class: 'grp-band grp-click', x: G, y, width: plotW, height: GROUP_H, 'data-group': gid }, hdr);
      const hdrG = el('g', { class: 'grp-head node ' + gcls, tabindex: -1, role: 'button', 'data-group': gid, 'aria-expanded': String(!collapsed), 'aria-label': `${gm.label}: ${arts.length} artists, ${relCount} releases. ${collapsed ? 'Collapsed; activate to expand' : 'Expanded; activate to collapse'}` }, gutter);
      el('rect', { class: 'grp-band', x: 0, y, width: G, height: GROUP_H }, hdrG);
      el('path', { class: 'grp-chev', d: collapsed ? 'M0 0L5 4L0 8Z' : 'M0 1L8 1L4 6Z', transform: `translate(9 ${y + 11})` }, hdrG);
      el('rect', { class: 'grp-swatch', x: 24, y: y + 9, width: 12, height: 12 }, hdrG);
      const gt = el('text', { class: 'grp-name', x: 42, y: y + 20 }, hdrG); gt.textContent = gm.label;
      const gc = el('text', { class: 'grp-count', x: G - 8, y: y + 20, 'text-anchor': 'end' }, hdrG); gc.textContent = String(arts.length);
      const hnode = { el: hdrG, isLabel: true, isGroup: true, gid, t: -Infinity, hidden: false, vis: true };
      nodes.push(hnode); navRows.push({ nodes: [hnode] });
      y += GROUP_H;
      if (collapsed) {
        buildSummary(gid, arts, y, gcls, plot, gutter, relCount, layoutPass);
        y += SUM_H;
      } else {
        for (const a of arts) { lanes.push(buildLane(a, y, gcls, plot, gutter, layoutPass)); laneCount++; y += LANE_H; }
      }
      if (collapsed) laneCount++;
    }
    bodyH = y + BOTTOM_PAD;
    bodySvg.setAttribute('width', W); bodySvg.setAttribute('height', bodyH);
    clipRect.setAttribute('height', bodyH); gBg.setAttribute('height', bodyH); gEdge.setAttribute('y2', bodyH);
    empty.hidden = laneCount > 0;
    body.scrollTop = scrollTop;

    // roving tabindex: the group the page opened on, else the first lane marker (or the events track)
    const firstNode = nodes.find((n) => n.isGroup && n.gid === homeGroup) || (navRows[1] && navRows[1].nodes[0]) || navRows[0].nodes[0];
    if (firstNode) setRoving(firstNode);
    refresh();
    buildPath();
    if (wantLane && performance.now() < wantLane.until) {
      const nd = (byKey.get(wantLane.key) || []).find((x) => x.kind === 'release' && !x.hidden);
      if (nd && nd.lane) body.scrollTop = Math.max(0, evOff + nd.lane.y - GROUP_H - 10);
    }
    if (pendingFocusGroup) { const g = nodes.find((n) => n.isGroup && n.gid === pendingFocusGroup); pendingFocusGroup = null; if (g) { setRoving(g); g.el.focus({ preventScroll: true }); } }
  }
  let bodyRefs = null;

  // ---------- playlist path: thin numbered line through a playlist's releases, in order ----------
  let pathKeys = null, pathG = null, pathLine = null, pathPts = [];
  function buildPath() {
    if (pathG) pathG.remove();
    pathPts = []; pathG = null; pathLine = null;
    if (!pathKeys || !bodyRefs) return;
    pathG = el('g', { class: 'pl-path' }, bodyRefs.plot);
    pathLine = el('path', { class: 'pl-line' }, pathG);
    let n = 0;
    for (const key of pathKeys) {
      const nd = (byKey.get(key) || []).find((x) => x.kind === 'release' && !x.hidden);
      if (!nd) continue;
      n++;
      const g = el('g', { class: 'pl-badge' }, pathG);
      el('circle', { r: 7.5 }, g);
      const t = el('text', { y: 3.6 }, g); t.textContent = String(n);
      pathPts.push({ nd, g });
    }
    schedule();
  }
  function renderPath() {
    if (!pathPts.length) return;
    let d = '';
    pathPts.forEach((p, i) => {
      const x = p.nd.x, y = p.nd.y;
      d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
      p.g.setAttribute('transform', `translate(${(x + 10).toFixed(1)} ${(y - 11).toFixed(1)})`);
    });
    pathLine.setAttribute('d', d);
  }
  /** Scroll the lanes (vertical only) so the lane holding `key` sits near the top, group header included. */
  let wantLane = null; // a rebuild right after (e.g. from a resize when the tab becomes visible) must not undo the scroll
  function scrollToLane(key) {
    wantLane = { key, until: performance.now() + 1200 };
    const nd = (byKey.get(key) || []).find((x) => x.kind === 'release' && !x.hidden);
    if (!nd || !nd.lane) return false;
    body.scrollTo({ top: Math.max(0, evOff + nd.lane.y - GROUP_H - 10), behavior: reducedMotion() ? 'auto' : 'smooth' });
    return true;
  }
  function setPath(keys) { pathKeys = keys && keys.length ? keys : null; buildPath(); }
  let pendingFocusGroup = null;

  function buildLane(a, y, gcls, plot, gutter, layoutPass) {
    const lane = { artist: a, y, h: LANE_H, nodes: [], markers: [], cls: gcls };
    const g = el('g', { class: 'lane ' + gcls }, plot);
    el('line', { class: 'lane-line', x1: G, x2: W, y1: y + LANE_H, y2: y + LANE_H }, g);
    lane.bar = el('rect', { class: 'lane-bar', y: y + LANE_H / 2 - 2, height: 4, rx: 2 }, g);
    lane.g = g;
    const tickG = el('g', null, g), markG = el('g', null, g), labG = el('g', { class: 'mk-labels' }, g);
    const cy = y + LANE_H / 2;

    // artist label (gutter)
    const lg = el('g', { class: 'lane-label node ' + gcls, tabindex: -1, role: 'button', 'data-artist': a.id, 'aria-label': `${a.name}: artist details` }, gutter);
    el('rect', { class: 'hit', x: 0, y, width: G - 1, height: LANE_H }, lg);
    el('rect', { class: 'lane-swatch', x: 0, y: y + 6, width: 4, height: LANE_H - 12 }, lg);
    const lines = fitLines(a.name, G - 24, `600 ${W < 640 ? 12 : 13}px ${fontFamily}`);
    const tt = el('text', { class: 'lane-name' }, lg);
    lines.forEach((ln, i) => { const s = el('tspan', { x: 14, y: lines.length === 1 ? cy + 4.5 : cy - 2.5 + i * 13 }, tt); s.textContent = ln; });
    const lnode = { el: lg, isLabel: true, artist: a, t: -Infinity, hidden: false, vis: true, lane };
    lane.labelNode = lnode;

    const row = { nodes: [lnode], lane };
    // release markers
    for (const r of a.releases) {
      if (!layoutPass(r)) continue;
      const node = addRelease(lane, r, cy, markG, labG, false);
      row.nodes.push(node);
    }
    // artist-linked event ticks (small, below the markers)
    for (const ev of a.events) {
      const t = el('g', { class: `node ev-tick ${catClass(ev.category)}`, 'data-key': ev.key, 'aria-hidden': 'true' }, tickG);
      el('rect', { class: 'hit', x: -6, y: -7, width: 12, height: 14 }, t);
      el('rect', { class: 'tick-shape', x: -1.2, y: -3, width: 2.4, height: 6, rx: 1 }, t);
      const node = { el: t, item: ev, kind: 'tick', t: ev.t, y: y + LANE_H - 6, lane, hidden: false, vis: false, aux: true };
      nodes.push(node); lane.nodes.push(node); addByKey(ev.key, node);
    }
    lane.markers.sort((p, q) => p.t - q.t);
    row.nodes.sort((p, q) => p.t - q.t);
    rowsForLabels.push({ nodes: lane.markers, y: cy, kind: 'release', lane });
    navRows.push(row);
    nodes.push(lnode);
    return lane;
  }

  /** One release marker (+ optional label). `small` = compressed summary row of a collapsed group. */
  function addRelease(lane, r, cy, markG, labG, small) {
    const a = r.artist;
    const tm = typeMeta(r.type);
    const radius = tm.r * (r.landmark ? 1.38 : 1) * (small ? 0.78 : 1);
    const n = el('g', { class: `node mk mk-${tm.id} ${r.landmark ? 'landmark' : ''}`, tabindex: -1, role: 'button', 'data-key': r.key, 'aria-label': `${r.title}, ${a.name}, ${formatDate(r.date, r.prec)}, ${tm.label}${r.landmark ? ', landmark release' : ''}` }, markG);
    el('circle', { class: 'hit', r: small ? 9 : 13 }, n);
    if (r.landmark) el('path', { class: 'mk-halo', d: releasePath(r.type, radius + 3) }, n);
    el('path', { class: 'mk-shape', d: releasePath(r.type, radius) }, n);
    const node = { el: n, item: r, kind: 'release', t: r.t, y: cy, r: radius, lane, hidden: false, vis: false };
    if (!small) {
      const lab = el('text', { class: 'mk-label' + (r.landmark ? ' lm' : ''), y: cy + 4 }, labG); lab.textContent = r.listTitle || r.title;
      node.label = lab; node.labW = textWidth(lab.textContent, `${r.landmark ? 600 : 500} 11px ${fontFamily}`);
    }
    lane.nodes.push(node); lane.markers.push(node); nodes.push(node); addByKey(r.key, node);
    return node;
  }

  /** Collapsed group: one thin row with every release of the genre compressed onto it. */
  function buildSummary(gid, arts, y, gcls, plot, gutter, relCount, layoutPass) {
    const lane = { summary: true, y, h: SUM_H, nodes: [], markers: [], cls: gcls };
    const g = el('g', { class: 'lane summary ' + gcls }, plot);
    el('line', { class: 'lane-line', x1: G, x2: W, y1: y + SUM_H, y2: y + SUM_H }, g);
    lane.g = g;
    const markG = el('g', null, g);
    const cy = y + SUM_H / 2;
    const gt = el('g', { class: 'sum-label ' + gcls }, gutter);
    el('rect', { class: 'grp-click', x: 0, y, width: G - 1, height: SUM_H, 'data-group': gid }, gt);
    el('rect', { class: 'lane-swatch', x: 0, y: y + 5, width: 4, height: SUM_H - 10 }, gt);
    const t = el('text', { class: 'sum-text', x: 14, y: cy + 4 }, gt); t.textContent = `${relCount} releases`;
    const row = { nodes: [] };
    const rels = [];
    for (const a of arts) for (const r of a.releases) if (layoutPass(r)) rels.push(r);
    rels.sort((p, q) => p.t - q.t);
    for (const r of rels) row.nodes.push(addRelease(lane, r, cy, markG, null, true));
    navRows.push(row);
    lanes.push(lane);
  }

  function makeEventNode(it, cy, r, glyphParent, labelParent, imp) {
    const g = el('g', { class: `node ev ev-${imp} ${catClass(it.category)}`, tabindex: -1, role: 'button', 'data-key': it.key, 'aria-label': `${it.title}, ${formatDate(it.date, it.prec)}, ${catMeta(it.category).label}` }, glyphParent);
    el('circle', { class: 'hit', r: Math.max(12, r + 4) }, g);
    el('path', { class: 'ev-shape', d: eventPath(it.category, r) }, g);
    const lab = el('text', { class: 'ev-label imp' + imp, y: cy + 4 }, labelParent); lab.textContent = it.title;
    return { el: g, label: lab, item: it, t: it.t, y: cy, r, hidden: false, vis: false, labW: textWidth(it.title, `${imp === 3 ? 600 : 500} 11px ${fontFamily}`) };
  }
  function addByKey(k, n) { let a = byKey.get(k); if (!a) byKey.set(k, (a = [])); a.push(n); }

  // ---------- filter / highlight states (cheap; no DOM creation) ----------
  function refresh() {
    const searching = filter.searching();
    const tf = getState().tf;
    const qMatchArtist = new Map();
    for (const n of nodes) {
      if (n.isGroup) continue;
      if (n.isLabel) {
        const a = n.artist;
        const dim = (tf && a.genre !== 'thrash') || (searching && !filter.artistMatches(a)) || !filter.artistInHighlight(a);
        n.el.classList.toggle('is-dim', dim);
        n.lane.g.classList.toggle('is-dim', dim);
        continue;
      }
      const it = n.item;
      const hidden = !filter.passes(it);
      if (hidden !== n.hidden) { n.hidden = hidden; n.vis = null; setDisp(n); if (hidden && n.label) setLabel(n, false); }
      const dim = filter.dimmed(it);
      const match = searching && filter.matches(it);
      n.el.classList.toggle('is-dim', dim);
      n.el.classList.toggle('is-match', match);
      if (n.label) { n.label.classList.toggle('is-dim', dim); n.label.classList.toggle('is-match', match); }
    }
    applySelected();
    schedule();
  }

  function applySelected() {
    for (const n of nodes) {
      const sel = selectedKey && ((n.item && n.item.key === selectedKey) || (n.isLabel && !n.isGroup && 'a:' + n.artist.id === selectedKey));
      n.el.classList.toggle('is-selected', !!sel);
    }
  }
  function setSelected(key) { selectedKey = key; applySelected(); schedule(); }

  // ---------- rendering ----------
  function schedule() { if (!rafId) rafId = requestAnimationFrame(render); }

  /** Effective visibility of a mark: not filtered out, inside the viewport and not pack-hidden. */
  function setDisp(n) {
    const d = !n.hidden && !!n.vis && !n.ph;
    if (d !== n.disp) { n.disp = d; n.el.setAttribute('display', d ? '' : 'none'); }
  }
  function setLabel(n, show) { if (n.labShown !== show) { n.labShown = show; n.label.setAttribute('display', show ? '' : 'none'); } }

  function render() {
    rafId = 0;
    if (!plotW) return;
    const { t0, t1 } = view;
    const k = plotW / (t1 - t0);
    const X = (t) => G + (t - t0) * k;
    const ppy = k * YEAR; // pixels per year
    renderAxis(X, ppy);
    // eras
    for (const e of eraEls) {
      const a = X(fromDecimalYear(e.era.from)), b = X(fromDecimalYear(e.era.to));
      const vis = b > G && a < W;
      e.rect.setAttribute('display', vis ? '' : 'none'); e.text.setAttribute('display', vis ? '' : 'none');
      if (!vis) continue;
      e.rect.setAttribute('x', a.toFixed(1)); e.rect.setAttribute('width', Math.max(0, b - a).toFixed(1));
      const lw = e.w || (e.w = textWidth(e.text.textContent, `600 11px ${fontFamily}`));
      const tx = Math.max(a, G) + 6;
      const fits = b - Math.max(a, G) > lw + 12;
      e.text.setAttribute('x', tx.toFixed(1)); e.text.setAttribute('display', fits ? '' : 'none');
    }
    // lane bars
    for (const ln of lanes) {
      if (ln.summary) continue;
      const a = ln.artist;
      const s = Number.isFinite(a.formedT) ? a.formedT : (a.releases[0] ? a.releases[0].t : t0);
      const e = Number.isFinite(a.endedT) ? a.endedT : D1;
      const x0 = Math.max(G, Math.min(W, X(s))), x1 = Math.max(G, Math.min(W, X(e)));
      const vis = x1 - x0 > 0.5;
      ln.bar.setAttribute('display', vis ? '' : 'none');
      if (vis) { ln.bar.setAttribute('x', x0.toFixed(1)); ln.bar.setAttribute('width', (x1 - x0).toFixed(1)); }
    }
    // node positions
    const xmin = G - 16, xmax = W + 16;
    for (const n of nodes) {
      if (n.isLabel || n.hidden) continue;
      const x = X(n.t);
      n.x = x;
      const vis = x > xmin && x < xmax;
      if (vis !== n.vis) { n.vis = vis; setDisp(n); }
      if (vis) n.el.setAttribute('transform', `translate(${x.toFixed(1)} ${n.y})`);
    }
    packEvents(X);
    layoutLabels(ppy, xmax);
    renderGrid(X, ppy);
    renderPath();
    if (focusAfterZoom && !anim) {
      const n = focusAfterZoom, heir = n.cluster || n;
      focusAfterZoom = null;
      setRoving(heir); heir.el.focus({ preventScroll: true });
    }
  }

  /**
   * Greedy sub-row packing for the events track: nodes are in time order, so each one goes into the
   * first sub-row of its band that has room. When none has, a key event is merged with its neighbor into
   * a count badge (nothing key ever disappears); lesser events wait for more zoom. Everything that passes
   * the filters is packed, on screen or not, so the result does not change while panning.
   */
  function packEvents(X) {
    const groups = [];
    for (const rk of ['w', 3, 2, 1]) {
      const rows = EV_ROW_Y[rk];
      const slots = rows.map(() => null); // last thing placed in each sub-row: {x, r, items}
      for (const n of evNodes) {
        if (n.rk !== rk) continue;
        n.cluster = null;
        if (n.hidden) { setPacked(n, false); continue; }
        let j = slots.findIndex((s) => !s || n.x - s.x >= n.r + s.r + 2);
        if (j >= 0) {
          slots[j] = { x: n.x, r: n.r, items: [n], sub: j };
          if (rk === 3) groups.push(slots[j]);
          setPacked(n, false); moveEvent(n, j, rows[j]);
        } else if (rk === 3) {
          // join a badge if one is in the way, else the nearest glyph
          const s = slots.reduce((best, c) => (((c.items.length > 1) - (best.items.length > 1) || c.x - best.x) > 0 ? c : best));
          s.items.push(n);
          s.x = (s.items[0].x + n.x) / 2; s.r = BADGE_R;
          moveEvent(n, s.sub, rows[s.sub]);
        } else setPacked(n, true);
      }
    }
    renderBadges(groups.filter((g) => g.items.length > 1), X);
  }
  function setPacked(n, ph) {
    if (ph === !!n.ph) return;
    n.ph = ph; setDisp(n); if (ph) setLabel(n, false);
  }
  function moveEvent(n, sub, y) {
    n.sub = sub;
    if (n.y !== y) { n.y = y; n.el.setAttribute('transform', `translate(${n.x.toFixed(1)} ${y})`); n.label.setAttribute('y', y + 4); }
  }

  /** Create/update the count badges. Elements are reused (keyed by first member) so focus survives a frame. */
  function renderBadges(groups) {
    const searching = filter.searching();
    const used = new Set();
    badgeList = groups.map((g) => {
      const first = g.items[0], key = first.item.key;
      used.add(key);
      let b = badges.get(key);
      if (!b) {
        const node = el('g', { class: 'node ev-badge', tabindex: -1, role: 'button', 'data-cluster': key }, evG);
        el('circle', { class: 'hit', r: BADGE_R + 4 }, node);
        el('circle', { class: 'badge-shape', r: BADGE_R }, node);
        b = { el: node, text: el('text', { class: 'badge-count', y: 3.8 }, node), isBadge: true, hidden: false, sig: '' };
        node._node = b; badges.set(key, b);
      }
      b.items = g.items; b.sub = g.sub; b.x = g.x; b.y = EV_ROW_Y[3][g.sub];
      b.t = (first.t + g.items[g.items.length - 1].t) / 2;
      for (const n of g.items) { n.cluster = b; setPacked(n, true); }
      const items = g.items.map((n) => n.item);
      const matches = searching ? items.filter((it) => filter.matches(it)).length : 0;
      const sig = items.map((it) => it.key).join() + '|' + matches;
      if (sig !== b.sig) {
        b.sig = sig;
        const y0 = new Date(items[0].t).getUTCFullYear(), y1 = new Date(items[items.length - 1].t).getUTCFullYear();
        b.years = y0 === y1 ? String(y0) : `${y0} to ${y1}`;
        b.text.textContent = String(items.length);
        b.el.setAttribute('aria-label', `${items.length} key events, ${b.years}${matches ? `, ${matches} matching the search` : ''}. Activate to zoom in.`);
        if (tipFor === b.el) hideTip();
      }
      b.el.classList.toggle('is-dim', !matches && items.every((it) => filter.dimmed(it)));
      b.el.classList.toggle('is-match', matches > 0);
      b.el.classList.toggle('is-selected', items.some((it) => it.key === selectedKey));
      const vis = b.x > G - 16 && b.x < W + 16;
      b.el.setAttribute('display', vis ? '' : 'none');
      if (vis) b.el.setAttribute('transform', `translate(${b.x.toFixed(1)} ${b.y})`);
      return b;
    });
    // drop stale badges, handing keyboard focus / the Tab stop to the first member or its new badge
    for (const [key, b] of badges) {
      if (used.has(key)) continue;
      const heir = b.items[0].cluster || b.items[0];
      const focused = document.activeElement === b.el;
      if (tipFor === b.el) hideTip();
      badges.delete(key);
      if (roving === b) { roving = null; setRoving(heir); }
      b.el.remove();
      if (focused) heir.el.focus({ preventScroll: true });
    }
    // a focused or Tab-stop event that has just been merged passes that on to its badge
    if (roving && roving.cluster) {
      const heir = roving.cluster, focused = document.activeElement === roving.el;
      setRoving(heir);
      if (focused) heir.el.focus({ preventScroll: true });
    }
  }

  /** Zoom in until a badge's events come apart. If no more zoom is possible, open the first one instead. */
  function openBadge(b, viaKeyboard) {
    const span = view.t1 - view.t0;
    if (span <= MIN_SPAN * 1.05) { onSelect(b.items[0].item.key); return; }
    const lo = b.items[0].t, hi = b.items[b.items.length - 1].t;
    const ns = Math.max(MIN_SPAN, Math.min((hi - lo) * 2, span / 2));
    hideTip();
    focusAfterZoom = viaKeyboard ? b.items[0] : null;
    animateTo((lo + hi - ns) / 2, (lo + hi + ns) / 2);
  }

  /** Year/month ticks, grid lines and axis labels. */
  function renderAxis(X, ppy) {
    const { t0, t1 } = view;
    const y0 = new Date(t0).getUTCFullYear(), y1 = new Date(t1).getUTCFullYear() + 1;
    const step = ppy >= 34 ? 1 : ppy >= 17 ? 2 : ppy >= 7.5 ? 5 : 10;
    let minor = '', major = '';
    let ti = 0;
    const put = (text, x, cls) => {
      let t = axTexts[ti++];
      if (!t) { t = el('text', { y: 38 }, axisLabels); axTexts.push(t); }
      if (t._txt !== text) { t.textContent = text; t._txt = text; }
      if (t._cls !== cls) { t.setAttribute('class', cls); t._cls = cls; }
      t.setAttribute('x', x.toFixed(1)); t.removeAttribute('display');
    };
    const monthMode = ppy >= 300;
    for (let y = y0; y <= y1; y++) {
      const x = X(Date.UTC(y, 0, 1));
      const dec = y % 10 === 0;
      if (y % step !== 0 && !dec) continue;
      if (x < G - 60 || x > W + 4) continue;
      if (dec) major += `M${x.toFixed(1)} ${AXIS_TOP}V${AXIS_BOT}`; else minor += `M${x.toFixed(1)} ${AXIS_TOP + 8}V${AXIS_BOT}`;
      put(String(y), x + 4, 'ax-label' + (dec ? ' decade' : ''));
    }
    if (monthMode) {
      const full = ppy / 12 >= 36;
      for (let y = y0; y <= y1; y++) for (let m = 1; m < 12; m++) {
        if (!full && m % 3) continue;
        const x = X(Date.UTC(y, m, 1));
        if (x < G || x > W) continue;
        minor += `M${x.toFixed(1)} ${AXIS_TOP + 14}V${AXIS_BOT}`;
        put(MONTH_NAMES[m], x + 3, 'ax-label month');
      }
    }
    for (; ti < axTexts.length; ti++) { axTexts[ti].setAttribute('display', 'none'); axTexts[ti]._txt = null; }
    axisPath.setAttribute('d', minor); axisPathMajor.setAttribute('d', major);
    axisState = { step, monthMode, full: ppy / 12 >= 36, y0, y1 };
  }
  let axisState = null;

  function renderGrid(X, ppy) {
    if (!bodyRefs || !axisState) return;
    const { step, monthMode, y0, y1, full } = axisState;
    let minor = '', major = '';
    for (let y = y0; y <= y1; y++) {
      const x = X(Date.UTC(y, 0, 1));
      if (x < G - 2 || x > W + 2) continue;
      const dec = y % 10 === 0;
      if (dec) major += `M${x.toFixed(1)} 0V${bodyH}`;
      else if (y % step === 0 || ppy >= 60) minor += `M${x.toFixed(1)} 0V${bodyH}`;
    }
    if (monthMode) for (let y = y0; y <= y1; y++) for (let m = 1; m < 12; m++) {
      if (!full && m % 3) continue;
      const x = X(Date.UTC(y, m, 1));
      if (x > G && x < W) minor += `M${x.toFixed(1)} 0V${bodyH}`;
    }
    bodyRefs.gridMinor.setAttribute('d', minor); bodyRefs.gridMajor.setAttribute('d', major);
  }

  /** Greedy label placement per row: a label is shown only if it fits before the next mark. */
  function layoutLabels(ppy, xmax) {
    for (const row of rowsForLabels) {
      let mode;
      if (row.kind !== 'event') mode = ppy >= 150 ? 2 : ppy >= 18 ? 1 : 0;
      const list = row.nodes;
      for (let i = 0; i < list.length; i++) {
        const n = list[i];
        if (!n.label) continue;
        let show = false;
        if (!n.hidden && n.vis && !n.ph) {
          const wanted = row.kind === 'event' ? (n.imp === 3 ? ppy >= 18 : n.imp === 2 ? ppy >= 150 : ppy >= 420) : (mode === 2 || (mode === 1 && n.item.landmark));
          if (wanted) {
            // next non-hidden node in this row
            let nx = Infinity;
            for (let j = i + 1; j < list.length; j++) if (!list[j].hidden && !list[j].ph && (row.kind !== 'event' || list[j].sub === n.sub || !list[j].vis)) { nx = list[j].x; break; }
            if (row.kind === 'event' && n.imp === 3) for (const b of badgeList) if (b.sub === n.sub && b.x > n.x) nx = Math.min(nx, b.x - BADGE_R + 2);
            const start = n.x + n.r + (n.item.landmark && n.kind === 'release' ? 9 : 5);
            const need = n.labW + 6;
            show = start + need <= nx - (list[i + 1] ? 3 : -1e9) && start + need <= W - 4;
            if (show) n.label.setAttribute('x', start.toFixed(1));
          }
        }
        setLabel(n, show);
      }
    }
  }

  // ---------- view (pan / zoom) ----------
  function clampView(t0, t1) {
    let span = t1 - t0;
    const cx = (t0 + t1) / 2;
    if (span < MIN_SPAN) span = MIN_SPAN;
    if (span > MAX_SPAN) span = MAX_SPAN;
    t0 = cx - span / 2; t1 = cx + span / 2;
    const pad = span * 0.04;
    if (t0 < D0 - pad) { t0 = D0 - pad; t1 = t0 + span; }
    if (t1 > D1 + pad) { t1 = D1 + pad; t0 = t1 - span; }
    return [t0, t1];
  }
  function setView(t0, t1, opts = {}) {
    [t0, t1] = clampView(t0, t1);
    view.t0 = t0; view.t1 = t1;
    schedule();
    notifyView();
  }
  let notifyTimer = 0;
  function notifyView() {
    clearTimeout(notifyTimer);
    notifyTimer = setTimeout(() => onViewChange && onViewChange([toDecimalYear(view.t0), toDecimalYear(view.t1)]), 250);
  }
  function cancelAnim() { if (anim) { cancelAnimationFrame(anim); anim = 0; } }
  function animateTo(t0, t1) {
    cancelAnim();
    [t0, t1] = clampView(t0, t1);
    if (reducedMotion()) { setView(t0, t1); return; }
    const a0 = view.t0, a1 = view.t1, start = performance.now(), dur = 380;
    // interpolate center and log-span so zooming feels uniform
    const c0 = (a0 + a1) / 2, c1 = (t0 + t1) / 2, s0 = Math.log(a1 - a0), s1 = Math.log(t1 - t0);
    const tick = (now) => {
      const p = Math.min(1, (now - start) / dur), e = 1 - Math.pow(1 - p, 3);
      const c = c0 + (c1 - c0) * e, s = Math.exp(s0 + (s1 - s0) * e);
      setView(c - s / 2, c + s / 2);
      anim = p < 1 ? requestAnimationFrame(tick) : 0;
      if (!anim) schedule(); // one more frame now that the animation is over (see focusAfterZoom)
    };
    anim = requestAnimationFrame(tick);
  }
  /** Zoom by factor (>1 zooms in) keeping plot-x `px` fixed. */
  function zoomAt(px, factor, animate) {
    const span = view.t1 - view.t0;
    const ns = Math.min(MAX_SPAN, Math.max(MIN_SPAN, span / factor));
    const tAnchor = view.t0 + (px / plotW) * span;
    const t0 = tAnchor - (px / plotW) * ns;
    if (animate) animateTo(t0, t0 + ns); else { cancelAnim(); setView(t0, t0 + ns); }
  }
  function panBy(dxPx, animate) {
    const span = view.t1 - view.t0;
    const dt = (dxPx / plotW) * span;
    if (animate) animateTo(view.t0 + dt, view.t1 + dt); else { cancelAnim(); setView(view.t0 + dt, view.t1 + dt); }
  }

  // ---------- pointer interaction ----------
  const pointers = new Map();
  let drag = null, pinch = null;
  const plotX = (clientX) => clientX - root.getBoundingClientRect().left - G;

  root.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    cancelAnim();
    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
      drag = null; suppressClick = true;
      hideTip();
    } else if (pointers.size === 1) {
      drag = { id: e.pointerId, x: e.clientX, moved: false, startX: e.clientX, startY: e.clientY };
    }
  });
  root.addEventListener('pointermove', (e) => {
    const p = pointers.get(e.pointerId);
    if (p) {
      const prev = { ...p };
      p.x = e.clientX; p.y = e.clientY;
      if (pinch && pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        const d = Math.hypot(a.x - b.x, a.y - b.y) || 1;
        zoomAt(plotX((a.x + b.x) / 2), d / pinch.d, false);
        pinch.d = d;
        return;
      }
      if (drag && drag.id === e.pointerId) {
        if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 5) {
          // vertical drags are left to the browser on touch (touch-action: pan-y) so this only fires for horizontal intent
          drag.moved = true; root.classList.add('is-dragging'); hideTip();
          try { root.setPointerCapture(e.pointerId); } catch (_) { /* ignore */ }
        }
        if (drag.moved) { panBy(-(e.clientX - prev.x), false); }
        return;
      }
    }
    if (e.pointerType === 'mouse' && !drag) hoverMove(e);
  });
  const endPointer = (e) => {
    pointers.delete(e.pointerId);
    if (pinch && pointers.size < 2) pinch = null;
    if (drag && drag.id === e.pointerId) {
      if (drag.moved) { suppressClick = true; setTimeout(() => { suppressClick = false; }, 0); }
      drag = null; root.classList.remove('is-dragging');
    }
    if (!pointers.size) setTimeout(() => { if (!drag) suppressClick = false; }, 50);
  };
  root.addEventListener('pointerup', endPointer);
  root.addEventListener('pointercancel', endPointer);

  root.addEventListener('wheel', (e) => {
    if (!plotW) return;
    const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 400 : 1;
    const dx = e.deltaX * scale, dy = e.deltaY * scale;
    const inBody = body.contains(e.target);
    const canScrollY = body.scrollHeight > body.clientHeight + 2;
    if (e.ctrlKey || e.metaKey || e.altKey) { // pinch on trackpads arrives as ctrl+wheel
      e.preventDefault(); zoomAt(plotX(e.clientX), Math.exp(-dy * (e.ctrlKey ? 0.012 : 0.0018)), false);
    } else if (e.shiftKey || Math.abs(dx) > Math.abs(dy)) {
      e.preventDefault(); panBy(e.shiftKey && !dx ? dy : dx, false);
    } else if (!inBody || !canScrollY) {
      e.preventDefault(); zoomAt(plotX(e.clientX), Math.exp(-dy * 0.0018), false);
    } // else: plain vertical wheel over the lanes scrolls them natively
    hideTip();
  }, { passive: false });

  root.addEventListener('click', (e) => {
    if (suppressClick) { suppressClick = false; return; }
    const node = e.target.closest('.node') || e.target.closest('[data-group]');
    if (!node || !root.contains(node)) return;
    activate(node, e.detail === 0);
  });
  function activate(domNode, viaKeyboard) {
    if (domNode.dataset.cluster) { openBadge(domNode._node, viaKeyboard); return; }
    if (domNode.dataset.group) { pendingFocusGroup = domNode.dataset.group; onToggleGroup(domNode.dataset.group); return; }
    if (domNode.dataset.artist) { onArtist(domNode.dataset.artist); return; }
    const key = domNode.dataset.key;
    if (key) onSelect(key);
  }

  // ---------- tooltip ----------
  function tipContent(node) {
    const it = node.item;
    const frag = document.createDocumentFragment();
    const text = document.createElement('div'); text.className = 'tip-text';
    const add = (cls, t) => { const d = document.createElement('div'); d.className = cls; d.textContent = t; text.appendChild(d); };
    if (node.isBadge) {
      add('tip-title', `${node.items.length} key events, ${node.years}`);
      for (const n of node.items.slice(0, 12)) add('tip-artist', `${n.item.title} (${formatDate(n.item.date, n.item.prec)})`);
      if (node.items.length > 12) add('tip-artist', `and ${node.items.length - 12} more`);
      add('tip-meta', 'Click to zoom in'); frag.appendChild(text); return frag;
    }
    if (node.isGroup) { const g = genreMeta(node.gid); add('tip-title', g.label); add('tip-date', 'Click to expand or collapse'); frag.appendChild(text); return frag; }
    if (node.isLabel) { add('tip-title', node.artist.name); add('tip-meta', `${genreMeta(node.artist.genre).label} · ${node.artist.origin || ''}`.replace(/ · $/, '')); add('tip-date', 'Click for artist details'); frag.appendChild(text); return frag; }
    add('tip-title', it.title);
    if (it.artists.length) add('tip-artist', it.artists.map((a) => a.name).join(', '));
    add('tip-date', formatDate(it.date, it.prec));
    add('tip-meta', it.kind === 'release' ? `${typeMeta(it.type).label}${it.landmark ? ' · Landmark' : ''}` : `${catMeta(it.category).label}`);
    if (it.kind === 'release' && it.img) {
      const img = makeImg(it.img, `Cover of ${it.title}${it.artist ? ' by ' + it.artist.name : ''}`, 'tip-cover', 56, 56);
      frag.appendChild(img);
    }
    frag.appendChild(text);
    return frag;
  }
  function nodeOf(domNode) { return domNode && (domNode._node || (domNode._node = nodes.find((n) => n.el === domNode) || null)); }
  let tipFor = null;
  function showTip(domNode, x, y) {
    const n = nodeOf(domNode);
    if (!n) return;
    if (tipFor !== domNode) { tooltip.replaceChildren(tipContent(n)); tipFor = domNode; }
    tooltip.hidden = false;
    const r = tooltip.getBoundingClientRect();
    let left = x + 14, top = y + 16;
    if (left + r.width > window.innerWidth - 8) left = Math.max(8, x - r.width - 14);
    if (top + r.height > window.innerHeight - 8) top = Math.max(8, y - r.height - 14);
    tooltip.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
  }
  function hideTip() { tooltip.hidden = true; tipFor = null; }
  function hoverMove(e) {
    const d = e.target.closest && e.target.closest('.node');
    if (d && root.contains(d)) showTip(d, e.clientX, e.clientY); else hideTip();
  }
  root.addEventListener('pointerleave', hideTip);
  root.addEventListener('scroll', hideTip, true);

  // ---------- keyboard ----------
  function setRoving(n) {
    if (roving && roving !== n) roving.el.setAttribute('tabindex', '-1');
    roving = n; n.el.setAttribute('tabindex', '0');
  }
  root.addEventListener('focusin', (e) => {
    const d = e.target.closest && e.target.closest('.node');
    if (!d) return;
    const n = nodeOf(d);
    if (n) { setRoving(n); if (e.target.matches(':focus-visible')) { const r = d.getBoundingClientRect(); showTip(d, r.left + r.width / 2, r.top + r.height); } }
  });
  root.addEventListener('focusout', hideTip);

  function visibleRowNodes(ri) { const row = navRows[ri]; return row ? row.nodes.filter((n) => !n.hidden) : []; }
  function focusNode(n) {
    ensureVisible(n);
    n.el.focus({ preventScroll: true });
  }
  function ensureVisible(n) {
    if (n.isLabel || !Number.isFinite(n.t)) { scrollLaneIntoView(n); return; }
    const x = G + (n.t - view.t0) * (plotW / (view.t1 - view.t0));
    if (x < G + 24 || x > W - 24) {
      const half = (view.t1 - view.t0) / 2;
      setView(n.t - half, n.t + half);
      cancelAnimationFrame(rafId); render(); // off-screen marks are display:none, which cannot take focus
    }
    scrollLaneIntoView(n);
  }
  /** Short mode: the events track scrolls too. Where to scroll so event/badge `n` shows, or null if it does. */
  function eventScrollTop(n, visibleH) {
    if (!evOff || !(n.kind === 'event' || n.isBadge)) return null;
    const y = n.y - AXIS_BOT, r = BADGE_R + 4;
    if (y - r >= body.scrollTop && y + r <= body.scrollTop + visibleH) return null;
    return y + r <= visibleH ? 0 : Math.max(0, y - visibleH / 2); // the top of the track if that will do
  }
  function scrollLaneIntoView(n) {
    if (!n.lane) {
      const to = eventScrollTop(n, body.clientHeight);
      if (to !== null) body.scrollTop = to;
      return;
    }
    const top = evOff + n.lane.y, bot = top + (n.lane.h || LANE_H);
    if (top < body.scrollTop) body.scrollTop = Math.max(0, top - GROUP_H);
    else if (bot > body.scrollTop + body.clientHeight) body.scrollTop = bot - body.clientHeight + 8;
  }
  function rowIndexOf(n) { return navRows.findIndex((r) => r.nodes.includes(n)); }

  root.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const d = e.target.closest && e.target.closest('.node');
    const n = d ? nodeOf(d) : null;
    const k = e.key;
    const zoomKeys = { '+': 1.5, '=': 1.5, '-': 1 / 1.5, '_': 1 / 1.5 };
    if (k in zoomKeys) { e.preventDefault(); zoomAt(plotW / 2, zoomKeys[k], true); return; }
    if (k === '0') { e.preventDefault(); fit(); return; }
    if (!n) { // viewport itself is focused
      if (e.target !== root) return;
      if (k === 'ArrowLeft') { e.preventDefault(); panBy(-plotW * 0.2, true); }
      else if (k === 'ArrowRight') { e.preventDefault(); panBy(plotW * 0.2, true); }
      else if (k === 'ArrowUp') { e.preventDefault(); body.scrollTop -= 80; }
      else if (k === 'ArrowDown') { e.preventDefault(); body.scrollTop += 80; }
      return;
    }
    if (k === 'Enter' || k === ' ') { e.preventDefault(); activate(d, true); return; }
    const ri = rowIndexOf(n);
    const row = visibleRowNodes(ri);
    const idx = row.indexOf(n);
    let target = null;
    if (k === 'ArrowRight') target = row[idx + 1];
    else if (k === 'ArrowLeft') target = row[idx - 1];
    else if (k === 'Home') target = row[0];
    else if (k === 'End') target = row[row.length - 1];
    else if (k === 'ArrowUp' || k === 'ArrowDown') {
      const dir = k === 'ArrowUp' ? -1 : 1;
      let rj = ri + dir;
      let cand = [];
      while (rj >= 0 && rj < navRows.length && !(cand = visibleRowNodes(rj)).length) rj += dir;
      if (cand.length) {
        if (n.isLabel) target = cand[0];
        else { target = cand.filter((c) => !c.isLabel).reduce((best, c) => (!best || Math.abs(c.t - n.t) < Math.abs(best.t - n.t) ? c : best), null) || cand[0]; }
      }
    } else return;
    e.preventDefault();
    if (target) focusNode(target);
  });

  // ---------- public helpers ----------
  /** Whole history, lanes back at the top. */
  function fit(instant) {
    wantLane = null; homeGroup = null;
    body.scrollTo({ top: 0, behavior: instant || reducedMotion() ? 'auto' : 'smooth' });
    if (instant) setView(D0, D1); else animateTo(D0, D1);
  }
  /** First paint: jump (no animation) to an era with its genre group on top. False if that group is not shown. */
  function openOn({ from, to, genre }) {
    if (!groupY.has(genre)) return false;
    homeGroup = genre;
    setView(fromDecimalYear(from), fromDecimalYear(to));
    body.scrollTop = Math.max(0, evOff + groupY.get(genre) - 2);
    setRoving(nodes.find((n) => n.isGroup && n.gid === genre));
    return true;
  }
  function goTo(fromYear, toYear, genre) {
    animateTo(fromDecimalYear(fromYear), fromDecimalYear(toYear));
    // optionally bring the relevant genre group to the top of the lanes
    if (genre && groupY.has(genre)) body.scrollTo({ top: Math.max(0, evOff + groupY.get(genre) - 2), behavior: reducedMotion() ? 'auto' : 'smooth' });
  }

  /** Bring an item into view (pan, and scroll to its lane). center=true always centers horizontally. */
  function reveal(key, { center = false, flash = true, insetR = 0, insetB = 0 } = {}) {
    const list = byKey.get(key) || [];
    let n = list.find((x) => !x.aux && !x.hidden) || list.find((x) => !x.hidden);
    if (key.startsWith('a:')) { const lane = lanes.find((l) => 'a:' + l.artist.id === key); n = lane && lane.labelNode; }
    if (!n) return false;
    const visibleH = body.clientHeight - insetB;
    if (n.isLabel) { scrollLaneIntoView(n); return true; }
    const span = view.t1 - view.t0;
    const x = G + (n.t - view.t0) * (plotW / span);
    if (center || x < G + 30 || x > W - insetR - 30) {
      const px = (plotW - insetR) / 2; // aim for the middle of the unobscured area
      const t0 = n.t - (px / plotW) * span;
      animateTo(t0, t0 + span);
    }
    if (n.lane) {
      const y = evOff + n.lane.y;
      const top = y - GROUP_H - 4, bottom = y + (n.lane.h || LANE_H) + 8;
      if (top < body.scrollTop || bottom > body.scrollTop + visibleH) body.scrollTo({ top: Math.max(0, y - visibleH / 2 + LANE_H / 2), behavior: reducedMotion() ? 'auto' : 'smooth' });
    } else {
      const to = eventScrollTop(n, visibleH);
      if (to !== null) body.scrollTo({ top: to, behavior: reducedMotion() ? 'auto' : 'smooth' });
    }
    if (flash) {
      const mark = n.cluster ? n.cluster.el : n.el; // a merged key event lights up its badge
      mark.classList.remove('flash'); void mark.getBoundingClientRect(); mark.classList.add('flash'); setTimeout(() => mark.classList.remove('flash'), 1600);
    }
    return true;
  }

  // fonts (async) and resize can change measurements
  const ro = new ResizeObserver(() => { if (root.clientWidth && (Math.abs(root.clientWidth - W) > 1 || shortMq.matches !== isShort)) { rebuild(); } });
  ro.observe(root);
  shortMq.addEventListener('change', () => { if (root.clientWidth && shortMq.matches !== isShort) rebuild(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => { if (W) rebuild(); });

  // keyboard focus on viewport
  root.tabIndex = 0;
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Timeline. Arrow keys pan, plus and minus zoom, zero fits everything. Focus a marker with Tab, then use arrow keys to move between marks.');

  return {
    rebuild, refresh, fit, openOn, goTo, reveal, setSelected, setPath, scrollToLane,
    zoomBy: (f) => zoomAt(plotW / 2, f, true),
    setViewYears(a, b) { setView(fromDecimalYear(a), fromDecimalYear(b)); },
    getViewYears: () => [toDecimalYear(view.t0), toDecimalYear(view.t1)],
    get laneCount() { return lanes.length; },
    hideTip,
  };
}
