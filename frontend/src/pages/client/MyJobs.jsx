import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Briefcase, CalendarDays, Copy, Eye, FileText, MoreHorizontal, Pause, Pencil, Play, PlusCircle, Send, Trash2, Users, XCircle,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import useFetch from '../../hooks/useFetch.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { jobService } from '../../services/jobService.js';
import { catalogService } from '../../services/catalogService.js';
import { errorMessage } from '../../services/api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import Button from '../../components/ui/Button.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import Badge, { StatusBadge } from '../../components/ui/Badge.jsx';
import { AppHeader, EmptyBlock, ErrorBlock } from '../../components/app/Blocks.jsx';
import { SearchBox, StatusTabs } from '../../components/app/Filters.jsx';
import { SkeletonRows } from '../../components/app/Skeleton.jsx';
import { budgetLabel, date, timeAgo } from '../../utils/format.js';

const TABS = [
  { value: '', label: 'All', key: 'all' },
  { value: 'open', label: 'Open' },
  { value: 'draft', label: 'Drafts' },
  { value: 'paused', label: 'Paused' },
  { value: 'in_progress', label: 'In progress' },
  { value: 'completed', label: 'Completed' },
  { value: 'closed', label: 'Closed' },
  { value: 'cancelled', label: 'Cancelled' },
];

function RowMenu({ items }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false); };
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);
  const visible = items.filter(Boolean);
  if (!visible.length) return null;
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((o) => !o)} className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-800" aria-haspopup="menu" aria-expanded={open} aria-label="More actions">
        <MoreHorizontal className="h-4 w-4" />
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-20 mt-1 w-48 overflow-hidden rounded-lg border border-slate-200 bg-white py-1 shadow-lg">
          {visible.map((it) => {
            const cls = `flex w-full items-center gap-2 px-3 py-2 text-left text-sm ${it.danger ? 'text-rose-600 hover:bg-rose-50' : 'text-slate-700 hover:bg-slate-50'}`;
            const inner = <><it.icon className="h-4 w-4" />{it.label}</>;
            return it.to
              ? <Link key={it.label} to={it.to} role="menuitem" className={cls} onClick={() => setOpen(false)}>{inner}</Link>
              : <button key={it.label} type="button" role="menuitem" className={cls} onClick={() => { setOpen(false); it.onClick(); }}>{inner}</button>;
          })}
        </div>
      )}
    </div>
  );
}

