import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import toast from 'react-hot-toast';
import { useAuth } from './AuthContext.jsx';
import { TOKEN_KEY } from '../services/api.js';
import { notificationService } from '../services/notificationService.js';
import { messageService } from '../services/messageService.js';

const SocketContext = createContext(null);

/** Live updates need a long-lived Socket.IO server. On serverless hosting (Vercel) set VITE_REALTIME=off
 *  and the app polls instead: counters every 20s, the open chat every 5s. */
export const REALTIME = import.meta.env.VITE_REALTIME !== 'off';

/** Socket.IO connection, presence, and live unread counters for the logged-in user. */
export function SocketProvider({ children }) {
  const { user } = useAuth();
  const [socket, setSocket] = useState(null);
  const [onlineIds, setOnlineIds] = useState(new Set());
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const activeConversation = useRef(null);

  const refreshCounts = useCallback(async () => {
    if (!user) return;
    try {
      const [n, m] = await Promise.all([notificationService.unreadCount(), messageService.unreadCount()]);
      setUnreadNotifications(n);
      setUnreadMessages(m);
    } catch { /* ignore */ }
  }, [user]);

  useEffect(() => {
    if (!user) {
      setSocket(null);
      return undefined;
    }
    if (!REALTIME) {
      refreshCounts();
      const timer = setInterval(() => { if (document.visibilityState === 'visible') refreshCounts(); }, 20000);
      return () => clearInterval(timer);
    }
    const s = io(import.meta.env.VITE_SOCKET_URL || undefined, { auth: { token: localStorage.getItem(TOKEN_KEY) }, transports: ['websocket', 'polling'] });
    setSocket(s);
    refreshCounts();

    s.on('presence:list', (ids) => setOnlineIds(new Set(ids)));
    s.on('presence:update', ({ userId, online }) => setOnlineIds((prev) => {
      const next = new Set(prev);
      if (online) next.add(userId); else next.delete(userId);
      return next;
    }));
    s.on('notification:new', (n) => {
      setUnreadNotifications((c) => c + 1);
      if (n.type !== 'message_received') toast(n.title, { icon: '🔔' });
    });
    s.on('message:new', (m) => {
      if (m.sender_id !== user.id && activeConversation.current !== m.conversation_id) {
        setUnreadMessages((c) => c + 1);
        if (!window.location.pathname.startsWith('/messages')) {
          toast(`${m.sender_name}: ${m.body ? m.body.slice(0, 80) : 'sent a file'}`, { id: `msg-${m.conversation_id}` });
        }
      }
    });
    s.on('connect', refreshCounts);
    return () => { s.disconnect(); };
  }, [user, refreshCounts]);

  const value = useMemo(() => ({
    socket,
    isOnline: (id) => onlineIds.has(Number(id)),
    unreadNotifications,
    unreadMessages,
    setUnreadNotifications,
    refreshCounts,
    setActiveConversation: (id) => { activeConversation.current = id; },
  }), [socket, onlineIds, unreadNotifications, unreadMessages, refreshCounts]);

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export const useSocket = () => useContext(SocketContext);
