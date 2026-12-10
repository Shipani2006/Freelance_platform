import PDFDocument from 'pdfkit';
import { query, queryOne } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created } from '../utils/response.js';
import { getPagination, pageMeta } from '../utils/pagination.js';
import { toCsv } from '../utils/csv.js';
import { logActivity, logReq } from '../services/activityService.js';
import { notify } from '../services/notificationService.js';
import { getSettings, getFeePercent } from '../services/settingsService.js';
import * as gateway from '../services/paymentGateway.js';
import { confirmCaptured, createFundingOrder, markFailed, verifyFunding } from '../services/escrowService.js';

const scope = (user, alias = 'p') => {
  if (user.role === 'client') return [`${alias}.client_id = ?`, [user.id]];
  if (user.role === 'freelancer') return [`${alias}.freelancer_id = ?`, [user.id]];
  return ['1=1', []];
};

async function afterFunded(payment, req) {
  const ms = await queryOne('SELECT m.title, c.id AS contract_id, c.title AS contract_title FROM milestones m JOIN contracts c ON c.id = m.contract_id WHERE m.id = ?', [payment.milestone_id]);
  logActivity({ userId: req?.user?.id || payment.client_id, action: 'payment.held', entityType: 'contract', entityId: ms.contract_id, details: { paymentId: payment.id, milestoneId: payment.milestone_id, amount: Number(payment.amount), receipt: payment.receipt_number }, ip: req?.ip });
  notify(payment.freelancer_id, { type: 'milestone_funded', title: 'Milestone funded', message: `"${ms.title}" has been funded (${payment.currency} ${Number(payment.amount).toFixed(2)} held). You can start working.`, url: `/contracts/${ms.contract_id}`, email: true });
  notify(payment.client_id, { type: 'payment_successful', title: 'Payment successful', message: `Payment ${payment.receipt_number} for "${ms.title}" was verified and is held until you approve the work.`, url: `/payments` });
}

export async function getConfig(_req, res) {
  const s = await getSettings();
  ok(res, { mode: gateway.gatewayMode(), keyId: gateway.publicKeyId(), currency: s.currency || 'INR', feePercent: await getFeePercent() });
}

/** Step 1: client creates an order for a milestone. */
export async function createOrder(req, res) {
  const order = await createFundingOrder(Number(req.body.milestoneId), req.user.id);
  logReq(req, 'payment.order_created', 'payment', order.paymentId, { milestoneId: Number(req.body.milestoneId), orderId: order.orderId });
  created(res, order, 'Payment order created');
}

/** Steps 3-4: verify the checkout result server-side. */
export async function verify(req, res) {
  const { orderId, paymentId, signature } = req.body;
  try {
    const result = await verifyFunding({ orderId, paymentId, signature }, req.user.id);
    if (!result.alreadyProcessed) await afterFunded(result.payment, req);
    ok(res, { paymentId: result.payment.id, status: result.payment.status, receiptNumber: result.payment.receipt_number }, result.alreadyProcessed ? 'Payment already verified' : 'Payment verified - funds are held for this milestone');
  } catch (err) {
    const p = await queryOne('SELECT id, client_id, receipt_number FROM payments WHERE gateway_order_id = ?', [orderId]);
    if (p && p.client_id === req.user.id) {
      logReq(req, 'payment.failed', 'payment', p.id, { reason: err.message });
      notify(p.client_id, { type: 'payment_failed', title: 'Payment failed', message: `Payment ${p.receipt_number} could not be verified. No funds were held.`, url: '/payments' });
    }
    throw err;
  }
}

/** Browser reports a cancelled/failed checkout (does NOT mark anything successful). */
export async function reportFailure(req, res) {
  const p = await queryOne('SELECT * FROM payments WHERE gateway_order_id = ?', [req.body.orderId]);
  if (!p) throw ApiError.notFound('Payment order not found');
  if (p.client_id !== req.user.id) throw ApiError.forbidden();
  const updated = await markFailed(p.gateway_order_id, req.body.reason || 'Checkout cancelled or failed');
  logReq(req, 'payment.failed', 'payment', p.id, { reason: req.body.reason || 'checkout failed' });
  ok(res, { status: updated.status }, 'Payment marked as failed');
}

