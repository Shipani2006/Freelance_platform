import { query, queryOne } from '../config/db.js';
import { pickSort } from '../utils/pagination.js';

const SORTS = {
  rating: 'fp.rating_avg DESC, fp.rating_count DESC',
  rate_low: 'fp.hourly_rate IS NULL, fp.hourly_rate ASC',
  rate_high: 'fp.hourly_rate DESC',
  projects: 'fp.completed_projects DESC',
  newest: 'u.created_at DESC',
};

/** Search freelancers with filters, sorting and pagination. */
export async function search(f, { limit, offset }) {
  const where = ["u.role = 'freelancer'", "u.status = 'active'"];
  const params = [];
  if (f.q) {
    where.push('(u.full_name LIKE ? OR fp.title LIKE ? OR fp.bio LIKE ?)');
    params.push(`%${f.q}%`, `%${f.q}%`, `%${f.q}%`);
  }
  if (f.skills?.length) {
    where.push(`u.id IN (SELECT freelancer_id FROM freelancer_skills WHERE skill_id IN (?))`);
    params.push(f.skills);
  }
  if (f.categoryId) {
    where.push('u.id IN (SELECT fs.freelancer_id FROM freelancer_skills fs JOIN skills s ON s.id = fs.skill_id WHERE s.category_id = ?)');
    params.push(f.categoryId);
  }
  if (f.experience) { where.push('fp.experience_level = ?'); params.push(f.experience); }
  if (f.availability) { where.push('fp.availability = ?'); params.push(f.availability); }
  if (f.minRate !== undefined) { where.push('fp.hourly_rate >= ?'); params.push(f.minRate); }
  if (f.maxRate !== undefined) { where.push('fp.hourly_rate <= ?'); params.push(f.maxRate); }
  if (f.minRating !== undefined) { where.push('fp.rating_avg >= ?'); params.push(f.minRating); }
  if (f.minProjects !== undefined) { where.push('fp.completed_projects >= ?'); params.push(f.minProjects); }
  if (f.verified) where.push('fp.is_verified = 1');
  if (f.excludeId) { where.push('u.id <> ?'); params.push(f.excludeId); }

  const whereSql = where.join(' AND ');
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM users u JOIN freelancer_profiles fp ON fp.user_id = u.id WHERE ${whereSql}`, params);
  const rows = await query(
    `SELECT u.id, u.full_name, u.avatar_url, fp.title, fp.bio, fp.hourly_rate, fp.experience_level, fp.years_experience,
            fp.availability, fp.location, fp.is_verified, fp.rating_avg, fp.rating_count, fp.completed_projects
       FROM users u JOIN freelancer_profiles fp ON fp.user_id = u.id
      WHERE ${whereSql}
      ORDER BY ${pickSort(f.sort, SORTS, 'rating')}, u.id DESC
      LIMIT ? OFFSET ?`,
    [...params, limit, offset],
  );
  await attachSkills(rows);
  return { rows, total };
}

export async function attachSkills(rows) {
  if (!rows.length) return rows;
  const skills = await query(
    'SELECT fs.freelancer_id, s.id, s.name FROM freelancer_skills fs JOIN skills s ON s.id = fs.skill_id WHERE fs.freelancer_id IN (?) ORDER BY s.name',
    [rows.map((r) => r.id)],
  );
  rows.forEach((r) => { r.skills = skills.filter((s) => s.freelancer_id === r.id).map(({ id, name }) => ({ id, name })); });
  return rows;
}

/** Full public profile. */
export async function getProfile(id) {
  const profile = await queryOne(
    `SELECT u.id, u.full_name, u.avatar_url, u.created_at, u.status, fp.*
       FROM users u JOIN freelancer_profiles fp ON fp.user_id = u.id WHERE u.id = ? AND u.role = 'freelancer'`,
    [id],
  );
  if (!profile) return null;
  await attachSkills([profile]);
  const [portfolio, education, certifications, reviews, stats, reviewSummary] = await Promise.all([
    query('SELECT * FROM portfolio_projects WHERE freelancer_id = ? ORDER BY created_at DESC', [id]),
    query('SELECT * FROM education WHERE freelancer_id = ? ORDER BY end_year DESC, start_year DESC', [id]),
    query('SELECT * FROM certifications WHERE freelancer_id = ? ORDER BY issue_date DESC', [id]),
    query(
      `SELECT r.id, r.rating_overall, r.rating_quality, r.rating_communication, r.rating_timeliness, r.rating_professionalism,
              r.comment, r.created_at, u.full_name AS reviewer_name, u.avatar_url AS reviewer_avatar, c.title AS contract_title
         FROM reviews r JOIN users u ON u.id = r.reviewer_id JOIN contracts c ON c.id = r.contract_id
        WHERE r.reviewee_id = ? AND r.is_hidden = 0 ORDER BY r.created_at DESC LIMIT 20`,
      [id],
    ),
    queryOne(
      `SELECT (SELECT COUNT(*) FROM contracts WHERE freelancer_id = ? AND status = 'active') AS active_contracts,
              (SELECT COALESCE(SUM(freelancer_amount),0) FROM payments WHERE freelancer_id = ? AND status = 'released') AS total_earned`,
      [id, id],
    ),
    reviewSummaryFor(id),
  ]);
  return { ...profile, portfolio, education, certifications, reviews, stats, review_summary: reviewSummary };
}

/** Average per rating category plus star distribution for visible reviews of a user. */
export async function reviewSummaryFor(userId) {
  const row = await queryOne(
    `SELECT COUNT(*) AS count, COALESCE(AVG(rating_overall),0) AS overall, COALESCE(AVG(rating_quality),0) AS quality,
            COALESCE(AVG(rating_communication),0) AS communication, COALESCE(AVG(rating_timeliness),0) AS timeliness,
            COALESCE(AVG(rating_professionalism),0) AS professionalism,
            COALESCE(SUM(ROUND(rating_overall) = 5),0) AS s5, COALESCE(SUM(ROUND(rating_overall) = 4),0) AS s4,
            COALESCE(SUM(ROUND(rating_overall) = 3),0) AS s3, COALESCE(SUM(ROUND(rating_overall) = 2),0) AS s2,
            COALESCE(SUM(ROUND(rating_overall) = 1),0) AS s1
       FROM reviews WHERE reviewee_id = ? AND is_hidden = 0`,
    [userId],
  );
  Object.keys(row).forEach((k) => { row[k] = Number(row[k]); });
  return row;
}

export const isComplete = (p, skillCount) => Boolean(p.title && p.bio && p.hourly_rate && skillCount > 0);
