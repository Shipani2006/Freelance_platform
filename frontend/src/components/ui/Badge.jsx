import { titleCase } from '../../utils/format.js';

const TONES = {
  gray: 'bg-slate-100 text-ink-700 ring-slate-200',
  blue: 'bg-sky-50 text-sky-800 ring-sky-200',
  green: 'bg-accent-50 text-accent-700 ring-accent-200',
  yellow: 'bg-amber-50 text-amber-800 ring-amber-200',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  purple: 'bg-violet-50 text-violet-700 ring-violet-200',
  navy: 'bg-navy-50 text-navy-700 ring-navy-200',
  white: 'bg-white text-ink-700 ring-line',
  dark: 'bg-navy-800 text-white ring-navy-800',
  outline: 'bg-transparent text-ink-600 ring-slate-300',
};

const DOTS = {
  gray: 'bg-slate-400', blue: 'bg-sky-500', green: 'bg-accent-500', yellow: 'bg-amber-500', amber: 'bg-amber-500',
  red: 'bg-red-500', purple: 'bg-violet-500', navy: 'bg-navy-500', white: 'bg-slate-400', dark: 'bg-accent-400', outline: 'bg-slate-400',
};

const STATUS_TONE = {
  // jobs
  draft: 'gray', open: 'green', in_progress: 'blue', completed: 'navy', paused: 'yellow', closed: 'gray', cancelled: 'red',
  // proposals
  submitted: 'blue', viewed: 'purple', shortlisted: 'yellow', accepted: 'green', rejected: 'red', withdrawn: 'gray',
  // contracts
  pending: 'yellow', active: 'green', disputed: 'red',
  // milestones
  funded: 'purple', revision_requested: 'yellow', approved: 'green', released: 'navy', refunded: 'red',
  // payments
  processing: 'blue', successful: 'green', held: 'purple', release_pending: 'yellow', failed: 'red',
  // disputes / verifications
  under_review: 'blue', awaiting_response: 'yellow', resolved: 'green', pending_review: 'yellow',
  // users
  suspended: 'red', available: 'green', busy: 'yellow', unavailable: 'gray',
};

const LABELS = { released: 'Payment Released', held: 'Held (Escrow)', available: 'Available now' };

const SIZES = { sm: 'px-2 py-0.5 text-[11px]', md: 'px-2.5 py-0.5 text-xs', lg: 'px-3 py-1 text-sm' };

/**
 * Badge. Props: tone, children, className, dot (bool), icon (lucide component), size (sm|md|lg).
 */
export default function Badge({ tone = 'gray', children, className = '', dot = false, icon: Icon, size = 'md', title }) {
  return (
    <span title={title} className={`inline-flex max-w-full items-center gap-1.5 whitespace-nowrap rounded-full font-medium ring-1 ring-inset ${SIZES[size] || SIZES.md} ${TONES[tone] || TONES.gray} ${className}`}>
      {dot && <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${DOTS[tone] || DOTS.gray}`} aria-hidden="true" />}
      {Icon && <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
      <span className="truncate">{children}</span>
    </span>
  );
}

export const statusTone = (status) => STATUS_TONE[status] || 'gray';

export function StatusBadge({ status, label, size, className }) {
  if (!status) return null;
  return <Badge tone={statusTone(status)} dot size={size} className={className}>{label || LABELS[status] || titleCase(status)}</Badge>;
}

/** Small removable chip, used for active filters. */
export function Chip({ children, onRemove, className = '' }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border border-navy-200 bg-navy-50 py-1 pl-3 pr-1 text-xs font-medium text-navy-800 ${className}`}>
      {children}
      {onRemove && (
        <button type="button" onClick={onRemove} className="rounded-full p-0.5 text-navy-500 hover:bg-navy-100 hover:text-navy-900" aria-label={`Remove filter ${typeof children === 'string' ? children : ''}`}>
          <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
        </button>
      )}
    </span>
  );
}
