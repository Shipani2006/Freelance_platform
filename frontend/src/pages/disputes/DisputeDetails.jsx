import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Gavel, Paperclip, Send } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { disputeService } from '../../services/adminService.js';
import { errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Badge, { StatusBadge } from '../../components/ui/Badge.jsx';
import { Select, Textarea } from '../../components/ui/Field.jsx';
import FileInput from '../../components/ui/FileInput.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { ErrorState } from '../../components/ui/EmptyState.jsx';
import { dateTime, fileSize, money, titleCase } from '../../utils/format.js';

const RESOLUTIONS = [
  ['release_to_freelancer', 'Release held payment to the freelancer'],
  ['refund_to_client', 'Refund held payment to the client'],
  ['no_action', 'No payment action'],
];

function AdminPanel({ d, onDone }) {
  const confirm = useConfirm();
  const [resolution, setResolution] = useState(d.payment && ['held', 'release_pending'].includes(d.payment.status) ? 'release_to_freelancer' : 'no_action');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const canMoveMoney = d.payment && ['held', 'release_pending'].includes(d.payment.status);

  const go = async (fn, msg) => {
    setBusy(true);
    try { await fn(); toast.success(msg); onDone(); } catch (err) { toast.error(errorMessage(err)); } finally { setBusy(false); }
  };
  const stage = async (status) => {
    const note = await confirm({ title: status === 'under_review' ? 'Start review' : 'Ask parties for more information', confirmLabel: 'Update', input: { label: status === 'awaiting_response' ? 'What do you need from them?' : 'Note to parties (optional)', required: status === 'awaiting_response' } });
    if (note !== false) go(() => disputeService.setStatus(d.id, status, note || undefined), 'Dispute updated');
  };
  const decide = async (reject) => {
    if (notes.trim().length < 10) return toast.error('Explain the decision (at least 10 characters)');
    const label = reject ? 'Reject dispute' : RESOLUTIONS.find((r) => r[0] === resolution)[1];
    if (!(await confirm({ title: 'Confirm decision', message: `${label}. ${resolution !== 'no_action' && !reject ? 'Money will move immediately and this cannot be undone.' : ''}`, danger: true, confirmLabel: 'Confirm' }))) return null;
    return go(() => (reject ? disputeService.reject(d.id, notes) : disputeService.resolve(d.id, resolution, notes)), 'Dispute closed');
  };

  return (
    <Card title="Administrator decision" action={<Gavel className="h-4 w-4 text-slate-400" />}>
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2">
          {d.status !== 'under_review' && <Button size="sm" variant="secondary" disabled={busy} onClick={() => stage('under_review')}>Mark under review</Button>}
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => stage('awaiting_response')}>Request information</Button>
        </div>
        <Select label="Resolution" value={resolution} onChange={(e) => setResolution(e.target.value)}
          options={RESOLUTIONS.filter(([v]) => v === 'no_action' || canMoveMoney).map(([value, label]) => ({ value, label }))} />
        {!canMoveMoney && <p className="text-xs text-slate-500">No held payment is linked to this dispute, so only “No payment action” is available.</p>}
        <Textarea label="Decision notes (sent to both parties)" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} />
        <div className="flex gap-2">
          <Button variant="accent" loading={busy} onClick={() => decide(false)}>Resolve</Button>
          <Button variant="ghost" className="text-red-600" disabled={busy} onClick={() => decide(true)}>Reject dispute</Button>
        </div>
      </div>
    </Card>
  );
}

