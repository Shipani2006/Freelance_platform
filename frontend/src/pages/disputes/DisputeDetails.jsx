import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  CheckCircle2, Clock, Download, FileText, Flag, Gavel, HelpCircle, MessageSquare, Paperclip, Search, Send, ShieldAlert, Undo2, XCircle,
} from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { disputeService } from '../../services/adminService.js';
import { errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import Button from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Badge, { StatusBadge } from '../../components/ui/Badge.jsx';
import FileInput from '../../components/ui/FileInput.jsx';
import MessageButton from '../../components/common/MessageButton.jsx';
import { AppHeader, DefinitionList, ErrorBlock, Panel } from '../../components/app/Blocks.jsx';
import Timeline from '../../components/app/Timeline.jsx';
import { PageSkeleton } from '../../components/app/Skeleton.jsx';
import { dateTime, fileSize, money, titleCase } from '../../utils/format.js';

const RESOLUTIONS = {
  release_to_freelancer: { label: 'Release to freelancer', help: 'The held payment (minus the platform fee) goes to the freelancer and the milestone is approved.', icon: CheckCircle2, money: true },
  refund_to_client: { label: 'Refund the client', help: 'The held payment is refunded to the client and the milestone is closed as refunded.', icon: Undo2, money: true },
  no_action: { label: 'No payment action', help: 'Close the dispute without moving money. The milestone continues as normal.', icon: XCircle, money: false },
};

const STAGES = ['open', 'under_review', 'awaiting_response', 'resolved'];

function StageBar({ status }) {
  const idx = status === 'rejected' ? 3 : STAGES.indexOf(status);
  const labels = ['Opened', 'Under review', 'Awaiting response', status === 'rejected' ? 'Rejected' : 'Decided'];
  return (
    <ol className="mt-4 grid grid-cols-4 gap-1.5" aria-label="Dispute progress">
      {labels.map((l, i) => (
        <li key={l}>
          <span className={`block h-1.5 rounded-full ${i <= idx ? (status === 'rejected' && i === 3 ? 'bg-slate-500' : 'bg-navy-700') : 'bg-slate-200'}`} />
          <span className={`mt-1 block truncate text-[11px] ${i === idx ? 'font-semibold text-slate-800' : 'text-slate-500'}`}>{l}</span>
        </li>
      ))}
    </ol>
  );
}

function EvidenceFiles({ files }) {
  if (!files.length) return null;
  const images = files.filter((f) => String(f.mime_type).startsWith('image/'));
  const docs = files.filter((f) => !String(f.mime_type).startsWith('image/'));
  return (
    <div className="mt-2 space-y-2">
      {images.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {images.map((f) => (
            <a key={f.id} href={f.file_path} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg border border-slate-200" title={f.file_name}>
              <img src={f.file_path} alt={f.file_name} loading="lazy" className="h-24 w-32 object-cover" />
            </a>
          ))}
        </div>
      )}
      {docs.map((f) => (
        <a key={f.id} href={f.file_path} target="_blank" rel="noreferrer" className="flex max-w-sm items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs hover:border-navy-300">
          <FileText className="h-4 w-4 shrink-0 text-slate-500" />
          <span className="min-w-0 flex-1 truncate font-medium text-slate-700">{f.file_name}</span>
          <span className="text-slate-400">{fileSize(f.size_bytes)}</span>
          <Download className="h-3.5 w-3.5 text-slate-400" />
        </a>
      ))}
    </div>
  );
}

