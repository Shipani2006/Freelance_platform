import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({ meta, onChange }) {
  if (!meta || meta.totalPages <= 1) return null;
  const { page, totalPages, total, limit } = meta;
  const from = (page - 1) * limit + 1;
  const to = Math.min(page * limit, total);
  const pages = [];
  for (let p = Math.max(1, page - 2); p <= Math.min(totalPages, page + 2); p += 1) pages.push(p);

  const btn = 'inline-flex h-8 min-w-8 items-center justify-center rounded-md border px-2 text-sm';
  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row">
      <p className="text-sm text-slate-500">Showing <b>{from}</b>–<b>{to}</b> of <b>{total}</b></p>
      <div className="flex items-center gap-1">
        <button type="button" className={`${btn} border-slate-200 disabled:opacity-40`} disabled={page === 1} onClick={() => onChange(page - 1)} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></button>
        {pages.map((p) => (
          <button key={p} type="button" onClick={() => onChange(p)} className={`${btn} ${p === page ? 'border-navy-800 bg-navy-800 text-white' : 'border-slate-200 hover:bg-slate-50'}`}>{p}</button>
        ))}
        <button type="button" className={`${btn} border-slate-200 disabled:opacity-40`} disabled={page === totalPages} onClick={() => onChange(page + 1)} aria-label="Next page"><ChevronRight className="h-4 w-4" /></button>
      </div>
    </div>
  );
}
