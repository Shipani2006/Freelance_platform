import { useEffect } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  CalendarDays, Clock, MapPin, Briefcase, Users, Pencil, Eye, Pause, Play, XCircle, Send, Trash2, Wallet, GraduationCap,
  ShieldCheck, Link2, Paperclip, ArrowRight, Building2, Timer, LogIn,
} from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { jobService } from '../../services/jobService.js';
import { errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import Badge, { StatusBadge } from '../../components/ui/Badge.jsx';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import { AttachmentList } from '../../components/ui/FileInput.jsx';
import { Skeleton, SkeletonText } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import { RatingPill } from '../../components/ui/StarRating.jsx';
import { Breadcrumbs } from '../../components/ui/PageHeader.jsx';
import MessageButton from '../../components/common/MessageButton.jsx';
import JobCard from '../../components/common/JobCard.jsx';
import { date, money, timeAgo, titleCase } from '../../utils/format.js';
import { budgetCompact, inr, inrCompact } from '../../components/ui/formatters.js';

function DetailsSkeleton() {
  return (
    <div className="container-page py-10" role="status" aria-live="polite">
      <span className="sr-only">Loading job…</span>
      <Skeleton className="h-3 w-48" />
      <Skeleton className="mt-4 h-8 w-2/3" />
      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="card p-6"><Skeleton className="h-20 w-full" /><SkeletonText lines={6} className="mt-6" /></div>
        <div className="card p-6"><Skeleton className="h-10 w-full" /><SkeletonText lines={4} className="mt-6" /></div>
      </div>
    </div>
  );
}

function Fact({ icon: Icon, label, value, title }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 rounded-lg bg-navy-50 p-2 text-navy-700"><Icon className="h-4 w-4" aria-hidden="true" /></span>
      <div className="min-w-0">
        <dt className="text-xs text-ink-500">{label}</dt>
        <dd className="num mt-0.5 font-semibold text-ink-900" title={title}>{value}</dd>
      </div>
    </div>
  );
}

function SimilarJobs({ job }) {
  const { data, loading } = useFetch(() => jobService.search({ categoryId: job.category_id, excludeId: job.id, limit: 3, sort: 'newest' }), [job.id, job.category_id]);
  if (!loading && !data?.length) return null;
  return (
    <section className="mt-12" aria-labelledby="similar-h">
      <div className="mb-5 flex items-end justify-between gap-3">
        <h2 id="similar-h" className="text-display-sm font-bold">More {job.category_name} jobs</h2>
        <Button to={`/jobs?categoryId=${job.category_id}`} variant="ghost" size="sm" iconRight={ArrowRight}>View all</Button>
      </div>
      {loading ? <div className="grid gap-4 md:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="card p-5"><SkeletonText lines={4} /></div>)}</div> : (
        <div className="grid gap-4 md:grid-cols-3">{data.map((j) => <JobCard key={j.id} job={j} compact />)}</div>
      )}
    </section>
  );
}

