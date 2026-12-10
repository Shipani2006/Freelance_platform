import { Link } from 'react-router-dom';
import { TrendingDown, TrendingUp } from 'lucide-react';
import { inr, inrCompact, parseMoney } from './formatters.js';
import AnimatedNumber from '../motion/AnimatedNumber.jsx';

const TONES = {
  navy: 'bg-navy-50 text-navy-700', green: 'bg-accent-50 text-accent-700', yellow: 'bg-amber-50 text-amber-700',
  red: 'bg-red-50 text-red-600', purple: 'bg-violet-50 text-violet-700', blue: 'bg-sky-50 text-sky-700', gray: 'bg-slate-100 text-ink-600',
};

/**
 * Resolve what to show: money (numbers with format="money", or strings like "₹20,000.00") is shown compactly
 * once it gets long, with the exact value in the tooltip.
 */
function display(value, format) {
  if (value === null || value === undefined || value === '') return { text: '—', full: '' };
  const isMoney = format === 'money' || (typeof value === 'string' && parseMoney(value) !== null);
  if (isMoney) {
    const n = parseMoney(value) ?? Number(value);
    const full = inr(n);
    return { text: Math.abs(n) >= 100000 || full.length > 9 ? inrCompact(n) : full, full };
  }
  if (format === 'percent') return { text: `${Number(value).toFixed(0)}%`, full: `${value}%` };
  const s = typeof value === 'number' ? value.toLocaleString('en-IN') : String(value);
  return { text: s, full: s };
}

/**
 * KPI tile.
 * Props: label, value, icon, tone, hint, format ('money'|'percent'), trend (number, % change), to (link), loading.
 */
export default function StatCard({ label, value, icon: Icon, tone = 'navy', hint, format, trend, to, loading = false }) {
  const { text, full } = display(value, format);
  const len = text.length;
  const sizeCls = len > 12 ? 'text-lg' : len > 9 ? 'text-xl' : 'text-2xl';
  const Tag = to ? Link : 'div';
  return (
    <Tag to={to} className={`card flex items-start gap-3.5 p-4 sm:p-5 ${to ? 'card-hover' : ''}`}>
      {Icon && <div className={`shrink-0 rounded-xl p-2.5 ${TONES[tone] || TONES.navy}`}><Icon className="h-5 w-5" aria-hidden="true" /></div>}
      <div className="min-w-0 flex-1">
        <p className="text-[13px] font-medium leading-5 text-ink-500">{label}</p>
        {loading ? <div className="skeleton mt-2 h-7 w-24" /> : (
          <p className={`num mt-1 font-display font-bold leading-tight tracking-tight text-ink-900 ${sizeCls}`} title={full !== text ? full : undefined}>
            <AnimatedNumber value={text} />
          </p>
        )}
        {(hint || trend !== undefined) && (
          <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-ink-500">
            {trend !== undefined && trend !== null && (
              <span className={`inline-flex items-center gap-0.5 font-semibold ${trend >= 0 ? 'text-accent-700' : 'text-red-600'}`}>
                {trend >= 0 ? <TrendingUp className="h-3.5 w-3.5" aria-hidden="true" /> : <TrendingDown className="h-3.5 w-3.5" aria-hidden="true" />}
                {Math.abs(trend).toFixed(0)}%
              </span>
            )}
            {hint && <span className="min-w-0">{hint}</span>}
          </div>
        )}
      </div>
    </Tag>
  );
}
