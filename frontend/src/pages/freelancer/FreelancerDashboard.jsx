import { Link } from 'react-router-dom';
import { Send, Hourglass, CheckCircle2, FileText, Trophy, Wallet, Clock, Star, Search, Upload, CreditCard, TrendingUp, Bell } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { catalogService } from '../../services/catalogService.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import StatCard from '../../components/ui/StatCard.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import { TrendChart } from '../../components/common/Charts.jsx';
import ActivityList from '../../components/common/ActivityList.jsx';
import DeadlineList from '../../components/common/DeadlineList.jsx';
import { budgetLabel, money, timeAgo } from '../../utils/format.js';

export default function FreelancerDashboard() {
  const { data, loading, error, reload } = useFetch(() => catalogService.dashboard(), []);
  if (loading && !data) return <PageLoader />;
  if (error) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;
  const s = data.stats;

  return (
    <>
      <PageHeader title="Freelancer dashboard" subtitle="Track proposals, contracts and earnings." actions={<Button to="/jobs" variant="accent" icon={Search}>Find jobs</Button>} />
      {s.offers_waiting > 0 && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-accent-200 bg-accent-50 p-4 text-sm text-accent-800">
          <span><Bell className="mr-1 inline h-4 w-4" />You have {s.offers_waiting} contract offer{s.offers_waiting > 1 ? 's' : ''} waiting for your acceptance.</span>
          <Button to="/contracts?status=pending" size="sm" variant="accent">Review offers</Button>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Proposals submitted" value={s.total_proposals} icon={Send} hint={`${s.success_rate}% success rate`} />
        <StatCard label="Pending proposals" value={s.pending_proposals} icon={Hourglass} tone="yellow" />
        <StatCard label="Accepted proposals" value={s.accepted_proposals} icon={CheckCircle2} tone="green" />
        <StatCard label="Active contracts" value={s.active_contracts} icon={FileText} tone="blue" />
        <StatCard label="Completed projects" value={s.completed_projects} icon={Trophy} tone="purple" />
        <StatCard label="Total earnings" value={money(s.total_earnings)} icon={Wallet} tone="green" hint="After platform fees" />
        <StatCard label="Pending payments" value={money(s.pending_payments)} icon={Clock} tone="yellow" hint="Funded, awaiting approval" />
        <StatCard label="Average rating" value={Number(s.avg_rating || 0).toFixed(2)} icon={Star} tone="yellow" hint={`${s.rating_count} review${s.rating_count === 1 ? '' : 's'}`} />
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {[[Search, 'Find Jobs', '/jobs'], [Send, 'My Proposals', '/freelancer/proposals'], [FileText, 'View Contracts', '/contracts'], [Upload, 'Submit Deliverables', '/contracts?status=active'], [CreditCard, 'View Earnings', '/payments']].map(([Icon, label, to]) => (
          <Link key={label} to={to} className="card flex items-center gap-3 p-4 text-sm font-medium hover:border-accent-300 hover:text-accent-700"><Icon className="h-5 w-5 text-accent-600" />{label}</Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2"><TrendChart title="Monthly earnings" data={data.charts.earnings} isMoney /></div>
        <Card title="Upcoming deadlines"><DeadlineList items={data.deadlines} /></Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card title="Recommended jobs for your skills" action={<Link to="/jobs" className="text-sm link">Browse all</Link>}>
          {data.recommended.length ? (
            <ul className="divide-y divide-slate-100">
              {data.recommended.map((j) => (
                <li key={j.id} className="flex items-center justify-between gap-3 py-3">
                  <Link to={`/jobs/${j.id}`} className="min-w-0 hover:opacity-80"><p className="truncate text-sm font-medium">{j.title}</p><p className="text-xs text-slate-500">{budgetLabel(j)} · {timeAgo(j.created_at)}</p></Link>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-accent-50 px-2 py-0.5 text-xs text-accent-700"><TrendingUp className="h-3 w-3" />{j.matches} skill match</span>
                </li>
              ))}
            </ul>
          ) : <EmptyState title="No matches yet" message="Add skills to your profile to get job recommendations." action={<Button to="/freelancer/profile/edit" variant="secondary">Edit skills</Button>} />}
        </Card>
        <Card title="Recent activity"><ActivityList items={data.activity} /></Card>
      </div>
    </>
  );
}
