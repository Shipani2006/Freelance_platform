import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import useFetch from '../../hooks/useFetch.js';
import { adminService } from '../../services/adminService.js';
import { errorMessage, fieldErrors } from '../../services/api.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import { Input } from '../../components/ui/Field.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import { ErrorState } from '../../components/ui/EmptyState.jsx';
import { dateTime, titleCase } from '../../utils/format.js';

export default function AdminSettings() {
  const { data, loading, error, reload } = useFetch(() => adminService.settings(), []);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  useEffect(() => { if (data) setForm({ platform_fee_percent: data.values.platform_fee_percent, min_job_budget: data.values.min_job_budget, max_proposals_per_day: data.values.max_proposals_per_day }); }, [data]);

  if (error) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;
  if (loading || !form) return <PageLoader />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    const errs = {};
    const fee = Number(form.platform_fee_percent);
    if (!(fee >= 0 && fee <= 50)) errs.platform_fee_percent = 'Fee must be between 0 and 50%';
    if (!(Number(form.min_job_budget) >= 0)) errs.min_job_budget = 'Invalid amount';
    if (!(Number.isInteger(Number(form.max_proposals_per_day)) && Number(form.max_proposals_per_day) >= 1)) errs.max_proposals_per_day = 'Whole number ≥ 1';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try { await adminService.saveSettings(form); toast.success('Settings saved'); reload(); } catch (err) { setErrors(fieldErrors(err)); toast.error(errorMessage(err)); } finally { setSaving(false); }
  };

  return (
    <>
      <PageHeader title="Platform settings" subtitle="Changes apply to new payment orders, job posts and proposals." />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card title="Marketplace rules">
          <form onSubmit={save} className="space-y-4" noValidate>
            <Input label="Platform service fee (%)" type="number" step="0.1" min="0" max="50" value={form.platform_fee_percent} onChange={set('platform_fee_percent')} error={errors.platform_fee_percent} hint="Deducted from each milestone when the payment is released." />
            <Input label="Minimum job budget (₹)" type="number" min="0" value={form.min_job_budget} onChange={set('min_job_budget')} error={errors.min_job_budget} />
            <Input label="Max proposals per freelancer per day" type="number" min="1" value={form.max_proposals_per_day} onChange={set('max_proposals_per_day')} error={errors.max_proposals_per_day} />
            <p className="text-xs text-slate-500">Currency: {data.values.currency} (fixed for the configured payment gateway).</p>
            <Button type="submit" loading={saving}>Save settings</Button>
          </form>
        </Card>
        <Card title="Change history">
          <ul className="space-y-2 text-sm">
            {data.rows.map((r) => <li key={r.setting_key} className="flex justify-between gap-3"><span>{titleCase(r.setting_key)}: <b>{r.setting_value}</b></span><span className="text-xs text-slate-500">{r.updated_by_name ? `${r.updated_by_name} · ` : ''}{dateTime(r.updated_at)}</span></li>)}
          </ul>
        </Card>
      </div>
    </>
  );
}
