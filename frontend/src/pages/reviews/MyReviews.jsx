import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { EyeOff, MessageSquareQuote, Star } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { reviewService } from '../../services/reviewService.js';
import { useAuth } from '../../context/AuthContext.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Button from '../../components/ui/Button.jsx';
import Badge from '../../components/ui/Badge.jsx';
import { Stars } from '../../components/ui/StarRating.jsx';
import { AppHeader, EmptyBlock, ErrorBlock, Panel } from '../../components/app/Blocks.jsx';
import { FilterSelect, StatusTabs } from '../../components/app/Filters.jsx';
import { RatingBars } from '../../components/app/Charts.jsx';
import { PageSkeleton } from '../../components/app/Skeleton.jsx';
import { date, money, timeAgo } from '../../utils/format.js';

const CATS = ['quality', 'communication', 'timeliness', 'professionalism'];

/** Averages + star distribution computed from a list (used for the "given" tab). */
function summarize(list) {
  const n = list.length;
  const avg = (k) => (n ? list.reduce((s, r) => s + Number(r[k] || 0), 0) / n : 0);
  const out = { count: n, overall: avg('rating_overall') };
  CATS.forEach((k) => { out[k] = avg(`rating_${k}`); });
  [5, 4, 3, 2, 1].forEach((s) => { out[`s${s}`] = list.filter((r) => Math.round(Number(r.rating_overall)) === s).length; });
  return out;
}

function Distribution({ b }) {
  return (
    <ul className="space-y-1.5" aria-label="Star distribution">
      {[5, 4, 3, 2, 1].map((s) => {
        const n = Number(b[`s${s}`] || 0);
        const pct = b.count ? (n / b.count) * 100 : 0;
        return (
          <li key={s} className="flex items-center gap-2 text-xs" title={`${n} review${n === 1 ? '' : 's'} with ${s} star${s === 1 ? '' : 's'}`}>
            <span className="inline-flex w-7 items-center gap-0.5 text-slate-600">{s}<Star className="h-3 w-3 fill-amber-400 text-amber-400" /></span>
            <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100"><span className="block h-full rounded-full bg-amber-400" style={{ width: `${pct}%` }} /></span>
            <span className="w-8 text-right tabular-nums text-slate-500">{n}</span>
          </li>
        );
      })}
    </ul>
  );
}

