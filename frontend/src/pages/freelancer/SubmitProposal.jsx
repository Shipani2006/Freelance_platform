import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertCircle, CalendarDays, Check, Circle, Clock, Plus, Send, Trash2, Users,
} from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { jobService, proposalService } from '../../services/jobService.js';
import { paymentService } from '../../services/contractService.js';
import { errorMessage, fieldErrors } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Button from '../../components/ui/Button.jsx';
import Badge, { StatusBadge } from '../../components/ui/Badge.jsx';
import { Input, Textarea } from '../../components/ui/Field.jsx';
import FileInput from '../../components/ui/FileInput.jsx';
import { AppHeader, EmptyBlock, ErrorBlock, Panel } from '../../components/app/Blocks.jsx';
import { PageSkeleton } from '../../components/app/Skeleton.jsx';
import { budgetLabel, date, money, timeAgo, titleCase } from '../../utils/format.js';

const MIN_LETTER = 50;

/** Simple writing checks the freelancer can act on. */
function letterChecks(text, job) {
  const t = text.toLowerCase();
  const skillHits = (job.skills || []).filter((s) => t.includes(s.name.toLowerCase()));
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return [
    { ok: text.trim().length >= MIN_LETTER, label: `At least ${MIN_LETTER} characters`, required: true },
    { ok: words >= 80 && words <= 400, label: '80–400 words (most hired proposals)' },
    { ok: skillHits.length >= 1, label: skillHits.length ? `Mentions ${skillHits.map((s) => s.name).slice(0, 3).join(', ')}` : 'Mention at least one required skill' },
    { ok: /\b(i will|i'll|my approach|plan|step|first|then)\b/.test(t), label: 'Explains how you will approach the work' },
    { ok: /\b(built|delivered|worked on|experience|project|portfolio|previous)\b/.test(t), label: 'Points to similar past work' },
    { ok: /\?/.test(text), label: 'Asks the client a clarifying question' },
  ];
}

export default function SubmitProposal() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const { data: job, loading, error, reload } = useFetch(() => jobService.get(id), [id]);
  const config = useFetch(() => paymentService.config(), []);
  const [form, setForm] = useState({ coverLetter: '', bidAmount: '', deliveryDays: '', relevantExperience: '', additionalComments: '' });
  const [plan, setPlan] = useState([]);
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const checks = useMemo(() => (job ? letterChecks(form.coverLetter, job) : []), [form.coverLetter, job]);

  if (loading && !job) return <PageSkeleton kpis={0} />;
  if (error) return <div className="card"><ErrorBlock message={error} onRetry={reload} /></div>;

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const active = job.myProposal && ['submitted', 'viewed', 'shortlisted', 'accepted'].includes(job.myProposal.status);
  const hourly = job.budget_type === 'hourly';
  const feePct = Number(config.data?.feePercent ?? 10);
  const bid = Number(form.bidAmount) || 0;
  const fee = Math.round(bid * feePct) / 100;
  const net = bid - fee;
  const planTotal = plan.reduce((s, m) => s + (Number(m.amount) || 0), 0);
  const planDays = plan.reduce((s, m) => s + (Number(m.days) || 0), 0);
  const min = Number(job.budget_min); const max = Number(job.budget_max);
  const position = bid ? (bid < min ? 'below' : bid > max ? 'above' : 'within') : null;

  const addRow = () => setPlan((p) => [...p, { title: '', amount: '', days: '' }]);
  const setRow = (i, k, v) => setPlan((p) => p.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const applyPlanTotals = () => {
    setForm((f) => ({ ...f, bidAmount: planTotal || f.bidAmount, deliveryDays: planDays || f.deliveryDays }));
    toast.success('Bid and delivery updated from your milestone plan');
  };

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (form.coverLetter.trim().length < MIN_LETTER) errs.coverLetter = `Write at least ${MIN_LETTER} characters`;
    if (!(bid > 0)) errs.bidAmount = 'Enter your bid';
    if (!(Number(form.deliveryDays) >= 1 && Number(form.deliveryDays) <= 365)) errs.deliveryDays = 'Between 1 and 365 days';
    const rows = plan.filter((m) => m.title.trim() || Number(m.amount));
    if (rows.some((m) => !m.title.trim() || !(Number(m.amount) > 0))) errs.plan = 'Give every milestone a title and an amount, or remove the empty rows';
    setErrors(errs);
    if (Object.keys(errs).length) return toast.error('Some details need attention');
    const planText = rows.length
      ? `Proposed milestones:\n${rows.map((m, i) => `${i + 1}. ${m.title.trim()} - ${money(m.amount)}${Number(m.days) ? ` (${m.days} days)` : ''}`).join('\n')}`
      : '';
    const additionalComments = [planText, form.additionalComments.trim()].filter(Boolean).join('\n\n').slice(0, 2000);
    setSaving(true);
    try {
      await proposalService.submit({ jobId: job.id, ...form, additionalComments }, files);
      toast.success('Proposal sent. The client has been notified.');
      navigate('/freelancer/proposals');
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally { setSaving(false); }
  };

  const header = (
    <AppHeader
      back={{ to: `/jobs/${job.id}`, label: 'Job details' }}
      title="Send a proposal"
      subtitle={<Link to={`/jobs/${job.id}`} className="font-medium text-navy-700 hover:underline">{job.title}</Link>}
    />
  );

  if (active || job.status !== 'open') {
    return (
      <>
        {header}
        <div className="card">
          <EmptyBlock
            icon={active ? Send : AlertCircle}
            title={active ? 'You already applied to this job' : 'This job is no longer accepting proposals'}
            message={active ? `You sent ${money(job.myProposal.bid_amount)} for ${job.myProposal.delivery_days} days, ${timeAgo(job.myProposal.created_at)}.` : `The job is ${titleCase(job.status).toLowerCase()}.`}
            action={<>{active && <StatusBadge status={job.myProposal.status} />}<Button to="/freelancer/proposals" variant="secondary">My proposals</Button><Button to="/jobs">Find other jobs</Button></>}
          />
        </div>
      </>
    );
  }

  return (
    <>
      {header}
      {!user.profileCompleted && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertCircle className="h-4 w-4" />Clients only receive proposals from complete profiles. Add your title, bio, rate and skills first.
          <Link to="/freelancer/profile/edit" className="font-semibold underline">Complete profile</Link>
        </div>
      )}
      <form onSubmit={submit} className="grid gap-6 xl:grid-cols-[1fr_340px]" noValidate>
        <div className="min-w-0 space-y-6">
          <Panel title="Cover letter" description="Open with the client's problem, then how you'd solve it.">
            <Textarea rows={10} value={form.coverLetter} onChange={set('coverLetter')} error={errors.coverLetter} maxLength={5000} required
              placeholder={`Hi! I read your brief for "${job.title}".\n\nHow I'd approach it: …\nSimilar work I've delivered: …\nA question before I start: …`}
              hint={`${form.coverLetter.length}/5000`} />
            <ul className="mt-4 grid gap-1.5 sm:grid-cols-2">
              {checks.map((c) => (
                <li key={c.label} className={`flex items-start gap-2 text-sm ${c.ok ? 'text-emerald-700' : c.required ? 'text-slate-700' : 'text-slate-500'}`}>
                  {c.ok ? <Check className="mt-0.5 h-4 w-4 shrink-0" /> : <Circle className="mt-0.5 h-4 w-4 shrink-0 text-slate-300" />}{c.label}
                </li>
              ))}
            </ul>
          </Panel>

          <Panel title="Your terms">
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label={hourly ? 'Hourly rate (₹/hr)' : 'Total bid (₹)'} type="number" min="1" inputMode="decimal" value={form.bidAmount} onChange={set('bidAmount')} error={errors.bidAmount} required
                hint={position === 'below' ? 'Below the client\'s budget range' : position === 'above' ? `${Math.round(((bid - max) / max) * 100)}% above the client's budget; explain why in your letter` : position === 'within' ? 'Within the client\'s budget' : `Client budget: ${budgetLabel(job)}`} />
              <Input label="Delivery time (days)" type="number" min="1" max="365" value={form.deliveryDays} onChange={set('deliveryDays')} error={errors.deliveryDays} required
                hint={job.delivery_days ? `Client expects about ${job.delivery_days} days` : job.deadline ? `Client deadline ${date(job.deadline)}` : undefined} />
            </div>

            {!hourly && (
              <div className="mt-6">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">Milestone plan <span className="font-normal text-slate-500">(optional)</span></p>
                    <p className="text-xs text-slate-500">Clients fund work milestone by milestone. A clear plan makes it easier to say yes.</p>
                  </div>
                  <Button size="sm" variant="secondary" icon={Plus} onClick={addRow} disabled={plan.length >= 6}>Add milestone</Button>
                </div>
                {plan.length > 0 && (
                  <div className="space-y-2">
                    {plan.map((m, i) => (
                      <div key={i} className="grid grid-cols-[1fr_110px_80px_auto] items-center gap-2">
                        <input className="input" placeholder={`Milestone ${i + 1}, e.g. Wireframes`} value={m.title} onChange={(e) => setRow(i, 'title', e.target.value)} aria-label={`Milestone ${i + 1} title`} maxLength={120} />
                        <input className="input" type="number" min="1" placeholder="₹" value={m.amount} onChange={(e) => setRow(i, 'amount', e.target.value)} aria-label={`Milestone ${i + 1} amount`} />
                        <input className="input" type="number" min="1" placeholder="Days" value={m.days} onChange={(e) => setRow(i, 'days', e.target.value)} aria-label={`Milestone ${i + 1} days`} />
                        <button type="button" onClick={() => setPlan((p) => p.filter((_, j) => j !== i))} className="rounded p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600" aria-label={`Remove milestone ${i + 1}`}><Trash2 className="h-4 w-4" /></button>
                      </div>
                    ))}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-sm">
                      <span>Plan total <b className="tabular-nums">{money(planTotal)}</b> over <b>{planDays || 0} days</b>{bid > 0 && planTotal !== bid && <span className="ml-2 text-amber-700">· differs from your bid</span>}</span>
                      {planTotal > 0 && (planTotal !== bid || (planDays && planDays !== Number(form.deliveryDays))) && <Button size="sm" variant="link" onClick={applyPlanTotals}>Use as bid</Button>}
                    </div>
                    {errors.plan && <p className="text-xs text-rose-600">{errors.plan}</p>}
                  </div>
                )}
              </div>
            )}
          </Panel>

          <Panel title="Supporting details">
            <div className="space-y-4">
              <Textarea label="Relevant experience" rows={4} value={form.relevantExperience} onChange={set('relevantExperience')} maxLength={3000} placeholder="Similar projects, results, links to your portfolio." />
              <Textarea label="Anything else" rows={3} value={form.additionalComments} onChange={set('additionalComments')} maxLength={1500} placeholder="Availability, assumptions, what you need from the client." />
              <FileInput files={files} onChange={setFiles} max={5} label="Attachments (samples, CV)" />
            </div>
          </Panel>
        </div>

        <aside className="space-y-4 xl:sticky xl:top-24 xl:self-start">
          <Panel title="Job summary">
            <p className="font-semibold text-emerald-700">{budgetLabel(job)}</p>
            <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
              <span>{hourly ? 'Hourly' : 'Fixed price'}</span><span>{titleCase(job.experience_level)}</span>
              <span className="inline-flex items-center gap-1"><Users className="h-3.5 w-3.5" />{job.proposals_count} proposals</span>
              {job.delivery_days && <span className="inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{job.delivery_days} days</span>}
              {job.deadline && <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />{date(job.deadline)}</span>}
            </p>
            <p className="mt-3 line-clamp-6 text-sm text-slate-600">{job.description}</p>
            <div className="mt-3 flex flex-wrap gap-1.5">{job.skills.map((s) => <Badge key={s.id} size="sm">{s.name}</Badge>)}</div>
          </Panel>
          <Panel title="What you'd receive">
            <dl className="space-y-2 text-sm">
              <div className="flex justify-between"><dt className="text-slate-500">Your bid</dt><dd className="font-medium tabular-nums">{money(bid)}{hourly ? '/hr' : ''}</dd></div>
              <div className="flex justify-between"><dt className="text-slate-500">Platform fee ({feePct}%)</dt><dd className="tabular-nums text-slate-600">−{money(fee)}</dd></div>
              <div className="flex justify-between border-t border-slate-100 pt-2"><dt className="font-semibold">You receive</dt><dd className="font-bold tabular-nums text-emerald-700">{money(net)}{hourly ? '/hr' : ''}</dd></div>
            </dl>
            <p className="mt-3 text-xs text-slate-500">The client funds each milestone in advance; the money is released to you when they approve the work.</p>
          </Panel>
          <Button type="submit" variant="accent" size="lg" className="w-full" icon={Send} loading={saving} disabled={!user.profileCompleted}>Send proposal</Button>
        </aside>
      </form>
    </>
  );
}
