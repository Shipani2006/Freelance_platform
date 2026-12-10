import { query, queryOne } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';
import { ok } from '../utils/response.js';
import { getPagination, pageMeta } from '../utils/pagination.js';
import { NOTIFY_CATEGORIES, categoryOf, getNotifyPrefs, saveNotifyPrefs } from '../services/preferenceService.js';

/** SQL condition for a preference category (mirrors preferenceService.categoryOf). */
const CATEGORY_SQL = {
  messages: "type LIKE 'message%'",
  proposals: "type LIKE 'proposal%'",
  contracts: "(type LIKE 'contract%' OR type LIKE 'milestone%' OR type LIKE 'deliverable%' OR type LIKE 'revision%')",
  payments: "type LIKE 'payment%'",
  disputes: "type LIKE 'dispute%'",
  reviews: "type LIKE 'review%'",
};
CATEGORY_SQL.account = `NOT (${Object.values(CATEGORY_SQL).join(' OR ')})`;

export async function list(req, res) {
  const pg = getPagination(req.query, 15, 100);
  const where = ['user_id = ?'];
  if (req.query.unread === 'true') where.push('is_read = 0');
  if (CATEGORY_SQL[req.query.category]) where.push(CATEGORY_SQL[req.query.category]);
  const w = `WHERE ${where.join(' AND ')}`;
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM notifications ${w}`, [req.user.id]);
  const rows = await query(`SELECT * FROM notifications ${w} ORDER BY created_at DESC, id DESC LIMIT ? OFFSET ?`, [req.user.id, pg.limit, pg.offset]);
  rows.forEach((r) => { r.category = categoryOf(r.type); });
  // Per-category totals / unread counts for the filter chips
  const groups = await query(`SELECT type, COUNT(*) AS total, SUM(is_read = 0) AS unread FROM notifications WHERE user_id = ? GROUP BY type`, [req.user.id]);
  const counts = Object.fromEntries(NOTIFY_CATEGORIES.map((c) => [c, { total: 0, unread: 0 }]));
  const all = { total: 0, unread: 0 };
  groups.forEach((g) => {
    const c = counts[categoryOf(g.type)];
    c.total += Number(g.total); c.unread += Number(g.unread || 0);
    all.total += Number(g.total); all.unread += Number(g.unread || 0);
  });
  ok(res, rows, 'OK', { ...pageMeta(pg, total), counts: { all, ...counts } });
}

export async function getPreferences(req, res) {
  ok(res, { email: await getNotifyPrefs(req.user.id), categories: NOTIFY_CATEGORIES });
}

export async function updatePreferences(req, res) {
  const email = await saveNotifyPrefs(req.user.id, req.body.email || {});
  ok(res, { email, categories: NOTIFY_CATEGORIES }, 'Notification preferences saved');
}

export async function markUnread(req, res) {
  await own(req.params.id, req.user.id);
  await query('UPDATE notifications SET is_read = 0 WHERE id = ?', [req.params.id]);
  ok(res, null, 'Marked as unread');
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
