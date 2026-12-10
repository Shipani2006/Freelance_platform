import { useState } from 'react';
import toast from 'react-hot-toast';
import { Download, ScrollText } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { adminService } from '../../services/adminService.js';
import { errorMessage } from '../../services/api.js';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Button from '../../components/ui/Button.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import { dateTime, titleCase } from '../../utils/format.js';

const GROUPS = ['auth', 'job', 'proposal', 'contract', 'milestone', 'payment', 'dispute', 'review', 'admin', 'report'];

export default function AdminLogs() {
  const [params, setParams] = useQueryParams();
  const [q, setQ] = useState(params.q || '');
  const { data, meta, loading, error, reload } = useFetch(() => adminService.logs({ ...params, limit: 25 }), [JSON.stringify(params)]);

  return (
    <>
      <PageHeader title="Activity logs" subtitle="Audit trail of important actions across the platform."
        actions={<Button variant="secondary" icon={Download} onClick={() => adminService.exportLogs(params).catch((e) => toast.error(errorMessage(e)))}>Export CSV</Button>} />
      <div className="mb-4 flex flex-wrap gap-2">
        <form onSubmit={(e) => { e.preventDefault(); setParams({ q: q.trim() }); }} className="flex gap-2"><input className="input w-56" placeholder="User name or email" value={q} onChange={(e) => setQ(e.target.value)} /><Button type="submit" variant="secondary">Search</Button></form>
        <select className="input w-auto" value={params.action || ''} onChange={(e) => setParams({ action: e.target.value })} aria-label="Action group">
          <option value="">All actions</option>{GROUPS.map((g) => <option key={g} value={`${g}.`}>{titleCase(g)}</option>)}
        </select>
      </div>
      <div className="card overflow-hidden">
        {loading && !data ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? <EmptyState icon={ScrollText} title="No log entries" /> : (
          <>
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead><tr><th>Time</th><th>User</th><th>Action</th><th>Entity</th><th>Details</th><th>IP</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {data.map((l) => (
                    <tr key={l.id}>
                      <td className="whitespace-nowrap text-xs">{dateTime(l.created_at)}</td>
                      <td>{l.full_name || 'System'}{l.role && <span className="block text-xs text-slate-500">{l.role}</span>}</td>
                      <td className="font-mono text-xs">{l.action}</td>
                      <td className="text-xs">{l.entity_type ? `${l.entity_type} #${l.entity_id ?? ''}` : '—'}</td>
                      <td className="max-w-xs truncate font-mono text-xs" title={l.details ? JSON.stringify(l.details) : ''}>{l.details ? JSON.stringify(l.details) : '—'}</td>
                      <td className="text-xs">{l.ip_address || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination meta={meta} onChange={(p) => setParams({ page: p }, { keepPage: true })} />
          </>
        )}
      </div>
    </>
  );
}
