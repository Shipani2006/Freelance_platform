/** Loading placeholders shaped like the content they stand in for. */
export function Skeleton({ className = 'h-4 w-full' }) {
  return <span aria-hidden="true" className={`block animate-pulse rounded-md bg-slate-200/70 motion-reduce:animate-none ${className}`} />;
}

export function SkeletonText({ lines = 3 }) {
  return (
    <div className="space-y-2">
      {Array.from({ length: lines }, (_, i) => <Skeleton key={i} className={`h-3.5 ${i === lines - 1 ? 'w-2/3' : 'w-full'}`} />)}
    </div>
  );
}

export function SkeletonKpis({ count = 4 }) {
  return (
    <div className={`grid gap-4 sm:grid-cols-2 ${count >= 4 ? 'xl:grid-cols-4' : 'lg:grid-cols-3'}`}>
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="card p-5">
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="mt-3 h-7 w-32" />
          <Skeleton className="mt-3 h-3 w-20" />
        </div>
      ))}
    </div>
  );
}

export function SkeletonCard({ height = 'h-64', title = true }) {
  return (
    <div className="card p-5">
      {title && <Skeleton className="mb-4 h-4 w-40" />}
      <Skeleton className={`${height} w-full`} />
    </div>
  );
}

export function SkeletonRows({ rows = 6, avatar = false }) {
  return (
    <ul className="divide-y divide-slate-100" aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => (
        <li key={i} className="flex items-center gap-3 px-5 py-4">
          {avatar && <Skeleton className="h-10 w-10 shrink-0 rounded-full" />}
          <div className="flex-1 space-y-2">
            <Skeleton className="h-3.5 w-1/2" />
            <Skeleton className="h-3 w-1/3" />
          </div>
          <Skeleton className="h-6 w-20" />
        </li>
      ))}
    </ul>
  );
}

export function SkeletonTable({ rows = 8, cols = 5 }) {
  return (
    <div className="overflow-hidden" aria-busy="true" aria-label="Loading">
      <div className="flex gap-4 border-b border-slate-100 bg-slate-50 px-4 py-3">
        {Array.from({ length: cols }, (_, i) => <Skeleton key={i} className="h-3 flex-1" />)}
      </div>
      {Array.from({ length: rows }, (_, r) => (
        <div key={r} className="flex gap-4 border-b border-slate-100 px-4 py-3.5 last:border-0">
          {Array.from({ length: cols }, (_, i) => <Skeleton key={i} className={`h-3.5 flex-1 ${i === 0 ? 'max-w-[40%]' : ''}`} />)}
        </div>
      ))}
    </div>
  );
}

/** Generic dashboard-shaped page skeleton. */
export function PageSkeleton({ kpis = 4 }) {
  return (
    <div className="space-y-6">
      <div><Skeleton className="h-7 w-64" /><Skeleton className="mt-2 h-4 w-80" /></div>
      {kpis > 0 && <SkeletonKpis count={kpis} />}
      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2"><SkeletonCard height="h-72" /></div>
        <SkeletonCard height="h-72" />
      </div>
    </div>
  );
}
