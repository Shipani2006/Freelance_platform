import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  BadgeCheck, Bookmark, BookmarkMinus, Briefcase, Check, Clock, Columns3, ExternalLink, Inbox, List, MapPin, Star, X,
} from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { proposalService } from '../../services/jobService.js';
import { profileService } from '../../services/profileService.js';
import { errorMessage } from '../../services/api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import Button from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Badge, { StatusBadge } from '../../components/ui/Badge.jsx';
import Modal from '../../components/ui/Modal.jsx';
import { Input, Textarea } from '../../components/ui/Field.jsx';
import { AttachmentList } from '../../components/ui/FileInput.jsx';
import MessageButton from '../../components/common/MessageButton.jsx';
import Drawer from '../../components/app/Drawer.jsx';
import { AppHeader, DefinitionList, EmptyBlock, ErrorBlock, Panel } from '../../components/app/Blocks.jsx';
import { FilterSelect, StatusTabs } from '../../components/app/Filters.jsx';
import { RatingBars } from '../../components/app/Charts.jsx';
import { Skeleton, SkeletonRows, SkeletonText } from '../../components/app/Skeleton.jsx';
import { budgetLabel, date, money, timeAgo, titleCase } from '../../utils/format.js';

const ACTIVE = ['submitted', 'viewed', 'shortlisted'];
const SORTS = [
  { value: 'newest', label: 'Newest first' }, { value: 'bid_low', label: 'Lowest bid' }, { value: 'bid_high', label: 'Highest bid' },
  { value: 'rating', label: 'Best rated' }, { value: 'delivery', label: 'Fastest delivery' }, { value: 'match', label: 'Best skill match' },
];
const SORT_FN = {
  newest: (a, b) => new Date(b.created_at) - new Date(a.created_at),
  bid_low: (a, b) => a.bid_amount - b.bid_amount,
  bid_high: (a, b) => b.bid_amount - a.bid_amount,
  rating: (a, b) => b.rating_avg - a.rating_avg || b.rating_count - a.rating_count,
  delivery: (a, b) => a.delivery_days - b.delivery_days,
  match: (a, b) => b.matching_skills - a.matching_skills,
};

