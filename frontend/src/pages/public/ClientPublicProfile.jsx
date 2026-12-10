import { useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { MapPin, Globe, Building2, ShieldCheck, Star, Briefcase, Clock, ExternalLink } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { profileService } from '../../services/profileService.js';
import { jobService } from '../../services/jobService.js';
import Avatar from '../../components/ui/Avatar.jsx';
import Badge from '../../components/ui/Badge.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import { RatingBreakdown, Stars } from '../../components/ui/StarRating.jsx';
import { Skeleton, SkeletonText } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import { Breadcrumbs } from '../../components/ui/PageHeader.jsx';
import ReviewList from '../../components/common/ReviewList.jsx';
import JobCard from '../../components/common/JobCard.jsx';
import { date } from '../../utils/format.js';
import { inr, inrCompact } from '../../components/ui/formatters.js';

function OpenJobs({ clientId }) {
  const { data, meta, loading } = useFetch(() => jobService.search({ clientId, limit: 4, sort: 'newest' }), [clientId]);
  return (
    <Card title="Open jobs" subtitle={meta ? `${meta.total} accepting proposals` : undefined} icon={Briefcase} bodyClass="p-5">
      {loading && !data ? <div className="grid gap-4 md:grid-cols-2">{[0, 1].map((i) => <div key={i} className="card p-5"><SkeletonText lines={4} /></div>)}</div>
        : data?.length ? <div className="grid gap-4 md:grid-cols-2">{data.map((j) => <JobCard key={j.id} job={j} compact />)}</div>
          : <EmptyState compact icon={Briefcase} title="No open jobs right now" message="This client is not hiring at the moment." />}
    </Card>
  );
}

export default function ClientPublicProfile() {
  const { id } = useParams();
  const { data: c, loading, error, reload } = useFetch(() => profileService.client(id), [id]);
  useEffect(() => { if (c) document.title = `${c.company_name || c.full_name} - FreelanceHub`; }, [c]);

  if (loading && !c) {
    return (
      <div className="container-page max-w-5xl py-10" role="status"><span className="sr-only">Loading…</span>
        <div className="card p-6"><Skeleton className="h-16 w-16" /><Skeleton className="mt-4 h-6 w-1/3" /><SkeletonText lines={3} className="mt-4" /></div>
      </div>
    );
  }
  if (error) {
    return (
      <div className="container-page py-16"><div className="card">
        {/not found/i.test(error)
          ? <EmptyState icon={Building2} title="This client profile is not available" action={<Button to="/jobs">Browse jobs</Button>} />
          : <ErrorState message={error} onRetry={reload} />}
      </div></div>
    );
  }
  const name = c.company_name || c.full_name;
  const stats = [
    ['Jobs posted', c.jobs_posted, null],
    ['Hires', c.hires, null],
    ['Completed', c.completed_contracts ?? '—', null],
    ['Total spent', inrCompact(c.total_spent), inr(c.total_spent)],
  ];

  return (
    <div className="container-page max-w-6xl py-8">
      <Breadcrumbs className="mb-4" items={[{ label: 'Find work', to: '/jobs' }, { label: 'Clients' }, { label: name }]} />
      <div className="card p-6 sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <Avatar src={c.avatar_url} name={name} size="xl" square />
          <div className="min-w-0 flex-1">
            <h1 className="text-display-sm font-bold">{name}</h1>
            {c.company_name && <p className="text-ink-600">Represented by {c.full_name}</p>}
            <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-ink-500">
              <Stars value={c.rating_avg} count={c.rating_count} />
              {c.industry && <span className="inline-flex items-center gap-1"><Building2 className="h-4 w-4" aria-hidden="true" />{c.industry}</span>}
              {c.location && <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" aria-hidden="true" />{c.location}</span>}
              <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" aria-hidden="true" />Client since {date(c.created_at)}</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {Number(c.payment_verified) === 1 ? <Badge tone="green" icon={ShieldCheck}>Payment verified</Badge> : <Badge tone="gray">Payment not yet verified</Badge>}
              {Number(c.open_jobs) > 0 && <Badge tone="navy" dot>Hiring now</Badge>}
            </div>
          </div>
          {c.website && <Button href={c.website} variant="secondary" icon={Globe} iconRight={ExternalLink}>Website</Button>}
        </div>
        <dl className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-4">
          {stats.map(([l, v, t]) => (
            <div key={l} className="bg-white px-4 py-4"><dt className="text-xs text-ink-500">{l}</dt><dd className="num mt-1 font-display text-xl font-bold text-ink-900" title={t || undefined}>{v}</dd></div>
          ))}
        </dl>
        {c.company_description && (
          <div className="mt-6">
            <h2 className="font-sans text-sm font-semibold text-ink-900">About</h2>
            <p className="mt-1.5 max-w-[72ch] whitespace-pre-line text-[15px] leading-7 text-ink-700">{c.company_description}</p>
          </div>
        )}
      </div>

      <div className="mt-6 space-y-6">
        <OpenJobs clientId={c.id} />
        <Card title="Reviews from freelancers" icon={Star} bodyClass="p-6">
          {c.review_summary?.count > 0 && <RatingBreakdown summary={c.review_summary} className="mb-6 border-b border-slate-100 pb-6" />}
          <ReviewList reviews={c.reviews} showBreakdown pageSize={5} emptyMessage="Freelancers review clients after a contract is completed." />
        </Card>
      </div>
    </div>
  );
}
