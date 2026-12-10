import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertTriangle, Bell, BellOff, CheckCheck, CreditCard, FileText, Mail, MailOpen, MessageSquare, Send, Settings, Star, Trash2, UserCog,
} from 'lucide-react';
import useFetch from '../../hooks/useFetch.js';
import useQueryParams from '../../hooks/useQueryParams.js';
import { notificationService } from '../../services/notificationService.js';
import { errorMessage } from '../../services/api.js';
import { useSocket } from '../../context/SocketContext.jsx';
import { useConfirm } from '../../context/ConfirmContext.jsx';
import Button from '../../components/ui/Button.jsx';
import Pagination from '../../components/ui/Pagination.jsx';
import { AppHeader, EmptyBlock, ErrorBlock } from '../../components/app/Blocks.jsx';
import { StatusTabs, FilterSelect } from '../../components/app/Filters.jsx';
import { SkeletonRows } from '../../components/app/Skeleton.jsx';
import { dateTime, time } from '../../utils/format.js';
import { dayLabel } from '../messages/chatUtils.js';

export const CATEGORY_META = {
  messages: { label: 'Messages', icon: MessageSquare, tone: 'bg-sky-50 text-sky-700' },
  proposals: { label: 'Proposals', icon: Send, tone: 'bg-indigo-50 text-indigo-700' },
  contracts: { label: 'Contracts', icon: FileText, tone: 'bg-navy-50 text-navy-700' },
  payments: { label: 'Payments', icon: CreditCard, tone: 'bg-emerald-50 text-emerald-700' },
  disputes: { label: 'Disputes', icon: AlertTriangle, tone: 'bg-rose-50 text-rose-700' },
  reviews: { label: 'Reviews', icon: Star, tone: 'bg-amber-50 text-amber-700' },
  account: { label: 'Account', icon: UserCog, tone: 'bg-slate-100 text-slate-600' },
};

