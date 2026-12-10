import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import { notificationService } from '../../services/notificationService.js';
import { errorMessage } from '../../services/api.js';
import { useSocket } from '../../context/SocketContext.jsx';
import PageHeader from '../../components/ui/PageHeader.jsx';
import Button from '../../components/ui/Button.jsx';
import Tabs from '../../components/ui/Tabs.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import { PageLoader } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import { dateTime, timeAgo } from '../../utils/format.js';

export default function Notifications() {
  const navigate = useNavigate();
  const { refreshCounts } = useSocket();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState('');
  const { data, meta, loading, error, reload, setData } = useFetch(() => notificationService.list({ page, limit: 15, unread: filter === 'unread' ? 'true' : undefined }), [page, filter]);

  const act = async (fn, msg) => {
    try { await fn(); if (msg) toast.success(msg); refreshCounts(); reload(); } catch (err) { toast.error(errorMessage(err)); }
  };
  const open = async (n) => {
    if (!n.is_read) {
      try { await notificationService.markRead(n.id); refreshCounts(); setData((rows) => rows.map((r) => (r.id === n.id ? { ...r, is_read: 1 } : r))); } catch { /* ignore */ }
    }
    if (n.link) navigate(n.link);
  };

  return (
    <>
      <PageHeader title="Notifications" subtitle="Updates about your jobs, proposals, contracts, payments and messages."
        actions={<Button variant="secondary" icon={CheckCheck} onClick={() => act(notificationService.markAllRead, 'All marked as read')}>Mark all as read</Button>} />
      <Tabs tabs={[{ value: '', label: 'All' }, { value: 'unread', label: 'Unread' }]} value={filter} onChange={(v) => { setFilter(v); setPage(1); }} />
      <div className="card overflow-hidden">
        {loading && !data ? <PageLoader /> : error ? <ErrorState message={error} onRetry={reload} /> : !data?.length ? (
          <EmptyState icon={Bell} title={filter ? 'No unread notifications' : 'No notifications yet'} />
        ) : (
          <>
            <ul className="divide-y divide-slate-100">
              {data.map((n) => (
                <li key={n.id} className={`flex items-start gap-3 px-5 py-4 ${n.is_read ? '' : 'bg-accent-50/50'}`}>
                  <span className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${n.is_read ? 'bg-transparent' : 'bg-accent-500'}`} />
                  <button type="button" onClick={() => open(n)} className="min-w-0 flex-1 text-left">
                    <p className={`text-sm ${n.is_read ? 'font-medium' : 'font-semibold'}`}>{n.title}</p>
                    {n.message && <p className="mt-0.5 text-sm text-slate-600">{n.message}</p>}
                    <p className="mt-1 text-xs text-slate-400" title={dateTime(n.created_at)}>{timeAgo(n.created_at)}</p>
                  </button>
                  <div className="flex shrink-0 gap-1">
                    {!n.is_read && <button type="button" className="rounded p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700" title="Mark as read" onClick={() => act(() => notificationService.markRead(n.id))}><CheckCheck className="h-4 w-4" /></button>}
                    <button type="button" className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600" title="Delete" onClick={() => act(() => notificationService.remove(n.id), 'Notification deleted')}><Trash2 className="h-4 w-4" /></button>
                  </div>
                </li>
              ))}
            </ul>
            <Pagination meta={meta} onChange={setPage} />
          </>
        )}
      </div>
    </>
  );
}
