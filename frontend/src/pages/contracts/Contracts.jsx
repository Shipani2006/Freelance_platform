import { Link } from 'react-router-dom';
import { CalendarClock, FileText, AlertTriangle, ArrowRight, Search } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { contractService } from '../../services/contractService.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Button from '../../components/ui/Button.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { AppHeader, EmptyBlock, ErrorBlock } from '../../components/app/Blocks.jsx';
import { FilterBar, FilterSelect, SearchBox, StatusTabs } from '../../components/app/Filters.jsx';
import { SkeletonRows } from '../../components/app/Skeleton.jsx';
import { SegmentBar } from '../../components/app/Charts.jsx';
import { MONEY } from '../../components/app/tokens.js';
import { date, money } from '../../utils/format.js';

const STATUSES = [['', 'All'], ['pending', 'Offers'], ['active', 'Active'], ['disputed', 'Disputed'], ['completed', 'Completed'], ['cancelled', 'Cancelled']];
const SORTS = [
  { value: 'recent', label: 'Needs attention first' },
  { value: 'due', label: 'Next due date' },
  { value: 'newest', label: 'Newest first' },
  { value: 'oldest', label: 'Oldest first' },
  { value: 'amount_high', label: 'Highest value' },
  { value: 'amount_low', label: 'Lowest value' },
];

/** What the viewer should do next on this contract (null when nothing is waiting on them). */
export function nextAction(c, role) {
  if (Number(c.open_disputes) > 0) return { tone: 'rose', text: 'Dispute open' };
  if (c.status === 'pending') return role === 'freelancer' ? { tone: 'amber', text: 'Accept or decline offer' } : role === 'client' ? { tone: 'slate', text: 'Waiting for freelancer to accept' } : null;
  if (c.status === 'completed') return role !== 'admin' && !Number(c.my_reviews) ? { tone: 'amber', text: 'Leave a review' } : null;
  if (c.status !== 'active') return null;
  if (role === 'client') {
    if (Number(c.milestones_submitted)) return { tone: 'amber', text: `Review ${c.milestones_submitted} submission${c.milestones_submitted > 1 ? 's' : ''}` };
    if (Number(c.milestones_unfunded)) return { tone: 'amber', text: `Fund "${c.next_milestone}"` };
    if (!Number(c.milestone_count)) return { tone: 'amber', text: 'Add the first milestone' };
    if (Number(c.amount_allocated) < Number(c.agreed_amount) - 0.01 && Number(c.milestones_released) === Number(c.milestone_count)) return { tone: 'slate', text: 'Add the next milestone' };
  }
  if (role === 'freelancer') {
    if (Number(c.milestones_revision)) return { tone: 'amber', text: 'Revision requested' };
    if (Number(c.milestones_funded)) return { tone: 'violet', text: 'Funded: start work' };
    if (Number(c.milestones_submitted)) return { tone: 'slate', text: 'Waiting for client review' };
    if (Number(c.milestones_unfunded)) return { tone: 'slate', text: 'Waiting for funding' };
  }
  return null;
}

const HINT = {
  rose: 'bg-rose-50 text-rose-700 ring-rose-200', amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  violet: 'bg-violet-50 text-violet-700 ring-violet-200', slate: 'bg-slate-100 text-slate-600 ring-slate-200',
};

export function moneySegments(c) {
  const released = Number(c.amount_released);
  const held = Number(c.amount_held);
  const refunded = Number(c.amount_refunded || 0);
  return [
    { key: 'released', label: MONEY.released.label, value: released, color: MONEY.released.color },
    { key: 'held', label: MONEY.held.label, value: held, color: MONEY.held.color },
    { key: 'pending', label: MONEY.pending.label, value: Math.max(0, Number(c.agreed_amount) - released - held - refunded), color: MONEY.pending.color },
    { key: 'refunded', label: MONEY.refunded.label, value: refunded, color: MONEY.refunded.color },
  ];
}