function JobRow({ j, onStatus, onDelete }) {
  const editable = ['draft', 'open', 'paused'].includes(j.status);
  const primary = j.contract_id
    ? <Button to={`/contracts/${j.contract_id}`} size="sm" variant="secondary" icon={FileText}>Contract</Button>
    : j.status === 'draft'
      ? <Button size="sm" icon={Send} onClick={() => onStatus(j, 'open', 'Publish')}>Publish</Button>
      : <Button to={`/client/jobs/${j.id}/proposals`} size="sm" variant="secondary" icon={Users}>Review proposals</Button>;

  return (
    <li className="flex flex-col gap-4 px-5 py-4 sm:flex-row sm:items-start">
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={j.status} />
          {j.removed_by_admin ? <Badge tone="red">Removed by admin</Badge> : null}
          <span className="text-xs text-slate-500">{j.category_name || 'General'}</span>
        </div>
        <Link to={j.status === 'draft' ? `/client/jobs/${j.id}/edit` : `/jobs/${j.id}`} className="mt-1.5 block font-semibold text-slate-900 hover:text-navy-700">{j.title}</Link>
        <p className="mt-1 text-sm text-slate-600"><span className="font-medium text-slate-800">{budgetLabel(j)}</span> · {j.budget_type === 'hourly' ? 'Hourly' : 'Fixed price'}</p>
        {j.skills?.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5">
            {j.skills.slice(0, 4).map((s) => <Badge key={s.id} tone="gray" size="sm">{s.name}</Badge>)}
            {j.skills.length > 4 && <span className="text-xs text-slate-400">+{j.skills.length - 4}</span>}
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-500">
          <span>{j.published_at ? `Published ${timeAgo(j.published_at)}` : `Created ${timeAgo(j.created_at)}`}</span>
          {j.deadline && <span className="inline-flex items-center gap-1"><CalendarDays className="h-3.5 w-3.5" />Due {date(j.deadline)}</span>}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-6 sm:flex-col sm:items-end sm:gap-3">
        <Link to={`/client/jobs/${j.id}/proposals`} className="text-right hover:opacity-80">
          <span className="block text-xl font-bold tabular-nums text-slate-900">{j.proposals_count}</span>
          <span className="text-xs text-slate-500">proposal{j.proposals_count === 1 ? '' : 's'}</span>
          {(j.new_proposals > 0 || j.shortlisted > 0) && (
            <span className="mt-1 flex justify-end gap-1">
              {j.new_proposals > 0 && <Badge tone="green" size="sm">{j.new_proposals} new</Badge>}
              {j.shortlisted > 0 && <Badge tone="yellow" size="sm">{j.shortlisted} shortlisted</Badge>}
            </span>
          )}
        </Link>
        <div className="flex items-center gap-2">
          {primary}
          <RowMenu items={[
            j.status !== 'draft' && { label: 'View job post', icon: Eye, to: `/jobs/${j.id}` },
            editable && { label: 'Edit', icon: Pencil, to: `/client/jobs/${j.id}/edit` },
            { label: 'Duplicate as new', icon: Copy, to: `/client/jobs/new?from=${j.id}` },
            j.status === 'open' && { label: 'Pause', icon: Pause, onClick: () => onStatus(j, 'paused', 'Pause') },
            j.status === 'paused' && { label: 'Resume', icon: Play, onClick: () => onStatus(j, 'open', 'Resume') },
            editable && !j.contract_id && { label: 'Close job', icon: XCircle, onClick: () => onStatus(j, 'closed', 'Close'), danger: true },
            !j.contract_id && (j.status === 'draft' || Number(j.proposals_count) === 0) && { label: 'Delete', icon: Trash2, onClick: () => onDelete(j), danger: true },
          ]} />
        </div>
      </div>
    </li>
  );
}

export default function MyJobs() {
  const [params, setParams] = useQueryParams();
  const confirm = useConfirm();
  const { data, meta, loading, error, reload } = useFetch(() => jobService.mine({ ...params, limit: 10 }), [JSON.stringify(params)]);
  const counts = useFetch(() => catalogService.counts(), []);
  const jobCounts = counts.data?.jobs || {};

  const refresh = () => { reload(); counts.reload(); };
  const setStatus = async (job, status, label) => {
    if (['closed', 'cancelled'].includes(status) && !(await confirm({
      title: `Close "${job.title}"?`, message: 'The job stops accepting proposals and pending proposals stay unanswered. You can duplicate it later.', danger: true, confirmLabel: 'Close job',
    }))) return;
    try {
      await jobService.setStatus(job.id, status);
      toast.success({ Publish: 'Job published', Pause: 'Job paused', Resume: 'Job resumed', Close: 'Job closed' }[label] || 'Job updated');
      refresh();
    } catch (err) { toast.error(errorMessage(err)); }
  };
  const remove = async (job) => {
    if (!(await confirm({ title: `Delete "${job.title}"?`, message: 'The job post and its attachments are removed permanently.', danger: true, confirmLabel: 'Delete job' }))) return;
    try { await jobService.remove(job.id); toast.success('Job deleted'); refresh(); } catch (err) { toast.error(errorMessage(err)); }
  };

  const filtered = params.status || params.q;
  return (
    <>
      <AppHeader
        title="My jobs"
        subtitle={jobCounts.all ? `${jobCounts.all} job${jobCounts.all === 1 ? '' : 's'} posted · ${jobCounts.open || 0} open for proposals` : 'Manage your postings, proposals and job history.'}
        actions={<Button to="/client/jobs/new" variant="accent" icon={PlusCircle}>Post a job</Button>}
      />
      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
          <StatusTabs
            tabs={TABS.filter((t) => !t.value || jobCounts[t.value] || params.status === t.value).map((t) => ({ ...t, count: counts.data ? (jobCounts[t.key || t.value] || 0) : undefined }))}
            value={params.status || ''}
            onChange={(v) => setParams({ status: v })}
          />
          <SearchBox value={params.q || ''} onChange={(v) => setParams({ q: v })} placeholder="Search job titles" />
        </div>
        {loading && !data ? <SkeletonRows rows={5} /> : error ? <ErrorBlock message={error} onRetry={reload} /> : !data?.length ? (
          filtered
            ? <EmptyBlock icon={Briefcase} title="No jobs match" message="Try another status or search term." action={<Button variant="secondary" onClick={() => setParams({ status: '', q: '' })}>Clear filters</Button>} />
            : <EmptyBlock icon={Briefcase} title="You haven't posted a job yet" message="Describe the work, set a budget and freelancers will start sending proposals." action={<Button to="/client/jobs/new" variant="accent" icon={PlusCircle}>Post your first job</Button>} />
        ) : (
          <>
            <ul className={`divide-y divide-slate-100 ${loading ? 'opacity-60' : ''}`}>
              {data.map((j) => <JobRow key={j.id} j={j} onStatus={setStatus} onDelete={remove} />)}
            </ul>
            <Pagination meta={meta} onChange={(p) => setParams({ page: p }, { keepPage: true })} />
          </>
        )}
      </div>
    </>
  );
}
