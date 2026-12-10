import { Link } from 'react-router-dom';
import { Clock, MapPin, Users, CalendarDays, ShieldCheck, Star } from 'lucide-react';
import Badge, { StatusBadge } from '../ui/Badge.jsx';
import { date, timeAgo, titleCase } from '../../utils/format.js';
import { budgetCompact, inr } from '../ui/formatters.js';

const proposalsLabel = (n) => {
  const c = Number(n || 0);
  if (c === 0) return 'No proposals yet';
  return `${c} proposal${c === 1 ? '' : 's'}`;
};

/**
 * Job listing card.
 * Props: job, showStatus (bool), compact (hides description and footer details).
 */
export default function JobCard({ job, showStatus = false, compact = false }) {
  const posted = job.published_at || job.created_at;
  const budgetFull = job.budget_min === job.budget_max ? inr(job.budget_max) : `${inr(job.budget_min)} to ${inr(job.budget_max)}`;
  const rating = Number(job.client_rating || 0);
  return (
    <Link to={`/jobs/${job.id}`} className="card card-hover group flex h-full flex-col p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="min-w-0 truncate text-xs font-medium text-ink-500">
          <span className="text-navy-700">{job.category_name || 'General'}</span>
          <span className="mx-1.5 text-ink-300" aria-hidden="true">/</span>
          <span>Posted {timeAgo(posted)}</span>
        </p>
        {showStatus && <StatusBadge status={job.status} size="sm" />}
      </div>

      <h3 className="mt-2 line-clamp-2 font-display text-[1.05rem] font-semibold leading-snug text-ink-900 group-hover:text-navy-700">{job.title}</h3>

      <div className="mt-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <span className="num font-display text-lg font-bold text-ink-900" title={`${budgetFull}${job.budget_type === 'hourly' ? ' per hour' : ''}`}>{budgetCompact(job)}</span>
        <span className="text-xs text-ink-500">{job.budget_type === 'hourly' ? 'Hourly rate' : 'Fixed price'}</span>
        <span className="text-xs text-ink-500">{titleCase(job.experience_level)} level</span>
      </div>

      {!compact && <p className="mt-2 line-clamp-2 text-sm leading-6 text-ink-600">{job.description}</p>}

      {job.skills?.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {job.skills.slice(0, compact ? 3 : 5).map((s) => <Badge key={s.id} tone="gray" size="sm">{s.name}</Badge>)}
          {job.skills.length > (compact ? 3 : 5) && <Badge tone="outline" size="sm">+{job.skills.length - (compact ? 3 : 5)}</Badge>}
        </div>
      )}

      <div className="mt-auto pt-4">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-t border-slate-100 pt-3 text-xs text-ink-500">
          <span className="inline-flex items-center gap-1 font-medium text-ink-700"><Users className="h-3.5 w-3.5" aria-hidden="true" />{proposalsLabel(job.proposals_count)}</span>
          {Number(job.client_payment_verified) === 1 && (
            <span className="inline-flex items-center gap-1 text-accent-700"><ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />Payment verified</span>
          )}
          {rating > 0 && (
            <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" /><span className="num">{rating.toFixed(1)}</span><span className="sr-only">client rating</span></span>
          )}
          {!compact && job.delivery_days && <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" aria-hidden="true" />{job.delivery_days} days</span>}
          {!compact && job.deadline && <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />Due {date(job.deadline)}</span>}
          {job.client_location && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" aria-hidden="true" />{job.client_location}</span>}
        </div>
      </div>
    </Link>
  );
}
