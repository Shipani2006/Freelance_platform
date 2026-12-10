import { query, queryOne } from '../config/db.js';
import { pickSort } from '../utils/pagination.js';

const SORTS = {
  newest: 'j.published_at DESC, j.id DESC',
  oldest: 'j.published_at ASC, j.id ASC',
  budget_high: 'j.budget_max DESC',
  budget_low: 'j.budget_min ASC',
  deadline: 'j.deadline IS NULL, j.deadline ASC',
  fewest_proposals: 'j.proposals_count ASC, j.published_at DESC',
};

export const LIST_COLS = `j.id, j.client_id, j.category_id, j.title, j.description, j.experience_level, j.budget_type, j.budget_min,
  j.budget_max, j.deadline, j.delivery_days, j.status, j.proposals_count, j.published_at, j.created_at, j.updated_at,
  c.name AS category_name, u.full_name AS client_name, u.avatar_url AS client_avatar, cp.company_name, cp.location AS client_location,
  cp.rating_avg AS client_rating`;

// Extra client trust signals shown on public job cards (computed per row; additive to LIST_COLS).
const CLIENT_SIGNALS = `cp.rating_count AS client_rating_count,
  EXISTS(SELECT 1 FROM payments pv WHERE pv.client_id = j.client_id AND pv.status IN ('held','release_pending','released','refunded')) AS client_payment_verified,
  (SELECT COUNT(*) FROM contracts ch WHERE ch.client_id = j.client_id AND ch.status IN ('active','completed')) AS client_hires`;

const FROM = `FROM jobs j
  LEFT JOIN job_categories c ON c.id = j.category_id
  JOIN users u ON u.id = j.client_id
  LEFT JOIN client_profiles cp ON cp.user_id = j.client_id`;

export async function attachSkills(rows) {
  if (!rows.length) return rows;
  const skills = await query('SELECT js.job_id, s.id, s.name FROM job_skills js JOIN skills s ON s.id = js.skill_id WHERE js.job_id IN (?) ORDER BY s.name', [rows.map((r) => r.id)]);
  rows.forEach((r) => { r.skills = skills.filter((s) => s.job_id === r.id).map(({ id, name }) => ({ id, name })); });
  return rows;
}

/** Public job search (open jobs only). */
export async function search(f, { limit, offset }) {
  const where = ["j.status = 'open'", 'j.removed_by_admin = 0', "u.status = 'active'"];
  const params = [];
  if (f.q) {
    where.push('(MATCH(j.title, j.description) AGAINST (? IN BOOLEAN MODE) OR j.title LIKE ?)');
    const terms = f.q.replace(/[+\-<>()~*"@]/g, ' ').split(/\s+/).filter(Boolean).map((t) => `${t}*`).join(' ');
    params.push(terms || f.q, `%${f.q}%`);
  }
  if (f.categoryId) { where.push('j.category_id = ?'); params.push(f.categoryId); }
  if (f.clientId) { where.push('j.client_id = ?'); params.push(f.clientId); }
  if (f.excludeId) { where.push('j.id <> ?'); params.push(f.excludeId); }
  if (f.skills?.length) { where.push('j.id IN (SELECT job_id FROM job_skills WHERE skill_id IN (?))'); params.push(f.skills); }
  if (f.experience) { where.push('j.experience_level = ?'); params.push(f.experience); }
  if (f.budgetType) { where.push('j.budget_type = ?'); params.push(f.budgetType); }
  if (f.budgetMin !== undefined) { where.push('j.budget_max >= ?'); params.push(f.budgetMin); }
  if (f.budgetMax !== undefined) { where.push('j.budget_min <= ?'); params.push(f.budgetMax); }
  if (f.deadlineBefore) { where.push('j.deadline IS NOT NULL AND j.deadline <= ?'); params.push(f.deadlineBefore); }
  if (f.postedWithin) { where.push('j.published_at >= DATE_SUB(NOW(), INTERVAL ? DAY)'); params.push(f.postedWithin); }

  const whereSql = where.join(' AND ');
  const [{ total }] = await query(`SELECT COUNT(*) AS total ${FROM} WHERE ${whereSql}`, params);
  const rows = await query(`SELECT ${LIST_COLS}, ${CLIENT_SIGNALS} ${FROM} WHERE ${whereSql} ORDER BY ${pickSort(f.sort, SORTS, 'newest')} LIMIT ? OFFSET ?`, [...params, limit, offset]);
  return { rows: await attachSkills(rows), total };
}

/** Jobs of one client (all statuses). */
export async function listForClient(clientId, { status, q }, { limit, offset }) {
  const where = ['j.client_id = ?'];
  const params = [clientId];
  if (status) { where.push('j.status = ?'); params.push(status); }
  if (q) { where.push('j.title LIKE ?'); params.push(`%${q}%`); }
  const whereSql = where.join(' AND ');
  const [{ total }] = await query(`SELECT COUNT(*) AS total ${FROM} WHERE ${whereSql}`, params);
  const rows = await query(
    `SELECT ${LIST_COLS}, j.removed_by_admin,
            (SELECT COUNT(*) FROM proposals p WHERE p.job_id = j.id AND p.status = 'submitted') AS new_proposals,
            (SELECT COUNT(*) FROM proposals p WHERE p.job_id = j.id AND p.status = 'shortlisted') AS shortlisted,
            (SELECT id FROM contracts ct WHERE ct.job_id = j.id AND ct.status <> 'cancelled' LIMIT 1) AS contract_id
       ${FROM} WHERE ${whereSql} ORDER BY j.created_at DESC LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );
  return { rows: await attachSkills(rows), total };
}

export async function findById(id, conn) {
  return queryOne('SELECT * FROM jobs WHERE id = ?', [id], conn);
}

export async function getDetail(id) {
  const job = await queryOne(`SELECT ${LIST_COLS}, j.additional_requirements, j.removed_by_admin, cp.company_description, cp.rating_count AS client_rating_count,
      u.created_at AS client_since,
      (SELECT COUNT(*) FROM jobs WHERE client_id = j.client_id AND status <> 'draft') AS client_jobs_posted,
      (SELECT COUNT(*) FROM contracts WHERE client_id = j.client_id AND status IN ('active','completed')) AS client_hires,
      (SELECT COALESCE(SUM(amount),0) FROM payments WHERE client_id = j.client_id AND status IN ('held','release_pending','released')) AS client_total_spent,
      EXISTS(SELECT 1 FROM payments pv WHERE pv.client_id = j.client_id AND pv.status IN ('held','release_pending','released','refunded')) AS client_payment_verified,
      (SELECT COUNT(*) FROM jobs oj WHERE oj.client_id = j.client_id AND oj.status = 'open' AND oj.removed_by_admin = 0) AS client_open_jobs
    ${FROM} WHERE j.id = ?`, [id]);
  if (!job) return null;
  await attachSkills([job]);
  job.attachments = await query('SELECT id, file_name, file_path, mime_type, size_bytes FROM job_attachments WHERE job_id = ?', [id]);
  return job;
}

export const refreshProposalCount = (jobId, conn) =>
  query("UPDATE jobs SET proposals_count = (SELECT COUNT(*) FROM proposals WHERE job_id = ? AND status <> 'withdrawn') WHERE id = ?", [jobId, jobId], conn);
