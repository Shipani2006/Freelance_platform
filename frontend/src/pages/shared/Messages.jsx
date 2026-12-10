import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Check, CheckCheck, MessageSquare, Paperclip, Search, Send, X } from 'lucide-react';
import { messageService } from '../../services/messageService.js';
import { errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSocket } from '../../context/SocketContext.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import Spinner, { PageLoader } from '../../components/ui/Spinner.jsx';
import EmptyState, { ErrorState } from '../../components/ui/EmptyState.jsx';
import { AttachmentList } from '../../components/ui/FileInput.jsx';
import { date, fileSize, time, timeAgo, titleCase } from '../../utils/format.js';

function ConversationList({ items, activeId, onSelect, q, setQ, isOnline }) {
  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-slate-100 p-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input className="input pl-9" placeholder="Search conversations" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
      </div>
      <ul className="flex-1 overflow-y-auto">
        {!items.length && <li className="p-6 text-center text-sm text-slate-500">No conversations</li>}
        {items.map((c) => (
          <li key={c.id}>
            <button type="button" onClick={() => onSelect(c.id)} className={`flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-slate-50 ${activeId === c.id ? 'bg-accent-50' : ''}`}>
              <Avatar src={c.other_avatar} name={c.other_name} size="sm" online={isOnline(c.other_id)} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className={`truncate text-sm ${c.unread ? 'font-bold' : 'font-medium'}`}>{c.other_name}</p>
                  <span className="shrink-0 text-[11px] text-slate-400">{c.last_message_at ? timeAgo(c.last_message_at) : ''}</span>
                </div>
                <p className="truncate text-xs text-slate-500">{c.contract_title || c.job_title || titleCase(c.other_role)}</p>
                <div className="flex items-center justify-between gap-2">
                  <p className={`truncate text-xs ${c.unread ? 'text-slate-800' : 'text-slate-400'}`}>{c.last_body || (c.last_message_at ? '📎 Attachment' : 'No messages yet')}</p>
                  {c.unread > 0 && <span className="rounded-full bg-accent-500 px-1.5 text-[11px] font-semibold text-white">{c.unread}</span>}
                </div>
              </div>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Chat({ conversationId, onBack, onActivity }) {
  const { user } = useAuth();
  const { socket, isOnline, refreshCounts, setActiveConversation } = useSocket();
  const [conv, setConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [text, setText] = useState('');
  const [files, setFiles] = useState([]);
  const [sending, setSending] = useState(false);
  const [typing, setTyping] = useState(false);
  const bottom = useRef(null);
  const fileRef = useRef(null);
  const lastTyping = useRef(0);
  const typingTimer = useRef(null);

  const other = conv?.participants.find((p) => p.id !== user.id);

  const markRead = useCallback(async () => {
    try { await messageService.markRead(conversationId); refreshCounts(); onActivity(); } catch { /* ignore */ }
  }, [conversationId, refreshCounts, onActivity]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true); setError(null); setMessages([]); setConv(null);
    setActiveConversation(conversationId);
    Promise.all([messageService.get(conversationId), messageService.messages(conversationId, { limit: 30 })])
      .then(([c, m]) => {
        if (cancelled) return;
        setConv(c); setMessages(m.messages); setHasMore(m.hasMore);
        markRead();
      })
      .catch((err) => !cancelled && setError(errorMessage(err)))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; setActiveConversation(null); };
  }, [conversationId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!socket) return undefined;
    const onNew = (m) => {
      if (m.conversation_id !== conversationId) return;
      setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
      if (m.sender_id !== user.id) { setTyping(false); markRead(); }
    };
    const onRead = ({ conversationId: cid, readAt }) => {
      if (cid !== conversationId) return;
      setMessages((prev) => prev.map((m) => (m.sender_id === user.id && !m.read_at ? { ...m, read_at: readAt } : m)));
    };
    const onTyping = ({ conversationId: cid, userId }) => {
      if (cid !== conversationId || userId === user.id) return;
      setTyping(true);
      clearTimeout(typingTimer.current);
      typingTimer.current = setTimeout(() => setTyping(false), 3000);
    };
    socket.on('message:new', onNew);
    socket.on('message:read', onRead);
    socket.on('typing', onTyping);
    return () => { socket.off('message:new', onNew); socket.off('message:read', onRead); socket.off('typing', onTyping); };
  }, [socket, conversationId, user.id, markRead]);

  useEffect(() => { bottom.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages.length, typing]);

  const loadOlder = async () => {
    try {
      const m = await messageService.messages(conversationId, { before: messages[0]?.id, limit: 30 });
      setMessages((prev) => [...m.messages, ...prev]); setHasMore(m.hasMore);
    } catch (err) { toast.error(errorMessage(err)); }
  };

  const onType = (e) => {
    setText(e.target.value);
    if (socket && Date.now() - lastTyping.current > 1500) { lastTyping.current = Date.now(); socket.emit('typing', { conversationId }); }
  };

  const send = async (e) => {
    e?.preventDefault();
    if (!text.trim() && !files.length) return;
    setSending(true);
    try {
      const msg = await messageService.send(conversationId, text.trim(), files);
      setMessages((prev) => (prev.some((x) => x.id === msg.id) ? prev : [...prev, msg]));
      setText(''); setFiles([]);
      onActivity();
    } catch (err) { toast.error(errorMessage(err)); } finally { setSending(false); }
  };

  const addFiles = (e) => {
    const picked = [...e.target.files];
    e.target.value = '';
    const tooBig = picked.find((f) => f.size > 10 * 1024 * 1024);
    if (tooBig) return toast.error(`${tooBig.name} is larger than 10 MB`);
    setFiles((f) => [...f, ...picked].slice(0, 5));
    return null;
  };

  if (loading) return <div className="flex h-full items-center justify-center"><Spinner /></div>;
  if (error) return <ErrorState message={error} />;
  const lastOwnRead = [...messages].reverse().find((m) => m.sender_id === user.id);

  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
        <button type="button" className="rounded p-1 hover:bg-slate-100 md:hidden" onClick={onBack} aria-label="Back"><ArrowLeft className="h-5 w-5" /></button>
        <Avatar src={other?.avatar_url} name={other?.full_name} size="sm" online={isOnline(other?.id)} />
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{other?.full_name}</p>
          <p className="truncate text-xs text-slate-500">
            {typing ? <span className="text-accent-600">typing…</span> : isOnline(other?.id) ? 'Online' : 'Offline'}
            {conv.contract_id ? <> · <Link to={`/contracts/${conv.contract_id}`} className="link">{conv.contract_title}</Link></> : conv.job_id ? <> · <Link to={`/jobs/${conv.job_id}`} className="link">{conv.job_title}</Link></> : null}
          </p>
        </div>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4">
        {hasMore && <div className="text-center"><button type="button" onClick={loadOlder} className="text-xs link">Load earlier messages</button></div>}
        {!messages.length && <p className="py-10 text-center text-sm text-slate-500">Say hello 👋</p>}
        {messages.map((m, i) => {
          const mine = m.sender_id === user.id;
          const newDay = i === 0 || date(messages[i - 1].created_at) !== date(m.created_at);
          return (
            <div key={m.id}>
              {newDay && <p className="my-2 text-center text-[11px] uppercase tracking-wide text-slate-400">{date(m.created_at)}</p>}
              <div className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm shadow-sm ${mine ? 'rounded-br-sm bg-navy-800 text-white' : 'rounded-bl-sm bg-white text-slate-800'}`}>
                  {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
                  {m.attachments?.length > 0 && <div className={`mt-1 ${mine ? '[&_a]:text-white' : ''}`}><AttachmentList items={m.attachments} /></div>}
                  <p className={`mt-1 flex items-center justify-end gap-1 text-[10px] ${mine ? 'text-navy-200' : 'text-slate-400'}`}>
                    {time(m.created_at)}
                    {mine && (m.read_at ? <CheckCheck className="h-3.5 w-3.5 text-accent-300" title="Read" /> : <Check className="h-3.5 w-3.5" title="Sent" />)}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
        {lastOwnRead?.read_at && <p className="text-right text-[11px] text-slate-400">Seen {timeAgo(lastOwnRead.read_at)}</p>}
        {typing && <p className="text-xs italic text-slate-400">{other?.full_name} is typing…</p>}
        <div ref={bottom} />
      </div>

      <form onSubmit={send} className="border-t border-slate-100 p-3">
        {files.length > 0 && (
          <ul className="mb-2 flex flex-wrap gap-2">
            {files.map((f, i) => (
              <li key={`${f.name}-${i}`} className="flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-xs">
                {f.name} ({fileSize(f.size)})
                <button type="button" onClick={() => setFiles((x) => x.filter((_, j) => j !== i))} aria-label="Remove file"><X className="h-3 w-3" /></button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex items-end gap-2">
          <button type="button" className="rounded-lg p-2.5 text-slate-500 hover:bg-slate-100" onClick={() => fileRef.current?.click()} aria-label="Attach files"><Paperclip className="h-5 w-5" /></button>
          <input ref={fileRef} type="file" multiple className="hidden" onChange={addFiles} />
          <textarea className="input max-h-32 min-h-[42px] flex-1 resize-none" rows={1} placeholder="Type a message…" value={text} onChange={onType}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }} />
          <button type="submit" disabled={sending || (!text.trim() && !files.length)} className="rounded-lg bg-accent-600 p-2.5 text-white hover:bg-accent-700 disabled:opacity-50" aria-label="Send">
            {sending ? <Spinner className="h-5 w-5" /> : <Send className="h-5 w-5" />}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function Messages() {
  const [params, setParams] = useSearchParams();
  const { socket, isOnline } = useSocket();
  const [items, setItems] = useState(null);
  const [error, setError] = useState(null);
  const [q, setQ] = useState('');
  const activeId = Number(params.get('c')) || null;

  const load = useCallback(() => {
    messageService.conversations().then(setItems).catch((err) => setError(errorMessage(err)));
  }, []);
  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (!socket) return undefined;
    const refresh = () => load();
    socket.on('message:new', refresh);
    return () => socket.off('message:new', refresh);
  }, [socket, load]);

  if (error) return <div className="card"><ErrorState message={error} onRetry={load} /></div>;
  if (!items) return <PageLoader />;
  const filtered = items.filter((c) => !q || `${c.other_name} ${c.job_title || ''} ${c.contract_title || ''}`.toLowerCase().includes(q.toLowerCase()));

  return (
    <div className="card flex h-[calc(100vh-9rem)] min-h-[480px] overflow-hidden">
      <div className={`w-full border-r border-slate-100 md:block md:w-80 ${activeId ? 'hidden' : 'block'}`}>
        <ConversationList items={filtered} activeId={activeId} onSelect={(id) => setParams({ c: id })} q={q} setQ={setQ} isOnline={isOnline} />
      </div>
      <div className={`flex-1 ${activeId ? 'block' : 'hidden md:block'}`}>
        {activeId ? <Chat key={activeId} conversationId={activeId} onBack={() => setParams({})} onActivity={load} />
          : <div className="flex h-full items-center justify-center"><EmptyState icon={MessageSquare} title="Your messages" message={items.length ? 'Select a conversation to start chatting.' : 'Conversations start from a job, proposal, contract or freelancer profile.'} /></div>}
      </div>
    </div>
  );
}