function ReviewCard({ r, given }) {
  const person = given ? { name: r.reviewee_name, avatar: r.reviewee_avatar } : { name: r.reviewer_name, avatar: r.reviewer_avatar };
  return (
    <li className="px-5 py-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar src={person.avatar} name={person.name} size="md" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900">{given ? <>You reviewed {person.name}</> : person.name}</p>
            <Link to={`/contracts/${r.contract_id}`} className="block truncate text-xs text-slate-500 hover:text-navy-700 hover:underline">{r.contract_title}</Link>
          </div>
        </div>
        <div className="text-right">
          <Stars value={r.rating_overall} size="h-4 w-4" />
          <p className="mt-0.5 text-xs text-slate-400" title={date(r.created_at)}>{timeAgo(r.created_at)}</p>
        </div>
      </div>
      {r.comment ? <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-slate-700">{r.comment}</p> : <p className="mt-3 text-sm italic text-slate-400">No written comment.</p>}
      <dl className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
        {CATS.map((k) => <div key={k} className="flex gap-1"><dt className="capitalize">{k}</dt><dd className="font-semibold tabular-nums text-slate-800">{r[`rating_${k}`]}/5</dd></div>)}
      </dl>
      {Boolean(r.is_hidden) && (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-1 text-xs text-slate-600">
          <EyeOff className="h-3.5 w-3.5" />Hidden by a moderator{r.moderation_reason ? `: ${r.moderation_reason}` : ''} — not counted in the public rating.
        </p>
      )}
    </li>
  );
}

export default function MyReviews() {
  const { user } = useAuth();
  const [params, setParams] = useQueryParams({ tab: 'received', rating: '', sort: 'newest' });
  const { data, loading, error, reload } = useFetch(
    () => Promise.all([reviewService.mine('received'), reviewService.mine('given')]).then(([received, given]) => ({ received, given })), [],
  );

  const given = params.tab === 'given';
  const list = useMemo(() => {
    if (!data) return [];
    let rows = given ? data.given.reviews : data.received.reviews;
    if (params.rating === 'low') rows = rows.filter((r) => Number(r.rating_overall) < 3.5);
    else if (params.rating) rows = rows.filter((r) => Math.round(Number(r.rating_overall)) === Number(params.rating));
    const sorters = {
      newest: (a, b) => String(b.created_at).localeCompare(String(a.created_at)),
      highest: (a, b) => Number(b.rating_overall) - Number(a.rating_overall),
      lowest: (a, b) => Number(a.rating_overall) - Number(b.rating_overall),
    };
    return [...rows].sort(sorters[params.sort] || sorters.newest);
  }, [data, given, params.rating, params.sort]);

  if (loading && !data) return <PageSkeleton kpis={0} />;
  if (error) return <div className="card"><ErrorBlock message={error} onRetry={reload} /></div>;

  const b = given ? summarize(data.given.reviews) : data.received.breakdown;
  const pending = data.received.pending;
  const other = user.role === 'client' ? 'freelancers' : 'clients';

  return (
    <>
      <AppHeader title="Reviews" subtitle={`Feedback from completed contracts. Your rating is the average of visible reviews ${other} left for you.`} />

      {pending.length > 0 && (
        <Panel className="mb-6" title={`${pending.length} contract${pending.length === 1 ? '' : 's'} waiting for your review`} description="Reviews help others hire with confidence. They are public and can't be edited later." bodyClass="p-0">
          <ul className="divide-y divide-slate-100">
            {pending.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                <Avatar src={c.other_avatar} name={c.other_name} size="sm" />
                <div className="min-w-0 flex-1">
                  <Link to={`/contracts/${c.id}`} className="block truncate text-sm font-medium text-slate-900 hover:underline">{c.title}</Link>
                  <p className="text-xs text-slate-500">with {c.other_name} · {money(c.agreed_amount)} · completed {timeAgo(c.completed_at)}</p>
                </div>
                <Button size="sm" variant="accent" icon={Star} to={`/contracts/${c.id}/review`}>Rate {c.other_name.split(' ')[0]}</Button>
              </li>
            ))}
          </ul>
        </Panel>
      )}

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <div className="space-y-6">
          <Panel title={given ? 'Ratings you gave' : 'Your rating'}>
            <div className="flex items-end gap-3">
              <p className="text-5xl font-bold tabular-nums tracking-tight text-slate-900">{b.count ? Number(b.overall).toFixed(1) : '—'}</p>
              <div className="pb-1.5">
                <Stars value={b.overall} showValue={false} />
                <p className="text-xs text-slate-500">{b.count} review{Number(b.count) === 1 ? '' : 's'}</p>
              </div>
            </div>
            <div className="mt-5"><Distribution b={b} /></div>
          </Panel>
          <Panel title="By category" description="Average out of 5">
            {b.count ? <RatingBars items={CATS.map((k) => ({ name: k, value: b[k] }))} /> : <p className="text-sm text-slate-500">No ratings yet.</p>}
          </Panel>
        </div>

        <div className="card overflow-hidden">
          <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
            <StatusTabs value={params.tab} onChange={(v) => setParams({ tab: v === 'received' ? undefined : v })}
              tabs={[{ value: 'received', label: 'Received', count: data.received.reviews.length }, { value: 'given', label: 'Given', count: data.given.reviews.length }]} />
            <div className="flex gap-2">
              <FilterSelect label="Rating" value={params.rating} onChange={(v) => setParams({ rating: v })}
                options={[{ value: '', label: 'All ratings' }, { value: '5', label: '5 stars' }, { value: '4', label: '4 stars' }, { value: '3', label: '3 stars' }, { value: 'low', label: 'Below 3.5' }]} />
              <FilterSelect label="Sort" value={params.sort} onChange={(v) => setParams({ sort: v === 'newest' ? undefined : v })}
                options={[{ value: 'newest', label: 'Newest' }, { value: 'highest', label: 'Highest' }, { value: 'lowest', label: 'Lowest' }]} />
            </div>
          </div>
          {list.length ? (
            <ul className="divide-y divide-slate-100">{list.map((r) => <ReviewCard key={r.id} r={r} given={given} />)}</ul>
          ) : (
            <EmptyBlock icon={MessageSquareQuote}
              title={params.rating ? 'No reviews match this filter' : given ? "You haven't reviewed anyone yet" : 'No reviews yet'}
              message={params.rating ? 'Try another rating filter.' : given ? 'After a contract completes, rate the other party from the contract page.' : `Reviews from ${other} appear here after completed contracts.`}
              action={params.rating ? <Button size="sm" variant="secondary" onClick={() => setParams({ rating: '' })}>Clear filter</Button> : null} />
          )}
          {!given && data.received.reviews.some((r) => r.is_hidden) && (
            <p className="border-t border-slate-100 px-5 py-3 text-xs text-slate-500"><Badge tone="gray">Note</Badge> Hidden reviews are visible only to you and administrators.</p>
          )}
        </div>
      </div>
    </>
  );
}
