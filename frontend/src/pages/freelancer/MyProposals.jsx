import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Eye, FileText, Pencil, Search, Send, Undo2, Users } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { proposalService } from '../../services/jobService.js';
import { catalogService } from '../../services/catalogService.js';
import { errorMessage, fieldErrors } from '../../services/api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import Button from '../../components/ui/Button.jsx';
import Modal from '../../components/ui/Modal.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import { Input, Textarea } from '../../components/ui/Field.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { AttachmentList } from '../../components/ui/FileInput.jsx';
import Drawer from '../../components/app/Drawer.jsx';
import { AppHeader, DefinitionList, EmptyBlock, ErrorBlock, Kpi } from '../../components/app/Blocks.jsx';
import { SearchBox, StatusTabs } from '../../components/app/Filters.jsx';
import { SkeletonRows } from '../../components/app/Skeleton.jsx';
import { budgetLabel, date, money, timeAgo, titleCase } from '../../utils/format.js';

const TABS = [
  { value: '', label: 'All', key: 'all' },
  { value: 'active', label: 'Active' },
  { value: 'shortlisted', label: 'Shortlisted' },
  { value: 'accepted', label: 'Hired' },
  { value: 'rejected', label: 'Not selected' },
  { value: 'withdrawn', label: 'Withdrawn' },
];
const STAGE = {
  submitted: 'Sent, not opened yet', viewed: 'Client opened your proposal', shortlisted: 'On the client\'s shortlist',
  accepted: 'You were hired', rejected: 'Client chose someone else', withdrawn: 'You withdrew it',
};

function EditModal({ p, onClose, onSaved }) {
  const [form, setForm] = useState({ coverLetter: p.cover_letter, bidAmount: p.bid_amount, deliveryDays: p.delivery_days, relevantExperience: p.relevant_experience || '', additionalComments: p.additional_comments || '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const save = async () => {
    const e = {};
    if (form.coverLetter.trim().length < 50) e.coverLetter = 'At least 50 characters';
    if (!(Number(form.bidAmount) > 0)) e.bidAmount = 'Enter your bid';
    if (!(Number(form.deliveryDays) >= 1 && Number(form.deliveryDays) <= 365)) e.deliveryDays = '1–365 days';
    setErrors(e);
    if (Object.keys(e).length) return;
    setSaving(true);
    try { await proposalService.update(p.id, form); toast.success('Proposal updated'); onSaved(); } catch (err) { setErrors(fieldErrors(err)); toast.error(errorMessage(err)); } finally { setSaving(false); }
  };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <Modal open onClose={onClose} title="Edit proposal" description={p.job_title} size="lg" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={saving} onClick={save}>Save changes</Button></>}>
      <div className="space-y-4">
        <Textarea label="Cover letter" rows={7} value={form.coverLetter} onChange={set('coverLetter')} error={errors.coverLetter} hint={`${form.coverLetter.length}/5000`} />
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label={`Bid (₹${p.budget_type === 'hourly' ? '/hr' : ''})`} type="number" min="1" value={form.bidAmount} onChange={set('bidAmount')} error={errors.bidAmount} hint={`Client budget ${budgetLabel(p)}`} />
          <Input label="Delivery (days)" type="number" min="1" max="365" value={form.deliveryDays} onChange={set('deliveryDays')} error={errors.deliveryDays} />
        </div>
        <Textarea label="Relevant experience" rows={3} value={form.relevantExperience} onChange={set('relevantExperience')} />
        <Textarea label="Additional comments" rows={3} value={form.additionalComments} onChange={set('additionalComments')} />
      </div>
    </Modal>
  );
}

