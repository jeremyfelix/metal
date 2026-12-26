// Anniversary arithmetic: pure logic (no DOM), so it also runs under Node.
// "Today" is a calendar day {y,m,d}; day sums are done in UTC ms of those parts, so DST cannot shift anything.
import { DAY, parseParts } from './dates.js';

const utc = (y, m, d) => Date.UTC(y, m - 1, d);
const leap = (y) => (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
const observed = (y, m, d) => (m === 2 && d === 29 && !leap(y) ? 28 : d); // Feb 29 is marked on Feb 28
const lastOfMonth = (y, m) => Date.UTC(y, m, 0);

export const isMilestone = (years) => years > 0 && years % 5 === 0;
export const isMajor = (years) => years > 0 && (years % 10 === 0 || years % 25 === 0);

/** The visitor's local date, or `override` ('YYYY-MM-DD') when that is a real calendar date. */
export function localToday(override) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(override || '')) {
    const [y, m, d] = override.split('-').map(Number);
    const t = new Date(utc(y, m, d));
    if (t.getUTCFullYear() === y && t.getUTCMonth() === m - 1 && t.getUTCDate() === d) return { y, m, d };
  }
  const n = new Date();
  return { y: n.getFullYear(), m: n.getMonth() + 1, d: n.getDate() };
}

// Year-precision items (and anything unparseable) have no anniversary.
function parts(it) {
  if (it.prec !== 'day' && it.prec !== 'month') return null;
  const p = parseParts(it.date);
  return p && p.m && (it.prec === 'month' || p.d) ? p : null;
}

// month-only entries follow the dated ones of their month
const order = (e) => e.date.y * 10000 + e.date.m * 100 + (e.date.d || 32);

/** Next anniversary of each item: day precision within [today, a year on); month precision from this month on. */
export function upcoming(items, today, { every = false } = {}) {
  const now = utc(today.y, today.m, today.d);
  const out = [];
  for (const it of items) {
    const p = parts(it);
    if (!p) continue;
    let y, d = null, inDays = null;
    if (it.prec === 'day') {
      y = today.y;
      if (utc(y, p.m, observed(y, p.m, p.d)) < now) y++;
      d = observed(y, p.m, p.d);
      inDays = Math.round((utc(y, p.m, d) - now) / DAY);
    } else y = p.m >= today.m ? today.y : today.y + 1;
    const years = y - p.y;
    if (years > 0 && (every || isMilestone(years))) out.push({ it, years, date: { y, m: p.m, d }, inDays, prec: it.prec });
  }
  return out.sort((a, b) => order(a) - order(b) || weight(b) - weight(a));
}

/** Anniversaries that passed in the `days` days before today, newest first (inDays is negative). */
export function recent(items, today, { every = false, days = 30 } = {}) {
  const now = utc(today.y, today.m, today.d);
  const out = [];
  for (const it of items) {
    const p = parts(it);
    if (!p) continue;
    let y = today.y, d = null, inDays = null, ago;
    if (it.prec === 'day') {
      if (utc(y, p.m, observed(y, p.m, p.d)) >= now) y--;
      d = observed(y, p.m, p.d);
      inDays = Math.round((utc(y, p.m, d) - now) / DAY);
      ago = -inDays;
    } else {
      if (p.m >= today.m) y--;
      ago = Math.round((now - lastOfMonth(y, p.m)) / DAY);
    }
    const years = y - p.y;
    if (ago <= days && years > 0 && (every || isMilestone(years))) out.push({ it, years, date: { y, m: p.m, d }, inDays, prec: it.prec });
  }
  return out.sort((a, b) => order(b) - order(a) || weight(b) - weight(a));
}

// within one date: landmarks first, then releases
const weight = (e) => (e.it.landmark ? 2 : 0) + (e.it.kind === 'release' ? 1 : 0);

/** For the masthead: today's milestones (best first), else the best one on the next day that has any. */
export function headline(items, today) {
  const dated = upcoming(items, today).filter((e) => e.prec === 'day');
  if (!dated.length) return null;
  const best = dated.filter((e) => e.inDays === dated[0].inDays).sort((a, b) => weight(b) - weight(a));
  return { isToday: dated[0].inDays === 0, entry: best[0], more: best.length - 1 };
}
