import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Briefcase, PlusCircle } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { jobService } from '../../services/jobService.js';
import { errorMessage } from '../../services/api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Button from '../../components/ui/Button.jsx';
import Tabs from '../../components/ui/Tabs.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import { budgetLabel, date } from '../../utils/format.js';

const TABS = ['', 'draft', 'open', 'paused', 'in_progress', 'completed', 'closed', 'cancelled'];
const LABEL = { '': 'All', in_progress: 'In progress' };

export default function MyJobs() {
  const [params, setParams] = useQueryParams();
  const confirm = useConfirm();
  const { data, meta, loading, error, reload } = useFetch(() => jobService.mine({ ...params, limit: 10 }), [JSON.stringify(params)]);

  const action = async (job, status, label) => {
    if (['closed', 'cancelled'].includes(status) && !(await confirm({ title: `${label} "${job.title}"?`, message: 'Pending proposals will be declined.', danger: true, confirmLabel: label }))) return;
    try { await jobService.setStatus(job.id, status); toast.success(`Job ${label.toLowerCase()}d`); reload(); } catch (err) { toast.error(errorMessage(err)); }
  };
  const remove = async (job) => {
    if (!(await confirm({ title: `Delete "${job.title}"?`, message: 'This cannot be undone.', danger: true, confirmLabel: 'Delete' }))) return;
    try { await jobService.remove(job.id); toast.success('Job deleted'); reload(); } catch (err) { toast.error(errorMessage(err)); }
  };

  return (
    <>
      <PageHeader title="My jobs" subtitle="Manage your postings, proposals and job history." actions={<Button to="/client/jobs/new" variant="accent" icon={PlusCircle}>Post a job</Button>} />
      <Tabs tabs={TABS.map((t) => ({ value: t, label: LABEL[t] || t.charAt(0).toUpperCase() + t.slice(1) }))} value={params.status || ''} onChange={(v) => setParams({ status: v })} />
      <div className="card overflow-hidden">
        {loading && !data ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? (
          <EmptyState icon={Briefcase} title="No jobs here" message="Post a job to start receiving proposals from freelancers." action={<Button to="/client/jobs/new" variant="accent">Post a job</Button>} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead><tr><th>Job</th><th>Status</th><th>Budget</th><th>Proposals</th><th>Posted</th><th className="text-right">Actions</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {data.map((j) => (
                    <tr key={j.id} className="hover:bg-slate-50">
                      <td className="max-w-xs"><Link to={`/jobs/${j.id}`} className="block truncate font-medium text-slate-900 hover:underline">{j.title}</Link><span className="text-xs text-slate-500">{j.category_name}</span>{j.removed_by_admin ? <span className="ml-2 text-xs text-red-600">Removed by admin</span> : null}</td>
                      <td><StatusBadge status={j.status} /></td>
                      <td>{budgetLabel(j)}</td>
                      <td>
                        <Link to={`/client/jobs/${j.id}/proposals`} className="link">{j.proposals_count}</Link>
                        {j.new_proposals > 0 && <span className="ml-2 rounded-full bg-accent-500 px-2 py-0.5 text-xs text-white">{j.new_proposals} new</span>}
                      </td>
                      <td>{date(j.published_at || j.created_at)}</td>
                      <td className="text-right">
                        <div className="flex justify-end gap-1">
                          {j.contract_id ? <Button to={`/contracts/${j.contract_id}`} size="sm" variant="secondary">Contract</Button> : <Button to={`/client/jobs/${j.id}/proposals`} size="sm" variant="secondary">Proposals</Button>}
                          {['draft', 'open', 'paused'].includes(j.status) && <Button to={`/client/jobs/${j.id}/edit`} size="sm" variant="ghost">Edit</Button>}
                          {j.status === 'draft' && <Button size="sm" variant="ghost" onClick={() => action(j, 'open', 'Publish')}>Publish</Button>}
                          {j.status === 'open' && <Button size="sm" variant="ghost" onClick={() => action(j, 'paused', 'Pause')}>Pause</Button>}
                          {j.status === 'paused' && <Button size="sm" variant="ghost" onClick={() => action(j, 'open', 'Resume')}>Resume</Button>}
                          {['draft', 'open', 'paused'].includes(j.status) && !j.contract_id && <Button size="sm" variant="ghost" onClick={() => action(j, 'closed', 'Close')}>Close</Button>}
                          {!j.contract_id && (j.status === 'draft' || j.proposals_count === 0) && <Button size="sm" variant="ghost" className="text-red-600" onClick={() => remove(j)}>Delete</Button>}
                        </div>
                      </td>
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