export default function MyProposals() {
  const [params, setParams] = useQueryParams();
  const confirm = useConfirm();
  const [editing, setEditing] = useState(null);
  const [open, setOpen] = useState(null);
  const { data, meta, loading, error, reload } = useFetch(() => proposalService.mine({ ...params, limit: 10 }), [JSON.stringify(params)]);
  const counts = useFetch(() => catalogService.counts(), []);
  const c = counts.data?.proposals || {};
  const decided = (c.accepted || 0) + (c.rejected || 0);
  const winRate = decided ? Math.round(((c.accepted || 0) / decided) * 100) : null;

  const refresh = () => { reload(); counts.reload(); };
  const withdraw = async (p) => {
    if (!(await confirm({ title: 'Withdraw this proposal?', message: `"${p.job_title}" will no longer see your proposal. You can apply again while the job is open.`, danger: true, confirmLabel: 'Withdraw proposal' }))) return;
    try { await proposalService.withdraw(p.id); toast.success('Proposal withdrawn'); setOpen(null); refresh(); } catch (err) { toast.error(errorMessage(err)); }
  };
  const canEdit = (p) => ['submitted', 'viewed'].includes(p.status) && p.job_status === 'open';
  const canWithdraw = (p) => ['submitted', 'viewed', 'shortlisted'].includes(p.status);

  const actions = (p) => (
    <>
      {p.contract_id && <Button to={`/contracts/${p.contract_id}`} size="sm" icon={FileText}>{p.contract_status === 'pending' ? 'Review offer' : 'Open contract'}</Button>}
      {canEdit(p) && <Button size="sm" variant="secondary" icon={Pencil} onClick={() => setEditing(p)}>Edit</Button>}
      {canWithdraw(p) && <Button size="sm" variant="ghost" icon={Undo2} className="text-rose-600" onClick={() => withdraw(p)}>Withdraw</Button>}
    </>
  );

  return (
    <>
      <AppHeader title="My proposals" subtitle="Every proposal you've sent and where it stands." actions={<Button to="/jobs" variant="accent" icon={Search}>Find jobs</Button>} />

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Kpi label="Active" value={counts.data ? c.active || 0 : '—'} hint="Waiting on a client" icon={Send} tone="blue" />
        <Kpi label="Shortlisted" value={counts.data ? c.shortlisted || 0 : '—'} hint="Clients are considering you" icon={Eye} tone="amber" />
        <Kpi label="Hired" value={counts.data ? c.accepted || 0 : '—'} hint="Became contracts" icon={FileText} tone="green" />
        <Kpi label="Win rate" value={winRate === null ? '—' : `${winRate}%`} hint={decided ? `${c.accepted || 0} of ${decided} decided` : 'No decisions yet'} icon={Users} tone="violet" />
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <StatusTabs tabs={TABS.map((t) => ({ ...t, count: counts.data ? c[t.key || t.value] || 0 : undefined }))} value={params.status || ''} onChange={(v) => setParams({ status: v })} />
          <SearchBox value={params.q || ''} onChange={(v) => setParams({ q: v })} placeholder="Search job or client" />
        </div>
        {loading && !data ? <SkeletonRows rows={5} avatar /> : error ? <ErrorBlock message={error} onRetry={reload} /> : !data?.length ? (
          params.status || params.q
            ? <EmptyBlock icon={Send} title="No proposals match" message="Try another tab or search term." action={<Button variant="secondary" onClick={() => setParams({ status: '', q: '' })}>Clear filters</Button>} />
            : <EmptyBlock icon={Send} title="You haven't sent any proposals yet" message="Find an open job that matches your skills and send your first proposal." action={<Button to="/jobs" icon={Search}>Browse jobs</Button>} />
        ) : (
          <>
            <ul className={`divide-y divide-slate-100 ${loading ? 'opacity-60' : ''}`}>
              {data.map((p) => (
                <li key={p.id} className="flex flex-col gap-3 px-5 py-4 md:flex-row md:items-center">
                  <Avatar src={p.client_avatar} name={p.client_name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <button type="button" onClick={() => setOpen(p)} className="block text-left font-semibold text-slate-900 hover:text-navy-700">{p.job_title}</button>
                    <p className="text-sm text-slate-500">{p.client_company || p.client_name} · budget {budgetLabel(p)}</p>
                    <p className="mt-1 text-xs text-slate-500">{STAGE[p.status]} · sent {timeAgo(p.created_at)} · {p.proposals_count} proposals on this job{p.job_status !== 'open' && !['accepted'].includes(p.status) ? ` · job ${titleCase(p.job_status).toLowerCase()}` : ''}</p>
                  </div>
                  <div className="flex items-center justify-between gap-4 md:justify-end">
                    <div className="text-right">
                      <p className="font-bold tabular-nums text-slate-900">{money(p.bid_amount)}</p>
                      <p className="text-xs text-slate-500">{p.delivery_days} days</p>
                    </div>
                    <StatusBadge status={p.status} />
                  </div>
                  <div className="flex flex-wrap gap-2 md:w-56 md:justify-end">{actions(p)}{!p.contract_id && !canEdit(p) && !canWithdraw(p) && <Button size="sm" variant="ghost" onClick={() => setOpen(p)}>View</Button>}</div>
                </li>
              ))}
            </ul>
            <Pagination meta={meta} onChange={(pg) => setParams({ page: pg }, { keepPage: true })} />
          </>
        )}
      </div>

      {open && (
        <Drawer open onClose={() => setOpen(null)} title={open.job_title} subtitle={`${open.client_company || open.client_name} · sent ${date(open.created_at)}`} footer={actions(open)}>
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-2"><StatusBadge status={open.status} /><span className="text-sm text-slate-500">{STAGE[open.status]}</span></div>
            <DefinitionList items={[
              ['Your bid', `${money(open.bid_amount)}${open.budget_type === 'hourly' ? '/hr' : ''}`],
              ['Delivery', `${open.delivery_days} days`],
              ['Client budget', budgetLabel(open)],
              ['Competition', `${open.proposals_count} proposals`],
              ['Last update', date(open.updated_at)],
              ['Job status', titleCase(open.job_status)],
            ]} />
            <section><h3 className="mb-2 text-sm font-semibold">Cover letter</h3><p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{open.cover_letter}</p></section>
            {open.relevant_experience && <section><h3 className="mb-2 text-sm font-semibold">Relevant experience</h3><p className="whitespace-pre-line text-sm text-slate-700">{open.relevant_experience}</p></section>}
            {open.additional_comments && <section><h3 className="mb-2 text-sm font-semibold">Additional comments</h3><p className="whitespace-pre-line text-sm text-slate-700">{open.additional_comments}</p></section>}
            {open.attachments?.length > 0 && <AttachmentList items={open.attachments} />}
            <Link to={`/jobs/${open.job_id}`} className="inline-block text-sm font-medium text-navy-700 hover:underline">View the job post</Link>
          </div>
        </Drawer>
      )}
      {editing && <EditModal p={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); setOpen(null); refresh(); }} />}
    </>
  );
}
