export default function StatCard({ label, value, icon: Icon, tone = 'navy', hint }) {
  const tones = {
    navy: 'bg-navy-50 text-navy-700', green: 'bg-accent-50 text-accent-600', yellow: 'bg-amber-50 text-amber-600',
    red: 'bg-red-50 text-red-600', purple: 'bg-violet-50 text-violet-600', blue: 'bg-blue-50 text-blue-600',
  };
  return (
    <div className="card flex items-start gap-4 p-5">
      {Icon && <div className={`rounded-lg p-2.5 ${tones[tone]}`}><Icon className="h-5 w-5" /></div>}
      <div className="min-w-0">
        <p className="text-sm text-slate-500">{label}</p>
        <p className="mt-1 truncate text-2xl font-bold text-slate-900">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-slate-400">{hint}</p>}
      </div>
    </div>
  );
}
