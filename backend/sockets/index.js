import { Server } from 'socket.io';
import { env } from '../config/env.js';
import { query, queryOne } from '../config/db.js';
import { verifyToken } from '../utils/jwt.js';

let io = null;
const online = new Map(); // userId -> number of open sockets

export const isOnline = (userId) => online.has(Number(userId));
export const onlineUserIds = () => [...online.keys()];

/** Emit an event to every socket of a user (no-op before the server starts). */
export function emitToUser(userId, event, payload) {
  if (io) io.to(`user:${userId}`).emit(event, payload);
}

export function initSocket(httpServer) {
  io = new Server(httpServer, { cors: { origin: env.clientUrl, credentials: true } });

  io.use(async (socket, next) => {
    try {
      const payload = verifyToken(socket.handshake.auth?.token);
      const user = await queryOne('SELECT id, role, status FROM users WHERE id = ?', [payload.sub]);
      if (!user || user.status !== 'active') return next(new Error('unauthorized'));
      socket.user = user;
      next();
    } catch {
      next(new Error('unauthorized'));
    }
  });

  io.on('connection', (socket) => {
    const uid = socket.user.id;
    socket.join(`user:${uid}`);
    const count = (online.get(uid) || 0) + 1;
    online.set(uid, count);
    if (count === 1) socket.broadcast.emit('presence:update', { userId: uid, online: true });
    socket.emit('presence:list', onlineUserIds());

    // Typing indicator: only relayed to other participants of the conversation
    socket.on('typing', async ({ conversationId } = {}) => {
      const rows = await query(
        'SELECT user_id FROM conversation_participants WHERE conversation_id = ?',
        [Number(conversationId) || 0],
      ).catch(() => []);
      if (!rows.some((r) => r.user_id === uid)) return;
      rows.filter((r) => r.user_id !== uid).forEach((r) => emitToUser(r.user_id, 'typing', { conversationId: Number(conversationId), userId: uid }));
    });

    socket.on('disconnect', () => {
      const left = (online.get(uid) || 1) - 1;
      if (left <= 0) {
        online.delete(uid);
        io.emit('presence:update', { userId: uid, online: false });
      } else {
        online.set(uid, left);
      }
    });
  });

  return io;
}
