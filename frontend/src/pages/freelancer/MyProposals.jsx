import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Send } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { proposalService } from '../../services/jobService.js';
import { errorMessage } from '../../services/api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Tabs from '../../components/ui/Tabs.jsx';
import Button from '../../components/ui/Button.jsx';
import Modal from '../../components/ui/Modal.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import { Input, Textarea } from '../../components/ui/Field.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import { budgetLabel, date, money } from '../../utils/format.js';

const TABS = [['', 'All'], ['active', 'Active'], ['shortlisted', 'Shortlisted'], ['accepted', 'Accepted'], ['rejected', 'Rejected'], ['withdrawn', 'Withdrawn']];

function EditModal({ p, onClose, onSaved }) {
  const [form, setForm] = useState({ coverLetter: p.cover_letter, bidAmount: p.bid_amount, deliveryDays: p.delivery_days, relevantExperience: p.relevant_experience || '', additionalComments: p.additional_comments || '' });
  const [saving, setSaving] = useState(false);
  const save = async () => {
    if (form.coverLetter.trim().length < 50) return toast.error('Cover letter must be at least 50 characters');
    setSaving(true);
    try { await proposalService.update(p.id, form); toast.success('Proposal updated'); onSaved(); } catch (err) { toast.error(errorMessage(err)); } finally { setSaving(false); }
  };
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <Modal open onClose={onClose} title="Edit proposal" size="lg" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button loading={saving} onClick={save}>Save</Button></>}>
      <div className="space-y-4">
        <Textarea label="Cover letter" rows={6} value={form.coverLetter} onChange={set('coverLetter')} />
        <div className="grid grid-cols-2 gap-3">
          <Input label="Bid amount" type="number" min="1" value={form.bidAmount} onChange={set('bidAmount')} />
          <Input label="Delivery (days)" type="number" min="1" value={form.deliveryDays} onChange={set('deliveryDays')} />
        </div>
        <Textarea label="Relevant experience" rows={3} value={form.relevantExperience} onChange={set('relevantExperience')} />
        <Textarea label="Additional comments" rows={2} value={form.additionalComments} onChange={set('additionalComments')} />
      </div>
    </Modal>
  );
}

export default function MyProposals() {
  const [params, setParams] = useQueryParams();
  const confirm = useConfirm();
  const [editing, setEditing] = useState(null);
  const { data, meta, loading, error, reload } = useFetch(() => proposalService.mine({ ...params, limit: 10 }), [JSON.stringify(params)]);

  const withdraw = async (p) => {
    if (!(await confirm({ title: 'Withdraw this proposal?', message: `Your proposal for "${p.job_title}" will be withdrawn.`, danger: true, confirmLabel: 'Withdraw' }))) return;
    try { await proposalService.withdraw(p.id); toast.success('Proposal withdrawn'); reload(); } catch (err) { toast.error(errorMessage(err)); }
  };

  return (
    <>
      <PageHeader title="My proposals" subtitle="Track the status of every proposal you have sent." actions={<Button to="/jobs" variant="accent">Find jobs</Button>} />
      <Tabs tabs={TABS.map(([value, label]) => ({ value, label }))} value={params.status || ''} onChange={(v) => setParams({ status: v })} />
      <div className="card overflow-hidden">
        {loading && !data ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? (
          <EmptyState icon={Send} title="No proposals here" message="Browse open jobs and send your first proposal." action={<Button to="/jobs">Browse jobs</Button>} />
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
              {data.map((p) => (
                <li key={p.id} className="flex flex-col gap-3 p-5 md:flex-row md:items-center md:justify-between">
                  <div className="min-w-0">
                    <Link to={`/jobs/${p.job_id}`} className="font-semibold text-slate-900 hover:underline">{p.job_title}</Link>
                    <p className="text-sm text-slate-500">{p.client_name} · Job budget {budgetLabel(p)} · Sent {date(p.created_at)}</p>
                    <p className="mt-1 text-sm">Your bid <b>{money(p.bid_amount)}</b> · {p.delivery_days} days</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={p.status} />
                    {p.contract_id && <Button to={`/contracts/${p.contract_id}`} size="sm">Contract</Button>}
                    {['submitted', 'viewed'].includes(p.status) && p.job_status === 'open' && <Button size="sm" variant="secondary" onClick={() => setEditing(p)}>Edit</Button>}
                    {['submitted', 'viewed', 'shortlisted'].includes(p.status) && <Button size="sm" variant="ghost" className="text-red-600" onClick={() => withdraw(p)}>Withdraw</Button>}
                  </div>
                </li>
              ))}
            </ul>
            <Pagination meta={meta} onChange={(pg) => setParams({ page: pg }, { keepPage: true })} />
          </>
        )}
      </div>
      {editing && <EditModal p={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
    </>
  );
}
