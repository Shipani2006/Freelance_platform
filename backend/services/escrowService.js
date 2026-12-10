/**
 * Milestone payment flow (escrow-STYLE, tracked in the platform ledger - not a regulated escrow service).
 *
 *  1. Client requests an order for a pending milestone  -> payments row `pending` (+ gateway order)
 *  2. Client completes checkout (Razorpay test mode / labelled simulator)
 *  3. Backend verifies the HMAC signature AND (Razorpay) fetches the payment from the provider API
 *  4. On success, in ONE transaction: payment `held`, milestone `funded`, ledger deposit + escrow_hold
 *  5. Client approves the milestone -> release: payment `released`, ledger release + platform_fee
 *  6. Refund (cancelled funded milestone / dispute decision) -> provider refund, payment `refunded`, ledger refund
 *
 * Duplicate protection: unique order id, unique gateway payment id, one live payment per milestone
 * (generated column), row locks, and idempotent verify (already-held payments return as-is).
 */
import { query, queryOne, withTransaction } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';
import { makeRef, round2 } from '../utils/tokens.js';
import * as gateway from './paymentGateway.js';
import { getFeePercent, getSettings } from './settingsService.js';

const txn = (conn, { paymentId, userId, type, direction, amount, currency, description }) =>
  query(
    `INSERT INTO transactions (transaction_ref, payment_id, user_id, type, direction, amount, currency, status, description)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'successful', ?)`,
    [makeRef('TXN'), paymentId, userId, type, direction, amount, currency, description],
    conn,
  );

/** Step 1: create (or reuse) a pending payment + gateway order for a milestone. */
export async function createFundingOrder(milestoneId, clientId) {
  const settings = await getSettings();
  const currency = settings.currency || 'INR';
  const feePct = await getFeePercent();

  const ms = await queryOne(
    `SELECT m.*, c.client_id, c.freelancer_id, c.status AS contract_status, c.contract_number, c.title AS contract_title
       FROM milestones m JOIN contracts c ON c.id = m.contract_id WHERE m.id = ?`, [milestoneId]);
  if (!ms) throw ApiError.notFound('Milestone not found');
  if (ms.client_id !== clientId) throw ApiError.forbidden('Only the contract client can fund milestones');
  if (ms.contract_status !== 'active') throw ApiError.unprocessable('Milestones can only be funded on active contracts');
  if (ms.status !== 'pending') throw ApiError.conflict('This milestone has already been funded');

  const live = await queryOne("SELECT * FROM payments WHERE milestone_id = ? AND status <> 'failed'", [milestoneId]);
  if (live && live.status !== 'pending') throw ApiError.conflict('A payment for this milestone has already been completed');
  if (live && Number(live.amount) === Number(ms.amount)) {
    return orderPayload(live, ms);
  }
  if (live) {
    // Milestone amount changed since the order was created: void the stale order.
    await query("UPDATE payments SET status = 'failed', failure_reason = 'Superseded: milestone amount changed' WHERE id = ? AND status = 'pending'", [live.id]);
  }

  const amount = round2(ms.amount);
  const fee = round2((amount * feePct) / 100);
  const receipt = makeRef('RCPT');
  const order = await gateway.createOrder({ amount, currency, receipt, notes: { milestone_id: String(ms.id), contract: ms.contract_number } });
  try {
    const r = await query(
      `INSERT INTO payments (receipt_number, milestone_id, contract_id, client_id, freelancer_id, amount, platform_fee, freelancer_amount, currency, gateway, gateway_order_id, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`,
      [receipt, ms.id, ms.contract_id, ms.client_id, ms.freelancer_id, amount, fee, round2(amount - fee), currency, gateway.gatewayMode(), order.id],
    );
    const p = await queryOne('SELECT * FROM payments WHERE id = ?', [r.insertId]);
    return orderPayload(p, ms);
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') throw ApiError.conflict('A payment for this milestone is already in progress. Refresh and try again.');
    throw err;
  }
}

const orderPayload = (p, ms) => ({
  paymentId: p.id,
  receiptNumber: p.receipt_number,
  orderId: p.gateway_order_id,
  amount: Number(p.amount),
  amountSubunits: Math.round(Number(p.amount) * 100),
  platformFee: Number(p.platform_fee),
  freelancerAmount: Number(p.freelancer_amount),
  currency: p.currency,
  mode: p.gateway,
  keyId: gateway.publicKeyId(),
  description: `${ms.contract_title} - ${ms.title}`,
});

/** Steps 3-4: verify the checkout result on the server and move funds to "held". Idempotent. */
export async function verifyFunding({ orderId, paymentId, signature }, clientId) {
  const signatureOk = gateway.verifyPaymentSignature({ orderId, paymentId, signature });
  const pre = await queryOne('SELECT * FROM payments WHERE gateway_order_id = ?', [orderId]);
  if (!pre) throw ApiError.notFound('Payment order not found');
  if (clientId && pre.client_id !== clientId) throw ApiError.forbidden();
  if (['held', 'release_pending', 'released'].includes(pre.status) && pre.gateway_payment_id === paymentId) return { payment: pre, alreadyProcessed: true };

  if (!signatureOk) {
    await markFailed(orderId, 'Signature verification failed');
    throw ApiError.badRequest('Payment verification failed. You have not been charged for this milestone on our platform.');
  }
  // Ask the provider directly (Razorpay) that the payment is captured for this order and amount.
  const status = await gateway.fetchPaymentStatus(paymentId, { orderId, amount: Number(pre.amount) });
  if (!status.ok) {
    await markFailed(orderId, `Provider status: ${status.status || 'not captured'}`);
    throw ApiError.badRequest('The payment provider did not confirm this payment.');
  }
  return confirmCaptured(orderId, paymentId);
}

