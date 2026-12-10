/** Display helpers used by the UI kit (kept here so utils/format.js stays untouched). */

const inrFull = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });

/** Indian-style compact rupees: ₹950, ₹20K, ₹1.2L, ₹3.4Cr. */
export function inrCompact(n) {
  const v = Number(n || 0);
  const a = Math.abs(v);
  const sign = v < 0 ? '-' : '';
  const trim = (x) => (x >= 100 ? Math.round(x).toString() : x.toFixed(1).replace(/\.0$/, ''));
  if (a >= 1e7) return `${sign}₹${trim(a / 1e7)}Cr`;
  if (a >= 1e5) return `${sign}₹${trim(a / 1e5)}L`;
  if (a >= 1e3) return `${sign}₹${trim(a / 1e3)}K`;
  return `${sign}₹${Math.round(a)}`;
}

/** Whole rupees with Indian grouping: ₹1,20,000 */
export const inr = (n) => inrFull.format(Number(n || 0));

/** Compact plain numbers: 1.2K, 3.4L */
export function numCompact(n) {
  const v = Number(n || 0);
  if (Math.abs(v) >= 1e5) return `${(v / 1e5).toFixed(1).replace(/\.0$/, '')}L`;
  if (Math.abs(v) >= 1e3) return `${(v / 1e3).toFixed(1).replace(/\.0$/, '')}K`;
  return String(Math.round(v * 100) / 100);
}

/** Parse "₹20,000.00" (or a number) back to a number; returns null when it is not money-like. */
export function parseMoney(value) {
  if (typeof value === 'number') return value;
  if (typeof value !== 'string' || !/^-?\s*₹/.test(value.trim())) return null;
  const n = Number(value.replace(/[^\d.-]/g, ''));
  return Number.isFinite(n) ? n : null;
}

/** Budget range in compact form: ₹10K – ₹20K (/hr) */
export function budgetCompact(job) {
  if (!job) return '';
  const min = Number(job.budget_min || 0);
  const max = Number(job.budget_max || 0);
  const range = min && max && min !== max ? `${inrCompact(min)} – ${inrCompact(max)}` : inrCompact(max || min);
  return job.budget_type === 'hourly' ? `${range}/hr` : range;
}

/** Stable hash of a string (for deterministic colours). */
export function hashString(s = '') {
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

export const plural = (n, word, many = `${word}s`) => `${n} ${Number(n) === 1 ? word : many}`;
