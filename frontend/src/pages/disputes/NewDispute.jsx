import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Flag } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { contractService } from '../../services/contractService.js';
import { disputeService } from '../../services/adminService.js';
import { errorMessage, fieldErrors } from '../../services/api.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import { Input, Select, Textarea } from '../../components/ui/Field.jsx';
import FileInput from '../../components/ui/FileInput.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { ErrorState } from '../../components/ui/EmptyState.jsx';
import { money } from '../../utils/format.js';

const REASONS = ['Work not delivered', 'Work does not match requirements', 'Poor quality of work', 'Missed deadline', 'Client not responding', 'Unreasonable revision requests', 'Other'];
const DISPUTABLE = ['funded', 'in_progress', 'submitted', 'revision_requested'];

export default function NewDispute() {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const contractId = params.get('contractId');
  const { data: c, loading, error, reload } = useFetch(() => contractService.get(contractId), [contractId], { enabled: Boolean(contractId) });
  const [form, setForm] = useState({ milestoneId: params.get('milestoneId') || '', reason: REASONS[0], other: '', description: '' });
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  if (!contractId) return <Card><p className="text-sm">Open a contract and use “Raise dispute” on a milestone. <Link to="/contracts" className="link">Go to contracts</Link></p></Card>;
  if (loading && !c) return <PageLoader />;
  if (error) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;
  const milestones = c.milestones.filter((m) => DISPUTABLE.includes(m.status) && !m.open_dispute);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const reason = form.reason === 'Other' ? form.other.trim() : form.reason;
    const errs = {};
    if (reason.length < 5) errs.other = 'Describe the reason briefly';
    if (form.description.trim().length < 30) errs.description = 'Explain the problem in at least 30 characters';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      const d = await disputeService.create({ contractId: c.id, milestoneId: form.milestoneId || undefined, reason, description: form.description }, files);
      toast.success('Dispute raised. An administrator will review it.');
      navigate(`/disputes/${d.id}`);
    } catch (err) { setErrors(fieldErrors(err)); toast.error(errorMessage(err)); } finally { setSaving(false); }
  };

  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader title="Raise a dispute" subtitle={<Link to={`/contracts/${c.id}`} className="link">{c.title}</Link>} />
      <Card>
        <p className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Try to resolve issues through messages first. A dispute freezes the milestone payment until an administrator decides to release it to the freelancer or refund the client.</p>
        <form onSubmit={submit} className="space-y-4" noValidate>
          <Select label="Milestone" value={form.milestoneId} onChange={set('milestoneId')} placeholder="Whole contract (no specific milestone)"
            options={milestones.map((m) => ({ value: m.id, label: `${m.title} · ${money(m.amount)}` }))} />
          <Select label="Reason" value={form.reason} onChange={set('reason')} options={REASONS.map((r) => ({ value: r, label: r }))} />
          {form.reason === 'Other' && <Input label="Describe the reason" value={form.other} onChange={set('other')} error={errors.other} maxLength={150} />}
          <Textarea label="What happened?" rows={6} value={form.description} onChange={set('description')} error={errors.description} hint="Include dates, what was agreed and what went wrong." required />
          <FileInput label="Evidence (optional)" files={files} onChange={setFiles} max={5} hint="Screenshots, documents, delivered files" />
          <div className="flex justify-end gap-2"><Button variant="ghost" onClick={() => navigate(-1)}>Cancel</Button><Button type="submit" variant="danger" icon={Flag} loading={saving}>Raise dispute</Button></div>
        </form>
      </Card>
    </div>
  );
}
