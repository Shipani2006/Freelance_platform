import { query, queryOne } from '../config/db.js';
import { ok } from '../utils/response.js';
import {
  inWindow, inr, monthlyMulti, monthlySeries, pctChange, plural, statusRows, trendInsight, zipSeries,
} from '../services/statsService.js';

/**
 * Role dashboards. Every query is scoped by req.user (id + role) on the server; the client never
 * chooses whose data it sees. Shape (all roles):
 *   { role, kpis: {...}, charts: {...}, insights: [{tone,text}], attention: [{kind,title,detail,to,tone}], ...lists }
 * KPI deltas compare the last 30 days with the 30 days before (rolling windows, so a half-finished
 * calendar month is never compared to a full one).
 */

const PAID = "('held','release_pending','released')";
const HELD = "('held','release_pending')";
const MONTHS = 12;
const n = (v) => Number(v) || 0;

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

const daysAgo = (d) => Math.max(0, Math.floor((Date.now() - new Date(`${String(d).replace(' ', 'T')}Z`).getTime()) / 86400000));
const share = (part, total) => (n(total) ? Math.round((n(part) / n(total)) * 100) : 0);

/* ------------------------------------------------------------------ client */

async function clientDashboard(id) {
  const k = await queryOne(
    `SELECT
       (SELECT COALESCE(SUM(amount),0) FROM payments WHERE client_id = ? AND status IN ${PAID} AND ${inWindow('paid_at', 0)}) AS spend_30,
       (SELECT COALESCE(SUM(amount),0) FROM payments WHERE client_id = ? AND status IN ${PAID} AND ${inWindow('paid_at', 1)}) AS spend_prev,
       (SELECT COALESCE(SUM(amount),0) FROM payments WHERE client_id = ? AND status IN ${PAID}) AS total_spent,
       (SELECT COALESCE(SUM(amount),0) FROM payments WHERE client_id = ? AND status IN ${HELD}) AS escrow_held,
       (SELECT COALESCE(SUM(amount),0) FROM payments WHERE client_id = ? AND status = 'released') AS released,
       (SELECT COALESCE(SUM(amount),0) FROM payments WHERE client_id = ? AND status = 'refunded') AS refunded,
       (SELECT COALESCE(SUM(m.amount),0) FROM milestones m JOIN contracts c ON c.id = m.contract_id
          WHERE c.client_id = ? AND c.status = 'active' AND m.status = 'pending') AS unfunded,
       (SELECT COUNT(*) FROM jobs WHERE client_id = ? AND status <> 'draft') AS total_jobs,
       (SELECT COUNT(*) FROM jobs WHERE client_id = ? AND status = 'open') AS open_jobs,
       (SELECT COUNT(*) FROM jobs WHERE client_id = ? AND ${inWindow('created_at', 0)}) AS jobs_30,
       (SELECT COUNT(*) FROM jobs WHERE client_id = ? AND ${inWindow('created_at', 1)}) AS jobs_prev,
       (SELECT COUNT(*) FROM proposals p JOIN jobs j ON j.id = p.job_id WHERE j.client_id = ? AND p.status <> 'withdrawn') AS proposals_total,
       (SELECT COUNT(*) FROM proposals p JOIN jobs j ON j.id = p.job_id WHERE j.client_id = ? AND p.status = 'submitted') AS new_proposals,
       (SELECT COUNT(*) FROM proposals p JOIN jobs j ON j.id = p.job_id WHERE j.client_id = ? AND ${inWindow('p.created_at', 0)}) AS proposals_30,
       (SELECT COUNT(*) FROM proposals p JOIN jobs j ON j.id = p.job_id WHERE j.client_id = ? AND ${inWindow('p.created_at', 1)}) AS proposals_prev,
       (SELECT COUNT(*) FROM contracts WHERE client_id = ? AND status IN ('active','disputed')) AS active_contracts,
       (SELECT COUNT(*) FROM contracts WHERE client_id = ? AND status = 'pending') AS pending_offers,
       (SELECT COUNT(*) FROM contracts WHERE client_id = ? AND status = 'completed') AS completed_contracts,
       (SELECT COUNT(*) FROM milestones m JOIN contracts c ON c.id = m.contract_id WHERE c.client_id = ? AND m.status = 'submitted') AS awaiting_approval,
       (SELECT COALESCE(SUM(m.amount),0) FROM milestones m JOIN contracts c ON c.id = m.contract_id WHERE c.client_id = ? AND m.status = 'submitted') AS awaiting_amount,
       (SELECT COUNT(*) FROM disputes d JOIN contracts c ON c.id = d.contract_id
          WHERE c.client_id = ? AND d.status IN ('open','under_review','awaiting_response')) AS open_disputes`,
    Array(21).fill(id),
  );

  const [
    spending, hiring, contractRows, funnel, topFreelancers, byCategory,
    approvals, newProposalJobs, unfundedList, disputes, deadlines, activity, recentProposals,
  ] = await Promise.all([
    monthlyMulti(
      `SELECT DATE_FORMAT(paid_at, '%Y-%m') AS ym,
              SUM(CASE WHEN status = 'released' THEN amount ELSE 0 END) AS released,
              SUM(CASE WHEN status IN ${HELD} THEN amount ELSE 0 END) AS held
         FROM payments WHERE client_id = ? AND status IN ${PAID} AND paid_at >= ? GROUP BY ym`,
      [id], ['released', 'held'], MONTHS,
    ),
    Promise.all([
      monthlySeries(`SELECT DATE_FORMAT(p.created_at, '%Y-%m') AS ym, COUNT(*) AS value FROM proposals p JOIN jobs j ON j.id = p.job_id
                      WHERE j.client_id = ? AND p.created_at >= ? GROUP BY ym`, [id], MONTHS),
      monthlySeries(`SELECT DATE_FORMAT(created_at, '%Y-%m') AS ym, COUNT(*) AS value FROM contracts
                      WHERE client_id = ? AND status <> 'cancelled' AND created_at >= ? GROUP BY ym`, [id], MONTHS),
    ]).then(([proposals, hires]) => zipSeries({ proposals, hires })),
    query('SELECT status, COUNT(*) AS n FROM contracts WHERE client_id = ? GROUP BY status', [id]),
    queryOne(
      `SELECT COUNT(*) AS posted,
              SUM(EXISTS (SELECT 1 FROM proposals p WHERE p.job_id = j.id AND p.status <> 'withdrawn')) AS with_proposals,
              SUM(EXISTS (SELECT 1 FROM proposals p WHERE p.job_id = j.id AND p.status IN ('shortlisted','accepted'))) AS shortlisted,
              SUM(EXISTS (SELECT 1 FROM contracts c WHERE c.job_id = j.id AND c.status <> 'cancelled')) AS hired,
              SUM(EXISTS (SELECT 1 FROM contracts c WHERE c.job_id = j.id AND c.status = 'completed')) AS completed
         FROM jobs j WHERE j.client_id = ? AND j.status <> 'draft'`, [id],
    ),
    query(
      `SELECT u.id, u.full_name, u.avatar_url, fp.title, fp.rating_avg,
              COUNT(DISTINCT c.id) AS contracts, COALESCE(SUM(p.amount),0) AS paid
         FROM contracts c JOIN users u ON u.id = c.freelancer_id
         LEFT JOIN freelancer_profiles fp ON fp.user_id = u.id
         LEFT JOIN payments p ON p.contract_id = c.id AND p.status IN ${PAID}
        WHERE c.client_id = ? AND c.status <> 'cancelled'
        GROUP BY u.id, u.full_name, u.avatar_url, fp.title, fp.rating_avg
        ORDER BY paid DESC, contracts DESC LIMIT 5`, [id],
    ),
    query(
      `SELECT jc.name, SUM(p.amount) AS value FROM payments p
         JOIN contracts c ON c.id = p.contract_id JOIN jobs j ON j.id = c.job_id JOIN job_categories jc ON jc.id = j.category_id
        WHERE p.client_id = ? AND p.status IN ${PAID} GROUP BY jc.id, jc.name ORDER BY value DESC`, [id],
    ),
    query(
      `SELECT m.id, m.title, m.amount, m.submitted_at, c.id AS contract_id, u.full_name AS freelancer_name
         FROM milestones m JOIN contracts c ON c.id = m.contract_id JOIN users u ON u.id = c.freelancer_id
        WHERE c.client_id = ? AND m.status = 'submitted' ORDER BY m.submitted_at ASC LIMIT 5`, [id],
    ),
    query(
      `SELECT j.id, j.title, COUNT(*) AS n FROM proposals p JOIN jobs j ON j.id = p.job_id
        WHERE j.client_id = ? AND p.status = 'submitted' GROUP BY j.id, j.title ORDER BY n DESC LIMIT 4`, [id],
    ),
    query(
      `SELECT m.id, m.title, m.amount, c.id AS contract_id, c.title AS contract_title
         FROM milestones m JOIN contracts c ON c.id = m.contract_id
        WHERE c.client_id = ? AND c.status = 'active' AND m.status = 'pending'
        ORDER BY m.sequence_no ASC, m.due_date ASC LIMIT 3`, [id],
    ),
    query(
      `SELECT d.id, d.reason, d.status, d.created_at, c.title AS contract_title FROM disputes d JOIN contracts c ON c.id = d.contract_id
        WHERE c.client_id = ? AND d.status IN ('open','under_review','awaiting_response') ORDER BY d.created_at ASC LIMIT 3`, [id],
    ),
    upcomingDeadlines('client_id', id),
    recentActivity(id),
    query(
      `SELECT p.id, p.bid_amount, p.status, p.created_at, j.id AS job_id, j.title AS job_title, u.full_name AS freelancer_name, u.avatar_url
         FROM proposals p JOIN jobs j ON j.id = p.job_id JOIN users u ON u.id = p.freelancer_id
        WHERE j.client_id = ? AND p.status IN ('submitted','viewed','shortlisted') ORDER BY p.created_at DESC LIMIT 5`, [id],
    ),
  ]);

  const kpis = {
    spend_30: n(k.spend_30),
    spend_delta: pctChange(k.spend_30, k.spend_prev),
    total_spent: n(k.total_spent),
    escrow_held: n(k.escrow_held),
    released: n(k.released),
    refunded: n(k.refunded),
    unfunded: n(k.unfunded),
    total_jobs: n(k.total_jobs),
    open_jobs: n(k.open_jobs),
    jobs_30: n(k.jobs_30),
    jobs_delta: pctChange(k.jobs_30, k.jobs_prev),
    proposals_total: n(k.proposals_total),
    proposals_30: n(k.proposals_30),
    proposals_delta: pctChange(k.proposals_30, k.proposals_prev),
    new_proposals: n(k.new_proposals),
    active_contracts: n(k.active_contracts),
    pending_offers: n(k.pending_offers),
    completed_contracts: n(k.completed_contracts),
    awaiting_approval: n(k.awaiting_approval),
    awaiting_amount: n(k.awaiting_amount),
    open_disputes: n(k.open_disputes),
  };

  const f = {
    posted: n(funnel?.posted), with_proposals: n(funnel?.with_proposals), shortlisted: n(funnel?.shortlisted),
    hired: n(funnel?.hired), completed: n(funnel?.completed),
  };

  const insights = [];
  const spendTrend = trendInsight('Spending', k.spend_30, k.spend_prev, { money: true, upIsGood: true });
  if (spendTrend) insights.push({ ...spendTrend, tone: 'neutral' });
  if (kpis.awaiting_approval) {
    insights.push({ tone: 'bad', text: `${plural(kpis.awaiting_approval, 'milestone')} (${inr(kpis.awaiting_amount)}) ${kpis.awaiting_approval === 1 ? 'is' : 'are'} waiting for your approval. Freelancers are paid only after you approve.` });
  }
  if (kpis.escrow_held) {
    insights.push({ tone: 'neutral', text: `${inr(kpis.escrow_held)} is held safely in escrow; ${inr(kpis.released)} has been released to freelancers so far.` });
  }
  if (f.posted) {
    insights.push({ tone: f.hired / f.posted >= 0.5 ? 'good' : 'neutral', text: `You hired on ${f.hired} of ${plural(f.posted, 'posted job')} (${share(f.hired, f.posted)}%), averaging ${(kpis.proposals_total / f.posted).toFixed(1)} proposals per job.` });
  }
  const catTotal = byCategory.reduce((s, r) => s + n(r.value), 0);
  if (byCategory.length && catTotal) {
    insights.push({ tone: 'neutral', text: `${byCategory[0].name} takes the largest share of your spend (${share(byCategory[0].value, catTotal)}%).` });
  }
  if (kpis.unfunded) insights.push({ tone: 'bad', text: `${inr(kpis.unfunded)} of milestones on active contracts are not funded yet, so work on them can't start.` });

  const attention = [
    ...approvals.map((m) => ({ kind: 'approve', tone: 'amber', title: `Review “${m.title}”`, detail: `Submitted by ${m.freelancer_name} · ${inr(m.amount)}${m.submitted_at ? ` · ${plural(daysAgo(m.submitted_at), 'day')} ago` : ''}`, to: `/contracts/${m.contract_id}` })),
    ...newProposalJobs.map((j) => ({ kind: 'proposals', tone: 'blue', title: `${plural(j.n, 'new proposal')} on “${j.title}”`, detail: 'Compare bids and shortlist the best fit', to: `/client/jobs/${j.id}/proposals` })),
    ...unfundedList.map((m) => ({ kind: 'fund', tone: 'violet', title: `Fund “${m.title}”`, detail: `${m.contract_title} · ${inr(m.amount)}`, to: `/contracts/${m.contract_id}` })),
    ...disputes.map((d) => ({ kind: 'dispute', tone: 'rose', title: `Dispute: ${d.reason}`, detail: `${d.contract_title} · ${d.status.replace(/_/g, ' ')}`, to: `/disputes/${d.id}` })),
  ];

  return {
    role: 'client',
    kpis,
    stats: kpis, // backwards-compatible alias
    charts: {
      spending,
      hiring,
      contractsByStatus: statusRows(contractRows, ['pending', 'active', 'completed', 'disputed', 'cancelled']),
      funnel: [
        { name: 'Jobs posted', value: f.posted },
        { name: 'Received proposals', value: f.with_proposals },
        { name: 'Shortlisted', value: f.shortlisted },
        { name: 'Hired', value: f.hired },
        { name: 'Completed', value: f.completed },
      ],
      escrow: { released: kpis.released, held: kpis.escrow_held, unfunded: kpis.unfunded, refunded: kpis.refunded },
      byCategory: byCategory.map((r) => ({ name: r.name, value: n(r.value) })),
    },
    insights,
    attention,
    topFreelancers: topFreelancers.map((r) => ({ ...r, paid: n(r.paid), contracts: n(r.contracts), rating_avg: n(r.rating_avg) })),
    deadlines,
    activity,
    recentProposals,
  };
}