/** Merge evidence (grouped per submission) and audit history into one chronological list. */
function buildTimeline(d) {
  const groups = [];
  d.evidence.forEach((e) => {
    const last = groups[groups.length - 1];
    const sameBatch = last && last.user_id === e.user_id && Math.abs(new Date(e.created_at) - new Date(last.created_at)) < 5000;
    if (sameBatch) {
      if (e.description && !last.description) last.description = e.description;
      if (e.file_path) last.files.push(e);
    } else {
      groups.push({ ...e, files: e.file_path ? [e] : [] });
    }
  });
  const ev = groups.map((g) => ({
    id: `e${g.id}`,
    at: g.created_at,
    icon: g.role === 'admin' ? Gavel : g.files.length ? Paperclip : MessageSquare,
    tone: g.role === 'admin' ? 'navy' : g.user_id === d.raised_by ? 'amber' : 'violet',
    title: `${g.full_name} ${g.role === 'admin' ? 'posted a note' : g.files.length && !g.description ? `added ${g.files.length} file${g.files.length > 1 ? 's' : ''}` : 'added a statement'}`,
    meta: `${titleCase(g.role)} · ${dateTime(g.created_at)}`,
    body: (
      <div className={`rounded-lg p-3 ${g.role === 'admin' ? 'border border-navy-100 bg-navy-50/60' : 'bg-slate-50'}`}>
        {g.description && <p className="whitespace-pre-line text-sm text-slate-700">{g.description}</p>}
        <EvidenceFiles files={g.files} />
      </div>
    ),
  }));
  const hist = d.history.filter((h) => !['dispute.evidence_added'].includes(h.action)).map((h) => {
    const verb = h.action.split('.').pop();
    const map = {
      raised: { icon: Flag, tone: 'rose', title: `${h.full_name || 'Someone'} raised the dispute` },
      status_changed: { icon: h.details?.to === 'awaiting_response' ? HelpCircle : Search, tone: 'navy', title: `${h.full_name || 'Admin'} moved it to ${titleCase(h.details?.to || '')}` },
      resolved: { icon: CheckCircle2, tone: 'green', title: `Resolved: ${titleCase(h.details?.resolution || '')}` },
      rejected: { icon: XCircle, tone: 'slate', title: 'Dispute rejected' },
    };
    const m = map[verb] || { icon: Clock, tone: 'slate', title: titleCase(verb) };
    return { id: `h${h.id}`, at: h.created_at, icon: m.icon, tone: m.tone, title: m.title, meta: `${h.full_name || 'System'} · ${dateTime(h.created_at)}` };
  });
  return [...hist, ...ev].sort((a, b) => new Date(a.at) - new Date(b.at));
}

function AdminPanel({ d, onDone }) {
  const confirm = useConfirm();
  const held = d.payment && ['held', 'release_pending'].includes(d.payment.status);
  const [resolution, setResolution] = useState(held ? 'release_to_freelancer' : 'no_action');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);

  const go = async (fn, msg) => {
    setBusy(true);
    try { await fn(); toast.success(msg); setNotes(''); onDone(); } catch (err) { toast.error(errorMessage(err)); } finally { setBusy(false); }
  };
  const stage = async (status) => {
    const note = await confirm({
      title: status === 'under_review' ? 'Start the review' : 'Ask the parties for more information',
      message: 'Both parties are notified by email and in the app.',
      confirmLabel: status === 'under_review' ? 'Mark under review' : 'Send request',
      input: { label: status === 'awaiting_response' ? 'What do you need from them?' : 'Note to both parties (optional)', required: status === 'awaiting_response' },
    });
    if (note !== false) go(() => disputeService.setStatus(d.id, status, note || undefined), status === 'under_review' ? 'Dispute is under review' : 'Information requested');
  };
  const decide = async (reject) => {
    if (notes.trim().length < 10) return toast.error('Explain the decision in at least 10 characters');
    const r = RESOLUTIONS[resolution];
    const amount = d.payment ? money(d.payment.amount) : '';
    const ok = await confirm({
      title: reject ? 'Reject this dispute?' : `${r.label}?`,
      message: reject ? 'The dispute is closed without any payment action. Both parties are notified.'
        : r.money ? `${amount} will move immediately. This cannot be undone.` : 'The dispute is closed and no money moves.',
      danger: reject || r.money,
      confirmLabel: reject ? 'Reject dispute' : 'Confirm decision',
    });
    if (!ok) return null;
    return go(() => (reject ? disputeService.reject(d.id, notes.trim()) : disputeService.resolve(d.id, resolution, notes.trim())), reject ? 'Dispute rejected' : 'Dispute resolved');
  };

  return (
    <Panel title="Administrator decision" action={<Gavel className="h-4 w-4 text-slate-400" />}>
      <div className="flex flex-wrap gap-2">
        {d.status !== 'under_review' && <Button size="sm" variant="secondary" icon={Search} disabled={busy} onClick={() => stage('under_review')}>Mark under review</Button>}
        {d.status !== 'awaiting_response' && <Button size="sm" variant="secondary" icon={HelpCircle} disabled={busy} onClick={() => stage('awaiting_response')}>Request information</Button>}
      </div>
      <fieldset className="mt-4 space-y-2">
        <legend className="mb-1 text-sm font-medium text-slate-700">Outcome</legend>
        {Object.entries(RESOLUTIONS).map(([k, r]) => {
          const disabled = r.money && !held;
          return (
            <label key={k} className={`flex gap-3 rounded-lg border p-3 ${disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'} ${resolution === k ? 'border-navy-600 bg-navy-50 ring-1 ring-navy-600' : 'border-slate-200'}`}>
              <input type="radio" name="resolution" className="mt-0.5" disabled={disabled} checked={resolution === k} onChange={() => setResolution(k)} />
              <span>
                <span className="flex items-center gap-1.5 text-sm font-medium text-slate-900"><r.icon className="h-4 w-4" />{r.label}{r.money && held ? ` · ${money(d.payment.amount)}` : ''}</span>
                <span className="block text-xs text-slate-500">{r.help}</span>
              </span>
            </label>
          );
        })}
        {!held && <p className="text-xs text-slate-500">No held payment is linked to this dispute, so money can't be moved.</p>}
      </fieldset>
      <label htmlFor="decision-notes" className="label mt-4">Decision notes <span className="font-normal text-slate-400">(sent to both parties)</span></label>
      <textarea id="decision-notes" rows={4} maxLength={3000} className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Summarise the evidence and explain the outcome." />
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="accent" icon={CheckCircle2} loading={busy} onClick={() => decide(false)}>Resolve dispute</Button>
        <Button variant="ghost" className="text-rose-600 hover:bg-rose-50" disabled={busy} onClick={() => decide(true)}>Reject</Button>
      </div>
    </Panel>
  );
}

