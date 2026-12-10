import { Link } from 'react-router-dom';
import {
  IndianRupee, Percent, UserPlus, FileText, Briefcase, Lock, Gavel, ShieldCheck, BarChart3, Receipt, ScrollText,
} from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { catalogService } from '../../services/catalogService.js';
import Button from '../../components/ui/Button.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { Kpi, Panel, ErrorBlock, EmptyBlock } from '../../components/app/Blocks.jsx';
import { MonthlyBars, StatusMix, TrendArea } from '../../components/app/Charts.jsx';
import { PageSkeleton } from '../../components/app/Skeleton.jsx';
import { MONEY, SERIES } from '../../components/app/tokens.js';
import { compactMoney, money, timeAgo, titleCase } from '../../utils/format.js';
import { AttentionList, DashboardHeader, Funnel, InsightsPanel, ViewAll } from '../dashboard/DashboardParts.jsx';

export default function AdminDashboard() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch(() => catalogService.dashboard(), []);
  if (loading && !data) return <PageSkeleton kpis={8} />;
  if (error) return <div className="card"><ErrorBlock message={error} onRetry={reload} /></div>;
  const k = data.kpis;
  const c = data.charts;
  const catMax = Math.max(1, ...c.categories.map((r) => r.gmv));
  const catTotal = c.categories.reduce((s, r) => s + r.gmv, 0);

  return (
    <>
      <DashboardHeader
        name={user.fullName}
        subtitle="Platform health: growth, money flow, marketplace conversion and the trust & safety queue."
        actions={<Button to="/admin/reports" variant="secondary" icon={BarChart3}>Full reports</Button>}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 [&>*]:min-w-0">
        <Kpi label="GMV · last 30 days" value={compactMoney(k.gmv_30)} delta={k.gmv_delta} hint="vs previous 30 days" icon={IndianRupee} trend={c.money.map((r) => r.gmv)} trendColor={SERIES[0]} to="/admin/payments" />
        <Kpi label="Fee revenue · last 30 days" value={compactMoney(k.fees_30)} delta={k.fees_delta} hint={`${k.take_rate}% take rate`} icon={Percent} tone="green" trend={c.money.map((r) => r.fees)} trendColor={MONEY.released.color} to="/admin/reports" />
        <Kpi label="New users · last 30 days" value={k.users_30} delta={k.users_delta} hint={`${k.total_users} total · ${k.clients} clients · ${k.freelancers} freelancers`} icon={UserPlus} tone="violet" trend={c.userGrowth.map((r) => r.clients + r.freelancers)} trendColor={SERIES[3]} to="/admin/users" />
        <Kpi label="Active contracts" value={k.active_contracts} hint={`${k.total_contracts} contracts all-time`} icon={FileText} tone="blue" to="/admin/contracts" />
        <Kpi label="Jobs posted · last 30 days" value={k.jobs_30} delta={k.jobs_delta} hint={`${k.open_jobs} open now`} icon={Briefcase} tone="slate" to="/admin/jobs" />
        <Kpi label="Held in escrow" value={compactMoney(k.escrow_held)} hint="Funded, not yet released" icon={Lock} tone="violet" to="/admin/payments" />
        <Kpi label="Open disputes" value={k.open_disputes} hint={k.open_disputes ? 'Review and resolve' : 'Queue is clear'} icon={Gavel} tone="rose" to="/admin/disputes" />
        <Kpi label="Pending verifications" value={k.pending_verifications} hint={k.pending_verifications ? 'Waiting for review' : 'Queue is clear'} icon={ShieldCheck} tone="amber" to="/admin/verifications" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 [&>*]:min-w-0 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title="Gross merchandise value" description={`Funded milestone payments per month · ${money(k.gmv_total)} all-time`} action={<ViewAll to="/admin/payments">Payments</ViewAll>}>
          <MonthlyBars data={c.money} isMoney series={[{ key: 'gmv', label: 'GMV', color: SERIES[0] }]} empty="GMV appears once clients fund milestones." />
        </Panel>
        <AttentionList items={data.attention} emptyTitle="Queues are clear" emptyText="No open disputes or pending verifications." />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 [&>*]:min-w-0 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title="User growth by role" description="New sign-ups per month, last 12 months" action={<ViewAll to="/admin/users">Users</ViewAll>}>
          <MonthlyBars
            data={c.userGrowth}
            stacked
            series={[{ key: 'clients', label: 'Clients', color: SERIES[0] }, { key: 'freelancers', label: 'Freelancers', color: SERIES[1] }]}
            empty="Sign-ups will show here."
          />
        </Panel>
        <Panel title="Platform fee revenue" description={`Fees on released payments · ${money(k.fees_total)} all-time`}>
          <TrendArea data={c.money} dataKey="fees" label="Fee revenue" color={MONEY.released.color} isMoney height={250} empty="Fee revenue starts when the first payment is released." />
        </Panel>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 [&>*]:min-w-0 lg:grid-cols-2 xl:grid-cols-3">
        <InsightsPanel insights={data.insights} />
        <Panel title="Marketplace funnel" description="All non-draft jobs, all time">
          <Funnel steps={c.funnel} />
        </Panel>
        <Panel title="Contracts by status">
          <StatusMix rows={c.contractsByStatus} />
          <h3 className="mb-3 mt-6 text-sm font-semibold text-ink-800">Jobs by status</h3>
          <StatusMix rows={c.jobsByStatus} />
        </Panel>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 [&>*]:min-w-0 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title="Top categories" description="Ranked by GMV, with jobs posted" action={<ViewAll to="/admin/categories">Categories</ViewAll>} bodyClass="p-0">
          {c.categories.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 text-left text-xs text-ink-500">
                  <tr><th className="px-5 py-2.5 font-medium">Category</th><th className="px-3 py-2.5 text-right font-medium">Jobs</th><th className="px-3 py-2.5 text-right font-medium">GMV</th><th className="w-[30%] px-5 py-2.5 font-medium">Share of GMV</th></tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {c.categories.map((r) => (
                    <tr key={r.name}>
                      <td className="px-5 py-2.5 font-medium text-ink-900">{r.name}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{r.jobs}</td>
                      <td className="px-3 py-2.5 text-right font-semibold tabular-nums">{compactMoney(r.gmv)}</td>
                      <td className="px-5 py-2.5">
                        <div className="flex items-center gap-2">
                          <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full" style={{ width: `${(r.gmv / catMax) * 100}%`, background: SERIES[0] }} /></span>
                          <span className="w-9 shrink-0 text-right text-xs tabular-nums text-ink-500">{catTotal ? Math.round((r.gmv / catTotal) * 100) : 0}%</span>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : <EmptyBlock compact title="No categories with jobs yet" />}
        </Panel>
        <Panel title={<span className="inline-flex items-center gap-2"><Receipt className="h-4 w-4 text-ink-400" aria-hidden="true" />Recent payments</span>} action={<ViewAll to="/admin/payments">All</ViewAll>}>
          {data.recentPayments.length ? (
            <ul className="divide-y divide-slate-100">
              {data.recentPayments.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <div className="min-w-0"><p className="truncate font-medium">{p.client_name} → {p.freelancer_name}</p><p className="truncate text-xs text-ink-500">{p.receipt_number} · {timeAgo(p.created_at)}</p></div>
                  <div className="shrink-0 text-right"><p className="font-semibold tabular-nums">{compactMoney(p.amount)}</p><StatusBadge status={p.status} size="sm" /></div>
                </li>
              ))}
            </ul>
          ) : <EmptyBlock compact title="No payments yet" />}
        </Panel>
      </div>

      <div className="mt-6">
        <Panel title={<span className="inline-flex items-center gap-2"><ScrollText className="h-4 w-4 text-ink-400" aria-hidden="true" />Recent platform activity</span>} action={<ViewAll to="/admin/logs">Activity logs</ViewAll>}>
          {data.recentLogs.length ? (
            <ul className="grid gap-x-8 divide-y divide-slate-100 md:grid-cols-2 md:divide-y-0">
              {data.recentLogs.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 py-2.5 text-sm md:border-b md:border-slate-100">
                  <div className="min-w-0"><p className="truncate font-medium">{titleCase(l.action.replace(/\./g, ' '))}</p><p className="truncate text-xs text-ink-500">{l.full_name || 'System'}{l.entity_type ? ` · ${l.entity_type} #${l.entity_id}` : ''}</p></div>
                  <span className="shrink-0 text-xs text-ink-400">{timeAgo(l.created_at)}</span>
                </li>
              ))}
            </ul>
          ) : <EmptyBlock compact title="No activity yet" />}
        </Panel>
      </div>
      <p className="mt-6 text-center text-xs text-ink-400">Figures are computed live from the database. <Link to="/admin/reports" className="underline hover:text-ink-600">Open full reports</Link> for date ranges and CSV export.</p>
    </>
  );
}
