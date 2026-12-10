import { Link } from 'react-router-dom';
import { FileText } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { contractService } from '../../services/contractService.js';
import { useAuth } from '../../context/AuthContext.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Tabs from '../../components/ui/Tabs.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import { date, money } from '../../utils/format.js';

const TABS = [['', 'All'], ['pending', 'Pending'], ['active', 'Active'], ['disputed', 'Disputed'], ['completed', 'Completed'], ['cancelled', 'Cancelled']];

export default function Contracts() {
  const { user } = useAuth();
  const [params, setParams] = useQueryParams();
  const { data, meta, loading, error, reload } = useFetch(() => contractService.list({ ...params, limit: 10 }), [JSON.stringify(params)]);
  const isClient = user.role === 'client';

  return (
    <>
      <PageHeader title="Contracts" subtitle="Milestones, payments and deliverables for every hire." />
      <Tabs tabs={TABS.map(([value, label]) => ({ value, label }))} value={params.status || ''} onChange={(v) => setParams({ status: v })} />
      <div className="card overflow-hidden">
        {loading && !data ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? (
          <EmptyState icon={FileText} title="No contracts here" message={isClient ? 'Accept a proposal to create a contract.' : 'Contracts appear when a client accepts your proposal.'} />
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
              {data.map((c) => {
                const pct = c.milestone_count ? Math.round((c.milestones_released / c.milestone_count) * 100) : 0;
                return (
                  <li key={c.id}>
                    <Link to={`/contracts/${c.id}`} className="flex flex-col gap-3 p-5 hover:bg-slate-50 md:flex-row md:items-center md:justify-between">
                      <div className="flex min-w-0 items-center gap-3">
                        <Avatar src={isClient ? c.freelancer_avatar : c.client_avatar} name={isClient ? c.freelancer_name : c.client_name} />
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">{c.title}</p>
                          <p className="text-xs text-slate-500">{c.contract_number} · {isClient ? `Freelancer: ${c.freelancer_name}` : `Client: ${c.client_name}`} · Started {date(c.start_date)}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-6">
                        <div className="w-36">
                          <div className="flex justify-between text-xs text-slate-500"><span>{c.milestones_released}/{c.milestone_count} milestones</span><span>{pct}%</span></div>
                          <div className="mt-1 h-1.5 rounded-full bg-slate-100"><div className="h-1.5 rounded-full bg-accent-500" style={{ width: `${pct}%` }} /></div>
                        </div>
                        <div className="text-right">
                          <p className="font-semibold">{money(c.agreed_amount)}</p>
                          {Number(c.amount_held) > 0 && <p className="text-xs text-violet-600">{money(c.amount_held)} held</p>}
                        </div>
                        <StatusBadge status={c.status} />
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
            <Pagination meta={meta} onChange={(p) => setParams({ page: p }, { keepPage: true })} />
          </>
        )}
      </div>
    </>
  );
}
