import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Flag, Info } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { contractService } from '../../services/contractService.js';
import { disputeService } from '../../services/adminService.js';
import { errorMessage, fieldErrors } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Button from '../../components/ui/Button.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import FileInput from '../../components/ui/FileInput.jsx';
import { AppHeader, EmptyBlock, ErrorBlock, Panel } from '../../components/app/Blocks.jsx';
import Timeline from '../../components/app/Timeline.jsx';
import { PageSkeleton, SkeletonRows } from '../../components/app/Skeleton.jsx';
import { money } from '../../utils/format.js';

const REASONS = {
  client: ['Work not delivered', 'Work does not match requirements', 'Poor quality of work', 'Missed deadline', 'Freelancer not responding'],
  freelancer: ['Client not approving delivered work', 'Unreasonable revision requests', 'Scope changed after funding', 'Client not responding'],
};
const DISPUTABLE = ['funded', 'in_progress', 'submitted', 'revision_requested'];

function ContractPicker() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch(() => Promise.all([
    contractService.list({ status: 'active', limit: 50 }), contractService.list({ status: 'disputed', limit: 50 }),
  ]).then(([a, d]) => [...a.data, ...d.data]), []);
  return (
    <Panel title="Which contract is this about?" description="Disputes can be raised on active contracts with a funded milestone." bodyClass="p-0">
      {loading && !data ? <SkeletonRows rows={4} /> : error ? <ErrorBlock message={error} onRetry={reload} /> : !data?.length ? (
        <EmptyBlock compact title="No active contracts" message="You can only raise a dispute on an active contract." action={<Button size="sm" variant="secondary" to="/contracts">View contracts</Button>} />
      ) : (
        <ul className="divide-y divide-slate-100">
          {data.map((c) => (
            <li key={c.id}>
              <Link to={`/disputes/new?contractId=${c.id}`} className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium text-slate-900">{c.title}</span>
                  <span className="text-xs text-slate-500">{c.contract_number} · with {user.role === 'client' ? c.freelancer_name : c.client_name} · {money(c.amount_held)} held</span>
                </span>
                <StatusBadge status={c.status} />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

export default function NewDispute() {
  const { user } = useAuth();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const contractId = params.get('contractId');
  const { data: c, loading, error, reload } = useFetch(() => contractService.get(contractId), [contractId], { enabled: Boolean(contractId) });
  const reasons = REASONS[user.role] || REASONS.client;
  const [form, setForm] = useState({ milestoneId: params.get('milestoneId') || '', reason: '', custom: '', description: '' });
  const [files, setFiles] = useState([]);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const milestones = useMemo(() => (c?.milestones || []).filter((m) => DISPUTABLE.includes(m.status) && !m.open_dispute), [c]);
  const selected = milestones.find((m) => String(m.id) === String(form.milestoneId));

  if (!contractId) {
    return (
      <div className="mx-auto max-w-3xl">
        <AppHeader title="Raise a dispute" subtitle="Pick the contract first. You can also start from a milestone on the contract page." back={{ to: '/disputes', label: 'Disputes' }} />
        <ContractPicker />
      </div>
    );
  }
  if (loading && !c) return <PageSkeleton kpis={0} />;
  if (error) return <div className="card"><ErrorBlock message={error} onRetry={reload} /></div>;

  const reason = form.reason === 'custom' ? form.custom.trim() : form.reason;
  const other = c.viewer?.isClient ? c.freelancer : c.client;
  const canRaise = ['active', 'disputed'].includes(c.status);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!reason) errs.reason = 'Choose a reason';
    else if (reason.length < 5) errs.reason = 'Describe the reason in at least 5 characters';
    if (form.description.trim().length < 30) errs.description = 'Explain what happened in at least 30 characters';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      const d = await disputeService.create({ contractId: c.id, milestoneId: form.milestoneId || undefined, reason, description: form.description.trim() }, files);
      toast.success('Dispute raised. An administrator will review it.');
      navigate(`/disputes/${d.id}`);
    } catch (err) { setErrors(fieldErrors(err)); toast.error(errorMessage(err)); } finally { setSaving(false); }
  };

  return (
    <>
      <AppHeader title="Raise a dispute" subtitle={<>On <Link to={`/contracts/${c.id}`} className="link">{c.contract_number} · {c.title}</Link> with {other?.full_name}</>} back={{ to: `/contracts/${c.id}`, label: 'Back to contract' }} />
      {!canRaise ? (
        <div className="card"><EmptyBlock title="This contract can't be disputed" message="Disputes can be raised only on active contracts." action={<Button variant="secondary" to={`/contracts/${c.id}`}>Back to contract</Button>} /></div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
          <form onSubmit={submit} className="space-y-6" noValidate>
            <Panel title="1. What is it about?" description="Choosing a funded milestone lets the admin release or refund its held payment.">
              <fieldset className="space-y-2">
                <legend className="sr-only">Milestone</legend>
                {milestones.map((m) => {
                  const held = m.payment && ['held', 'release_pending'].includes(m.payment.status);
                  const on = String(form.milestoneId) === String(m.id);
                  return (
                    <label key={m.id} className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 transition ${on ? 'border-navy-600 bg-navy-50 ring-1 ring-navy-600' : 'border-slate-200 hover:border-slate-300'}`}>
                      <input type="radio" name="milestone" className="text-navy-700" checked={on} onChange={() => setForm({ ...form, milestoneId: String(m.id) })} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium text-slate-900">{m.title}</span>
                        <span className="text-xs text-slate-500">{money(m.amount)}{held ? <> · <span className="font-medium text-violet-700">{money(m.payment.amount)} held in escrow</span></> : ''}</span>
                      </span>
                      <StatusBadge status={m.status} size="sm" />
                    </label>
                  );
                })}
                <label className={`flex cursor-pointer items-center gap-3 rounded-lg border px-4 py-3 transition ${!form.milestoneId ? 'border-navy-600 bg-navy-50 ring-1 ring-navy-600' : 'border-slate-200 hover:border-slate-300'}`}>
                  <input type="radio" name="milestone" className="text-navy-700" checked={!form.milestoneId} onChange={() => setForm({ ...form, milestoneId: '' })} />
                  <span><span className="block text-sm font-medium text-slate-900">The whole contract</span><span className="text-xs text-slate-500">No payment moves automatically; the admin can only record a decision.</span></span>
                </label>
                {!milestones.length && <p className="text-xs text-slate-500">No funded, unsettled milestones are available, or each already has an open dispute.</p>}
              </fieldset>
            </Panel>

            <Panel title="2. Why are you raising it?">
              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Reason">
                {[...reasons, 'custom'].map((r) => (
                  <button key={r} type="button" role="radio" aria-checked={form.reason === r} onClick={() => setForm({ ...form, reason: r })}
                    className={`rounded-full border px-3 py-1.5 text-sm transition ${form.reason === r ? 'border-navy-800 bg-navy-800 text-white' : 'border-slate-200 text-slate-700 hover:border-slate-300'}`}>
                    {r === 'custom' ? 'Something else' : r}
                  </button>
                ))}
              </div>
              {form.reason === 'custom' && (
                <input className="input mt-3" maxLength={150} placeholder="Summarise the problem in a few words" value={form.custom} onChange={(e) => setForm({ ...form, custom: e.target.value })} aria-label="Reason" />
              )}
              {errors.reason && <p className="mt-2 text-xs text-rose-600">{errors.reason}</p>}
            </Panel>

            <Panel title="3. Tell the admin what happened" description="Include what was agreed, what was delivered, dates, and what outcome you are asking for.">
              <label htmlFor="d-desc" className="sr-only">Description</label>
              <textarea id="d-desc" rows={7} maxLength={5000} className={`input ${errors.description ? 'border-rose-400' : ''}`} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
              <div className="mt-1 flex justify-between text-xs">
                <span className="text-rose-600">{errors.description}</span>
                <span className={form.description.trim().length < 30 ? 'text-slate-400' : 'text-emerald-700'}>{form.description.trim().length}/5000 (min 30)</span>
              </div>
              <div className="mt-4"><FileInput label="Evidence (optional)" files={files} onChange={setFiles} max={5} hint="Screenshots, delivered files, agreements. Up to 5 files, 10 MB each." /></div>
            </Panel>

            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => navigate(-1)}>Cancel</Button>
              <Button type="submit" variant="danger" icon={Flag} loading={saving}>Raise dispute</Button>
            </div>
          </form>

          <aside className="space-y-6">
            {selected && (
              <Panel title="Money at stake">
                <p className="text-3xl font-bold tabular-nums text-slate-900">{money(selected.payment?.amount || selected.amount)}</p>
                <p className="mt-1 text-sm text-slate-500">{selected.payment ? 'Held in escrow. It stays frozen until the admin decides.' : 'Milestone value.'}</p>
              </Panel>
            )}
            <Panel title="What happens next">
              <Timeline dense items={[
                { id: 1, title: 'The contract is marked disputed', body: 'Held payments are frozen and cannot be approved meanwhile.', tone: 'rose' },
                { id: 2, title: `${other?.full_name?.split(' ')[0] || 'The other party'} is notified`, body: 'Both sides can add statements and files.', tone: 'amber' },
                { id: 3, title: 'An admin reviews the evidence', body: 'They may ask either party for more information.', tone: 'navy' },
                { id: 4, title: 'Decision', body: 'Release to the freelancer, refund the client, or no payment action.', tone: 'green' },
              ]} />
              <p className="mt-4 flex gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-800"><Info className="h-4 w-4 shrink-0" />Try sorting it out in messages first — most issues resolve faster that way.</p>
            </Panel>
          </aside>
        </div>
      )}
    </>
  );
}
