import { Link } from 'react-router-dom';
import {
  Wallet, Lock, Target, Star, Search, Send, CheckCircle2, Circle, CalendarClock, Activity, Sparkles,
} from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { catalogService } from '../../services/catalogService.js';
import Button from '../../components/ui/Button.jsx';
import { Kpi, Panel, ErrorBlock, EmptyBlock, Ring } from '../../components/app/Blocks.jsx';
import { MonthlyBars, RankedBars, RatingBars, SegmentBar, StatusMix } from '../../components/app/Charts.jsx';
import { PageSkeleton } from '../../components/app/Skeleton.jsx';
import { MONEY, SERIES } from '../../components/app/tokens.js';
import DeadlineList from '../../components/common/DeadlineList.jsx';
import ActivityList from '../../components/common/ActivityList.jsx';
import { budgetLabel, compactMoney, money, timeAgo } from '../../utils/format.js';
import { AttentionList, DashboardHeader, InsightsPanel, ViewAll } from '../dashboard/DashboardParts.jsx';

function ProfileStrength({ profile }) {
  const { completeness, checklist } = profile;
  const color = completeness >= 90 ? '#16a34a' : completeness >= 60 ? '#d97706' : '#be123c';
  return (
    <Panel title="Profile strength" description="Complete profiles rank higher in search" action={<ViewAll to="/freelancer/profile/edit">Edit profile</ViewAll>}>
      <div className="flex items-center gap-5">
        <Ring value={completeness} color={color} />
        <p className="text-sm text-ink-600">
          {completeness === 100
            ? 'Your profile is complete. Keep your portfolio fresh to stay on top.'
            : `${checklist.filter((c) => !c.done).length} step${checklist.filter((c) => !c.done).length === 1 ? '' : 's'} left to a complete profile.`}
        </p>
      </div>
      <ul className="mt-4 grid grid-cols-1 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-2">
        {checklist.map((c) => (
          <li key={c.key} className={`flex items-center gap-2 ${c.done ? 'text-ink-500' : 'font-medium text-ink-800'}`}>
            {c.done ? <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden="true" /> : <Circle className="h-4 w-4 shrink-0 text-ink-300" aria-hidden="true" />}
            <span className={c.done ? 'line-through decoration-ink-300' : ''}>{c.label}</span>
            <span className="sr-only">{c.done ? '(done)' : '(to do)'}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

function RatingsPanel({ ratings }) {
  const max = Math.max(1, ...ratings.stars.map((s) => s.value));
  return (
    <Panel title="Ratings breakdown" description={ratings.count ? `${ratings.count} review${ratings.count === 1 ? '' : 's'} from clients` : 'No reviews yet'} action={<ViewAll to="/freelancer/reviews">Reviews</ViewAll>}>
      {ratings.count ? (
        <>
          <div className="mb-4 flex items-end gap-3">
            <p className="font-display text-4xl font-bold tabular-nums text-ink-900">{ratings.average.toFixed(2)}</p>
            <div className="pb-1">
              <div className="flex" aria-hidden="true">{[1, 2, 3, 4, 5].map((i) => <Star key={i} className={`h-4 w-4 ${i <= Math.round(ratings.average) ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`} />)}</div>
              <p className="text-xs text-ink-500">average overall rating</p>
            </div>
          </div>
          <ul className="mb-5 space-y-1.5" aria-label="Star distribution">
            {ratings.stars.map((s) => (
              <li key={s.stars} className="flex items-center gap-2 text-xs">
                <span className="w-6 shrink-0 tabular-nums text-ink-500">{s.name}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full bg-amber-400" style={{ width: `${(s.value / max) * 100}%` }} /></span>
                <span className="w-5 shrink-0 text-right tabular-nums text-ink-700">{s.value}</span>
              </li>
            ))}
          </ul>
          <RatingBars items={ratings.categories} />
        </>
      ) : <EmptyBlock compact icon={Star} title="No reviews yet" message="Complete a contract to receive your first rating." />}
    </Panel>
  );
}

export default function FreelancerDashboard() {
  const { user } = useAuth();
  const { data, loading, error, reload } = useFetch(() => catalogService.dashboard(), []);
  if (loading && !data) return <PageSkeleton kpis={4} />;
  if (error) return <div className="card"><ErrorBlock message={error} onRetry={reload} /></div>;
  const k = data.kpis;
  const c = data.charts;
  const pending = k.held + k.release_pending;

  return (
    <>
      <DashboardHeader
        name={user.fullName}
        subtitle="Your freelance business at a glance: earnings, proposals, reputation and deadlines."
        actions={(
          <>
            <Button to="/freelancer/proposals" variant="secondary" icon={Send}>My proposals</Button>
            <Button to="/jobs" variant="accent" icon={Search}>Find jobs</Button>
          </>
        )}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4 [&>*]:min-w-0">
        <Kpi label="Earned · last 30 days" value={compactMoney(k.earned_30)} delta={k.earned_delta} hint="vs previous 30 days" icon={Wallet} tone="green" trend={c.earnings.map((r) => r.released)} trendColor={MONEY.released.color} to="/payments" />
        <Kpi label="Pending payouts" value={compactMoney(pending)} hint={`${compactMoney(k.total_earned)} earned all-time`} icon={Lock} tone="violet" to="/payments" />
        <Kpi label="Proposal win rate" value={`${k.win_rate}%`} hint={`${k.proposals_won} of ${k.proposals_total} won · market avg ${k.platform_win_rate}%`} icon={Target} tone="blue" trend={c.proposals.map((r) => r.won)} trendColor={SERIES[0]} to="/freelancer/proposals" />
        <Kpi label="Average rating" value={k.rating_avg ? k.rating_avg.toFixed(2) : '—'} hint={`${k.rating_count} review${k.rating_count === 1 ? '' : 's'} · ${k.completed_contracts} completed`} icon={Star} tone="amber" to="/freelancer/reviews" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 [&>*]:min-w-0 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title="Monthly earnings" description={`Last 12 months · net of platform fees · ${money(k.total_earned)} released in total`} action={<ViewAll to="/payments">Earnings</ViewAll>}>
          <MonthlyBars
            data={c.earnings}
            stacked
            isMoney
            series={[{ key: 'released', label: 'Paid out', color: MONEY.released.color }, { key: 'held', label: 'Funded, in escrow', color: MONEY.held.color }]}
            empty="Earnings appear here once a client funds your first milestone."
          />
        </Panel>
        <AttentionList items={data.attention} emptyText="No offers, revisions or close deadlines waiting." />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 [&>*]:min-w-0 lg:grid-cols-2 xl:grid-cols-3">
        <InsightsPanel insights={data.insights} />
        <Panel title="Earnings pipeline" description="Where your money is right now">
          <SegmentBar
            isMoney
            segments={[
              { key: 'released', label: 'Paid out', value: c.earningsSplit.released, color: MONEY.released.color },
              { key: 'held', label: MONEY.held.label, value: c.earningsSplit.held, color: MONEY.held.color },
              { key: 'release_pending', label: 'Release pending', value: c.earningsSplit.release_pending, color: SERIES[0] },
              { key: 'unfunded', label: MONEY.pending.label, value: c.earningsSplit.unfunded, color: MONEY.pending.color },
            ]}
          />
          <h3 className="mb-3 mt-6 text-sm font-semibold text-ink-800">Proposals by status</h3>
          <StatusMix rows={c.proposalStatus} />
        </Panel>
        <ProfileStrength profile={data.profile} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 [&>*]:min-w-0 xl:grid-cols-3">
        <Panel className="xl:col-span-2" title="Proposals sent vs won" description="Last 12 months">
          <MonthlyBars
            data={c.proposals}
            series={[{ key: 'sent', label: 'Sent', color: SERIES[1] }, { key: 'won', label: 'Won', color: SERIES[0] }]}
            empty="Send your first proposal to see your win rate over time."
          />
        </Panel>
        <RatingsPanel ratings={data.ratings} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 [&>*]:min-w-0 lg:grid-cols-2 xl:grid-cols-3">
        <Panel title={<span className="inline-flex items-center gap-2"><Sparkles className="h-4 w-4 text-accent-600" aria-hidden="true" />Jobs matching your skills</span>} action={<ViewAll to="/jobs">Browse</ViewAll>}>
          {data.recommended.length ? (
            <ul className="divide-y divide-slate-100">
              {data.recommended.map((j) => (
                <li key={j.id} className="flex items-center justify-between gap-3 py-3">
                  <Link to={`/jobs/${j.id}`} className="min-w-0 hover:opacity-80"><p className="truncate text-sm font-medium">{j.title}</p><p className="text-xs text-ink-500">{budgetLabel(j)} · {timeAgo(j.created_at)}</p></Link>
                  <span className="shrink-0 rounded-full bg-accent-50 px-2 py-0.5 text-xs font-medium text-accent-700">{j.matches} skill{j.matches === 1 ? '' : 's'}</span>
                </li>
              ))}
            </ul>
          ) : <EmptyBlock compact title="No matches yet" message="Add skills to your profile to get job recommendations." action={<Button to="/freelancer/profile/edit" size="sm" variant="secondary">Edit skills</Button>} />}
        </Panel>
        <Panel title={<span className="inline-flex items-center gap-2"><CalendarClock className="h-4 w-4 text-ink-400" aria-hidden="true" />Upcoming deadlines</span>} action={<ViewAll to="/contracts">Contracts</ViewAll>}>
          <DeadlineList items={data.deadlines} />
        </Panel>
        <Panel title="Earnings by category" description="Released payments">
          <RankedBars rows={c.byCategory} isMoney color={MONEY.released.color} empty="No released payments yet." />
          <h3 className="mb-2 mt-6 inline-flex items-center gap-2 text-sm font-semibold text-ink-800"><Activity className="h-4 w-4 text-ink-400" aria-hidden="true" />Recent activity</h3>
          <ActivityList items={data.activity.slice(0, 4)} />
        </Panel>
      </div>
    </>
  );
}
