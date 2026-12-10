import { Loader2 } from 'lucide-react';

export default function Spinner({ className = 'h-5 w-5' }) {
  return <Loader2 className={`animate-spin text-navy-600 ${className}`} aria-hidden="true" />;
}

export function PageLoader({ label = 'Loading...' }) {
  return (
    <div className="flex min-h-[40vh] flex-col items-center justify-center gap-3 text-ink-500" role="status" aria-live="polite">
      <span className="relative flex h-10 w-10 items-center justify-center">
        <span className="absolute inset-0 rounded-full border-2 border-navy-100" />
        <span className="absolute inset-0 animate-spin rounded-full border-2 border-transparent border-t-accent-500" />
      </span>
      <span className="text-sm">{label}</span>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Skeletons: use these instead of spinners for lists and cards.       */
/* ------------------------------------------------------------------ */

/** A single shimmering block. Pass sizing via className, e.g. "h-4 w-32". */
export function Skeleton({ className = 'h-4 w-full', rounded = '' }) {
  return <span aria-hidden="true" className={`skeleton block ${rounded} ${className}`} />;
}

/** Several text lines. */
export function SkeletonText({ lines = 3, className = '' }) {
  return (
    <span className={`block space-y-2 ${className}`} aria-hidden="true">
      {Array.from({ length: lines }).map((_, i) => <Skeleton key={i} className={`h-3 ${i === lines - 1 ? 'w-2/3' : 'w-full'}`} />)}
    </span>
  );
}

/** Generic card skeleton (avatar + lines), good for most list items. */
export function SkeletonCard({ avatar = true, lines = 3, className = '' }) {
  return (
    <div className={`card p-5 ${className}`} aria-hidden="true">
      <div className="flex items-center gap-3">
        {avatar && <Skeleton className="h-11 w-11" rounded="!rounded-full" />}
        <div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-1/2" /><Skeleton className="h-3 w-1/3" /></div>
      </div>
      <SkeletonText lines={lines} className="mt-4" />
    </div>
  );
}

/** List of skeleton cards with a screen-reader status. layout: 'list' | 'grid' */
export function SkeletonList({ count = 4, layout = 'list', avatar = true, lines = 3, gridClass = 'sm:grid-cols-2 xl:grid-cols-3' }) {
  return (
    <div role="status" aria-live="polite" className={layout === 'grid' ? `grid gap-4 ${gridClass}` : 'space-y-4'}>
      <span className="sr-only">Loading…</span>
      {Array.from({ length: count }).map((_, i) => <SkeletonCard key={i} avatar={avatar} lines={lines} />)}
    </div>
  );
}

/** Table rows skeleton. */
export function SkeletonRows({ rows = 5, cols = 4 }) {
  return (
    <div className="divide-y divide-slate-100" role="status" aria-live="polite">
      <span className="sr-only">Loading…</span>
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex items-center gap-4 px-4 py-3.5">
          {Array.from({ length: cols }).map((__, c) => <Skeleton key={c} className={`h-3.5 ${c === 0 ? 'w-1/3' : 'flex-1'}`} />)}
        </div>
      ))}
    </div>
  );
}
