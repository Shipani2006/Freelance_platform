import { query, queryOne } from '../config/db.js';
import { ok } from '../utils/response.js';
import { monthlySeries } from '../services/statsService.js';

const recentActivity = (userId) => query(
  'SELECT id, type, title, message, link, created_at FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 8',
  [userId],
);

const upcomingDeadlines = (col, userId) => query(
  `SELECT m.id, m.title, m.due_date, m.status, m.amount, c.id AS contract_id, c.title AS contract_title
     FROM milestones m JOIN contracts c ON c.id = m.contract_id
    WHERE c.${col} = ? AND c.status IN ('active','disputed') AND m.status NOT IN ('approved','released','refunded') AND m.due_date IS NOT NULL
    ORDER BY m.due_date ASC LIMIT 6`,
  [userId],
);

async function clientDashboard(id) {
  const stats = await queryOne(
    `SELECT
       (SELECT COUNT(*) FROM jobs WHERE client_id = ?) AS total_jobs,
       (SELECT COUNT(*) FROM jobs WHERE client_id = ? AND status = 'open') AS open_jobs,
       (SELECT COUNT(*) FROM jobs WHERE client_id = ? AND status = 'in_progress') AS active_projects,
       (SELECT COUNT(*) FROM proposals p JOIN jobs j ON j.id = p.job_id WHERE j.client_id = ? AND p.status <> 'withdrawn') AS received_proposals,
       (SELECT COUNT(*) FROM proposals p JOIN jobs j ON j.id = p.job_id WHERE j.client_id = ? AND p.status IN ('submitted')) AS new_proposals,
       (SELECT COUNT(*) FROM contracts WHERE client_id = ? AND status IN ('active','pending','disputed')) AS ongoing_contracts,
       (SELECT COUNT(*) FROM contracts WHERE client_id = ? AND status = 'completed') AS completed_projects,
       (SELECT COALESCE(SUM(amount),0) FROM payments WHERE client_id = ? AND status IN ('held','release_pending','released')) AS total_spent,
       (SELECT COALESCE(SUM(amount),0) FROM payments WHERE client_id = ? AND status IN ('held','release_pending')) AS pending_payments,
       (SELECT COALESCE(SUM(m.amount),0) FROM milestones m JOIN contracts c ON c.id = m.contract_id WHERE c.client_id = ? AND c.status = 'active' AND m.status = 'pending') AS unfunded_milestones`,
    Array(10).fill(id),
  );
  const [spending, activity, deadlines, recentProposals] = await Promise.all([
    monthlySeries(
      `SELECT DATE_FORMAT(paid_at, '%Y-%m') AS ym, SUM(amount) AS value FROM payments
        WHERE client_id = ? AND status IN ('held','release_pending','released') AND paid_at >= ? GROUP BY ym`, [id]),
    recentActivity(id),
    upcomingDeadlines('client_id', id),
    query(
      `SELECT p.id, p.bid_amount, p.status, p.created_at, j.id AS job_id, j.title AS job_title, u.full_name AS freelancer_name, u.avatar_url
         FROM proposals p JOIN jobs j ON j.id = p.job_id JOIN users u ON u.id = p.freelancer_id
        WHERE j.client_id = ? AND p.status IN ('submitted','viewed','shortlisted') ORDER BY p.created_at DESC LIMIT 5`, [id]),
  ]);
  return { stats, charts: { spending }, activity, deadlines, recentProposals };
}

async function freelancerDashboard(id) {
  const stats = await queryOne(
    `SELECT
       (SELECT COUNT(*) FROM proposals WHERE freelancer_id = ?) AS total_proposals,
       (SELECT COUNT(*) FROM proposals WHERE freelancer_id = ? AND status IN ('submitted','viewed','shortlisted')) AS pending_proposals,
       (SELECT COUNT(*) FROM proposals WHERE freelancer_id = ? AND status = 'accepted') AS accepted_proposals,
       (SELECT COUNT(*) FROM contracts WHERE freelancer_id = ? AND status IN ('active','pending','disputed')) AS active_contracts,
       (SELECT COUNT(*) FROM contracts WHERE freelancer_id = ? AND status = 'completed') AS completed_projects,
       (SELECT COALESCE(SUM(freelancer_amount),0) FROM payments WHERE freelancer_id = ? AND status = 'released') AS total_earnings,
       (SELECT COALESCE(SUM(freelancer_amount),0) FROM payments WHERE freelancer_id = ? AND status IN ('held','release_pending')) AS pending_payments,
       (SELECT rating_avg FROM freelancer_profiles WHERE user_id = ?) AS avg_rating,
       (SELECT rating_count FROM freelancer_profiles WHERE user_id = ?) AS rating_count,
       (SELECT COUNT(*) FROM contracts WHERE freelancer_id = ? AND status = 'pending') AS offers_waiting`,
    Array(10).fill(id),
  );
  const [earnings, activity, deadlines, recommended] = await Promise.all([
    monthlySeries(
      `SELECT DATE_FORMAT(released_at, '%Y-%m') AS ym, SUM(freelancer_amount) AS value FROM payments
        WHERE freelancer_id = ? AND status = 'released' AND released_at >= ? GROUP BY ym`, [id]),
    recentActivity(id),
    upcomingDeadlines('freelancer_id', id),
    // Open jobs matching the freelancer's skills that they have not applied to yet
    query(
      `SELECT j.id, j.title, j.budget_type, j.budget_min, j.budget_max, j.created_at, COUNT(*) AS matches
         FROM jobs j JOIN job_skills js ON js.job_id = j.id
        WHERE j.status = 'open' AND js.skill_id IN (SELECT skill_id FROM freelancer_skills WHERE freelancer_id = ?)
          AND j.id NOT IN (SELECT job_id FROM proposals WHERE freelancer_id = ?)
        GROUP BY j.id ORDER BY matches DESC, j.created_at DESC LIMIT 5`, [id, id]),
  ]);
  const totals = await queryOne(
    "SELECT COUNT(*) AS total, SUM(status = 'accepted') AS accepted FROM proposals WHERE freelancer_id = ? AND status <> 'withdrawn'", [id],
  );
  stats.success_rate = totals.total ? Math.round((Number(totals.accepted) / totals.total) * 100) : 0;
  return { stats, charts: { earnings }, activity, deadlines, recommended };
}

