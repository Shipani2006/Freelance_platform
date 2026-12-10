import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BadgeCheck, Ban, CheckCircle2, ExternalLink, Users } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { adminService } from '../../services/adminService.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import Button from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import Badge, { StatusBadge } from '../../components/ui/Badge.jsx';
import MessageButton from '../../components/common/MessageButton.jsx';
import DataTable, { BulkBar } from '../../components/app/DataTable.jsx';
import Drawer from '../../components/app/Drawer.jsx';
import { AppHeader, DefinitionList, EmptyBlock, ErrorBlock } from '../../components/app/Blocks.jsx';
import { FilterBar, FilterSelect, SearchBox, StatusTabs } from '../../components/app/Filters.jsx';
import { SkeletonText } from '../../components/app/Skeleton.jsx';
import { MiniStat, SectionTitle, actionLabel, runAction, useUrlSort } from '../../components/app/admin/shared.jsx';
import { date, dateTime, money, timeAgo, titleCase } from '../../utils/format.js';

function UserDrawer({ id, onClose, onChanged, onToggle }) {
  const { data: u, loading, error, reload } = useFetch(() => adminService.user(id), [id]);
  const { isOnline } = useSocket() || {};
  const p = u?.profile || {};
  return (
    <Drawer open onClose={onClose} title={u?.full_name || 'User'} subtitle={u ? `${titleCase(u.role)} · ${u.email}` : ''}
      footer={u && u.role !== 'admin' && (
        <>
          <MessageButton userId={u.id} label="Message" size="sm" />
          {u.role === 'freelancer' && <Button size="sm" variant="secondary" icon={ExternalLink} to={`/freelancers/${u.id}`}>Public profile</Button>}
          {u.role === 'client' && <Button size="sm" variant="secondary" icon={ExternalLink} to={`/clients/${u.id}`}>Public profile</Button>}
          <Button size="sm" variant={u.status === 'active' ? 'danger' : 'accent'} icon={u.status === 'active' ? Ban : CheckCircle2}
            onClick={async () => { if (await onToggle(u)) { reload(); onChanged(); } }}>
            {u.status === 'active' ? 'Suspend' : 'Activate'}
          </Button>
        </>
      )}>
      {loading && !u ? <SkeletonText lines={8} /> : error ? <ErrorBlock message={error} onRetry={reload} compact /> : (
        <div>
          <div className="flex items-center gap-4">
            <Avatar src={u.avatar_url} name={u.full_name} size="lg" online={isOnline?.(u.id)} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge status={u.status} />
                {p.is_verified ? <Badge tone="green">Verified</Badge> : null}
                {u.is_demo ? <Badge>Demo data</Badge> : null}
                {!u.email_verified && <Badge tone="yellow">Email not verified</Badge>}
              </div>
              <p className="mt-1 text-sm text-slate-500">Joined {date(u.created_at)} · last sign-in {u.last_login_at ? timeAgo(u.last_login_at) : 'never'}</p>
            </div>
          </div>

          <SectionTitle>Activity summary</SectionTitle>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {u.role === 'client' && <MiniStat label="Jobs posted" value={u.stats.jobs} />}
            {u.role === 'freelancer' && <MiniStat label="Proposals" value={u.stats.proposals} />}
            <MiniStat label="Contracts" value={u.stats.contracts} />
            {u.role === 'client' ? <MiniStat label="Total spent" value={money(u.stats.spent)} /> : <MiniStat label="Total earned" value={money(u.stats.earned)} />}
            <MiniStat label="Reviews received" value={u.stats.reviews} />
            <MiniStat label="Disputes" value={u.stats.disputes} />
            {p.rating_avg !== undefined && <MiniStat label="Rating" value={Number(p.rating_count) ? `${Number(p.rating_avg).toFixed(2)} (${p.rating_count})` : '—'} />}
          </div>

          {u.profile && (
            <>
              <SectionTitle>Profile</SectionTitle>
              {u.role === 'freelancer' ? (
                <DefinitionList items={[
                  ['Title', p.title], ['Hourly rate', p.hourly_rate ? `${money(p.hourly_rate)}/hr` : null],
                  ['Experience', `${titleCase(p.experience_level)} · ${p.years_experience} yrs`], ['Availability', titleCase(p.availability || '')],
                  ['Location', p.location], ['Completed projects', p.completed_projects],
                ]} />
              ) : (
                <DefinitionList items={[['Company', p.company_name], ['Industry', p.industry], ['Location', p.location], ['Website', p.website], ['Phone', p.phone]]} />
              )}
              {u.skills?.length > 0 && <div className="mt-3 flex flex-wrap gap-1.5">{u.skills.map((s) => <Badge key={s.id}>{s.name}</Badge>)}</div>}
            </>
          )}

          {u.contracts?.length > 0 && (
            <>
              <SectionTitle>Recent contracts</SectionTitle>
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-100">
                {u.contracts.map((c) => (
                  <li key={c.id}>
                    <Link to={`/contracts/${c.id}`} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm hover:bg-slate-50">
                      <span className="min-w-0"><span className="block truncate font-medium">{c.title}</span><span className="text-xs text-slate-500">{c.contract_number} · with {c.other_name}</span></span>
                      <span className="shrink-0 text-right"><span className="block text-xs font-semibold tabular-nums">{money(c.agreed_amount)}</span><StatusBadge status={c.status} /></span>
                    </Link>
                  </li>
                ))}
              </ul>
            </>
          )}

          {u.verifications?.length > 0 && (
            <>
              <SectionTitle>Verification requests</SectionTitle>
              <ul className="space-y-1 text-sm">
                {u.verifications.map((v) => <li key={v.id} className="flex justify-between gap-2"><span>{titleCase(v.document_type)} · {date(v.created_at)}</span><StatusBadge status={v.status} /></li>)}
              </ul>
            </>
          )}

          <SectionTitle>Recent activity</SectionTitle>
          {u.logs.length ? (
            <ul className="max-h-64 space-y-2 overflow-y-auto text-sm">
              {u.logs.map((l) => (
                <li key={l.id} className="flex justify-between gap-3">
                  <span className="min-w-0 truncate">{actionLabel(l.action)}{l.entity_type ? <span className="text-slate-400"> · {l.entity_type} #{l.entity_id}</span> : null}</span>
                  <span className="shrink-0 text-xs text-slate-400" title={dateTime(l.created_at)}>{timeAgo(l.created_at)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-slate-500">No recorded activity.</p>}
        </div>
      )}
    </Drawer>
  );
}

export default function AdminUsers() {
  const confirm = useConfirm();
  const [params, setParams] = useQueryParams();
  const [sort, onSort] = useUrlSort(params, setParams);
  const [selected, setSelected] = useState([]);
  const [viewing, setViewing] = useState(null);
  const { data, meta, loading, error, reload } = useFetch(() => adminService.users({ ...params, limit: 15 }), [JSON.stringify(params)]);
  const counts = meta?.counts || {};

  const askReason = (suspend, who) => confirm({
    title: `${suspend ? 'Suspend' : 'Activate'} ${who}?`,
    message: suspend ? 'Suspended users are signed out and cannot sign in, post jobs or send proposals until reactivated.' : 'They will be able to sign in again and are notified by email.',
    danger: suspend, confirmLabel: suspend ? 'Suspend' : 'Activate',
    input: { label: suspend ? 'Reason (kept in the audit log)' : 'Note to the user (optional)', required: suspend },
  });

  const toggle = async (u) => {
    const suspend = u.status === 'active';
    const reason = await askReason(suspend, u.full_name);
    if (reason === false) return false;
    const done = await runAction(() => adminService.setUserStatus(u.id, suspend ? 'suspended' : 'active', reason || undefined), suspend ? 'User suspended' : 'User activated');
    if (done) reload();
    return done;
  };

  const bulk = async (status) => {
    const suspend = status === 'suspended';
    const reason = await askReason(suspend, `${selected.length} user${selected.length > 1 ? 's' : ''}`);
    if (reason === false) return;
    if (await runAction(() => adminService.bulkUserStatus(selected, status, reason || undefined), (r) => r.message)) { setSelected([]); reload(); }
  };

  const columns = [
    {
      key: 'name', header: 'User', sortable: true,
      render: (u) => (
        <div className="flex items-center gap-3">
          <Avatar src={u.avatar_url} name={u.full_name} size="sm" />
          <div className="min-w-0">
            <p className="flex items-center gap-1 font-medium text-slate-900">{u.full_name}{u.is_verified ? <BadgeCheck className="h-4 w-4 text-emerald-600" aria-label="Verified" /> : null}</p>
            <p className="text-xs text-slate-500">{u.email}</p>
          </div>
        </div>
      ),
    },
    { key: 'role', header: 'Role', sortable: true, render: (u) => <span className="capitalize">{u.role}</span> },
    { key: 'status', header: 'Status', sortable: true, render: (u) => <StatusBadge status={u.status} /> },
    { key: 'profile', header: 'Profile', hideBelow: 'lg', render: (u) => (u.role === 'admin' ? '—' : u.profile_completed ? <span className="text-slate-600">Complete</span> : <Badge tone="yellow">Incomplete</Badge>) },
    { key: 'rating', header: 'Rating', sortable: true, align: 'right', hideBelow: 'md', render: (u) => (Number(u.rating_avg) ? `★ ${Number(u.rating_avg).toFixed(1)}` : '—') },
    { key: 'contracts', header: 'Contracts', sortable: true, align: 'right', hideBelow: 'md' },
    { key: 'last_login', header: 'Last seen', sortable: true, hideBelow: 'lg', render: (u) => (u.last_login_at ? <span title={dateTime(u.last_login_at)}>{timeAgo(u.last_login_at)}</span> : <span className="text-slate-400">Never</span>) },
    { key: 'created', header: 'Joined', sortable: true, hideBelow: 'sm', render: (u) => date(u.created_at) },
    {
      key: 'actions', header: <span className="sr-only">Actions</span>, align: 'right',
      render: (u) => (
        <div className="flex justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {u.role !== 'admin' && (
            <Button size="sm" variant="ghost" className={u.status === 'active' ? 'text-red-600' : 'text-emerald-700'} onClick={() => toggle(u)}>
              {u.status === 'active' ? 'Suspend' : 'Activate'}
            </Button>
          )}
        </div>
      ),
    },
  ];

  return (
    <>
      <AppHeader title="Users" subtitle={`${counts.role?.all ?? '…'} accounts · ${counts.status?.suspended || 0} suspended`} />
      <StatusTabs className="mb-4" value={params.role || ''} onChange={(v) => { setSelected([]); setParams({ role: v }); }}
        tabs={[
          { value: '', label: 'Everyone', count: counts.role?.all },
          { value: 'client', label: 'Clients', count: counts.role?.client || 0 },
          { value: 'freelancer', label: 'Freelancers', count: counts.role?.freelancer || 0 },
          { value: 'admin', label: 'Admins', count: counts.role?.admin || 0 },
        ]} />
      <div className="card overflow-hidden">
        <FilterBar right={<span className="text-xs text-slate-500">{meta ? `${meta.total} result${meta.total === 1 ? '' : 's'}` : ''}</span>}>
          <SearchBox value={params.q || ''} onChange={(q) => setParams({ q })} placeholder="Search name or email" />
          <FilterSelect label="Status" value={params.status || ''} onChange={(status) => setParams({ status })} className="w-40"
            options={[{ value: '', label: 'Any status' }, { value: 'active', label: `Active (${counts.status?.active || 0})` }, { value: 'suspended', label: `Suspended (${counts.status?.suspended || 0})` }]} />
          <FilterSelect label="Verification" value={params.verified || ''} onChange={(verified) => setParams({ verified })} className="w-44"
            options={[{ value: '', label: 'Any verification' }, { value: 'true', label: 'Verified freelancers' }]} />
        </FilterBar>
        <BulkBar count={selected.length} onClear={() => setSelected([])}>
          <Button size="sm" variant="danger" icon={Ban} onClick={() => bulk('suspended')}>Suspend</Button>
          <Button size="sm" variant="secondary" icon={CheckCircle2} onClick={() => bulk('active')}>Activate</Button>
        </BulkBar>
        <DataTable
          columns={columns} rows={data} loading={loading} error={error} onRetry={reload}
          sort={sort} onSort={onSort}
          selectable selected={selected} onSelect={setSelected}
          onRowClick={(u) => setViewing(u.id)}
          rowClass={(u) => (u.status === 'suspended' ? 'bg-red-50/40' : '')}
          empty={<EmptyBlock icon={Users} title="No users match" message="Try a different search or clear the filters." action={<Button variant="secondary" size="sm" onClick={() => setParams({ q: '', status: '', role: '', verified: '' })}>Clear filters</Button>} />}
        />
        <Pagination meta={meta} onChange={(p) => setParams({ page: p }, { keepPage: true })} />
      </div>
      {viewing && <UserDrawer id={viewing} onClose={() => setViewing(null)} onChanged={reload} onToggle={toggle} />}
    </>
  );
}
