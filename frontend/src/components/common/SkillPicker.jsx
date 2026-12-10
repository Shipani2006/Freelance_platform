import { useMemo, useState } from 'react';
import { X } from 'lucide-react';

/** Searchable multi-select for skills. value = array of skill ids. */
export default function SkillPicker({ skills, value = [], onChange, max = 20, label = 'Skills', error, required }) {
  const [q, setQ] = useState('');
  const selected = useMemo(() => skills.filter((s) => value.includes(s.id)), [skills, value]);
  const options = useMemo(() => skills.filter((s) => !value.includes(s.id) && s.name.toLowerCase().includes(q.toLowerCase())).slice(0, 12), [skills, value, q]);

  const add = (id) => { if (value.length < max) onChange([...value, id]); setQ(''); };
  const remove = (id) => onChange(value.filter((v) => v !== id));

  return (
    <div>
      <label className="label">{label}{required && <span className="text-red-500"> *</span>}</label>
      <div className={`rounded-lg border bg-white p-2 ${error ? 'border-red-400' : 'border-slate-300'}`}>
        <div className="flex flex-wrap gap-1.5">
          {selected.map((s) => (
            <span key={s.id} className="inline-flex items-center gap-1 rounded-full bg-navy-50 px-2.5 py-1 text-xs font-medium text-navy-700">
              {s.name}
              <button type="button" onClick={() => remove(s.id)} aria-label={`Remove ${s.name}`}><X className="h-3 w-3" /></button>
            </span>
          ))}
          <input
            className="min-w-[140px] flex-1 border-0 bg-transparent px-1 py-1 text-sm focus:outline-none focus:ring-0"
            placeholder={value.length >= max ? `Maximum ${max} skills` : 'Type to search skills...'}
            value={q}
            disabled={value.length >= max}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (options[0]) add(options[0].id); } }}
          />
        </div>
        {q && (
          <div className="mt-2 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2">
            {options.length ? options.map((s) => (
              <button key={s.id} type="button" onClick={() => add(s.id)} className="rounded-full border border-slate-200 px-2.5 py-1 text-xs hover:border-navy-400 hover:bg-navy-50">+ {s.name}</button>
            )) : <span className="text-xs text-slate-400">No matching skills</span>}
          </div>
        )}
      </div>
      {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
    </div>
  );
}