export default function JobDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { data: job, loading, error, reload, setData } = useFetch(() => jobService.get(id), [id]);

  useEffect(() => { if (job?.title) document.title = `${job.title} - FreelanceHub`; }, [job?.title]);

  if (loading && !job) return <DetailsSkeleton />;
  if (error) {
    return (
      <div className="container-page py-16">
        <div className="card">
          {/not found/i.test(error)
            ? <EmptyState icon={Briefcase} title="This job is no longer available" message="It may have been filled, closed or removed by the client." action={<Button to="/jobs">Browse open jobs</Button>} />
            : <ErrorState message={error} onRetry={reload} />}
        </div>
      </div>
    );
  }

  const setStatus = async (status, label) => {
    if (['closed', 'cancelled'].includes(status) && !(await confirm({ title: `${label} this job?`, message: 'Pending proposals will be declined and freelancers notified.', danger: true, confirmLabel: label }))) return;
    try {
      const updated = await jobService.setStatus(job.id, status);
      setData((j) => ({ ...j, ...updated }));
      toast.success(`Job ${status === 'open' ? 'is now open' : status}`);
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const remove = async () => {
    if (!(await confirm({ title: 'Delete this job?', message: 'This cannot be undone.', danger: true, confirmLabel: 'Delete' }))) return;
    try {
      await jobService.remove(job.id);
      toast.success('Job deleted');
      navigate('/client/jobs');
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success('Link copied');
    } catch { toast.error('Could not copy the link'); }
  };

  const mp = job.myProposal;
  const activeProposal = mp && ['submitted', 'viewed', 'shortlisted', 'accepted'].includes(mp.status);
  const budgetTitle = job.budget_min === job.budget_max ? inr(job.budget_max) : `${inr(job.budget_min)} to ${inr(job.budget_max)}`;
  const posted = job.published_at || job.created_at;

  const actionCard = (
    <Card bodyClass="p-5">
      <p className="text-xs text-ink-500">{job.budget_type === 'hourly' ? 'Hourly rate' : 'Fixed budget'}</p>
      <p className="num mt-0.5 font-display text-3xl font-bold text-ink-900" title={budgetTitle}>{budgetCompact(job)}</p>
      <p className="mt-1 text-xs text-ink-500">{job.proposals_count} proposal{job.proposals_count === 1 ? '' : 's'} so far</p>
      <div className="mt-5 border-t border-slate-100 pt-5">
        {job.isOwner ? (
          <div className="space-y-2">
            <p className="mb-1 text-sm font-semibold">Manage this job</p>
            {job.contract && <Button to={`/contracts/${job.contract.id}`} full icon={Briefcase}>View contract</Button>}
            <Button to={`/client/jobs/${job.id}/proposals`} variant="accent" full icon={Users}>Review proposals ({job.proposals_count})</Button>
            {['draft', 'open', 'paused'].includes(job.status) && <Button to={`/client/jobs/${job.id}/edit`} variant="secondary" full icon={Pencil}>Edit job</Button>}
            {job.status === 'draft' && <Button variant="secondary" full icon={Eye} onClick={() => setStatus('open')}>Publish</Button>}
            {job.status === 'open' && <Button variant="secondary" full icon={Pause} onClick={() => setStatus('paused')}>Pause</Button>}
            {job.status === 'paused' && <Button variant="secondary" full icon={Play} onClick={() => setStatus('open')}>Resume</Button>}
            {['draft', 'open', 'paused'].includes(job.status) && !job.contract && <Button variant="secondary" full icon={XCircle} onClick={() => setStatus('closed', 'Close')}>Close job</Button>}
            {!job.contract && <Button variant="danger-ghost" full icon={Trash2} onClick={remove}>Delete</Button>}
          </div>
        ) : user?.role === 'freelancer' ? (
          activeProposal ? (
            <div className="space-y-3 text-sm">
              <p className="font-semibold">Your proposal</p>
              <dl className="space-y-2 rounded-lg bg-slate-50 p-3">
                <div className="flex items-center justify-between"><dt className="text-ink-500">Status</dt><dd><StatusBadge status={mp.status} /></dd></div>
                <div className="flex items-center justify-between"><dt className="text-ink-500">Your bid</dt><dd className="num font-semibold">{money(mp.bid_amount)}</dd></div>
                <div className="flex items-center justify-between"><dt className="text-ink-500">Delivery</dt><dd className="font-semibold">{mp.delivery_days} days</dd></div>
              </dl>
              {job.contract ? <Button to={`/contracts/${job.contract.id}`} full>Open contract</Button> : <Button to="/freelancer/proposals" variant="secondary" full>Manage proposals</Button>}
              <div className="[&>button]:w-full"><MessageButton userId={job.client_id} jobId={job.id} label="Message client" /></div>
            </div>
          ) : job.status === 'open' ? (
            <div className="space-y-3">
              <Button to={`/jobs/${job.id}/apply`} variant="accent" size="lg" full icon={Send}>Submit a proposal</Button>
              <p className="text-xs leading-5 text-ink-500">Include your price, delivery time and why you are a good fit. The client is notified right away.</p>
              {mp && <p className="text-xs text-ink-500">Your previous proposal was {mp.status}.</p>}
            </div>
          ) : <p className="text-sm text-ink-500">This job is not accepting proposals.</p>
        ) : user?.role === 'client' ? (
          <div className="space-y-3">
            <p className="text-sm text-ink-600">You are signed in as a client. Need something similar done?</p>
            <Button to="/client/jobs/new" variant="secondary" full>Post a similar job</Button>
          </div>
        ) : user?.role === 'admin' ? (
          <Button to="/admin/jobs" variant="secondary" full>Moderate in admin panel</Button>
        ) : (
          <div className="space-y-2.5">
            <Button to="/login" state={{ from: `/jobs/${job.id}` }} variant="accent" size="lg" full icon={LogIn}>Log in to apply</Button>
            <Button to="/register?role=freelancer" variant="secondary" full>Create a freelancer account</Button>
            <p className="pt-1 text-xs text-ink-500">Signing up is free. You only need an account to send proposals.</p>
          </div>
        )}
      </div>
      <button type="button" onClick={copyLink} className="mt-4 inline-flex items-center gap-1.5 rounded text-xs font-semibold text-navy-700 hover:underline"><Link2 className="h-3.5 w-3.5" aria-hidden="true" />Copy link to this job</button>
    </Card>
  );

  return (
    <div>
      <section className="border-b border-line bg-white">
        <div className="container-page py-8">
          <Breadcrumbs className="mb-4" items={[{ label: 'Find work', to: '/jobs' }, { label: job.category_name || 'Jobs', to: `/jobs?categoryId=${job.category_id}` }, { label: job.title }]} />
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={job.status} />
                <Badge tone="navy">{job.category_name}</Badge>
                {Number(job.client_payment_verified) === 1 && <Badge tone="green" icon={ShieldCheck}>Payment verified client</Badge>}
              </div>
              <h1 className="mt-3 text-display-sm font-bold sm:text-display-md">{job.title}</h1>
              <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-ink-500">
                <span className="inline-flex items-center gap-1"><Clock className="h-4 w-4" aria-hidden="true" />Posted {timeAgo(posted)}</span>
                {job.client_location && <span className="inline-flex items-center gap-1"><MapPin className="h-4 w-4" aria-hidden="true" />{job.client_location}</span>}
                <span className="inline-flex items-center gap-1"><Users className="h-4 w-4" aria-hidden="true" />{job.proposals_count} proposal{job.proposals_count === 1 ? '' : 's'}</span>
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="container-page py-8">
        <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
          <div className="min-w-0 space-y-6">
            <div className="lg:hidden">{actionCard}</div>
            <Card bodyClass="p-6">
              <dl className="grid grid-cols-2 gap-5 sm:grid-cols-3">
                <Fact icon={Wallet} label={job.budget_type === 'hourly' ? 'Hourly rate' : 'Budget'} value={budgetCompact(job)} title={budgetTitle} />
                <Fact icon={Briefcase} label="Project type" value={job.budget_type === 'hourly' ? 'Hourly' : 'Fixed price'} />
                <Fact icon={GraduationCap} label="Experience" value={titleCase(job.experience_level)} />
                <Fact icon={Timer} label="Expected delivery" value={job.delivery_days ? `${job.delivery_days} days` : 'Flexible'} />
                <Fact icon={CalendarDays} label="Deadline" value={job.deadline ? date(job.deadline) : 'No fixed date'} />
                <Fact icon={Users} label="Proposals" value={job.proposals_count} />
              </dl>
            </Card>

            <Card title="About the project" bodyClass="p-6">
              <p className="max-w-[72ch] whitespace-pre-line text-[15px] leading-7 text-ink-700">{job.description}</p>
              {job.additional_requirements && (
                <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50/60 p-4">
                  <h3 className="font-sans text-sm font-semibold text-amber-900">Additional requirements</h3>
                  <p className="mt-1.5 whitespace-pre-line text-sm leading-6 text-amber-900/90">{job.additional_requirements}</p>
                </div>
              )}
            </Card>

            <Card title="Skills required" bodyClass="p-6">
              {job.skills?.length ? (
                <div className="flex flex-wrap gap-2">
                  {job.skills.map((s) => (
                    <Link key={s.id} to={`/jobs?skills=${s.id}`} className="rounded-full border border-navy-100 bg-navy-50 px-3 py-1 text-sm font-medium text-navy-800 transition hover:border-navy-300 hover:bg-navy-100">{s.name}</Link>
                  ))}
                </div>
              ) : <p className="text-sm text-ink-500">No specific skills listed.</p>}
            </Card>

            {job.attachments?.length > 0 && (
              <Card title="Attachments" icon={Paperclip} bodyClass="p-6"><AttachmentList items={job.attachments} /></Card>
            )}
          </div>

          <aside className="space-y-6">
            <div className="hidden lg:block">{actionCard}</div>

            <Card title="About the client" bodyClass="p-5">
              <Link to={`/clients/${job.client_id}`} className="group flex items-center gap-3">
                <Avatar src={job.client_avatar} name={job.company_name || job.client_name} size="md" square />
                <div className="min-w-0">
                  <p className="truncate font-semibold text-ink-900 group-hover:text-navy-700 group-hover:underline">{job.company_name || job.client_name}</p>
                  {job.company_name && <p className="truncate text-xs text-ink-500">{job.client_name}</p>}
                </div>
              </Link>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <RatingPill value={job.client_rating} count={job.client_rating_count} />
                {Number(job.client_payment_verified) === 1
                  ? <Badge tone="green" size="sm" icon={ShieldCheck}>Payment verified</Badge>
                  : <Badge tone="gray" size="sm">Payment not yet verified</Badge>}
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 text-sm">
                <div><dt className="text-xs text-ink-500">Jobs posted</dt><dd className="num font-semibold">{job.client_jobs_posted}</dd></div>
                <div><dt className="text-xs text-ink-500">Open now</dt><dd className="num font-semibold">{job.client_open_jobs ?? '—'}</dd></div>
                <div><dt className="text-xs text-ink-500">Hires</dt><dd className="num font-semibold">{job.client_hires}</dd></div>
                <div><dt className="text-xs text-ink-500">Total spent</dt><dd className="num font-semibold" title={inr(job.client_total_spent)}>{inrCompact(job.client_total_spent)}</dd></div>
              </dl>
              <ul className="mt-4 space-y-1.5 border-t border-slate-100 pt-4 text-sm text-ink-600">
                {job.client_location && <li className="flex items-center gap-2"><MapPin className="h-4 w-4 text-ink-400" aria-hidden="true" />{job.client_location}</li>}
                <li className="flex items-center gap-2"><Building2 className="h-4 w-4 text-ink-400" aria-hidden="true" />Member since {date(job.client_since)}</li>
              </ul>
              {job.company_description && <p className="mt-4 line-clamp-4 text-sm leading-6 text-ink-600">{job.company_description}</p>}
              <Button to={`/clients/${job.client_id}`} variant="ghost" size="sm" className="-ml-3 mt-2" iconRight={ArrowRight}>View client profile</Button>
            </Card>
          </aside>
        </div>

        {job.category_id && job.status === 'open' && <SimilarJobs job={job} />}
      </div>
    </div>
  );
}
