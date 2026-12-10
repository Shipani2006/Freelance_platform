import { useState } from 'react';
import toast from 'react-hot-toast';
import { Users } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { adminService } from '../../services/adminService.js';
import { errorMessage } from '../../services/api.js';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Button from '../../components/ui/Button.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Modal from '../../components/ui/Modal.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import Badge, { StatusBadge } from '../../components/ui/Badge.jsx';
import Spinner, { PageLoader } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import { date, dateTime, money, titleCase } from '../../utils/format.js';

function UserModal({ id, onClose }) {
  const { data: u, loading, error } = useFetch(() => adminService.user(id), [id]);
  return (
    <Modal open onClose={onClose} title="User details" size="lg">
      {loading ? <div className="flex justify-center py-8"><Spinner /></div> : error ? <ErrorState message={error} /> : (
        <div className="space-y-4 text-sm">
          <div className="flex items-center gap-3"><Avatar src={u.avatar_url} name={u.full_name} size="lg" /><div><p className="text-lg font-semibold">{u.full_name}</p><p className="text-slate-500">{u.email} · {titleCase(u.role)}</p><StatusBadge status={u.status} /></div></div>
          <div className="grid grid-cols-3 gap-3">
            {[['Jobs', u.stats.jobs], ['Proposals', u.stats.proposals], ['Contracts', u.stats.contracts], ['Spent', money(u.stats.spent)], ['Earned', money(u.stats.earned)], ['Disputes', u.stats.disputes]].map(([k, v]) => (
              <div key={k} className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-500">{k}</p><p className="font-semibold">{v}</p></div>
            ))}
          </div>
          <p className="text-slate-500">Joined {date(u.created_at)} · last login {dateTime(u.last_login_at)} · email {u.email_verified ? 'verified' : 'not verified'}</p>
          <div><p className="mb-1 font-semibold">Recent activity</p>
            <ul className="max-h-48 space-y-1 overflow-y-auto text-xs">{u.logs.map((l) => <li key={l.id}>{dateTime(l.created_at)} · {l.action}{l.entity_type ? ` (${l.entity_type} #${l.entity_id})` : ''}</li>)}</ul>
          </div>
        </div>
      )}
    </Modal>
  );
}

export default function AdminUsers() {
  const confirm = useConfirm();
  const [params, setParams] = useQueryParams();
  const [q, setQ] = useState(params.q || '');
  const [viewing, setViewing] = useState(null);
  const { data, meta, loading, error, reload } = useFetch(() => adminService.users({ ...params, limit: 15 }), [JSON.stringify(params)]);

  const toggle = async (u) => {
    const suspend = u.status === 'active';
    const reason = await confirm({ title: `${suspend ? 'Suspend' : 'Activate'} ${u.full_name}?`, message: suspend ? 'The user will be logged out and cannot sign in.' : 'The user will be able to sign in again.', danger: suspend, confirmLabel: suspend ? 'Suspend' : 'Activate', input: { label: 'Reason', required: suspend } });
    if (reason === false) return;
    try { await adminService.setUserStatus(u.id, suspend ? 'suspended' : 'active', reason || undefined); toast.success(suspend ? 'User suspended' : 'User activated'); reload(); } catch (err) { toast.error(errorMessage(err)); }
  };

  return (
    <>
      <PageHeader title="Users" subtitle="Manage client and freelancer accounts." />
      <div className="mb-4 flex flex-wrap gap-2">
        <form onSubmit={(e) => { e.preventDefault(); setParams({ q: q.trim() }); }} className="flex gap-2"><input className="input w-64" placeholder="Name or email" value={q} onChange={(e) => setQ(e.target.value)} /><Button type="submit" variant="secondary">Search</Button></form>
        <select className="input w-auto" value={params.role || ''} onChange={(e) => setParams({ role: e.target.value })} aria-label="Role"><option value="">All roles</option><option value="client">Clients</option><option value="freelancer">Freelancers</option><option value="admin">Admins</option></select>
        <select className="input w-auto" value={params.status || ''} onChange={(e) => setParams({ status: e.target.value })} aria-label="Status"><option value="">Any status</option><option value="active">Active</option><option value="suspended">Suspended</option></select>
      </div>
      <div className="card overflow-hidden">
        {loading && !data ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? <EmptyState icon={Users} title="No users found" /> : (
          <>
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead><tr><th>User</th><th>Role</th><th>Status</th><th>Profile</th><th>Contracts</th><th>Joined</th><th className="text-right">Actions</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {data.map((u) => (
                    <tr key={u.id}>
                      <td><div className="flex items-center gap-2"><Avatar src={u.avatar_url} name={u.full_name} size="sm" /><div><p className="font-medium">{u.full_name}{u.is_demo ? <Badge className="ml-1">demo</Badge> : null}</p><p className="text-xs text-slate-500">{u.email}</p></div></div></td>
                      <td>{titleCase(u.role)}{u.is_verified ? <Badge tone="green" className="ml-1">verified</Badge> : null}</td>
                      <td><StatusBadge status={u.status} /></td>
                      <td>{u.profile_completed ? 'Complete' : 'Incomplete'}{u.rating_avg ? ` · ★ ${Number(u.rating_avg).toFixed(1)}` : ''}</td>
                      <td>{u.contracts}</td>
                      <td>{date(u.created_at)}</td>
                      <td className="text-right"><div className="flex justify-end gap-1">
                        <Button size="sm" variant="ghost" onClick={() => setViewing(u.id)}>View</Button>
                        {u.role !== 'admin' && <Button size="sm" variant={u.status === 'active' ? 'ghost' : 'secondary'} className={u.status === 'active' ? 'text-red-600' : ''} onClick={() => toggle(u)}>{u.status === 'active' ? 'Suspend' : 'Activate'}</Button>}
                      </div></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={meta} onChange={(p) => setParams({ page: p }, { keepPage: true })} />
          </>
        )}
      </div>
      {viewing && <UserModal id={viewing} onClose={() => setViewing(null)} />}
    </>
  );
}
