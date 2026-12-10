import { Link } from 'react-router-dom';
import { Users, UserCheck, Briefcase, FileText, CheckCircle2, Receipt, Wallet, TrendingUp, ShieldAlert, BadgeCheck } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { catalogService } from '../../services/catalogService.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import StatCard from '../../components/ui/StatCard.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import { BarsChart, DonutChart, TrendChart } from '../../components/common/Charts.jsx';
import { money, timeAgo, titleCase } from '../../utils/format.js';

export default function AdminDashboard() {
  const { data, loading, error, reload } = useFetch(() => catalogService.dashboard(), []);
  if (loading && !data) return <PageLoader />;
  if (error) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;
  const s = data.stats;

  return (
    <>
      <PageHeader title="Admin dashboard" subtitle="Platform-wide activity, revenue and moderation queues." actions={<Button to="/admin/reports" variant="secondary">Full reports</Button>} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total users" value={s.total_users} icon={Users} hint={`${s.total_clients} clients · ${s.total_freelancers} freelancers`} />
        <StatCard label="Total jobs" value={s.total_jobs} icon={Briefcase} tone="blue" hint={`${s.open_jobs} open`} />
        <StatCard label="Active contracts" value={s.active_contracts} icon={FileText} tone="yellow" />
        <StatCard label="Completed contracts" value={s.completed_contracts} icon={CheckCircle2} tone="green" />
        <StatCard label="Transactions" value={s.total_transactions} icon={Receipt} tone="purple" />
        <StatCard label="Transaction volume" value={money(s.transaction_volume)} icon={Wallet} tone="navy" />
        <StatCard label="Platform revenue" value={money(s.platform_revenue)} icon={TrendingUp} tone="green" />
        <StatCard label="Open disputes" value={s.open_disputes} icon={ShieldAlert} tone="red" hint={<Link to="/admin/disputes" className="link">Review</Link>} />
      </div>
      {s.pending_verifications > 0 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <span><BadgeCheck className="mr-1 inline h-4 w-4" />{s.pending_verifications} verification request{s.pending_verifications > 1 ? 's' : ''} waiting for review.</span>
          <Button to="/admin/verifications" size="sm" variant="secondary" icon={UserCheck}>Review</Button>
        </div>
      )}
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <TrendChart title="Platform revenue (fees)" data={data.charts.revenue} isMoney />
        <BarsChart title="New registrations" data={data.charts.registrations} />
        <BarsChart title="Jobs posted" data={data.charts.jobsPosted} color="#16a34a" />
        <DonutChart title="Jobs by category" data={data.charts.categories} />
      </div>
      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card title="Recent payments" action={<Link to="/admin/payments" className="text-sm link">All payments</Link>}>
          {data.recentPayments.length ? (
            <ul className="divide-y divide-slate-100">
              {data.recentPayments.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0"><p className="font-medium">{p.receipt_number}</p><p className="truncate text-xs text-slate-500">{p.client_name} → {p.freelancer_name} · {timeAgo(p.created_at)}</p></div>
                  <div className="text-right"><p className="font-semibold">{money(p.amount)}</p><StatusBadge status={p.status} /></div>
                </li>
              ))}
            </ul>
          ) : <EmptyState title="No payments yet" />}
        </Card>
        <Card title="Recent activity" action={<Link to="/admin/logs" className="text-sm link">Activity logs</Link>}>
          {data.recentLogs.length ? (
            <ul className="divide-y divide-slate-100">
              {data.recentLogs.map((l) => (
                <li key={l.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                  <div className="min-w-0"><p className="font-medium">{titleCase(l.action.replace(/\./g, ' '))}</p><p className="text-xs text-slate-500">{l.full_name || 'System'}{l.entity_type ? ` · ${l.entity_type} #${l.entity_id}` : ''}</p></div>
                  <span className="shrink-0 text-xs text-slate-400">{timeAgo(l.created_at)}</span>
                </li>
              ))}
            </ul>
          ) : <EmptyState title="No activity yet" />}
        </Card>
      </div>
    </>
  );
}
