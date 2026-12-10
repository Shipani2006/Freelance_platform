import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Briefcase, EyeOff, ExternalLink, RotateCcw } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import useCatalog from '../../hooks/useCatalog.js';
import { adminService } from '../../services/adminService.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import Button from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import Badge, { StatusBadge } from '../../components/ui/Badge.jsx';
import DataTable, { BulkBar } from '../../components/app/DataTable.jsx';
import Drawer from '../../components/app/Drawer.jsx';
import { AppHeader, DefinitionList, EmptyBlock, ErrorBlock } from '../../components/app/Blocks.jsx';
import { FilterBar, FilterSelect, SearchBox, StatusTabs } from '../../components/app/Filters.jsx';
import { SkeletonText } from '../../components/app/Skeleton.jsx';
import { MiniStat, SectionTitle, actionLabel, runAction, useUrlSort } from '../../components/app/admin/shared.jsx';
import { budgetLabel, date, dateTime, money, timeAgo, titleCase } from '../../utils/format.js';

const STATUSES = ['open', 'draft', 'in_progress', 'paused', 'completed', 'closed', 'cancelled'];

function JobDrawer({ id, onClose, onModerate }) {
  const { data: j, loading, error, reload } = useFetch(() => adminService.job(id), [id]);
  const pc = j?.proposalCounts || {};
  return (
    <Drawer open onClose={onClose} title={j?.title || 'Job'} subtitle={j ? `${j.category_name || 'Uncategorised'} · posted ${date(j.published_at || j.created_at)}` : ''} width="max-w-2xl"
      footer={j && (
        <>
          <Button size="sm" variant="secondary" icon={ExternalLink} to={`/jobs/${j.id}`}>Open job page</Button>
          <Button size="sm" variant={j.removed_by_admin ? 'accent' : 'danger'} icon={j.removed_by_admin ? RotateCcw : EyeOff}
            onClick={async () => { if (await onModerate(j)) reload(); }}>
            {j.removed_by_admin ? 'Restore to marketplace' : 'Remove from marketplace'}
          </Button>
        </>
      )}>
      {loading && !j ? <SkeletonText lines={10} /> : error ? <ErrorBlock message={error} onRetry={reload} compact /> : (
        <div>
          <div className="flex flex-wrap gap-2">
            <StatusBadge status={j.status} />
            {j.removed_by_admin ? <Badge tone="red">Removed by admin</Badge> : null}
            <Badge tone="navy">{titleCase(j.experience_level)}</Badge>
            <Badge>{j.budget_type === 'hourly' ? 'Hourly' : 'Fixed price'}</Badge>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <MiniStat label="Budget" value={budgetLabel(j)} />
            <MiniStat label="Proposals" value={pc.all || 0} />
            <MiniStat label="Shortlisted" value={pc.shortlisted || 0} />
            <MiniStat label="Deadline" value={j.deadline ? date(j.deadline) : '—'} />
          </div>

          <SectionTitle>Description</SectionTitle>
          <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">{j.description}</p>
          {j.additional_requirements && <p className="mt-2 whitespace-pre-line text-sm text-slate-600"><span className="font-medium">Requirements: </span>{j.additional_requirements}</p>}
          {j.skills?.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{j.skills.map((s) => <Badge key={s.id}>{s.name}</Badge>)}</div>}

          <SectionTitle>Client</SectionTitle>
          <div className="flex items-center gap-3">
            <Avatar src={j.client_avatar} name={j.client_name} size="sm" />
            <div className="text-sm"><Link to={`/clients/${j.client_id}`} className="font-medium hover:underline">{j.client_name}</Link><p className="text-xs text-slate-500">{j.client_email}</p></div>
            {j.client_status === 'suspended' && <Badge tone="red">Suspended</Badge>}
          </div>

          {j.contract && (
            <>
              <SectionTitle>Contract</SectionTitle>
              <Link to={`/contracts/${j.contract.id}`} className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 px-3 py-2.5 text-sm hover:bg-slate-50">
                <span>{j.contract.contract_number} · {j.contract.freelancer_name}</span>
                <span className="flex items-center gap-2"><span className="font-semibold tabular-nums">{money(j.contract.agreed_amount)}</span><StatusBadge status={j.contract.status} /></span>
              </Link>
            </>
          )}

          <SectionTitle>Moderation history</SectionTitle>
          {j.history.length ? (
            <ul className="space-y-2 text-sm">
              {j.history.map((h) => (
                <li key={h.id} className="flex justify-between gap-3">
                  <span>{actionLabel(h.action)} by {h.full_name || 'system'}{h.details?.reason ? <span className="text-slate-500"> — “{h.details.reason}”</span> : null}</span>
                  <span className="shrink-0 text-xs text-slate-400" title={dateTime(h.created_at)}>{timeAgo(h.created_at)}</span>
                </li>
              ))}
            </ul>
          ) : <DefinitionList items={[['Status', 'Never moderated']]} />}
        </div>
      )}
    </Drawer>
  );
}

