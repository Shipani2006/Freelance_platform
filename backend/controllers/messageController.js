import { query, queryOne, withTransaction } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created } from '../utils/response.js';
import { toAttachments } from '../utils/files.js';
import { emitToUser, isOnline } from '../sockets/index.js';
import { notify } from '../services/notificationService.js';

async function assertParticipant(conversationId, userId) {
  const row = await queryOne('SELECT 1 AS ok FROM conversation_participants WHERE conversation_id = ? AND user_id = ?', [conversationId, userId]);
  if (!row) throw ApiError.forbidden('You are not part of this conversation');
}
const participants = (id) => query('SELECT user_id FROM conversation_participants WHERE conversation_id = ?', [id]).then((r) => r.map((x) => x.user_id));

async function attachFiles(messages) {
  if (!messages.length) return messages;
  const files = await query('SELECT id, message_id, file_name, file_path, mime_type, size_bytes FROM message_attachments WHERE message_id IN (?)', [messages.map((m) => m.id)]);
  messages.forEach((m) => { m.attachments = files.filter((f) => f.message_id === m.id); });
  return messages;
}

export async function listConversations(req, res) {
  const me = req.user.id;
  const rows = await query(
    `SELECT cv.id, cv.job_id, cv.contract_id, cv.last_message_at, cv.created_at,
            j.title AS job_title, ct.title AS contract_title, ct.contract_number,
            u.id AS other_id, u.full_name AS other_name, u.avatar_url AS other_avatar, u.role AS other_role,
            (SELECT body FROM messages m WHERE m.conversation_id = cv.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1) AS last_body,
            (SELECT sender_id FROM messages m WHERE m.conversation_id = cv.id ORDER BY m.created_at DESC, m.id DESC LIMIT 1) AS last_sender_id,
            (SELECT COUNT(*) FROM message_attachments a JOIN messages m ON m.id = a.message_id
              WHERE m.id = (SELECT id FROM messages m2 WHERE m2.conversation_id = cv.id ORDER BY m2.created_at DESC, m2.id DESC LIMIT 1)) AS last_files,
            ct.status AS contract_status,
            (SELECT COUNT(*) FROM messages m WHERE m.conversation_id = cv.id AND m.sender_id <> ? AND m.read_at IS NULL) AS unread
       FROM conversations cv
       JOIN conversation_participants me ON me.conversation_id = cv.id AND me.user_id = ?
       JOIN conversation_participants op ON op.conversation_id = cv.id AND op.user_id <> ?
       JOIN users u ON u.id = op.user_id
       LEFT JOIN jobs j ON j.id = cv.job_id LEFT JOIN contracts ct ON ct.id = cv.contract_id
      ${req.query.q ? 'WHERE (u.full_name LIKE ? OR j.title LIKE ? OR ct.title LIKE ?)' : ''}
      ORDER BY COALESCE(cv.last_message_at, cv.created_at) DESC LIMIT 200`,
    [me, me, me, ...(req.query.q ? Array(3).fill(`%${req.query.q}%`) : [])],
  );
  rows.forEach((r) => { r.other_online = isOnline(r.other_id); });
  ok(res, rows);
}

export async function unreadCount(req, res) {
  const [{ count }] = await query(
    `SELECT COUNT(*) AS count FROM messages m JOIN conversation_participants p ON p.conversation_id = m.conversation_id AND p.user_id = ?
      WHERE m.sender_id <> ? AND m.read_at IS NULL`, [req.user.id, req.user.id]);
  ok(res, { count: Number(count) });
}

/** Start (or reuse) a 1:1 conversation. Client<->freelancer, or admin<->anyone; job/contract context is checked. */
export async function startConversation(req, res) {
  const me = req.user;
  const otherId = Number(req.body.userId);
  const jobId = req.body.jobId ? Number(req.body.jobId) : null;
  const contractId = req.body.contractId ? Number(req.body.contractId) : null;
  if (otherId === me.id) throw ApiError.badRequest('You cannot message yourself');
  const other = await queryOne('SELECT id, role, status FROM users WHERE id = ?', [otherId]);
  if (!other || other.status !== 'active') throw ApiError.notFound('User not found');
  if (me.role !== 'admin' && other.role !== 'admin' && me.role === other.role) throw ApiError.forbidden('Messaging is available between clients and freelancers');

  if (contractId) {
    const c = await queryOne('SELECT client_id, freelancer_id FROM contracts WHERE id = ?', [contractId]);
    if (!c || ![c.client_id, c.freelancer_id].includes(me.id) || ![c.client_id, c.freelancer_id].includes(otherId)) throw ApiError.forbidden('Not a party to this contract');
  }
  if (jobId) {
    const j = await queryOne('SELECT client_id FROM jobs WHERE id = ?', [jobId]);
    if (!j || ![me.id, otherId].includes(j.client_id)) throw ApiError.forbidden('This job does not belong to either participant');
  }

  const existing = await queryOne(
    `SELECT cv.id FROM conversations cv
       JOIN conversation_participants a ON a.conversation_id = cv.id AND a.user_id = ?
       JOIN conversation_participants b ON b.conversation_id = cv.id AND b.user_id = ?
      WHERE ${contractId ? 'cv.contract_id = ?' : jobId ? '(cv.job_id = ? OR cv.contract_id IN (SELECT id FROM contracts WHERE job_id = ?))' : '1=1'}
      ORDER BY cv.last_message_at DESC LIMIT 1`,
    [me.id, otherId, ...(contractId ? [contractId] : jobId ? [jobId, jobId] : [])],
  );
  if (existing) return ok(res, { id: existing.id, existing: true });

  const id = await withTransaction(async (conn) => {
    const r = await query('INSERT INTO conversations (job_id, contract_id, created_by) VALUES (?, ?, ?)', [jobId, contractId, me.id], conn);
    await query('INSERT INTO conversation_participants (conversation_id, user_id, last_read_at) VALUES (?, ?, NOW()), (?, ?, NULL)', [r.insertId, me.id, r.insertId, otherId], conn);
    return r.insertId;
  });
  created(res, { id, existing: false }, 'Conversation started');
}

