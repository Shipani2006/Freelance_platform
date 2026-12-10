import { Link } from 'react-router-dom';
import { Gavel } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { disputeService } from '../../services/adminService.js';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Tabs from '../../components/ui/Tabs.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import { date, money, titleCase } from '../../utils/format.js';

export default function Disputes() {
  const { user } = useAuth();
  const isAdmin = user.role === 'admin';
  const [params, setParams] = useQueryParams();
  const { data, meta, loading, error, reload } = useFetch(() => disputeService.list({ ...params, limit: 10 }), [JSON.stringify(params)]);
  const base = isAdmin ? '/admin/disputes' : '/disputes';

  return (
    <>
      <PageHeader title="Disputes" subtitle={isAdmin ? 'Review evidence from both parties and decide on release or refund.' : 'Disagreements about milestones, reviewed by a platform administrator. Raise one from a contract page.'} />
      <Tabs tabs={[['', 'All'], ['active', 'Active'], ['open', 'Open'], ['under_review', 'Under review'], ['awaiting_response', 'Awaiting response'], ['resolved', 'Resolved'], ['rejected', 'Rejected']].map(([value, label]) => ({ value, label }))}
        value={params.status || ''} onChange={(v) => setParams({ status: v })} />
      <div className="card overflow-hidden">
        {loading && !data ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? (
          <EmptyState icon={Gavel} title="No disputes" message="Nothing here." />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead><tr><th>#</th><th>Reason</th><th>Contract / milestone</th><th>Raised by</th><th>Status</th><th>Opened</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {data.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-50">
                      <td>{d.id}</td>
                      <td><Link to={`${base}/${d.id}`} className="font-medium hover:underline">{d.reason}</Link></td>
                      <td className="max-w-xs"><span className="block truncate">{d.contract_title}</span><span className="text-xs text-slate-500">{d.milestone_title ? `${d.milestone_title} · ${money(d.milestone_amount)}` : 'Whole contract'}</span></td>
                      <td>{d.raised_by_name}<span className="block text-xs text-slate-500">vs {d.against_name}</span></td>
                      <td><StatusBadge status={d.status} />{d.resolution && <span className="block text-xs text-slate-500">{titleCase(d.resolution)}</span>}</td>
                      <td>{date(d.created_at)}</td>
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
