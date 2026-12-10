import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowUpRight, Inbox, RotateCw } from 'lucide-react';
import Button from '../ui/Button.jsx';
import { Sparkline } from './Charts.jsx';
import AnimatedNumber from '../motion/AnimatedNumber.jsx';

/** Card with a header row (title, optional description and right-side action). */
export function Panel({ title, description, action, children, className = '', bodyClass = 'p-5', footer }) {
  return (
    <section className={`card flex flex-col ${className}`}>
      {(title || action) && (
        <header className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="min-w-0">
            {title && <h2 className="text-base font-semibold text-slate-900">{title}</h2>}
            {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
          </div>
          {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
        </header>
      )}
      <div className={`flex-1 ${bodyClass}`}>{children}</div>
      {footer && <footer className="border-t border-slate-100 px-5 py-3 text-sm">{footer}</footer>}
    </section>
  );
}

export function PanelLink({ to, children = 'View all' }) {
  return <Link to={to} className="inline-flex items-center gap-1 text-xs font-semibold text-navy-600 hover:text-navy-800">{children}<ArrowUpRight className="h-3.5 w-3.5" /></Link>;
}

/**
 * KPI tile. `trend` = array of monthly numbers for a sparkline; `delta` = % vs previous period.
 */
export function Kpi({ label, value, hint, icon: Icon, to, trend, trendColor, delta, tone = 'navy' }) {
  const tones = {
    navy: 'bg-navy-50 text-navy-700', green: 'bg-emerald-50 text-emerald-700', violet: 'bg-violet-50 text-violet-700',
    amber: 'bg-amber-50 text-amber-700', rose: 'bg-rose-50 text-rose-700', blue: 'bg-blue-50 text-blue-700', slate: 'bg-slate-100 text-slate-600',
  };
  const body = (
    <>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-slate-500">{label}</p>
        {Icon && <span className={`rounded-lg p-2 ${tones[tone] || tones.navy}`}><Icon className="h-4 w-4" /></span>}
      </div>
      <div className="mt-1 flex items-end justify-between gap-3">
        <p className="truncate text-2xl font-bold tabular-nums tracking-tight text-slate-900"><AnimatedNumber value={value} /></p>
        {trend && <Sparkline values={trend} color={trendColor} />}
      </div>
      <div className="mt-1 flex items-center gap-2 text-xs">
        {delta !== undefined && delta !== null && Number.isFinite(delta) && (
          <span className={`font-semibold ${delta > 0 ? 'text-emerald-700' : delta < 0 ? 'text-rose-700' : 'text-slate-500'}`}>
            {delta > 0 ? '+' : ''}{delta}%
          </span>
        )}
        {hint && <span className="truncate text-slate-500">{hint}</span>}
      </div>
    </>
  );
  const cls = 'card block p-5';
  return to ? <Link to={to} className={`${cls} transition hover:border-navy-300 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-navy-100`}>{body}</Link> : <div className={cls}>{body}</div>;
}

/** Percent change of the last value vs the one before (null when not meaningful). */
export function deltaOf(series = [], key = 'value') {
  if (series.length < 2) return null;
  const a = Number(series[series.length - 2][key]);
  const b = Number(series[series.length - 1][key]);
  if (!a) return null;
  return Math.round(((b - a) / a) * 100);
}

export function EmptyBlock({ icon: Icon = Inbox, title, message, action, compact = false }) {
  return (
    <div className={`flex flex-col items-center justify-center text-center ${compact ? 'px-4 py-8' : 'px-6 py-14'}`}>
      <span className="mb-3 rounded-full bg-slate-100 p-3"><Icon className="h-6 w-6 text-slate-400" /></span>
      <h3 className="text-sm font-semibold text-slate-900">{title}</h3>
      {message && <p className="mt-1 max-w-sm text-sm text-slate-500">{message}</p>}
      {action && <div className="mt-4 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function ErrorBlock({ message = 'The server did not respond.', onRetry, compact = false }) {
  return (
    <div role="alert" className={`flex flex-col items-center justify-center text-center ${compact ? 'px-4 py-8' : 'px-6 py-14'}`}>
      <span className="mb-3 rounded-full bg-rose-50 p-3"><AlertTriangle className="h-6 w-6 text-rose-500" /></span>
      <h3 className="text-sm font-semibold text-slate-900">Couldn&apos;t load this</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-500">{message}</p>
      {onRetry && <Button variant="secondary" size="sm" icon={RotateCw} className="mt-4" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

/** Consistent page header for signed-in pages. */
export function AppHeader({ title, subtitle, actions, back, children }) {
  return (
    <div className="fh-enter mb-6">
      {back && <Link to={back.to} className="mb-2 inline-block text-sm text-slate-500 hover:text-navy-700">← {back.label}</Link>}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </div>
  );
}

/** Simple progress bar with label. */
export function Progress({ value = 0, label, tone = 'navy', size = 'h-2', showValue = true }) {
  const v = Math.max(0, Math.min(100, Math.round(value)));
  const tones = { navy: 'bg-navy-600', green: 'bg-emerald-600', amber: 'bg-amber-500', violet: 'bg-violet-600', rose: 'bg-rose-600' };
  return (
    <div>
      {(label || showValue) && (
        <div className="mb-1 flex justify-between text-xs text-slate-500">
          <span>{label}</span>{showValue && <span className="font-semibold tabular-nums text-slate-700">{v}%</span>}
        </div>
      )}
      <div className={`${size} overflow-hidden rounded-full bg-slate-100`} role="progressbar" aria-valuenow={v} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className={`fh-bar h-full rounded-full ${tones[tone] || tones.navy} transition-[width] duration-500 motion-reduce:transition-none`} style={{ width: `${v}%` }} />
      </div>
    </div>
  );
}

/** Ring meter (0-100) for headline completeness / rates. */
export function Ring({ value = 0, size = 88, stroke = 8, color = '#16a34a', children }) {
  const v = Math.max(0, Math.min(100, value));
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  return (
    <div className="relative inline-flex shrink-0 items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#eef2f7" strokeWidth={stroke} />
        <circle className="fh-ring" style={{ '--ring-c': c }} cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c - (v / 100) * c} />
      </svg>
      <span className="absolute text-center">{children ?? <span className="text-lg font-bold tabular-nums"><AnimatedNumber value={`${Math.round(v)}%`} /></span>}</span>
    </div>
  );
}

/** Label / value list used in summaries and drawers. */
export function DefinitionList({ items, cols = 2 }) {
  return (
    <dl className={`grid gap-x-6 gap-y-3 text-sm ${cols === 2 ? 'sm:grid-cols-2' : cols === 3 ? 'sm:grid-cols-3' : ''}`}>
      {items.filter(Boolean).map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-xs text-slate-500">{k}</dt>
          <dd className="mt-0.5 break-words font-medium text-slate-800">{v ?? '—'}</dd>
        </div>
      ))}
    </dl>
  );
}
