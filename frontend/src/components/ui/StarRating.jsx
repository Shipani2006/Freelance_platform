import { Star } from 'lucide-react';

/** Display-only rating. */
export function Stars({ value = 0, count, size = 'h-4 w-4' }) {
  const v = Number(value) || 0;
  return (
    <span className="inline-flex items-center gap-1">
      <span className="inline-flex">
        {[1, 2, 3, 4, 5].map((i) => (
          <Star key={i} className={`${size} ${i <= Math.round(v) ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
        ))}
      </span>
      <span className="text-sm font-medium text-slate-700">{v.toFixed(1)}</span>
      {count !== undefined && <span className="text-sm text-slate-400">({count})</span>}
    </span>
  );
}

/** Input 1-5 stars. */
export function StarInput({ label, value, onChange }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-sm text-slate-700">{label}</span>
      <span className="inline-flex">
        {[1, 2, 3, 4, 5].map((i) => (
          <button key={i} type="button" onClick={() => onChange(i)} className="p-0.5" aria-label={`${label}: ${i} star${i > 1 ? 's' : ''}`}>
            <Star className={`h-6 w-6 ${i <= value ? 'fill-amber-400 text-amber-400' : 'text-slate-300 hover:text-amber-300'}`} />
          </button>
        ))}
      </span>
    </div>
  );
}
