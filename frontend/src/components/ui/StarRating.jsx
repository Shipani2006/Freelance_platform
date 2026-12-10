import { useState } from 'react';
import { Star } from 'lucide-react';

/** Display-only rating. Partial stars are drawn by clipping a filled star. */
export function Stars({ value = 0, count, size = 'h-4 w-4', showValue = true, className = '' }) {
  const v = Math.max(0, Math.min(5, Number(value) || 0));
  return (
    <span className={`inline-flex items-center gap-1 ${className}`} aria-label={`Rated ${v.toFixed(1)} out of 5${count !== undefined ? `, ${count} reviews` : ''}`} role="img">
      <span className="inline-flex" aria-hidden="true">
        {[1, 2, 3, 4, 5].map((i) => {
          const fill = Math.max(0, Math.min(1, v - (i - 1)));
          return (
            <span key={i} className={`relative inline-block ${size}`}>
              <Star className={`absolute inset-0 ${size} text-slate-300`} />
              {fill > 0 && (
                <span className="absolute inset-0 overflow-hidden" style={{ width: `${fill * 100}%` }}>
                  <Star className={`${size} fill-amber-400 text-amber-400`} />
                </span>
              )}
            </span>
          );
        })}
      </span>
      {showValue && <span className="num text-sm font-semibold text-ink-800" aria-hidden="true">{v > 0 ? v.toFixed(1) : 'New'}</span>}
      {count !== undefined && <span className="num text-sm text-ink-400" aria-hidden="true">({count})</span>}
    </span>
  );
}

/** Compact "★ 4.8 (12)" pill. */
export function RatingPill({ value = 0, count, className = '' }) {
  const v = Number(value) || 0;
  return (
    <span className={`num inline-flex items-center gap-1 text-sm ${className}`} aria-label={v ? `Rated ${v.toFixed(1)} out of 5` : 'No ratings yet'}>
      <Star className="h-4 w-4 fill-amber-400 text-amber-400" aria-hidden="true" />
      <b className="font-semibold text-ink-800">{v ? v.toFixed(1) : 'New'}</b>
      {count !== undefined && v > 0 && <span className="text-ink-400">({count})</span>}
    </span>
  );
}

/** Input 1-5 stars with hover preview and keyboard support. */
export function StarInput({ label, value, onChange }) {
  const [hover, setHover] = useState(0);
  const shown = hover || value;
  const words = ['', 'Poor', 'Fair', 'Good', 'Very good', 'Excellent'];
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-sm text-ink-700">{label}</span>
      <span className="inline-flex items-center gap-2">
        <span className="hidden w-16 text-right text-xs text-ink-500 sm:inline">{words[shown] || ''}</span>
        <span className="inline-flex" role="radiogroup" aria-label={label} onMouseLeave={() => setHover(0)}>
          {[1, 2, 3, 4, 5].map((i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={value === i}
              onClick={() => onChange(i)}
              onMouseEnter={() => setHover(i)}
              className="rounded p-0.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              aria-label={`${label}: ${i} star${i > 1 ? 's' : ''}`}
            >
              <Star className={`h-6 w-6 transition-colors ${i <= shown ? 'fill-amber-400 text-amber-400' : 'text-slate-300'}`} />
            </button>
          ))}
        </span>
      </span>
    </div>
  );
}

/**
 * Rating breakdown: big average, star distribution bars and per-category averages.
 * summary = { count, overall, quality, communication, timeliness, professionalism, s1..s5 }
 */
export function RatingBreakdown({ summary, className = '' }) {
  if (!summary || !Number(summary.count)) return null;
  const count = Number(summary.count);
  const cats = [['Quality', summary.quality], ['Communication', summary.communication], ['Timeliness', summary.timeliness], ['Professionalism', summary.professionalism]]
    .filter(([, v]) => v !== undefined && v !== null);
  return (
    <div className={`grid gap-6 sm:grid-cols-[auto_1fr_1fr] ${className}`}>
      <div className="flex flex-col items-start justify-center sm:pr-4">
        <p className="num font-display text-5xl font-bold leading-none text-ink-900">{Number(summary.overall).toFixed(1)}</p>
        <Stars value={summary.overall} showValue={false} className="mt-2" />
        <p className="mt-1 text-xs text-ink-500">{count} review{count === 1 ? '' : 's'}</p>
      </div>
      <ul className="space-y-1.5" aria-label="Star distribution">
        {[5, 4, 3, 2, 1].map((s) => {
          const n = Number(summary[`s${s}`] || 0);
          return (
            <li key={s} className="flex items-center gap-2 text-xs">
              <span className="num w-3 text-ink-500">{s}</span>
              <Star className="h-3 w-3 fill-amber-400 text-amber-400" aria-hidden="true" />
              <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                <span className="block h-full rounded-full bg-amber-400" style={{ width: `${(n / count) * 100}%` }} />
              </span>
              <span className="num w-5 text-right text-ink-500">{n}</span>
            </li>
          );
        })}
      </ul>
      <ul className="space-y-2" aria-label="Ratings by category">
        {cats.map(([label, v]) => (
          <li key={label} className="text-xs">
            <div className="flex justify-between"><span className="text-ink-600">{label}</span><span className="num font-semibold text-ink-800">{Number(v).toFixed(1)}</span></div>
            <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-slate-100">
              <span className="block h-full rounded-full bg-navy-700" style={{ width: `${(Number(v) / 5) * 100}%` }} />
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
