import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { CalendarDays, Clock, MapPin, Star, Briefcase, Users, Pencil, Eye, Pause, Play, XCircle, Send, Trash2 } from 'lucide-react';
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
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { ErrorState } from '../../components/ui/EmptyState.jsx';
import MessageButton from '../../components/common/MessageButton.jsx';
import { budgetLabel, date, money, timeAgo, titleCase } from '../../utils/format.js';

export default function JobDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { data: job, loading, error, reload, setData } = useFetch(() => jobService.get(id), [id]);

  if (loading && !job) return <PageLoader />;
  if (error) return <div className="container-page py-10"><div className="card"><ErrorState message={error} onRetry={reload} /></div></div>;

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

  const mp = job.myProposal;
  const activeProposal = mp && ['submitted', 'viewed', 'shortlisted', 'accepted'].includes(mp.status);

  return (
    <div className="container-page py-10">
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm text-slate-500">{job.category_name} · Posted {timeAgo(job.published_at || job.created_at)}</p>
                <h1 className="mt-1 text-2xl font-bold">{job.title}</h1>
              </div>
              <StatusBadge status={job.status} />
            </div>
            <div className="mt-5 grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4 text-sm sm:grid-cols-4">
              <div><p className="text-slate-500">Budget</p><p className="font-semibold">{budgetLabel(job)}</p></div>
              <div><p className="text-slate-500">Type</p><p className="font-semibold">{job.budget_type === 'hourly' ? 'Hourly' : 'Fixed price'}</p></div>
              <div><p className="text-slate-500">Experience</p><p className="font-semibold">{titleCase(job.experience_level)}</p></div>
              <div><p className="text-slate-500">Proposals</p><p className="font-semibold">{job.proposals_count}</p></div>
            </div>
            <h2 className="mt-6 text-lg font-semibold">Description</h2>
            <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-slate-700">{job.description}</p>
            {job.additional_requirements && (
              <>
                <h2 className="mt-6 text-lg font-semibold">Additional requirements</h2>
                <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{job.additional_requirements}</p>
              </>
            )}
            <h2 className="mt-6 text-lg font-semibold">Required skills</h2>
            <div className="mt-2 flex flex-wrap gap-2">{job.skills.map((s) => <Badge key={s.id} tone="navy">{s.name}</Badge>)}</div>
            <div className="mt-6 flex flex-wrap gap-6 text-sm text-slate-600">
              {job.delivery_days && <span className="inline-flex items-center gap-1.5"><Clock className="h-4 w-4" />Expected delivery: {job.delivery_days} days</span>}
              {job.deadline && <span className="inline-flex items-center gap-1.5"><CalendarDays className="h-4 w-4" />Deadline: {date(job.deadline)}</span>}
            </div>
            {job.attachments?.length > 0 && (
              <>
                <h2 className="mt-6 text-lg font-semibold">Attachments</h2>
                <div className="mt-2"><AttachmentList items={job.attachments} /></div>
              </>
            )}
          </Card>
        </div>

        <aside className="space-y-6">
          <Card>
            {job.isOwner ? (
              <div className="space-y-2">
                <p className="mb-2 text-sm font-semibold">Manage this job</p>
                {job.contract && <Button to={`/contracts/${job.contract.id}`} className="w-full" icon={Briefcase}>View contract</Button>}
                <Button to={`/client/jobs/${job.id}/proposals`} variant="accent" className="w-full" icon={Users}>View proposals ({job.proposals_count})</Button>
                {['draft', 'open', 'paused'].includes(job.status) && <Button to={`/client/jobs/${job.id}/edit`} variant="secondary" className="w-full" icon={Pencil}>Edit job</Button>}
                {job.status === 'draft' && <Button variant="secondary" className="w-full" icon={Eye} onClick={() => setStatus('open')}>Publish</Button>}
                {job.status === 'open' && <Button variant="secondary" className="w-full" icon={Pause} onClick={() => setStatus('paused')}>Pause</Button>}
                {job.status === 'paused' && <Button variant="secondary" className="w-full" icon={Play} onClick={() => setStatus('open')}>Resume</Button>}
                {['draft', 'open', 'paused'].includes(job.status) && !job.contract && <Button variant="secondary" className="w-full" icon={XCircle} onClick={() => setStatus('closed', 'Close')}>Close job</Button>}
                {!job.contract && <Button variant="ghost" className="w-full text-red-600" icon={Trash2} onClick={remove}>Delete</Button>}
              </div>
            ) : user?.role === 'freelancer' ? (
              activeProposal ? (
                <div className="space-y-3 text-sm">
                  <p className="font-semibold">Your proposal</p>
                  <div className="flex items-center justify-between"><span>Status</span><StatusBadge status={mp.status} /></div>
                  <div className="flex items-center justify-between"><span>Bid</span><b>{money(mp.bid_amount)}</b></div>
                  <div className="flex items-center justify-between"><span>Delivery</span><b>{mp.delivery_days} days</b></div>
                  {job.contract ? <Button to={`/contracts/${job.contract.id}`} className="w-full">Open contract</Button> : <Button to="/freelancer/proposals" variant="secondary" className="w-full">Manage proposals</Button>}
                  <MessageButton userId={job.client_id} jobId={job.id} label="Message client" />
                </div>
              ) : job.status === 'open' ? (
                <div className="space-y-3">
                  <p className="text-sm text-slate-600">Interested in this project?</p>
                  <Button to={`/jobs/${job.id}/apply`} variant="accent" size="lg" className="w-full" icon={Send}>Submit a proposal</Button>
                  {mp && <p className="text-xs text-slate-500">Your previous proposal was {mp.status}.</p>}
                </div>
              ) : <p className="text-sm text-slate-500">This job is not accepting proposals.</p>
            ) : user?.role === 'client' ? (
              <p className="text-sm text-slate-500">Switch to a freelancer account to apply to jobs.</p>
            ) : user?.role === 'admin' ? (
              <Button to="/admin/jobs" variant="secondary" className="w-full">Moderate in admin panel</Button>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-slate-600">Log in as a freelancer to send a proposal.</p>
                <Button to="/login" state={{ from: `/jobs/${job.id}` }} className="w-full">Log in to apply</Button>
                <Button to="/register?role=freelancer" variant="secondary" className="w-full">Create freelancer account</Button>
              </div>
            )}
          </Card>

          <Card title="About the client">
            <div className="flex items-center gap-3">
              <Avatar src={job.client_avatar} name={job.client_name} />
              <div>
                <Link to={`/clients/${job.client_id}`} className="font-semibold hover:underline">{job.company_name || job.client_name}</Link>
                {job.client_location && <p className="flex items-center gap-1 text-xs text-slate-500"><MapPin className="h-3 w-3" />{job.client_location}</p>}
              </div>
            </div>
            <dl className="mt-4 space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Rating</dt><dd className="inline-flex items-center gap-1"><Star className="h-4 w-4 fill-amber-400 text-amber-400" />{Number(job.client_rating || 0).toFixed(1)} ({job.client_rating_count})</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Jobs posted</dt><dd>{job.client_jobs_posted}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Hires</dt><dd>{job.client_hires}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Total spent</dt><dd>{money(job.client_total_spent)}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Member since</dt><dd>{date(job.client_since)}</dd></div>
            </dl>
            {job.company_description && <p className="mt-3 text-sm text-slate-600">{job.company_description}</p>}
          </Card>
        </aside>
      </div>
    </div>
  );
}
