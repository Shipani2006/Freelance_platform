import { query, queryOne, withTransaction } from '../config/db.js';
import * as Freelancers from '../models/freelancerModel.js';
import * as Users from '../models/userModel.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created } from '../utils/response.js';
import { getPagination, pageMeta } from '../utils/pagination.js';
import { fileUrl, removeUpload } from '../utils/files.js';
import { logReq } from '../services/activityService.js';
import { notify } from '../services/notificationService.js';

const listParam = (v) => [].concat(v ?? []).flatMap((x) => String(x).split(',')).map(Number).filter((n) => Number.isInteger(n) && n > 0);
const num = (v) => (v === undefined || v === '' ? undefined : Number(v));

// ---------- avatar (any role) ----------
export async function uploadAvatar(req, res) {
  if (!req.file) throw ApiError.badRequest('Choose an image to upload');
  const url = fileUrl(req.file, 'avatars');
  const old = await queryOne('SELECT avatar_url FROM users WHERE id = ?', [req.user.id]);
  await Users.update(req.user.id, { avatar_url: url });
  removeUpload(old?.avatar_url);
  ok(res, { avatarUrl: url }, 'Profile picture updated');
}

// ---------- client ----------
const clientSelect = `SELECT u.id, u.full_name, u.email, u.avatar_url, u.created_at, cp.*,
  (SELECT COUNT(*) FROM jobs WHERE client_id = u.id AND status <> 'draft') AS jobs_posted,
  (SELECT COUNT(*) FROM contracts WHERE client_id = u.id AND status IN ('active','completed')) AS hires
  FROM users u JOIN client_profiles cp ON cp.user_id = u.id`;

export async function getMyClientProfile(req, res) {
  ok(res, await queryOne(`${clientSelect} WHERE u.id = ?`, [req.user.id]));
}

export async function getClientProfile(req, res) {
  const p = await queryOne(`${clientSelect} WHERE u.id = ? AND u.role = 'client' AND u.status = 'active'`, [req.params.id]);
  if (!p) throw ApiError.notFound('Client not found');
  delete p.email;
  delete p.phone;
  const [reviews, summary, extra] = await Promise.all([
    query(
      `SELECT r.id, r.rating_overall, r.rating_quality, r.rating_communication, r.rating_timeliness, r.rating_professionalism,
              r.comment, r.created_at, u.id AS reviewer_id, u.full_name AS reviewer_name, u.avatar_url AS reviewer_avatar, c.title AS contract_title
         FROM reviews r JOIN users u ON u.id = r.reviewer_id JOIN contracts c ON c.id = r.contract_id
        WHERE r.reviewee_id = ? AND r.is_hidden = 0 ORDER BY r.created_at DESC LIMIT 10`, [p.id],
    ),
    Freelancers.reviewSummaryFor(p.id),
    queryOne(
      `SELECT (SELECT COUNT(*) FROM jobs WHERE client_id = ? AND status = 'open' AND removed_by_admin = 0) AS open_jobs,
              (SELECT COUNT(*) FROM contracts WHERE client_id = ? AND status = 'completed') AS completed_contracts,
              (SELECT COALESCE(SUM(amount),0) FROM payments WHERE client_id = ? AND status IN ('held','release_pending','released')) AS total_spent,
              EXISTS(SELECT 1 FROM payments WHERE client_id = ? AND status IN ('held','release_pending','released','refunded')) AS payment_verified`,
      [p.id, p.id, p.id, p.id],
    ),
  ]);
  p.reviews = reviews;
  p.review_summary = summary;
  Object.assign(p, extra);
  ok(res, p);
}

