import { Link } from 'react-router-dom';
import { Clock, MapPin, Users, CalendarDays } from 'lucide-react';
import Badge, { StatusBadge } from '../ui/Badge.jsx';
import { budgetLabel, date, timeAgo, titleCase } from '../../utils/format.js';

export default function JobCard({ job, showStatus = false }) {
  return (
    <Link to={`/jobs/${job.id}`} className="card block p-5 transition hover:border-navy-300 hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-slate-500">{job.category_name || 'General'} · Posted {timeAgo(job.published_at || job.created_at)}</p>
          <h3 className="mt-1 line-clamp-2 text-base font-semibold text-slate-900">{job.title}</h3>
        </div>
        {showStatus && <StatusBadge status={job.status} />}
      </div>
      <p className="mt-2 text-sm font-semibold text-accent-700">{budgetLabel(job)} <span className="font-normal text-slate-500">· {job.budget_type === 'hourly' ? 'Hourly' : 'Fixed price'} · {titleCase(job.experience_level)}</span></p>
      <p className="mt-2 line-clamp-2 text-sm text-slate-600">{job.description}</p>
      {job.skills?.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {job.skills.slice(0, 5).map((s) => <Badge key={s.id} tone="gray">{s.name}</Badge>)}
          {job.skills.length > 5 && <Badge tone="gray">+{job.skills.length - 5}</Badge>}
        </div>
      )}
      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{job.proposals_count} proposal{job.proposals_count === 1 ? '' : 's'}</span>
        {job.delivery_days && <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{job.delivery_days} days</span>}
        {job.deadline && <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />Due {date(job.deadline)}</span>}
        {job.client_location && <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" />{job.client_location}</span>}
      </div>
    </Link>
  );
}