export default function AdminJobs() {
  const confirm = useConfirm();
  const { categories } = useCatalog();
  const [params, setParams] = useQueryParams();
  const [sort, onSort] = useUrlSort(params, setParams);
  const [selected, setSelected] = useState([]);
  const [viewing, setViewing] = useState(null);
  const { data, meta, loading, error, reload } = useFetch(() => adminService.jobs({ ...params, limit: 15 }), [JSON.stringify(params)]);
  const counts = meta?.counts || {};

  const ask = (remove, what) => confirm({
    title: `${remove ? 'Remove' : 'Restore'} ${what}?`,
    message: remove ? 'Removed jobs disappear from search and can no longer receive proposals. The client is notified by email.' : 'The job becomes visible in the marketplace again and the client is notified.',
    danger: remove, confirmLabel: remove ? 'Remove' : 'Restore',
    input: { label: remove ? 'Reason (sent to the client)' : 'Note to the client (optional)', required: remove },
  });

  const moderate = async (j) => {
    const remove = !j.removed_by_admin;
    const reason = await ask(remove, `"${j.title}"`);
    if (reason === false) return false;
    const done = await runAction(() => adminService.moderateJob(j.id, remove, reason || undefined), remove ? 'Job removed from the marketplace' : 'Job restored');
    if (done) reload();
    return done;
  };

  const bulk = async (remove) => {
    const reason = await ask(remove, `${selected.length} job${selected.length > 1 ? 's' : ''}`);
    if (reason === false) return;
    if (await runAction(() => adminService.bulkModerateJobs(selected, remove, reason || undefined), (r) => r.message)) { setSelected([]); reload(); }
  };

  const tab = params.removed === 'true' ? 'removed' : params.status || '';
  const setTab = (v) => { setSelected([]); setParams(v === 'removed' ? { removed: 'true', status: '' } : { status: v, removed: '' }); };

  const columns = [
    {
      key: 'title', header: 'Job', sortable: true,
      render: (j) => (
        <div className="min-w-0 max-w-[340px]">
          <p className="truncate font-medium text-slate-900">{j.title}</p>
          <p className="truncate text-xs text-slate-500">{j.category_name || 'Uncategorised'}{j.removed_by_admin ? <span className="ml-1 font-semibold text-red-600">· Removed</span> : null}</p>
        </div>
      ),
    },
    { key: 'client', header: 'Client', sortable: true, hideBelow: 'md', render: (j) => <span className="inline-flex items-center gap-2"><Avatar src={j.client_avatar} name={j.client_name} size="xs" />{j.client_name}</span> },
    { key: 'budget', header: 'Budget', sortable: true, align: 'right', hideBelow: 'lg', render: (j) => <span className="text-xs">{budgetLabel(j)}</span> },
    { key: 'proposals', header: 'Proposals', sortable: true, align: 'right', hideBelow: 'sm', render: (j) => j.proposals_count },
    { key: 'status', header: 'Status', sortable: true, render: (j) => <StatusBadge status={j.status} /> },
    { key: 'created', header: 'Created', sortable: true, hideBelow: 'md', render: (j) => <span title={dateTime(j.created_at)}>{date(j.created_at)}</span> },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, align: 'right',
      render: (j) => (
        <Button size="sm" variant="ghost" className={j.removed_by_admin ? 'text-emerald-700' : 'text-red-600'} onClick={(e) => { e.stopPropagation(); moderate(j); }}>
          {j.removed_by_admin ? 'Restore' : 'Remove'}
        </Button>
      ),
    },
  ];

  return (
    <>
      <AppHeader title="Job moderation" subtitle={`${counts.all ?? '…'} jobs · ${counts.open || 0} open · ${counts.removed || 0} removed by admins`} />
      <StatusTabs className="mb-4" value={tab} onChange={setTab}
        tabs={[{ value: '', label: 'All', count: counts.all }, ...STATUSES.map((s) => ({ value: s, label: titleCase(s), count: counts[s] || 0 })), { value: 'removed', label: 'Removed', count: counts.removed || 0 }]} />
      <div className="card overflow-hidden">
        <FilterBar right={<span className="text-xs text-slate-500">{meta ? `${meta.total} result${meta.total === 1 ? '' : 's'}` : ''}</span>}>
          <SearchBox value={params.q || ''} onChange={(q) => setParams({ q })} placeholder="Search title or client" />
          <FilterSelect label="Category" value={params.categoryId || ''} onChange={(categoryId) => setParams({ categoryId })} className="w-52"
            options={[{ value: '', label: 'All categories' }, ...categories.map((c) => ({ value: String(c.id), label: c.name }))]} />
        </FilterBar>
        <BulkBar count={selected.length} onClear={() => setSelected([])}>
          <Button size="sm" variant="danger" icon={EyeOff} onClick={() => bulk(true)}>Remove</Button>
          <Button size="sm" variant="secondary" icon={RotateCcw} onClick={() => bulk(false)}>Restore</Button>
        </BulkBar>
        <DataTable
          columns={columns} rows={data} loading={loading} error={error} onRetry={reload}
          sort={sort} onSort={onSort} selectable selected={selected} onSelect={setSelected}
          onRowClick={(j) => setViewing(j.id)} rowClass={(j) => (j.removed_by_admin ? 'bg-red-50/40' : '')}
          empty={<EmptyBlock icon={Briefcase} title="No jobs match" message="Try another tab, search or category." />}
        />
        <Pagination meta={meta} onChange={(p) => setParams({ page: p }, { keepPage: true })} />
      </div>
      {viewing && <JobDrawer id={viewing} onClose={() => setViewing(null)} onModerate={moderate} />}
    </>
  );
}
