import { useEffect, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { History, Percent, RotateCcw, Save } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { adminService } from '../../services/adminService.js';
import { errorMessage, fieldErrors } from '../../services/api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import Button from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Field.jsx';
import { AppHeader, ErrorBlock, Panel } from '../../components/app/Blocks.jsx';
import { SegmentBar } from '../../components/app/Charts.jsx';
import { SkeletonCard } from '../../components/app/Skeleton.jsx';
import { MONEY } from '../../components/app/tokens.js';
import { dateTime, money, timeAgo, titleCase } from '../../utils/format.js';

const KEYS = ['platform_fee_percent', 'min_job_budget', 'max_proposals_per_day'];
const LABELS = { platform_fee_percent: 'Service fee', min_job_budget: 'Minimum job budget', max_proposals_per_day: 'Daily proposal limit', currency: 'Currency' };

function validate(form) {
  const errs = {};
  const fee = Number(form.platform_fee_percent);
  if (form.platform_fee_percent === '' || !(fee >= 0 && fee <= 50)) errs.platform_fee_percent = 'Enter a fee between 0 and 50%';
  if (form.min_job_budget === '' || !(Number(form.min_job_budget) >= 0)) errs.min_job_budget = 'Enter an amount of 0 or more';
  const lim = Number(form.max_proposals_per_day);
  if (!(Number.isInteger(lim) && lim >= 1 && lim <= 500)) errs.max_proposals_per_day = 'Whole number from 1 to 500';
  return errs;
}

export default function AdminSettings() {
  const confirm = useConfirm();
  const { data, loading, error, reload } = useFetch(() => adminService.settings(), []);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [sample, setSample] = useState('10000');

  const initial = useMemo(() => (data ? Object.fromEntries(KEYS.map((k) => [k, String(data.values[k] ?? '')])) : null), [data]);
  useEffect(() => { if (initial) setForm(initial); }, [initial]);
  const dirtyKeys = form && initial ? KEYS.filter((k) => String(form[k]) !== initial[k]) : [];
  const dirty = dirtyKeys.length > 0;

  useEffect(() => {
    if (!dirty) return undefined;
    const warn = (e) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  if (error) return <div className="card"><ErrorBlock message={error} onRetry={reload} /></div>;
  if (loading || !form) {
    return (
      <>
        <AppHeader title="Platform settings" subtitle="Marketplace rules applied to new orders, jobs and proposals." />
        <div className="grid gap-6 lg:grid-cols-3"><div className="lg:col-span-2"><SkeletonCard height="h-80" /></div><SkeletonCard height="h-80" /></div>
      </>
    );
  }

  const set = (k) => (e) => { setForm({ ...form, [k]: e.target.value }); setErrors((x) => ({ ...x, [k]: undefined })); };
  const rowOf = (k) => data.rows.find((r) => r.setting_key === k);
  const meta = (k) => {
    const r = rowOf(k);
    if (!r) return 'Using the built-in default';
    return `Last changed ${timeAgo(r.updated_at)}${r.updated_by_name ? ` by ${r.updated_by_name}` : ''}`;
  };

  const feePct = Number(form.platform_fee_percent) || 0;
  const amount = Math.max(0, Number(sample) || 0);
  const fee = Math.round(amount * feePct) / 100;

  const save = async (e) => {
    e.preventDefault();
    const errs = validate(form);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    if (dirtyKeys.includes('platform_fee_percent')) {
      const ok = await confirm({
        title: `Change the service fee to ${feePct}%?`,
        message: `New payment orders use ${feePct}% (currently ${initial.platform_fee_percent}%). Milestones that are already funded keep the fee they were paid with.`,
        confirmLabel: 'Change fee',
      });
      if (!ok) return;
    }
    setSaving(true);
    try {
      const payload = Object.fromEntries(dirtyKeys.map((k) => [k, form[k]]));
      const res = await adminService.saveSettings(payload);
      toast.success(res.message || 'Settings saved');
      reload();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const Changed = ({ k }) => (dirtyKeys.includes(k) ? <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-medium text-amber-800">Unsaved · was {initial[k]}</span> : null);

  return (
    <form onSubmit={save} noValidate>
      <AppHeader title="Platform settings" subtitle="Marketplace rules applied to new payment orders, job posts and proposals."
        actions={(
          <>
            {dirty && <Button variant="secondary" icon={RotateCcw} onClick={() => { setForm(initial); setErrors({}); }}>Discard</Button>}
            <Button type="submit" icon={Save} loading={saving} disabled={!dirty}>{dirty ? `Save ${dirtyKeys.length} change${dirtyKeys.length > 1 ? 's' : ''}` : 'Saved'}</Button>
          </>
        )} />

      {dirty && (
        <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900" role="status">
          You have unsaved changes to {dirtyKeys.map((k) => LABELS[k].toLowerCase()).join(', ')}.
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Panel title="Payments" description="How the platform earns on each released milestone.">
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <Input label={<span>Service fee (%)<Changed k="platform_fee_percent" /></span>} type="number" step="0.1" min="0" max="50" value={form.platform_fee_percent} onChange={set('platform_fee_percent')} error={errors.platform_fee_percent}
                  hint="Deducted from the milestone when the client approves and the payment is released." />
                <p className="mt-2 text-xs text-slate-400">{meta('platform_fee_percent')}</p>
                <p className="mt-4 text-xs text-slate-500">Currency: <b>{data.values.currency}</b> — fixed by the configured payment gateway.</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="flex items-center gap-1.5 text-sm font-semibold text-slate-800"><Percent className="h-4 w-4 text-slate-400" />Fee preview</p>
                <label className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500">Example milestone (₹)
                  <input className="input w-32 py-1 text-right text-sm" type="number" min="0" value={sample} onChange={(e) => setSample(e.target.value)} />
                </label>
                <div className="mt-4">
                  <SegmentBar isMoney showLegend={false} segments={[
                    { key: 'net', label: 'Freelancer receives', value: Math.max(0, amount - fee), color: MONEY.released.color },
                    { key: 'fee', label: 'Platform fee', value: fee, color: MONEY.fees.color },
                  ]} />
                </div>
                <dl className="mt-3 space-y-1.5 text-sm">
                  <div className="flex justify-between"><dt className="flex items-center gap-1.5 text-slate-600"><span className="h-2 w-2 rounded-sm" style={{ background: MONEY.released.color }} />Freelancer receives</dt><dd className="font-semibold tabular-nums">{money(amount - fee)}</dd></div>
                  <div className="flex justify-between"><dt className="flex items-center gap-1.5 text-slate-600"><span className="h-2 w-2 rounded-sm" style={{ background: MONEY.fees.color }} />Platform fee ({feePct}%)</dt><dd className="font-semibold tabular-nums">{money(fee)}</dd></div>
                </dl>
                <p className="mt-3 text-xs text-slate-500">The client pays {money(amount)}; it is held in escrow until they approve the work.</p>
              </div>
            </div>
          </Panel>

          <Panel title="Jobs and proposals" description="Limits that keep the marketplace healthy.">
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <Input label={<span>Minimum job budget (₹)<Changed k="min_job_budget" /></span>} type="number" min="0" value={form.min_job_budget} onChange={set('min_job_budget')} error={errors.min_job_budget}
                  hint="Jobs whose maximum budget is below this can't be posted." />
                <p className="mt-2 text-xs text-slate-400">{meta('min_job_budget')}</p>
              </div>
              <div>
                <Input label={<span>Proposals per freelancer per day<Changed k="max_proposals_per_day" /></span>} type="number" min="1" max="500" value={form.max_proposals_per_day} onChange={set('max_proposals_per_day')} error={errors.max_proposals_per_day}
                  hint="Stops spam applications; resets at midnight." />
                <p className="mt-2 text-xs text-slate-400">{meta('max_proposals_per_day')}</p>
              </div>
            </div>
          </Panel>
        </div>

        <Panel title="Change history" description="Recorded in the activity log." action={<History className="h-4 w-4 text-slate-400" />}>
          {data.history?.length ? (
            <ol className="space-y-4">
              {data.history.map((h) => (
                <li key={h.id} className="text-sm">
                  <p className="font-medium text-slate-800">{h.full_name || 'System'}</p>
                  <p className="text-xs text-slate-400" title={dateTime(h.created_at)}>{timeAgo(h.created_at)}</p>
                  <ul className="mt-1 space-y-0.5 text-slate-600">
                    {Object.entries(h.details || {}).map(([k, v]) => (
                      <li key={k}>{LABELS[k] || titleCase(k)}: {v && typeof v === 'object' ? <><span className="text-slate-400 line-through">{v.from}</span> → <b>{v.to}</b></> : <b>{String(v)}</b>}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          ) : (
            <ul className="space-y-2 text-sm">
              {data.rows.map((r) => (
                <li key={r.setting_key} className="flex justify-between gap-3">
                  <span>{LABELS[r.setting_key] || titleCase(r.setting_key)}: <b>{r.setting_value}</b></span>
                  <span className="shrink-0 text-xs text-slate-400">{r.updated_by_name || 'Default'}</span>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </form>
  );
}
