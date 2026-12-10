import { Inbox, AlertTriangle, RotateCcw } from 'lucide-react';
import Button from './Button.jsx';

/**
 * Empty state with an illustration-style icon: the icon sits on a stacked "sheet" motif.
 * Props: icon, title, message, action, compact (smaller padding), tone ('navy' | 'red' | 'green').
 */
export default function EmptyState({ icon: Icon = Inbox, title = 'Nothing here yet', message, action, compact = false, tone = 'navy' }) {
  const tones = {
    navy: { back: 'bg-navy-50', mid: 'bg-navy-100/70', icon: 'text-navy-600', ring: 'ring-navy-100' },
    red: { back: 'bg-red-50', mid: 'bg-red-100/70', icon: 'text-red-600', ring: 'ring-red-100' },
    green: { back: 'bg-accent-50', mid: 'bg-accent-100/70', icon: 'text-accent-700', ring: 'ring-accent-100' },
  }[tone] || {};
  return (
    <div className={`flex flex-col items-center justify-center text-center ${compact ? 'px-4 py-8' : 'px-6 py-14'}`}>
      <div className="relative mb-5 h-16 w-20" aria-hidden="true">
        <span className={`absolute left-1 top-2 h-12 w-14 -rotate-6 rounded-xl ${tones.back}`} />
        <span className={`absolute right-1 top-1 h-12 w-14 rotate-6 rounded-xl ${tones.mid}`} />
        <span className={`absolute left-1/2 top-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-xl bg-white shadow-lift ring-1 ${tones.ring}`}>
          <Icon className={`h-6 w-6 ${tones.icon}`} />
        </span>
      </div>
      <h3 className="text-base font-semibold">{title}</h3>
      {message && <p className="mt-1.5 max-w-sm text-sm leading-6 text-ink-500">{message}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}

export function ErrorState({ message = 'Could not load data', onRetry }) {
  return (
    <EmptyState
      icon={AlertTriangle}
      tone="red"
      title="This didn't load"
      message={message}
      action={onRetry && <Button variant="secondary" icon={RotateCcw} onClick={onRetry}>Try again</Button>}
    />
  );
}