export default function DisputeDetails() {
  const { id } = useParams();
  const { user } = useAuth();
  const { data: d, loading, error, reload } = useFetch(() => disputeService.get(id), [id]);
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [sending, setSending] = useState(false);
  const items = useMemo(() => (d ? buildTimeline(d) : []), [d]);

  if (loading && !d) return <PageSkeleton kpis={0} />;
  if (error) return <div className="card"><ErrorBlock message={error} onRetry={reload} /></div>;
  const isAdmin = user.role === 'admin';
  const base = isAdmin ? '/admin/disputes' : '/disputes';
  const iRaised = d.raised_by === user.id;
  const otherId = d.client_id === user.id ? d.freelancer_id : d.client_id;

  const addEvidence = async (e) => {
    e.preventDefault();
    if (!text.trim() && !files.length) return toast.error('Write a statement or attach a file');
    setSending(true);
    try {
      await disputeService.addEvidence(d.id, text.trim(), files);
      toast.success(isAdmin ? 'Note sent to both parties' : 'Evidence added');
      setText(''); setFiles([]); reload();
    } catch (err) { toast.error(errorMessage(err)); } finally { setSending(false); }
  };

  return (
    <>
      <AppHeader title={d.reason} back={{ to: base, label: 'All disputes' }}
        subtitle={<>Dispute #{d.id} · opened {dateTime(d.created_at)} · <Link to={`/contracts/${d.contract_id}`} className="link">{d.contract_number}</Link></>}
        actions={<StatusBadge status={d.status} />}>
        <StageBar status={d.status} />
      </AppHeader>

      {d.status === 'awaiting_response' && !isAdmin && (
        <div className="mb-6 flex gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <ShieldAlert className="h-5 w-5 shrink-0" />
          <p>The administrator asked for more information. Add a statement or files below so they can decide.</p>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {!d.isOpen && (
            <Panel title="Decision" className={d.status === 'resolved' ? 'border-emerald-200' : ''}>
              <div className="flex flex-wrap items-center gap-2 text-sm">
                <Badge tone={d.status === 'resolved' ? 'green' : 'gray'}>{d.status === 'rejected' ? 'Rejected' : titleCase(d.resolution || '')}</Badge>
                <span className="text-slate-500">by {d.resolved_by_name} · {dateTime(d.resolved_at)}</span>
              </div>
              {d.resolution_notes && <p className="mt-3 whitespace-pre-line text-sm text-slate-700">{d.resolution_notes}</p>}
            </Panel>
          )}

          <Panel title="Original statement" description={`${d.raised_by_name} (${titleCase(d.raised_by_role || '')})`}>
            <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{d.description}</p>
          </Panel>

          <Panel title="Timeline" description={`${d.evidence.length} evidence item${d.evidence.length === 1 ? '' : 's'} and every status change, oldest first`}>
            {items.length ? <Timeline items={items} /> : <p className="text-sm text-slate-500">Nothing yet.</p>}
          </Panel>

          {d.isOpen ? (
            <Panel title={isAdmin ? 'Message both parties' : 'Add evidence'} description={isAdmin ? 'Your note is added to the timeline and both parties are notified.' : 'Statements and files are visible to the other party and the administrator.'}>
              <form onSubmit={addEvidence} className="space-y-3">
                <label htmlFor="ev-text" className="sr-only">Statement</label>
                <textarea id="ev-text" rows={4} maxLength={5000} className="input" value={text} onChange={(e) => setText(e.target.value)}
                  placeholder={isAdmin ? 'Ask a question or share an update…' : 'Explain your side, reference dates and agreed scope…'} />
                <FileInput label="Files" files={files} onChange={setFiles} max={5} />
                <div className="flex justify-end"><Button type="submit" icon={Send} loading={sending}>{isAdmin ? 'Post note' : 'Submit evidence'}</Button></div>
              </form>
            </Panel>
          ) : (
            <p className="text-center text-sm text-slate-500">This dispute is closed. New evidence can't be added.</p>
          )}
        </div>

        <aside className="space-y-6">
          {isAdmin && d.isOpen && <AdminPanel d={d} onDone={reload} />}

          <Panel title="Money at stake">
            {d.payment ? (
              <>
                <p className="text-3xl font-bold tabular-nums text-slate-900">{money(d.payment.amount)}</p>
                <div className="mt-1"><StatusBadge status={d.payment.status} /></div>
                <DefinitionList cols={1} items={[
                  ['Receipt', d.payment.receipt_number],
                  ['Freelancer would receive', money(d.payment.freelancer_amount)],
                  ['Platform fee', money(d.payment.platform_fee)],
                ]} />
              </>
            ) : (
              <p className="text-sm text-slate-500">{d.milestone_id ? 'No held payment on this milestone.' : 'This dispute covers the whole contract; no single payment is frozen.'}</p>
            )}
          </Panel>

          <Panel title="Contract">
            <DefinitionList cols={1} items={[
              ['Contract', <Link key="c" to={`/contracts/${d.contract_id}`} className="link">{d.contract_number} · {d.contract_title}</Link>],
              ['Agreed amount', money(d.agreed_amount)],
              ['Milestone', d.milestone_title ? <span key="m">{d.milestone_title} · {money(d.milestone_amount)} {d.milestone_status && <StatusBadge status={d.milestone_status} size="sm" />}</span> : 'Whole contract'],
              ['Contract status', <StatusBadge key="s" status={d.contract_status} />],
            ]} />
          </Panel>

          <Panel title="Parties">
            <ul className="space-y-3">
              {[
                { id: d.raised_by, name: d.raised_by_name, avatar: d.raised_by_avatar, role: d.raised_by_role, tag: 'Raised the dispute' },
                { id: d.against_user_id, name: d.against_name, avatar: d.against_avatar, role: d.against_role, tag: 'Responding party' },
              ].map((p) => (
                <li key={p.id} className="flex items-center gap-3">
                  <Avatar src={p.avatar} name={p.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium text-slate-900">{p.id === user.id ? `${p.name} (you)` : p.name}</p>
                    <p className="text-xs text-slate-500">{titleCase(p.role || '')} · {p.tag}</p>
                  </div>
                </li>
              ))}
            </ul>
            {!isAdmin && otherId && (
              <div className="mt-4"><MessageButton userId={otherId} contractId={d.contract_id} label={`Message ${iRaised ? d.against_name.split(' ')[0] : d.raised_by_name.split(' ')[0]}`} size="sm" /></div>
            )}
          </Panel>
        </aside>
      </div>
    </>
  );
}
