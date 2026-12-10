import { Fragment, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, ChevronRight, Download, ScrollText, X } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { adminService } from '../../services/adminService.js';
import Button from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import Badge from '../../components/ui/Badge.jsx';
import { AppHeader, EmptyBlock, ErrorBlock } from '../../components/app/Blocks.jsx';
import { FilterBar, FilterSelect, RANGE_PRESETS, SearchBox, fromDays } from '../../components/app/Filters.jsx';
import { SkeletonTable } from '../../components/app/Skeleton.jsx';
import { actionLabel, runAction } from '../../components/app/admin/shared.jsx';
import { dateTime, timeAgo, titleCase } from '../../utils/format.js';

const GROUPS = ['auth', 'job', 'proposal', 'contract', 'milestone', 'payment', 'dispute', 'review', 'admin', 'report', 'webhook'];
const GROUP_TONE = { auth: 'gray', admin: 'red', payment: 'purple', dispute: 'yellow', contract: 'navy', milestone: 'blue', job: 'green', proposal: 'blue', review: 'yellow' };

/** Where an entity lives in the app (admin view). */
function entityLink(type, id) {
  if (!id) return null;
  return {
    contract: `/contracts/${id}`, job: `/jobs/${id}`, dispute: `/admin/disputes/${id}`,
    user: null, payment: null, proposal: null, review: null,
  }[type] || null;
}

function DetailsView({ details }) {
  if (!details || (typeof details === 'object' && !Object.keys(details).length)) return <p className="text-xs text-slate-400">No extra details recorded.</p>;
  if (typeof details !== 'object') return <pre className="whitespace-pre-wrap break-all text-xs">{String(details)}</pre>;
  return (
    <dl className="grid gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
      {Object.entries(details).map(([k, v]) => (
        <div key={k} className="flex min-w-0 gap-2">
          <dt className="shrink-0 text-slate-500">{titleCase(k)}</dt>
          <dd className="min-w-0 break-all font-medium text-slate-800">{v === null ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v)}</dd>
        </div>
      ))}
    </dl>
  );
}

