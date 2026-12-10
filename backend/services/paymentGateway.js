/**
 * Payment gateway adapter.
 *
 *  - razorpay  : Razorpay TEST mode (used when RAZORPAY_KEY_ID + RAZORPAY_KEY_SECRET are set).
 *  - simulated : built-in stand-in for development/demo. The BACKEND plays the provider: it issues the order,
 *                "captures" the payment and signs the result with a server-only secret, so the exact same
 *                HMAC verification path runs as with Razorpay. No real money moves. Clearly labelled in the UI.
 *
 * Neither mode is a regulated escrow service: "held" funds are tracked in the platform ledger.
 */
import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { env } from '../config/env.js';

const useRazorpay = Boolean(env.razorpay.keyId && env.razorpay.keySecret);
const razorpay = useRazorpay ? new Razorpay({ key_id: env.razorpay.keyId, key_secret: env.razorpay.keySecret }) : null;

// Server-only secret for the simulated provider (never sent to the browser).
const SIM_SECRET = crypto.createHash('sha256').update(`simulated-gateway:${env.jwt.secret}`).digest('hex');

export const gatewayMode = () => (useRazorpay ? 'razorpay' : 'simulated');
export const publicKeyId = () => (useRazorpay ? env.razorpay.keyId : null);

const hmac = (secret, data) => crypto.createHmac('sha256', secret).update(data).digest('hex');

function safeEqual(a, b) {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
}

/** Create a gateway order. amount in rupees (converted to paise). */
export async function createOrder({ amount, currency, receipt, notes }) {
  if (useRazorpay) {
    const order = await razorpay.orders.create({ amount: Math.round(amount * 100), currency, receipt, notes });
    return { id: order.id, amount: order.amount, currency: order.currency };
  }
  return { id: `order_sim_${crypto.randomBytes(8).toString('hex')}`, amount: Math.round(amount * 100), currency };
}

/** Verify a checkout result: HMAC_SHA256(order_id|payment_id) with the gateway secret. */
export function verifyPaymentSignature({ orderId, paymentId, signature }) {
  const secret = useRazorpay ? env.razorpay.keySecret : SIM_SECRET;
  return safeEqual(hmac(secret, `${orderId}|${paymentId}`), signature);
}

/** Simulated provider checkout: returns what Razorpay Checkout would return to the browser. */
export function simulateCheckout(orderId) {
  if (useRazorpay) throw new Error('Simulated checkout is disabled when Razorpay keys are configured');
  const paymentId = `pay_sim_${crypto.randomBytes(8).toString('hex')}`;
  return { orderId, paymentId, signature: hmac(SIM_SECRET, `${orderId}|${paymentId}`) };
}

/** Ask the provider whether the payment is really captured/authorized for this order and amount. */
export async function fetchPaymentStatus(paymentId, { orderId, amount }) {
  if (!useRazorpay) return { ok: true, method: 'simulated' };
  const p = await razorpay.payments.fetch(paymentId);
  const ok = p.order_id === orderId && Number(p.amount) === Math.round(amount * 100) && ['captured', 'authorized'].includes(p.status);
  if (ok && p.status === 'authorized') {
    await razorpay.payments.capture(paymentId, p.amount, p.currency);
  }
  return { ok, method: p.method, status: p.status };
}

/** Refund a captured payment. */
export async function refundPayment(paymentId, amount) {
  if (useRazorpay) {
    const r = await razorpay.payments.refund(paymentId, { amount: Math.round(amount * 100) });
    return { id: r.id, status: r.status === 'processed' ? 'processed' : 'pending' };
  }
  return { id: `rfnd_sim_${crypto.randomBytes(8).toString('hex')}`, status: 'processed' };
}

/** Verify a Razorpay webhook (X-Razorpay-Signature over the raw request body). */
export function verifyWebhookSignature(rawBody, signature) {
  if (!env.razorpay.webhookSecret || !rawBody) return false;
  return safeEqual(hmac(env.razorpay.webhookSecret, rawBody), signature);
}
