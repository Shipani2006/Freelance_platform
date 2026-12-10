export default function Tabs({ tabs, value, onChange }) {
  return (
    <div className="mb-5 flex gap-1 overflow-x-auto border-b border-slate-200">
      {tabs.map((t) => (
        <button
          key={t.value}
          type="button"
          onClick={() => onChange(t.value)}
          className={`-mb-px whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium ${value === t.value ? 'border-navy-800 text-navy-800' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
        >
          {t.label}{t.count !== undefined && <span className="ml-1.5 rounded-full bg-slate-100 px-2 py-0.5 text-xs">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}
