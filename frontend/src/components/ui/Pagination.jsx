import { ChevronLeft, ChevronRight } from 'lucide-react';

/** Page list with ellipses: 1 … 4 5 6 … 12 */
function pageList(page, total) {
  const set = new Set([1, total, page - 1, page, page + 1].filter((p) => p >= 1 && p <= total));
  const sorted = [...set].sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, i) => {
    if (i && p - sorted[i - 1] > 1) out.push(`gap-${p}`);
    out.push(p);
  });
  return out;
}

export default function Pagination({ meta, onChange }) {
  if (!meta || meta.totalPages <= 1) return null;
  const { page, totalPages, total, limit } = meta;
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  const go = (p) => { onChange(p); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  const btn = 'num inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500';
  return (
    <nav aria-label="Pagination" className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row">
      <p className="num text-sm text-ink-500">Showing <b className="text-ink-800">{from}–{to}</b> of <b className="text-ink-800">{total}</b></p>
      <div className="flex items-center gap-1">
        <button type="button" className={`${btn} border border-line hover:bg-slate-50 disabled:opacity-40`} disabled={page === 1} onClick={() => go(page - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
        {pageList(page, totalPages).map((p) => (typeof p === 'string'
          ? <span key={p} className="px-1 text-ink-400" aria-hidden="true">…</span>
          : (
            <button key={p} type="button" onClick={() => go(p)} aria-current={p === page ? 'page' : undefined}
              className={`${btn} ${p === page ? 'bg-navy-800 text-white' : 'text-ink-600 hover:bg-slate-100'}`}>{p}</button>
          )))}
        <button type="button" className={`${btn} border border-line hover:bg-slate-50 disabled:opacity-40`} disabled={page === totalPages} onClick={() => go(page + 1)} aria-label="Next page"><ChevronRight className="h-4 w-4" /></button>
      </div>
    </nav>
  );
}
