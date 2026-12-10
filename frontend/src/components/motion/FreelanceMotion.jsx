import { CheckCircle2, Clock, FileSignature, Lock, Send, Star, Wallet } from 'lucide-react';
import { useCountUp, useCycle, useInView } from '../../hooks/useMotion.js';
import { inr } from '../ui/formatters.js';

/* Freelance-themed decorative motion for the home hero and the auth side panel.
   Everything here is illustrative (not live data) and respects prefers-reduced-motion. */

/** Number that counts up when it scrolls into view. `decimals` keeps e.g. "4.8". */
export function CountUp({ value, decimals = 0, className = '' }) {
  const [ref, inView] = useInView();
  const n = Number(value);
  const v = useCountUp(Number.isFinite(n) ? n : 0, { start: inView });
  if (!Number.isFinite(n)) return <span className={className}>{value}</span>;
  return (
    <span ref={ref} className={className}>
      {decimals ? v.toFixed(decimals) : Math.round(v).toLocaleString('en-IN')}
    </span>
  );
}

/** A word that swaps through `words` with a slide-up (screen readers get the full list once). */
export function RotatingWord({ words, interval = 2200, className = '' }) {
  const i = useCycle(words.length, { interval });
  return (
    <>
      <span className="sr-only">{words.join(', ')}</span>
      <span aria-hidden="true" className={`relative inline-flex overflow-hidden align-bottom ${className}`}>
        <span key={words[i]} className="inline-block animate-word-in">{words[i]}</span>
      </span>
    </>
  );
}

const MILESTONES = [
  { title: 'Logo concepts', amount: 8000 },
  { title: 'Brand guidelines', amount: 12000 },
  { title: 'Social media kit', amount: 6000 },
];

const STATUS = {
  upcoming: { label: 'Not funded', cls: 'bg-slate-100 text-ink-500', icon: Clock },
  held: { label: 'Held', cls: 'bg-amber-50 text-amber-700', icon: Lock },
  review: { label: 'In review', cls: 'bg-sky-50 text-sky-700', icon: Send },
  released: { label: 'Released', cls: 'bg-accent-50 text-accent-700', icon: CheckCircle2 },
};

/** Status of milestone i at step p: held → in review → released, one milestone after another. */
const statusAt = (i, p) => (p >= 2 * i + 2 ? 'released' : p >= 2 * i + 1 ? 'review' : p >= 2 * i ? 'held' : 'upcoming');

/** A contract card whose milestones get funded, reviewed and released on a loop. */
export function MilestoneDemo({ className = '' }) {
  const p = useCycle(9, { interval: 1500, staticIndex: 3 }); // 0..6 progress, 7..8 hold on "all released"
  const released = MILESTONES.reduce((sum, m, i) => sum + (statusAt(i, p) === 'released' ? m.amount : 0), 0);
  const total = MILESTONES.reduce((s, m) => s + m.amount, 0);
  const shown = useCountUp(released, { duration: 700 });
  return (
    <div className={`w-[21rem] rounded-2xl bg-white p-4 text-ink-800 shadow-pop ${className}`} aria-hidden="true">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-400">Contract</p>
          <p className="truncate font-display text-sm font-bold text-ink-900">Brand identity for a café</p>
        </div>
        <div className="flex -space-x-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-navy-700 text-[11px] font-bold text-white ring-2 ring-white">MK</span>
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-accent-500 text-[11px] font-bold text-white ring-2 ring-white">AR</span>
        </div>
      </div>
      <ul className="mt-3 space-y-1.5">
        {MILESTONES.map((m, i) => {
          const st = STATUS[statusAt(i, p)];
          const Icon = st.icon;
          const done = st === STATUS.released;
          return (
            <li key={m.title} className={`flex items-center gap-2.5 rounded-lg border px-2.5 py-2 transition-colors duration-500 ${done ? 'border-accent-200 bg-accent-50/40' : 'border-line'}`}>
              <span key={st.label} className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${done ? 'animate-pop bg-accent-500 text-white' : st.cls}`}>
                <Icon className="h-3.5 w-3.5" />
              </span>
              <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{m.title}</span>
              <span className="num text-[13px] font-semibold text-ink-900">{inr(m.amount)}</span>
              <span key={`b-${st.label}`} className={`w-[4.3rem] animate-fade-in rounded-full px-2 py-0.5 text-center text-[10px] font-semibold ${st.cls}`}>{st.label}</span>
            </li>
          );
        })}
      </ul>
      <div className="mt-3">
        <div className="flex items-baseline justify-between text-xs">
          <span className="text-ink-500">Paid to freelancer</span>
          <span className="num font-display text-base font-bold text-accent-700">{inr(Math.round(shown))}</span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-slate-100">
          <div className="h-full rounded-full bg-gradient-to-r from-accent-400 to-accent-600 transition-[width] duration-700 ease-out" style={{ width: `${(released / total) * 100}%` }} />
        </div>
      </div>
    </div>
  );
}

const EVENTS = [
  { icon: Send, tone: 'bg-sky-400/15 text-sky-300', title: 'Proposal sent', text: 'Mobile app UI · ₹38,000 · 12 days' },
  { icon: FileSignature, tone: 'bg-violet-400/15 text-violet-300', title: 'Contract signed', text: 'Logo & brand kit · 3 milestones' },
  { icon: Wallet, tone: 'bg-amber-400/15 text-amber-300', title: 'Milestone funded', text: '₹12,000 held until approval' },
  { icon: CheckCircle2, tone: 'bg-accent-400/15 text-accent-300', title: 'Payment released', text: '₹24,000 paid to the freelancer' },
  { icon: Star, tone: 'bg-amber-400/15 text-amber-300', title: '5-star review', text: '“Delivered ahead of schedule”' },
];

/** One-line card that cycles through the steps of a freelance job (illustrative). */
export function ActivityTicker({ className = '' }) {
  const i = useCycle(EVENTS.length, { interval: 2800, staticIndex: 3 });
  const e = EVENTS[i];
  const Icon = e.icon;
  return (
    <div className={`relative h-[4.25rem] ${className}`} aria-hidden="true">
      <div key={i} className="absolute inset-0 flex animate-toast-in items-center gap-3 rounded-xl border border-white/10 bg-white/[0.06] px-4 backdrop-blur">
        <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${e.tone}`}><Icon className="h-[18px] w-[18px]" /></span>
        <span className="min-w-0">
          <span className="block text-sm font-semibold text-white">{e.title}</span>
          <span className="block truncate text-xs text-navy-200">{e.text}</span>
        </span>
        <span className="ml-auto flex gap-1">
          {EVENTS.map((x, j) => <span key={x.title} className={`h-1.5 rounded-full transition-all duration-300 ${j === i ? 'w-4 bg-accent-400' : 'w-1.5 bg-white/20'}`} />)}
        </span>
      </div>
    </div>
  );
}

/** Skill chips drifting gently in the background. items: [{ label, className (position) }]. */
export function FloatingChips({ items, className = '' }) {
  return (
    <div className={`pointer-events-none absolute inset-0 ${className}`} aria-hidden="true">
      {items.map((c, i) => (
        <span key={c.label} className={`absolute animate-rise ${c.className}`} style={{ animationDelay: `${600 + i * 120}ms` }}>
          <span className="block animate-float rounded-full border border-white/10 bg-white/[0.06] px-3 py-1 text-xs font-medium text-navy-100 backdrop-blur-sm" style={{ animationDelay: `${i * -1.3}s` }}>
            {c.label}
          </span>
        </span>
      ))}
    </div>
  );
}