export async function updateClientProfile(req, res) {
  const b = req.body;
  await withTransaction(async (conn) => {
    await query('UPDATE users SET full_name = ?, profile_completed = 1 WHERE id = ?', [b.fullName, req.user.id], conn);
    await query(
      `UPDATE client_profiles SET company_name = ?, company_description = ?, industry = ?, location = ?, phone = ?, website = ? WHERE user_id = ?`,
      [b.companyName || null, b.companyDescription || null, b.industry || null, b.location || null, b.phone || null, b.website || null, req.user.id],
      conn,
    );
  });
  logReq(req, 'profile.update', 'user', req.user.id);
  ok(res, await queryOne(`${clientSelect} WHERE u.id = ?`, [req.user.id]), 'Profile saved');
}

// ---------- freelancer: public ----------
export async function searchFreelancers(req, res) {
  const pg = getPagination(req.query, 12, 50);
  const q = req.query;
  const { rows, total } = await Freelancers.search({
    q: q.q?.trim(),
    skills: listParam(q.skills),
    categoryId: num(q.categoryId),
    experience: q.experience,
    availability: q.availability,
    minRate: num(q.minRate),
    maxRate: num(q.maxRate),
    minRating: num(q.minRating),
    minProjects: num(q.minProjects),
    verified: q.verified === 'true',
    excludeId: num(q.excludeId),
    sort: q.sort,
  }, pg);
  ok(res, rows, 'OK', pageMeta(pg, total));
}

export async function getFreelancer(req, res) {
  const p = await Freelancers.getProfile(req.params.id);
  if (!p || (p.status !== 'active' && req.user?.role !== 'admin')) throw ApiError.notFound('Freelancer not found');
  ok(res, p);
}

/**
 * Public testimonials for the home page: recent, visible, well-rated reviews that have a written comment,
 * plus a platform-wide rating summary. Only public profile data (names, avatars, titles) is returned.
 */
export async function testimonials(req, res) {
  const limit = Math.min(Math.max(Number(req.query.limit) || 6, 1), 12);
  const [reviews, summary] = await Promise.all([
    query(
      `SELECT r.id, r.rating_overall, r.comment, r.created_at,
              ru.id AS reviewer_id, ru.full_name AS reviewer_name, ru.avatar_url AS reviewer_avatar, ru.role AS reviewer_role,
              cp.company_name AS reviewer_company, fpr.title AS reviewer_title,
              te.id AS reviewee_id, te.full_name AS reviewee_name, te.role AS reviewee_role, c.title AS contract_title
         FROM reviews r
         JOIN users ru ON ru.id = r.reviewer_id
         JOIN users te ON te.id = r.reviewee_id
         JOIN contracts c ON c.id = r.contract_id
         LEFT JOIN client_profiles cp ON cp.user_id = ru.id
         LEFT JOIN freelancer_profiles fpr ON fpr.user_id = ru.id
        WHERE r.is_hidden = 0 AND r.rating_overall >= 4 AND r.comment IS NOT NULL AND CHAR_LENGTH(r.comment) >= 40
          AND ru.status = 'active' AND te.status = 'active'
        ORDER BY r.rating_overall DESC, r.created_at DESC
        LIMIT ?`,
      [limit],
    ),
    queryOne('SELECT COUNT(*) AS count, COALESCE(AVG(rating_overall),0) AS average FROM reviews WHERE is_hidden = 0'),
  ]);
  ok(res, { reviews, summary: { count: Number(summary.count), average: Number(summary.average) } });
}

// ---------- freelancer: own profile ----------
async function refreshCompletion(userId, conn) {
  const p = await queryOne('SELECT * FROM freelancer_profiles WHERE user_id = ?', [userId], conn);
  const [{ n }] = await query('SELECT COUNT(*) AS n FROM freelancer_skills WHERE freelancer_id = ?', [userId], conn);
  await query('UPDATE users SET profile_completed = ? WHERE id = ?', [Freelancers.isComplete(p, n) ? 1 : 0, userId], conn);
}

export async function getMyFreelancerProfile(req, res) {
  const p = await Freelancers.getProfile(req.user.id);
  p.verifications = await query('SELECT id, document_type, document_name, status, review_notes, created_at, reviewed_at FROM user_verifications WHERE user_id = ? ORDER BY created_at DESC', [req.user.id]);
  ok(res, p);
}