const median = (xs) => {
  if (!xs.length) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

/** Where a bid sits relative to the job's budget range. */
function BidVsBudget({ bid, job }) {
  const min = Number(job.budget_min); const max = Number(job.budget_max);
  if (bid < min) return <span className="text-xs font-medium text-emerald-700">Below budget</span>;
  if (bid > max) return <span className="text-xs font-medium text-amber-700">{Math.round(((bid - max) / max) * 100)}% over budget</span>;
  return <span className="text-xs text-slate-500">Within budget</span>;
}

function AcceptModal({ proposal, onClose, onDone }) {
  const today = new Date().toISOString().slice(0, 10);
  const end = new Date(Date.now() + proposal.delivery_days * 86400000).toISOString().slice(0, 10);
  const [form, setForm] = useState({ startDate: today, expectedEndDate: end, terms: '' });
  const [loading, setLoading] = useState(false);
  const submit = async () => {
    if (form.expectedEndDate < form.startDate) return toast.error('End date must be after the start date');
    setLoading(true);
    try {
      const c = await proposalService.accept(proposal.id, form);
      toast.success(`Contract sent to ${proposal.freelancer_name}`);
      onDone(c);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setLoading(false);
    }
  };
  return (
    <Modal open onClose={onClose} title="Hire and send contract" footer={<><Button variant="secondary" onClick={onClose}>Cancel</Button><Button variant="accent" loading={loading} onClick={submit} icon={Check}>Send contract</Button></>}>
      <div className="space-y-4">
        <div className="flex items-center gap-3 rounded-lg bg-slate-50 p-3">
          <Avatar src={proposal.avatar_url} name={proposal.freelancer_name} size="sm" />
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold text-slate-900">{proposal.freelancer_name}</p>
            <p className="text-slate-500">{money(proposal.bid_amount)} · {proposal.delivery_days} days</p>
          </div>
        </div>
        <ol className="space-y-1.5 text-xs text-slate-600">
          <li>1. {proposal.freelancer_name.split(' ')[0]} reviews and accepts the contract.</li>
          <li>2. You split the {money(proposal.bid_amount)} into milestones and fund the first one.</li>
          <li>3. Other proposals are declined automatically once the contract is accepted.</li>
        </ol>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input label="Start date" type="date" min={today} value={form.startDate} onChange={(e) => setForm({ ...form, startDate: e.target.value })} />
          <Input label="Expected completion" type="date" min={form.startDate} value={form.expectedEndDate} onChange={(e) => setForm({ ...form, expectedEndDate: e.target.value })} />
        </div>
        <Textarea label="Contract terms (optional)" rows={4} value={form.terms} onChange={(e) => setForm({ ...form, terms: e.target.value })} hint="Leave empty to use the standard milestone terms." />
      </div>
    </Modal>
  );
}

/** Freelancer mini-profile and full proposal, in a side drawer. */
function ProposalDrawer({ p, job, onClose, actions }) {
  const profile = useFetch(() => profileService.freelancer(p.freelancer_id), [p.freelancer_id]);
  const f = profile.data;
  const rs = f?.review_summary;
  return (
    <Drawer open onClose={onClose} width="max-w-2xl" title={p.freelancer_name} subtitle={p.freelancer_title} footer={actions}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-center gap-4">
          <Avatar src={p.avatar_url} name={p.freelancer_name} size="lg" verified={Boolean(p.is_verified)} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-sm text-slate-600">
              <span className="inline-flex items-center gap-1"><Star className="h-4 w-4 fill-amber-400 text-amber-400" />{Number(p.rating_avg).toFixed(1)} ({p.rating_count})</span>
              <span>· {p.completed_projects} completed</span>
              {p.location && <span className="inline-flex items-center gap-1">· <MapPin className="h-3.5 w-3.5" />{p.location}</span>}
            </div>
            <div className="mt-1.5 flex flex-wrap gap-1.5"><StatusBadge status={p.status} />{p.is_verified ? <Badge tone="green" icon={BadgeCheck}>Verified</Badge> : null}<Badge tone="navy">{titleCase(p.experience_level)}</Badge></div>
          </div>
          <Link to={`/freelancers/${p.freelancer_id}`} target="_blank" className="inline-flex items-center gap-1 text-sm font-medium text-navy-700 hover:underline">Full profile<ExternalLink className="h-3.5 w-3.5" /></Link>
        </div>

        <div className="grid grid-cols-3 gap-3 rounded-xl border border-slate-200 p-4 text-center">
          <div><p className="text-xs text-slate-500">Bid</p><p className="text-lg font-bold tabular-nums">{money(p.bid_amount)}</p><BidVsBudget bid={Number(p.bid_amount)} job={job} /></div>
          <div><p className="text-xs text-slate-500">Delivery</p><p className="text-lg font-bold tabular-nums">{p.delivery_days} days</p></div>
          <div><p className="text-xs text-slate-500">Skills match</p><p className="text-lg font-bold tabular-nums">{p.matching_skills}/{job.skill_count}</p></div>
        </div>

        <section>
          <h3 className="mb-2 text-sm font-semibold text-slate-900">Cover letter</h3>
          <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{p.cover_letter}</p>
          {p.relevant_experience && <><h4 className="mt-4 text-sm font-semibold">Relevant experience</h4><p className="mt-1 whitespace-pre-line text-sm text-slate-700">{p.relevant_experience}</p></>}
          {p.additional_comments && <><h4 className="mt-4 text-sm font-semibold">Additional comments</h4><p className="mt-1 whitespace-pre-line text-sm text-slate-700">{p.additional_comments}</p></>}
          {p.attachments?.length > 0 && <div className="mt-4"><AttachmentList items={p.attachments} /></div>}
          <p className="mt-3 text-xs text-slate-400">Submitted {date(p.created_at)}</p>
        </section>

        <section>
          <h3 className="mb-2 text-sm font-semibold text-slate-900">Skills</h3>
          <div className="flex flex-wrap gap-1.5">{(p.freelancer_skills || []).map((s) => <Badge key={s.id}>{s.name}</Badge>)}</div>
        </section>

        {profile.loading ? <SkeletonText lines={5} /> : profile.error ? <ErrorBlock compact message={profile.error} onRetry={profile.reload} /> : f && (
          <>
            {f.bio && <section><h3 className="mb-2 text-sm font-semibold text-slate-900">About</h3><p className="line-clamp-6 whitespace-pre-line text-sm text-slate-700">{f.bio}</p></section>}
            <DefinitionList items={[
              ['Hourly rate', f.hourly_rate ? `${money(f.hourly_rate)}/hr` : '—'],
              ['Experience', `${f.years_experience || 0} years`],
              ['Availability', titleCase(f.availability)],
              ['Member since', date(f.created_at)],
            ]} />
            {rs?.count > 0 && (
              <section>
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Ratings from {rs.count} client{rs.count === 1 ? '' : 's'}</h3>
                <RatingBars items={['quality', 'communication', 'timeliness', 'professionalism'].map((k) => ({ name: k, value: rs[k] }))} />
              </section>
            )}
            {f.portfolio?.length > 0 && (
              <section>
                <h3 className="mb-2 text-sm font-semibold text-slate-900">Portfolio</h3>
                <ul className="grid gap-3 sm:grid-cols-2">
                  {f.portfolio.slice(0, 4).map((x) => (
                    <li key={x.id} className="overflow-hidden rounded-lg border border-slate-200">
                      {x.image_url ? <img src={x.image_url} alt="" className="h-28 w-full object-cover" /> : <div className="flex h-28 items-center justify-center bg-slate-50"><Briefcase className="h-6 w-6 text-slate-300" /></div>}
                      <p className="truncate px-3 py-2 text-sm font-medium">{x.title}</p>
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {f.reviews?.length > 0 && (
              <section>
                <h3 className="mb-2 text-sm font-semibold text-slate-900">Recent reviews</h3>
                <ul className="space-y-3">
                  {f.reviews.slice(0, 3).map((r) => (
                    <li key={r.id} className="rounded-lg bg-slate-50 p-3 text-sm">
                      <p className="flex items-center gap-1 font-medium"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />{Number(r.rating_overall).toFixed(1)}<span className="ml-1 truncate text-slate-500">{r.contract_title}</span></p>
                      {r.comment && <p className="mt-1 line-clamp-3 text-slate-600">{r.comment}</p>}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </Drawer>
  );
}

export default function JobProposals() {
  const { id } = useParams();
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { isOnline } = useSocket() || {};
  const [view, setView] = useState('list');
  const [tab, setTab] = useState('active');
  const [sort, setSort] = useState('newest');
  const [filter, setFilter] = useState({ verified: false, inBudget: false });
  const [compare, setCompare] = useState([]);
  const [open, setOpen] = useState(null);
  const [accepting, setAccepting] = useState(null);
  const { data, loading, error, reload, setData } = useFetch(() => proposalService.forJob(id, {}), [id]);

  const all = data?.proposals || [];
  const job = data?.job;
  const counts = useMemo(() => {
    const c = { all: all.length, active: 0 };
    all.forEach((p) => { c[p.status] = (c[p.status] || 0) + 1; if (ACTIVE.includes(p.status)) c.active += 1; });
    return c;
  }, [all]);
  const list = useMemo(() => {
    let rows = all.map((p) => ({ ...p, bid_amount: Number(p.bid_amount), rating_avg: Number(p.rating_avg) }));
    if (tab === 'active') rows = rows.filter((p) => ACTIVE.includes(p.status));
    else if (tab !== 'all') rows = rows.filter((p) => p.status === tab);
    if (filter.verified) rows = rows.filter((p) => p.is_verified);
    if (filter.inBudget && job) rows = rows.filter((p) => p.bid_amount <= Number(job.budget_max));
    return rows.sort(SORT_FN[sort]);
  }, [all, tab, sort, filter, job]);
  const stats = useMemo(() => {
    const live = all.filter((p) => p.status !== 'rejected');
    const bids = live.map((p) => Number(p.bid_amount));
    return bids.length ? {
      min: Math.min(...bids), max: Math.max(...bids), median: median(bids), days: Math.round(median(live.map((p) => p.delivery_days))),
    } : null;
  }, [all]);

  if (loading && !data) {
    return <><Skeleton className="mb-2 h-7 w-72" /><Skeleton className="mb-6 h-4 w-96" /><div className="card"><SkeletonRows rows={4} avatar /></div></>;
  }
  if (error) return <div className="card"><ErrorBlock message={error} onRetry={reload} /></div>;
  const { contract } = data;
  const canAct = job.status === 'open' && !contract;

  const setStatus = (pid, status) => setData((d) => ({ ...d, proposals: d.proposals.map((p) => (p.id === pid ? { ...p, status } : p)) }));
  const act = async (p, kind) => {
    if (kind === 'reject' && !(await confirm({ title: `Decline ${p.freelancer_name}'s proposal?`, message: 'They are notified by email and can no longer be hired for this job.', danger: true, confirmLabel: 'Decline proposal' }))) return;
    try {
      await proposalService[kind](p.id);
      setStatus(p.id, { shortlist: 'shortlisted', reject: 'rejected', unshortlist: 'viewed' }[kind]);
      toast.success({ shortlist: `${p.freelancer_name} shortlisted`, reject: 'Proposal declined', unshortlist: 'Removed from shortlist' }[kind]);
    } catch (err) { toast.error(errorMessage(err)); }
  };
  const openProposal = async (p) => {
    setOpen(p);
    if (p.status === 'submitted' && canAct) {
      try { await proposalService.get(p.id); setStatus(p.id, 'viewed'); } catch { /* viewing still works */ }
    }
  };
  const toggleCompare = (pid) => setCompare((s) => (s.includes(pid) ? s.filter((x) => x !== pid) : s.length >= 4 ? (toast('Compare up to 4 proposals'), s) : [...s, pid]));
  const compared = (compare.length ? all.filter((p) => compare.includes(p.id)) : list.slice(0, 4));
  const best = compared.length > 1 ? {
    bid: Math.min(...compared.map((p) => Number(p.bid_amount))),
    days: Math.min(...compared.map((p) => p.delivery_days)),
    rating: Math.max(...compared.map((p) => Number(p.rating_avg))),
    match: Math.max(...compared.map((p) => p.matching_skills)),
  } : {};

  const Actions = ({ p, compact }) => {
    const current = all.find((x) => x.id === p.id) || p;
    return (
      <div className={`flex flex-wrap items-center gap-2 ${compact ? 'justify-center' : ''}`}>
        <MessageButton userId={p.freelancer_id} jobId={job.id} size="sm" variant="ghost" label="Message" />
        {canAct && ACTIVE.includes(current.status) && (
          <>
            {current.status === 'shortlisted'
              ? <Button size="sm" variant="ghost" icon={BookmarkMinus} onClick={() => act(current, 'unshortlist')}>Unshortlist</Button>
              : <Button size="sm" variant="secondary" icon={Bookmark} onClick={() => act(current, 'shortlist')}>Shortlist</Button>}
            <Button size="sm" variant="ghost" icon={X} className="text-rose-600" onClick={() => act(current, 'reject')}>Decline</Button>
            <Button size="sm" variant="accent" icon={Check} onClick={() => setAccepting(current)}>Hire</Button>
          </>
        )}
      </div>
    );
  };

  const tabs = [
    { value: 'active', label: 'Active', count: counts.active },
    { value: 'shortlisted', label: 'Shortlisted', count: counts.shortlisted || 0 },
    { value: 'submitted', label: 'Unread', count: counts.submitted || 0 },
    { value: 'accepted', label: 'Hired', count: counts.accepted || 0 },
    { value: 'rejected', label: 'Declined', count: counts.rejected || 0 },
    { value: 'all', label: 'All', count: counts.all },
  ].filter((t) => t.count || t.value === 'active' || t.value === 'all' || t.value === tab);

  return (
    <>
      <AppHeader
        back={{ to: '/client/jobs', label: 'My jobs' }}
        title="Proposals"
        subtitle={<span className="flex flex-wrap items-center gap-2"><Link to={`/jobs/${job.id}`} className="font-medium text-navy-700 hover:underline">{job.title}</Link><span>· {budgetLabel(job)}</span><StatusBadge status={job.status} /></span>}
        actions={(
          <div className="flex rounded-lg border border-slate-200 bg-white p-0.5" role="group" aria-label="View">
            {[['list', List, 'List'], ['compare', Columns3, `Compare${compare.length ? ` (${compare.length})` : ''}`]].map(([v, Icon, label]) => (
              <button key={v} type="button" aria-pressed={view === v} onClick={() => setView(v)} className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium ${view === v ? 'bg-navy-800 text-white' : 'text-slate-600 hover:text-slate-900'}`}><Icon className="h-4 w-4" />{label}</button>
            ))}
          </div>
        )}
      />

      {contract && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <span>You hired a freelancer for this job. The contract is <b>{titleCase(contract.status)}</b>.</span>
          <Button to={`/contracts/${contract.id}`} size="sm" variant="accent">Open contract</Button>
        </div>
      )}
      {!contract && job.status !== 'open' && (
        <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">This job is {titleCase(job.status).toLowerCase()}. Reopen it from My jobs to shortlist or hire.</div>
      )}

      {stats && (
        <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            ['Proposals', counts.all, `${counts.active} still active`],
            ['Lowest bid', money(stats.min), `Budget ${budgetLabel(job)}`],
            ['Median bid', money(stats.median), `Highest ${money(stats.max)}`],
            ['Typical delivery', `${stats.days} days`, 'Median across bids'],
          ].map(([k, v, h]) => (
            <div key={k} className="card px-4 py-3"><p className="text-xs text-slate-500">{k}</p><p className="mt-0.5 text-lg font-bold tabular-nums text-slate-900">{v}</p><p className="truncate text-xs text-slate-400">{h}</p></div>
          ))}
        </div>
      )}

      <Panel bodyClass="p-0">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-3 xl:flex-row xl:items-center xl:justify-between">
          <StatusTabs tabs={tabs} value={tab} onChange={setTab} />
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" className="rounded border-slate-300" checked={filter.verified} onChange={(e) => setFilter({ ...filter, verified: e.target.checked })} />Verified only</label>
            <label className="inline-flex items-center gap-2 text-sm text-slate-600"><input type="checkbox" className="rounded border-slate-300" checked={filter.inBudget} onChange={(e) => setFilter({ ...filter, inBudget: e.target.checked })} />Within budget</label>
            <FilterSelect label="Sort proposals" value={sort} onChange={setSort} options={SORTS} />
          </div>
        </div>

        {!all.length ? (
          <EmptyBlock icon={Inbox} title="No proposals yet" message={job.status === 'open' ? 'Freelancers usually respond within a day or two. Proposals appear here as they arrive.' : 'This job is not accepting proposals.'} action={<Button to={`/jobs/${job.id}`} variant="secondary">View job post</Button>} />
        ) : !list.length ? (
          <EmptyBlock icon={Inbox} title="No proposals match" message="Change the tab or filters to see more." compact />
        ) : view === 'list' ? (
          <ul className="divide-y divide-slate-100">
            {list.map((p) => (
              <li key={p.id} className={`px-4 py-4 sm:px-5 ${p.status === 'submitted' ? 'bg-navy-50/30' : ''}`}>
                <div className="flex gap-3">
                  <input type="checkbox" className="mt-3 rounded border-slate-300" checked={compare.includes(p.id)} onChange={() => toggleCompare(p.id)} aria-label={`Compare ${p.freelancer_name}`} />
                  <button type="button" onClick={() => openProposal(p)} className="shrink-0" aria-label={`Open ${p.freelancer_name}'s proposal`}>
                    <Avatar src={p.avatar_url} name={p.freelancer_name} online={isOnline?.(p.freelancer_id)} verified={Boolean(p.is_verified)} />
                  </button>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                      <div className="min-w-0">
                        <button type="button" onClick={() => openProposal(p)} className="flex items-center gap-1.5 text-left font-semibold text-slate-900 hover:text-navy-700">
                          {p.freelancer_name}{p.is_verified ? <BadgeCheck className="h-4 w-4 text-emerald-600" aria-label="Verified" /> : null}
                          {p.status === 'submitted' && <Badge tone="blue" size="sm">New</Badge>}
                        </button>
                        <p className="truncate text-sm text-slate-600">{p.freelancer_title}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
                          <span className="inline-flex items-center gap-1"><Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />{p.rating_avg.toFixed(1)} ({p.rating_count})</span>
                          <span>{p.completed_projects} projects</span>
                          <span>{titleCase(p.experience_level)}</span>
                          <span>{p.matching_skills}/{job.skill_count} skills match</span>
                        </p>
                      </div>
                      <div className="shrink-0 md:text-right">
                        <p className="text-lg font-bold tabular-nums text-slate-900">{money(p.bid_amount)}</p>
                        <BidVsBudget bid={p.bid_amount} job={job} />
                        <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-slate-500 md:flex md:justify-end"><Clock className="h-3.5 w-3.5" />{p.delivery_days} days</p>
                      </div>
                    </div>
                    <p className="mt-2 line-clamp-2 text-sm text-slate-600">{p.cover_letter}</p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs text-slate-400"><StatusBadge status={p.status} size="sm" />{timeAgo(p.created_at)}{p.attachments?.length ? ` · ${p.attachments.length} file${p.attachments.length > 1 ? 's' : ''}` : ''}</div>
                      <div className="flex flex-wrap items-center gap-2">
                        <Button size="sm" variant="ghost" onClick={() => openProposal(p)}>Read proposal</Button>
                        <Actions p={p} />
                      </div>
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <div className="overflow-x-auto">
            <p className="px-5 pt-3 text-xs text-slate-500">{compare.length ? `Comparing ${compare.length} selected proposal${compare.length > 1 ? 's' : ''}.` : 'Showing the first 4 in the current list. Tick proposals in List view to choose which to compare.'} Best values are highlighted.</p>
            <table className="table-base">
              <thead><tr><th className="w-40" />{compared.map((p) => <th key={p.id} className="min-w-[200px] text-center normal-case tracking-normal"><button type="button" onClick={() => openProposal(p)} className="inline-flex flex-col items-center gap-1 text-sm font-semibold text-slate-900 hover:text-navy-700"><Avatar src={p.avatar_url} name={p.freelancer_name} size="sm" />{p.freelancer_name}</button></th>)}</tr></thead>
              <tbody className="divide-y divide-slate-100">
                {[
                  ['Bid', (p) => <span className={Number(p.bid_amount) === best.bid ? 'font-bold text-emerald-700' : 'font-semibold'}>{money(p.bid_amount)}</span>],
                  ['Budget fit', (p) => <BidVsBudget bid={Number(p.bid_amount)} job={job} />],
                  ['Delivery', (p) => <span className={p.delivery_days === best.days ? 'font-bold text-emerald-700' : ''}>{p.delivery_days} days</span>],
                  ['Rating', (p) => <span className={Number(p.rating_avg) === best.rating ? 'font-bold text-emerald-700' : ''}>{Number(p.rating_avg).toFixed(1)} ({p.rating_count})</span>],
                  ['Skills match', (p) => <span className={p.matching_skills === best.match ? 'font-bold text-emerald-700' : ''}>{p.matching_skills}/{job.skill_count}</span>],
                  ['Completed projects', (p) => p.completed_projects],
                  ['Experience', (p) => titleCase(p.experience_level)],
                  ['Hourly rate', (p) => (p.hourly_rate ? money(p.hourly_rate) : '—')],
                  ['Verified', (p) => (p.is_verified ? 'Yes' : 'No')],
                  ['Skills', (p) => <div className="flex flex-wrap justify-center gap-1">{(p.freelancer_skills || []).slice(0, 4).map((s) => <Badge key={s.id} size="sm">{s.name}</Badge>)}</div>],
                  ['Status', (p) => <StatusBadge status={(all.find((x) => x.id === p.id) || p).status} />],
                  ['', (p) => <Actions p={p} compact />],
                ].map(([label, render]) => (
                  <tr key={label || 'actions'}><td className="font-medium text-slate-500">{label}</td>{compared.map((p) => <td key={p.id} className="whitespace-normal text-center">{render(p)}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>

      {open && <ProposalDrawer p={all.find((x) => x.id === open.id) || open} job={job} onClose={() => setOpen(null)} actions={<Actions p={open} />} />}
      {accepting && <AcceptModal proposal={accepting} onClose={() => setAccepting(null)} onDone={(c) => navigate(`/contracts/${c.id}`)} />}
    </>
  );
}
