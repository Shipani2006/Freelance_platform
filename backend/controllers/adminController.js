import { query, queryOne, withTransaction } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created } from '../utils/response.js';
import { getPagination, pageMeta } from '../utils/pagination.js';
import { toCsv } from '../utils/csv.js';
import { logReq } from '../services/activityService.js';
import { notify } from '../services/notificationService.js';
import { getSettings } from '../services/settingsService.js';
import { recomputeRating } from '../services/reviewService.js';

const like = (v) => `%${v}%`;

// ---------------------------------------------------------------- users
export async function listUsers(req, res) {
  const pg = getPagination(req.query, 15, 100);
  const where = [];
  const params = [];
  if (req.query.role) { where.push('u.role = ?'); params.push(req.query.role); }
  if (req.query.status) { where.push('u.status = ?'); params.push(req.query.status); }
  if (req.query.q) { where.push('(u.full_name LIKE ? OR u.email LIKE ?)'); params.push(like(req.query.q), like(req.query.q)); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM users u ${w}`, params);
  const rows = await query(
    `SELECT u.id, u.full_name, u.email, u.role, u.status, u.email_verified, u.profile_completed, u.is_demo, u.avatar_url, u.last_login_at, u.created_at,
            fp.is_verified, COALESCE(fp.rating_avg, cp.rating_avg) AS rating_avg,
            (SELECT COUNT(*) FROM contracts c WHERE c.client_id = u.id OR c.freelancer_id = u.id) AS contracts
       FROM users u LEFT JOIN freelancer_profiles fp ON fp.user_id = u.id LEFT JOIN client_profiles cp ON cp.user_id = u.id
       ${w} ORDER BY u.created_at DESC LIMIT ? OFFSET ?`, [...params, pg.limit, pg.offset]);
  ok(res, rows, 'OK', pageMeta(pg, total));
}

export async function getUser(req, res) {
  const u = await queryOne('SELECT id, full_name, email, role, status, email_verified, profile_completed, is_demo, avatar_url, last_login_at, created_at FROM users WHERE id = ?', [req.params.id]);
  if (!u) throw ApiError.notFound('User not found');
  const [profile, stats, logs] = await Promise.all([
    u.role === 'freelancer' ? queryOne('SELECT * FROM freelancer_profiles WHERE user_id = ?', [u.id]) : u.role === 'client' ? queryOne('SELECT * FROM client_profiles WHERE user_id = ?', [u.id]) : null,
    queryOne(`SELECT (SELECT COUNT(*) FROM jobs WHERE client_id = ?) AS jobs, (SELECT COUNT(*) FROM proposals WHERE freelancer_id = ?) AS proposals,
                     (SELECT COUNT(*) FROM contracts WHERE client_id = ? OR freelancer_id = ?) AS contracts,
                     (SELECT COALESCE(SUM(amount),0) FROM payments WHERE client_id = ? AND status IN ('held','release_pending','released')) AS spent,
                     (SELECT COALESCE(SUM(freelancer_amount),0) FROM payments WHERE freelancer_id = ? AND status = 'released') AS earned,
                     (SELECT COUNT(*) FROM disputes WHERE raised_by = ? OR against_user_id = ?) AS disputes`, [u.id, u.id, u.id, u.id, u.id, u.id, u.id, u.id]),
    query('SELECT id, action, entity_type, entity_id, ip_address, created_at FROM activity_logs WHERE user_id = ? ORDER BY created_at DESC LIMIT 20', [u.id]),
  ]);
  ok(res, { ...u, profile, stats, logs });
}

export async function setUserStatus(req, res) {
  const { status } = req.body;
  const reason = String(req.body.reason || '').trim();
  const u = await queryOne('SELECT id, full_name, role, status FROM users WHERE id = ?', [req.params.id]);
  if (!u) throw ApiError.notFound('User not found');
  if (u.id === req.user.id) throw ApiError.unprocessable('You cannot change your own status');
  if (u.role === 'admin') throw ApiError.forbidden('Administrator accounts cannot be suspended here');
  await query('UPDATE users SET status = ? WHERE id = ?', [status, u.id]);
  logReq(req, status === 'suspended' ? 'admin.user_suspended' : 'admin.user_activated', 'user', u.id, { reason });
  if (status === 'active') notify(u.id, { type: 'account_activated', title: 'Your account is active again', message: reason, url: '/', email: true });
  ok(res, { id: u.id, status }, status === 'suspended' ? 'User suspended' : 'User activated');
}

// ---------------------------------------------------------------- verifications
export async function listVerifications(req, res) {
  const pg = getPagination(req.query, 15, 100);
  const status = req.query.status || 'pending';
  const w = status === 'all' ? '' : 'WHERE v.status = ?';
  const params = status === 'all' ? [] : [status];
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM user_verifications v ${w}`, params);
  const rows = await query(
    `SELECT v.*, u.full_name, u.email, u.avatar_url, fp.title, fp.is_verified, r.full_name AS reviewer_name
       FROM user_verifications v JOIN users u ON u.id = v.user_id LEFT JOIN freelancer_profiles fp ON fp.user_id = u.id
       LEFT JOIN users r ON r.id = v.reviewed_by ${w} ORDER BY v.created_at DESC LIMIT ? OFFSET ?`, [...params, pg.limit, pg.offset]);
  ok(res, rows, 'OK', pageMeta(pg, total));
}