function ContractRow({ c, role }) {
  const asClient = role === 'client';
  const otherName = asClient ? c.freelancer_name : c.client_name;
  const action = nextAction(c, role);
  const today = new Date().toISOString().slice(0, 10);
  const overdue = c.next_due && c.next_due < today && ['active', 'disputed'].includes(c.status);
  const pct = Number(c.agreed_amount) ? Math.round((Number(c.amount_released) / Number(c.agreed_amount)) * 100) : 0;
  return (
    <li>
      <Link to={`/contracts/${c.id}`} className="group grid gap-4 px-5 py-4 transition hover:bg-slate-50 focus-visible:bg-slate-50 focus-visible:outline-none md:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_auto] md:items-center">
        <div className="flex min-w-0 items-start gap-3">
          {role === 'admin' ? (
            <span className="flex -space-x-2"><Avatar src={c.client_avatar} name={c.client_name} size="sm" /><Avatar src={c.freelancer_avatar} name={c.freelancer_name} size="sm" /></span>
          ) : <Avatar src={asClient ? c.freelancer_avatar : c.client_avatar} name={otherName} size="sm" />}
          <div className="min-w-0">
            <p className="truncate font-semibold text-slate-900 group-hover:text-navy-700">{c.title}</p>
            <p className="truncate text-xs text-slate-500">
              {role === 'admin' ? `${c.client_name} → ${c.freelancer_name}` : `${asClient ? 'Freelancer' : 'Client'}: ${otherName}`} · {c.contract_number}
            </p>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <StatusBadge status={c.status} />
              {action && <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset ${HINT[action.tone]}`}>{action.tone === 'rose' && <AlertTriangle className="h-3 w-3" />}{action.text}</span>}
            </div>
          </div>
        </div>
        <div className="min-w-0">
          <div className="mb-1.5 flex items-baseline justify-between gap-2 text-xs text-slate-500">
            <span>{c.milestones_released}/{c.milestone_count} milestones released</span>
            <span className="font-semibold tabular-nums text-slate-700">{pct}% paid</span>
          </div>
          <SegmentBar segments={moneySegments(c)} isMoney showLegend={false} height="h-2" />
          <p className={`mt-1.5 flex items-center gap-1 text-xs ${overdue ? 'font-semibold text-rose-600' : 'text-slate-500'}`}>
            <CalendarClock className="h-3.5 w-3.5" />
            {c.status === 'completed' ? `Completed ${date(c.completed_at)}` : c.next_due ? `${overdue ? 'Overdue' : 'Next due'} ${date(c.next_due)}${c.next_milestone ? ` · ${c.next_milestone}` : ''}` : c.next_milestone ? `Next: ${c.next_milestone}` : `Ends ${date(c.expected_end_date)}`}
          </p>
        </div>
        <div className="flex items-center justify-between gap-4 md:justify-end">
          <div className="text-left md:text-right">
            <p className="font-semibold tabular-nums text-slate-900">{money(c.agreed_amount)}</p>
            {Number(c.amount_held) > 0 ? <p className="text-xs tabular-nums text-violet-700">{money(c.amount_held)} held</p> : <p className="text-xs text-slate-400">Started {date(c.start_date)}</p>}
          </div>
          <ArrowRight className="h-4 w-4 text-slate-300 group-hover:text-navy-600" />
        </div>
      </Link>
    </li>
  );
}

export default function Contracts() {
  const { user } = useAuth();
  const [params, setParams, clear] = useQueryParams({ sort: 'recent' });
  const { data, meta, loading, error, reload } = useFetch(() => contractService.list({ ...params, limit: 10 }), [JSON.stringify(params)]);
  const role = user.role;
  const counts = meta?.counts || {};
  const filtered = Boolean(params.q || params.status);

  return (
    <>
      <AppHeader
        title={role === 'admin' ? 'All contracts' : 'Contracts'}
        subtitle={role === 'admin' ? 'Every contract on the platform, with escrow balances and open disputes.' : 'Milestones, escrow balances and next steps for every hire.'}
        actions={role === 'client' && <Button to="/client/jobs" variant="secondary" icon={FileText}>Review proposals</Button>}
      />
      <StatusTabs className="mb-4" value={params.status || ''} onChange={(v) => setParams({ status: v })}
        tabs={STATUSES.map(([value, label]) => ({ value, label, count: meta ? (value ? counts[value] || 0 : counts.all || 0) : undefined }))} />
      <div className="card overflow-hidden">
        <FilterBar right={<FilterSelect label="Sort contracts" value={params.sort} onChange={(v) => setParams({ sort: v })} options={SORTS} />}>
          <SearchBox value={params.q || ''} onChange={(v) => setParams({ q: v })} placeholder={role === 'admin' ? 'Search title, number or person' : 'Search by title, number or name'} />
        </FilterBar>
        {loading && !data ? <SkeletonRows rows={5} avatar /> : error ? <ErrorBlock message={error} onRetry={reload} /> : !data?.length ? (
          filtered ? (
            <EmptyBlock icon={Search} title="No contracts match" message="Try another search or status." action={<Button variant="secondary" size="sm" onClick={clear}>Clear filters</Button>} />
          ) : (
            <EmptyBlock icon={FileText} title="No contracts yet"
              message={role === 'client' ? 'Accept a proposal on one of your jobs and the contract will appear here.' : role === 'freelancer' ? 'When a client accepts your proposal, the contract offer shows up here.' : 'Contracts appear once clients hire freelancers.'}
              action={role === 'client' ? <Button to="/client/jobs">Go to my jobs</Button> : role === 'freelancer' ? <Button to="/jobs">Find jobs</Button> : null} />
          )
        ) : (
          <div className={loading ? 'opacity-60 transition-opacity' : ''}>
            <ul className="divide-y divide-slate-100">{data.map((c) => <ContractRow key={c.id} c={c} role={role} />)}</ul>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 px-5 py-2 text-xs text-slate-500">
              {['released', 'held', 'pending', 'refunded'].map((k) => <span key={k} className="inline-flex items-center gap-1.5"><span className="h-2 w-2 rounded-sm" style={{ background: MONEY[k].color }} />{MONEY[k].label}</span>)}
            </div>
            <Pagination meta={meta} onChange={(p) => setParams({ page: p }, { keepPage: true })} />
          </div>
        )}
      </div>
    </>
  );
}
