import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { BadgeCheck, Columns3, List, Inbox, Star, Check, X, Bookmark } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { proposalService } from '../../services/jobService.js';
import { errorMessage } from '../../services/api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Badge, { StatusBadge } from '../../components/ui/Badge.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { Input, Textarea } from '../../components/ui/Field.jsx';
import { AttachmentList } from '../../components/ui/FileInput.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import MessageButton from '../../components/common/MessageButton.jsx';
import { budgetLabel, money, timeAgo, titleCase } from '../../utils/format.js';

const ACTIVE = ['submitted', 'viewed', 'shortlisted'];

function AcceptModal({ proposal, onClose, onDone }) {
  const today = new Date().toISOString().slice(0, 10);
  const end = new Date(Date.now() + proposal.delivery_days * 86400000).toISOString().slice(0, 10);
  const [form, setForm] = useState({ startDate: today, expectedEndDate: end, terms: '' });
  const [loading, setLoading] = useState(false);
  const submit = async () => {
    if (form.expectedEndDate < form.startDate) return toast.error('End date must be after start date');
    setLoading(true);
    try {
      const c = await proposalService.accept(proposal.id, form);
      toast.success('Proposal accepted. Contract sent to the freelancer.');
      onDone(c);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };
  return (
    <Modal open onClose={onClose} title="Accept proposal & create contract" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="accent" loading={loading} onClick={submit}>Accept & send contract</Button></>}>
      <div className="space-y-4">
        <div className="rounded-lg bg-slate-50 p-3 text-sm">
          <p><b>{proposal.freelancer_name}</b> · {money(proposal.bid_amount)} · {proposal.delivery_days} days</p>
          <p className="mt-1 text-xs text-slate-500">Only one proposal can be accepted per job. The freelancer must accept the contract before work starts. You will then add and fund milestones.</p>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Input label="Start date" type="date" min={today} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
          <Input label="Expected completion" type="date" min={form.startDate} value={form.expectedEndDate} onChange={(e) => setForm({ ...form, expectedEndDate: e.target.value })} />
        </div>
        <Textarea label="Terms and conditions (optional)" rows={4} value={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.value })} hint="Leave empty to use the platform's standard milestone terms." />
      </div>
    </Modal>
  );
}