export async function reviewVerification(req, res) {
  const approve = req.body.decision === 'approve';
  const notes = String(req.body.notes || '').trim() || null;
  const v = await withTransaction(async (conn) => {
    const row = await queryOne('SELECT * FROM user_verifications WHERE id = ? FOR UPDATE', [req.params.id], conn);
    if (!row) throw ApiError.notFound('Request not found');
    if (row.status !== 'pending') throw ApiError.unprocessable('This request was already reviewed');
    await query('UPDATE user_verifications SET status = ?, reviewed_by = ?, review_notes = ?, reviewed_at = NOW() WHERE id = ?', [approve ? 'approved' : 'rejected', req.user.id, notes, row.id], conn);
    if (approve) await query('UPDATE freelancer_profiles SET is_verified = 1 WHERE user_id = ?', [row.user_id], conn);
    return row;
  });
  logReq(req, approve ? 'admin.verification_approved' : 'admin.verification_rejected', 'user', v.user_id, { requestId: v.id, notes });
  notify(v.user_id, {
    type: 'verification_reviewed', title: approve ? 'Your profile is verified!' : 'Verification request declined',
    message: approve ? 'A verified badge now appears on your profile.' : `Reason: ${notes || 'The document could not be verified.'}`, url: '/freelancer/profile/edit', email: true,
  });
  ok(res, null, approve ? 'Verification approved' : 'Verification rejected');
}

// ---------------------------------------------------------------- categories & skills
export async function listCategories(_req, res) {
  ok(res, await query(`SELECT c.*, (SELECT COUNT(*) FROM jobs j WHERE j.category_id = c.id) AS jobs,
                              (SELECT COUNT(*) FROM skills s WHERE s.category_id = c.id) AS skills
                         FROM job_categories c ORDER BY c.name`));
}
export async function saveCategory(req, res) {
  const { name, description, icon } = req.body;
  const isActive = req.body.isActive === undefined ? 1 : (req.body.isActive ? 1 : 0);
  if (req.params.id) {
    const r = await query('UPDATE job_categories SET name = ?, description = ?, icon = ?, is_active = ? WHERE id = ?', [name.trim(), description || null, icon || null, isActive, req.params.id]);
    if (!r.affectedRows) throw ApiError.notFound('Category not found');
    logReq(req, 'admin.category_updated', 'category', Number(req.params.id), { name });
    return ok(res, null, 'Category updated');
  }
  const r = await query('INSERT INTO job_categories (name, description, icon, is_active) VALUES (?, ?, ?, ?)', [name.trim(), description || null, icon || null, isActive]);
  logReq(req, 'admin.category_created', 'category', r.insertId, { name });
  return created(res, { id: r.insertId }, 'Category created');
}
export async function deleteCategory(req, res) {
  const [{ n }] = await query('SELECT COUNT(*) AS n FROM jobs WHERE category_id = ?', [req.params.id]);
  if (n) throw ApiError.unprocessable(`This category is used by ${n} job(s). Deactivate it instead.`);
  const r = await query('DELETE FROM job_categories WHERE id = ?', [req.params.id]);
  if (!r.affectedRows) throw ApiError.notFound('Category not found');
  logReq(req, 'admin.category_deleted', 'category', Number(req.params.id), {});
  ok(res, null, 'Category deleted');
}

