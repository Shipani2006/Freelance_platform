import { FileText, Briefcase, MessageSquarePlus, Paperclip } from 'lucide-react';
import Avatar from '../../components/ui/Avatar.jsx';
import { SearchBox, StatusTabs } from '../../components/app/Filters.jsx';
import { Skeleton } from '../../components/app/Skeleton.jsx';
import { EmptyBlock } from '../../components/app/Blocks.jsx';
import { titleCase } from '../../utils/format.js';
import { listTime } from './chatUtils.js';

function Preview({ c, meId }) {
  const mine = c.last_sender_id === meId;
  if (!c.last_message_at || (!c.last_body && !Number(c.last_files))) return <span className="italic text-slate-400">No messages yet</span>;
  return (
    <>
      {mine && <span className="text-slate-400">You: </span>}
      {c.last_body || <span className="inline-flex items-center gap-1"><Paperclip className="inline h-3 w-3" />Attachment</span>}
    </>
  );
}

export default function ConversationList({ items, loading, activeId, onSelect, q, setQ, filter, setFilter, isOnline, typingIds, meId }) {
  const unreadTotal = (items || []).filter((c) => Number(c.unread) > 0).length;
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="space-y-3 border-b border-slate-100 p-4">
        <div className="flex items-baseline justify-between">
          <h1 className="text-lg font-bold text-slate-900">Messages</h1>
          {unreadTotal > 0 && <span className="text-xs font-medium text-slate-500">{unreadTotal} unread</span>}
        </div>
        <SearchBox value={q} onChange={setQ} placeholder="Search people, jobs, contracts" className="w-full" delay={150} />
        <StatusTabs value={filter} onChange={setFilter} tabs={[{ value: 'all', label: 'All', count: items?.length }, { value: 'unread', label: 'Unread', count: unreadTotal }]} />
      </div>
      <ul className="min-h-0 flex-1 overflow-y-auto" aria-label="Conversations">
        {loading && !items && Array.from({ length: 6 }, (_, i) => (
          <li key={i} className="flex gap-3 px-4 py-3.5">
            <Skeleton className="h-10 w-10 shrink-0 rounded-full" />
            <div className="flex-1 space-y-2"><Skeleton className="h-3.5 w-1/2" /><Skeleton className="h-3 w-4/5" /></div>
          </li>
        ))}
        {items && !items.length && (
          <li>
            <EmptyBlock compact icon={MessageSquarePlus} title={q || filter === 'unread' ? 'No matching conversations' : 'No conversations yet'}
              message={q || filter === 'unread' ? 'Try another search or switch to All.' : 'Message a freelancer from their profile, or a client from a proposal or contract.'} />
          </li>
        )}
        {items?.map((c) => {
          const active = activeId === c.id;
          const unread = Number(c.unread) > 0;
          const context = c.contract_title ? { icon: FileText, label: c.contract_number || 'Contract', title: c.contract_title } : c.job_title ? { icon: Briefcase, label: 'Job', title: c.job_title } : null;
          return (
            <li key={c.id}>
              <button type="button" onClick={() => onSelect(c.id)} aria-current={active ? 'true' : undefined}
                className={`relative flex w-full gap-3 px-4 py-3.5 text-left transition focus:outline-none focus-visible:bg-slate-100 ${active ? 'bg-navy-50' : 'hover:bg-slate-50'}`}>
                {active && <span className="absolute inset-y-2 left-0 w-1 rounded-r bg-navy-700" aria-hidden="true" />}
                <Avatar src={c.other_avatar} name={c.other_name} size="md" online={isOnline(c.other_id)} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className={`truncate text-sm ${unread ? 'font-bold text-slate-900' : 'font-semibold text-slate-800'}`}>{c.other_name}</p>
                    <span className={`shrink-0 text-[11px] ${unread ? 'font-semibold text-navy-700' : 'text-slate-400'}`}>{listTime(c.last_message_at || c.created_at)}</span>
                  </div>
                  <div className="mt-0.5 flex items-center justify-between gap-2">
                    <p className={`truncate text-[13px] ${unread ? 'text-slate-800' : 'text-slate-500'}`}>
                      {typingIds.has(c.id) ? <span className="font-medium text-emerald-700">typing…</span> : <Preview c={c} meId={meId} />}
                    </p>
                    {unread && <span className="min-w-[20px] shrink-0 rounded-full bg-navy-700 px-1.5 text-center text-[11px] font-semibold leading-5 text-white">{c.unread > 99 ? '99+' : c.unread}</span>}
                  </div>
                  <p className="mt-1 flex items-center gap-1 truncate text-[11px] text-slate-400">
                    {context ? <><context.icon className="h-3 w-3 shrink-0" /><span className="truncate">{context.title}</span></> : titleCase(c.other_role)}
                  </p>
                </div>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