export default function DisputeDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: d, loading, error, reload } = useFetch(() => disputeService.get(id), [id]);
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [sending, setSending] = useState(false);

  if (loading && !d) return <PageLoader />;
  if (error) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;
  const isAdmin = user.role === 'admin';

  const addEvidence = async (e) => {
    e.preventDefault();
    if (!text.trim() && !files.length) return toast.error('Write a statement or attach a file');
    setSending(true);
    try { await disputeService.addEvidence(d.id, text.trim(), files); toast.success('Evidence added'); setText(''); setFiles([]); reload(); } catch (err) { toast.error(errorMessage(err)); } finally { setSending(false); }
  };

  return (
    <>
      <div className="mb-6">
        <p className="text-sm text-slate-500"><Link to={isAdmin ? '/admin/disputes' : '/disputes'} className="link">Disputes</Link> / #{d.id}</p>
        <h1 className="mt-1 text-2xl font-bold">{d.reason}</h1>
        <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-slate-500">
          <StatusBadge status={d.status} />
          <span>Raised by {d.raised_by_name} against {d.against_name} · {dateTime(d.created_at)}</span>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card title="Statement">
            <p className="whitespace-pre-line text-sm text-slate-700">{d.description}</p>
          </Card>
          {!d.isOpen && (
            <Card title="Decision">
              <p className="text-sm"><Badge tone={d.status === 'resolved' ? 'green' : 'gray'}>{titleCase(d.resolution || d.status)}</Badge> by {d.resolved_by_name} · {dateTime(d.resolved_at)}</p>
              {d.resolution_notes && <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{d.resolution_notes}</p>}
            </Card>
          )}
          <Card title={`Evidence & discussion (${d.evidence.length})`}>
            {d.evidence.length ? (
              <ul className="space-y-3">
                {d.evidence.map((e) => (
                  <li key={e.id} className={`rounded-lg p-3 text-sm ${e.role === 'admin' ? 'border border-navy-100 bg-navy-50' : 'bg-slate-50'}`}>
                    <p className="text-xs text-slate-500"><b className="text-slate-700">{e.full_name}</b> · {titleCase(e.role)} · {dateTime(e.created_at)}</p>
                    {e.description && <p className="mt-1 whitespace-pre-line">{e.description}</p>}
                    {e.file_path && <a href={e.file_path} target="_blank" rel="noreferrer" className="mt-1 inline-flex items-center gap-1 link"><Paperclip className="h-3.5 w-3.5" />{e.file_name} ({fileSize(e.size_bytes)})</a>}
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-slate-500">No evidence yet.</p>}
            {d.isOpen && (
              <form onSubmit={addEvidence} className="mt-4 space-y-3 border-t border-slate-100 pt-4">
                <Textarea label={isAdmin ? 'Message to both parties' : 'Add a statement'} rows={3} value={text} onChange={(e) => setText(e.target.value)} />
                <FileInput label="Files" files={files} onChange={setFiles} max={5} />
                <Button type="submit" icon={Send} loading={sending}>Submit</Button>
              </form>
            )}
          </Card>
        </div>
        <aside className="space-y-6">
          {isAdmin && d.isOpen && <AdminPanel d={d} onDone={reload} />}
          <Card title="Contract">
            <dl className="space-y-2 text-sm">
              <div><dt className="text-slate-500">Contract</dt><dd><Link to={`/contracts/${d.contract_id}`} className="link">{d.contract_number} · {d.contract_title}</Link></dd></div>
              <div><dt className="text-slate-500">Milestone</dt><dd>{d.milestone_title ? `${d.milestone_title} · ${money(d.milestone_amount)}` : 'Whole contract'}{d.milestone_status && <> <StatusBadge status={d.milestone_status} /></>}</dd></div>
              {d.payment && <div><dt className="text-slate-500">Payment</dt><dd>{d.payment.receipt_number} · {money(d.payment.amount)} <StatusBadge status={d.payment.status} /></dd></div>}
            </dl>
          </Card>
          <Card title="Audit trail">
            <ol className="space-y-2 text-xs">
              {d.history.map((h) => <li key={h.id}><b>{titleCase(h.action.split('.').pop())}</b> · {h.full_name || 'System'} · {dateTime(h.created_at)}{h.details?.note ? ` — ${h.details.note}` : ''}{h.details?.to ? ` → ${titleCase(h.details.to)}` : ''}</li>)}
            </ol>
          </Card>
        </aside>
      </div>
    </>
  );
}