export async function listSkills(req, res) {
  const params = [];
  let w = '';
  if (req.query.q) { w = 'WHERE s.name LIKE ?'; params.push(like(req.query.q)); }
  ok(res, await query(`SELECT s.*, c.name AS category_name,
                              (SELECT COUNT(*) FROM freelancer_skills fs WHERE fs.skill_id = s.id) AS freelancers,
                              (SELECT COUNT(*) FROM job_skills js WHERE js.skill_id = s.id) AS jobs
                         FROM skills s LEFT JOIN job_categories c ON c.id = s.category_id ${w} ORDER BY s.name`, params));
}
export async function saveSkill(req, res) {
  const { name } = req.body;
  const categoryId = req.body.categoryId || null;
  const isActive = req.body.isActive === undefined ? 1 : (req.body.isActive ? 1 : 0);
  if (req.params.id) {
    const r = await query('UPDATE skills SET name = ?, category_id = ?, is_active = ? WHERE id = ?', [name.trim(), categoryId, isActive, req.params.id]);
    if (!r.affectedRows) throw ApiError.notFound('Skill not found');
    logReq(req, 'admin.skill_updated', 'skill', Number(req.params.id), { name });
    return ok(res, null, 'Skill updated');
  }
  const r = await query('INSERT INTO skills (name, category_id, is_active) VALUES (?, ?, ?)', [name.trim(), categoryId, isActive]);
  logReq(req, 'admin.skill_created', 'skill', r.insertId, { name });
  return created(res, { id: r.insertId }, 'Skill created');
}
export async function deleteSkill(req, res) {
  const [{ n }] = await query('SELECT (SELECT COUNT(*) FROM freelancer_skills WHERE skill_id = ?) + (SELECT COUNT(*) FROM job_skills WHERE skill_id = ?) AS n', [req.params.id, req.params.id]);
  if (n) throw ApiError.unprocessable('This skill is in use. Deactivate it instead.');
  const r = await query('DELETE FROM skills WHERE id = ?', [req.params.id]);
  if (!r.affectedRows) throw ApiError.notFound('Skill not found');
  logReq(req, 'admin.skill_deleted', 'skill', Number(req.params.id), {});
  ok(res, null, 'Skill deleted');
}

// ---------------------------------------------------------------- jobs moderation
export async function listJobs(req, res) {
  const pg = getPagination(req.query, 15, 100);
  const where = [];
  const params = [];
  if (req.query.status) { where.push('j.status = ?'); params.push(req.query.status); }
  if (req.query.removed === 'true') where.push('j.removed_by_admin = 1');
  if (req.query.q) { where.push('(j.title LIKE ? OR u.full_name LIKE ?)'); params.push(like(req.query.q), like(req.query.q)); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM jobs j JOIN users u ON u.id = j.client_id ${w}`, params);
  const rows = await query(
    `SELECT j.id, j.title, j.status, j.budget_type, j.budget_min, j.budget_max, j.proposals_count, j.removed_by_admin, j.created_at,
            u.full_name AS client_name, c.name AS category_name
       FROM jobs j JOIN users u ON u.id = j.client_id LEFT JOIN job_categories c ON c.id = j.category_id
       ${w} ORDER BY j.created_at DESC LIMIT ? OFFSET ?`, [...params, pg.limit, pg.offset]);
  ok(res, rows, 'OK', pageMeta(pg, total));
}

export async function moderateJob(req, res) {
  const removed = Boolean(req.body.removed);
  const reason = String(req.body.reason || '').trim();
  const j = await queryOne('SELECT id, title, client_id FROM jobs WHERE id = ?', [req.params.id]);
  if (!j) throw ApiError.notFound('Job not found');
  await query('UPDATE jobs SET removed_by_admin = ? WHERE id = ?', [removed ? 1 : 0, j.id]);
  logReq(req, removed ? 'admin.job_removed' : 'admin.job_restored', 'job', j.id, { reason });
  notify(j.client_id, {
    type: 'job_moderated', title: removed ? 'Your job post was removed' : 'Your job post was restored',
    message: `"${j.title}"${reason ? ` - ${reason}` : ''}`, url: `/jobs/${j.id}`, email: true,
  });
  ok(res, { id: j.id, removed }, removed ? 'Job removed from the marketplace' : 'Job restored');
}

// ---------------------------------------------------------------- reviews moderation
export async function listReviews(req, res) {
  const pg = getPagination(req.query, 15, 100);
  const where = [];
  if (req.query.hidden === 'true') where.push('r.is_hidden = 1');
  if (req.query.maxRating) where.push(`r.rating_overall <= ${Number(req.query.maxRating) || 5}`);
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM reviews r ${w}`);
  const rows = await query(
    `SELECT r.*, ru.full_name AS reviewer_name, ee.full_name AS reviewee_name, c.title AS contract_title, m.full_name AS moderator_name
       FROM reviews r JOIN users ru ON ru.id = r.reviewer_id JOIN users ee ON ee.id = r.reviewee_id JOIN contracts c ON c.id = r.contract_id
       LEFT JOIN users m ON m.id = r.moderated_by ${w} ORDER BY r.created_at DESC LIMIT ? OFFSET ?`, [pg.limit, pg.offset]);
  ok(res, rows, 'OK', pageMeta(pg, total));
}

