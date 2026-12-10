import { Link } from 'react-router-dom';
import {
  Wallet, Lock, FileText, Inbox, PlusCircle, Search, Star, CalendarClock, Activity,
} from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { catalogService } from '../../services/catalogService.js';
import Button from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { Kpi, Panel, ErrorBlock, EmptyBlock } from '../../components/app/Blocks.jsx';
import { MonthlyBars, RankedBars, SegmentBar, StatusMix } from '../../components/app/Charts.jsx';
import { PageSkeleton } from '../../components/app/Skeleton.jsx';
import { MONEY, SERIES } from '../../components/app/tokens.js';
import DeadlineList from '../../components/common/DeadlineList.jsx';
import ActivityList from '../../components/common/ActivityList.jsx';
import { compactMoney, money, timeAgo } from '../../utils/format.js';
import { AttentionList, DashboardHeader, Funnel, InsightsPanel, ViewAll } from '../dashboard/DashboardParts.jsx';

export default function ClientDashboard() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch(() => catalogService.dashboard(), []);
  if (loading && !data) return <PageSkeleton kpis={4} />;
  if (error) return <div className="card"><ErrorBlock message={error} onRetry={reload} /></div>;
  const k = data.kpis;
  const c = data.charts;
  const spendTrend = c.spending.map((r) => r.released + r.held);

  return (
    <>
      <DashboardHeader
        name={user.fullName}
        subtitle="Your hiring at a glance: spending, escrow, proposals and the work waiting on you."
        actions={(
          <>
            <Button to="/freelancers" variant="secondary" icon={Search}>Find freelancers</Button>
            <Button to="/client/jobs/new" variant="accent" icon={PlusCircle}>Post a job</Button>
          </>
        )}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 [&>*]:min-w-0">
        <Kpi label="Spent · last 30 days" value={compactMoney(k.spend_30)} delta={k.spend_delta} hint="vs previous 30 days" icon={Wallet} trend={spendTrend} trendColor={SERIES[0]} to="/payments" />
        <Kpi label="Held in escrow" value={compactMoney(k.escrow_held)} hint={`${compactMoney(k.released)} released all-time`} icon={Lock} tone="violet" to="/payments" />
        <Kpi label="Active contracts" value={k.active_contracts} hint={`${k.completed_contracts} completed · ${k.pending_offers} offer${k.pending_offers === 1 ? '' : 's'} pending`} icon={FileText} tone="blue" to="/contracts" />
        <Kpi label="Proposals · last 30 days" value={k.proposals_30} delta={k.proposals_delta} hint={`${k.new_proposals} unread`} icon={Inbox} tone="green" trend={c.hiring.map((r) => r.proposals)} trendColor={SERIES[1]} to="/client/jobs" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 [&>*]:min-w-0 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title="Monthly spending" description={`Last 12 months · ${money(k.total_spent)} spent in total`} action={<ViewAll to="/reports">Spending report</ViewAll>}>
          <MonthlyBars
            data={c.spending}
            stacked
            isMoney
            series={[{ key: 'released', label: 'Released to freelancers', color: MONEY.released.color }, { key: 'held', label: 'Held in escrow', color: MONEY.held.color }]}
            empty="Spending appears here once you fund your first milestone."
          />
        </Panel>
        <AttentionList items={data.attention} emptyText="No milestones to approve, proposals to review or disputes open." />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 [&>*]:min-w-0 lg:grid-cols-2 xl:grid-cols-3">
        <InsightsPanel insights={data.insights} />
        <Panel title="Hiring funnel" description="How your posted jobs progress">
          <Funnel steps={c.funnel} />
        </Panel>
        <Panel title="Where your money is" description="Escrow ledger across all contracts">
          <SegmentBar
            isMoney
            segments={[
              { key: 'released', label: MONEY.released.label, value: c.escrow.released, color: MONEY.released.color },
              { key: 'held', label: MONEY.held.label, value: c.escrow.held, color: MONEY.held.color },
              { key: 'unfunded', label: MONEY.pending.label, value: c.escrow.unfunded, color: MONEY.pending.color },
              { key: 'refunded', label: MONEY.refunded.label, value: c.escrow.refunded, color: MONEY.refunded.color },
            ]}
          />
          <h3 className="mb-3 mt-6 text-sm font-semibold text-ink-800">Contracts by status</h3>
          <StatusMix rows={c.contractsByStatus} />
        </Panel>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 [&>*]:min-w-0 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title="Proposals received vs hires" description="Last 12 months">
          <MonthlyBars
            data={c.hiring}
            series={[{ key: 'proposals', label: 'Proposals received', color: SERIES[1] }, { key: 'hires', label: 'Freelancers hired', color: SERIES[0] }]}
            empty="Post a job to start receiving proposals."
          />
        </Panel>
        <Panel title="Spend by category" description="Funded and released payments">
          <RankedBars rows={c.byCategory} isMoney color={SERIES[0]} empty="No spending yet." />
        </Panel>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 [&>*]:min-w-0 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title="Top freelancers" description="Who you've worked with most, by amount paid" action={<ViewAll to="/contracts">All contracts</ViewAll>} bodyClass="p-0">
          {data.topFreelancers.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs text-ink-500">
                  <tr><th className="px-5 py-2.5 font-medium">Freelancer</th><th className="px-3 py-2.5 font-medium">Rating</th><th className="px-3 py-2.5 text-right font-medium">Contracts</th><th className="px-5 py-2.5 text-right font-medium">Paid</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.topFreelancers.map((f) => (
                    <tr key={f.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3">
                        <Link to={`/freelancers/${f.id}`} className="flex min-w-0 items-center gap-3 hover:opacity-80">
                          <Avatar src={f.avatar_url} name={f.full_name} size="sm" />
                          <span className="min-w-0"><span className="block truncate font-medium text-ink-900">{f.full_name}</span><span className="block truncate text-xs text-ink-500">{f.title}</span></span>
                        </Link>
                      </td>
                      <td className="px-3 py-3"><span className="inline-flex items-center gap-1 tabular-nums"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />{f.rating_avg ? f.rating_avg.toFixed(1) : '—'}</span></td>
                      <td className="px-3 py-3 text-right tabular-nums">{f.contracts}</td>
                      <td className="px-5 py-3 text-right font-semibold tabular-nums">{money(f.paid)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <EmptyBlock compact title="No hires yet" message="Freelancers you hire will be ranked here." action={<Button to="/freelancers" size="sm" variant="secondary">Find freelancers</Button>} />}
        </Panel>
        <Panel title={<span className="inline-flex items-center gap-2"><CalendarClock className="h-4 w-4 text-ink-400" aria-hidden="true" />Upcoming deadlines</span>}>
          <DeadlineList items={data.deadlines} />
        </Panel>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 [&>*]:min-w-0 xl:grid-cols-2">
        <Panel title="Latest proposals" action={<ViewAll to="/client/jobs">All jobs</ViewAll>}>
          {data.recentProposals.length ? (
            <ul className="divide-y divide-slate-100">
              {data.recentProposals.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                  <Link to={`/client/jobs/${p.job_id}/proposals`} className="flex min-w-0 items-center gap-3 hover:opacity-80">
                    <Avatar src={p.avatar_url} name={p.freelancer_name} size="sm" />
                    <div className="min-w-0"><p className="truncate text-sm font-medium">{p.freelancer_name}</p><p className="truncate text-xs text-ink-500">{p.job_title}</p></div>
                  </Link>
                  <div className="shrink-0 text-right"><p className="text-sm font-semibold tabular-nums">{money(p.bid_amount)}</p><p className="text-xs text-ink-400">{timeAgo(p.created_at)}</p><StatusBadge status={p.status} size="sm" /></div>
                </li>
              ))}
            </ul>
          ) : <EmptyBlock compact icon={Inbox} title="No pending proposals" message="Post a job to start receiving proposals." />}
        </Panel>
        <Panel title={<span className="inline-flex items-center gap-2"><Activity className="h-4 w-4 text-ink-400" aria-hidden="true" />Recent activity</span>} action={<ViewAll to="/notifications">All notifications</ViewAll>}>
          <ActivityList items={data.activity} />
        </Panel>
      </div>
    </>
  );
}
