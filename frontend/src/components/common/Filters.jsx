import { useEffect, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import { Chip } from '../ui/Badge.jsx';
import Button from '../ui/Button.jsx';
import useDebounce from '../../hooks/useDebounce.js';

/** Titled block inside a filter sidebar. */
export function FilterSection({ title, children, action }) {
  return (
    <fieldset className="border-b border-slate-100 py-5 first:pt-0 last:border-0 last:pb-0">
      <div className="mb-3 flex items-center justify-between">
        <legend className="text-sm font-semibold text-ink-900">{title}</legend>
        {action}
      </div>
      {children}
    </fieldset>
  );
}

/** Single-choice list rendered as radio rows (keyboard friendly). options = [{ value, label, count? }] */
export function RadioList({ name, value = '', options, onChange, allLabel = 'Any' }) {
  const all = [{ value: '', label: allLabel }, ...options];
  return (
    <div className="space-y-0.5">
      {all.map((o) => {
        const checked = String(value) === String(o.value);
        return (
          <label key={o.value || 'all'} className={`flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition ${checked ? 'bg-navy-50 font-semibold text-navy-900' : 'text-ink-700 hover:bg-slate-50'}`}>
            <input type="radio" name={name} className="h-4 w-4 border-slate-300 text-navy-700 focus:ring-accent-500" checked={checked} onChange={() => onChange(o.value)} />
            <span className="flex-1 truncate">{o.label}</span>
            {o.count !== undefined && <span className="num text-xs text-ink-400">{o.count}</span>}
          </label>
        );
      })}
    </div>
  );
}

/** Segmented control. options = [{ value, label }] ('' = any). */
export function Segmented({ value = '', options, onChange, label }) {
  return (
    <div role="radiogroup" aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-lg bg-slate-100 p-1">
      {options.map((o) => {
        const active = String(value) === String(o.value);
        return (
          <button key={o.value || 'any'} type="button" role="radio" aria-checked={active} onClick={() => onChange(o.value)}
            className={`rounded-md px-2 py-1.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 ${active ? 'bg-white text-navy-900 shadow-sm' : 'text-ink-500 hover:text-ink-800'}`}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Min/max number pair that applies after the user stops typing. */
export function RangeInputs({ min = '', max = '', onChange, prefix = '₹', labels = ['Minimum', 'Maximum'] }) {
  const [lo, setLo] = useState(min);
  const [hi, setHi] = useState(max);
  useEffect(() => { setLo(min); }, [min]);
  useEffect(() => { setHi(max); }, [max]);
  const dLo = useDebounce(lo, 600);
  const dHi = useDebounce(hi, 600);
  useEffect(() => {
    if (String(dLo) !== String(min) || String(dHi) !== String(max)) onChange(dLo, dHi);
  }, [dLo, dHi]); // eslint-disable-line react-hooks/exhaustive-deps

  const cls = 'input pl-7 num';
  return (
    <div className="grid grid-cols-2 gap-2">
      {[[lo, setLo, labels[0]], [hi, setHi, labels[1]]].map(([v, set, l]) => (
        <label key={l} className="relative block">
          <span className="sr-only">{l}</span>
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-ink-400" aria-hidden="true">{prefix}</span>
          <input type="number" min="0" inputMode="numeric" placeholder={l === labels[0] ? 'Min' : 'Max'} className={cls} value={v} onChange={(e) => set(e.target.value)} />
        </label>
      ))}
    </div>
  );
}

/** Row of removable chips for the active filters. chips = [{ key, label, onRemove }] */
export function ActiveFilters({ chips, onClear }) {
  if (!chips.length) return null;
  return (
    <div className="mb-4 flex flex-wrap items-center gap-2" aria-label="Active filters">
      {chips.map((c) => <Chip key={c.key} onRemove={c.onRemove}>{c.label}</Chip>)}
      <button type="button" onClick={onClear} className="rounded px-1 text-xs font-semibold text-navy-700 hover:underline">Clear all</button>
    </div>
  );
}

/** Big search input used at the top of browse pages. */
export function SearchBar({ value, onChange, onSubmit, placeholder, onOpenFilters, filterCount = 0 }) {
  return (
    <form onSubmit={(e) => { e.preventDefault(); onSubmit(); }} className="flex gap-2" role="search">
      <label className="relative flex-1">
        <span className="sr-only">{placeholder}</span>
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-ink-400" aria-hidden="true" />
        <input className="input h-12 pl-11 pr-10 text-[15px]" placeholder={placeholder} value={value} onChange={(e) => onChange(e.target.value)} />
        {value && (
          <button type="button" onClick={() => { onChange(''); onSubmit(''); }} className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-ink-400 hover:bg-slate-100 hover:text-ink-700" aria-label="Clear search">
            <X className="h-4 w-4" />
          </button>
        )}
      </label>
      <Button type="submit" size="lg" className="hidden sm:inline-flex">Search</Button>
      {onOpenFilters && (
        <Button variant="secondary" size="lg" className="lg:hidden" icon={SlidersHorizontal} onClick={onOpenFilters} aria-label="Open filters">
          <span className="hidden sm:inline">Filters</span>{filterCount > 0 && <span className="num rounded-full bg-navy-800 px-1.5 text-xs text-white">{filterCount}</span>}
        </Button>
      )}
    </form>
  );
}

/** Slide-over drawer for filters on small screens. */
export function FilterDrawer({ open, onClose, children, resultLabel }) {
  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => { document.body.style.overflow = prev; document.removeEventListener('keydown', onKey); };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Filters">
      <div className="absolute inset-0 bg-navy-950/50 animate-fade-in" onClick={onClose} />
      <div className="absolute inset-y-0 left-0 flex w-[22rem] max-w-[90vw] flex-col bg-white shadow-pop animate-slide-in-left">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="text-lg font-semibold">Filters</h2>
          <button type="button" onClick={onClose} className="rounded-lg p-1.5 text-ink-500 hover:bg-slate-100" aria-label="Close filters"><X className="h-5 w-5" /></button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
        <div className="border-t border-line p-4"><Button full onClick={onClose}>{resultLabel || 'Show results'}</Button></div>
      </div>
    </div>
  );
}