/* -------------------------------------------------------------- freelancer */

async function freelancerDashboard(id) {
  const k = await queryOne(
    `SELECT
       (SELECT COALESCE(SUM(freelancer_amount),0) FROM payments WHERE freelancer_id = ? AND status = 'released' AND ${inWindow('released_at', 0)}) AS earned_30,
       (SELECT COALESCE(SUM(freelancer_amount),0) FROM payments WHERE freelancer_id = ? AND status = 'released' AND ${inWindow('released_at', 1)}) AS earned_prev,
       (SELECT COALESCE(SUM(freelancer_amount),0) FROM payments WHERE freelancer_id = ? AND status = 'released') AS total_earned,
       (SELECT COALESCE(SUM(freelancer_amount),0) FROM payments WHERE freelancer_id = ? AND status = 'held') AS held,
       (SELECT COALESCE(SUM(freelancer_amount),0) FROM payments WHERE freelancer_id = ? AND status = 'release_pending') AS release_pending,
       (SELECT COALESCE(SUM(m.amount),0) FROM milestones m JOIN contracts c ON c.id = m.contract_id
          WHERE c.freelancer_id = ? AND c.status = 'active' AND m.status = 'pending') AS unfunded,
       (SELECT COUNT(*) FROM proposals WHERE freelancer_id = ? AND status <> 'withdrawn') AS proposals_total,
       (SELECT COUNT(*) FROM proposals WHERE freelancer_id = ? AND status = 'accepted') AS proposals_won,
       (SELECT COUNT(*) FROM proposals WHERE freelancer_id = ? AND status IN ('submitted','viewed','shortlisted')) AS proposals_open,
       (SELECT COUNT(*) FROM proposals WHERE freelancer_id = ? AND ${inWindow('created_at', 0)}) AS proposals_30,
       (SELECT COUNT(*) FROM proposals WHERE freelancer_id = ? AND ${inWindow('created_at', 1)}) AS proposals_prev,
       (SELECT COUNT(*) FROM contracts WHERE freelancer_id = ? AND status IN ('active','disputed')) AS active_contracts,
       (SELECT COUNT(*) FROM contracts WHERE freelancer_id = ? AND status = 'completed') AS completed_contracts,
       (SELECT COUNT(*) FROM contracts WHERE freelancer_id = ? AND status = 'pending') AS offers_waiting,
       (SELECT rating_avg FROM freelancer_profiles WHERE user_id = ?) AS rating_avg,
       (SELECT rating_count FROM freelancer_profiles WHERE user_id = ?) AS rating_count,
       (SELECT COUNT(*) FROM disputes d JOIN contracts c ON c.id = d.contract_id
          WHERE c.freelancer_id = ? AND d.status IN ('open','under_review','awaiting_response')) AS open_disputes`,
    Array(17).fill(id),
  );

  const [
    earnings, proposalsMonthly, proposalRows, byCategory, profile, ratings, platform,
    offers, revisions, dueSoon, shortlisted, deadlines, activity, recommended,
  ] = await Promise.all([
    Promise.all([
      monthlySeries(`SELECT DATE_FORMAT(released_at, '%Y-%m') AS ym, SUM(freelancer_amount) AS value FROM payments
                      WHERE freelancer_id = ? AND status = 'released' AND released_at >= ? GROUP BY ym`, [id], MONTHS),
      monthlySeries(`SELECT DATE_FORMAT(paid_at, '%Y-%m') AS ym, SUM(freelancer_amount) AS value FROM payments
                      WHERE freelancer_id = ? AND status IN ${HELD} AND paid_at >= ? GROUP BY ym`, [id], MONTHS),
    ]).then(([released, held]) => zipSeries({ released, held })),
    monthlyMulti(
      `SELECT DATE_FORMAT(created_at, '%Y-%m') AS ym, COUNT(*) AS sent, SUM(status = 'accepted') AS won
         FROM proposals WHERE freelancer_id = ? AND status <> 'withdrawn' AND created_at >= ? GROUP BY ym`,
      [id], ['sent', 'won'], MONTHS,
    ),
    query('SELECT status, COUNT(*) AS n FROM proposals WHERE freelancer_id = ? GROUP BY status', [id]),
    query(
      `SELECT jc.name, SUM(p.freelancer_amount) AS value FROM payments p
         JOIN contracts c ON c.id = p.contract_id JOIN jobs j ON j.id = c.job_id JOIN job_categories jc ON jc.id = j.category_id
        WHERE p.freelancer_id = ? AND p.status = 'released' GROUP BY jc.id, jc.name ORDER BY value DESC`, [id],
    ),
    queryOne(
      `SELECT u.avatar_url, u.email_verified, fp.title, fp.bio, fp.hourly_rate, fp.location, fp.is_verified, fp.experience_summary,
              (SELECT COUNT(*) FROM freelancer_skills WHERE freelancer_id = u.id) AS skills,
              (SELECT COUNT(*) FROM portfolio_projects WHERE freelancer_id = u.id) AS portfolio,
              (SELECT COUNT(*) FROM education WHERE freelancer_id = u.id) AS education,
              (SELECT COUNT(*) FROM certifications WHERE freelancer_id = u.id) AS certifications
         FROM users u LEFT JOIN freelancer_profiles fp ON fp.user_id = u.id WHERE u.id = ?`, [id],
    ),
    queryOne(
      `SELECT COUNT(*) AS n, AVG(rating_quality) AS quality, AVG(rating_communication) AS communication,
              AVG(rating_timeliness) AS timeliness, AVG(rating_professionalism) AS professionalism,
              SUM(ROUND(rating_overall) = 5) AS s5, SUM(ROUND(rating_overall) = 4) AS s4, SUM(ROUND(rating_overall) = 3) AS s3,
              SUM(ROUND(rating_overall) = 2) AS s2, SUM(ROUND(rating_overall) <= 1) AS s1
         FROM reviews WHERE reviewee_id = ? AND is_hidden = 0`, [id],
    ),
    queryOne("SELECT COUNT(*) AS total, SUM(status = 'accepted') AS won FROM proposals WHERE status <> 'withdrawn'"),
    query(
      `SELECT c.id, c.title, c.agreed_amount, c.created_at, u.full_name AS client_name FROM contracts c JOIN users u ON u.id = c.client_id
        WHERE c.freelancer_id = ? AND c.status = 'pending' ORDER BY c.created_at ASC LIMIT 3`, [id],
    ),
    query(
      `SELECT m.id, m.title, c.id AS contract_id, c.title AS contract_title FROM milestones m JOIN contracts c ON c.id = m.contract_id
        WHERE c.freelancer_id = ? AND m.status = 'revision_requested' ORDER BY m.updated_at ASC LIMIT 3`, [id],
    ),
    query(
      `SELECT m.id, m.title, m.due_date, m.amount, c.id AS contract_id, c.title AS contract_title, DATEDIFF(m.due_date, CURDATE()) AS days_left
         FROM milestones m JOIN contracts c ON c.id = m.contract_id
        WHERE c.freelancer_id = ? AND c.status = 'active' AND m.status IN ('funded','in_progress') AND m.due_date IS NOT NULL
          AND m.due_date <= CURDATE() + INTERVAL 7 DAY
        ORDER BY m.due_date ASC LIMIT 4`, [id],
    ),
    query(
      `SELECT p.id, j.id AS job_id, j.title FROM proposals p JOIN jobs j ON j.id = p.job_id
        WHERE p.freelancer_id = ? AND p.status = 'shortlisted' ORDER BY p.updated_at DESC LIMIT 2`, [id],
    ),
    upcomingDeadlines('freelancer_id', id),
    recentActivity(id),
    query(
      `SELECT j.id, j.title, j.budget_type, j.budget_min, j.budget_max, j.created_at, COUNT(*) AS matches
         FROM jobs j JOIN job_skills js ON js.job_id = j.id
        WHERE j.status = 'open' AND j.removed_by_admin = 0 AND js.skill_id IN (SELECT skill_id FROM freelancer_skills WHERE freelancer_id = ?)
          AND j.id NOT IN (SELECT job_id FROM proposals WHERE freelancer_id = ?)
        GROUP BY j.id ORDER BY matches DESC, j.created_at DESC LIMIT 5`, [id, id],
    ),
  ]);

  const winRate = share(k.proposals_won, k.proposals_total);
  const platformWin = share(platform?.won, platform?.total);
  const kpis = {
    earned_30: n(k.earned_30),
    earned_delta: pctChange(k.earned_30, k.earned_prev),
    total_earned: n(k.total_earned),
    held: n(k.held),
    release_pending: n(k.release_pending),
    unfunded: n(k.unfunded),
    proposals_total: n(k.proposals_total),
    proposals_won: n(k.proposals_won),
    proposals_open: n(k.proposals_open),
    proposals_30: n(k.proposals_30),
    proposals_delta: pctChange(k.proposals_30, k.proposals_prev),
    win_rate: winRate,
    platform_win_rate: platformWin,
    active_contracts: n(k.active_contracts),
    completed_contracts: n(k.completed_contracts),
    offers_waiting: n(k.offers_waiting),
    rating_avg: n(k.rating_avg),
    rating_count: n(k.rating_count),
    open_disputes: n(k.open_disputes),
  };

  const p = profile || {};
  const checklist = [
    { key: 'photo', label: 'Profile photo', done: !!p.avatar_url },
    { key: 'title', label: 'Professional title', done: !!p.title },
    { key: 'bio', label: 'Bio (100+ characters)', done: (p.bio || '').length >= 100 },
    { key: 'rate', label: 'Hourly rate', done: n(p.hourly_rate) > 0 },
    { key: 'skills', label: 'At least 3 skills', done: n(p.skills) >= 3 },
    { key: 'portfolio', label: 'Portfolio project', done: n(p.portfolio) > 0 },
    { key: 'experience', label: 'Experience summary', done: !!p.experience_summary },
    { key: 'education', label: 'Education or certification', done: n(p.education) + n(p.certifications) > 0 },
    { key: 'location', label: 'Location', done: !!p.location },
    { key: 'verified', label: 'ID verification', done: !!p.is_verified },
  ];
  const completeness = Math.round((checklist.filter((c) => c.done).length / checklist.length) * 100);

  const ratingCats = ['quality', 'communication', 'timeliness', 'professionalism'].map((name) => ({ name, value: Number(n(ratings?.[name]).toFixed(2)) }));
  const ratingStars = [5, 4, 3, 2, 1].map((s) => ({ name: `${s}★`, stars: s, value: n(ratings?.[`s${s}`]) }));

  const insights = [];
  const earnTrend = trendInsight('Earnings', k.earned_30, k.earned_prev, { money: true });
  if (earnTrend) insights.push(earnTrend);
  if (kpis.proposals_total) {
    insights.push({
      tone: winRate >= platformWin ? 'good' : 'bad',
      text: `You win ${winRate}% of your proposals${platformWin ? ` — ${winRate >= platformWin ? 'above' : 'below'} the marketplace average of ${platformWin}%` : ''}.`,
    });
  }
  if (kpis.held + kpis.release_pending) {
    insights.push({ tone: 'neutral', text: `${inr(kpis.held + kpis.release_pending)} is secured in escrow and will be paid out as clients approve your milestones.` });
  }
  if (n(ratings?.n)) {
    const sorted = [...ratingCats].sort((a, b) => b.value - a.value);
    insights.push({ tone: 'good', text: `Clients rate your ${sorted[0].name} highest (${sorted[0].value.toFixed(1)}/5); ${sorted[3].name} is your area to improve (${sorted[3].value.toFixed(1)}/5).` });
  }
  if (completeness < 100) {
    const missing = checklist.filter((c) => !c.done).slice(0, 2).map((c) => c.label.toLowerCase());
    insights.push({ tone: completeness < 70 ? 'bad' : 'neutral', text: `Your profile is ${completeness}% complete. Add ${missing.join(' and ')} to stand out in search.` });
  }
  if (byCategory.length) insights.push({ tone: 'neutral', text: `${byCategory[0].name} is your best-paying category so far (${inr(byCategory[0].value)} earned).` });

  const attention = [
    ...offers.map((c) => ({ kind: 'offer', tone: 'green', title: `Contract offer: “${c.title}”`, detail: `From ${c.client_name} · ${inr(c.agreed_amount)} · accept to start`, to: `/contracts/${c.id}` })),
    ...revisions.map((m) => ({ kind: 'revision', tone: 'amber', title: `Revision requested on “${m.title}”`, detail: m.contract_title, to: `/contracts/${m.contract_id}` })),
    ...dueSoon.map((m) => ({
      kind: 'deadline',
      tone: n(m.days_left) < 0 ? 'rose' : 'blue',
      title: `${n(m.days_left) < 0 ? 'Overdue' : n(m.days_left) === 0 ? 'Due today' : `Due in ${plural(m.days_left, 'day')}`}: “${m.title}”`,
      detail: `${m.contract_title} · ${inr(m.amount)}`,
      to: `/contracts/${m.contract_id}`,
    })),
    ...shortlisted.map((s) => ({ kind: 'shortlisted', tone: 'violet', title: `You're shortlisted for “${s.title}”`, detail: 'Follow up with the client to close the deal', to: `/jobs/${s.job_id}` })),
  ];

  return {
    role: 'freelancer',
    kpis,
    stats: { ...kpis, success_rate: winRate }, // backwards-compatible alias
    charts: {
      earnings,
      proposals: proposalsMonthly,
      proposalStatus: statusRows(proposalRows, ['submitted', 'viewed', 'shortlisted', 'accepted', 'rejected', 'withdrawn']),
      earningsSplit: { released: kpis.total_earned, held: kpis.held, release_pending: kpis.release_pending, unfunded: kpis.unfunded },
      byCategory: byCategory.map((r) => ({ name: r.name, value: n(r.value) })),
    },
    profile: { completeness, checklist },
    ratings: { count: n(ratings?.n), average: kpis.rating_avg, categories: ratingCats, stars: ratingStars },
    insights,
    attention,
    deadlines,
    activity,
    recommended,
  };
}