/** Shared by verify + webhook: mark held, fund milestone, write ledger. */
export async function confirmCaptured(orderId, paymentId) {
  return withTransaction(async (conn) => {
    const p = await queryOne('SELECT * FROM payments WHERE gateway_order_id = ? FOR UPDATE', [orderId], conn);
    if (!p) throw ApiError.notFound('Payment order not found');
    if (['held', 'release_pending', 'released', 'refunded'].includes(p.status)) return { payment: p, alreadyProcessed: true };
    if (!['pending', 'processing'].includes(p.status)) throw ApiError.conflict(`Payment is ${p.status}`);
    const ms = await queryOne('SELECT * FROM milestones WHERE id = ? FOR UPDATE', [p.milestone_id], conn);
    if (ms.status !== 'pending') throw ApiError.conflict('Milestone already funded');

    try {
      await query("UPDATE payments SET status = 'held', gateway_payment_id = ?, paid_at = NOW(), failure_reason = NULL WHERE id = ?", [paymentId, p.id], conn);
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') throw ApiError.conflict('This gateway payment has already been used');
      throw err;
    }
    await query("UPDATE milestones SET status = 'funded', funded_at = NOW() WHERE id = ?", [ms.id], conn);
    await txn(conn, { paymentId: p.id, userId: p.client_id, type: 'deposit', direction: 'debit', amount: p.amount, currency: p.currency, description: `Funded milestone "${ms.title}"` });
    await txn(conn, { paymentId: p.id, userId: null, type: 'escrow_hold', direction: 'credit', amount: p.amount, currency: p.currency, description: `Held for milestone "${ms.title}"` });
    const updated = await queryOne('SELECT * FROM payments WHERE id = ?', [p.id], conn);
    return { payment: updated, milestone: ms, alreadyProcessed: false };
  });
}

export async function markFailed(orderId, reason) {
  await query("UPDATE payments SET status = 'failed', failure_reason = ? WHERE gateway_order_id = ? AND status IN ('pending','processing')", [String(reason).slice(0, 255), orderId]);
  return queryOne('SELECT * FROM payments WHERE gateway_order_id = ?', [orderId]);
}

/** Step 5: release a held payment to the freelancer (inside the caller's transaction). */
export async function releaseMilestonePayment(milestoneId, conn) {
  const p = await queryOne("SELECT * FROM payments WHERE milestone_id = ? AND status IN ('held','release_pending') FOR UPDATE", [milestoneId], conn);
  if (!p) throw ApiError.unprocessable('No held payment found for this milestone');
  await query("UPDATE payments SET status = 'release_pending' WHERE id = ?", [p.id], conn);
  await txn(conn, { paymentId: p.id, userId: p.freelancer_id, type: 'release', direction: 'credit', amount: p.freelancer_amount, currency: p.currency, description: `Payment released (${p.receipt_number})` });
  if (Number(p.platform_fee) > 0) {
    await txn(conn, { paymentId: p.id, userId: null, type: 'platform_fee', direction: 'credit', amount: p.platform_fee, currency: p.currency, description: `Service fee (${p.receipt_number})` });
  }
  await query("UPDATE payments SET status = 'released', released_at = NOW() WHERE id = ?", [p.id], conn);
  await query("UPDATE milestones SET status = 'released', released_at = NOW() WHERE id = ?", [milestoneId], conn);
  return p;
}

/** Step 6: refund a held payment to the client. Calls the provider first, then records it atomically. */
export async function refundMilestonePayment(milestoneId, { initiatedBy, reason, disputeId = null }, outerConn) {
  const run = async (conn) => {
    const p = await queryOne("SELECT * FROM payments WHERE milestone_id = ? AND status IN ('held','release_pending') FOR UPDATE", [milestoneId], conn);
    if (!p) throw ApiError.unprocessable('No held payment found for this milestone');
    const existing = await queryOne('SELECT id FROM refunds WHERE payment_id = ?', [p.id], conn);
    if (existing) throw ApiError.conflict('This payment has already been refunded');
    const r = await gateway.refundPayment(p.gateway_payment_id, Number(p.amount));
    await query(
      `INSERT INTO refunds (payment_id, dispute_id, amount, reason, gateway_refund_id, status, initiated_by, processed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ${r.status === 'processed' ? 'NOW()' : 'NULL'})`,
      [p.id, disputeId, p.amount, String(reason).slice(0, 255), r.id, r.status, initiatedBy], conn,
    );
    await query("UPDATE payments SET status = 'refunded', refunded_at = NOW() WHERE id = ?", [p.id], conn);
    await query("UPDATE milestones SET status = 'refunded' WHERE id = ?", [milestoneId], conn);
    await txn(conn, { paymentId: p.id, userId: p.client_id, type: 'refund', direction: 'credit', amount: p.amount, currency: p.currency, description: `Refund (${p.receipt_number}): ${String(reason).slice(0, 150)}` });
    return p;
  };
  return outerConn ? run(outerConn) : withTransaction(run);
}