/**
 * SIMULATED gateway only (no Razorpay keys configured): the backend plays the provider's checkout and
 * returns a signed result which the client must still send to /verify - the same path as Razorpay.
 */
export async function simulateCheckout(req, res) {
  if (gateway.gatewayMode() !== 'simulated') throw ApiError.notFound('Simulated checkout is disabled');
  const p = await queryOne('SELECT * FROM payments WHERE gateway_order_id = ?', [req.body.orderId]);
  if (!p) throw ApiError.notFound('Payment order not found');
  if (p.client_id !== req.user.id) throw ApiError.forbidden();
  if (p.status !== 'pending') throw ApiError.conflict(`Payment is already ${p.status}`);
  if (req.body.outcome === 'fail') {
    await markFailed(p.gateway_order_id, 'Simulated card declined');
    logReq(req, 'payment.failed', 'payment', p.id, { reason: 'simulated decline' });
    throw ApiError.badRequest('Simulated payment declined by the test gateway');
  }
  ok(res, gateway.simulateCheckout(p.gateway_order_id), 'Simulated checkout completed - verify it on the server');
}

/** Razorpay webhook (signed). Mounted without auth; signature over the raw body is mandatory. */
export async function webhook(req, res) {
  const sig = req.get('x-razorpay-signature');
  if (!gateway.verifyWebhookSignature(req.rawBody, sig)) throw ApiError.badRequest('Invalid webhook signature');
  const { event, payload } = req.body || {};
  const pay = payload?.payment?.entity;
  try {
    if (event === 'payment.captured' && pay?.order_id) {
      const p = await queryOne('SELECT * FROM payments WHERE gateway_order_id = ?', [pay.order_id]);
      if (p && Number(pay.amount) === Math.round(Number(p.amount) * 100)) {
        const r = await confirmCaptured(pay.order_id, pay.id);
        if (!r.alreadyProcessed) await afterFunded(r.payment);
      }
    } else if (event === 'payment.failed' && pay?.order_id) {
      await markFailed(pay.order_id, pay.error_description || 'Payment failed at provider');
    } else if (event === 'refund.processed') {
      const rf = payload?.refund?.entity;
      if (rf?.id) await query("UPDATE refunds SET status = 'processed', processed_at = NOW() WHERE gateway_refund_id = ?", [rf.id]);
    }
    logActivity({ action: `webhook.${event}`, entityType: 'payment', details: { orderId: pay?.order_id || null } });
  } catch (err) {
    console.error('[webhook]', err.message);
  }
  ok(res, null, 'Webhook received');
}

