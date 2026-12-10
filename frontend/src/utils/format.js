const CURRENCY = 'INR';

export const money = (n, currency = CURRENCY) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 2 }).format(Number(n || 0));

export const compactMoney = (n) => `₹${new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(Number(n || 0))}`;

const toDate = (d) => (d ? new Date(String(d).includes('T') || String(d).length <= 10 ? d : `${String(d).replace(' ', 'T')}`) : null);

export const date = (d) => (d ? toDate(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const dateTime = (d) => (d ? toDate(d).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—');
export const time = (d) => (d ? toDate(d).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : '');

export function timeAgo(d) {
  if (!d) return '';
  const s = Math.floor((Date.now() - toDate(d).getTime()) / 1000);
  if (s < 60) return 'just now';
  const units = [[31536000, 'y'], [2592000, 'mo'], [604800, 'w'], [86400, 'd'], [3600, 'h'], [60, 'm']];
  for (const [secs, label] of units) if (s >= secs) return `${Math.floor(s / secs)}${label} ago`;
  return 'just now';
}

export const titleCase = (s = '') => String(s).replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

export const budgetLabel = (job) =>
  job.budget_type === 'hourly'
    ? `${money(job.budget_min)} - ${money(job.budget_max)} /hr`
    : `${money(job.budget_min)} - ${money(job.budget_max)}`;

export const fileSize = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);

export const initials = (name = '') => name.split(' ').filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
