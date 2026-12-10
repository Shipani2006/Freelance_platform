import { query, queryOne, withTransaction } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created } from '../utils/response.js';
import { getPagination, pageMeta } from '../utils/pagination.js';
import { toAttachments } from '../utils/files.js';
import { round2 } from '../utils/tokens.js';
import { logActivity, logReq } from '../services/activityService.js';
import { notify } from '../services/notificationService.js';
import { activateContract, cancelPendingContract, completeContractIfDone } from '../services/contractService.js';
import { refundMilestonePayment, releaseMilestonePayment } from '../services/escrowService.js';

const OPEN_DISPUTE = "status IN ('open','under_review','awaiting_response')";

// ---------------------------------------------------------------- helpers
async function loadContract(id, user, { lock = false, conn } = {}) {
  const c = await queryOne(`SELECT * FROM contracts WHERE id = ?${lock ? ' FOR UPDATE' : ''}`, [id], conn);
  if (!c) throw ApiError.notFound('Contract not found');
  const isClient = c.client_id === user.id;
  const isFreelancer = c.freelancer_id === user.id;
  if (!isClient && !isFreelancer && user.role !== 'admin') throw ApiError.forbidden('You are not a party to this contract');
  return { c, isClient, isFreelancer };
}

async function loadMilestone(id, user, conn) {
  const m = await queryOne(
    `SELECT m.*, c.client_id, c.freelancer_id, c.status AS contract_status, c.title AS contract_title, c.agreed_amount
       FROM milestones m JOIN contracts c ON c.id = m.contract_id WHERE m.id = ?${conn ? ' FOR UPDATE' : ''}`, [id], conn);
  if (!m) throw ApiError.notFound('Milestone not found');
  const isClient = m.client_id === user.id;
  const isFreelancer = m.freelancer_id === user.id;
  if (!isClient && !isFreelancer && user.role !== 'admin') throw ApiError.forbidden();
  return { m, isClient, isFreelancer };
}

const other = (c, userId) => (c.client_id === userId ? c.freelancer_id : c.client_id);
const ctrUrl = (id) => `/contracts/${id}`;

async function assertBudget(contractId, agreed, amount, excludeId = 0, conn) {
  const [{ allocated }] = await query(
    "SELECT COALESCE(SUM(amount),0) AS allocated FROM milestones WHERE contract_id = ? AND status <> 'refunded' AND id <> ?",
    [contractId, excludeId], conn,
  );
  const remaining = round2(Number(agreed) - Number(allocated));
  if (Number(amount) > remaining + 0.001) {
    throw ApiError.unprocessable(`Milestone total cannot exceed the agreed contract amount. Remaining budget: ${remaining.toFixed(2)}`, [{ field: 'amount', message: `Maximum ${remaining.toFixed(2)}` }]);
  }
}

// ---------------------------------------------------------------- contracts
const CONTRACT_SORTS = {
  recent: "FIELD(c.status,'pending','active','disputed','completed','cancelled'), c.updated_at DESC",
  newest: 'c.created_at DESC',
  oldest: 'c.created_at ASC',
  amount_high: 'c.agreed_amount DESC',
  amount_low: 'c.agreed_amount ASC',
  due: 'next_due IS NULL, next_due ASC',
};

