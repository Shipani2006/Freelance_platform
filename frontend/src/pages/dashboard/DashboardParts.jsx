import { Link } from 'react-router-dom';
import {
  ArrowRight, CheckCircle2, ChevronRight, Info, Lightbulb, TrendingDown, TrendingUp,
} from 'lucide-react';
import { Panel } from '../../components/app/Blocks.jsx';

/** Shared pieces for the three role dashboards (client / freelancer / admin). */

const greetingFor = (d = new Date()) => {
  const h = d.getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

export function DashboardHeader({ name, subtitle, actions }) {
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
  return (
    <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-ink-400">{today}</p>
        <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-[1.75rem]">{greetingFor()}, {name.split(' ')[0]}</h1>
        {subtitle && <p className="mt-1 text-sm text-ink-500">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

const INSIGHT_STYLE = {
  good: { icon: TrendingUp, cls: 'bg-emerald-50 text-emerald-700', label: 'Positive' },
  bad: { icon: TrendingDown, cls: 'bg-rose-50 text-rose-700', label: 'Needs a look' },
  neutral: { icon: Info, cls: 'bg-slate-100 text-slate-600', label: 'Note' },
};

/** Plain-language findings computed on the server from the user's own data. */
export function InsightsPanel({ insights = [], className = '' }) {
  return (
    <Panel
      title={<span className="inline-flex items-center gap-2"><Lightbulb className="h-4 w-4 text-amber-500" aria-hidden="true" />What the numbers say</span>}
      description="Last 30 days vs the 30 days before, plus all-time totals"
      className={className}
    >
      {insights.length ? (
        <ul className="space-y-3">
          {insights.map((it) => {
            const s = INSIGHT_STYLE[it.tone] || INSIGHT_STYLE.neutral;
            return (
              <li key={it.text} className="flex gap-3 text-sm leading-relaxed text-ink-700">
                <span className={`mt-0.5 h-fit shrink-0 rounded-md p-1 ${s.cls}`} title={s.label}><s.icon className="h-3.5 w-3.5" aria-hidden="true" /></span>
                <span><span className="sr-only">{s.label}: </span>{it.text}</span>
              </li>
            );
          })}
        </ul>
      ) : <p className="text-sm text-ink-500">Insights appear once there is some activity on your account.</p>}
    </Panel>
  );
}

const DOT = {
  amber: 'bg-amber-500', blue: 'bg-navy-500', violet: 'bg-violet-500', rose: 'bg-rose-500', green: 'bg-emerald-500',
};

/** "What needs my attention now" — each row links straight to where it can be handled. */
export function AttentionList({ items = [], emptyTitle = "You're all caught up", emptyText = 'Nothing needs your action right now.', className = '' }) {
  return (
    <Panel
      title="Needs your attention"
      description={items.length ? `${items.length} item${items.length === 1 ? '' : 's'} waiting on you` : undefined}
      className={className}
      bodyClass="p-2"
    >
      {items.length ? (
        <ul className="divide-y divide-slate-100">
          {items.map((a, i) => (
            <li key={`${a.kind}-${a.to}-${i}`}>
              <Link to={a.to} className="group flex items-center gap-3 rounded-lg px-3 py-3 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-navy-200">
                <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${DOT[a.tone] || DOT.blue}`} aria-hidden="true" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium text-ink-900">{a.title}</span>
                  <span className="block truncate text-xs text-ink-500">{a.detail}</span>
                </span>
                <ChevronRight className="h-4 w-4 shrink-0 text-ink-300 transition group-hover:translate-x-0.5 group-hover:text-ink-600" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="flex flex-col items-center px-4 py-10 text-center">
          <span className="mb-3 rounded-full bg-emerald-50 p-3"><CheckCircle2 className="h-6 w-6 text-emerald-600" aria-hidden="true" /></span>
          <p className="text-sm font-semibold text-ink-900">{emptyTitle}</p>
          <p className="mt-1 text-sm text-ink-500">{emptyText}</p>
        </div>
      )}
    </Panel>
  );
}

/**
 * Step funnel: each bar is sized against the first step, and the label shows conversion from the
 * previous step so drop-off is explicit.
 */
export function Funnel({ steps = [], color = '#2f5a94' }) {
  const first = Number(steps[0]?.value) || 0;
  if (!first) return <p className="py-8 text-center text-sm text-ink-500">The funnel fills in once jobs are posted.</p>;
  return (
    <ol className="space-y-3">
      {steps.map((s, i) => {
        const v = Number(s.value) || 0;
        const prev = i ? Number(steps[i - 1].value) || 0 : 0;
        const conv = i && prev ? Math.round((v / prev) * 100) : null;
        return (
          <li key={s.name}>
            <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
              <span className="text-ink-700">{s.name}</span>
              <span className="shrink-0 tabular-nums">
                <span className="font-semibold text-ink-900">{v.toLocaleString('en-IN')}</span>
                {conv !== null && <span className="ml-2 text-xs text-ink-500">{conv}% of previous</span>}
              </span>
            </div>
            <div className="h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full" style={{ width: `${Math.max(2, (v / first) * 100)}%`, background: color, opacity: 1 - i * 0.12 }} />
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Compact "label → value" row used in breakdown panels. */
export function StatLine({ label, value, hint }) {
  return (
    <div className="flex items-baseline justify-between gap-3 py-1.5 text-sm">
      <span className="text-ink-500">{label}</span>
      <span className="text-right"><span className="font-semibold tabular-nums text-ink-900">{value}</span>{hint && <span className="ml-1.5 text-xs text-ink-400">{hint}</span>}</span>
    </div>
  );
}

export function ViewAll({ to, children = 'View all' }) {
  return <Link to={to} className="inline-flex items-center gap-1 text-xs font-semibold text-navy-600 hover:text-navy-800">{children}<ArrowRight className="h-3.5 w-3.5" aria-hidden="true" /></Link>;
}
