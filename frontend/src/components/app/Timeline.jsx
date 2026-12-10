import { dateTime, timeAgo } from '../../utils/format.js';

/**
 * Vertical timeline. items: [{ id, title, body?, at, icon?, tone? ('navy'|'green'|'amber'|'rose'|'violet'|'slate'), meta? }]
 */
export default function Timeline({ items = [], dense = false }) {
  const tones = {
    navy: 'bg-navy-600 text-white', green: 'bg-emerald-600 text-white', amber: 'bg-amber-500 text-white',
    rose: 'bg-rose-600 text-white', violet: 'bg-violet-600 text-white', slate: 'bg-slate-300 text-slate-700',
  };
  return (
    <ol className="relative">
      {items.map((it, i) => {
        const Icon = it.icon;
        return (
          <li key={it.id ?? i} className={`relative flex gap-3 ${dense ? 'pb-4' : 'pb-6'} last:pb-0`}>
            {i < items.length - 1 && <span className="absolute left-[13px] top-7 h-[calc(100%-1.5rem)] w-px bg-slate-200" aria-hidden="true" />}
            <span className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ring-4 ring-white ${tones[it.tone] || tones.slate}`}>
              {Icon ? <Icon className="h-3.5 w-3.5" /> : <span className="h-1.5 w-1.5 rounded-full bg-current" />}
            </span>
            <div className="min-w-0 flex-1 pt-0.5">
              <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                <p className="text-sm font-medium text-slate-900">{it.title}</p>
                {it.at && <time className="text-xs text-slate-400" dateTime={String(it.at)} title={dateTime(it.at)}>{timeAgo(it.at)}</time>}
              </div>
              {it.meta && <p className="text-xs text-slate-500">{it.meta}</p>}
              {it.body && <div className="mt-1 text-sm text-slate-600">{it.body}</div>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
