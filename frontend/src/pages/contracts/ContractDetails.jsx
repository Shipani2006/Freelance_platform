import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Plus, Pencil, Trash2, Play, Upload, RotateCcw, CheckCircle2, Wallet, CalendarDays, MessageSquare, ShieldAlert,
  Star, FileText, History, Receipt, Ban, Flag, BadgeCheck,
} from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { contractService, milestoneService, paymentService } from '../../services/contractService.js';
import { errorMessage, fieldErrors } from '../../services/api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Modal from '../../components/ui/Modal.jsx';
import StatCard from '../../components/ui/StatCard.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { Input, Textarea } from '../../components/ui/Field.jsx';
import FileInput, { AttachmentList } from '../../components/ui/FileInput.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import MessageButton from '../../components/common/MessageButton.jsx';
import FundMilestoneModal from '../../components/payments/FundMilestoneModal.jsx';
import { date, dateTime, money, titleCase } from '../../utils/format.js';

const today = () => new Date().toISOString().slice(0, 10);

function MilestoneModal({ contract, milestone, onClose, onSaved }) {
  const [form, setForm] = useState(milestone
    ? { title: milestone.title, description: milestone.description || '', deliverables: milestone.deliverables || '', amount: milestone.amount, dueDate: milestone.due_date || '' }
    : { title: '', description: '', deliverables: '', amount: contract.summary.remaining > 0 ? contract.summary.remaining : '', dueDate: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const max = contract.summary.remaining + (milestone ? Number(milestone.amount) : 0);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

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
    <Modal open onClose={onClose} title={milestone ? 'Edit milestone' : 'Add milestone'} size="lg" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={saving} onClick={save}>Save milestone</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Input className="sm:col-span-2" label="Title" value={form.title} onChange={set('title')} error={errors.title} required />
        <Textarea className="sm:col-span-2" label="Description" rows={3} value={form.description} onChange={set('description')} />
        <Textarea className="sm:col-span-2" label="Deliverables" rows={3} value={form.deliverables} onChange={set('deliverables')} placeholder="What exactly should be delivered?" />
        <Input label="Amount (₹)" type="number" min="1" value={form.amount} onChange={set('amount')} error={errors.amount} hint={`Remaining budget: ${money(max)}`} required />
        <Input label="Due date" type="date" min={today()} value={form.dueDate} onChange={set('dueDate')} error={errors.dueDate} />
      </div>
    </Modal>
  );
}

function SubmitModal({ milestone, onClose, onSaved }) {
  const [notes, setNotes] = useState('');
  const [files, setFiles] = useState([]);
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (notes.trim().length < 10) return toast.error('Describe what you delivered (at least 10 characters)');
    setSaving(true);
    try { await milestoneService.submit(milestone.id, notes, files); toast.success('Deliverables submitted'); onSaved(); } catch (err) { toast.error(errorMessage(err)); } finally { setSaving(false); }
  };
  return (
    <Modal open onClose={onClose} title={`Submit work: ${milestone.title}`} size="lg" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="accent" icon={Upload} loading={saving} onClick={save}>Submit for review</Button></>}>
      <div className="space-y-4">
        {milestone.deliverables && <div className="rounded-lg bg-slate-50 p-3 text-sm"><p className="font-medium">Expected deliverables</p><p className="whitespace-pre-line text-slate-600">{milestone.deliverables}</p></div>}
        <Textarea label="Submission notes" rows={5} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="What did you deliver? Links, instructions, notes for the client..." required />
        <FileInput label="Deliverable files" files={files} onChange={setFiles} max={10} hint="Up to 10 files: documents, images, archives" />
      </div>
    </Modal>
  );
}