export default function AdminLogs() {
  const [params, setParams, clear] = useQueryParams();
  const [open, setOpen] = useState(() => new Set());
  const [exporting, setExporting] = useState(false);

  // Date range: a preset (days) or a custom from/to pair; the API only sees from/to.
  const range = params.range ?? '';
  const apiParams = { ...params, range: undefined, from: params.range === 'custom' ? params.from : fromDays(range), to: params.range === 'custom' ? params.to : undefined };
  const { data, meta, loading, error, reload } = useFetch(() => adminService.logs({ ...apiParams, limit: 25 }), [JSON.stringify(params)]);

  const toggle = (id) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const exportCsv = async () => {
    setExporting(true);
    await runAction(() => adminService.exportLogs({ ...apiParams, page: undefined }), 'Export downloaded');
    setExporting(false);
  };
  const filtered = ['q', 'action', 'entityType', 'range', 'userId'].some((k) => params[k]);

  return (
    <>
      <AppHeader title="Activity logs" subtitle="Audit trail of sign-ins, money movements, moderation and other important actions."
        actions={<Button variant="secondary" icon={Download} loading={exporting} onClick={exportCsv}>Export CSV</Button>} />
      <div className="card overflow-hidden">
        <FilterBar right={<span className="text-xs text-slate-500">{meta ? `${meta.total.toLocaleString('en-IN')} entr${meta.total === 1 ? 'y' : 'ies'}` : ''}</span>}>
          <SearchBox value={params.q || ''} onChange={(q) => setParams({ q })} placeholder="User name or email" className="w-full sm:w-60" />
          <FilterSelect label="Action group" value={params.action || ''} onChange={(action) => setParams({ action })} className="w-40"
            options={[{ value: '', label: 'All actions' }, ...GROUPS.map((g) => ({ value: `${g}.`, label: titleCase(g) }))]} />
          <FilterSelect label="Entity type" value={params.entityType || ''} onChange={(entityType) => setParams({ entityType })} className="w-40"
            options={[{ value: '', label: 'Any entity' }, ...(meta?.entityTypes || []).map((t) => ({ value: t, label: titleCase(t) }))]} />
          <FilterSelect label="Date range" value={range} onChange={(v) => setParams({ range: v, from: '', to: '' })} className="w-40"
            options={[...RANGE_PRESETS, { value: 'custom', label: 'Custom range' }]} />
          {range === 'custom' && (
            <span className="flex items-center gap-1">
              <input type="date" className="input w-36 py-1.5" value={params.from || ''} max={params.to || undefined} onChange={(e) => setParams({ from: e.target.value })} aria-label="From date" />
              <span className="text-slate-400">–</span>
              <input type="date" className="input w-36 py-1.5" value={params.to || ''} min={params.from || undefined} onChange={(e) => setParams({ to: e.target.value })} aria-label="To date" />
            </span>
          )}
          {params.userId && <Badge tone="navy" className="gap-1">User #{params.userId}<button type="button" onClick={() => setParams({ userId: '' })} aria-label="Clear user filter"><X className="h-3 w-3" /></button></Badge>}
          {filtered && <button type="button" onClick={clear} className="text-xs font-medium text-slate-500 hover:text-slate-800">Clear all</button>}
        </FilterBar>

        {loading && !data ? <SkeletonTable cols={5} rows={10} /> : error ? <ErrorBlock message={error} onRetry={reload} /> : !data?.length ? (
          <EmptyBlock icon={ScrollText} title="No log entries" message={filtered ? 'Nothing matches these filters.' : 'Actions appear here as people use the platform.'} />
        ) : (
          <div className={`overflow-x-auto ${loading ? 'opacity-60' : ''}`}>
            <table className="table-base">
              <thead>
                <tr><th className="w-8"><span className="sr-only">Expand</span></th><th>When</th><th>User</th><th>Action</th><th className="hidden md:table-cell">Entity</th><th className="hidden lg:table-cell">IP address</th></tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {data.map((l) => {
                  const group = l.action.split('.')[0];
                  const isOpen = open.has(l.id);
                  const to = entityLink(l.entity_type, l.entity_id);
                  return (
                    <Fragment key={l.id}>
                      <tr className={`cursor-pointer ${isOpen ? 'bg-slate-50' : 'hover:bg-slate-50'}`} onClick={() => toggle(l.id)}>
                        <td>
                          <button type="button" className="rounded p-0.5 text-slate-400 hover:text-slate-700" aria-expanded={isOpen} aria-label={isOpen ? 'Hide details' : 'Show details'} onClick={(e) => { e.stopPropagation(); toggle(l.id); }}>
                            {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                          </button>
                        </td>
                        <td className="text-xs"><span title={dateTime(l.created_at)}>{timeAgo(l.created_at)}</span><span className="block text-slate-400">{dateTime(l.created_at)}</span></td>
                        <td>
                          {l.full_name ? (
                            <button type="button" className="flex items-center gap-2 text-left hover:underline" onClick={(e) => { e.stopPropagation(); setParams({ userId: l.user_id }); }} title="Show only this user's actions">
                              <Avatar src={l.avatar_url} name={l.full_name} size="xs" />
                              <span><span className="block text-sm">{l.full_name}</span><span className="block text-xs capitalize text-slate-400">{l.role}</span></span>
                            </button>
                          ) : <span className="text-slate-400">System</span>}
                        </td>
                        <td><Badge tone={GROUP_TONE[group] || 'gray'}>{titleCase(group)}</Badge><span className="ml-2 text-sm">{actionLabel(l.action)}</span></td>
                        <td className="hidden text-xs md:table-cell">
                          {l.entity_type ? (to ? <Link to={to} onClick={(e) => e.stopPropagation()} className="link">{titleCase(l.entity_type)} #{l.entity_id}</Link> : `${titleCase(l.entity_type)}${l.entity_id ? ` #${l.entity_id}` : ''}`) : '—'}
                        </td>
                        <td className="hidden text-xs text-slate-500 lg:table-cell">{l.ip_address || '—'}</td>
                      </tr>
                      {isOpen && (
                        <tr className="bg-slate-50">
                          <td />
                          <td colSpan={5} className="whitespace-normal pb-4">
                            <p className="mb-2 text-xs text-slate-400">Action key <span className="font-medium text-slate-600">{l.action}</span>{l.email ? <> · {l.email}</> : null}</p>
                            <DetailsView details={l.details} />
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        <Pagination meta={meta} onChange={(p) => setParams({ page: p }, { keepPage: true })} />
      </div>
    </>
  );
}
