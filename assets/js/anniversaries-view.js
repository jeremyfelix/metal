// Anniversaries: what turns another year older today and over the next 12 months.
import { upcoming, recent, isMajor } from './anniversaries.js';
import { MONTH_NAMES, formatDate } from './dates.js';
import { makeImg } from './images.js';
import { genreClass, catClass, catMeta, typeMeta, releasePath, eventPath } from './meta.js';
import { shapeIcon } from './chronicle.js';

const h = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; };
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const RECENT_DAYS = 30;

const weekday = (d) => DAYS[new Date(Date.UTC(d.y, d.m - 1, d.d)).getUTCDay()];
const count = (n, word, plural) => `${n} ${n === 1 ? word : plural || word + 's'}`;
function relative(n) {
  if (n === 0) return 'Today';
  if (n === 1) return 'Tomorrow';
  if (n === -1) return 'Yesterday';
  return n > 0 ? `in ${n} days` : `${-n} days ago`;
}

export function createAnniversaries({ root, model, store, filter, onSelect, today }) {
  // The head is built once, so the toggle keeps focus and the status line is announced when it changes.
  const head = h('header', 'an-head');
  const title = h('h2', 'an-title');
  const seg = h('div', 'an-seg'); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', 'Which anniversaries');
  const modeBtn = (label, ay) => {
    const b = h('button', 'an-seg-btn', label); b.type = 'button';
    b.addEventListener('click', () => store.set({ ay }));
    seg.appendChild(b);
    return b;
  };
  const btnMilestones = modeBtn('Milestones', false), btnEvery = modeBtn('Every year', true);
  const controls = h('div', 'an-controls');
  controls.append(seg, h('p', 'an-hint', 'Milestones are every fifth year.'));
  const status = h('p', 'chr-status'); status.setAttribute('role', 'status');
  head.append(h('p', 'an-eyebrow', 'Anniversaries as of'), title, controls, status);
  const body = h('div', 'an-body');
  root.replaceChildren(head, body);

  let dirty = true;
  let selectedKey = null;
  let shown = []; // keys in display order
  let recentOpen = false;

  function build() {
    const st = store.get();
    const now = today();
    const opts = { every: st.ay };
    const items = model.items.filter((it) => filter.passes(it) && filter.matches(it));
    const ahead = upcoming(items, now, opts);
    const past = recent(items, now, { ...opts, days: RECENT_DAYS });
    const todays = ahead.filter((e) => e.inDays === 0);
    const later = ahead.filter((e) => e.inDays !== 0);

    title.textContent = `${weekday(now)}, ${MONTHS[now.m - 1]} ${now.d}, ${now.y}`;
    btnMilestones.setAttribute('aria-pressed', String(!st.ay));
    btnEvery.setAttribute('aria-pressed', String(st.ay));
    const line = `${count(ahead.length, st.ay ? 'anniversary' : 'milestone anniversary', st.ay ? 'anniversaries' : 'milestone anniversaries')} today and in the next 12 months`;
    if (status.textContent !== line) status.textContent = line;

    const old = body.querySelector('.an-past');
    if (old) recentOpen = old.open;
    body.replaceChildren();

    if (past.length) {
      const det = h('details', 'an-past'); det.open = recentOpen;
      det.appendChild(h('summary', null, `Just passed · ${past.length} in the last ${RECENT_DAYS} days`));
      det.appendChild(list(past, st, now));
      body.appendChild(det);
    }
    if (todays.length) {
      const sec = section('an-today', 'Today');
      sec.appendChild(list(todays, st, now));
      body.appendChild(sec);
    } else if (later.length) body.appendChild(h('p', 'an-quiet', st.ay ? 'No anniversaries fall today.' : 'No milestone anniversaries fall today.'));

    let month = '', ul = null;
    for (const e of later) {
      const name = `${MONTHS[e.date.m - 1]} ${e.date.y}`;
      if (name !== month) {
        month = name;
        const sec = section('an-month', name);
        ul = h('ul', 'an-items'); sec.appendChild(ul); body.appendChild(sec);
      }
      ul.appendChild(row(e, st, now));
    }

    if (!ahead.length) {
      const box = h('div', 'an-empty');
      box.appendChild(h('p', null, 'Nothing matches the current filters.'));
      if (!st.ay && upcoming(items, now, { every: true }).length) {
        const b = h('button', 'btn', 'Show every year'); b.type = 'button';
        b.addEventListener('click', () => { store.set({ ay: true }); btnEvery.focus(); });
        box.appendChild(b);
      }
      body.appendChild(box);
    }

    const unknown = items.filter((it) => it.prec === 'year').length;
    if (unknown) body.appendChild(h('p', 'an-foot', `${count(unknown, 'entry that passes the filters is', 'entries that pass the filters are')} left out because only the year is known.`));

    // An entry can be both "just passed" and upcoming (every-year mode): keep the upcoming place, which is always visible.
    const aheadKeys = new Set(ahead.map((e) => e.it.key));
    shown = [...past.filter((e) => !aheadKeys.has(e.it.key)), ...ahead].map((e) => e.it.key);
    dirty = false;
    applySelected();
  }

  function section(cls, text) {
    const sec = h('section', cls);
    const hd = h('h3', 'an-sec-h', text);
    sec.appendChild(hd);
    return sec;
  }

  function list(entries, st, now) {
    const ul = h('ul', 'an-items');
    for (const e of entries) ul.appendChild(row(e, st, now));
    return ul;
  }

  function row(e, st, now) {
    const { it, years, date, inDays } = e;
    const release = it.kind === 'release';
    const li = h('li', 'an-li');
    const b = h('button', 'an-item ' + (release ? genreClass(it.genre) : catClass(it.category))); b.type = 'button'; b.dataset.key = it.key;
    if (isMajor(years)) b.classList.add('major');
    if ((st.tf && !filter.thrash(it)) || !filter.inHighlight(it)) b.classList.add('is-dim');

    const unit = years === 1 ? 'year' : 'years';
    const num = h('span', 'an-num');
    num.append(h('span', 'an-n', String(years)), h('span', 'an-unit', unit));

    // "Thu, Jan 14 · in 12 days", or for month precision "Sometime in January"
    const when = date.d ? `${weekday(date).slice(0, 3)}, ${MONTH_NAMES[date.m - 1]} ${date.d}` : `Sometime in ${MONTHS[date.m - 1]}`;
    let rel = date.d ? relative(inDays) : '';
    if (!date.d && date.y === now.y && date.m === now.m) rel = 'This month';
    const main = h('span', 'an-main');
    const line = h('span', 'an-when');
    line.appendChild(h('span', 'an-date', when));
    if (rel) line.appendChild(h('span', 'an-rel', rel));
    const name = h('span', 'an-name');
    name.append(shapeIcon(release ? releasePath(it.type, 5.4) : eventPath(it.category, 5.4), release ? 'mk-icon' : 'ev-icon'), h('span', 'an-t', it.title));
    const who = it.artists.map((a) => a.name).join(', ');
    const kind = release ? typeMeta(it.type).label : catMeta(it.category).label;
    const orig = formatDate(it.date, it.prec);
    main.append(line, name, h('span', 'an-sub', [who, kind].filter(Boolean).join(' · ')), h('span', 'an-orig', 'Original date: ' + orig));

    b.append(num, main);
    if (release && it.img) {
      const box = h('span', 'chr-thumb');
      box.appendChild(makeImg(it.img, `Cover of ${it.title}${it.artist ? ' by ' + it.artist.name : ''}`, 'chr-thumb-img', 56, 56, box));
      b.appendChild(box);
    }
    const spoken = date.d ? `${weekday(date)}, ${MONTHS[date.m - 1]} ${date.d}, ${date.y}, ${rel}` : `sometime in ${MONTHS[date.m - 1]} ${date.y}`;
    b.setAttribute('aria-label', `${it.title}, ${who || kind}, ${years} ${unit}, ${spoken}, original date ${orig}`);
    li.appendChild(b);
    return li;
  }

  body.addEventListener('click', (e) => { const b = e.target.closest('.an-item'); if (b) onSelect(b.dataset.key); });

  const rowsFor = (key) => [...body.querySelectorAll(`.an-item[data-key="${CSS.escape(key)}"]`)];
  // the row to scroll to: the upcoming one if there is one, else the one under "Just passed" (which is opened)
  function reveal(key) {
    const rows = rowsFor(key);
    const n = rows.find((r) => !r.closest('.an-past')) || rows[0];
    if (!n) return null;
    const det = n.closest('.an-past');
    if (det) det.open = recentOpen = true;
    n.scrollIntoView({ block: 'center' });
    return n;
  }

  function applySelected() {
    body.querySelectorAll('.an-item.is-selected').forEach((n) => n.classList.remove('is-selected'));
    if (selectedKey) rowsFor(selectedKey).forEach((n) => n.classList.add('is-selected'));
  }

  const render = () => { if (dirty) build(); };

  return {
    markDirty() { dirty = true; },
    render,
    keys() { render(); return shown.slice(); },
    setSelected(key) { selectedKey = key; applySelected(); },
    scrollToSelected() { if (selectedKey) reveal(selectedKey); },
    scrollToKey(key) {
      const n = reveal(key);
      if (n) { n.classList.remove('flash'); void n.offsetWidth; n.classList.add('flash'); }
    },
  };
}
