import { useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Briefcase } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { adminService } from '../../services/adminService.js';
import { errorMessage } from '../../services/api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Button from '../../components/ui/Button.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import Badge, { StatusBadge } from '../../components/ui/Badge.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import { budgetLabel, date, titleCase } from '../../utils/format.js';

export default function AdminJobs() {
  const confirm = useConfirm();
  const [params, setParams] = useQueryParams();
  const [q, setQ] = useState(params.q || '');
  const { data, meta, loading, error, reload } = useFetch(() => adminService.jobs({ ...params, limit: 15 }), [JSON.stringify(params)]);

  const moderate = async (j) => {
    const remove = !j.removed_by_admin;
    const reason = await confirm({ title: `${remove ? 'Remove' : 'Restore'} "${j.title}"?`, message: remove ? 'The job is hidden from the marketplace and the client is notified.' : 'The job becomes visible again.', danger: remove, confirmLabel: remove ? 'Remove' : 'Restore', input: { label: 'Reason', required: remove } });
    if (reason === false) return;
    try { await adminService.moderateJob(j.id, remove, reason || undefined); toast.success(remove ? 'Job removed' : 'Job restored'); reload(); } catch (err) { toast.error(errorMessage(err)); }
  };

  return (
    <>
      <PageHeader title="Job moderation" subtitle="Remove spam, fraudulent or inappropriate job posts." />
      <div className="mb-4 flex flex-wrap gap-2">
        <form onSubmit={(e) => { e.preventDefault(); setParams({ q: q.trim() }); }} className="flex gap-2"><input className="input w-64" placeholder="Title or client" value={q} onChange={(e) => setQ(e.target.value)} /><Button type="submit" variant="secondary">Search</Button></form>
        <select className="input w-auto" value={params.status || ''} onChange={(e) => setParams({ status: e.target.value })} aria-label="Status">
          <option value="">All statuses</option>{['draft', 'open', 'paused', 'in_progress', 'completed', 'closed', 'cancelled'].map((s) => <option key={s} value={s}>{titleCase(s)}</option>)}
        </select>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={params.removed === 'true'} onChange={(e) => setParams({ removed: e.target.checked ? 'true' : '' })} />Removed only</label>
      </div>
      <div className="card overflow-hidden">
        {loading && !data ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? <EmptyState icon={Briefcase} title="No jobs" /> : (
          <>
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead><tr><th>Job</th><th>Client</th><th>Budget</th><th>Proposals</th><th>Status</th><th>Posted</th><th /></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {data.map((j) => (
                    <tr key={j.id}>
                      <td className="max-w-xs"><Link to={`/jobs/${j.id}`} className="block truncate font-medium hover:underline">{j.title}</Link><span className="text-xs text-slate-500">{j.category_name}</span></td>
                      <td>{j.client_name}</td><td>{budgetLabel(j)}</td><td>{j.proposals_count}</td>
                      <td><StatusBadge status={j.status} />{j.removed_by_admin ? <Badge tone="red" className="ml-1">removed</Badge> : null}</td>
                      <td>{date(j.created_at)}</td>
                      <td className="text-right"><Button size="sm" variant={j.removed_by_admin ? 'secondary' : 'ghost'} className={j.removed_by_admin ? '' : 'text-red-600'} onClick={() => moderate(j)}>{j.removed_by_admin ? 'Restore' : 'Remove'}</Button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={meta} onChange={(p) => setParams({ page: p }, { keepPage: true })} />
          </>
        )}
      </div>
    </>
  );
}
