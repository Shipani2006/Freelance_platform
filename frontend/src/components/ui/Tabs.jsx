import { useRef } from 'react';
import { useTabIndicator } from '../../hooks/useMotion.js';

/**
 * Tabs. tabs = [{ value, label, count?, icon? }].
 * Props: value, onChange, variant ('underline' default | 'pills'), className.
 * Arrow keys move between tabs (roving focus). The active marker slides between tabs.
 */
export default function Tabs({ tabs, value, onChange, variant = 'underline', className = '' }) {
  const refs = useRef([]);
  const activeIndex = tabs.findIndex((t) => t.value === value);
  const { style, animate } = useTabIndicator(refs, activeIndex, [tabs.length, variant]);
  const onKey = (e, i) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const n = tabs.length;
    const next = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + n) % n;
    refs.current[next]?.focus();
    onChange(tabs[next].value);
  };

  const pills = variant === 'pills';
  const move = animate ? 'transition-[left,width,top,height] duration-300 ease-out motion-reduce:transition-none' : '';
  return (
    <div role="tablist" className={`scrollbar-none relative flex gap-1 overflow-x-auto ${pills ? 'mb-5 rounded-xl bg-slate-100 p-1' : 'mb-5 border-b border-line'} ${className}`}>
      {style && (pills
        ? <span aria-hidden="true" className={`absolute rounded-lg bg-white shadow-sm ${move}`} style={style} />
        : <span aria-hidden="true" className={`absolute bottom-0 h-0.5 rounded-full bg-accent-500 ${move}`} style={{ left: style.left, width: style.width }} />)}
      {tabs.map((t, i) => {
        const active = value === t.value;
        const Icon = t.icon;
        const cls = pills
          ? `rounded-lg px-3.5 py-1.5 ${active ? `text-navy-900 ${style ? '' : 'bg-white shadow-sm'}` : 'text-ink-500 hover:text-ink-800'}`
          : `-mb-px border-b-2 px-4 py-2.5 ${active ? `text-navy-900 ${style ? 'border-transparent' : 'border-accent-500'}` : 'border-transparent text-ink-500 hover:border-slate-300 hover:text-ink-800'}`;
        return (
          <button
            key={t.value}
            ref={(el) => { refs.current[i] = el; }}
            type="button"
            role="tab"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            onKeyDown={(e) => onKey(e, i)}
            onClick={() => onChange(t.value)}
            className={`relative inline-flex items-center gap-2 whitespace-nowrap text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 ${cls}`}
          >
            {Icon && <Icon className="h-4 w-4" aria-hidden="true" />}
            {t.label}
            {t.count !== undefined && (
              <span className={`num rounded-full px-2 py-0.5 text-[11px] font-semibold transition-colors ${active ? 'bg-navy-800 text-white' : 'bg-slate-100 text-ink-600'}`}>{t.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}