export async function updateFreelancerProfile(req, res) {
  const b = req.body;
  const skillIds = listParam(b.skills).slice(0, 20);
  await withTransaction(async (conn) => {
    await query('UPDATE users SET full_name = ? WHERE id = ?', [b.fullName, req.user.id], conn);
    await query(
      `UPDATE freelancer_profiles SET title = ?, bio = ?, hourly_rate = ?, experience_level = ?, years_experience = ?,
              experience_summary = ?, availability = ?, location = ? WHERE user_id = ?`,
      [b.title, b.bio, b.hourlyRate, b.experienceLevel, b.yearsExperience || 0, b.experienceSummary || null, b.availability, b.location || null, req.user.id],
      conn,
    );
    await query('DELETE FROM freelancer_skills WHERE freelancer_id = ?', [req.user.id], conn);
    if (skillIds.length) {
      const valid = await query('SELECT id FROM skills WHERE id IN (?) AND is_active = 1', [skillIds], conn);
      if (valid.length) await query('INSERT INTO freelancer_skills (freelancer_id, skill_id) VALUES ?', [valid.map((s) => [req.user.id, s.id])], conn);
    }
    await refreshCompletion(req.user.id, conn);
  });
  logReq(req, 'profile.update', 'user', req.user.id);
  const user = await Users.findById(req.user.id);
  ok(res, { profile: await Freelancers.getProfile(req.user.id), user: Users.toPublic(user) }, 'Profile saved');
}

// ---------- portfolio / education / certifications ----------
async function ownItem(table, id, userId) {
  const row = await queryOne(`SELECT * FROM ${table} WHERE id = ? AND freelancer_id = ?`, [id, userId]);
  if (!row) throw ApiError.notFound('Item not found');
  return row;
}

export async function addPortfolio(req, res) {
  const { title, description, projectUrl } = req.body;
  const image = req.file ? fileUrl(req.file, 'portfolio') : null;
  const r = await query('INSERT INTO portfolio_projects (freelancer_id, title, description, project_url, image_url) VALUES (?, ?, ?, ?, ?)',
    [req.user.id, title, description || null, projectUrl || null, image]);
  created(res, await queryOne('SELECT * FROM portfolio_projects WHERE id = ?', [r.insertId]), 'Portfolio project added');
}

export async function updatePortfolio(req, res) {
  const item = await ownItem('portfolio_projects', req.params.id, req.user.id);
  const { title, description, projectUrl } = req.body;
  let image = item.image_url;
  if (req.file) { image = fileUrl(req.file, 'portfolio'); removeUpload(item.image_url); }
  await query('UPDATE portfolio_projects SET title = ?, description = ?, project_url = ?, image_url = ? WHERE id = ?', [title, description || null, projectUrl || null, image, item.id]);
  ok(res, await queryOne('SELECT * FROM portfolio_projects WHERE id = ?', [item.id]), 'Portfolio project updated');
}

export async function deletePortfolio(req, res) {
  const item = await ownItem('portfolio_projects', req.params.id, req.user.id);
  await query('DELETE FROM portfolio_projects WHERE id = ?', [item.id]);
  removeUpload(item.image_url);
  ok(res, null, 'Portfolio project removed');
}

export async function addEducation(req, res) {
  const b = req.body;
  const r = await query('INSERT INTO education (freelancer_id, institution, degree, field_of_study, start_year, end_year) VALUES (?, ?, ?, ?, ?, ?)',
    [req.user.id, b.institution, b.degree, b.fieldOfStudy || null, b.startYear || null, b.endYear || null]);
  created(res, await queryOne('SELECT * FROM education WHERE id = ?', [r.insertId]), 'Education added');
}