function MilestoneCard({ m, c, onAction }) {
  const { isClient, isFreelancer } = c.viewer;
  const active = c.status === 'active' || c.status === 'disputed';
  const latest = m.submissions[0];
  return (
    <div className="rounded-xl border border-slate-200 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Milestone {m.sequence_no}</p>
          <p className="font-semibold">{m.title}</p>
          <p className="mt-1 flex flex-wrap gap-3 text-xs text-slate-500">
            {m.due_date && <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />Due {date(m.due_date)}</span>}
            {m.funded_at && <span>Funded {date(m.funded_at)}</span>}
            {m.released_at && <span>Released {date(m.released_at)}</span>}
          </p>
        </div>
        <div className="text-right">
          <p className="text-lg font-bold">{money(m.amount)}</p>
          <div className="flex items-center justify-end gap-1"><StatusBadge status={m.status} />{m.open_dispute && <StatusBadge status="disputed" />}</div>
        </div>
      </div>
      {m.description && <p className="mt-3 whitespace-pre-line text-sm text-slate-600">{m.description}</p>}
      {m.deliverables && <p className="mt-2 text-sm"><span className="font-medium">Deliverables: </span><span className="whitespace-pre-line text-slate-600">{m.deliverables}</span></p>}

      {m.submissions.length > 0 && (
        <details className="mt-4 rounded-lg bg-slate-50 p-3" open={['submitted', 'revision_requested'].includes(m.status)}>
          <summary className="cursor-pointer text-sm font-medium">Submissions ({m.submissions.length})</summary>
          <ul className="mt-3 space-y-3">
            {m.submissions.map((s) => (
              <li key={s.id} className="rounded-md bg-white p-3 text-sm">
                <div className="flex items-center justify-between"><span className="text-xs text-slate-500">{dateTime(s.created_at)}</span><StatusBadge status={s.status} /></div>
                <p className="mt-2 whitespace-pre-line">{s.notes}</p>
                {s.attachments.length > 0 && <div className="mt-2"><AttachmentList items={s.attachments} /></div>}
                {s.client_feedback && <p className="mt-2 rounded bg-amber-50 p-2 text-xs text-amber-800"><b>Client feedback:</b> {s.client_feedback}</p>}
              </li>
            ))}
          </ul>
        </details>
      )}

      {active && (
        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-100 pt-4">
          {isClient && m.status === 'pending' && (
            <>
              <Button size="sm" variant="accent" icon={Wallet} onClick={() => onAction('fund', m)}>Fund milestone</Button>
              <Button size="sm" variant="secondary" icon={Pencil} onClick={() => onAction('edit', m)}>Edit</Button>
              <Button size="sm" variant="ghost" icon={Trash2} className="text-red-600" onClick={() => onAction('delete', m)}>Delete</Button>
            </>
          )}
          {isClient && m.status === 'funded' && <Button size="sm" variant="ghost" icon={Ban} onClick={() => onAction('cancel', m)}>Cancel & refund</Button>}
          {isClient && m.status === 'submitted' && !m.open_dispute && (
            <>
              <Button size="sm" variant="accent" icon={CheckCircle2} onClick={() => onAction('approve', m)}>Approve & release payment</Button>
              <Button size="sm" variant="secondary" icon={RotateCcw} onClick={() => onAction('revision', m)}>Request revision</Button>
            </>
          )}
          {isFreelancer && m.status === 'pending' && <p className="text-sm text-slate-500">Waiting for the client to fund this milestone.</p>}
          {isFreelancer && m.status === 'funded' && <Button size="sm" variant="accent" icon={Play} onClick={() => onAction('start', m)}>Start work</Button>}
          {isFreelancer && ['funded', 'in_progress', 'revision_requested'].includes(m.status) && <Button size="sm" variant={m.status === 'funded' ? 'secondary' : 'accent'} icon={Upload} onClick={() => onAction('submit', m)}>{m.status === 'revision_requested' ? 'Submit revision' : 'Submit deliverables'}</Button>}
          {isFreelancer && m.status === 'submitted' && <p className="text-sm text-slate-500">Waiting for the client's review.</p>}
          {['funded', 'in_progress', 'submitted', 'revision_requested'].includes(m.status) && !m.open_dispute && (isClient || isFreelancer) && (
            <Button size="sm" variant="ghost" icon={Flag} className="text-red-600" to={`/disputes/new?contractId=${c.id}&milestoneId=${m.id}`}>Raise dispute</Button>
          )}
          {m.payment && ['held', 'released', 'refunded', 'release_pending'].includes(m.payment.status) && (
            <Button size="sm" variant="ghost" icon={Receipt} onClick={() => paymentService.receipt(m.payment).catch((e) => toast.error(errorMessage(e)))}>Receipt</Button>
          )}
        </div>
      )}
    </div>
  );
}

export default function ContractDetails() {
  const { id } = useParams();
  const confirm = useConfirm();
  const { data: c, loading, error, reload } = useFetch(() => contractService.get(id), [id]);
  const [modal, setModal] = useState(null);

  if (loading && !c) return <PageLoader />;
  if (error) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;
  const { isClient, isFreelancer } = c.viewer;
  const counterpart = isClient ? c.freelancer : c.client;

  const run = async (fn, success) => {
    try { await fn(); toast.success(success); reload(); } catch (err) { toast.error(errorMessage(err)); }
  };

  const onAction = async (kind, m) => {
    if (kind === 'fund') return setModal({ kind: 'fund', m });
    if (kind === 'edit') return setModal({ kind: 'milestone', m });
    if (kind === 'submit') return setModal({ kind: 'submit', m });
    if (kind === 'delete') {
      if (await confirm({ title: `Delete "${m.title}"?`, danger: true, confirmLabel: 'Delete' })) run(() => milestoneService.remove(m.id), 'Milestone deleted');
    } else if (kind === 'start') {
      run(() => milestoneService.start(m.id), 'Work started');
    } else if (kind === 'approve') {
      const fb = await confirm({ title: 'Approve work and release payment?', message: `${money(m.amount)} minus the platform fee will be released to ${c.freelancer.full_name}. This cannot be undone.`, confirmLabel: 'Approve & release', input: { label: 'Feedback (optional)' } });
      if (fb !== false) run(() => milestoneService.approve(m.id, fb), 'Work approved and payment released');
    } else if (kind === 'revision') {
      const fb = await confirm({ title: 'Request a revision', message: 'Explain clearly what needs to change.', confirmLabel: 'Send request', input: { label: 'What needs to change?', required: true } });
      if (fb) {
        if (fb.length < 10) return toast.error('Please give at least 10 characters of feedback');
        run(() => milestoneService.requestRevision(m.id, fb), 'Revision requested');
      }
    } else if (kind === 'cancel') {
      const reason = await confirm({ title: 'Cancel milestone and refund?', message: 'Work has not started yet. The held payment will be refunded to you.', danger: true, confirmLabel: 'Cancel & refund', input: { label: 'Reason (optional)' } });
      if (reason !== false) run(() => milestoneService.cancel(m.id, reason || undefined), 'Milestone cancelled and refunded');
    }
    return null;
  };

  const acceptOffer = () => run(() => contractService.accept(c.id), 'Contract accepted');
  const declineOffer = async () => {
    const reason = await confirm({ title: isFreelancer ? 'Decline this contract?' : 'Withdraw this offer?', danger: true, confirmLabel: isFreelancer ? 'Decline' : 'Withdraw', input: { label: 'Reason (optional)' } });
    if (reason !== false) run(() => contractService.decline(c.id, reason || undefined), isFreelancer ? 'Contract declined' : 'Offer withdrawn');
  };
  const complete = async () => {
    if (await confirm({ title: 'Mark contract as completed?', message: 'All milestones are settled. You can then leave a review.', confirmLabel: 'Complete contract' })) run(() => contractService.complete(c.id), 'Contract completed');
  };
  const cancel = async () => {
    const reason = await confirm({ title: 'Cancel this contract?', message: 'Allowed only while no milestone has been funded. The job will be cancelled.', danger: true, confirmLabel: 'Cancel contract', input: { label: 'Reason', required: true } });
    if (reason) run(() => contractService.cancel(c.id, reason), 'Contract cancelled');
  };

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-slate-500"><Link to="/contracts" className="link">Contracts</Link> / {c.contract_number}</p>
          <h1 className="mt-1 text-2xl font-bold">{c.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-slate-500">
            <StatusBadge status={c.status} />
            <span>{date(c.start_date)} – {date(c.expected_end_date)}</span>
            {c.job && <Link to={`/jobs/${c.job.id}`} className="link">View job</Link>}
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {c.conversationId ? <Button to={`/messages?c=${c.conversationId}`} variant="secondary" icon={MessageSquare}>Messages</Button> : (isClient || isFreelancer) && <MessageButton userId={counterpart.id} contractId={c.id} />}
          {c.viewer.canComplete && <Button variant="accent" icon={CheckCircle2} onClick={complete}>Complete contract</Button>}
          {c.status === 'completed' && (isClient || isFreelancer) && !c.viewer.hasReviewed && <Button variant="accent" icon={Star} to={`/contracts/${c.id}/review`}>Leave a review</Button>}
          {c.viewer.canCancel && <Button variant="ghost" icon={Ban} className="text-red-600" onClick={cancel}>Cancel contract</Button>}
        </div>
      </div>

      {c.status === 'pending' && (
        <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-5">
          <p className="font-semibold text-amber-900">{isFreelancer ? 'You have a contract offer' : 'Waiting for the freelancer to accept this contract'}</p>
          <p className="mt-1 text-sm text-amber-800">Agreed amount {money(c.agreed_amount)}. {isFreelancer ? 'Review the terms below, then accept to start. Other proposals for this job will be closed.' : 'You will be able to add and fund milestones once accepted.'}</p>
          <div className="mt-3 flex gap-2">
            {isFreelancer && <Button variant="accent" onClick={acceptOffer}>Accept contract</Button>}
            {(isFreelancer || isClient) && <Button variant="secondary" onClick={declineOffer}>{isFreelancer ? 'Decline' : 'Withdraw offer'}</Button>}
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Agreed amount" value={money(c.agreed_amount)} icon={FileText} />
        <StatCard label="Held (escrow-style)" value={money(c.summary.held)} icon={Wallet} tone="purple" />
        <StatCard label="Released" value={money(c.summary.released)} icon={CheckCircle2} tone="green" hint={c.summary.refunded ? `${money(c.summary.refunded)} refunded` : undefined} />
        <StatCard label="Progress" value={`${c.summary.progress}%`} icon={BadgeCheck} tone="blue" hint={`${money(c.summary.remaining)} not yet in milestones`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="space-y-6">
          <Card title="Milestones" action={isClient && c.status === 'active' && c.summary.remaining > 0 && <Button size="sm" icon={Plus} onClick={() => setModal({ kind: 'milestone' })}>Add milestone</Button>}>
            {c.milestones.length ? <div className="space-y-4">{c.milestones.map((m) => <MilestoneCard key={m.id} m={m} c={c} onAction={onAction} />)}</div>
              : <EmptyState icon={Wallet} title="No milestones yet" message={isClient ? (c.status === 'active' ? 'Split the work into milestones and fund the first one to start.' : 'Milestones can be added once the contract is active.') : 'The client will add milestones.'} action={isClient && c.status === 'active' && <Button icon={Plus} onClick={() => setModal({ kind: 'milestone' })}>Add milestone</Button>} />}
          </Card>

          <Card title="Payments" action={<Link to={`/payments?contractId=${c.id}`} className="text-sm link">All payments</Link>}>
            {c.payments.length ? (
              <div className="overflow-x-auto">
                <table className="table-base">
                  <thead><tr><th>Receipt</th><th>Milestone</th><th>Amount</th><th>Status</th><th>Date</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {c.payments.map((p) => (
                      <tr key={p.id}><td className="font-mono text-xs">{p.receipt_number}</td><td>{c.milestones.find((m) => m.id === p.milestone_id)?.title || '—'}</td><td>{money(p.amount)}</td><td><StatusBadge status={p.status} />{p.failure_reason && <p className="text-xs text-red-500">{p.failure_reason}</p>}</td><td>{dateTime(p.paid_at || p.created_at)}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : <p className="text-sm text-slate-500">No payments yet.</p>}
          </Card>

          <Card title="Contract history" action={<History className="h-4 w-4 text-slate-400" />}>
            {c.history.length ? (
              <ol className="relative space-y-4 border-l border-slate-200 pl-5">
                {c.history.map((h) => (
                  <li key={h.id} className="text-sm">
                    <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full border-2 border-white bg-accent-500" />
                    <p className="font-medium">{titleCase(h.action.split('.').pop())} <span className="font-normal text-slate-500">· {h.full_name || 'System'}</span></p>
                    {h.details?.title && <p className="text-slate-600">{h.details.title}{h.details.amount ? ` · ${money(h.details.amount)}` : ''}</p>}
                    {h.details?.feedback && <p className="text-xs text-slate-500">“{h.details.feedback}”</p>}
                    {h.details?.reason && <p className="text-xs text-slate-500">Reason: {h.details.reason}</p>}
                    <p className="text-xs text-slate-400">{dateTime(h.created_at)}</p>
                  </li>
                ))}
              </ol>
            ) : <p className="text-sm text-slate-500">No activity yet.</p>}
          </Card>
        </div>

        <aside className="space-y-6">
          {[['Client', c.client, c.client.company_name], ['Freelancer', c.freelancer, c.freelancer.title]].map(([label, u, sub]) => (
            <Card key={label}>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">{label}</p>
              <Link to={label === 'Freelancer' ? `/freelancers/${u.id}` : `/clients/${u.id}`} className="mt-2 flex items-center gap-3 hover:opacity-80">
                <Avatar src={u.avatar_url} name={u.full_name} />
                <div><p className="font-semibold">{u.full_name}</p><p className="text-xs text-slate-500">{sub}</p><p className="text-xs text-slate-500">★ {Number(u.rating_avg || 0).toFixed(1)} ({u.rating_count})</p></div>
              </Link>
            </Card>
          ))}
          {c.disputes.length > 0 && (
            <Card title="Disputes" action={<ShieldAlert className="h-4 w-4 text-red-500" />}>
              <ul className="space-y-2 text-sm">
                {c.disputes.map((d) => <li key={d.id}><Link to={`/disputes/${d.id}`} className="flex items-center justify-between gap-2 hover:underline"><span className="truncate">{d.reason}</span><StatusBadge status={d.status} /></Link></li>)}
              </ul>
            </Card>
          )}
          {c.reviews.length > 0 && (
            <Card title="Reviews">
              <ul className="space-y-3 text-sm">
                {c.reviews.map((r) => <li key={r.id}><p className="font-medium">{r.reviewer_id === c.client_id ? 'Client' : 'Freelancer'} rated {Number(r.rating_overall).toFixed(1)} ★</p>{r.comment && <p className="text-slate-600">{r.comment}</p>}</li>)}
              </ul>
            </Card>
          )}
          <Card title="Terms & conditions"><p className="whitespace-pre-line text-xs leading-relaxed text-slate-600">{c.terms}</p></Card>
        </aside>
      </div>

      {modal?.kind === 'milestone' && <MilestoneModal contract={c} milestone={modal.m} onClose={() => setModal(null)} onSaved={() => { setModal(null); reload(); }} />}
      {modal?.kind === 'submit' && <SubmitModal milestone={modal.m} onClose={() => setModal(null)} onSaved={() => { setModal(null); reload(); }} />}
      {modal?.kind === 'fund' && <FundMilestoneModal milestone={modal.m} onClose={() => { setModal(null); reload(); }} onFunded={() => { setModal(null); reload(); }} />}
    </>
  );
}
