/**
 * Shared colour roles for the signed-in app. Validated with the dataviz palette checker
 * (lightness band, chroma, CVD separation) in the order they are listed.
 */

/** Money states: the escrow ledger reads the same everywhere (dashboards, contracts, payments). */
export const MONEY = {
  released: { color: '#16a34a', label: 'Released' },
  held: { color: '#7c3aed', label: 'Held in escrow' },
  pending: { color: '#d97706', label: 'Not yet funded' },
  refunded: { color: '#be123c', label: 'Refunded' },
  fees: { color: '#94a3b8', label: 'Platform fees' },
};

/** Categorical series, assigned in this fixed order. A 6th+ series folds into "Other". */
export const SERIES = ['#2f5a94', '#0d9488', '#d97706', '#7c3aed', '#db2777'];
export const OTHER = '#94a3b8';

export const INK = { strong: '#0f172a', body: '#334155', muted: '#64748b', faint: '#94a3b8', grid: '#eef2f7' };

/** Colour per status for small bars/legends (labels always accompany the colour). */
export const STATUS_COLOR = {
  open: '#16a34a', active: '#16a34a', in_progress: '#2f5a94', completed: '#0f2a4a', draft: '#94a3b8', paused: '#d97706',
  closed: '#64748b', cancelled: '#be123c', pending: '#d97706', disputed: '#be123c',
  submitted: '#2f5a94', viewed: '#7c3aed', shortlisted: '#d97706', accepted: '#16a34a', rejected: '#be123c', withdrawn: '#94a3b8',
  held: '#7c3aed', released: '#16a34a', refunded: '#be123c', failed: '#be123c', release_pending: '#d97706', processing: '#2f5a94',
  under_review: '#2f5a94', awaiting_response: '#d97706', resolved: '#16a34a',
};

/** Fold a long categorical list into the first n + "Other". */
export function foldOther(rows, n = 5, key = 'value', nameKey = 'name') {
  const sorted = [...rows].sort((a, b) => Number(b[key]) - Number(a[key]));
  if (sorted.length <= n) return sorted;
  const head = sorted.slice(0, n - 1);
  const rest = sorted.slice(n - 1).reduce((s, r) => s + Number(r[key] || 0), 0);
  return [...head, { [nameKey]: 'Other', [key]: rest, other: true }];
}
