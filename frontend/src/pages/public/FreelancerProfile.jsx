import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  MapPin, Briefcase, Award, GraduationCap, ExternalLink, Clock, Pencil, Star, CheckCircle2, LogIn, Image as ImageIcon,
  UserRound, Link2, FolderKanban, ArrowRight,
} from 'lucide-react';
import toast from 'react-hot-toast';
import useFetch from '../../hooks/useFetch.js';
import { profileService } from '../../services/profileService.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Badge, { StatusBadge } from '../../components/ui/Badge.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { RatingBreakdown, Stars } from '../../components/ui/StarRating.jsx';
import { Skeleton, SkeletonText } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import { Breadcrumbs } from '../../components/ui/PageHeader.jsx';
import ReviewList from '../../components/common/ReviewList.jsx';
import MessageButton from '../../components/common/MessageButton.jsx';
import FreelancerCard from '../../components/common/FreelancerCard.jsx';
import { date, titleCase } from '../../utils/format.js';
import { inr, inrCompact } from '../../components/ui/formatters.js';

function ProfileSkeleton() {
  return (
    <div role="status" aria-live="polite">
      <span className="sr-only">Loading profile…</span>
      <div className="h-40 bg-navy-900" />
      <div className="container-page -mt-12 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="card p-6"><Skeleton className="h-24 w-24" rounded="!rounded-full" /><Skeleton className="mt-4 h-6 w-1/3" /><SkeletonText lines={4} className="mt-6" /></div>
        <div className="card p-6"><SkeletonText lines={6} /></div>
      </div>
    </div>
  );
}

function PortfolioGallery({ items }) {
  const [open, setOpen] = useState(null);
  if (!items.length) return <EmptyState compact icon={FolderKanban} title="No portfolio projects yet" message="Past work will show here once it is added." />;
  return (
    <>
      <ul className="grid gap-4 sm:grid-cols-2">
        {items.map((p) => (
          <li key={p.id}>
            <button type="button" onClick={() => setOpen(p)} className="group block w-full overflow-hidden rounded-xl border border-line bg-white text-left transition hover:border-navy-200 hover:shadow-lift focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-500">
              <div className="aspect-[16/10] overflow-hidden bg-slate-100">
                {p.image_url
                  ? <img src={p.image_url} alt={p.title} loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-[1.03]" />
                  : (
                    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-navy-50 to-slate-100 text-navy-300">
                      <ImageIcon className="h-10 w-10" aria-hidden="true" />
                    </div>
                  )}
              </div>
              <div className="p-4">
                <p className="font-semibold text-ink-900 group-hover:text-navy-700">{p.title}</p>
                {p.description && <p className="mt-1 line-clamp-2 text-sm text-ink-600">{p.description}</p>}
              </div>
            </button>
          </li>
        ))}
      </ul>
      <Modal open={Boolean(open)} onClose={() => setOpen(null)} title={open?.title} size="lg"
        footer={open?.project_url ? <Button href={open.project_url} iconRight={ExternalLink}>Open project</Button> : null}>
        {open && (
          <div>
            {open.image_url && <img src={open.image_url} alt={open.title} className="mb-4 w-full rounded-xl border border-line object-contain" />}
            {open.description ? <p className="whitespace-pre-line text-sm leading-7 text-ink-700">{open.description}</p> : <p className="text-sm text-ink-500">No description provided.</p>}
            <p className="mt-4 text-xs text-ink-400">Added {date(open.created_at)}</p>
          </div>
        )}
      </Modal>
    </>
  );
}

function SimilarFreelancers({ f }) {
  const skillIds = (f.skills || []).slice(0, 3).map((s) => s.id);
  const { data } = useFetch(
    () => (skillIds.length ? profileService.searchFreelancers({ skills: skillIds.join(','), excludeId: f.id, limit: 3, sort: 'rating' }) : Promise.resolve({ data: [], meta: null })),
    [f.id],
  );
  if (!data?.length) return null;
  return (
    <section className="mt-12" aria-labelledby="sim-h">
      <div className="mb-5 flex items-end justify-between gap-3">
        <h2 id="sim-h" className="text-display-sm font-bold">Freelancers with similar skills</h2>
        <Button to={`/freelancers?skills=${skillIds.join(',')}`} variant="ghost" size="sm" iconRight={ArrowRight}>See more</Button>
      </div>
      <div className="grid gap-4 md:grid-cols-3">{data.map((x) => <FreelancerCard key={x.id} f={x} />)}</div>
    </section>
  );
}

