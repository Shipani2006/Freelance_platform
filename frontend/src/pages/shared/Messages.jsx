import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MessagesSquare } from 'lucide-react';
import { messageService } from '../../services/messageService.js';
import { errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSocket, REALTIME } from '../../context/SocketContext.jsx';
import { EmptyBlock, ErrorBlock } from '../../components/app/Blocks.jsx';
import ConversationList from '../messages/ConversationList.jsx';
import ChatThread from '../messages/ChatThread.jsx';

/** Two-pane inbox: conversation list + thread. On small screens one pane shows at a time. */
export default function Messages() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const { socket, isOnline } = useSocket();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [typingIds, setTypingIds] = useState(new Set());
  const typingTimers = useRef({});
  const reloadTimer = useRef(null);
  const activeId = Number(params.get('c')) || null;

  const load = useCallback(() => {
    setError(null);
    messageService.conversations().then(setItems).catch((err) => setError(errorMessage(err)));
  }, []);
  useEffect(() => { load(); }, [load]);

  // Coalesce bursts of socket events into one list refresh
  const scheduleReload = useCallback(() => {
    clearTimeout(reloadTimer.current);
    reloadTimer.current = setTimeout(load, 250);
  }, [load]);

  useEffect(() => {
    if (!socket) return undefined;
    const onNew = (m) => {
      // Incoming message clears the sender's typing state
      setTypingIds((prev) => { if (!prev.has(m.conversation_id)) return prev; const n = new Set(prev); n.delete(m.conversation_id); return n; });
      scheduleReload();
    };
    const onTyping = ({ conversationId, userId }) => {
      if (userId === user.id) return;
      setTypingIds((prev) => new Set(prev).add(conversationId));
      clearTimeout(typingTimers.current[conversationId]);
      typingTimers.current[conversationId] = setTimeout(() => setTypingIds((prev) => { const n = new Set(prev); n.delete(conversationId); return n; }), 3500);
    };
    socket.on('message:new', onNew);
    socket.on('typing', onTyping);
    socket.on('connect', load);
    return () => { socket.off('message:new', onNew); socket.off('typing', onTyping); socket.off('connect', load); };
  }, [socket, user.id, load, scheduleReload]);

  // No live socket (serverless hosting): refresh the conversation list periodically instead
  useEffect(() => {
    if (REALTIME) return undefined;
    const timer = setInterval(() => { if (document.visibilityState === 'visible') messageService.conversations().then(setItems).catch(() => {}); }, 10000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => () => { clearTimeout(reloadTimer.current); Object.values(typingTimers.current).forEach(clearTimeout); }, []);

  const filtered = useMemo(() => {
    if (!items) return null;
    const needle = q.trim().toLowerCase();
    return items.filter((c) => (filter !== 'unread' || Number(c.unread) > 0)
      && (!needle || `${c.other_name} ${c.job_title || ''} ${c.contract_title || ''} ${c.contract_number || ''} ${c.last_body || ''}`.toLowerCase().includes(needle)));
  }, [items, q, filter]);

  const select = (id) => setParams({ c: id });

  if (error && !items) return <div className="card"><ErrorBlock message={error} onRetry={load} /></div>;

  return (
    <div className="card flex h-[calc(100dvh-8.5rem)] min-h-[520px] overflow-hidden">
      <aside className={`min-h-0 w-full shrink-0 border-r border-slate-100 md:block md:w-80 lg:w-96 ${activeId ? 'hidden' : 'block'}`}>
        <ConversationList items={filtered} loading={!items} activeId={activeId} onSelect={select} q={q} setQ={setQ}
          filter={filter} setFilter={setFilter} isOnline={isOnline} typingIds={typingIds} meId={user.id} />
      </aside>
      <section className={`min-h-0 min-w-0 flex-1 ${activeId ? 'block' : 'hidden md:block'}`}>
        {activeId ? (
          <ChatThread key={activeId} conversationId={activeId} onBack={() => setParams({})} onActivity={scheduleReload} typing={typingIds.has(activeId)} />
        ) : (
          <div className="flex h-full items-center justify-center bg-slate-50">
            <EmptyBlock icon={MessagesSquare}
              title={items?.length ? 'Pick a conversation' : 'Your inbox is empty'}
              message={items?.length
                ? 'Choose someone on the left to read and reply. New messages arrive here in real time.'
                : user.role === 'client'
                  ? 'Message a freelancer from their profile or from a proposal on your job.'
                  : 'Clients can message you about your proposals; you can reply to any contract from its page.'} />
          </div>
        )}
      </section>
    </div>
  );
}