/* ------------------------------------------------------------------- admin */

async function adminDashboard() {
  const k = await queryOne(
    `SELECT
       (SELECT COUNT(*) FROM users WHERE role <> 'admin') AS total_users,
       (SELECT COUNT(*) FROM users WHERE role = 'client') AS clients,
       (SELECT COUNT(*) FROM users WHERE role = 'freelancer') AS freelancers,
       (SELECT COUNT(*) FROM users WHERE role <> 'admin' AND status = 'suspended') AS suspended,
       (SELECT COUNT(*) FROM users WHERE role <> 'admin' AND ${inWindow('created_at', 0)}) AS users_30,
       (SELECT COUNT(*) FROM users WHERE role <> 'admin' AND ${inWindow('created_at', 1)}) AS users_prev,
       (SELECT COALESCE(SUM(amount),0) FROM payments WHERE status IN ${PAID}) AS gmv_total,
       (SELECT COALESCE(SUM(amount),0) FROM payments WHERE status IN ${PAID} AND ${inWindow('paid_at', 0)}) AS gmv_30,
       (SELECT COALESCE(SUM(amount),0) FROM payments WHERE status IN ${PAID} AND ${inWindow('paid_at', 1)}) AS gmv_prev,
       (SELECT COALESCE(SUM(platform_fee),0) FROM payments WHERE status = 'released') AS fees_total,
       (SELECT COALESCE(SUM(amount),0) FROM payments WHERE status = 'released') AS released_total,
       (SELECT COALESCE(SUM(platform_fee),0) FROM payments WHERE status = 'released' AND ${inWindow('released_at', 0)}) AS fees_30,
       (SELECT COALESCE(SUM(platform_fee),0) FROM payments WHERE status = 'released' AND ${inWindow('released_at', 1)}) AS fees_prev,
       (SELECT COALESCE(SUM(amount),0) FROM payments WHERE status IN ${HELD}) AS escrow_held,
       (SELECT COUNT(*) FROM jobs WHERE status = 'open' AND removed_by_admin = 0) AS open_jobs,
       (SELECT COUNT(*) FROM jobs WHERE status <> 'draft' AND ${inWindow('created_at', 0)}) AS jobs_30,
       (SELECT COUNT(*) FROM jobs WHERE status <> 'draft' AND ${inWindow('created_at', 1)}) AS jobs_prev,
       (SELECT COUNT(*) FROM contracts WHERE status IN ('active','disputed')) AS active_contracts,
       (SELECT COUNT(*) FROM contracts) AS total_contracts,
       (SELECT COUNT(*) FROM disputes) AS total_disputes,
       (SELECT COUNT(*) FROM disputes WHERE status IN ('open','under_review','awaiting_response')) AS open_disputes,
       (SELECT COUNT(*) FROM user_verifications WHERE status = 'pending') AS pending_verifications,
       (SELECT MIN(created_at) FROM user_verifications WHERE status = 'pending') AS oldest_verification`,
  );

  const [
    userGrowth, money, funnel, contractRows, jobRows, categories, verifQueue, disputeQueue, recentLogs, recentPayments,
  ] = await Promise.all([
    monthlyMulti(
      `SELECT DATE_FORMAT(created_at, '%Y-%m') AS ym, SUM(role = 'client') AS clients, SUM(role = 'freelancer') AS freelancers
         FROM users WHERE role <> 'admin' AND created_at >= ? GROUP BY ym`, [], ['clients', 'freelancers'], MONTHS,
    ),
    Promise.all([
      monthlySeries(`SELECT DATE_FORMAT(paid_at, '%Y-%m') AS ym, SUM(amount) AS value FROM payments
                      WHERE status IN ${PAID} AND paid_at >= ? GROUP BY ym`, [], MONTHS),
      monthlySeries(`SELECT DATE_FORMAT(released_at, '%Y-%m') AS ym, SUM(platform_fee) AS value FROM payments
                      WHERE status = 'released' AND released_at >= ? GROUP BY ym`, [], MONTHS),
    ]).then(([gmv, fees]) => zipSeries({ gmv, fees })),
    queryOne(
      `SELECT COUNT(*) AS posted,
              SUM(EXISTS (SELECT 1 FROM proposals p WHERE p.job_id = j.id AND p.status <> 'withdrawn')) AS with_proposals,
              SUM(EXISTS (SELECT 1 FROM contracts c WHERE c.job_id = j.id AND c.status <> 'cancelled')) AS hired,
              SUM(EXISTS (SELECT 1 FROM contracts c WHERE c.job_id = j.id AND c.status = 'completed')) AS completed
         FROM jobs j WHERE j.status <> 'draft'`,
    ),
    query('SELECT status, COUNT(*) AS n FROM contracts GROUP BY status'),
    query('SELECT status, COUNT(*) AS n FROM jobs GROUP BY status'),
    query(
      `SELECT jc.name, COUNT(DISTINCT j.id) AS jobs, COALESCE(SUM(p.amount),0) AS gmv
         FROM job_categories jc JOIN jobs j ON j.category_id = jc.id
         LEFT JOIN contracts c ON c.job_id = j.id
         LEFT JOIN payments p ON p.contract_id = c.id AND p.status IN ${PAID}
        GROUP BY jc.id, jc.name ORDER BY gmv DESC, jobs DESC LIMIT 8`,
    ),
    query(
      `SELECT v.id, v.document_type, v.created_at, u.id AS user_id, u.full_name, u.role
         FROM user_verifications v JOIN users u ON u.id = v.user_id WHERE v.status = 'pending' ORDER BY v.created_at ASC LIMIT 5`,
    ),
    query(
      `SELECT d.id, d.reason, d.status, d.created_at, c.title AS contract_title, u.full_name AS raised_by_name
         FROM disputes d JOIN contracts c ON c.id = d.contract_id JOIN users u ON u.id = d.raised_by
        WHERE d.status IN ('open','under_review','awaiting_response') ORDER BY d.created_at ASC LIMIT 5`,
    ),
    query(`SELECT l.id, l.action, l.entity_type, l.entity_id, l.created_at, u.full_name FROM activity_logs l
             LEFT JOIN users u ON u.id = l.user_id ORDER BY l.created_at DESC LIMIT 8`),
    query(`SELECT p.id, p.receipt_number, p.amount, p.status, p.created_at, c.full_name AS client_name, f.full_name AS freelancer_name
             FROM payments p JOIN users c ON c.id = p.client_id JOIN users f ON f.id = p.freelancer_id ORDER BY p.created_at DESC LIMIT 6`),
  ]);

  const takeRate = n(k.released_total) ? Number(((n(k.fees_total) / n(k.released_total)) * 100).toFixed(1)) : 0;
  const kpis = {
    total_users: n(k.total_users),
    clients: n(k.clients),
    freelancers: n(k.freelancers),
    suspended: n(k.suspended),
    users_30: n(k.users_30),
    users_delta: pctChange(k.users_30, k.users_prev),
    gmv_total: n(k.gmv_total),
    gmv_30: n(k.gmv_30),
    gmv_delta: pctChange(k.gmv_30, k.gmv_prev),
    fees_total: n(k.fees_total),
    fees_30: n(k.fees_30),
    fees_delta: pctChange(k.fees_30, k.fees_prev),
    take_rate: takeRate,
    escrow_held: n(k.escrow_held),
    open_jobs: n(k.open_jobs),
    jobs_30: n(k.jobs_30),
    jobs_delta: pctChange(k.jobs_30, k.jobs_prev),
    active_contracts: n(k.active_contracts),
    total_contracts: n(k.total_contracts),
    open_disputes: n(k.open_disputes),
    pending_verifications: n(k.pending_verifications),
  };

  const f = { posted: n(funnel?.posted), with_proposals: n(funnel?.with_proposals), hired: n(funnel?.hired), completed: n(funnel?.completed) };
  const cats = categories.map((r) => ({ name: r.name, jobs: n(r.jobs), gmv: n(r.gmv) }));
  const catGmv = cats.reduce((s, r) => s + r.gmv, 0);

  const insights = [];
  const gmvTrend = trendInsight('Gross merchandise value (GMV)', k.gmv_30, k.gmv_prev, { money: true });
  if (gmvTrend) insights.push(gmvTrend);
  const feeTrend = trendInsight('Platform fee revenue', k.fees_30, k.fees_prev, { money: true });
  if (feeTrend) insights.push(feeTrend);
  const userTrend = trendInsight('New sign-ups', k.users_30, k.users_prev);
  if (userTrend) insights.push(userTrend);
  if (f.posted) insights.push({ tone: share(f.hired, f.posted) >= 40 ? 'good' : 'neutral', text: `${share(f.hired, f.posted)}% of posted jobs end in a hire, and ${share(f.completed, f.hired)}% of hires are completed.` });
  if (cats.length && catGmv) insights.push({ tone: 'neutral', text: `${cats[0].name} leads the marketplace with ${share(cats[0].gmv, catGmv)}% of category GMV.` });
  if (n(k.total_contracts)) {
    const rate = share(k.total_disputes, k.total_contracts);
    insights.push({ tone: rate > 10 ? 'bad' : 'good', text: `Dispute rate is ${rate}% of all contracts (${plural(k.total_disputes, 'dispute')}, ${kpis.open_disputes} still open).` });
  }
  if (kpis.pending_verifications && k.oldest_verification) {
    const age = daysAgo(k.oldest_verification);
    insights.push({ tone: age > 2 ? 'bad' : 'neutral', text: `${plural(kpis.pending_verifications, 'verification request')} waiting; the oldest has been in the queue for ${plural(age, 'day')}.` });
  }

  const attention = [
    ...disputeQueue.map((d) => ({ kind: 'dispute', tone: 'rose', title: `Dispute: ${d.reason}`, detail: `${d.contract_title} · raised by ${d.raised_by_name} · ${plural(daysAgo(d.created_at), 'day')} old`, to: `/admin/disputes/${d.id}` })),
    ...verifQueue.map((v) => ({ kind: 'verification', tone: 'amber', title: `Verify ${v.full_name}`, detail: `${v.role} · ${v.document_type.replace(/_/g, ' ')} · ${plural(daysAgo(v.created_at), 'day')} waiting`, to: '/admin/verifications' })),
  ];

  return {
    role: 'admin',
    kpis,
    stats: kpis, // backwards-compatible alias
    charts: {
      userGrowth,
      money,
      funnel: [
        { name: 'Jobs posted', value: f.posted },
        { name: 'Received proposals', value: f.with_proposals },
        { name: 'Hired', value: f.hired },
        { name: 'Completed', value: f.completed },
      ],
      contractsByStatus: statusRows(contractRows, ['pending', 'active', 'completed', 'disputed', 'cancelled']),
      jobsByStatus: statusRows(jobRows, ['draft', 'open', 'in_progress', 'paused', 'completed', 'closed', 'cancelled']),
      categories: cats,
    },
    queues: { verifications: verifQueue, disputes: disputeQueue },
    insights,
    attention,
    recentLogs,
    recentPayments,
  };
}