export async function listContracts(req, res) {
  const pg = getPagination(req.query, 10, 50);
  const scope = [];
  const scopeParams = [];
  if (req.user.role === 'client') { scope.push('c.client_id = ?'); scopeParams.push(req.user.id); }
  else if (req.user.role === 'freelancer') { scope.push('c.freelancer_id = ?'); scopeParams.push(req.user.id); }
  if (req.query.q) {
    scope.push('(c.title LIKE ? OR c.contract_number LIKE ? OR cu.full_name LIKE ? OR fu.full_name LIKE ?)');
    scopeParams.push(...Array(4).fill(`%${req.query.q}%`));
  }
  const where = [...scope];
  const params = [...scopeParams];
  if (req.query.status) { where.push('c.status = ?'); params.push(req.query.status); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const sw = scope.length ? `WHERE ${scope.join(' AND ')}` : '';
  const from = 'FROM contracts c JOIN users cu ON cu.id = c.client_id JOIN users fu ON fu.id = c.freelancer_id';

  const [[{ total }], countRows] = await Promise.all([
    query(`SELECT COUNT(*) AS total ${from} ${w}`, params),
    query(`SELECT c.status, COUNT(*) AS n ${from} ${sw} GROUP BY c.status`, scopeParams),
  ]);
  const counts = { all: 0 };
  countRows.forEach((r) => { counts[r.status] = Number(r.n); counts.all += Number(r.n); });

  const rows = await query(
    `SELECT c.id, c.contract_number, c.job_id, c.title, c.agreed_amount, c.status, c.start_date, c.expected_end_date, c.created_at, c.updated_at, c.completed_at,
            c.client_id, cu.full_name AS client_name, cu.avatar_url AS client_avatar,
            c.freelancer_id, fu.full_name AS freelancer_name, fu.avatar_url AS freelancer_avatar,
            (SELECT COUNT(*) FROM milestones m WHERE m.contract_id = c.id) AS milestone_count,
            (SELECT COUNT(*) FROM milestones m WHERE m.contract_id = c.id AND m.status = 'released') AS milestones_released,
            (SELECT COUNT(*) FROM milestones m WHERE m.contract_id = c.id AND m.status = 'pending') AS milestones_unfunded,
            (SELECT COUNT(*) FROM milestones m WHERE m.contract_id = c.id AND m.status = 'funded') AS milestones_funded,
            (SELECT COUNT(*) FROM milestones m WHERE m.contract_id = c.id AND m.status = 'submitted') AS milestones_submitted,
            (SELECT COUNT(*) FROM milestones m WHERE m.contract_id = c.id AND m.status = 'revision_requested') AS milestones_revision,
            (SELECT COALESCE(SUM(m.amount),0) FROM milestones m WHERE m.contract_id = c.id AND m.status <> 'refunded') AS amount_allocated,
            (SELECT MIN(m.due_date) FROM milestones m WHERE m.contract_id = c.id AND m.status NOT IN ('approved','released','refunded')) AS next_due,
            (SELECT m.title FROM milestones m WHERE m.contract_id = c.id AND m.status NOT IN ('approved','released','refunded') ORDER BY m.sequence_no, m.id LIMIT 1) AS next_milestone,
            (SELECT COALESCE(SUM(p.amount),0) FROM payments p WHERE p.contract_id = c.id AND p.status = 'released') AS amount_released,
            (SELECT COALESCE(SUM(p.amount),0) FROM payments p WHERE p.contract_id = c.id AND p.status IN ('held','release_pending')) AS amount_held,
            (SELECT COALESCE(SUM(p.amount),0) FROM payments p WHERE p.contract_id = c.id AND p.status = 'refunded') AS amount_refunded,
            (SELECT COUNT(*) FROM disputes d WHERE d.contract_id = c.id AND d.${OPEN_DISPUTE}) AS open_disputes,
            (SELECT COUNT(*) FROM reviews r WHERE r.contract_id = c.id AND r.reviewer_id = ?) AS my_reviews
       ${from} ${w} ORDER BY ${CONTRACT_SORTS[req.query.sort] || CONTRACT_SORTS.recent} LIMIT ? OFFSET ?`,
    [req.user.id, ...params, pg.limit, pg.offset],
  );
  ok(res, rows, 'OK', { ...pageMeta(pg, total), counts });
}

export async function getContract(req, res) {
  const { c, isClient, isFreelancer } = await loadContract(req.params.id, req.user);
  const [client, freelancer, milestones, payments, disputes, history, reviews, conv] = await Promise.all([
    queryOne(`SELECT u.id, u.full_name, u.email, u.avatar_url, cp.company_name, cp.rating_avg, cp.rating_count FROM users u LEFT JOIN client_profiles cp ON cp.user_id = u.id WHERE u.id = ?`, [c.client_id]),
    queryOne(`SELECT u.id, u.full_name, u.email, u.avatar_url, fp.title, fp.rating_avg, fp.rating_count, fp.is_verified FROM users u LEFT JOIN freelancer_profiles fp ON fp.user_id = u.id WHERE u.id = ?`, [c.freelancer_id]),
    query('SELECT * FROM milestones WHERE contract_id = ? ORDER BY sequence_no, id', [c.id]),
    query(`SELECT id, receipt_number, milestone_id, amount, platform_fee, freelancer_amount, currency, gateway, status, failure_reason, paid_at, released_at, refunded_at, created_at
             FROM payments WHERE contract_id = ? ORDER BY created_at DESC`, [c.id]),
    query(`SELECT d.id, d.milestone_id, d.reason, d.status, d.resolution, d.created_at, u.full_name AS raised_by_name FROM disputes d JOIN users u ON u.id = d.raised_by WHERE d.contract_id = ? ORDER BY d.created_at DESC`, [c.id]),
    query(`SELECT l.id, l.action, l.details, l.created_at, u.full_name, u.role FROM activity_logs l LEFT JOIN users u ON u.id = l.user_id
             WHERE l.entity_type = 'contract' AND l.entity_id = ? ORDER BY l.created_at DESC, l.id DESC LIMIT 100`, [c.id]),
    query('SELECT id, reviewer_id, reviewee_id, rating_overall, rating_quality, rating_communication, rating_timeliness, rating_professionalism, comment, created_at FROM reviews WHERE contract_id = ?', [c.id]),
    queryOne('SELECT id FROM conversations WHERE contract_id = ?', [c.id]),
  ]);

  if (milestones.length) {
    const subs = await query(
      `SELECT s.* FROM milestone_submissions s WHERE s.milestone_id IN (?) ORDER BY s.created_at DESC`, [milestones.map((m) => m.id)]);
    const files = subs.length ? await query('SELECT id, submission_id, file_name, file_path, mime_type, size_bytes FROM submission_attachments WHERE submission_id IN (?)', [subs.map((s) => s.id)]) : [];
    subs.forEach((s) => { s.attachments = files.filter((f) => f.submission_id === s.id); });
    milestones.forEach((m) => {
      m.submissions = subs.filter((s) => s.milestone_id === m.id);
      m.payment = payments.find((p) => p.milestone_id === m.id && p.status !== 'failed') || null;
      m.open_dispute = disputes.some((d) => d.milestone_id === m.id && ['open', 'under_review', 'awaiting_response'].includes(d.status));
    });
  }
  const allocated = milestones.filter((m) => m.status !== 'refunded').reduce((s, m) => s + Number(m.amount), 0);
  const summary = {
    allocated: round2(allocated),
    remaining: round2(Number(c.agreed_amount) - allocated),
    funded: round2(payments.filter((p) => ['held', 'release_pending', 'released'].includes(p.status)).reduce((s, p) => s + Number(p.amount), 0)),
    held: round2(payments.filter((p) => ['held', 'release_pending'].includes(p.status)).reduce((s, p) => s + Number(p.amount), 0)),
    released: round2(payments.filter((p) => p.status === 'released').reduce((s, p) => s + Number(p.amount), 0)),
    refunded: round2(payments.filter((p) => p.status === 'refunded').reduce((s, p) => s + Number(p.amount), 0)),
    progress: milestones.length ? Math.round((milestones.filter((m) => ['released', 'refunded'].includes(m.status)).length / milestones.length) * 100) : 0,
  };
  history.forEach((h) => { if (typeof h.details === 'string') { try { h.details = JSON.parse(h.details); } catch { /* keep */ } } });
  const job = await queryOne('SELECT id, title, status FROM jobs WHERE id = ?', [c.job_id]);
  const canComplete = isClient && c.status === 'active' && milestones.length > 0
    && milestones.every((m) => ['released', 'refunded'].includes(m.status)) && milestones.some((m) => m.status === 'released')
    && !disputes.some((d) => ['open', 'under_review', 'awaiting_response'].includes(d.status));
  const canCancel = (isClient || isFreelancer) && c.status === 'active' && milestones.every((m) => ['pending', 'refunded'].includes(m.status));

  ok(res, {
    ...c, job, client, freelancer, milestones, payments, disputes, history, reviews, summary,
    conversationId: conv?.id || null,
    viewer: { isClient, isFreelancer, isAdmin: req.user.role === 'admin', canComplete, canCancel, hasReviewed: reviews.some((r) => r.reviewer_id === req.user.id) },
  });
}

export async function acceptContract(req, res) {
  const { contract, rejected } = await activateContract(Number(req.params.id), req.user.id);
  logReq(req, 'contract.accepted', 'contract', contract.id, {});
  notify(contract.client_id, { type: 'contract_accepted', title: 'Contract accepted', message: `${req.user.full_name} accepted "${contract.title}". Add and fund the first milestone to start work.`, url: ctrUrl(contract.id), email: true });
  rejected.forEach((r) => notify(r.freelancer_id, { type: 'proposal_rejected', title: 'Proposal not selected', message: `Another freelancer was hired for "${contract.title}".`, url: `/jobs/${contract.job_id}` }));
  ok(res, { id: contract.id, status: 'active' }, 'Contract accepted - work can start once a milestone is funded');
}

export async function declineContract(req, res) {
  const c = await cancelPendingContract(Number(req.params.id), req.user.id);
  const byFreelancer = c.freelancer_id === req.user.id;
  logReq(req, byFreelancer ? 'contract.declined' : 'contract.withdrawn', 'contract', c.id, { reason: req.body.reason || null });
  notify(other(c, req.user.id), {
    type: 'contract_declined', title: byFreelancer ? 'Contract offer declined' : 'Contract offer withdrawn',
    message: `${req.user.full_name} ${byFreelancer ? 'declined' : 'withdrew'} the contract for "${c.title}".${req.body.reason ? ` Reason: ${req.body.reason}` : ''}`,
    url: byFreelancer ? `/client/jobs/${c.job_id}/proposals` : '/freelancer/proposals', email: true,
  });
  ok(res, { id: c.id, status: 'cancelled' }, byFreelancer ? 'Contract declined' : 'Contract offer withdrawn');
}

export async function completeContract(req, res) {
  const c = await withTransaction(async (conn) => {
    const { c: row, isClient } = await loadContract(req.params.id, req.user, { lock: true, conn });
    if (!isClient) throw ApiError.forbidden('Only the client can mark the contract complete');
    if (row.status !== 'active') throw ApiError.unprocessable('Only active contracts can be completed');
    const [{ total, unsettled, released }] = await query(
      "SELECT COUNT(*) AS total, SUM(status NOT IN ('released','refunded')) AS unsettled, SUM(status = 'released') AS released FROM milestones WHERE contract_id = ?", [row.id], conn);
    if (!total || Number(unsettled) > 0 || !Number(released)) throw ApiError.unprocessable('All milestones must be released (or refunded) and at least one released before completing');
    const dispute = await queryOne(`SELECT id FROM disputes WHERE contract_id = ? AND ${OPEN_DISPUTE}`, [row.id], conn);
    if (dispute) throw ApiError.unprocessable('Resolve the open dispute first');
    await query("UPDATE contracts SET status = 'completed', completed_at = NOW() WHERE id = ?", [row.id], conn);
    await query("UPDATE jobs SET status = 'completed' WHERE id = ?", [row.job_id], conn);
    await query('UPDATE freelancer_profiles SET completed_projects = completed_projects + 1 WHERE user_id = ?', [row.freelancer_id], conn);
    return row;
  });
  logReq(req, 'contract.completed', 'contract', c.id, {});
  notify(c.freelancer_id, { type: 'contract_completed', title: 'Contract completed', message: `"${c.title}" was marked complete. Leave a review for the client!`, url: ctrUrl(c.id), email: true });
  ok(res, { id: c.id, status: 'completed' }, 'Contract completed');
}

export async function cancelContract(req, res) {
  const reason = String(req.body.reason || '').trim();
  const c = await withTransaction(async (conn) => {
    const { c: row, isClient, isFreelancer } = await loadContract(req.params.id, req.user, { lock: true, conn });
    if (!isClient && !isFreelancer) throw ApiError.forbidden();
    if (row.status !== 'active') throw ApiError.unprocessable('Only active contracts can be cancelled');
    const busy = await queryOne("SELECT id FROM milestones WHERE contract_id = ? AND status NOT IN ('pending','refunded')", [row.id], conn);
    if (busy) throw ApiError.unprocessable('Contracts with funded or completed milestones cannot be cancelled. Raise a dispute instead.');
    await query("UPDATE payments SET status = 'failed', failure_reason = 'Contract cancelled' WHERE contract_id = ? AND status = 'pending'", [row.id], conn);
    await query("UPDATE contracts SET status = 'cancelled', cancelled_at = NOW() WHERE id = ?", [row.id], conn);
    await query("UPDATE jobs SET status = 'cancelled' WHERE id = ?", [row.job_id], conn);
    return row;
  });
  logReq(req, 'contract.cancelled', 'contract', c.id, { reason });
  notify(other(c, req.user.id), { type: 'contract_cancelled', title: 'Contract cancelled', message: `${req.user.full_name} cancelled "${c.title}".${reason ? ` Reason: ${reason}` : ''}`, url: ctrUrl(c.id), email: true });
  ok(res, { id: c.id, status: 'cancelled' }, 'Contract cancelled');
}

// ---------------------------------------------------------------- milestones
export async function createMilestone(req, res) {
  const { title, description, deliverables, amount, dueDate } = req.body;
  const m = await withTransaction(async (conn) => {
    const { c, isClient } = await loadContract(req.params.id, req.user, { lock: true, conn });
    if (!isClient) throw ApiError.forbidden('Only the client can create milestones');
    if (c.status !== 'active') throw ApiError.unprocessable('Milestones can be added to active contracts only');
    await assertBudget(c.id, c.agreed_amount, amount, 0, conn);
    const [{ seq }] = await query('SELECT COALESCE(MAX(sequence_no),0) + 1 AS seq FROM milestones WHERE contract_id = ?', [c.id], conn);
    const r = await query(
      'INSERT INTO milestones (contract_id, title, description, deliverables, amount, due_date, sequence_no) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [c.id, title.trim(), description || null, deliverables || null, round2(amount), dueDate || null, seq], conn,
    );
    return { id: r.insertId, contract: c };
  });
  logReq(req, 'milestone.created', 'contract', m.contract.id, { milestoneId: m.id, title, amount: Number(amount) });
  notify(m.contract.freelancer_id, { type: 'milestone_created', title: 'New milestone', message: `"${title}" was added to "${m.contract.title}". It will start once funded.`, url: ctrUrl(m.contract.id) });
  created(res, await queryOne('SELECT * FROM milestones WHERE id = ?', [m.id]), 'Milestone created');
}

export async function updateMilestone(req, res) {
  const { title, description, deliverables, amount, dueDate } = req.body;
  const m = await withTransaction(async (conn) => {
    const { m: row, isClient } = await loadMilestone(req.params.id, req.user, conn);
    if (!isClient) throw ApiError.forbidden('Only the client can edit milestones');
    if (row.status !== 'pending') throw ApiError.unprocessable('Only unfunded milestones can be edited');
    if (row.contract_status !== 'active') throw ApiError.unprocessable('Contract is not active');
    await assertBudget(row.contract_id, row.agreed_amount, amount, row.id, conn);
    await query('UPDATE milestones SET title = ?, description = ?, deliverables = ?, amount = ?, due_date = ? WHERE id = ?',
      [title.trim(), description || null, deliverables || null, round2(amount), dueDate || null, row.id], conn);
    // A pending (unpaid) order for the old amount must not be completed.
    if (Number(row.amount) !== Number(amount)) await query("UPDATE payments SET status = 'failed', failure_reason = 'Milestone amount changed' WHERE milestone_id = ? AND status = 'pending'", [row.id], conn);
    return row;
  });
  logReq(req, 'milestone.updated', 'contract', m.contract_id, { milestoneId: m.id, title, amount: Number(amount) });
  notify(m.freelancer_id, { type: 'milestone_updated', title: 'Milestone updated', message: `"${title}" was updated by the client.`, url: ctrUrl(m.contract_id) });
  ok(res, await queryOne('SELECT * FROM milestones WHERE id = ?', [m.id]), 'Milestone updated');
}

export async function deleteMilestone(req, res) {
  const m = await withTransaction(async (conn) => {
    const { m: row, isClient } = await loadMilestone(req.params.id, req.user, conn);
    if (!isClient) throw ApiError.forbidden('Only the client can delete milestones');
    if (row.status !== 'pending') throw ApiError.unprocessable('Only unfunded milestones can be deleted');
    await query("DELETE FROM payments WHERE milestone_id = ? AND status IN ('pending','failed')", [row.id], conn);
    await query('DELETE FROM milestones WHERE id = ?', [row.id], conn);
    return row;
  });
  logReq(req, 'milestone.deleted', 'contract', m.contract_id, { milestoneId: m.id, title: m.title });
  ok(res, null, 'Milestone deleted');
}

export async function startMilestone(req, res) {
  const m = await withTransaction(async (conn) => {
    const { m: row, isFreelancer } = await loadMilestone(req.params.id, req.user, conn);
    if (!isFreelancer) throw ApiError.forbidden('Only the freelancer can start work');
    if (row.status !== 'funded') throw ApiError.unprocessable(row.status === 'pending' ? 'Wait for the client to fund this milestone' : 'Work has already started');
    await query("UPDATE milestones SET status = 'in_progress', started_at = NOW() WHERE id = ?", [row.id], conn);
    return row;
  });
  logReq(req, 'milestone.started', 'contract', m.contract_id, { milestoneId: m.id, title: m.title });
  notify(m.client_id, { type: 'milestone_started', title: 'Work started', message: `${req.user.full_name} started "${m.title}".`, url: ctrUrl(m.contract_id) });
  ok(res, { id: m.id, status: 'in_progress' }, 'Milestone started');
}

export async function submitMilestone(req, res) {
  const notes = String(req.body.notes || '').trim();
  const m = await withTransaction(async (conn) => {
    const { m: row, isFreelancer } = await loadMilestone(req.params.id, req.user, conn);
    if (!isFreelancer) throw ApiError.forbidden('Only the freelancer can submit deliverables');
    if (!['funded', 'in_progress', 'revision_requested'].includes(row.status)) throw ApiError.unprocessable(row.status === 'pending' ? 'This milestone has not been funded yet' : `A ${row.status.replace('_', ' ')} milestone cannot be submitted`);
    const r = await query('INSERT INTO milestone_submissions (milestone_id, freelancer_id, notes) VALUES (?, ?, ?)', [row.id, req.user.id, notes], conn);
    const files = toAttachments(req.files, 'submissions');
    for (const f of files) {
      await query('INSERT INTO submission_attachments (submission_id, file_name, file_path, mime_type, size_bytes) VALUES (?, ?, ?, ?, ?)', [r.insertId, f.file_name, f.file_path, f.mime_type, f.size_bytes], conn);
    }
    await query("UPDATE milestones SET status = 'submitted', submitted_at = NOW(), started_at = COALESCE(started_at, NOW()) WHERE id = ?", [row.id], conn);
    return { ...row, files: files.length };
  });
  logReq(req, 'milestone.submitted', 'contract', m.contract_id, { milestoneId: m.id, title: m.title, files: m.files });
  notify(m.client_id, { type: 'deliverable_submitted', title: 'Deliverable submitted', message: `${req.user.full_name} submitted work for "${m.title}". Please review it.`, url: ctrUrl(m.contract_id), email: true });
  ok(res, { id: m.id, status: 'submitted' }, 'Deliverables submitted for review');
}

export async function requestRevision(req, res) {
  const feedback = String(req.body.feedback || '').trim();
  const m = await withTransaction(async (conn) => {
    const { m: row, isClient } = await loadMilestone(req.params.id, req.user, conn);
    if (!isClient) throw ApiError.forbidden('Only the client can request revisions');
    if (row.status !== 'submitted') throw ApiError.unprocessable('Only submitted work can be sent back for revision');
    await query("UPDATE milestone_submissions SET status = 'revision_requested', client_feedback = ?, reviewed_at = NOW() WHERE milestone_id = ? AND status = 'pending_review'", [feedback, row.id], conn);
    await query("UPDATE milestones SET status = 'revision_requested' WHERE id = ?", [row.id], conn);
    return row;
  });
  logReq(req, 'milestone.revision_requested', 'contract', m.contract_id, { milestoneId: m.id, title: m.title, feedback });
  notify(m.freelancer_id, { type: 'revision_requested', title: 'Revision requested', message: `The client requested changes on "${m.title}": ${feedback.slice(0, 200)}`, url: ctrUrl(m.contract_id), email: true });
  ok(res, { id: m.id, status: 'revision_requested' }, 'Revision requested');
}

/** Approve submitted work -> release the held payment to the freelancer (one transaction). */
export async function approveMilestone(req, res) {
  const feedback = String(req.body.feedback || '').trim() || null;
  const result = await withTransaction(async (conn) => {
    const { m: row, isClient } = await loadMilestone(req.params.id, req.user, conn);
    if (!isClient) throw ApiError.forbidden('Only the client can approve work');
    if (row.status !== 'submitted') throw ApiError.unprocessable('Only submitted work can be approved');
    const dispute = await queryOne(`SELECT id FROM disputes WHERE milestone_id = ? AND ${OPEN_DISPUTE}`, [row.id], conn);
    if (dispute) throw ApiError.unprocessable('This milestone has an open dispute. Wait for the admin decision.');
    await query("UPDATE milestone_submissions SET status = 'approved', client_feedback = ?, reviewed_at = NOW() WHERE milestone_id = ? AND status = 'pending_review'", [feedback, row.id], conn);
    await query("UPDATE milestones SET status = 'approved', approved_at = NOW() WHERE id = ?", [row.id], conn);
    const payment = await releaseMilestonePayment(row.id, conn);
    const completed = await completeContractIfDone(row.contract_id, conn);
    return { row, payment, completed };
  });
  const { row, payment, completed } = result;
  logReq(req, 'milestone.approved', 'contract', row.contract_id, { milestoneId: row.id, title: row.title });
  logActivity({ userId: req.user.id, action: 'payment.released', entityType: 'contract', entityId: row.contract_id, details: { milestoneId: row.id, paymentId: payment.id, amount: Number(payment.freelancer_amount), fee: Number(payment.platform_fee) }, ip: req.ip });
  notify(row.freelancer_id, { type: 'payment_released', title: 'Payment released', message: `"${row.title}" was approved. ${payment.currency} ${Number(payment.freelancer_amount).toFixed(2)} has been released to you.`, url: '/payments', email: true });
  if (completed) {
    logActivity({ userId: req.user.id, action: 'contract.completed', entityType: 'contract', entityId: row.contract_id, details: { auto: true }, ip: req.ip });
    [row.client_id, row.freelancer_id].forEach((u) => notify(u, { type: 'contract_completed', title: 'Contract completed', message: `All milestones of "${row.contract_title}" are done. Please leave a review.`, url: ctrUrl(row.contract_id) }));
  }
  ok(res, { id: row.id, status: 'released', contractCompleted: completed }, 'Work approved and payment released');
}

/** Client cancels a funded milestone before work starts -> refund. */
export async function cancelFundedMilestone(req, res) {
  const reason = String(req.body.reason || 'Milestone cancelled before work started').trim();
  const m = await withTransaction(async (conn) => {
    const { m: row, isClient } = await loadMilestone(req.params.id, req.user, conn);
    if (!isClient) throw ApiError.forbidden('Only the client can cancel milestones');
    if (row.status !== 'funded') throw ApiError.unprocessable('Only funded milestones on which work has not started can be cancelled. Otherwise raise a dispute.');
    await refundMilestonePayment(row.id, { initiatedBy: req.user.id, reason }, conn);
    return row;
  });
  logReq(req, 'milestone.refunded', 'contract', m.contract_id, { milestoneId: m.id, title: m.title, reason });
  notify(m.freelancer_id, { type: 'milestone_cancelled', title: 'Milestone cancelled', message: `The client cancelled "${m.title}" before work started. The payment was refunded.`, url: ctrUrl(m.contract_id), email: true });
  notify(m.client_id, { type: 'payment_refunded', title: 'Refund issued', message: `The payment for "${m.title}" was refunded.`, url: '/payments' });
  ok(res, { id: m.id, status: 'refunded' }, 'Milestone cancelled and payment refunded');
}