export default function FreelancerProfile() {
  const { id } = useParams();
  const { user } = useAuth();
  const socket = useSocket();
  const { data: f, loading, error, reload } = useFetch(() => profileService.freelancer(id), [id]);

  useEffect(() => { if (f?.full_name) document.title = `${f.full_name} - FreelanceHub`; }, [f?.full_name]);

  if (loading && !f) return <ProfileSkeleton />;
  if (error) {
    return (
      <div className="container-page py-16"><div className="card">
        {/not found/i.test(error)
          ? <EmptyState icon={UserRound} title="This profile is not available" message="The freelancer may have closed their account." action={<Button to="/freelancers">Find other freelancers</Button>} />
          : <ErrorState message={error} onRetry={reload} />}
      </div></div>
    );
  }
  const isMe = user?.id === f.id;
  const online = socket?.isOnline?.(f.id) ? true : undefined;
  const rs = f.review_summary;
  const copyLink = async () => {
    try { await navigator.clipboard.writeText(window.location.href); toast.success('Profile link copied'); } catch { toast.error('Could not copy the link'); }
  };

  const cta = isMe ? (
    <Button to="/freelancer/profile/edit" variant="secondary" icon={Pencil}>Edit profile</Button>
  ) : user?.role === 'client' ? (
    <>
      <MessageButton userId={f.id} label="Message" variant="secondary" />
      <Button to="/client/jobs/new" variant="accent">Post a job to invite</Button>
    </>
  ) : !user ? (
    <Button to="/login" state={{ from: `/freelancers/${f.id}` }} variant="accent" icon={LogIn}>Log in to contact</Button>
  ) : null;

  return (
    <div>
      <section className="relative h-36 overflow-hidden bg-navy-900 sm:h-44">
        <div className="bg-grid-dark absolute inset-0" aria-hidden="true" />
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-accent-500/20 blur-3xl" aria-hidden="true" />
        <div className="container-page relative pt-5"><Breadcrumbs light items={[{ label: 'Find talent', to: '/freelancers' }, { label: f.full_name }]} /></div>
      </section>

      <div className="container-page">
        <div className="card relative -mt-16 p-6 sm:p-8">
          <div className="flex flex-col gap-6 md:flex-row md:items-start md:justify-between">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-end">
              <div className="-mt-20 sm:-mt-24"><Avatar src={f.avatar_url} name={f.full_name} size="2xl" online={online} verified={Boolean(f.is_verified)} className="shadow-lift [&>*]:ring-4" /></div>
              <div className="min-w-0">
                <h1 className="text-display-sm font-bold">{f.full_name}</h1>
                <p className="mt-0.5 text-lg text-ink-600">{f.title || 'Freelancer'}</p>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-ink-500">
                  <Stars value={f.rating_avg} count={f.rating_count} />
                  {f.location && <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" aria-hidden="true" />{f.location}</span>}
                  <StatusBadge status={f.availability} />
                  {f.is_verified ? <Badge tone="green" icon={CheckCircle2}>Identity verified</Badge> : null}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 md:justify-end">{cta}</div>
          </div>

          <dl className="mt-8 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
            {[
              ['Hourly rate', f.hourly_rate ? inr(f.hourly_rate) : '—', null],
              ['Completed projects', f.completed_projects || 0, null],
              ['Total earned', inrCompact(f.stats?.total_earned), inr(f.stats?.total_earned)],
              ['Active contracts', f.stats?.active_contracts ?? 0, null],
            ].map(([label, value, title]) => (
              <div key={label} className="bg-white px-4 py-4">
                <dt className="text-xs text-ink-500">{label}</dt>
                <dd className="num mt-1 font-display text-xl font-bold text-ink-900" title={title || undefined}>{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="mt-6 grid gap-6 pb-4 lg:grid-cols-[1fr_340px]">
          <div className="min-w-0 space-y-6">
            <Card title="About" bodyClass="p-6">
              <p className="max-w-[72ch] whitespace-pre-line text-[15px] leading-7 text-ink-700">{f.bio || 'This freelancer has not written a bio yet.'}</p>
              {f.experience_summary && (
                <div className="mt-6 border-t border-slate-100 pt-5">
                  <h3 className="font-sans text-sm font-semibold text-ink-900">Experience</h3>
                  <p className="mt-2 max-w-[72ch] whitespace-pre-line text-sm leading-6 text-ink-700">{f.experience_summary}</p>
                </div>
              )}
            </Card>

            <Card title="Portfolio" subtitle={f.portfolio.length ? `${f.portfolio.length} project${f.portfolio.length === 1 ? '' : 's'}` : undefined} bodyClass="p-6">
              <PortfolioGallery items={f.portfolio} />
            </Card>

            <Card title="Reviews" icon={Star} subtitle={rs?.count ? 'From clients after completed contracts' : undefined} bodyClass="p-6">
              {rs?.count > 0 && <RatingBreakdown summary={rs} className="mb-6 border-b border-slate-100 pb-6" />}
              <ReviewList reviews={f.reviews} showBreakdown pageSize={5} emptyMessage="Reviews appear here after this freelancer completes a contract." />
            </Card>
          </div>

          <aside className="space-y-6">
            <Card title="Details" bodyClass="p-5">
              <dl className="space-y-3 text-sm">
                <div className="flex justify-between gap-3"><dt className="text-ink-500">Experience</dt><dd className="text-right font-medium">{titleCase(f.experience_level)}{f.years_experience ? `, ${f.years_experience} yrs` : ''}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-ink-500">Availability</dt><dd><StatusBadge status={f.availability} size="sm" /></dd></div>
                <div className="flex justify-between gap-3"><dt className="text-ink-500">Reviews</dt><dd className="num font-medium">{f.rating_count}</dd></div>
                <div className="flex justify-between gap-3"><dt className="text-ink-500">Member since</dt><dd className="inline-flex items-center gap-1 font-medium"><Clock className="h-3.5 w-3.5 text-ink-400" aria-hidden="true" />{date(f.created_at)}</dd></div>
              </dl>
              <button type="button" onClick={copyLink} className="mt-4 inline-flex items-center gap-1.5 rounded text-xs font-semibold text-navy-700 hover:underline"><Link2 className="h-3.5 w-3.5" aria-hidden="true" />Copy profile link</button>
            </Card>

            <Card title="Skills" bodyClass="p-5">
              <div className="flex flex-wrap gap-2">
                {f.skills.length ? f.skills.map((s) => (
                  <Link key={s.id} to={`/freelancers?skills=${s.id}`} className="rounded-full border border-navy-100 bg-navy-50 px-3 py-1 text-sm font-medium text-navy-800 hover:border-navy-300">{s.name}</Link>
                )) : <span className="text-sm text-ink-500">No skills listed</span>}
              </div>
            </Card>

            <Card title="Education" icon={GraduationCap} bodyClass="p-5">
              {f.education.length ? (
                <ol className="space-y-4">
                  {f.education.map((e) => (
                    <li key={e.id} className="text-sm">
                      <p className="font-semibold text-ink-900">{e.degree}{e.field_of_study ? `, ${e.field_of_study}` : ''}</p>
                      <p className="text-ink-500">{e.institution}</p>
                      {e.start_year && <p className="num text-xs text-ink-400">{e.start_year} to {e.end_year || 'present'}</p>}
                    </li>
                  ))}
                </ol>
              ) : <p className="text-sm text-ink-500">Not added yet</p>}
            </Card>

            <Card title="Certifications" icon={Award} bodyClass="p-5">
              {f.certifications.length ? (
                <ul className="space-y-4">
                  {f.certifications.map((c) => (
                    <li key={c.id} className="text-sm">
                      <p className="font-semibold text-ink-900">{c.credential_url ? <a href={c.credential_url} target="_blank" rel="noreferrer" className="link inline-flex items-center gap-1">{c.name}<ExternalLink className="h-3 w-3" aria-hidden="true" /></a> : c.name}</p>
                      <p className="text-ink-500">{[c.issuer, c.issue_date && date(c.issue_date)].filter(Boolean).join(', ')}</p>
                    </li>
                  ))}
                </ul>
              ) : <p className="text-sm text-ink-500">Not added yet</p>}
            </Card>

            {!user && (
              <div className="rounded-xl border border-accent-200 bg-accent-50 p-5">
                <Briefcase className="h-6 w-6 text-accent-700" aria-hidden="true" />
                <p className="mt-3 font-semibold text-ink-900">Want to work with {f.full_name.split(' ')[0]}?</p>
                <p className="mt-1 text-sm text-ink-600">Create a free client account, post your project and invite proposals.</p>
                <Button to="/register?role=client" variant="accent" size="sm" className="mt-4">Sign up to hire</Button>
              </div>
            )}
          </aside>
        </div>

        <div className="pb-16"><SimilarFreelancers f={f} /></div>
      </div>
    </div>
  );
}
