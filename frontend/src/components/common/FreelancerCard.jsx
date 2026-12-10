import { Link } from 'react-router-dom';
import { BadgeCheck, MapPin, Briefcase } from 'lucide-react';
import Avatar from '../ui/Avatar.jsx';
import Badge, { StatusBadge } from '../ui/Badge.jsx';
import { Stars } from '../ui/StarRating.jsx';
import { money, titleCase } from '../../utils/format.js';

export default function FreelancerCard({ f }) {
  return (
    <Link to={`/freelancers/${f.id}`} className="card flex h-full flex-col p-5 transition hover:border-navy-300 hover:shadow-md">
      <div className="flex items-start gap-3">
        <Avatar src={f.avatar_url} name={f.full_name} size="lg" />
        <div className="min-w-0 flex-1">
          <p className="flex items-center gap-1 truncate font-semibold text-slate-900">
            {f.full_name}{f.is_verified ? <BadgeCheck className="h-4 w-4 shrink-0 text-accent-500" title="Verified" /> : null}
          </p>
          <p className="truncate text-sm text-slate-600">{f.title || 'Freelancer'}</p>
          <div className="mt-1"><Stars value={f.rating_avg} count={f.rating_count} size="h-3.5 w-3.5" /></div>
        </div>
      </div>
      <p className="mt-3 line-clamp-2 text-sm text-slate-600">{f.bio || 'No bio yet.'}</p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {(f.skills || []).slice(0, 4).map((s) => <Badge key={s.id}>{s.name}</Badge>)}
      </div>
      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-sm">
        <span className="font-semibold text-slate-900">{f.hourly_rate ? `${money(f.hourly_rate)}/hr` : 'Rate not set'}</span>
        <span className="flex items-center gap-3 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1"><Briefcase className="h-3.5 w-3.5" />{f.completed_projects} done</span>
          {f.location && <span className="hidden items-center gap-1 sm:inline-flex"><MapPin className="h-3.5 w-3.5" />{f.location.split(',')[0]}</span>}
        </span>
      </div>
      <div className="mt-2 flex gap-2">
        <StatusBadge status={f.availability} />
        <Badge tone="navy">{titleCase(f.experience_level)}</Badge>
      </div>
    </Link>
  );
}
