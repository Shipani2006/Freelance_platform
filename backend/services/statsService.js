import { query } from '../config/db.js';

/** Last n month keys, oldest first: ['2026-07', ..., '2026-12'] */
export function lastMonths(n = 6) {
  const out = [];
  const d = new Date();
  d.setDate(1);
  for (let i = n - 1; i >= 0; i -= 1) {
    const m = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push(`${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}`);
  }
  return out;
}

const label = (key) => new Date(`${key}-01T00:00:00`).toLocaleString('en-US', { month: 'short', year: '2-digit' });

/**
 * Monthly series from SQL returning rows { ym, value } (ym = 'YYYY-MM'). Missing months are zero-filled.
 * The SQL must contain ? placeholders for params followed by one final ? for the start date.
 */
export async function monthlySeries(sql, params = [], months = 6, conn) {
  const keys = lastMonths(months);
  const rows = await query(sql, [...params, `${keys[0]}-01`], conn);
  const map = Object.fromEntries(rows.map((r) => [r.ym, Number(r.value) || 0]));
  return keys.map((k) => ({ month: label(k), key: k, value: map[k] || 0 }));
}

/**
 * Multi-column monthly series. SQL returns rows { ym, <col1>, <col2>, ... }; the final ? is the start date.
 * Result: [{ month, key, col1, col2, ... }] with zero-filled months.
 */
export async function monthlyMulti(sql, params = [], cols = [], months = 12) {
  const keys = lastMonths(months);
  const rows = await query(sql, [...params, `${keys[0]}-01`]);
  const map = Object.fromEntries(rows.map((r) => [r.ym, r]));
  return keys.map((k) => ({
    month: label(k),
    key: k,
    ...Object.fromEntries(cols.map((c) => [c, Number(map[k]?.[c]) || 0])),
  }));
}

/** Join several single-value series ({month,key,value}) into one row per month: { month, key, a, b }. */
export function zipSeries(map) {
  const names = Object.keys(map);
  const base = map[names[0]] || [];
  return base.map((row, i) => ({
    month: row.month,
    key: row.key,
    ...Object.fromEntries(names.map((n) => [n, Number(map[n][i]?.value) || 0])),
  }));
}

/** Percent change (rounded) from prev to cur; null when there is no meaningful base. */
export function pctChange(cur, prev) {
  const c = Number(cur) || 0;
  const p = Number(prev) || 0;
  if (!p) return c ? null : 0;
  return Math.round(((c - p) / p) * 100);
}

/**
 * SQL fragment pair for rolling windows: last 30 days vs the 30 days before.
 * Usage: SUM(CASE WHEN ${inWindow('paid_at', 0)} THEN amount END)
 */
export const inWindow = (col, n) => (n === 0
  ? `${col} >= NOW() - INTERVAL 30 DAY`
  : `${col} >= NOW() - INTERVAL 60 DAY AND ${col} < NOW() - INTERVAL 30 DAY`);

/** Rows [{status, n}] → [{ name, value }] in a fixed order (missing statuses become 0). */
export function statusRows(rows, order) {
  const map = Object.fromEntries(rows.map((r) => [r.status, Number(r.n) || 0]));
  const names = order || Object.keys(map);
  return names.map((name) => ({ name, value: map[name] || 0 }));
}

const inrFmt = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
export const inr = (n) => inrFmt.format(Number(n) || 0);
export const plural = (n, word, many = `${word}s`) => `${n} ${Number(n) === 1 ? word : many}`;

/**
 * Plain-language trend sentence. tone: 'good' | 'bad' | 'neutral' (direction-aware via upIsGood).
 * Returns null when both periods are zero.
 */
export function trendInsight(subject, cur, prev, { money = false, upIsGood = true, period = 'the previous 30 days' } = {}) {
  const c = Number(cur) || 0;
  const p = Number(prev) || 0;
  if (!c && !p) return null;
  const fmt = money ? inr : (v) => Number(v).toLocaleString('en-IN');
  if (!p) return { tone: upIsGood ? 'good' : 'bad', text: `${subject} reached ${fmt(c)} in the last 30 days, up from nothing in ${period}.` };
  const d = pctChange(c, p);
  if (d === 0) return { tone: 'neutral', text: `${subject} held steady at ${fmt(c)} over the last 30 days.` };
  const up = d > 0;
  return {
    tone: up === upIsGood ? 'good' : 'bad',
    text: `${subject} ${up ? 'up' : 'down'} ${Math.abs(d)}% vs ${period} (${fmt(c)} vs ${fmt(p)}).`,
  };
}