// ---------------------------------------------------------------- history
export async function listPayments(req, res) {
  const pg = getPagination(req.query, 10, 100);
  const [cond, params] = scope(req.user);
  const where = [cond];
  if (req.query.status) { where.push('p.status = ?'); params.push(req.query.status); }
  if (req.query.contractId) { where.push('p.contract_id = ?'); params.push(Number(req.query.contractId)); }
  if (req.query.from) { where.push('p.created_at >= ?'); params.push(req.query.from); }
  if (req.query.to) { where.push('p.created_at < DATE_ADD(?, INTERVAL 1 DAY)'); params.push(req.query.to); }
  if (req.query.gateway) { where.push('p.gateway = ?'); params.push(req.query.gateway); }
  if (req.query.q) {
    where.push('(p.receipt_number LIKE ? OR c.title LIKE ? OR m.title LIKE ? OR cu.full_name LIKE ? OR fu.full_name LIKE ?)');
    params.push(...Array(5).fill(`%${req.query.q}%`));
  }
  const w = `WHERE ${where.join(' AND ')}`;
  const base = `FROM payments p JOIN milestones m ON m.id = p.milestone_id JOIN contracts c ON c.id = p.contract_id
                JOIN users cu ON cu.id = p.client_id JOIN users fu ON fu.id = p.freelancer_id ${w}`;
  if (req.query.format === 'csv') {
    const all = await query(
      `SELECT p.receipt_number, p.created_at, p.paid_at, p.released_at, p.refunded_at, c.contract_number, c.title AS contract, m.title AS milestone,
              cu.full_name AS client, fu.full_name AS freelancer, p.amount, p.platform_fee, p.freelancer_amount, p.currency, p.gateway, p.status, p.failure_reason
         ${base} ORDER BY p.created_at DESC LIMIT 5000`, params);
    logReq(req, 'payment.exported', 'payment', null, { rows: all.length });
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="payments-${new Date().toISOString().slice(0, 10)}.csv"`);
    return res.send(toCsv(all));
  }
  const [{ total }] = await query(`SELECT COUNT(*) AS total ${base}`, params);
  const rows = await query(
    `SELECT p.id, p.receipt_number, p.amount, p.platform_fee, p.freelancer_amount, p.currency, p.gateway, p.gateway_order_id, p.gateway_payment_id,
            p.status, p.failure_reason, p.paid_at, p.released_at, p.refunded_at, p.created_at,
            m.id AS milestone_id, m.title AS milestone_title, c.id AS contract_id, c.title AS contract_title, c.contract_number,
            cu.full_name AS client_name, fu.full_name AS freelancer_name
       ${base} ORDER BY p.created_at DESC LIMIT ? OFFSET ?`, [...params, pg.limit, pg.offset]);

  const [sc, sp] = scope(req.user);
  const summary = await queryOne(
    `SELECT COALESCE(SUM(CASE WHEN status IN ('held','release_pending','released','refunded') THEN amount END),0) AS total_paid,
            COALESCE(SUM(CASE WHEN status IN ('held','release_pending') THEN amount END),0) AS held,
            COALESCE(SUM(CASE WHEN status IN ('held','release_pending') THEN freelancer_amount END),0) AS held_net,
            COALESCE(SUM(CASE WHEN status = 'pending' THEN amount END),0) AS pending_checkout,
            COALESCE(SUM(CASE WHEN status = 'released' THEN amount END),0) AS released_gross,
            COALESCE(SUM(CASE WHEN status = 'released' THEN freelancer_amount END),0) AS released_net,
            COALESCE(SUM(CASE WHEN status = 'released' THEN platform_fee END),0) AS fees,
            COALESCE(SUM(CASE WHEN status = 'refunded' THEN amount END),0) AS refunded,
            SUM(status = 'failed') AS failed_count
       FROM payments p WHERE ${sc}`, sp);
  const statusRows = await query(`SELECT p.status, COUNT(*) AS n FROM payments p WHERE ${sc} GROUP BY p.status`, sp);
  const counts = { all: 0 };
  statusRows.forEach((r) => { counts[r.status] = Number(r.n); counts.all += Number(r.n); });
  return ok(res, rows, 'OK', { ...pageMeta(pg, total), summary, counts });
}

async function loadPayment(id, user) {
  const p = await queryOne(
    `SELECT p.*, m.title AS milestone_title, c.title AS contract_title, c.contract_number,
            cu.full_name AS client_name, cu.email AS client_email, fu.full_name AS freelancer_name, fu.email AS freelancer_email,
            r.amount AS refund_amount, r.reason AS refund_reason, r.status AS refund_status, r.gateway_refund_id
       FROM payments p JOIN milestones m ON m.id = p.milestone_id JOIN contracts c ON c.id = p.contract_id
       JOIN users cu ON cu.id = p.client_id JOIN users fu ON fu.id = p.freelancer_id
       LEFT JOIN refunds r ON r.payment_id = p.id WHERE p.id = ?`, [id]);
  if (!p) throw ApiError.notFound('Payment not found');
  if (user.role !== 'admin' && p.client_id !== user.id && p.freelancer_id !== user.id) throw ApiError.forbidden();
  return p;
}

export async function getPayment(req, res) {
  const p = await loadPayment(req.params.id, req.user);
  const ledger = await query('SELECT transaction_ref, user_id, type, direction, amount, currency, status, description, created_at FROM transactions WHERE payment_id = ? ORDER BY id', [p.id]);
  ok(res, { ...p, ledger: req.user.role === 'admin' ? ledger : ledger.filter((t) => t.user_id === req.user.id) });
}

/** PDF receipt (only for payments that were actually verified). */
export async function receipt(req, res) {
  const p = await loadPayment(req.params.id, req.user);
  if (['pending', 'processing', 'failed'].includes(p.status)) throw ApiError.unprocessable('Receipts are available for verified payments only');
  const doc = new PDFDocument({ size: 'A4', margin: 50 });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${p.receipt_number}.pdf"`);
  doc.pipe(res);
  const money = (n) => `${p.currency} ${Number(n).toFixed(2)}`;
  doc.fillColor('#0f2744').fontSize(22).text('FreelanceHub', { continued: true }).fillColor('#16a34a').text('  Payment Receipt');
  doc.moveDown(0.3).fillColor('#64748b').fontSize(9).text(p.gateway === 'simulated' ? 'TEST / SIMULATED PAYMENT - no real money was transferred.' : 'Razorpay test-mode payment.');
  doc.moveDown();
  const row = (k, v) => { doc.fillColor('#64748b').fontSize(10).text(k, 50, doc.y, { continued: true, width: 160 }).fillColor('#0f172a').text(`   ${v ?? '-'}`); };
  row('Receipt number', p.receipt_number);
  row('Status', p.status.replace('_', ' ').toUpperCase());
  row('Date paid', p.paid_at);
  row('Contract', `${p.contract_number} - ${p.contract_title}`);
  row('Milestone', p.milestone_title);
  row('Client', `${p.client_name} <${p.client_email}>`);
  row('Freelancer', `${p.freelancer_name} <${p.freelancer_email}>`);
  row('Gateway', p.gateway);
  row('Order ID', p.gateway_order_id);
  row('Payment ID', p.gateway_payment_id);
  doc.moveDown();
  doc.moveTo(50, doc.y).lineTo(545, doc.y).strokeColor('#e2e8f0').stroke().moveDown(0.5);
  row('Milestone amount', money(p.amount));
  row('Platform service fee', money(p.platform_fee));
  row('Freelancer receives', money(p.freelancer_amount));
  if (p.released_at) row('Released on', p.released_at);
  if (p.refund_amount) row('Refunded', `${money(p.refund_amount)} (${p.refund_reason})`);
  doc.moveDown(2).fillColor('#94a3b8').fontSize(8)
    .text('Funds are held in an escrow-style platform ledger until the client approves the milestone. This is not a regulated escrow service.', { width: 495 });
  doc.end();
  logReq(req, 'payment.receipt_downloaded', 'payment', p.id, {});
}