export async function getDashboard(req, res) {
  const { role, id } = req.user;
  const data = role === 'admin' ? await adminDashboard() : role === 'client' ? await clientDashboard(id) : await freelancerDashboard(id);
  ok(res, data);
}

/**
 * Small per-role counters for sidebar badges (messages/notifications come from the socket context).
 * GET /dashboard/badges -> client { proposals, approvals, disputes } | freelancer { offers, revisions, disputes }
 *                         | admin { verifications, disputes }
 */
export async function getBadges(req, res) {
  const { role, id } = req.user;
  let row;
  if (role === 'admin') {
    row = await queryOne(
      `SELECT (SELECT COUNT(*) FROM user_verifications WHERE status = 'pending') AS verifications,
              (SELECT COUNT(*) FROM disputes WHERE status IN ('open','under_review','awaiting_response')) AS disputes`,
    );
  } else if (role === 'client') {
    row = await queryOne(
      `SELECT (SELECT COUNT(*) FROM proposals p JOIN jobs j ON j.id = p.job_id WHERE j.client_id = ? AND p.status = 'submitted') AS proposals,
              (SELECT COUNT(*) FROM milestones m JOIN contracts c ON c.id = m.contract_id WHERE c.client_id = ? AND m.status = 'submitted') AS approvals,
              (SELECT COUNT(*) FROM disputes d JOIN contracts c ON c.id = d.contract_id
                 WHERE c.client_id = ? AND d.status IN ('open','under_review','awaiting_response')) AS disputes`,
      [id, id, id],
    );
  } else {
    row = await queryOne(
      `SELECT (SELECT COUNT(*) FROM contracts WHERE freelancer_id = ? AND status = 'pending') AS offers,
              (SELECT COUNT(*) FROM milestones m JOIN contracts c ON c.id = m.contract_id WHERE c.freelancer_id = ? AND m.status = 'revision_requested') AS revisions,
              (SELECT COUNT(*) FROM disputes d JOIN contracts c ON c.id = d.contract_id
                 WHERE c.freelancer_id = ? AND d.status IN ('open','under_review','awaiting_response')) AS disputes`,
      [id, id, id],
    );
  }
  ok(res, Object.fromEntries(Object.entries(row || {}).map(([key, v]) => [key, n(v)])));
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

const toMap = (rows) => {
  const out = { all: 0 };
  rows.forEach((r) => { out[r.status] = Number(r.n); out.all += Number(r.n); });
  return out;
};

/**
 * Status counts for list tabs, scoped to the signed-in user (admins see the whole platform).
 * GET /dashboard/counts -> { jobs, proposals, contracts, disputes, payments } each { all, <status>: n }
 */
export async function getCounts(req, res) {
  const { role, id } = req.user;
  const admin = role === 'admin';
  const contractScope = admin ? '1=1' : role === 'client' ? 'client_id = ?' : 'freelancer_id = ?';
  const p = admin ? [] : [id];
  const [jobs, proposals, contracts, disputes, payments] = await Promise.all([
    role === 'freelancer' ? [] : query(`SELECT status, COUNT(*) AS n FROM jobs ${admin ? '' : 'WHERE client_id = ?'} GROUP BY status`, p),
    role === 'client'
      ? query('SELECT p.status, COUNT(*) AS n FROM proposals p JOIN jobs j ON j.id = p.job_id WHERE j.client_id = ? GROUP BY p.status', p)
      : query(`SELECT status, COUNT(*) AS n FROM proposals ${admin ? '' : 'WHERE freelancer_id = ?'} GROUP BY status`, p),
    query(`SELECT status, COUNT(*) AS n FROM contracts WHERE ${contractScope} GROUP BY status`, p),
    query(`SELECT d.status, COUNT(*) AS n FROM disputes d JOIN contracts c ON c.id = d.contract_id
            WHERE ${admin ? '1=1' : '(c.client_id = ? OR c.freelancer_id = ?)'} GROUP BY d.status`, admin ? [] : [id, id]),
    query(`SELECT status, COUNT(*) AS n FROM payments WHERE ${contractScope} GROUP BY status`, p),
  ]);
  const d = toMap(disputes);
  d.active = (d.open || 0) + (d.under_review || 0) + (d.awaiting_response || 0);
  const pr = toMap(proposals);
  pr.active = (pr.submitted || 0) + (pr.viewed || 0) + (pr.shortlisted || 0);
  ok(res, { jobs: toMap(jobs), proposals: pr, contracts: toMap(contracts), disputes: d, payments: toMap(payments) });
}
