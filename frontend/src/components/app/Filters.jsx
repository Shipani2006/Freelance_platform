import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import useDebounce from '../../hooks/useDebounce.js';
import { useTabIndicator } from '../../hooks/useMotion.js';

/** Debounced search box. Calls onChange after the user stops typing. */
export function SearchBox({ value = '', onChange, placeholder = 'Search...', className = 'w-full sm:w-72', delay = 350 }) {
  const [text, setText] = useState(value);
  const debounced = useDebounce(text, delay);
  useEffect(() => { setText(value); }, [value]);
  useEffect(() => { if (debounced !== value) onChange(debounced); }, [debounced]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <label className={`relative block ${className}`}>
      <span className="sr-only">{placeholder}</span>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input className="input pl-9 pr-8" value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)} type="search" />
      {text && <button type="button" onClick={() => { setText(''); onChange(''); }} className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700" aria-label="Clear search"><X className="h-4 w-4" /></button>}
    </label>
  );
}

/** Compact select for filter bars. options: [{value,label}] */
export function FilterSelect({ label, value, onChange, options, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="sr-only">{label}</span>
      <select className="input py-2 pr-8" value={value ?? ''} onChange={(e) => onChange(e.target.value)} aria-label={label}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

/**
 * Segmented status tabs with counts; scrolls horizontally on small screens.
 * tabs: [{ value, label, count? }]
 */
export function StatusTabs({ tabs, value, onChange, className = '' }) {
  const refs = useRef([]);
  const activeIndex = tabs.findIndex((t) => t.value === value);
  const { style, animate } = useTabIndicator(refs, activeIndex, [tabs.length]);
  return (
    <div className={`relative -mx-1 flex gap-1 overflow-x-auto px-1 pb-1 ${className}`} role="tablist">
      {style && <span aria-hidden="true" className={`absolute rounded-full bg-navy-800 ${animate ? 'transition-[left,width] duration-300 ease-out motion-reduce:transition-none' : ''}`} style={style} />}
      {tabs.map((t, i) => {
        const on = value === t.value;
        return (
          <button key={t.value} ref={(el) => { refs.current[i] = el; }} type="button" role="tab" aria-selected={on} onClick={() => onChange(t.value)}
            className={`relative inline-flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-1.5 text-sm font-medium transition-colors focus:outline-none focus-visible:ring-4 focus-visible:ring-navy-100 ${on ? `border-navy-800 text-white ${style ? 'bg-transparent' : 'bg-navy-800'}` : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'}`}>
            {t.label}
            {t.count !== undefined && t.count !== null && (
              <span className={`rounded-full px-1.5 text-xs tabular-nums ${on ? 'bg-white/20 text-white' : 'bg-slate-100 text-slate-500'}`}>{t.count}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Date-range presets in days (0 = all time). */
export const RANGE_PRESETS = [
  { value: '7', label: 'Last 7 days' },
  { value: '30', label: 'Last 30 days' },
  { value: '90', label: 'Last 90 days' },
  { value: '365', label: 'Last 12 months' },
  { value: '', label: 'All time' },
];

export const fromDays = (days) => {
  if (!days) return undefined;
  const d = new Date(Date.now() - Number(days) * 86400000);
  return d.toISOString().slice(0, 10);
};

export function FilterBar({ children, right }) {
  return (
    <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-1 flex-wrap items-center gap-2">{children}</div>
      {right && <div className="flex flex-wrap items-center gap-2">{right}</div>}
    </div>
  );
}
