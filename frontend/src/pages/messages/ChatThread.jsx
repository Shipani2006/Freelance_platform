import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { ArrowLeft, Check, CheckCheck, Download, ExternalLink, FileText, Loader2, UploadCloud } from 'lucide-react';
import { messageService } from '../../services/messageService.js';
import { errorMessage } from '../../services/api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSocket, REALTIME } from '../../context/SocketContext.jsx';
import Avatar from '../../components/ui/Avatar.jsx';
import { StatusBadge } from '../../components/ui/Badge.jsx';
import { Skeleton } from '../../components/app/Skeleton.jsx';
import { ErrorBlock } from '../../components/app/Blocks.jsx';
import { fileSize, time, timeAgo, titleCase } from '../../utils/format.js';
import Composer, { mergeFiles } from './Composer.jsx';
import { continues, dayLabel, isImage, sameDay } from './chatUtils.js';

function Attachments({ items, mine }) {
  const images = items.filter(isImage);
  const files = items.filter((a) => !isImage(a));
  return (
    <div className="mt-1 space-y-1.5">
      {images.length > 0 && (
        <div className={`grid gap-1 ${images.length > 1 ? 'grid-cols-2' : ''}`}>
          {images.map((a) => (
            <a key={a.id} href={a.file_path} target="_blank" rel="noreferrer" className="block overflow-hidden rounded-lg bg-black/5" title={a.file_name}>
              <img src={a.file_path} alt={a.file_name} loading="lazy" className="max-h-56 w-full object-cover" />
            </a>
          ))}
        </div>
      )}
      {files.map((a) => (
        <a key={a.id} href={a.file_path} target="_blank" rel="noreferrer" download={a.file_name}
          className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs ${mine ? 'bg-white/10 hover:bg-white/20' : 'bg-slate-100 hover:bg-slate-200'}`}>
          <FileText className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1"><span className="block truncate font-medium">{a.file_name}</span><span className={mine ? 'text-navy-200' : 'text-slate-500'}>{fileSize(a.size_bytes)}</span></span>
          <Download className="h-3.5 w-3.5 shrink-0 opacity-70" />
        </a>
      ))}
    </div>
  );
}

function TypingBubble({ name }) {
  return (
    <div className="flex items-end gap-2" aria-live="polite">
      <div className="flex items-center gap-1 rounded-2xl rounded-bl-md bg-white px-4 py-3 shadow-sm ring-1 ring-slate-100">
        <span className="sr-only">{name} is typing</span>
        {[0, 150, 300].map((d) => <span key={d} className="h-1.5 w-1.5 animate-bounce rounded-full bg-slate-400 motion-reduce:animate-none" style={{ animationDelay: `${d}ms` }} />)}
      </div>
    </div>
  );
}

function ThreadSkeleton() {
  return (
    <div className="flex-1 space-y-4 bg-slate-50 p-5">
      {['w-3/5', 'w-2/5', 'w-2/3', 'w-1/3', 'w-1/2'].map((w, i) => (
        <div key={w} className={`flex ${i % 2 ? 'justify-end' : ''}`}><Skeleton className={`h-12 rounded-2xl ${w}`} /></div>
      ))}
    </div>
  );
}

export default function ChatThread({ conversationId, onBack, onActivity, typing }) {
  const { user } = useAuth();
  const { socket, isOnline, refreshCounts, setActiveConversation } = useSocket();
  const [conv, setConv] = useState(null);
  const [messages, setMessages] = useState([]);
  const [hasMore, setHasMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [error, setError] = useState(null);
  const [files, setFiles] = useState([]);
  const [sending, setSending] = useState(false);
  const [dragging, setDragging] = useState(false);
  const scroller = useRef(null);
  const stickToBottom = useRef(true);
  const prevHeight = useRef(null);
  const lastTyping = useRef(0);

  const other = conv?.participants?.find((p) => p.id !== user.id);

  const markRead = useCallback(async () => {
    try { await messageService.markRead(conversationId); refreshCounts(); onActivity(); } catch { /* ignore */ }
  }, [conversationId, refreshCounts, onActivity]);

  const load = useCallback(() => {
    let cancelled = false;
    setLoading(true); setError(null);
    Promise.all([messageService.get(conversationId), messageService.messages(conversationId, { limit: 30 })])
      .then(([c, m]) => {
        if (cancelled) return;
        setConv(c); setMessages(m.messages); setHasMore(m.hasMore);
        stickToBottom.current = true;
        if (m.messages.some((x) => x.sender_id !== user.id && !x.read_at)) markRead();
      })
      .catch((err) => !cancelled && setError(errorMessage(err)))
      .finally(() => !cancelled && setLoading(false));
    return () => { cancelled = true; };
  }, [conversationId, user.id, markRead]);

  useEffect(() => {
    setActiveConversation(conversationId);
    const cancel = load();
    return () => { cancel(); setActiveConversation(null); };
  }, [conversationId]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!socket) return undefined;
    const onNew = (m) => {
      if (m.conversation_id !== conversationId) return;
      const el = scroller.current;
      stickToBottom.current = m.sender_id === user.id || !el || el.scrollHeight - el.scrollTop - el.clientHeight < 160;
      setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m]));
      if (m.sender_id !== user.id && document.visibilityState === 'visible') markRead();
    };
    const onRead = ({ conversationId: cid, readerId, readAt }) => {
      if (Number(cid) !== conversationId || readerId === user.id) return;
      setMessages((prev) => prev.map((m) => (m.sender_id === user.id && !m.read_at ? { ...m, read_at: readAt } : m)));
    };
    const onVisible = () => { if (document.visibilityState === 'visible') markRead(); };
    socket.on('message:new', onNew);
    socket.on('message:read', onRead);
    document.addEventListener('visibilitychange', onVisible);
    return () => { socket.off('message:new', onNew); socket.off('message:read', onRead); document.removeEventListener('visibilitychange', onVisible); };
  }, [socket, conversationId, user.id, markRead]);

  // No live socket (serverless hosting): poll the open conversation for new messages and read receipts
  const messagesRef = useRef(messages);
  messagesRef.current = messages;
  useEffect(() => {
    if (REALTIME) return undefined;
    const timer = setInterval(async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const { messages: latest } = await messageService.messages(conversationId, { limit: 30 });
        const prev = messagesRef.current;
        const lastId = prev.length ? prev[prev.length - 1].id : 0;
        const byId = new Map(latest.map((m) => [m.id, m]));
        let changed = false;
        const merged = prev.map((m) => {
          const n = byId.get(m.id);
          if (n && n.read_at !== m.read_at) { changed = true; return { ...m, read_at: n.read_at }; }
          return m;
        });
        const added = latest.filter((m) => m.id > lastId);
        if (!added.length && !changed) return;
        if (added.length) {
          const el = scroller.current;
          stickToBottom.current = !el || el.scrollHeight - el.scrollTop - el.clientHeight < 160;
        }
        setMessages([...merged, ...added]);
        if (added.some((m) => m.sender_id !== user.id)) markRead();
      } catch { /* keep the current view */ }
    }, 5000);
    return () => clearInterval(timer);
  }, [conversationId, user.id, markRead]);

  // Keep the view pinned to the newest message, or preserve position after loading older ones
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (prevHeight.current !== null) {
      el.scrollTop = el.scrollHeight - prevHeight.current;
      prevHeight.current = null;
    } else if (stickToBottom.current) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages, typing, loading]);

  const loadOlder = async () => {
    if (loadingOlder || !messages.length) return;
    setLoadingOlder(true);
    try {
      const m = await messageService.messages(conversationId, { before: messages[0].id, limit: 30 });
      prevHeight.current = scroller.current?.scrollHeight ?? null;
      stickToBottom.current = false;
      setMessages((prev) => [...m.messages, ...prev]);
      setHasMore(m.hasMore);
    } catch (err) { toast.error(errorMessage(err)); } finally { setLoadingOlder(false); }
  };

  const onScroll = (e) => {
    const el = e.currentTarget;
    stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
    if (el.scrollTop < 60 && hasMore && !loadingOlder) loadOlder();
  };

  const emitTyping = () => {
    if (socket && Date.now() - lastTyping.current > 1500) { lastTyping.current = Date.now(); socket.emit('typing', { conversationId }); }
  };

  const send = async (body) => {
    setSending(true);
    try {
      const msg = await messageService.send(conversationId, body, files);
      stickToBottom.current = true;
      setMessages((prev) => (prev.some((x) => x.id === msg.id) ? prev : [...prev, msg]));
      setFiles([]);
      onActivity();
      return true;
    } catch (err) { toast.error(errorMessage(err)); return false; } finally { setSending(false); }
  };

  const onDrop = (e) => {
    e.preventDefault();
    setDragging(false);
    const dropped = [...(e.dataTransfer?.files || [])];
    if (dropped.length) setFiles((f) => mergeFiles(f, dropped));
  };

  if (error) return <div className="flex h-full items-center justify-center"><ErrorBlock message={error} onRetry={load} /></div>;

  const profileUrl = other ? (other.role === 'freelancer' ? `/freelancers/${other.id}` : other.role === 'client' ? `/clients/${other.id}` : null) : null;
  const online = other && isOnline(other.id);
  const lastOwn = [...messages].reverse().find((m) => m.sender_id === user.id);

  return (
    <div className="relative flex h-full min-h-0 flex-col"
      onDragOver={(e) => { if (e.dataTransfer?.types?.includes('Files')) { e.preventDefault(); setDragging(true); } }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setDragging(false); }}
      onDrop={onDrop}>
      {/* Header */}
      <header className="flex items-center gap-3 border-b border-slate-100 bg-white px-3 py-3 sm:px-4">
        <button type="button" className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 md:hidden" onClick={onBack} aria-label="Back to conversations"><ArrowLeft className="h-5 w-5" /></button>
        {loading && !conv ? (
          <div className="flex flex-1 items-center gap-3"><Skeleton className="h-10 w-10 rounded-full" /><div className="space-y-2"><Skeleton className="h-3.5 w-32" /><Skeleton className="h-3 w-20" /></div></div>
        ) : (
          <>
            <Avatar src={other?.avatar_url} name={other?.full_name} size="md" online={online} />
            <div className="min-w-0 flex-1">
              <p className="truncate font-semibold text-slate-900">
                {profileUrl ? <Link to={profileUrl} className="hover:underline">{other?.full_name}</Link> : other?.full_name}
              </p>
              <p className="truncate text-xs text-slate-500">
                {typing ? <span className="font-medium text-emerald-700">typing…</span> : online ? <span className="text-emerald-700">Online</span> : `${titleCase(other?.role || '')}${other?.title ? ` · ${other.title}` : ''}`}
              </p>
            </div>
            {conv?.contract_id ? (
              <Link to={`/contracts/${conv.contract_id}`} className="hidden items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs hover:border-navy-300 sm:inline-flex" title={conv.contract_title}>
                <span className="max-w-[180px] truncate font-medium text-slate-700">{conv.contract_number}</span>
                <StatusBadge status={conv.contract_status} size="sm" />
                <ExternalLink className="h-3.5 w-3.5 text-slate-400" />
              </Link>
            ) : conv?.job_id ? (
              <Link to={`/jobs/${conv.job_id}`} className="hidden max-w-[220px] items-center gap-1.5 truncate rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:border-navy-300 sm:inline-flex">
                <span className="truncate">{conv.job_title}</span><ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              </Link>
            ) : null}
          </>
        )}
      </header>
      {conv?.contract_id && (
        <Link to={`/contracts/${conv.contract_id}`} className="flex items-center justify-between gap-2 border-b border-slate-100 bg-slate-50 px-4 py-2 text-xs text-slate-600 sm:hidden">
          <span className="truncate">{conv.contract_title}</span><StatusBadge status={conv.contract_status} size="sm" />
        </Link>
      )}

      {/* Messages */}
      {loading && !messages.length ? <ThreadSkeleton /> : (
        <div ref={scroller} onScroll={onScroll} className="min-h-0 flex-1 overflow-y-auto bg-slate-50 px-3 py-4 sm:px-5" aria-live="polite">
          {hasMore && (
            <div className="mb-3 text-center">
              <button type="button" onClick={loadOlder} disabled={loadingOlder} className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-medium text-slate-600 shadow-sm ring-1 ring-slate-200 hover:text-slate-900">
                {loadingOlder && <Loader2 className="h-3 w-3 animate-spin" />}Load earlier messages
              </button>
            </div>
          )}
          {!messages.length && (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <Avatar src={other?.avatar_url} name={other?.full_name} size="lg" />
              <p className="mt-3 text-sm font-semibold text-slate-900">Start the conversation with {other?.full_name}</p>
              <p className="mt-1 max-w-xs text-sm text-slate-500">{conv?.contract_title ? `About ${conv.contract_title}.` : conv?.job_title ? `About ${conv.job_title}.` : 'Introduce yourself and share what you need.'}</p>
            </div>
          )}
          {messages.map((m, i) => {
            const prev = messages[i - 1];
            const mine = m.sender_id === user.id;
            const newDay = !prev || !sameDay(prev.created_at, m.created_at);
            const grouped = !newDay && continues(prev, m);
            const nextGrouped = messages[i + 1] && continues(m, messages[i + 1]);
            return (
              <div key={m.id}>
                {newDay && (
                  <div className="my-4 flex items-center gap-3" role="separator">
                    <span className="h-px flex-1 bg-slate-200" />
                    <span className="text-[11px] font-medium text-slate-500">{dayLabel(m.created_at)}</span>
                    <span className="h-px flex-1 bg-slate-200" />
                  </div>
                )}
                <div className={`flex items-end gap-2 ${mine ? 'justify-end' : 'justify-start'} ${grouped ? 'mt-0.5' : 'mt-3'}`}>
                  {!mine && <span className="w-7 shrink-0">{!nextGrouped && <Avatar src={m.sender_avatar} name={m.sender_name} size="xs" />}</span>}
                  <div className={`max-w-[85%] px-3.5 py-2 text-sm shadow-sm sm:max-w-[70%]
                    ${mine ? 'bg-navy-800 text-white' : 'bg-white text-slate-800 ring-1 ring-slate-100'}
                    ${mine ? `rounded-2xl ${grouped ? 'rounded-tr-md' : ''} ${nextGrouped ? 'rounded-br-md' : ''}` : `rounded-2xl ${grouped ? 'rounded-tl-md' : ''} ${nextGrouped ? 'rounded-bl-md' : ''}`}`}>
                    {m.body && <p className="whitespace-pre-wrap break-words leading-relaxed">{m.body}</p>}
                    {m.attachments?.length > 0 && <Attachments items={m.attachments} mine={mine} />}
                    <p className={`mt-0.5 flex items-center justify-end gap-1 text-[10px] ${mine ? 'text-navy-200' : 'text-slate-400'}`}>
                      <time dateTime={m.created_at}>{time(m.created_at)}</time>
                      {mine && (m.read_at ? <CheckCheck className="h-3.5 w-3.5 text-emerald-300" aria-label="Read" /> : <Check className="h-3.5 w-3.5" aria-label="Sent" />)}
                    </p>
                  </div>
                </div>
              </div>
            );
          })}
          {lastOwn?.read_at && messages[messages.length - 1]?.id === lastOwn.id && (
            <p className="mt-1 text-right text-[11px] text-slate-400">Seen {timeAgo(lastOwn.read_at)}</p>
          )}
          {typing && <div className="mt-3 pl-9"><TypingBubble name={other?.full_name} /></div>}
        </div>
      )}

      <Composer files={files} setFiles={setFiles} onSend={send} onTyping={emitTyping} sending={sending} disabled={loading && !conv}
        placeholder={other ? `Message ${other.full_name.split(' ')[0]}…` : 'Type a message…'} />

      {dragging && (
        <div className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 border-2 border-dashed border-navy-400 bg-navy-50/90 text-navy-800">
          <UploadCloud className="h-8 w-8" />
          <p className="text-sm font-semibold">Drop files to attach</p>
        </div>
      )}
    </div>
  );
}