export default function Notifications() {
  const navigate = useNavigate();
  const confirm = useConfirm();
  const { socket, refreshCounts } = useSocket();
  const [params, setParams] = useQueryParams({ view: 'all' });
  const page = Number(params.page) || 1;
  const [busy, setBusy] = useState(false);
  const { data, meta, loading, error, reload, setData } = useFetch(
    () => notificationService.list({ page, limit: 20, unread: params.view === 'unread' ? 'true' : undefined, category: params.category || undefined }),
    [page, params.view, params.category],
  );

  // New notifications appear live on the first page
  useEffect(() => {
    if (!socket) return undefined;
    const onNew = () => { if (page === 1) reload(); };
    socket.on('notification:new', onNew);
    return () => socket.off('notification:new', onNew);
  }, [socket, page, reload]);

  const counts = meta?.counts;
  const groups = useMemo(() => {
    const out = [];
    (data || []).forEach((n) => {
      const label = dayLabel(n.created_at);
      const last = out[out.length - 1];
      if (last?.label === label) last.items.push(n); else out.push({ label, items: [n] });
    });
    return out;
  }, [data]);

  const patchRow = (id, patch) => setData((rows) => rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const toggleRead = async (n) => {
    try {
      if (n.is_read) await notificationService.markUnread(n.id); else await notificationService.markRead(n.id);
      patchRow(n.id, { is_read: n.is_read ? 0 : 1 });
      refreshCounts();
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const remove = async (n) => {
    try {
      await notificationService.remove(n.id);
      setData((rows) => rows.filter((r) => r.id !== n.id));
      toast.success('Notification deleted');
      refreshCounts();
      if ((data || []).length === 1 && page > 1) setParams({ page: page - 1 }, { keepPage: true });
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const readAll = async () => {
    if (!counts?.all.unread) return;
    if (!(await confirm({ title: 'Mark everything as read?', message: `${counts.all.unread} unread notification${counts.all.unread === 1 ? '' : 's'} will be marked as read.`, confirmLabel: 'Mark all as read' }))) return;
    setBusy(true);
    try { await notificationService.markAllRead(); toast.success('All notifications marked as read'); refreshCounts(); reload(); } catch (err) { toast.error(errorMessage(err)); } finally { setBusy(false); }
  };

  const open = async (n) => {
    if (!n.is_read) {
      try { await notificationService.markRead(n.id); patchRow(n.id, { is_read: 1 }); refreshCounts(); } catch { /* ignore */ }
    }
    if (n.link) navigate(n.link);
  };

  const filtered = params.view === 'unread' || params.category;
  const categoryOptions = [{ value: '', label: 'All types' }, ...Object.entries(CATEGORY_META).map(([value, m]) => ({ value, label: `${m.label}${counts ? ` (${counts[value]?.total || 0})` : ''}` }))];

  return (
    <>
      <AppHeader title="Notifications" subtitle="Updates about your jobs, proposals, contracts, payments, disputes and messages."
        actions={(
          <>
            <Button variant="secondary" icon={Settings} to="/settings?tab=notifications">Email preferences</Button>
            <Button variant="secondary" icon={CheckCheck} loading={busy} disabled={!counts?.all.unread} onClick={readAll}>Mark all as read</Button>
          </>
        )} />

      <div className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
          <StatusTabs value={params.view} onChange={(v) => setParams({ view: v === 'all' ? undefined : v })}
            tabs={[{ value: 'all', label: 'All', count: counts?.all.total }, { value: 'unread', label: 'Unread', count: counts?.all.unread }]} />
          <FilterSelect label="Notification type" value={params.category || ''} onChange={(v) => setParams({ category: v })} options={categoryOptions} className="sm:w-56" />
        </div>
        {counts && (
          <div className="hidden flex-wrap gap-2 border-b border-slate-100 px-4 py-2.5 lg:flex">
            {Object.entries(CATEGORY_META).filter(([k]) => counts[k]?.total).map(([k, m]) => (
              <button key={k} type="button" onClick={() => setParams({ category: params.category === k ? '' : k })}
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset transition ${params.category === k ? 'bg-navy-800 text-white ring-navy-800' : 'bg-white text-slate-600 ring-slate-200 hover:ring-slate-300'}`}>
                <m.icon className="h-3.5 w-3.5" />{m.label}
                {counts[k].unread > 0 && <span className={`rounded-full px-1.5 tabular-nums ${params.category === k ? 'bg-white/20' : 'bg-navy-50 text-navy-700'}`}>{counts[k].unread} new</span>}
              </button>
            ))}
          </div>
        )}

        {loading && !data ? <SkeletonRows rows={7} avatar /> : error ? <ErrorBlock message={error} onRetry={reload} /> : !data?.length ? (
          <EmptyBlock icon={filtered ? BellOff : Bell}
            title={params.view === 'unread' ? "You're all caught up" : filtered ? 'Nothing of this type' : 'No notifications yet'}
            message={filtered ? 'Try another filter to see older updates.' : 'Activity on your jobs, proposals, contracts and payments will show up here.'}
            action={filtered && <Button variant="secondary" size="sm" onClick={() => setParams({ view: undefined, category: undefined })}>Show all notifications</Button>} />
        ) : (
          <>
            {groups.map((g) => (
              <section key={g.label} aria-label={g.label}>
                <h2 className="sticky top-16 z-[1] border-b border-slate-100 bg-slate-50/95 px-5 py-1.5 text-xs font-semibold text-slate-500 backdrop-blur">{g.label}</h2>
                <ul className="divide-y divide-slate-100">
                  {g.items.map((n) => {
                    const cat = CATEGORY_META[n.category] || CATEGORY_META.account;
                    return (
                      <li key={n.id} className={`group flex items-start gap-3 px-4 py-3.5 sm:px-5 ${n.is_read ? 'bg-white' : 'bg-navy-50/40'}`}>
                        <span className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${cat.tone}`} title={cat.label}><cat.icon className="h-4 w-4" /></span>
                        <button type="button" onClick={() => open(n)} className="min-w-0 flex-1 text-left focus:outline-none focus-visible:underline">
                          <p className={`flex items-center gap-2 text-sm ${n.is_read ? 'font-medium text-slate-700' : 'font-semibold text-slate-900'}`}>
                            {!n.is_read && <span className="h-2 w-2 shrink-0 rounded-full bg-navy-600" aria-label="Unread" />}
                            <span className="truncate">{n.title}</span>
                          </p>
                          {n.message && <p className="mt-0.5 line-clamp-2 text-sm text-slate-600">{n.message}</p>}
                          <p className="mt-1 text-xs text-slate-400" title={dateTime(n.created_at)}>{time(n.created_at)} · {cat.label}{n.link ? ' · Open' : ''}</p>
                        </button>
                        <div className="flex shrink-0 gap-0.5 sm:opacity-60 sm:transition sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
                          <button type="button" className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800" title={n.is_read ? 'Mark as unread' : 'Mark as read'} aria-label={n.is_read ? 'Mark as unread' : 'Mark as read'} onClick={() => toggleRead(n)}>
                            {n.is_read ? <Mail className="h-4 w-4" /> : <MailOpen className="h-4 w-4" />}
                          </button>
                          <button type="button" className="rounded-md p-1.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600" title="Delete" aria-label="Delete notification" onClick={() => remove(n)}><Trash2 className="h-4 w-4" /></button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
            <Pagination meta={meta} onChange={(p) => setParams({ page: p }, { keepPage: true })} />
          </>
        )}
      </div>
      <p className="mt-3 text-xs text-slate-500">Choose which updates also reach your inbox in <Link to="/settings?tab=notifications" className="link">email preferences</Link>.</p>
    </>
  );
}
