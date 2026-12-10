import { useId, useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';

/** Searchable multi-select for skills. value = array of skill ids. Keyboard: ↑/↓ to move, Enter to add, Backspace to remove the last chip. */
export default function SkillPicker({ skills, value = [], onChange, max = 20, label = 'Skills', error, required, hint }) {
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const id = useId();
  const selected = useMemo(() => skills.filter((s) => value.includes(s.id)), [skills, value]);
  const options = useMemo(
    () => skills.filter((s) => !value.includes(s.id) && s.name.toLowerCase().includes(q.toLowerCase())).slice(0, 12),
    [skills, value, q],
  );

  const add = (sid) => { if (value.length < max) onChange([...value, sid]); setQ(''); setActive(0); };
  const remove = (sid) => onChange(value.filter((v) => v !== sid));

  const onKey = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, options.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (q && options[active]) add(options[active].id); }
    else if (e.key === 'Escape') setQ('');
    else if (e.key === 'Backspace' && !q && value.length) remove(value[value.length - 1]);
  };

  return (
    <div>
      <label htmlFor={id} className="label">{label}{required && <span className="text-red-500" aria-hidden="true"> *</span>}</label>
      <div className={`rounded-lg border bg-white p-1.5 transition focus-within:border-navy-500 focus-within:ring-4 focus-within:ring-navy-100 ${error ? 'border-red-400' : 'border-slate-300'}`}>
        <div className="flex flex-wrap items-center gap-1.5">
          {selected.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-1 rounded-full bg-navy-800 py-1 pl-2.5 pr-1 text-xs font-medium text-white">
              {s.name}
              <button type="button" onClick={() => remove(s.id)} className="rounded-full p-0.5 hover:bg-white/20" aria-label={`Remove ${s.name}`}><X className="h-3 w-3" /></button>
            </span>
          ))}
          <span className="relative flex min-w-[140px] flex-1 items-center">
            {!selected.length && <Search className="pointer-events-none absolute left-1.5 h-3.5 w-3.5 text-ink-400" aria-hidden="true" />}
            <input
              id={id}
              role="combobox"
              aria-expanded={Boolean(q)}
              aria-controls={`${id}-list`}
              aria-autocomplete="list"
              aria-activedescendant={q && options[active] ? `${id}-opt-${options[active].id}` : undefined}
              className={`w-full border-0 bg-transparent py-1 text-sm focus:outline-none focus:ring-0 ${selected.length ? 'px-1' : 'pl-6 pr-1'}`}
              placeholder={value.length >= max ? `Maximum ${max} skills` : 'Type to search skills'}
              value={q}
              disabled={value.length >= max}
              onChange={(e) => { setQ(e.target.value); setActive(0); }}
              onKeyDown={onKey}
            />
          </span>
        </div>
        {q && (
          <div id={`${id}-list`} role="listbox" className="mt-1.5 flex flex-wrap gap-1.5 border-t border-slate-100 px-1 pb-0.5 pt-2">
            {options.length ? options.map((s, i) => (
              <button
                key={s.id}
                id={`${id}-opt-${s.id}`}
                role="option"
                aria-selected={i === active}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => add(s.id)}
                className={`rounded-full border px-2.5 py-1 text-xs transition ${i === active ? 'border-navy-500 bg-navy-50 text-navy-800' : 'border-slate-200 text-ink-700 hover:border-navy-300 hover:bg-navy-50'}`}
              >
                + {s.name}
              </button>
            )) : <span className="text-xs text-ink-400">No matching skills</span>}
          </div>
        )}
      </div>
      {hint && !error && <p className="mt-1.5 text-xs text-ink-500">{hint}</p>}
      {error && <p className="mt-1.5 text-xs font-medium text-red-600">{error}</p>}
    </div>
  );
}