export async function updateEducation(req, res) {
  const item = await ownItem('education', req.params.id, req.user.id);
  const b = req.body;
  await query('UPDATE education SET institution = ?, degree = ?, field_of_study = ?, start_year = ?, end_year = ? WHERE id = ?',
    [b.institution, b.degree, b.fieldOfStudy || null, b.startYear || null, b.endYear || null, item.id]);
  ok(res, await queryOne('SELECT * FROM education WHERE id = ?', [item.id]), 'Education updated');
}

export async function deleteEducation(req, res) {
  const item = await ownItem('education', req.params.id, req.user.id);
  await query('DELETE FROM education WHERE id = ?', [item.id]);
  ok(res, null, 'Education removed');
}

export async function addCertification(req, res) {
  const b = req.body;
  const r = await query('INSERT INTO certifications (freelancer_id, name, issuer, issue_date, credential_url) VALUES (?, ?, ?, ?, ?)',
    [req.user.id, b.name, b.issuer || null, b.issueDate || null, b.credentialUrl || null]);
  created(res, await queryOne('SELECT * FROM certifications WHERE id = ?', [r.insertId]), 'Certification added');
}

export async function updateCertification(req, res) {
  const item = await ownItem('certifications', req.params.id, req.user.id);
  const b = req.body;
  await query('UPDATE certifications SET name = ?, issuer = ?, issue_date = ?, credential_url = ? WHERE id = ?',
    [b.name, b.issuer || null, b.issueDate || null, b.credentialUrl || null, item.id]);
  ok(res, await queryOne('SELECT * FROM certifications WHERE id = ?', [item.id]), 'Certification updated');
}

export async function deleteCertification(req, res) {
  const item = await ownItem('certifications', req.params.id, req.user.id);
  await query('DELETE FROM certifications WHERE id = ?', [item.id]);
  ok(res, null, 'Certification removed');
}

// ---------- verification request ----------
export async function requestVerification(req, res) {
  if (!req.file) throw ApiError.badRequest('Upload a supporting document');
  const pending = await queryOne("SELECT id FROM user_verifications WHERE user_id = ? AND status = 'pending'", [req.user.id]);
  if (pending) {
    removeUpload(fileUrl(req.file, 'verifications'));
    throw ApiError.conflict('You already have a pending verification request');
  }
  const r = await query(
    'INSERT INTO user_verifications (user_id, document_type, document_path, document_name, notes) VALUES (?, ?, ?, ?, ?)',
    [req.user.id, req.body.documentType, fileUrl(req.file, 'verifications'), req.file.originalname.slice(0, 255), req.body.notes || null],
  );
  logReq(req, 'verification.request', 'user_verification', r.insertId);
  const admins = await query("SELECT id FROM users WHERE role = 'admin' AND status = 'active'");
  admins.forEach((a) => notify(a.id, { type: 'verification_requested', title: 'New verification request', message: `${req.user.full_name} requested profile verification.`, url: '/admin/verifications' }));
  created(res, await queryOne('SELECT * FROM user_verifications WHERE id = ?', [r.insertId]), 'Verification request submitted');
}

// ---------- catalog ----------
export async function listCategories(req, res) {
  const rows = await query(
    `SELECT c.id, c.name, c.description, c.icon,
            (SELECT COUNT(*) FROM jobs j WHERE j.category_id = c.id AND j.status = 'open') AS open_jobs
       FROM job_categories c WHERE c.is_active = 1 ORDER BY c.name`,
  );
  ok(res, rows);
}

export async function listSkills(req, res) {
  const params = [];
  let where = 's.is_active = 1';
  if (req.query.categoryId) { where += ' AND s.category_id = ?'; params.push(Number(req.query.categoryId)); }
  if (req.query.q) { where += ' AND s.name LIKE ?'; params.push(`%${req.query.q}%`); }
  ok(res, await query(`SELECT s.id, s.name, s.category_id FROM skills s WHERE ${where} ORDER BY s.name`, params));
}
