import { query, queryOne } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';
import { ok } from '../utils/response.js';
import { getPagination, pageMeta } from '../utils/pagination.js';

export async function list(req, res) {
  const pg = getPagination(req.query, 15, 100);
  const unreadOnly = req.query.unread === 'true';
  const w = `WHERE user_id = ?${unreadOnly ? ' AND is_read = 0' : ''}`;
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM notifications ${w}`, [req.user.id]);
  const rows = await query(`SELECT * FROM notifications ${w} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`, [req.user.id, pg.limit, pg.offset]);
  ok(res, rows, 'OK', pageMeta(pg, total));
}

export async function unreadCount(req, res) {
  const [{ count }] = await query('SELECT COUNT(*) AS count FROM notifications WHERE user_id = ? AND is_read = 0', [req.user.id]);
  ok(res, { count: Number(count) });
}

async function own(id, userId) {
  const n = await queryOne('SELECT id, user_id FROM notifications WHERE id = ?', [id]);
  if (!n) throw ApiError.notFound('Notification not found');
  if (n.user_id !== userId) throw ApiError.forbidden();
}

export async function markRead(req, res) {
  await own(req.params.id, req.user.id);
  await query('UPDATE notifications SET is_read = 1 WHERE id = ?', [req.params.id]);
  ok(res, null, 'Marked as read');
}

export async function markAllRead(req, res) {
  const r = await query('UPDATE notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0', [req.user.id]);
  ok(res, { updated: r.affectedRows }, 'All notifications marked as read');
}

export async function remove(req, res) {
  await own(req.params.id, req.user.id);
  await query('DELETE FROM notifications WHERE id = ?', [req.params.id]);
  ok(res, null, 'Notification deleted');
}
