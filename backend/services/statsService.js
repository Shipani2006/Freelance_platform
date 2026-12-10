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
 * The SQL must contain ? placeholders for params and use :months for the start date.
 */
export async function monthlySeries(sql, params = [], months = 6, conn) {
  const keys = lastMonths(months);
  const rows = await query(sql, [...params, `${keys[0]}-01`], conn);
  const map = Object.fromEntries(rows.map((r) => [r.ym, Number(r.value) || 0]));
  return keys.map((k) => ({ month: label(k), key: k, value: map[k] || 0 }));
}
