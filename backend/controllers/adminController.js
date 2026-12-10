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

/** ORDER BY from a whitelist: ?sort=<key>&dir=asc|desc (never interpolates user input). */
function orderBy(q, allowed, fallback, fallbackDir = 'desc') {
  const col = allowed[q.sort] || allowed[fallback];
  const dir = q.dir === 'asc' ? 'ASC' : q.dir === 'desc' ? 'DESC' : fallbackDir.toUpperCase();
  return `${col} ${dir}`;
}

const countMap = (rows, key = 'k') => {
  const out = { all: 0 };
  rows.forEach((r) => { out[r[key]] = Number(r.n); out.all += Number(r.n); });
  return out;
};

/** Parse and cap a list of ids for bulk endpoints. */
const idList = (ids) => [...new Set((Array.isArray(ids) ? ids : []).map(Number).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 200);

const isPref = (key) => String(key).startsWith('pref:');

// ---------------------------------------------------------------- users
const USER_SORTS = {
  name: 'u.full_name', email: 'u.email', role: 'u.role', status: 'u.status', created: 'u.created_at',
  last_login: 'u.last_login_at', contracts: 'contracts', rating: 'rating_avg',
};

export async function listUsers(req, res) {
  const pg = getPagination(req.query, 15, 100);
  const where = [];
  const params = [];
  if (req.query.role) { where.push('u.role = ?'); params.push(req.query.role); }
  if (req.query.status) { where.push('u.status = ?'); params.push(req.query.status); }
  if (req.query.verified === 'true') where.push('fp.is_verified = 1');
  if (req.query.q) { where.push('(u.full_name LIKE ? OR u.email LIKE ?)'); params.push(like(req.query.q), like(req.query.q)); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const from = 'FROM users u LEFT JOIN freelancer_profiles fp ON fp.user_id = u.id LEFT JOIN client_profiles cp ON cp.user_id = u.id';
  const [{ total }] = await query(`SELECT COUNT(*) AS total ${from} ${w}`, params);
  const rows = await query(
    `SELECT u.id, u.full_name, u.email, u.role, u.status, u.email_verified, u.profile_completed, u.is_demo, u.avatar_url, u.last_login_at, u.created_at,
            fp.is_verified, COALESCE(fp.rating_avg, cp.rating_avg) AS rating_avg,
            (SELECT COUNT(*) FROM contracts c WHERE c.client_id = u.id OR c.freelancer_id = u.id) AS contracts
       ${from} ${w} ORDER BY ${orderBy(req.query, USER_SORTS, 'created')}, u.id DESC LIMIT ? OFFSET ?`, [...params, pg.limit, pg.offset]);

  // Tab counts: by role (respecting search + status) and by status (respecting search + role)
  const qCond = req.query.q ? '(u.full_name LIKE ? OR u.email LIKE ?)' : '1=1';
  const qParams = req.query.q ? [like(req.query.q), like(req.query.q)] : [];
  const [byRole, byStatus] = await Promise.all([
    query(`SELECT u.role AS k, COUNT(*) AS n FROM users u WHERE ${qCond}${req.query.status ? ' AND u.status = ?' : ''} GROUP BY u.role`, [...qParams, ...(req.query.status ? [req.query.status] : [])]),
    query(`SELECT u.status AS k, COUNT(*) AS n FROM users u WHERE ${qCond}${req.query.role ? ' AND u.role = ?' : ''} GROUP BY u.status`, [...qParams, ...(req.query.role ? [req.query.role] : [])]),
  ]);
  ok(res, rows, 'OK', { ...pageMeta(pg, total), counts: { role: countMap(byRole), status: countMap(byStatus) } });
}

export async function getUser(req, res) {
  const u = await queryOne('SELECT id, full_name, email, role, status, email_verified, profile_completed, is_demo, avatar_url, last_login_at, created_at FROM users WHERE id = ?', [req.params.id]);
  if (!u) throw ApiError.notFound('User not found');
  const [profile, stats, logs, contracts, verifications, skills] = await Promise.all([
    u.role === 'freelancer' ? queryOne('SELECT * FROM freelancer_profiles WHERE user_id = ?', [u.id]) : u.role === 'client' ? queryOne('SELECT * FROM client_profiles WHERE user_id = ?', [u.id]) : null,
    queryOne(`SELECT (SELECT COUNT(*) FROM jobs WHERE client_id = ?) AS jobs, (SELECT COUNT(*) FROM proposals WHERE freelancer_id = ?) AS proposals,
                     (SELECT COUNT(*) FROM contracts WHERE client_id = ? OR freelancer_id = ?) AS contracts,
                     (SELECT COALESCE(SUM(amount),0) FROM payments WHERE client_id = ? AND status IN ('held','release_pending','released')) AS spent,
                     (SELECT COALESCE(SUM(freelancer_amount),0) FROM payments WHERE freelancer_id = ? AND status = 'released') AS earned,
                     (SELECT COUNT(*) FROM disputes WHERE raised_by = ? OR against_user_id = ?) AS disputes,
                     (SELECT COUNT(*) FROM reviews WHERE reviewee_id = ? AND is_hidden = 0) AS reviews`, [u.id, u.id, u.id, u.id, u.id, u.id, u.id, u.id, u.id]),
    query('SELECT id, action, entity_type, entity_id, ip_address, created_at FROM activity_logs WHERE user_id = ? ORDER BY created_at DESC, id DESC LIMIT 20', [u.id]),
    query(`SELECT c.id, c.contract_number, c.title, c.status, c.agreed_amount, c.created_at,
                  IF(c.client_id = ?, fu.full_name, cu.full_name) AS other_name
             FROM contracts c JOIN users cu ON cu.id = c.client_id JOIN users fu ON fu.id = c.freelancer_id
            WHERE c.client_id = ? OR c.freelancer_id = ? ORDER BY c.created_at DESC LIMIT 5`, [u.id, u.id, u.id]),
    query('SELECT id, document_type, document_name, status, created_at FROM user_verifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 5', [u.id]),
    u.role === 'freelancer' ? query('SELECT s.id, s.name FROM freelancer_skills fs JOIN skills s ON s.id = fs.skill_id WHERE fs.freelancer_id = ? ORDER BY s.name', [u.id]) : [],
  ]);
  ok(res, { ...u, profile, stats, logs, contracts, verifications, skills });
}

async function applyUserStatus(req, u, status, reason) {
  await query('UPDATE users SET status = ? WHERE id = ?', [status, u.id]);
  logReq(req, status === 'suspended' ? 'admin.user_suspended' : 'admin.user_activated', 'user', u.id, { reason });
  if (status === 'active') notify(u.id, { type: 'account_activated', title: 'Your account is active again', message: reason, url: '/', email: true });
}

export async function setUserStatus(req, res) {
  const { status } = req.body;
  const reason = String(req.body.reason || '').trim();
  const u = await queryOne('SELECT id, full_name, role, status FROM users WHERE id = ?', [req.params.id]);
  if (!u) throw ApiError.notFound('User not found');
  if (u.id === req.user.id) throw ApiError.unprocessable('You cannot change your own status');
  if (u.role === 'admin') throw ApiError.forbidden('Administrator accounts cannot be suspended here');
  await applyUserStatus(req, u, status, reason);
  ok(res, { id: u.id, status }, status === 'suspended' ? 'User suspended' : 'User activated');
}

/** Bulk suspend/activate. Admin accounts, the caller and users already in that status are skipped. */
export async function bulkUserStatus(req, res) {
  const { status } = req.body;
  const reason = String(req.body.reason || '').trim();
  const ids = idList(req.body.ids);
  if (!ids.length) throw ApiError.badRequest('Select at least one user');
  const users = await query('SELECT id, full_name, role, status FROM users WHERE id IN (?)', [ids]);
  const eligible = users.filter((u) => u.id !== req.user.id && u.role !== 'admin' && u.status !== status);
  for (const u of eligible) await applyUserStatus(req, u, status, reason); // eslint-disable-line no-await-in-loop
  ok(res, { updated: eligible.map((u) => u.id), skipped: ids.length - eligible.length },
    `${eligible.length} user${eligible.length === 1 ? '' : 's'} ${status === 'suspended' ? 'suspended' : 'activated'}${ids.length - eligible.length ? ` (${ids.length - eligible.length} skipped)` : ''}`);
}

// ---------------------------------------------------------------- verifications
const VERIF_SORTS = { created: 'v.created_at', name: 'u.full_name', type: 'v.document_type', status: 'v.status', reviewed: 'v.reviewed_at' };

export async function listVerifications(req, res) {
  const pg = getPagination(req.query, 15, 100);
  const status = req.query.status || 'pending';
  const where = [];
  const params = [];
  if (status !== 'all') { where.push('v.status = ?'); params.push(status); }
  if (req.query.type) { where.push('v.document_type = ?'); params.push(req.query.type); }
  if (req.query.q) { where.push('(u.full_name LIKE ? OR u.email LIKE ?)'); params.push(like(req.query.q), like(req.query.q)); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const from = 'FROM user_verifications v JOIN users u ON u.id = v.user_id';
  const [{ total }] = await query(`SELECT COUNT(*) AS total ${from} ${w}`, params);
  const rows = await query(
    `SELECT v.*, u.full_name, u.email, u.avatar_url, u.created_at AS user_created_at, fp.title, fp.is_verified, fp.completed_projects, fp.rating_avg,
            r.full_name AS reviewer_name,
            (SELECT COUNT(*) FROM user_verifications v2 WHERE v2.user_id = v.user_id) AS request_count
       ${from} LEFT JOIN freelancer_profiles fp ON fp.user_id = u.id
       LEFT JOIN users r ON r.id = v.reviewed_by ${w} ORDER BY ${orderBy(req.query, VERIF_SORTS, 'created', status === 'pending' ? 'asc' : 'desc')}, v.id DESC LIMIT ? OFFSET ?`,
    [...params, pg.limit, pg.offset]);
  const qCond = req.query.q ? 'WHERE (u.full_name LIKE ? OR u.email LIKE ?)' : '';
  const byStatus = await query(`SELECT v.status AS k, COUNT(*) AS n ${from} ${qCond} GROUP BY v.status`, req.query.q ? [like(req.query.q), like(req.query.q)] : []);
  ok(res, rows, 'OK', { ...pageMeta(pg, total), counts: countMap(byStatus) });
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
                              (SELECT COUNT(*) FROM jobs j WHERE j.category_id = c.id AND j.status = 'open' AND j.removed_by_admin = 0) AS open_jobs,
                              (SELECT COUNT(*) FROM skills s WHERE s.category_id = c.id) AS skills
                         FROM job_categories c ORDER BY c.name`));
}

export async function saveCategory(req, res) {
  const { name, description, icon } = req.body;
  const isActive = req.body.isActive === undefined ? 1 : (req.body.isActive ? 1 : 0);
  try {
    if (req.params.id) {
      const r = await query('UPDATE job_categories SET name = ?, description = ?, icon = ?, is_active = ? WHERE id = ?', [name.trim(), description || null, icon || null, isActive, req.params.id]);
      if (!r.affectedRows) throw ApiError.notFound('Category not found');
      logReq(req, 'admin.category_updated', 'category', Number(req.params.id), { name, isActive: Boolean(isActive) });
      return ok(res, null, 'Category updated');
    }
    const r = await query('INSERT INTO job_categories (name, description, icon, is_active) VALUES (?, ?, ?, ?)', [name.trim(), description || null, icon || null, isActive]);
    logReq(req, 'admin.category_created', 'category', r.insertId, { name });
    return created(res, { id: r.insertId }, 'Category created');
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw ApiError.conflict('A category with this name already exists', [{ field: 'name', message: 'Name already in use' }]);
    throw err;
  }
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
  const where = [];
  if (req.query.q) { where.push('s.name LIKE ?'); params.push(like(req.query.q)); }
  if (req.query.categoryId) { where.push('s.category_id = ?'); params.push(Number(req.query.categoryId)); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  ok(res, await query(`SELECT s.*, c.name AS category_name,
                              (SELECT COUNT(*) FROM freelancer_skills fs WHERE fs.skill_id = s.id) AS freelancers,
                              (SELECT COUNT(*) FROM job_skills js WHERE js.skill_id = s.id) AS jobs
                         FROM skills s LEFT JOIN job_categories c ON c.id = s.category_id ${w} ORDER BY s.name`, params));
}

export async function saveSkill(req, res) {
  const { name } = req.body;
  const categoryId = req.body.categoryId || null;
  const isActive = req.body.isActive === undefined ? 1 : (req.body.isActive ? 1 : 0);
  try {
    if (req.params.id) {
      const r = await query('UPDATE skills SET name = ?, category_id = ?, is_active = ? WHERE id = ?', [name.trim(), categoryId, isActive, req.params.id]);
      if (!r.affectedRows) throw ApiError.notFound('Skill not found');
      logReq(req, 'admin.skill_updated', 'skill', Number(req.params.id), { name, isActive: Boolean(isActive) });
      return ok(res, null, 'Skill updated');
    }
    const r = await query('INSERT INTO skills (name, category_id, is_active) VALUES (?, ?, ?)', [name.trim(), categoryId, isActive]);
    logReq(req, 'admin.skill_created', 'skill', r.insertId, { name });
    return created(res, { id: r.insertId }, 'Skill created');
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw ApiError.conflict('A skill with this name already exists', [{ field: 'name', message: 'Name already in use' }]);
    throw err;
  }
}

export async function deleteSkill(req, res) {
  const [{ n }] = await query('SELECT (SELECT COUNT(*) FROM freelancer_skills WHERE skill_id = ?) + (SELECT COUNT(*) FROM job_skills WHERE skill_id = ?) AS n', [req.params.id, req.params.id]);
  if (n) throw ApiError.unprocessable(`This skill is used by ${n} profile(s) or job(s). Deactivate it instead.`);
  const r = await query('DELETE FROM skills WHERE id = ?', [req.params.id]);
  if (!r.affectedRows) throw ApiError.notFound('Skill not found');
  logReq(req, 'admin.skill_deleted', 'skill', Number(req.params.id), {});
  ok(res, null, 'Skill deleted');
}

// ---------------------------------------------------------------- jobs moderation
const JOB_SORTS = { created: 'j.created_at', title: 'j.title', status: 'j.status', proposals: 'j.proposals_count', budget: 'j.budget_max', client: 'u.full_name' };

export async function listJobs(req, res) {
  const pg = getPagination(req.query, 15, 100);
  const where = [];
  const params = [];
  if (req.query.status) { where.push('j.status = ?'); params.push(req.query.status); }
  if (req.query.removed === 'true') where.push('j.removed_by_admin = 1');
  else if (req.query.removed === 'false') where.push('j.removed_by_admin = 0');
  if (req.query.categoryId) { where.push('j.category_id = ?'); params.push(Number(req.query.categoryId)); }
  if (req.query.q) { where.push('(j.title LIKE ? OR u.full_name LIKE ?)'); params.push(like(req.query.q), like(req.query.q)); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const from = 'FROM jobs j JOIN users u ON u.id = j.client_id LEFT JOIN job_categories c ON c.id = j.category_id';
  const [{ total }] = await query(`SELECT COUNT(*) AS total ${from} ${w}`, params);
  const rows = await query(
    `SELECT j.id, j.title, j.status, j.budget_type, j.budget_min, j.budget_max, j.proposals_count, j.removed_by_admin, j.created_at, j.published_at,
            j.client_id, u.full_name AS client_name, u.avatar_url AS client_avatar, c.name AS category_name
       ${from} ${w} ORDER BY ${orderBy(req.query, JOB_SORTS, 'created')}, j.id DESC LIMIT ? OFFSET ?`, [...params, pg.limit, pg.offset]);
  const qCond = req.query.q ? 'WHERE (j.title LIKE ? OR u.full_name LIKE ?)' : '';
  const qParams = req.query.q ? [like(req.query.q), like(req.query.q)] : [];
  const [byStatus, [{ removed }]] = await Promise.all([
    query(`SELECT j.status AS k, COUNT(*) AS n FROM jobs j JOIN users u ON u.id = j.client_id ${qCond} GROUP BY j.status`, qParams),
    query(`SELECT COUNT(*) AS removed FROM jobs j JOIN users u ON u.id = j.client_id ${qCond ? `${qCond} AND` : 'WHERE'} j.removed_by_admin = 1`, qParams),
  ]);
  ok(res, rows, 'OK', { ...pageMeta(pg, total), counts: { ...countMap(byStatus), removed: Number(removed) } });
}

/** Full job record for the moderation drawer (any status, including removed). */
export async function getJob(req, res) {
  const j = await queryOne(
    `SELECT j.*, u.full_name AS client_name, u.email AS client_email, u.avatar_url AS client_avatar, u.status AS client_status, c.name AS category_name
       FROM jobs j JOIN users u ON u.id = j.client_id LEFT JOIN job_categories c ON c.id = j.category_id WHERE j.id = ?`, [req.params.id]);
  if (!j) throw ApiError.notFound('Job not found');
  const [skills, proposals, contract, history] = await Promise.all([
    query('SELECT s.id, s.name FROM job_skills js JOIN skills s ON s.id = js.skill_id WHERE js.job_id = ? ORDER BY s.name', [j.id]),
    query('SELECT status AS k, COUNT(*) AS n FROM proposals WHERE job_id = ? GROUP BY status', [j.id]),
    queryOne(`SELECT c.id, c.contract_number, c.status, c.agreed_amount, u.full_name AS freelancer_name FROM contracts c JOIN users u ON u.id = c.freelancer_id
               WHERE c.job_id = ? AND c.status <> 'cancelled' LIMIT 1`, [j.id]),
    query(`SELECT l.id, l.action, l.details, l.created_at, u.full_name FROM activity_logs l LEFT JOIN users u ON u.id = l.user_id
            WHERE l.entity_type = 'job' AND l.entity_id = ? ORDER BY l.created_at DESC, l.id DESC LIMIT 20`, [j.id]),
  ]);
  history.forEach((h) => { if (typeof h.details === 'string') { try { h.details = JSON.parse(h.details); } catch { /* keep */ } } });
  ok(res, { ...j, skills, proposalCounts: countMap(proposals), contract, history });
}

async function applyJobModeration(req, j, removed, reason) {
  await query('UPDATE jobs SET removed_by_admin = ? WHERE id = ?', [removed ? 1 : 0, j.id]);
  logReq(req, removed ? 'admin.job_removed' : 'admin.job_restored', 'job', j.id, { reason });
  notify(j.client_id, {
    type: 'job_moderated', title: removed ? 'Your job post was removed' : 'Your job post was restored',
    message: `"${j.title}"${reason ? ` - ${reason}` : ''}`, url: `/jobs/${j.id}`, email: true,
  });
}

export async function moderateJob(req, res) {
  const removed = Boolean(req.body.removed);
  const reason = String(req.body.reason || '').trim();
  const j = await queryOne('SELECT id, title, client_id FROM jobs WHERE id = ?', [req.params.id]);
  if (!j) throw ApiError.notFound('Job not found');
  await applyJobModeration(req, j, removed, reason);
  ok(res, { id: j.id, removed }, removed ? 'Job removed from the marketplace' : 'Job restored');
}

export async function bulkModerateJobs(req, res) {
  const removed = Boolean(req.body.removed);
  const reason = String(req.body.reason || '').trim();
  const ids = idList(req.body.ids);
  if (!ids.length) throw ApiError.badRequest('Select at least one job');
  const jobs = await query('SELECT id, title, client_id, removed_by_admin FROM jobs WHERE id IN (?)', [ids]);
  const eligible = jobs.filter((j) => Boolean(j.removed_by_admin) !== removed);
  for (const j of eligible) await applyJobModeration(req, j, removed, reason); // eslint-disable-line no-await-in-loop
  ok(res, { updated: eligible.map((j) => j.id), skipped: ids.length - eligible.length },
    `${eligible.length} job${eligible.length === 1 ? '' : 's'} ${removed ? 'removed' : 'restored'}${ids.length - eligible.length ? ` (${ids.length - eligible.length} unchanged)` : ''}`);
}

// ---------------------------------------------------------------- reviews moderation
const REVIEW_SORTS = { created: 'r.created_at', rating: 'r.rating_overall', reviewer: 'ru.full_name', reviewee: 'ee.full_name' };

export async function listReviews(req, res) {
  const pg = getPagination(req.query, 15, 100);
  const where = [];
  const params = [];
  if (req.query.hidden === 'true') where.push('r.is_hidden = 1');
  else if (req.query.hidden === 'false') where.push('r.is_hidden = 0');
  const maxRating = Number(req.query.maxRating);
  if (maxRating >= 1 && maxRating <= 5) { where.push('r.rating_overall <= ?'); params.push(maxRating); }
  if (req.query.q) {
    where.push('(ru.full_name LIKE ? OR ee.full_name LIKE ? OR c.title LIKE ? OR r.comment LIKE ?)');
    params.push(like(req.query.q), like(req.query.q), like(req.query.q), like(req.query.q));
  }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const from = `FROM reviews r JOIN users ru ON ru.id = r.reviewer_id JOIN users ee ON ee.id = r.reviewee_id JOIN contracts c ON c.id = r.contract_id
                LEFT JOIN users m ON m.id = r.moderated_by`;
  const [{ total }] = await query(`SELECT COUNT(*) AS total ${from} ${w}`, params);
  const rows = await query(
    `SELECT r.*, ru.full_name AS reviewer_name, ru.avatar_url AS reviewer_avatar, ru.role AS reviewer_role,
            ee.full_name AS reviewee_name, ee.avatar_url AS reviewee_avatar, ee.role AS reviewee_role, c.title AS contract_title, c.contract_number,
            m.full_name AS moderator_name
       ${from} ${w} ORDER BY ${orderBy(req.query, REVIEW_SORTS, 'created')}, r.id DESC LIMIT ? OFFSET ?`, [...params, pg.limit, pg.offset]);
  const [counts] = await query(
    `SELECT COUNT(*) AS \`all\`, COALESCE(SUM(is_hidden = 0),0) AS visible, COALESCE(SUM(is_hidden = 1),0) AS hidden,
            COALESCE(SUM(rating_overall <= 2),0) AS low, COALESCE(AVG(rating_overall),0) AS average FROM reviews`);
  Object.keys(counts).forEach((k) => { counts[k] = Number(counts[k]); });
  ok(res, rows, 'OK', { ...pageMeta(pg, total), counts });
}

async function applyReviewModeration(req, id, hidden, reason) {
  const r = await withTransaction(async (conn) => {
    const row = await queryOne('SELECT * FROM reviews WHERE id = ? FOR UPDATE', [id], conn);
    if (!row) throw ApiError.notFound('Review not found');
    await query('UPDATE reviews SET is_hidden = ?, moderated_by = ?, moderation_reason = ? WHERE id = ?', [hidden ? 1 : 0, req.user.id, reason, row.id], conn);
    await recomputeRating(row.reviewee_id, conn);
    return row;
  });
  logReq(req, hidden ? 'admin.review_hidden' : 'admin.review_restored', 'review', r.id, { reason });
  return r;
}

export async function moderateReview(req, res) {
  const hidden = Boolean(req.body.hidden);
  const reason = String(req.body.reason || '').trim() || null;
  await applyReviewModeration(req, req.params.id, hidden, reason);
  ok(res, null, hidden ? 'Review hidden and ratings recalculated' : 'Review restored');
}

export async function bulkModerateReviews(req, res) {
  const hidden = Boolean(req.body.hidden);
  const reason = String(req.body.reason || '').trim() || null;
  const ids = idList(req.body.ids);
  if (!ids.length) throw ApiError.badRequest('Select at least one review');
  const rows = await query('SELECT id, is_hidden FROM reviews WHERE id IN (?)', [ids]);
  const eligible = rows.filter((r) => Boolean(r.is_hidden) !== hidden);
  for (const r of eligible) await applyReviewModeration(req, r.id, hidden, reason); // eslint-disable-line no-await-in-loop
  ok(res, { updated: eligible.map((r) => r.id), skipped: ids.length - eligible.length },
    `${eligible.length} review${eligible.length === 1 ? '' : 's'} ${hidden ? 'hidden' : 'restored'}`);
}

// ---------------------------------------------------------------- settings
export async function getPlatformSettings(_req, res) {
  const rows = (await query(`SELECT s.setting_key, s.setting_value, s.description, s.updated_at, u.full_name AS updated_by_name
                              FROM platform_settings s LEFT JOIN users u ON u.id = s.updated_by
                             WHERE s.setting_key NOT LIKE 'pref:%' ORDER BY s.setting_key`));
  const values = Object.fromEntries(Object.entries(await getSettings()).filter(([k]) => !isPref(k)));
  const history = await query(`SELECT l.id, l.details, l.created_at, u.full_name FROM activity_logs l LEFT JOIN users u ON u.id = l.user_id
                                WHERE l.action = 'admin.settings_updated' ORDER BY l.created_at DESC, l.id DESC LIMIT 10`);
  history.forEach((h) => { if (typeof h.details === 'string') { try { h.details = JSON.parse(h.details); } catch { /* keep */ } } });
  ok(res, { values, rows, history });
}

export async function updatePlatformSettings(req, res) {
  const allowed = ['platform_fee_percent', 'min_job_budget', 'max_proposals_per_day', 'currency'];
  const before = await getSettings();
  const changes = Object.entries(req.body).filter(([k, v]) => allowed.includes(k) && String(v) !== String(before[k]));
  if (!Object.keys(req.body).some((k) => allowed.includes(k))) throw ApiError.badRequest('Nothing to update');
  if (!changes.length) return ok(res, Object.fromEntries(Object.entries(before).filter(([k]) => !isPref(k))), 'No changes to save');
  await withTransaction(async (conn) => {
    for (const [k, v] of changes) {
      // eslint-disable-next-line no-await-in-loop
      await query('INSERT INTO platform_settings (setting_key, setting_value, updated_by) VALUES (?, ?, ?) ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)', [k, String(v), req.user.id], conn);
    }
  });
  logReq(req, 'admin.settings_updated', 'settings', null, Object.fromEntries(changes.map(([k, v]) => [k, { from: before[k], to: String(v) }])));
  const after = await getSettings();
  return ok(res, Object.fromEntries(Object.entries(after).filter(([k]) => !isPref(k))), 'Settings saved');
}

// ---------------------------------------------------------------- activity logs
export async function listLogs(req, res) {
  const pg = getPagination(req.query, 25, 200);
  const where = [];
  const params = [];
  if (req.query.action) { where.push('l.action LIKE ?'); params.push(`${req.query.action}%`); }
  if (req.query.userId) { where.push('l.user_id = ?'); params.push(Number(req.query.userId)); }
  if (req.query.entityType) { where.push('l.entity_type = ?'); params.push(req.query.entityType); }
  if (req.query.from) { where.push('l.created_at >= ?'); params.push(req.query.from); }
  if (req.query.to) { where.push('l.created_at < DATE_ADD(?, INTERVAL 1 DAY)'); params.push(req.query.to); }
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
  const rows = await query(`SELECT l.id, l.user_id, l.action, l.entity_type, l.entity_id, l.details, l.ip_address, l.created_at, u.full_name, u.email, u.role, u.avatar_url ${base}
                             ORDER BY l.created_at DESC, l.id DESC LIMIT ? OFFSET ?`, [...params, pg.limit, pg.offset]);
  rows.forEach((r) => { if (typeof r.details === 'string') { try { r.details = JSON.parse(r.details); } catch { /* keep */ } } });
  const entityTypes = (await query('SELECT DISTINCT entity_type FROM activity_logs WHERE entity_type IS NOT NULL ORDER BY entity_type')).map((r) => r.entity_type);
  return ok(res, rows, 'OK', { ...pageMeta(pg, total), entityTypes });
}
