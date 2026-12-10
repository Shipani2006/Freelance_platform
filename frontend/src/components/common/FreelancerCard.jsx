import { Link } from 'react-router-dom';
import { MapPin, Briefcase } from 'lucide-react';
import Avatar from '../ui/Avatar.jsx';
import Badge from '../ui/Badge.jsx';
import { RatingPill } from '../ui/StarRating.jsx';
import { titleCase } from '../../utils/format.js';
import { inr } from '../ui/formatters.js';

const AVAIL = {
  available: { dot: 'bg-accent-500', text: 'Available now' },
  busy: { dot: 'bg-amber-500', text: 'Busy' },
  unavailable: { dot: 'bg-slate-400', text: 'Not available' },
};

/**
 * Freelancer summary card. Props: f (freelancer row from /freelancers), online (optional bool), layout ('card' | 'row').
 */
export default function FreelancerCard({ f, online, layout = 'card' }) {
  const avail = AVAIL[f.availability] || AVAIL.unavailable;
  const skills = f.skills || [];
  const row = layout === 'row';
  return (
    <Link to={`/freelancers/${f.id}`} className={`card card-hover group flex h-full p-5 ${row ? 'flex-col gap-4 sm:flex-row' : 'flex-col'}`}>
      <div className={`flex items-start gap-3.5 ${row ? 'sm:w-72 sm:shrink-0' : ''}`}>
        <Avatar src={f.avatar_url} name={f.full_name} size="lg" verified={Boolean(f.is_verified)} online={online} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-base font-semibold text-ink-900 group-hover:text-navy-700">{f.full_name}</p>
          <p className="truncate text-sm text-ink-600">{f.title || 'Freelancer'}</p>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5">
            <RatingPill value={f.rating_avg} count={f.rating_count} />
            <span className="inline-flex items-center gap-1.5 text-xs text-ink-500"><span className={`h-1.5 w-1.5 rounded-full ${avail.dot}`} aria-hidden="true" />{avail.text}</span>
          </div>
        </div>
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <p className={`line-clamp-2 text-sm leading-6 text-ink-600 ${row ? '' : 'mt-3'}`}>{f.bio || 'This freelancer has not written a bio yet.'}</p>
        {skills.length > 0 && (
          <div className="mt-3 flex flex-wrap gap-1.5">
            {skills.slice(0, 4).map((s) => <Badge key={s.id} tone="gray" size="sm">{s.name}</Badge>)}
            {skills.length > 4 && <Badge tone="outline" size="sm">+{skills.length - 4}</Badge>}
          </div>
        )}
        <div className="mt-auto pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3">
            <span className="num text-sm text-ink-900">
              {f.hourly_rate ? <><b className="font-display text-base font-bold">{inr(f.hourly_rate)}</b><span className="text-ink-500">/hr</span></> : <span className="text-ink-500">Rate on request</span>}
            </span>
            <span className="flex items-center gap-3 text-xs text-ink-500">
              <span className="inline-flex items-center gap-1" title="Completed projects"><Briefcase className="h-3.5 w-3.5" aria-hidden="true" />{f.completed_projects || 0} done</span>
              {f.location && <span className="inline-flex max-w-[9rem] items-center gap-1 truncate"><MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />{f.location.split(',')[0]}</span>}
            </span>
          </div>
          <p className="mt-2 text-xs text-ink-500">{titleCase(f.experience_level)} level{f.years_experience ? ` with ${f.years_experience} years of experience` : ''}</p>
        </div>
      </div>
    </Link>
  );
}
