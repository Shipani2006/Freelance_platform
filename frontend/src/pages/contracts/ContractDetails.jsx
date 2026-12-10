import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Plus, Pencil, Trash2, Play, Upload, RotateCcw, CheckCircle2, Wallet, CalendarDays, MessageSquare, ShieldAlert,
  Star, FileText, Receipt, Ban, Flag, BadgeCheck, Lock, Handshake, PartyPopper, XCircle, Clock, ChevronDown, ExternalLink,
} from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { contractService, milestoneService, paymentService } from '../../services/contractService.js';
import { errorMessage, fieldErrors } from '../../services/api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import Button from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { Input, Textarea } from '../../components/ui/Field.jsx';
import FileInput, { AttachmentList } from '../../components/ui/FileInput.jsx';
import { Stars } from '../../components/ui/StarRating.jsx';
import MessageButton from '../../components/common/MessageButton.jsx';
import FundMilestoneModal from '../../components/payments/FundMilestoneModal.jsx';
import { EmptyBlock, ErrorBlock, Panel, Progress } from '../../components/app/Blocks.jsx';
import { PageSkeleton } from '../../components/app/Skeleton.jsx';
import { SegmentBar } from '../../components/app/Charts.jsx';
import Timeline from '../../components/app/Timeline.jsx';
import { MONEY } from '../../components/app/tokens.js';
import { date, dateTime, money, titleCase } from '../../utils/format.js';

const today = () => new Date().toISOString().slice(0, 10);
const OPEN_DISPUTE = ['open', 'under_review', 'awaiting_response'];