export async function moderateReview(req, res) {
  const hidden = Boolean(req.body.hidden);
  const reason = String(req.body.reason || '').trim() || null;
  const r = await withTransaction(async (conn) => {
    const row = await queryOne('SELECT * FROM reviews WHERE id = ? FOR UPDATE', [req.params.id], conn);
    if (!row) throw ApiError.notFound('Review not found');
    await query('UPDATE reviews SET is_hidden = ?, moderated_by = ?, moderation_reason = ? WHERE id = ?', [hidden ? 1 : 0, req.user.id, reason, row.id], conn);
    await recomputeRating(row.reviewee_id, conn);
    return row;
  });
  logReq(req, hidden ? 'admin.review_hidden' : 'admin.review_restored', 'review', r.id, { reason });
  ok(res, null, hidden ? 'Review hidden and ratings recalculated' : 'Review restored');
}

// ---------------------------------------------------------------- settings
export async function getPlatformSettings(_req, res) {
  const rows = await query('SELECT s.setting_key, s.setting_value, s.description, s.updated_at, u.full_name AS updated_by_name FROM platform_settings s LEFT JOIN users u ON u.id = s.updated_by ORDER BY s.setting_key');
  ok(res, { values: await getSettings(), rows });
}

export async function updatePlatformSettings(req, res) {
  const allowed = ['platform_fee_percent', 'min_job_budget', 'max_proposals_per_day', 'currency'];
  const changes = Object.entries(req.body).filter(([k]) => allowed.includes(k));
  if (!changes.length) throw ApiError.badRequest('Nothing to update');
  await withTransaction(async (conn) => {
    for (const [k, v] of changes) {
      await query('INSERT INTO platform_settings (setting_key, setting_value, updated_by) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)', [k, String(v), req.user.id], conn);
    }
  });
  logReq(req, 'admin.settings_updated', 'settings', null, Object.fromEntries(changes));
  ok(res, await getSettings(), 'Settings saved');
}

// ---------------------------------------------------------------- activity logs
export async function listLogs(req, res) {
  const pg = getPagination(req.query, 25, 200);
  const where = [];
  const params = [];
  if (req.query.action) { where.push('l.action LIKE ?'); params.push(`${req.query.action}%`); }
  if (req.query.userId) { where.push('l.user_id = ?'); params.push(Number(req.query.userId)); }
  if (req.query.entityType) { where.push('l.entity_type = ?'); params.push(req.query.entityType); }
  if (req.query.q) { where.push('(u.full_name LIKE ? OR u.email LIKE ?)'); params.push(like(req.query.q), like(req.query.q)); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const base = `FROM activity_logs l LEFT JOIN users u ON u.id = l.user_id ${w}`;
  if (req.query.format === 'csv') {
    const all = await query(`SELECT l.created_at, u.full_name AS user, u.role, l.action, l.entity_type, l.entity_id, l.ip_address, l.details ${base} ORDER BY l.created_at DESC LIMIT 10000`, params);
    all.forEach((r) => { if (r.details && typeof r.details !== 'string') r.details = JSON.stringify(r.details); });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="activity-logs.csv"');
    return res.send(toCsv(all));
  }
  const [{ total }] = await query(`SELECT COUNT(*) AS total ${base}`, params);
  const rows = await query(`SELECT l.id, l.action, l.entity_type, l.entity_id, l.details, l.ip_address, l.created_at, u.full_name, u.email, u.role ${base}
                             ORDER BY l.created_at DESC, l.id DESC LIMIT ? OFFSET ?`, [...params, pg.limit, pg.offset]);
  rows.forEach((r) => { if (typeof r.details === 'string') { try { r.details = JSON.parse(r.details); } catch { /* keep */ } } });
  return ok(res, rows, 'OK', pageMeta(pg, total));
}