export async function getConversation(req, res) {
  const id = Number(req.params.id);
  await assertParticipant(id, req.user.id);
  const cv = await queryOne(
    `SELECT cv.*, j.title AS job_title, ct.title AS contract_title, ct.contract_number, ct.status AS contract_status
       FROM conversations cv LEFT JOIN jobs j ON j.id = cv.job_id LEFT JOIN contracts ct ON ct.id = cv.contract_id WHERE cv.id = ?`, [id]);
  const people = await query(
    `SELECT u.id, u.full_name, u.avatar_url, u.role, fp.title, p.last_read_at FROM conversation_participants p JOIN users u ON u.id = p.user_id
       LEFT JOIN freelancer_profiles fp ON fp.user_id = u.id WHERE p.conversation_id = ?`, [id]);
  people.forEach((p) => { p.online = isOnline(p.id); });
  ok(res, { ...cv, participants: people });
}

export async function listMessages(req, res) {
  const id = Number(req.params.id);
  await assertParticipant(id, req.user.id);
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 30));
  const before = Number(req.query.before) || 0;
  const rows = await query(
    `SELECT m.id, m.conversation_id, m.sender_id, m.body, m.read_at, m.created_at, u.full_name AS sender_name, u.avatar_url AS sender_avatar
       FROM messages m JOIN users u ON u.id = m.sender_id
      WHERE m.conversation_id = ? ${before ? 'AND m.id < ?' : ''} ORDER BY m.id DESC LIMIT ?`,
    before ? [id, before, limit + 1] : [id, limit + 1],
  );
  const hasMore = rows.length > limit;
  const page = rows.slice(0, limit).reverse();
  ok(res, { messages: await attachFiles(page), hasMore });
}

export async function sendMessage(req, res) {
  const id = Number(req.params.id);
  await assertParticipant(id, req.user.id);
  const body = String(req.body.body || '').trim();
  const files = toAttachments(req.files, 'messages');
  if (!body && !files.length) throw ApiError.badRequest('Write a message or attach a file');

  const msgId = await withTransaction(async (conn) => {
    const r = await query('INSERT INTO messages (conversation_id, sender_id, body) VALUES (?, ?, ?)', [id, req.user.id, body || null], conn);
    for (const f of files) {
      await query('INSERT INTO message_attachments (message_id, file_name, file_path, mime_type, size_bytes) VALUES (?, ?, ?, ?, ?)', [r.insertId, f.file_name, f.file_path, f.mime_type, f.size_bytes], conn);
    }
    await query('UPDATE conversations SET last_message_at = NOW() WHERE id = ?', [id], conn);
    await query('UPDATE conversation_participants SET last_read_at = NOW() WHERE conversation_id = ? AND user_id = ?', [id, req.user.id], conn);
    return r.insertId;
  });
  const [msg] = await attachFiles(await query(
    `SELECT m.id, m.conversation_id, m.sender_id, m.body, m.read_at, m.created_at, u.full_name AS sender_name, u.avatar_url AS sender_avatar
       FROM messages m JOIN users u ON u.id = m.sender_id WHERE m.id = ?`, [msgId]));

  const ids = await participants(id);
  ids.forEach((uid) => emitToUser(uid, 'message:new', msg));
  ids.filter((uid) => uid !== req.user.id && !isOnline(uid)).forEach((uid) => notify(uid, {
    type: 'message_received', title: `New message from ${req.user.full_name}`,
    message: body ? body.slice(0, 200) : `${files.length} file(s) shared`, url: `/messages?c=${id}`, email: true,
  }));
  created(res, msg, 'Message sent');
}

export async function markRead(req, res) {
  const id = Number(req.params.id);
  await assertParticipant(id, req.user.id);
  const r = await query('UPDATE messages SET read_at = NOW() WHERE conversation_id = ? AND sender_id <> ? AND read_at IS NULL', [id, req.user.id]);
  await query('UPDATE conversation_participants SET last_read_at = NOW() WHERE conversation_id = ? AND user_id = ?', [id, req.user.id]);
  if (r.affectedRows) {
    const readAt = new Date().toISOString();
    (await participants(id)).filter((uid) => uid !== req.user.id).forEach((uid) => emitToUser(uid, 'message:read', { conversationId: id, readerId: req.user.id, readAt }));
  }
  ok(res, { marked: r.affectedRows });
}