// ------------------------------------------------------------------ modals
function MilestoneModal({ contract, milestone, onClose, onSaved }) {
  const remaining = Number(contract.summary.remaining);
  const [form, setForm] = useState(milestone
    ? { title: milestone.title, description: milestone.description || '', deliverables: milestone.deliverables || '', amount: milestone.amount, dueDate: milestone.due_date?.slice(0, 10) || '' }
    : { title: '', description: '', deliverables: '', amount: remaining > 0 ? remaining : '', dueDate: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const max = remaining + (milestone ? Number(milestone.amount) : 0);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const after = max - Number(form.amount || 0);

  const save = async () => {
    const e = {};
    if (form.title.trim().length < 3) e.title = 'Title must be at least 3 characters';
    if (!(Number(form.amount) > 0)) e.amount = 'Enter an amount';
    else if (Number(form.amount) > max + 0.001) e.amount = `Maximum ${money(max)} (remaining contract budget)`;
    if (form.dueDate && form.dueDate < today()) e.dueDate = 'Due date cannot be in the past';
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try {
      if (milestone) await milestoneService.update(milestone.id, form); else await contractService.addMilestone(contract.id, form);
      toast.success(milestone ? 'Milestone updated' : 'Milestone added');
      onSaved();
    } catch (err) { setErrors(fieldErrors(err)); toast.error(errorMessage(err)); } finally { setSaving(false); }
  };

  return (
    <Modal open onClose={onClose} title={milestone ? 'Edit milestone' : 'Add milestone'} size="lg" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={saving} onClick={save}>{milestone ? 'Save changes' : 'Add milestone'}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input className="sm:col-span-2" label="Title" value={form.title} onChange={set('title')} error={errors.title} placeholder="e.g. Wireframes for 5 key screens" required />
        <Textarea className="sm:col-span-2" label="Description" rows={3} value={form.description} onChange={set('description')} />
        <Textarea className="sm:col-span-2" label="Deliverables" rows={3} value={form.deliverables} onChange={set('deliverables')} placeholder="What exactly should be handed over?" />
        <Input label="Amount (₹)" type="number" min="1" step="0.01" value={form.amount} onChange={set('amount')} error={errors.amount} required
          hint={`Available: ${money(max)} · left after this: ${money(Math.max(0, after))}`} />
        <Input label="Due date" type="date" min={today()} value={form.dueDate} onChange={set('dueDate')} error={errors.dueDate} />
      </div>
      <div className="mt-4">
        <Progress label="Contract budget allocated" value={((Number(contract.summary.allocated) - (milestone ? Number(milestone.amount) : 0) + Number(form.amount || 0)) / Number(contract.agreed_amount)) * 100} tone={after < -0.001 ? 'rose' : 'navy'} />
      </div>
    </Modal>
  );
}

function SubmitModal({ milestone, onClose, onSaved }) {
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState([]);
  const [saving, setSaving] = useState(false);
  const feedback = milestone.submissions.find((s) => s.client_feedback && s.status === 'revision_requested')?.client_feedback;
  const save = async () => {
    if (notes.trim().length < 10) return toast.error('Describe what you delivered (at least 10 characters)');
    setSaving(true);
    try { await milestoneService.submit(milestone.id, notes, files); toast.success('Submitted for review'); onSaved(); } catch (err) { toast.error(errorMessage(err)); } finally { setSaving(false); }
    return null;
  };
  return (
    <Modal open onClose={onClose} title={milestone.status === 'revision_requested' ? `Submit revision: ${milestone.title}` : `Submit work: ${milestone.title}`} size="lg"
      footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="accent" icon={Upload} loading={saving} onClick={save}>Submit for review</Button></>}>
      <div className="space-y-4">
        {feedback && <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900"><p className="font-medium">Client asked for</p><p className="mt-1 whitespace-pre-line">{feedback}</p></div>}
        {milestone.deliverables && <div className="rounded-lg bg-slate-50 p-3 text-sm"><p className="font-medium">Expected deliverables</p><p className="mt-1 whitespace-pre-line text-slate-600">{milestone.deliverables}</p></div>}
        <Textarea label="Submission notes" rows={5} value={notes} onChange={(e) => setNotes(e.target.value)} hint={`${notes.trim().length}/5000 · minimum 10 characters`}
          placeholder="What did you deliver? Include links, how to review it, and anything the client should know." required />
        <FileInput label="Deliverable files" files={files} onChange={setFiles} max={10} hint="Up to 10 files: documents, images, archives (10 MB each)" />
      </div>
    </Modal>
  );
}

// ------------------------------------------------------------------ milestone
const STEPS = [
  { key: 'pending', label: 'Created' },
  { key: 'funded', label: 'Funded' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'submitted', label: 'Submitted' },
  { key: 'released', label: 'Paid' },
];
const STEP_INDEX = { pending: 0, funded: 1, in_progress: 2, revision_requested: 2, submitted: 3, approved: 4, released: 4 };

function Stepper({ m }) {
  if (m.status === 'refunded') {
    return <p className="flex items-center gap-2 rounded-lg bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700"><RotateCcw className="h-3.5 w-3.5" />Cancelled and refunded{m.payment?.refunded_at ? ` on ${date(m.payment.refunded_at)}` : ''}</p>;
  }
  const at = STEP_INDEX[m.status] ?? 0;
  return (
    <ol className="flex items-center" aria-label={`Milestone progress: ${titleCase(m.status)}`}>
      {STEPS.map((s, i) => {
        const done = i < at || (i === at && i === STEPS.length - 1);
        const current = i === at && !done;
        const revision = current && m.status === 'revision_requested';
        return (
          <li key={s.key} className={`flex items-center ${i < STEPS.length - 1 ? 'flex-1' : ''}`}>
            <span className="flex flex-col items-center gap-1">
              <span className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ring-2 ${done ? 'bg-emerald-600 text-white ring-emerald-600' : revision ? 'bg-amber-500 text-white ring-amber-500' : current ? 'bg-white text-navy-700 ring-navy-600' : 'bg-white text-slate-400 ring-slate-200'}`}>
                {done ? <CheckCircle2 className="h-3 w-3" /> : i + 1}
              </span>
              <span className={`whitespace-nowrap text-[10px] sm:text-xs ${current ? 'font-semibold text-slate-800' : 'text-slate-500'}`}>{revision ? 'Revision' : s.label}</span>
            </span>
            {i < STEPS.length - 1 && <span className={`mx-1 mb-4 h-0.5 flex-1 rounded ${i < at ? 'bg-emerald-600' : 'bg-slate-200'}`} />}
          </li>
        );
      })}
    </ol>
  );
}

function Submissions({ m }) {
  if (!m.submissions.length) return null;
  const ordered = [...m.submissions].reverse(); // oldest first, numbered
  return (
    <details className="group mt-4 rounded-lg border border-slate-200" open={['submitted', 'revision_requested'].includes(m.status)}>
      <summary className="flex cursor-pointer list-none items-center justify-between px-3 py-2 text-sm font-medium text-slate-700">
        <span>Submissions and revisions ({m.submissions.length})</span>
        <ChevronDown className="h-4 w-4 text-slate-400 transition group-open:rotate-180" />
      </summary>
      <ol className="space-y-3 border-t border-slate-100 p-3">
        {ordered.map((s, i) => (
          <li key={s.id} className="rounded-md bg-slate-50 p-3 text-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-medium text-slate-800">{i === 0 ? 'First submission' : `Revision ${i}`}<span className="ml-2 text-xs font-normal text-slate-500">{dateTime(s.created_at)}</span></span>
              <StatusBadge status={s.status} />
            </div>
            <p className="mt-2 whitespace-pre-line text-slate-700">{s.notes}</p>
            {s.attachments.length > 0 && <div className="mt-2"><AttachmentList items={s.attachments} /></div>}
            {s.client_feedback && (
              <div className={`mt-2 rounded-md border-l-4 p-2 text-xs ${s.status === 'approved' ? 'border-emerald-500 bg-emerald-50 text-emerald-900' : 'border-amber-500 bg-amber-50 text-amber-900'}`}>
                <b>{s.status === 'approved' ? 'Client approved' : 'Client requested changes'}{s.reviewed_at ? ` · ${dateTime(s.reviewed_at)}` : ''}:</b> {s.client_feedback}
              </div>
            )}
          </li>
        ))}
      </ol>
    </details>
  );
}

function MilestoneCard({ m, c, onAction }) {
  const { isClient, isFreelancer } = c.viewer;
  const live = c.status === 'active' || c.status === 'disputed';
  const overdue = m.due_date && m.due_date.slice(0, 10) < today() && !['approved', 'released', 'refunded'].includes(m.status);
  return (
    <article className={`rounded-xl border p-5 ${m.open_dispute ? 'border-rose-200 bg-rose-50/30' : ['submitted', 'revision_requested'].includes(m.status) ? 'border-amber-200' : 'border-slate-200'}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs text-slate-500">Milestone {m.sequence_no}</p>
          <h3 className="font-semibold text-slate-900">{m.title}</h3>
          <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
            {m.due_date && <span className={`inline-flex items-center gap-1 ${overdue ? 'font-semibold text-rose-600' : ''}`}><CalendarDays className="h-3.5 w-3.5" />{overdue ? 'Overdue since' : 'Due'} {date(m.due_date)}</span>}
            {m.funded_at && <span>Funded {date(m.funded_at)}</span>}
            {m.submitted_at && <span>Submitted {date(m.submitted_at)}</span>}
            {m.released_at && <span>Paid {date(m.released_at)}</span>}
          </p>
        </div>
        <div className="text-right">
          <p className="text-lg font-bold tabular-nums">{money(m.amount)}</p>
          <div className="mt-0.5 flex items-center justify-end gap-1"><StatusBadge status={m.status} />{m.open_dispute && <StatusBadge status="disputed" />}</div>
        </div>
      </div>
      <div className="mt-4"><Stepper m={m} /></div>
      {m.payment && ['held', 'release_pending'].includes(m.payment.status) && (
        <p className="mt-3 flex items-center gap-2 text-xs text-violet-700"><Lock className="h-3.5 w-3.5" />{money(m.payment.amount)} held in escrow · {money(m.payment.freelancer_amount)} goes to the freelancer on approval</p>
      )}
      {m.description && <p className="mt-3 whitespace-pre-line text-sm text-slate-600">{m.description}</p>}
      {m.deliverables && <p className="mt-2 text-sm"><span className="font-medium text-slate-700">Deliverables: </span><span className="whitespace-pre-line text-slate-600">{m.deliverables}</span></p>}
      <Submissions m={m} />

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4">
        {live && isClient && m.status === 'pending' && (
          <>
            <Button size="sm" variant="accent" icon={Wallet} onClick={() => onAction('fund', m)}>Fund {money(m.amount)}</Button>
            <Button size="sm" variant="secondary" icon={Pencil} onClick={() => onAction('edit', m)}>Edit</Button>
            <Button size="sm" variant="ghost" icon={Trash2} className="text-rose-600" onClick={() => onAction('delete', m)}>Delete</Button>
          </>
        )}
        {live && isClient && m.status === 'funded' && <><span className="text-sm text-slate-500">Funded. Waiting for the freelancer to start.</span><Button size="sm" variant="ghost" icon={Ban} onClick={() => onAction('cancel', m)}>Cancel and refund</Button></>}
        {live && isClient && ['in_progress', 'revision_requested'].includes(m.status) && <span className="text-sm text-slate-500">The freelancer is working on this.</span>}
        {live && isClient && m.status === 'submitted' && !m.open_dispute && (
          <>
            <Button size="sm" variant="accent" icon={CheckCircle2} onClick={() => onAction('approve', m)}>Approve and release payment</Button>
            <Button size="sm" variant="secondary" icon={RotateCcw} onClick={() => onAction('revision', m)}>Request revision</Button>
          </>
        )}
        {live && isFreelancer && m.status === 'pending' && <span className="text-sm text-slate-500">Waiting for the client to fund this milestone.</span>}
        {live && isFreelancer && m.status === 'funded' && <Button size="sm" variant="accent" icon={Play} onClick={() => onAction('start', m)}>Start work</Button>}
        {live && isFreelancer && ['funded', 'in_progress', 'revision_requested'].includes(m.status) && (
          <Button size="sm" variant={m.status === 'funded' ? 'secondary' : 'accent'} icon={Upload} onClick={() => onAction('submit', m)}>{m.status === 'revision_requested' ? 'Submit revision' : 'Submit deliverables'}</Button>
        )}
        {live && isFreelancer && m.status === 'submitted' && <span className="text-sm text-slate-500">Waiting for the client&apos;s review.</span>}
        {live && ['funded', 'in_progress', 'submitted', 'revision_requested'].includes(m.status) && !m.open_dispute && (isClient || isFreelancer) && (
          <Button size="sm" variant="ghost" icon={Flag} className="text-rose-600" to={`/disputes/new?contractId=${c.id}&milestoneId=${m.id}`}>Raise dispute</Button>
        )}
        {m.payment && ['held', 'released', 'refunded', 'release_pending'].includes(m.payment.status) && (
          <Button size="sm" variant="ghost" icon={Receipt} className="sm:ml-auto" onClick={() => paymentService.receipt(m.payment).then(() => toast.success('Receipt downloaded')).catch((e) => toast.error(errorMessage(e)))}>Receipt {m.payment.receipt_number}</Button>
        )}
      </div>
    </article>
  );
}

// ------------------------------------------------------------------ activity
const ACT = {
  'contract.accepted': ['Contract accepted', Handshake, 'green'],
  'contract.completed': ['Contract completed', PartyPopper, 'green'],
  'contract.cancelled': ['Contract cancelled', XCircle, 'rose'],
  'contract.declined': ['Offer declined', XCircle, 'rose'],
  'contract.withdrawn': ['Offer withdrawn', XCircle, 'rose'],
  'milestone.created': ['Milestone added', Plus, 'navy'],
  'milestone.updated': ['Milestone edited', Pencil, 'slate'],
  'milestone.deleted': ['Milestone deleted', Trash2, 'slate'],
  'milestone.started': ['Work started', Play, 'navy'],
  'milestone.submitted': ['Work submitted', Upload, 'navy'],
  'milestone.revision_requested': ['Revision requested', RotateCcw, 'amber'],
  'milestone.approved': ['Work approved', CheckCircle2, 'green'],
  'milestone.refunded': ['Milestone refunded', RotateCcw, 'rose'],
  'payment.held': ['Payment held in escrow', Lock, 'violet'],
  'payment.released': ['Payment released', Wallet, 'green'],
  'dispute.raised': ['Dispute raised', ShieldAlert, 'rose'],
  'dispute.resolved': ['Dispute decided', BadgeCheck, 'amber'],
  'review.created': ['Review left', Star, 'amber'],
};

function activityItems(history) {
  return history.map((h) => {
    const [title, icon, tone] = ACT[h.action] || [titleCase(h.action.split('.').pop()), Clock, 'slate'];
    const d = h.details || {};
    const bits = [d.title, d.amount ? money(d.amount) : null, d.resolution ? titleCase(d.resolution) : null, d.rating ? `${Number(d.rating).toFixed(1)} ★` : null].filter(Boolean).join(' · ');
    const quote = d.feedback || d.reason;
    return {
      id: h.id, title, icon, tone, at: h.created_at,
      meta: `${h.full_name || 'System'}${h.role ? ` (${h.role})` : ''}${bits ? ` · ${bits}` : ''}`,
      body: quote ? <span className="italic">&ldquo;{quote}&rdquo;</span> : null,
    };
  });
}

function PartyCard({ label, u, sub, to, rating }) {
  return (
    <div className="flex items-center gap-3">
      <Avatar src={u.avatar_url} name={u.full_name} />
      <div className="min-w-0">
        <p className="text-xs text-slate-500">{label}</p>
        <Link to={to} className="block truncate font-semibold text-slate-900 hover:text-navy-700">{u.full_name}{u.is_verified ? <BadgeCheck className="ml-1 inline h-4 w-4 text-emerald-600" aria-label="Verified" /> : null}</Link>
        {sub && <p className="truncate text-xs text-slate-500">{sub}</p>}
        {rating && <Stars value={u.rating_avg} count={u.rating_count} size="h-3 w-3" />}
      </div>
    </div>
  );
}

// ------------------------------------------------------------------ page
export default function ContractDetails() {
  const { id } = useParams();
  const confirm = useConfirm();
  const { data: c, loading, error, reload } = useFetch(() => contractService.get(id), [id]);
  const [modal, setModal] = useState(null);
  const [busy, setBusy] = useState(false);

  if (loading && !c) return <PageSkeleton kpis={0} />;
  if (error) return <div className="card"><ErrorBlock message={error} onRetry={reload} /></div>;
  const { isClient, isFreelancer, isAdmin } = c.viewer;
  const party = isClient || isFreelancer;
  const counterpart = isClient ? c.freelancer : c.client;
  const s = c.summary;
  const openDisputes = c.disputes.filter((d) => OPEN_DISPUTE.includes(d.status));
  const unfunded = Math.max(0, Number(c.agreed_amount) - s.released - s.held - s.refunded);

  const run = async (fn, success) => {
    setBusy(true);
    try { await fn(); toast.success(success); reload(); } catch (err) { toast.error(errorMessage(err)); } finally { setBusy(false); }
  };

  const onAction = async (kind, m) => {
    if (kind === 'fund') return setModal({ kind: 'fund', m });
    if (kind === 'edit') return setModal({ kind: 'milestone', m });
    if (kind === 'submit') return setModal({ kind: 'submit', m });
    if (kind === 'delete') {
      if (await confirm({ title: `Delete "${m.title}"?`, message: `${money(m.amount)} goes back to the unallocated contract budget.`, danger: true, confirmLabel: 'Delete milestone' })) run(() => milestoneService.remove(m.id), 'Milestone deleted');
    } else if (kind === 'start') {
      if (await confirm({ title: `Start "${m.title}"?`, message: 'The client will be told you have started work on this milestone.', confirmLabel: 'Start work' })) run(() => milestoneService.start(m.id), 'Work started');
    } else if (kind === 'approve') {
      const net = m.payment ? money(m.payment.freelancer_amount) : 'The milestone amount minus the platform fee';
      const fb = await confirm({ title: 'Approve work and release payment?', message: `${net} will be released to ${c.freelancer.full_name}. This cannot be undone.`, confirmLabel: 'Approve and release', input: { label: 'Feedback for the freelancer (optional)' } });
      if (fb !== false) run(() => milestoneService.approve(m.id, fb || undefined), 'Work approved and payment released');
    } else if (kind === 'revision') {
      const fb = await confirm({ title: 'Request a revision', message: 'Be specific: what is missing or needs to change?', confirmLabel: 'Send request', input: { label: 'What needs to change?', required: true } });
      if (fb) {
        if (fb.length < 10) return toast.error('Give at least 10 characters of feedback');
        run(() => milestoneService.requestRevision(m.id, fb), 'Revision requested');
      }
    } else if (kind === 'cancel') {
      const reason = await confirm({ title: 'Cancel milestone and refund?', message: `Work has not started. ${money(m.amount)} will be refunded to you.`, danger: true, confirmLabel: 'Cancel and refund', input: { label: 'Reason (optional)' } });
      if (reason !== false) run(() => milestoneService.cancel(m.id, reason || undefined), 'Milestone cancelled and refunded');
    }
    return null;
  };

  const acceptOffer = async () => {
    if (await confirm({ title: 'Accept this contract?', message: `You agree to deliver "${c.title}" for ${money(c.agreed_amount)}. Your other proposals for this job close.`, confirmLabel: 'Accept contract' })) run(() => contractService.accept(c.id), 'Contract accepted');
  };
  const declineOffer = async () => {
    const reason = await confirm({ title: isFreelancer ? 'Decline this contract?' : 'Withdraw this offer?', message: isFreelancer ? 'The client can hire someone else for this job.' : 'The job stays open for other proposals.', danger: true, confirmLabel: isFreelancer ? 'Decline' : 'Withdraw offer', input: { label: 'Reason (optional)' } });
    if (reason !== false) run(() => contractService.decline(c.id, reason || undefined), isFreelancer ? 'Contract declined' : 'Offer withdrawn');
  };
  const complete = async () => {
    if (await confirm({ title: 'Mark contract as completed?', message: 'All milestones are settled. Both of you can then leave a review.', confirmLabel: 'Complete contract' })) run(() => contractService.complete(c.id), 'Contract completed');
  };
  const cancel = async () => {
    const reason = await confirm({ title: 'Cancel this contract?', message: 'Allowed only while no milestone is funded. The job will be cancelled too.', danger: true, confirmLabel: 'Cancel contract', input: { label: 'Reason', required: true } });
    if (reason) run(() => contractService.cancel(c.id, reason), 'Contract cancelled');
  };

  const segments = [
    { key: 'released', label: MONEY.released.label, value: s.released, color: MONEY.released.color },
    { key: 'held', label: MONEY.held.label, value: s.held, color: MONEY.held.color },
    { key: 'pending', label: MONEY.pending.label, value: unfunded, color: MONEY.pending.color },
    { key: 'refunded', label: MONEY.refunded.label, value: s.refunded, color: MONEY.refunded.color },
  ];
  const doneCount = c.milestones.filter((m) => ['released', 'refunded'].includes(m.status)).length;
  const back = isAdmin ? '/admin/contracts' : '/contracts';

  return (
    <>
      {/* Header */}
      <div className="mb-6">
        <p className="text-sm text-slate-500"><Link to={back} className="hover:text-navy-700">Contracts</Link> / <span className="font-mono text-xs">{c.contract_number}</span></p>
        <div className="mt-1 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">{c.title}</h1>
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-500">
              <StatusBadge status={c.status} />
              <span className="inline-flex items-center gap-1"><CalendarDays className="h-4 w-4" />{date(c.start_date)} – {date(c.expected_end_date)}</span>
              {c.job && <Link to={`/jobs/${c.job.id}`} className="inline-flex items-center gap-1 hover:text-navy-700">Job post<ExternalLink className="h-3.5 w-3.5" /></Link>}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {party && (c.conversationId ? <Button to={`/messages?c=${c.conversationId}`} variant="secondary" icon={MessageSquare}>Messages</Button> : <MessageButton userId={counterpart.id} contractId={c.id} />)}
            {c.viewer.canComplete && <Button variant="accent" icon={CheckCircle2} loading={busy} onClick={complete}>Complete contract</Button>}
            {c.viewer.canCancel && <Button variant="ghost" icon={Ban} className="text-rose-600" onClick={cancel}>Cancel contract</Button>}
            {party && c.status === 'active' && !openDisputes.some((d) => !d.milestone_id) && <Button variant="ghost" icon={Flag} className="text-rose-600" to={`/disputes/new?contractId=${c.id}`}>Dispute</Button>}
          </div>
        </div>
      </div>

      {/* State banners */}
      {c.status === 'pending' && (
        <div className="mb-6 flex flex-col gap-4 rounded-xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="font-semibold text-amber-900">{isFreelancer ? 'You have a contract offer' : isClient ? 'Waiting for the freelancer to accept' : 'Offer awaiting the freelancer'}</p>
            <p className="mt-1 text-sm text-amber-800">Agreed amount {money(c.agreed_amount)}. {isFreelancer ? 'Read the terms, then accept to start. Your other proposals for this job will close.' : 'Milestones can be added and funded once the offer is accepted.'}</p>
          </div>
          {party && (
            <div className="flex shrink-0 gap-2">
              {isFreelancer && <Button variant="accent" icon={Handshake} loading={busy} onClick={acceptOffer}>Accept contract</Button>}
              <Button variant="secondary" onClick={declineOffer}>{isFreelancer ? 'Decline' : 'Withdraw offer'}</Button>
            </div>
          )}
        </div>
      )}
      {c.status === 'completed' && party && !c.viewer.hasReviewed && (
        <div className="mb-6 flex flex-col gap-4 rounded-xl border border-emerald-200 bg-emerald-50 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <PartyPopper className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700" />
            <div>
              <p className="font-semibold text-emerald-900">Contract completed {date(c.completed_at)}</p>
              <p className="mt-1 text-sm text-emerald-800">How was working with {counterpart.full_name}? Your review helps others hire and get hired.</p>
            </div>
          </div>
          <Button variant="accent" icon={Star} to={`/contracts/${c.id}/review`}>Leave a review</Button>
        </div>
      )}
      {openDisputes.length > 0 && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          <span className="flex items-center gap-2"><ShieldAlert className="h-4 w-4" />{openDisputes.length} open dispute{openDisputes.length > 1 ? 's' : ''}. Disputed milestones can&apos;t be approved until an administrator decides.</span>
          <Link to={`${isAdmin ? '/admin' : ''}/disputes/${openDisputes[0].id}`} className="font-semibold underline">Open dispute</Link>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          {/* Money */}
          <Panel title="Escrow and payments" description="Where the agreed amount stands right now.">
            <div className="mb-4 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs text-slate-500">Agreed amount</p>
                <p className="text-3xl font-bold tabular-nums tracking-tight text-slate-900">{money(c.agreed_amount)}</p>
              </div>
              <div className="w-full max-w-xs">
                <Progress label={`${doneCount} of ${c.milestones.length} milestones settled`} value={s.progress} tone="green" />
              </div>
            </div>
            <SegmentBar segments={segments} isMoney />
            <p className="mt-4 text-xs text-slate-500">
              {money(s.allocated)} is split into milestones{s.remaining > 0 ? `; ${money(s.remaining)} is not in any milestone yet` : ''}. Funds are held in the platform ledger until the client approves the work.
            </p>
          </Panel>

          {/* Milestones */}
          <Panel title={`Milestones (${c.milestones.length})`}
            action={isClient && c.status === 'active' && s.remaining > 0 && <Button size="sm" icon={Plus} onClick={() => setModal({ kind: 'milestone' })}>Add milestone</Button>}>
            {c.milestones.length ? <div className="space-y-4">{c.milestones.map((m) => <MilestoneCard key={m.id} m={m} c={c} onAction={onAction} />)}</div> : (
              <EmptyBlock compact icon={Wallet} title="No milestones yet"
                message={isClient ? (c.status === 'active' ? 'Split the work into milestones and fund the first one so work can start.' : 'Milestones can be added once the contract is active.') : 'The client adds milestones and funds them before work starts.'}
                action={isClient && c.status === 'active' && <Button icon={Plus} onClick={() => setModal({ kind: 'milestone' })}>Add first milestone</Button>} />
            )}
          </Panel>

          {/* Payments */}
          <Panel title="Payment records" bodyClass="p-0" action={party && <Link to={`/payments?contractId=${c.id}`} className="text-xs font-semibold text-navy-600 hover:text-navy-800">Open in payments</Link>}>
            {c.payments.length ? (
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead><tr><th>Receipt</th><th>Milestone</th><th className="text-right">Amount</th><th className="text-right">Fee</th><th>Status</th><th>Date</th><th><span className="sr-only">Receipt</span></th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {c.payments.map((p) => (
                      <tr key={p.id}>
                        <td className="font-mono text-xs">{p.receipt_number}</td>
                        <td className="max-w-[200px] truncate">{c.milestones.find((m) => m.id === p.milestone_id)?.title || '—'}</td>
                        <td className="text-right font-semibold tabular-nums">{money(p.amount)}</td>
                        <td className="text-right tabular-nums text-slate-500">{money(p.platform_fee)}</td>
                        <td><StatusBadge status={p.status} />{p.failure_reason && <p className="max-w-[180px] truncate text-xs text-rose-500" title={p.failure_reason}>{p.failure_reason}</p>}</td>
                        <td>{dateTime(p.paid_at || p.created_at)}</td>
                        <td>{['held', 'release_pending', 'released', 'refunded'].includes(p.status) && <Button size="sm" variant="ghost" icon={Receipt} onClick={() => paymentService.receipt(p).catch((e) => toast.error(errorMessage(e)))}>PDF</Button>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <EmptyBlock compact icon={Receipt} title="No payments yet" message="Payments appear when a milestone is funded." />}
          </Panel>

          {/* Activity */}
          <Panel title="Activity" description="Everything that happened on this contract, newest first.">
            {c.history.length ? <Timeline items={activityItems(c.history)} dense /> : <p className="text-sm text-slate-500">No activity yet.</p>}
          </Panel>
        </div>

        <aside className="space-y-6">
          <Panel title="People">
            <div className="space-y-4">
              <PartyCard label="Client" u={c.client} sub={c.client.company_name} to={`/clients/${c.client.id}`} rating />
              <div className="border-t border-slate-100" />
              <PartyCard label="Freelancer" u={c.freelancer} sub={c.freelancer.title} to={`/freelancers/${c.freelancer.id}`} rating />
            </div>
          </Panel>

          <Panel title="Key dates">
            <dl className="space-y-2 text-sm">
              {[
                ['Offer sent', dateTime(c.created_at)],
                ['Accepted', c.accepted_at ? dateTime(c.accepted_at) : '—'],
                ['Start', date(c.start_date)],
                ['Expected end', date(c.expected_end_date)],
                c.completed_at && ['Completed', dateTime(c.completed_at)],
                c.cancelled_at && ['Cancelled', dateTime(c.cancelled_at)],
              ].filter(Boolean).map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-slate-500">{k}</dt><dd className="text-right font-medium text-slate-800">{v}</dd></div>)}
            </dl>
          </Panel>

          <Panel title="Disputes" action={c.disputes.length > 0 && <ShieldAlert className="h-4 w-4 text-rose-500" />}>
            {c.disputes.length ? (
              <ul className="space-y-3 text-sm">
                {c.disputes.map((d) => (
                  <li key={d.id}>
                    <Link to={`${isAdmin ? '/admin' : ''}/disputes/${d.id}`} className="block rounded-lg border border-slate-200 p-3 hover:border-navy-300">
                      <div className="flex items-start justify-between gap-2"><span className="font-medium text-slate-800">{d.reason}</span><StatusBadge status={d.status} /></div>
                      <p className="mt-1 text-xs text-slate-500">Raised by {d.raised_by_name} · {date(d.created_at)}{d.resolution ? ` · ${titleCase(d.resolution)}` : ''}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-slate-500">No disputes. If something goes wrong with a funded milestone, either party can raise one.</p>}
          </Panel>

          {c.reviews.length > 0 && (
            <Panel title="Reviews">
              <ul className="space-y-4 text-sm">
                {c.reviews.map((r) => (
                  <li key={r.id}>
                    <p className="text-xs text-slate-500">{r.reviewer_id === c.client_id ? `${c.client.full_name} (client)` : `${c.freelancer.full_name} (freelancer)`}</p>
                    <Stars value={r.rating_overall} size="h-3.5 w-3.5" />
                    {r.comment && <p className="mt-1 text-slate-600">{r.comment}</p>}
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          <Panel title="Terms">
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between text-sm text-slate-600"><span className="inline-flex items-center gap-2"><FileText className="h-4 w-4" />Contract terms</span><ChevronDown className="h-4 w-4 transition group-open:rotate-180" /></summary>
              <p className="mt-3 whitespace-pre-line text-xs leading-relaxed text-slate-600">{c.terms}</p>
            </details>
          </Panel>
        </aside>
      </div>

      {modal?.kind === 'milestone' && <MilestoneModal contract={c} milestone={modal.m} onClose={() => setModal(null)} onSaved={() => { setModal(null); reload(); }} />}
      {modal?.kind === 'submit' && <SubmitModal milestone={modal.m} onClose={() => setModal(null)} onSaved={() => { setModal(null); reload(); }} />}
      {modal?.kind === 'fund' && <FundMilestoneModal milestone={modal.m} onClose={() => { setModal(null); reload(); }} onFunded={() => { setModal(null); reload(); }} />}
    </>
  );
}