async function adminDashboard() {
  const stats = await queryOne(
    `SELECT
       (SELECT COUNT(*) FROM users WHERE role <> 'admin') AS total_users,
       (SELECT COUNT(*) FROM users WHERE role = 'client') AS total_clients,
       (SELECT COUNT(*) FROM users WHERE role = 'freelancer') AS total_freelancers,
       (SELECT COUNT(*) FROM jobs) AS total_jobs,
       (SELECT COUNT(*) FROM jobs WHERE status = 'open') AS open_jobs,
       (SELECT COUNT(*) FROM contracts WHERE status = 'active') AS active_contracts,
       (SELECT COUNT(*) FROM contracts WHERE status = 'completed') AS completed_contracts,
       (SELECT COUNT(*) FROM transactions) AS total_transactions,
       (SELECT COALESCE(SUM(amount),0) FROM payments WHERE status IN ('held','release_pending','released')) AS transaction_volume,
       (SELECT COALESCE(SUM(platform_fee),0) FROM payments WHERE status = 'released') AS platform_revenue,
       (SELECT COUNT(*) FROM user_verifications WHERE status = 'pending') AS pending_verifications,
       (SELECT COUNT(*) FROM disputes WHERE status IN ('open','under_review','awaiting_response')) AS open_disputes`,
  );
  const [registrations, revenue, jobsPosted, categories, recentLogs, recentPayments] = await Promise.all([
    monthlySeries("SELECT DATE_FORMAT(created_at, '%Y-%m') AS ym, COUNT(*) AS value FROM users WHERE role <> 'admin' AND created_at >= ? GROUP BY ym"),
    monthlySeries("SELECT DATE_FORMAT(released_at, '%Y-%m') AS ym, SUM(platform_fee) AS value FROM payments WHERE status = 'released' AND released_at >= ? GROUP BY ym"),
    monthlySeries("SELECT DATE_FORMAT(created_at, '%Y-%m') AS ym, COUNT(*) AS value FROM jobs WHERE created_at >= ? GROUP BY ym"),
    query(`SELECT c.name, COUNT(j.id) AS value FROM job_categories c LEFT JOIN jobs j ON j.category_id = c.id
            GROUP BY c.id HAVING value > 0 ORDER BY value DESC LIMIT 8`),
    query(`SELECT l.id, l.action, l.entity_type, l.entity_id, l.created_at, u.full_name FROM activity_logs l
             LEFT JOIN users u ON u.id = l.user_id ORDER BY l.created_at DESC LIMIT 8`),
    query(`SELECT p.id, p.receipt_number, p.amount, p.status, p.created_at, c.full_name AS client_name, f.full_name AS freelancer_name
             FROM payments p JOIN users c ON c.id = p.client_id JOIN users f ON f.id = p.freelancer_id ORDER BY p.created_at DESC LIMIT 6`),
  ]);
  return { stats, charts: { registrations, revenue, jobsPosted, categories }, recentLogs, recentPayments };
}

export async function getDashboard(req, res) {
  const { role, id } = req.user;
  const data = role === 'admin' ? await adminDashboard() : role === 'client' ? await clientDashboard(id) : await freelancerDashboard(id);
  ok(res, data);
}

/** Public marketplace numbers for the landing page (live counts). */
export async function publicStats(_req, res) {
  const stats = await queryOne(
    `SELECT (SELECT COUNT(*) FROM users WHERE role = 'freelancer' AND status = 'active') AS freelancers,
            (SELECT COUNT(*) FROM users WHERE role = 'client' AND status = 'active') AS clients,
            (SELECT COUNT(*) FROM jobs WHERE status = 'open' AND removed_by_admin = 0) AS open_jobs,
            (SELECT COUNT(*) FROM contracts WHERE status = 'completed') AS completed_contracts`,
  );
  ok(res, stats);
}
