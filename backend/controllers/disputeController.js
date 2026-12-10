import { query, queryOne, withTransaction } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created } from '../utils/response.js';
import { getPagination, pageMeta } from '../utils/pagination.js';
import { toAttachments } from '../utils/files.js';
import { logActivity, logReq } from '../services/activityService.js';
import { notify } from '../services/notificationService.js';
import { completeContractIfDone } from '../services/contractService.js';
import { refundMilestonePayment, releaseMilestonePayment } from '../services/escrowService.js';

const OPEN = ['open', 'under_review', 'awaiting_response'];
const DISPUTABLE_MS = ['funded', 'in_progress', 'submitted', 'revision_requested'];

const admins = () => query("SELECT id FROM users WHERE role = 'admin' AND status = 'active'");

async function addEvidence(conn, disputeId, userId, description, files) {
  const atts = toAttachments(files, 'disputes');
  if (!atts.length && description) {
    await query('INSERT INTO dispute_evidence (dispute_id, user_id, description) VALUES (?, ?, ?)', [disputeId, userId, description], conn);
  }
  for (const [i, f] of atts.entries()) {
    await query('INSERT INTO dispute_evidence (dispute_id, user_id, description, file_name, file_path, mime_type, size_bytes) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [disputeId, userId, i === 0 ? description || null : null, f.file_name, f.file_path, f.mime_type, f.size_bytes], conn);
  }
}

async function load(id, user) {
  const d = await queryOne(
    `SELECT d.*, c.title AS contract_title, c.contract_number, c.client_id, c.freelancer_id, c.status AS contract_status,
            m.title AS milestone_title, m.amount AS milestone_amount, m.status AS milestone_status,
            rb.full_name AS raised_by_name, ag.full_name AS against_name, rv.full_name AS resolved_by_name,
            rb.avatar_url AS raised_by_avatar, rb.role AS raised_by_role, ag.avatar_url AS against_avatar, ag.role AS against_role,
            c.agreed_amount, c.job_id
       FROM disputes d JOIN contracts c ON c.id = d.contract_id LEFT JOIN milestones m ON m.id = d.milestone_id
       JOIN users rb ON rb.id = d.raised_by JOIN users ag ON ag.id = d.against_user_id LEFT JOIN users rv ON rv.id = d.resolved_by
      WHERE d.id = ?`, [id]);
  if (!d) throw ApiError.notFound('Dispute not found');
  if (user.role !== 'admin' && ![d.client_id, d.freelancer_id].includes(user.id)) throw ApiError.forbidden();
  return d;
}

export async function createDispute(req, res) {
  const { reason } = req.body;
  const description = req.body.description.trim();
  const contractId = Number(req.body.contractId);
  const milestoneId = req.body.milestoneId ? Number(req.body.milestoneId) : null;
  const d = await withTransaction(async (conn) => {
    const c = await queryOne('SELECT * FROM contracts WHERE id = ? FOR UPDATE', [contractId], conn);
    if (!c) throw ApiError.notFound('Contract not found');
    if (![c.client_id, c.freelancer_id].includes(req.user.id)) throw ApiError.forbidden('Only contract parties can raise disputes');
    if (!['active', 'disputed'].includes(c.status)) throw ApiError.unprocessable('Disputes can be raised on active contracts only');
    if (milestoneId) {
      const m = await queryOne('SELECT * FROM milestones WHERE id = ? AND contract_id = ?', [milestoneId, c.id], conn);
      if (!m) throw ApiError.notFound('Milestone not found on this contract');
      if (!DISPUTABLE_MS.includes(m.status)) throw ApiError.unprocessable('Only funded milestones that are not yet settled can be disputed');
    }
    const dup = await queryOne(`SELECT id FROM disputes WHERE contract_id = ? AND ${milestoneId ? 'milestone_id = ?' : 'milestone_id IS NULL'} AND status IN (?)`,
      milestoneId ? [c.id, milestoneId, OPEN] : [c.id, OPEN], conn);
    if (dup) throw ApiError.conflict('There is already an open dispute for this ' + (milestoneId ? 'milestone' : 'contract'));
    const against = c.client_id === req.user.id ? c.freelancer_id : c.client_id;
    const r = await query('INSERT INTO disputes (contract_id, milestone_id, raised_by, against_user_id, reason, description) VALUES (?, ?, ?, ?, ?, ?)',
      [c.id, milestoneId, req.user.id, against, reason, description], conn);
    await addEvidence(conn, r.insertId, req.user.id, null, req.files);
    await query("UPDATE contracts SET status = 'disputed' WHERE id = ?", [c.id], conn);
    return { id: r.insertId, c, against };
  });
  logReq(req, 'dispute.raised', 'contract', d.c.id, { disputeId: d.id, reason, milestoneId });
  logReq(req, 'dispute.raised', 'dispute', d.id, { reason });
  notify(d.against, { type: 'dispute_raised', title: 'A dispute was raised', message: `${req.user.full_name} raised a dispute on "${d.c.title}": ${reason}. Add your evidence.`, url: `/disputes/${d.id}`, email: true });
  (await admins()).forEach((a) => notify(a.id, { type: 'dispute_raised', title: 'New dispute', message: `${d.c.contract_number}: ${reason}`, url: `/admin/disputes/${d.id}` }));
  created(res, { id: d.id }, 'Dispute raised - an administrator will review it');
}

export async function listDisputes(req, res) {
  const pg = getPagination(req.query, 10, 50);
  const where = [];
  const params = [];
  if (req.user.role !== 'admin') { where.push('(c.client_id = ? OR c.freelancer_id = ?)'); params.push(req.user.id, req.user.id); }
  if (req.query.q) {
    const like = `%${req.query.q}%`;
    where.push('(d.reason LIKE ? OR c.title LIKE ? OR c.contract_number LIKE ? OR rb.full_name LIKE ? OR ag.full_name LIKE ?)');
    params.push(like, like, like, like, like);
  }
  // Status counts for the tabs (same scope and search, before the status filter)
  const scopeW = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const countRows = await query(
    `SELECT d.status, COUNT(*) AS n FROM disputes d JOIN contracts c ON c.id = d.contract_id
       JOIN users rb ON rb.id = d.raised_by JOIN users ag ON ag.id = d.against_user_id ${scopeW} GROUP BY d.status`, [...params]);
  const counts = { all: 0, active: 0 };
  countRows.forEach((r) => { counts[r.status] = Number(r.n); counts.all += Number(r.n); if (OPEN.includes(r.status)) counts.active += Number(r.n); });
  if (req.query.status === 'active') { where.push('d.status IN (?)'); params.push(OPEN); } else if (req.query.status) { where.push('d.status = ?'); params.push(req.query.status); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const base = `FROM disputes d JOIN contracts c ON c.id = d.contract_id LEFT JOIN milestones m ON m.id = d.milestone_id
                JOIN users rb ON rb.id = d.raised_by JOIN users ag ON ag.id = d.against_user_id ${w}`;
  const [{ total }] = await query(`SELECT COUNT(*) AS total ${base}`, params);
  const rows = await query(
    `SELECT d.id, d.contract_id, d.milestone_id, d.reason, d.status, d.resolution, d.created_at, d.updated_at, c.title AS contract_title, c.contract_number,
            m.title AS milestone_title, m.amount AS milestone_amount, rb.full_name AS raised_by_name, ag.full_name AS against_name,
            d.raised_by, rb.avatar_url AS raised_by_avatar, rb.role AS raised_by_role,
            (SELECT COUNT(*) FROM dispute_evidence e WHERE e.dispute_id = d.id) AS evidence_count,
            (SELECT p.amount FROM payments p WHERE p.milestone_id = d.milestone_id AND p.status IN ('held','release_pending') LIMIT 1) AS held_amount
       ${base} ORDER BY FIELD(d.status,'open','under_review','awaiting_response','resolved','rejected'), d.created_at DESC LIMIT ? OFFSET ?`,
    [...params, pg.limit, pg.offset]);
  ok(res, rows, 'OK', { ...pageMeta(pg, total), counts });
}

export async function getDispute(req, res) {
  const d = await load(req.params.id, req.user);
  const [evidence, payment, history] = await Promise.all([
    query(`SELECT e.*, u.full_name, u.role FROM dispute_evidence e JOIN users u ON u.id = e.user_id WHERE e.dispute_id = ? ORDER BY e.created_at`, [d.id]),
    d.milestone_id ? queryOne("SELECT id, receipt_number, amount, platform_fee, freelancer_amount, status FROM payments WHERE milestone_id = ? AND status <> 'failed'", [d.milestone_id]) : null,
    query(`SELECT l.id, l.action, l.details, l.created_at, u.full_name FROM activity_logs l LEFT JOIN users u ON u.id = l.user_id
            WHERE l.entity_type = 'dispute' AND l.entity_id = ? ORDER BY l.created_at, l.id`, [d.id]),
  ]);
  history.forEach((h) => { if (typeof h.details === 'string') { try { h.details = JSON.parse(h.details); } catch { /* keep */ } } });
  ok(res, { ...d, evidence, payment, history, isOpen: OPEN.includes(d.status) });
}

export async function addDisputeEvidence(req, res) {
  const d = await load(req.params.id, req.user);
  if (!OPEN.includes(d.status)) throw ApiError.unprocessable('This dispute is closed');
  const description = String(req.body.description || '').trim();
  if (!description && !req.files?.length) throw ApiError.badRequest('Add a statement or attach a file');
  await withTransaction((conn) => addEvidence(conn, d.id, req.user.id, description, req.files));
  logReq(req, 'dispute.evidence_added', 'dispute', d.id, { files: req.files?.length || 0 });
  const recipients = req.user.role === 'admin' ? [d.client_id, d.freelancer_id] : [d.client_id === req.user.id ? d.freelancer_id : d.client_id];
  recipients.forEach((u) => notify(u, { type: 'dispute_update', title: 'New dispute evidence', message: `${req.user.full_name} added evidence to the dispute on "${d.contract_title}".`, url: `/disputes/${d.id}` }));
  ok(res, null, 'Evidence added');
}

/** Admin moves the dispute through review stages. */
export async function updateStatus(req, res) {
  const d = await load(req.params.id, req.user);
  if (!OPEN.includes(d.status)) throw ApiError.unprocessable('This dispute is closed');
  const note = String(req.body.note || '').trim();
  await query('UPDATE disputes SET status = ? WHERE id = ?', [req.body.status, d.id]);
  if (note) await query('INSERT INTO dispute_evidence (dispute_id, user_id, description) VALUES (?, ?, ?)', [d.id, req.user.id, note]);
  logReq(req, 'dispute.status_changed', 'dispute', d.id, { from: d.status, to: req.body.status, note });
  [d.client_id, d.freelancer_id].forEach((u) => notify(u, {
    type: 'dispute_update', title: `Dispute ${req.body.status.replace('_', ' ')}`,
    message: req.body.status === 'awaiting_response' ? `The administrator needs more information about "${d.contract_title}".${note ? ` ${note}` : ''}` : `Your dispute on "${d.contract_title}" is now under review.`,
    url: `/disputes/${d.id}`, email: true,
  }));
  ok(res, { status: req.body.status }, 'Dispute updated');
}

/** Admin decision: release to freelancer, refund client, or no action. Money moves in the same transaction. */
export async function resolveDispute(req, res) {
  const { resolution } = req.body;
  const notes = req.body.notes.trim();
  const reject = req.path.endsWith('/reject');
  const r = await withTransaction(async (conn) => {
    const d = await queryOne('SELECT d.*, c.title AS contract_title, c.client_id, c.freelancer_id FROM disputes d JOIN contracts c ON c.id = d.contract_id WHERE d.id = ? FOR UPDATE', [req.params.id], conn);
    if (!d) throw ApiError.notFound('Dispute not found');
    if (!OPEN.includes(d.status)) throw ApiError.unprocessable('This dispute is already closed');
    let moneyAction = null;
    if (!reject && d.milestone_id && resolution !== 'no_action') {
      const m = await queryOne('SELECT * FROM milestones WHERE id = ? FOR UPDATE', [d.milestone_id], conn);
      const held = await queryOne("SELECT id FROM payments WHERE milestone_id = ? AND status IN ('held','release_pending')", [m.id], conn);
      if (!held) throw ApiError.unprocessable('There is no held payment on this milestone to release or refund');
      if (resolution === 'release_to_freelancer') {
        await query("UPDATE milestones SET status = 'approved', approved_at = NOW() WHERE id = ?", [m.id], conn);
        await query("UPDATE milestone_submissions SET status = 'approved', reviewed_at = NOW(), client_feedback = 'Approved by dispute decision' WHERE milestone_id = ? AND status = 'pending_review'", [m.id], conn);
        moneyAction = await releaseMilestonePayment(m.id, conn);
      } else {
        moneyAction = await refundMilestonePayment(m.id, { initiatedBy: req.user.id, reason: `Dispute #${d.id} decision`, disputeId: d.id }, conn);
      }
    }
    await query('UPDATE disputes SET status = ?, resolution = ?, resolution_notes = ?, resolved_by = ?, resolved_at = NOW() WHERE id = ?',
      [reject ? 'rejected' : 'resolved', reject ? 'no_action' : resolution, notes, req.user.id, d.id], conn);
    const stillOpen = await queryOne('SELECT id FROM disputes WHERE contract_id = ? AND status IN (?) AND id <> ?', [d.contract_id, OPEN, d.id], conn);
    let completed = false;
    if (!stillOpen) {
      await query("UPDATE contracts SET status = 'active' WHERE id = ? AND status = 'disputed'", [d.contract_id], conn);
      completed = await completeContractIfDone(d.contract_id, conn);
    }
    return { d, moneyAction, completed };
  });
  const { d, moneyAction, completed } = r;
  const outcome = reject ? 'rejected' : resolution;
  logReq(req, reject ? 'dispute.rejected' : 'dispute.resolved', 'dispute', d.id, { resolution: outcome, notes, paymentId: moneyAction?.id || null });
  logActivity({ userId: req.user.id, action: 'dispute.resolved', entityType: 'contract', entityId: d.contract_id, details: { disputeId: d.id, resolution: outcome, reason: notes }, ip: req.ip });
  const text = {
    release_to_freelancer: 'The held payment was released to the freelancer.',
    refund_to_client: 'The held payment was refunded to the client.',
    no_action: 'No payment action was taken.',
    rejected: 'The dispute was rejected.',
  }[outcome];
  [d.client_id, d.freelancer_id].forEach((u) => notify(u, { type: 'dispute_resolved', title: 'Dispute decided', message: `"${d.contract_title}": ${text} ${notes}`.slice(0, 500), url: `/disputes/${d.id}`, email: true }));
  ok(res, { status: reject ? 'rejected' : 'resolved', resolution: outcome, contractCompleted: completed }, 'Dispute closed');
}