/** Ledger entries for the current user (admin: all, including platform account). */
export async function listTransactions(req, res) {
  const pg = getPagination(req.query, 15, 100);
  const where = [];
  const params = [];
  if (req.user.role !== 'admin') { where.push('t.user_id = ?'); params.push(req.user.id); }
  else if (req.query.account === 'platform') where.push('t.user_id IS NULL');
  if (req.query.type) { where.push('t.type = ?'); params.push(req.query.type); }
  const w = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM transactions t ${w}`, params);
  const rows = await query(
    `SELECT t.id, t.transaction_ref, t.type, t.direction, t.amount, t.currency, t.status, t.description, t.created_at, t.payment_id,
            p.receipt_number, u.full_name AS account_name
       FROM transactions t LEFT JOIN payments p ON p.id = t.payment_id LEFT JOIN users u ON u.id = t.user_id
       ${w} ORDER BY t.created_at DESC, t.id DESC LIMIT ? OFFSET ?`, [...params, pg.limit, pg.offset]);
  if (req.query.format === 'csv') {
    const all = await query(
      `SELECT t.transaction_ref, t.created_at, t.type, t.direction, t.amount, t.currency, t.status, t.description, p.receipt_number
         FROM transactions t LEFT JOIN payments p ON p.id = t.payment_id ${w} ORDER BY t.created_at DESC LIMIT 5000`, params);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="transactions.csv"');
    return res.send(toCsv(all));
  }
  ok(res, rows, 'OK', pageMeta(pg, total));
}
