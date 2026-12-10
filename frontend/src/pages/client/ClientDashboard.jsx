import { Link } from 'react-router-dom';
import { Briefcase, FolderKanban, Inbox, FileText, CheckCircle2, Wallet, Clock, PlusCircle, Search, MessageSquare, Users } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { catalogService } from '../../services/catalogService.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import StatCard from '../../components/ui/StatCard.jsx';
import Card from '../../components/ui/Card.jsx';
import Button from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import { TrendChart } from '../../components/common/Charts.jsx';
import ActivityList from '../../components/common/ActivityList.jsx';
import DeadlineList from '../../components/common/DeadlineList.jsx';
import { money, timeAgo } from '../../utils/format.js';

export default function ClientDashboard() {
  const { data, loading, error, reload } = useFetch(() => catalogService.dashboard(), []);
  if (loading && !data) return <PageLoader />;
  if (error) return <div className="card"><ErrorState message={error} onRetry={reload} /></div>;
  const s = data.stats;

  return (
    <>
      <PageHeader title="Client dashboard" subtitle="An overview of your jobs, contracts and spending."
        actions={<Button to="/client/jobs/new" variant="accent" icon={PlusCircle}>Post a job</Button>} />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total jobs posted" value={s.total_jobs} icon={Briefcase} hint={`${s.open_jobs} open`} />
        <StatCard label="Active projects" value={s.active_projects} icon={FolderKanban} tone="blue" />
        <StatCard label="Received proposals" value={s.received_proposals} icon={Inbox} tone="purple" hint={`${s.new_proposals} new`} />
        <StatCard label="Ongoing contracts" value={s.ongoing_contracts} icon={FileText} tone="yellow" />
        <StatCard label="Completed projects" value={s.completed_projects} icon={CheckCircle2} tone="green" />
        <StatCard label="Total amount spent" value={money(s.total_spent)} icon={Wallet} tone="navy" />
        <StatCard label="Pending payments (held)" value={money(s.pending_payments)} icon={Clock} tone="yellow" hint="Awaiting your approval" />
        <StatCard label="Unfunded milestones" value={money(s.unfunded_milestones)} icon={Wallet} tone="red" />
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        {[[PlusCircle, 'Post a Job', '/client/jobs/new'], [Search, 'Find Freelancers', '/freelancers'], [Users, 'View Proposals', '/client/jobs'], [FileText, 'Manage Contracts', '/contracts'], [MessageSquare, 'View Messages', '/messages']].map(([Icon, label, to]) => (
          <Link key={label} to={to} className="card flex items-center gap-3 p-4 text-sm font-medium hover:border-accent-300 hover:text-accent-700"><Icon className="h-5 w-5 text-accent-600" />{label}</Link>
        ))}
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-3">
        <div className="xl:col-span-2"><TrendChart title="Monthly spending" data={data.charts.spending} isMoney /></div>
        <Card title="Upcoming deadlines"><DeadlineList items={data.deadlines} /></Card>
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card title="New proposals" action={<Link to="/client/jobs" className="text-sm link">All jobs</Link>}>
          {data.recentProposals.length ? (
            <ul className="divide-y divide-slate-100">
              {data.recentProposals.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-3">
                  <Link to={`/client/jobs/${p.job_id}/proposals`} className="flex min-w-0 items-center gap-3 hover:opacity-80">
                    <Avatar src={p.avatar_url} name={p.freelancer_name} size="sm" />
                    <div className="min-w-0"><p className="truncate text-sm font-medium">{p.freelancer_name}</p><p className="truncate text-xs text-slate-500">{p.job_title}</p></div>
                  </Link>
                  <div className="text-right"><p className="text-sm font-semibold">{money(p.bid_amount)}</p><p className="text-xs text-slate-400">{timeAgo(p.created_at)}</p><StatusBadge status={p.status} /></div>
                </li>
              ))}
            </ul>
          ) : <EmptyState icon={Inbox} title="No pending proposals" message="Post a job to start receiving proposals." />}
        </Card>
        <Card title="Recent activity"><ActivityList items={data.activity} /></Card>
      </div>
    </>
  );
}
