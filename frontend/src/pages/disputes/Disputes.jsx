import { useNavigate } from 'react-router-dom';
import { Flag, Gavel, Paperclip, ShieldCheck } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { disputeService } from '../../services/adminService.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Button from '../../components/ui/Button.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import DataTable from '../../components/app/DataTable.jsx';
import { AppHeader, EmptyBlock, Kpi } from '../../components/app/Blocks.jsx';
import { SearchBox, StatusTabs } from '../../components/app/Filters.jsx';
import { date, money, timeAgo, titleCase } from '../../utils/format.js';

const TABS = [
  ['', 'All'], ['active', 'Active'], ['open', 'Open'], ['under_review', 'Under review'], ['awaiting_response', 'Awaiting response'], ['resolved', 'Resolved'], ['rejected', 'Rejected'],
];

export default function Disputes() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const isAdmin = user.role === 'admin';
  const [params, setParams] = useQueryParams();
  const page = Number(params.page) || 1;
  const { data, meta, loading, error, reload } = useFetch(
    () => disputeService.list({ status: params.status || undefined, q: params.q || undefined, page, limit: 12 }),
    [params.status, params.q, page],
  );
  const base = isAdmin ? '/admin/disputes' : '/disputes';
  const counts = meta?.counts;

  const columns = [
    {
      key: 'reason', header: 'Dispute',
      render: (d) => (
        <div className="min-w-[220px] max-w-sm whitespace-normal">
          <p className="font-medium text-slate-900">{d.reason}</p>
          <p className="text-xs text-slate-500">#{d.id} · {d.contract_number} · {d.contract_title}</p>
        </div>
      ),
    },
    {
      key: 'milestone', header: 'At stake', hideBelow: 'md',
      render: (d) => (
        <div className="min-w-[140px]">
          <p className="text-slate-800">{d.milestone_title || 'Whole contract'}</p>
          <p className="text-xs text-slate-500">{d.held_amount ? <span className="font-medium text-violet-700">{money(d.held_amount)} held</span> : d.milestone_amount ? money(d.milestone_amount) : '—'}</p>
        </div>
      ),
    },
    {
      key: 'parties', header: 'Raised by', hideBelow: 'lg',
      render: (d) => (
        <div className="flex items-center gap-2">
          <Avatar src={d.raised_by_avatar} name={d.raised_by_name} size="xs" />
          <span><span className="block">{d.raised_by_id === user.id || d.raised_by === user.id ? 'You' : d.raised_by_name}</span><span className="text-xs text-slate-500">vs {d.against_name}</span></span>
        </div>
      ),
    },
    {
      key: 'status', header: 'Status',
      render: (d) => (
        <div>
          <StatusBadge status={d.status} />
          {d.resolution && <p className="mt-0.5 text-xs text-slate-500">{titleCase(d.resolution)}</p>}
        </div>
      ),
    },
    { key: 'evidence', header: 'Evidence', align: 'right', hideBelow: 'sm', render: (d) => <span className="inline-flex items-center gap-1 text-slate-600"><Paperclip className="h-3.5 w-3.5" />{d.evidence_count}</span> },
    { key: 'updated', header: 'Updated', hideBelow: 'md', render: (d) => <span title={date(d.updated_at)}>{timeAgo(d.updated_at || d.created_at)}</span> },
  ];

  return (
    <>
      <AppHeader title="Disputes"
        subtitle={isAdmin ? 'Review evidence from both parties, then release, refund or close.' : 'Disagreements about milestones, decided by a platform administrator. Raise one from a contract page.'}
        actions={!isAdmin && <Button variant="secondary" icon={Flag} to="/disputes/new">Raise a dispute</Button>} />

      {counts && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <Kpi label="Active" value={counts.active || 0} hint="Open, in review or waiting" icon={Gavel} tone="rose" />
          <Kpi label="Awaiting response" value={counts.awaiting_response || 0} hint={isAdmin ? 'Waiting on a party' : 'The admin needs information'} tone="amber" />
          <Kpi label="Resolved" value={counts.resolved || 0} hint="Decision made" icon={ShieldCheck} tone="green" />
          <Kpi label="All time" value={counts.all || 0} hint={`${counts.rejected || 0} rejected`} tone="slate" />
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-3">
          <StatusTabs value={params.status || ''} onChange={(v) => setParams({ status: v })}
            tabs={TABS.map(([value, label]) => ({ value, label, count: counts ? (value ? counts[value] || 0 : counts.all) : undefined }))} />
          <SearchBox value={params.q || ''} onChange={(v) => setParams({ q: v })} placeholder="Search reason, contract or person" className="w-full sm:max-w-sm" />
        </div>
        <DataTable columns={columns} rows={data} loading={loading} error={error} onRetry={reload}
          onRowClick={(d) => navigate(`${base}/${d.id}`)}
          rowClass={(d) => (['open', 'awaiting_response'].includes(d.status) ? 'border-l-2 border-l-amber-400' : '')}
          empty={(
            <EmptyBlock icon={Gavel}
              title={params.q || params.status ? 'No disputes match' : 'No disputes'}
              message={params.q || params.status ? 'Try a different status or search.' : isAdmin ? 'When a client or freelancer raises a dispute it appears here.' : 'If something goes wrong on a funded milestone, raise a dispute from the contract page.'}
              action={(params.q || params.status) && <Button size="sm" variant="secondary" onClick={() => setParams({ q: '', status: '' })}>Clear filters</Button>} />
          )} />
        <Pagination meta={meta} onChange={(p) => setParams({ page: p }, { keepPage: true })} />
      </div>
    </>
  );
}
