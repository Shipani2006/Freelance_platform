import { titleCase } from '../../utils/format.js';

const TONES = {
  gray: 'bg-slate-100 text-slate-700 ring-slate-200',
  blue: 'bg-blue-50 text-blue-700 ring-blue-200',
  green: 'bg-accent-50 text-accent-700 ring-accent-200',
  yellow: 'bg-amber-50 text-amber-700 ring-amber-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  purple: 'bg-violet-50 text-violet-700 ring-violet-200',
  navy: 'bg-navy-50 text-navy-700 ring-navy-200',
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

const LABELS = { released: 'Payment Released', held: 'Held (Escrow)' };

export default function Badge({ tone = 'gray', children, className = '' }) {
  return <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${TONES[tone]} ${className}`}>{children}</span>;
}

export function StatusBadge({ status, label }) {
  if (!status) return null;
  return <Badge tone={STATUS_TONE[status] || 'gray'}>{label || LABELS[status] || titleCase(status)}</Badge>;
}