export default function JobProposals() {
  const { id } = useParams();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const [view, setView] = useState('list');
  const [status, setStatus] = useState('');
  const [sort, setSort] = useState('newest');
  const [selected, setSelected] = useState([]);
  const [accepting, setAccepting] = useState(null);
  const { data, loading, error, reload } = useFetch(() => proposalService.forJob(id, { status, sort }), [id, status, sort]);

  if (loading && !data) return <PageLoader />;
  if (error) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;
  const { job, proposals, contract } = data;
  const canAct = job.status === 'open' && !contract;

  const act = async (p, kind) => {
    if (kind === 'reject' && !(await confirm({ title: `Reject ${p.freelancer_name}'s proposal?`, message: 'The freelancer will be notified.', danger: true, confirmLabel: 'Reject' }))) return;
    try {
      await proposalService[kind](p.id);
      toast.success(kind === 'shortlist' ? 'Proposal shortlisted' : 'Proposal rejected');
      reload();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const openProposal = async (p) => {
    if (p.status === 'submitted') { try { await proposalService.get(p.id); reload(); } catch { /* ignore */ } }
  };

  const toggle = (pid) => setSelected((s) => (s.includes(pid) ? s.filter((x) => x !== pid) : s.length >= 4 ? s : [...s, pid]));
  const compared = proposals.filter((p) => (selected.length ? selected.includes(p.id) : true)).slice(0, 4);

  const Actions = ({ p, compact }) => (
    <div className={`flex flex-wrap gap-2 ${compact ? 'justify-center' : ''}`}>
      <Button to={`/freelancers/${p.freelancer_id}`} variant="ghost" size="sm">Profile</Button>
      <MessageButton userId={p.freelancer_id} jobId={job.id} size="sm" variant="ghost" label="Message" />
      {canAct && ACTIVE.includes(p.status) && (
        <>
          {p.status !== 'shortlisted' && <Button size="sm" variant="secondary" icon={Bookmark} onClick={() => act(p, 'shortlist')}>Shortlist</Button>}
          <Button size="sm" variant="secondary" icon={X} className="text-red-600" onClick={() => act(p, 'reject')}>Reject</Button>
          <Button size="sm" variant="accent" icon={Check} onClick={() => setAccepting(p)}>Accept</Button>
        </>
      )}
    </div>
  );

  return (
    <>
      <PageHeader title="Received proposals" subtitle={<><Link to={`/jobs/${job.id}`} className="link">{job.title}</Link> · {budgetLabel(job)} · <StatusBadge status={job.status} /></>}
        actions={(
          <div className="flex rounded-lg border border-slate-200 bg-white p-0.5">
            <button type="button" onClick={() => setView('list')} className={`flex items-center gap-1 rounded-md px-3 py-1.5 text-sm ${view === 'list' ? 'bg-navy-800 text-white' : 'text-slate-600'}`}><List className="h-4 w-4" />List</button>
            <button type="button" onClick={() => setView('compare')} className={`flex items-center gap-1 rounded-md px-3 py-1.5 text-sm ${view === 'compare' ? 'bg-navy-800 text-white' : 'text-slate-600'}`}><Columns3 className="h-4 w-4" />Compare</button>
          </div>
        )} />

      {contract && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent-200 bg-accent-50 p-4 text-sm text-accent-800">
          A proposal has been accepted for this job (contract {contract.status}).
          <Button to={`/contracts/${contract.id}`} size="sm" variant="accent">Open contract</Button>
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <select className="input w-auto" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by status">
          <option value="">All statuses</option>
          {['submitted', 'viewed', 'shortlisted', 'accepted', 'rejected'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
        </select>
        <select className="input w-auto" value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort proposals">
          <option value="newest">Newest</option><option value="bid_low">Lowest bid</option><option value="bid_high">Highest bid</option>
          <option value="rating">Best rated</option><option value="delivery">Fastest delivery</option>
        </select>
        {view === 'compare' && <span className="text-xs text-slate-500">{selected.length ? `Comparing ${selected.length} selected` : 'Showing first 4 — tick proposals in List view to choose (max 4)'}</span>}
      </div>

      {!proposals.length ? (
        <div className="card"><EmptyState icon={Inbox} title="No proposals yet" message="Freelancers' proposals will appear here." /></div>
      ) : view === 'list' ? (
        <div className="space-y-4">
          {proposals.map((p) => (
            <Card key={p.id}>
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div className="flex gap-3">
                  <input type="checkbox" className="mt-3 rounded" checked={selected.includes(p.id)} onChange={() => toggle(p.id)} aria-label="Select for comparison" />
                  <Avatar src={p.avatar_url} name={p.freelancer_name} />
                  <div>
                    <p className="flex items-center gap-1 font-semibold">{p.freelancer_name}{p.is_verified ? <BadgeCheck className="h-4 w-4 text-accent-500" /> : null}</p>
                    <p className="text-sm text-slate-600">{p.freelancer_title}</p>
                    <p className="mt-1 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />{Number(p.rating_avg).toFixed(1)} ({p.rating_count})</span>
                      <span>{p.completed_projects} projects</span><span>{titleCase(p.experience_level)}</span>
                      <span>{p.matching_skills}/{job.skill_count} skills match</span>
                    </p>
                  </div>
                </div>
                <div className="text-left md:text-right">
                  <p className="text-xl font-bold">{money(p.bid_amount)}</p>
                  <p className="text-sm text-slate-500">{p.delivery_days} days delivery</p>
                  <div className="mt-1 flex items-center gap-2 md:justify-end"><StatusBadge status={p.status} /><span className="text-xs text-slate-400">{timeAgo(p.created_at)}</span></div>
                </div>
              </div>
              <details className="mt-4 group" onToggle={(e) => e.currentTarget.open && openProposal(p)}>
                <summary className="cursor-pointer text-sm font-medium text-navy-700">Read cover letter</summary>
                <p className="mt-2 whitespace-pre-line text-sm text-slate-700">{p.cover_letter}</p>
                {p.relevant_experience && <><p className="mt-3 text-sm font-semibold">Relevant experience</p><p className="whitespace-pre-line text-sm text-slate-700">{p.relevant_experience}</p></>}
                {p.additional_comments && <><p className="mt-3 text-sm font-semibold">Additional comments</p><p className="whitespace-pre-line text-sm text-slate-700">{p.additional_comments}</p></>}
                {p.attachments?.length > 0 && <div className="mt-3"><AttachmentList items={p.attachments} /></div>}
              </details>
              <div className="mt-4 border-t border-slate-100 pt-4"><Actions p={p} /></div>
            </Card>
          ))}
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead><tr><th className="w-40" />{compared.map((p) => <th key={p.id} className="min-w-[200px] text-center normal-case">{p.freelancer_name}</th>)}</tr></thead>
            <tbody className="divide-y divide-slate-100">
              {[
                ['Bid amount', (p) => <b>{money(p.bid_amount)}</b>],
                ['Delivery', (p) => `${p.delivery_days} days`],
                ['Rating', (p) => `${Number(p.rating_avg).toFixed(1)} ★ (${p.rating_count})`],
                ['Completed projects', (p) => p.completed_projects],
                ['Experience', (p) => titleCase(p.experience_level)],
                ['Hourly rate', (p) => (p.hourly_rate ? money(p.hourly_rate) : '—')],
                ['Skills match', (p) => `${p.matching_skills}/${job.skill_count}`],
                ['Verified', (p) => (p.is_verified ? 'Yes' : 'No')],
                ['Skills', (p) => <div className="flex flex-wrap justify-center gap-1">{p.freelancer_skills.slice(0, 4).map((s) => <Badge key={s.id}>{s.name}</Badge>)}</div>],
                ['Status', (p) => <StatusBadge status={p.status} />],
                ['', (p) => <Actions p={p} compact />],
              ].map(([label, render]) => (
                <tr key={label || 'actions'}><td className="font-medium text-slate-500">{label}</td>{compared.map((p) => <td key={p.id} className="whitespace-normal text-center">{render(p)}</td>)}</tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {accepting && <AcceptModal proposal={accepting} onClose={() => setAccepting(null)} onDone={(c) => navigate(`/contracts/${c.id}`)} />}
    </>
  );
}
