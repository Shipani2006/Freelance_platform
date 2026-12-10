import { useParams } from 'react-router-dom';
import { BadgeCheck, MapPin, Briefcase, Award, GraduationCap, ExternalLink, Clock, Pencil } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { profileService } from '../../services/profileService.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Badge, { StatusBadge } from '../../components/ui/Badge.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import { Stars } from '../../components/ui/StarRating.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { ErrorState } from '../../components/ui/EmptyState.jsx';
import ReviewList from '../../components/common/ReviewList.jsx';
import MessageButton from '../../components/common/MessageButton.jsx';
import { date, money, titleCase } from '../../utils/format.js';

export default function FreelancerProfile() {
  const { id } = useParams();
  const { user } = useAuth();
  const socket = useSocket();
  const { data: f, loading, error, reload } = useFetch(() => profileService.freelancer(id), [id]);

  if (loading && !f) return <PageLoader />;
  if (error) return <div className="container-page py-10"><div className="card"><ErrorState message={error} onRetry={reload} /></div></div>;
  const isMe = user?.id === f.id;

  return (
    <div className="container-page py-10">
      <div className="card overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-navy-800 to-navy-600" />
        <div className="flex flex-col gap-4 px-6 pb-6 sm:flex-row sm:items-end sm:justify-between">
          <div className="-mt-10 flex items-end gap-4">
            <Avatar src={f.avatar_url} name={f.full_name} size="xl" online={socket?.isOnline(f.id)} />
            <div className="pb-1">
              <h1 className="flex items-center gap-2 text-2xl font-bold">{f.full_name}{f.is_verified ? <BadgeCheck className="h-6 w-6 text-accent-500" title="Verified freelancer" /> : null}</h1>
              <p className="text-slate-600">{f.title || 'Freelancer'}</p>
              <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-slate-500">
                <Stars value={f.rating_avg} count={f.rating_count} />
                {f.location && <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" />{f.location}</span>}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {isMe && <Button to="/freelancer/profile/edit" variant="secondary" icon={Pencil}>Edit profile</Button>}
            {user?.role === 'client' && <MessageButton userId={f.id} label="Contact" variant="accent" />}
            {!user && <Button to="/login" variant="accent">Log in to contact</Button>}
          </div>
        </div>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card title="About">
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{f.bio || 'No biography yet.'}</p>
            {f.experience_summary && (<><h4 className="mt-5 text-sm font-semibold">Experience</h4><p className="mt-1 whitespace-pre-line text-sm text-slate-700">{f.experience_summary}</p></>)}
          </Card>
          <Card title="Portfolio">
            {f.portfolio.length ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {f.portfolio.map((p) => (
                  <div key={p.id} className="overflow-hidden rounded-xl border border-slate-200">
                    {p.image_url ? <img src={p.image_url} alt={p.title} className="h-40 w-full object-cover" /> : <div className="flex h-40 items-center justify-center bg-slate-100 text-slate-400"><Briefcase className="h-8 w-8" /></div>}
                    <div className="p-4">
                      <p className="font-semibold">{p.title}</p>
                      {p.description && <p className="mt-1 line-clamp-3 text-sm text-slate-600">{p.description}</p>}
                      {p.project_url && <a href={p.project_url} target="_blank" rel="noreferrer" className="mt-2 inline-flex items-center gap-1 text-sm link">View project <ExternalLink className="h-3.5 w-3.5" /></a>}
                    </div>
                  </div>
                ))}
              </div>
            ) : <p className="text-sm text-slate-500">No portfolio projects yet.</p>}
          </Card>
          <Card title={`Reviews (${f.rating_count})`}><ReviewList reviews={f.reviews} showBreakdown /></Card>
        </div>

        <aside className="space-y-6">
          <Card>
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Hourly rate</dt><dd className="font-semibold">{f.hourly_rate ? `${money(f.hourly_rate)}/hr` : '—'}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Availability</dt><dd><StatusBadge status={f.availability} /></dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Experience</dt><dd>{titleCase(f.experience_level)} · {f.years_experience} yrs</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Completed projects</dt><dd>{f.completed_projects}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Active contracts</dt><dd>{f.stats.active_contracts}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Member since</dt><dd className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{date(f.created_at)}</dd></div>
            </dl>
          </Card>
          <Card title="Skills">
            <div className="flex flex-wrap gap-2">{f.skills.length ? f.skills.map((s) => <Badge key={s.id} tone="navy">{s.name}</Badge>) : <span className="text-sm text-slate-500">No skills listed</span>}</div>
          </Card>
          <Card title="Education">
            {f.education.length ? (
              <ul className="space-y-3">
                {f.education.map((e) => (
                  <li key={e.id} className="flex gap-3 text-sm">
                    <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    <div><p className="font-medium">{e.degree}{e.field_of_study ? `, ${e.field_of_study}` : ''}</p><p className="text-slate-500">{e.institution} {e.start_year ? `· ${e.start_year}–${e.end_year || 'present'}` : ''}</p></div>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-slate-500">Not added</p>}
          </Card>
          <Card title="Certifications">
            {f.certifications.length ? (
              <ul className="space-y-3">
                {f.certifications.map((c) => (
                  <li key={c.id} className="flex gap-3 text-sm">
                    <Award className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" />
                    <div>
                      <p className="font-medium">{c.credential_url ? <a href={c.credential_url} target="_blank" rel="noreferrer" className="link">{c.name}</a> : c.name}</p>
                      <p className="text-slate-500">{[c.issuer, c.issue_date && date(c.issue_date)].filter(Boolean).join(' · ')}</p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-slate-500">Not added</p>}
          </Card>
        </aside>
      </div>
    </div>
  );
}
