import { query, queryOne, withTransaction } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';
import { makeRef } from '../utils/tokens.js';

export const DEFAULT_TERMS = `1. The freelancer delivers the work described in the job post and milestones.
2. The client funds each milestone before work on it starts. Funds are held by the platform (escrow-style ledger) until approval.
3. The client reviews each submission and either approves it or requests a revision with clear feedback.
4. On approval, the milestone amount minus the platform service fee is released to the freelancer.
5. Either party may raise a dispute; the platform administrator reviews evidence from both sides and decides on release or refund.`;

/**
 * Accepting a proposal creates a contract in "pending" status (awaiting the freelancer's acceptance).
 * Row locks prevent two proposals being accepted for the same job at the same time.
 */
export async function createContractFromProposal(proposalId, clientId, { startDate, expectedEndDate, terms } = {}) {
  return withTransaction(async (conn) => {
    const p = await queryOne('SELECT * FROM proposals WHERE id = ? FOR UPDATE', [proposalId], conn);
    const job = await queryOne('SELECT * FROM jobs WHERE id = ? FOR UPDATE', [p.job_id], conn);
    if (job.client_id !== clientId) throw ApiError.forbidden();
    if (job.status !== 'open') throw ApiError.unprocessable('Only open jobs can accept proposals');
    if (!['submitted', 'viewed', 'shortlisted'].includes(p.status)) throw ApiError.unprocessable(`A ${p.status} proposal cannot be accepted`);
    const live = await queryOne("SELECT id FROM contracts WHERE job_id = ? AND status <> 'cancelled'", [job.id], conn);
    if (live) throw ApiError.conflict('A proposal has already been accepted for this job');

    const start = startDate || new Date().toISOString().slice(0, 10);
    const end = expectedEndDate || new Date(Date.now() + p.delivery_days * 86400000).toISOString().slice(0, 10);
    const number = makeRef('CTR');
    const r = await query(
      `INSERT INTO contracts (contract_number, job_id, proposal_id, client_id, freelancer_id, title, agreed_amount, start_date, expected_end_date, terms, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [number, job.id, p.id, clientId, p.freelancer_id, job.title, p.bid_amount, start, end, terms?.trim() || DEFAULT_TERMS],
      conn,
    );
    await query("UPDATE proposals SET status = 'accepted' WHERE id = ?", [p.id], conn);
    return { id: r.insertId, contract_number: number, status: 'pending' };
  });
}

/** Freelancer accepts: contract active, job in progress, other active proposals rejected. Returns rejected freelancer ids. */
export async function activateContract(contractId, freelancerId) {
  return withTransaction(async (conn) => {
    const c = await queryOne('SELECT * FROM contracts WHERE id = ? FOR UPDATE', [contractId], conn);
    if (!c || c.freelancer_id !== freelancerId) throw ApiError.forbidden();
    if (c.status !== 'pending') throw ApiError.unprocessable('This contract is not awaiting your acceptance');
    await query("UPDATE contracts SET status = 'active', accepted_at = NOW() WHERE id = ?", [c.id], conn);
    await query("UPDATE jobs SET status = 'in_progress' WHERE id = ?", [c.job_id], conn);
    const others = await query("SELECT id, freelancer_id FROM proposals WHERE job_id = ? AND id <> ? AND status IN ('submitted','viewed','shortlisted')", [c.job_id, c.proposal_id], conn);
    if (others.length) await query("UPDATE proposals SET status = 'rejected' WHERE id IN (?)", [others.map((o) => o.id)], conn);
    // Make sure a conversation exists for the contract
    const conv = await queryOne('SELECT id FROM conversations WHERE contract_id = ?', [c.id], conn);
    if (!conv) {
      const existing = await queryOne(
        `SELECT cv.id FROM conversations cv
           JOIN conversation_participants a ON a.conversation_id = cv.id AND a.user_id = ?
           JOIN conversation_participants b ON b.conversation_id = cv.id AND b.user_id = ?
          WHERE cv.job_id = ? AND cv.contract_id IS NULL LIMIT 1`, [c.client_id, c.freelancer_id, c.job_id], conn);
      if (existing) await query('UPDATE conversations SET contract_id = ? WHERE id = ?', [c.id, existing.id], conn);
      else {
        const r = await query('INSERT INTO conversations (job_id, contract_id, created_by) VALUES (?, ?, ?)', [c.job_id, c.id, c.client_id], conn);
        await query('INSERT INTO conversation_participants (conversation_id, user_id) VALUES (?, ?), (?, ?)', [r.insertId, c.client_id, r.insertId, c.freelancer_id], conn);
      }
    }
    return { contract: c, rejected: others };
  });
}

/** Freelancer declines (or client withdraws) a pending offer: contract cancelled, proposal rejected, job stays open. */
export async function cancelPendingContract(contractId, userId) {
  return withTransaction(async (conn) => {
    const c = await queryOne('SELECT * FROM contracts WHERE id = ? FOR UPDATE', [contractId], conn);
    if (!c || (c.freelancer_id !== userId && c.client_id !== userId)) throw ApiError.forbidden();
    if (c.status !== 'pending') throw ApiError.unprocessable('Only pending contracts can be declined or withdrawn');
    await query("UPDATE contracts SET status = 'cancelled', cancelled_at = NOW() WHERE id = ?", [c.id], conn);
    await query("UPDATE proposals SET status = 'rejected' WHERE id = ?", [c.proposal_id], conn);
    return c;
  });
}

/**
 * After a milestone is released/refunded: if every milestone is settled (and at least one exists)
 * complete the contract and job, and bump the freelancer's completed project count.
 */
export async function completeContractIfDone(contractId, conn) {
  const c = await queryOne('SELECT * FROM contracts WHERE id = ? FOR UPDATE', [contractId], conn);
  if (!c || !['active', 'disputed'].includes(c.status)) return false;
  const [{ total, settled, released }] = await query(
    "SELECT COUNT(*) AS total, SUM(status IN ('released','refunded')) AS settled, SUM(status = 'released') AS released FROM milestones WHERE contract_id = ?",
    [contractId], conn,
  );
  const open = await queryOne("SELECT id FROM disputes WHERE contract_id = ? AND status IN ('open','under_review','awaiting_response')", [contractId], conn);
  if (!total || Number(settled) !== Number(total) || open) return false;
  // Remaining unallocated budget keeps the contract open for more milestones
  const [{ allocated }] = await query("SELECT COALESCE(SUM(amount),0) AS allocated FROM milestones WHERE contract_id = ? AND status <> 'refunded'", [contractId], conn);
  if (Number(released) > 0 && Number(allocated) < Number(c.agreed_amount) - 0.009) return false;

  await query("UPDATE contracts SET status = 'completed', completed_at = NOW() WHERE id = ?", [contractId], conn);
  await query("UPDATE jobs SET status = 'completed' WHERE id = ?", [c.job_id], conn);
  if (Number(released) > 0) await query('UPDATE freelancer_profiles SET completed_projects = completed_projects + 1 WHERE user_id = ?', [c.freelancer_id], conn);
  return true;
}
