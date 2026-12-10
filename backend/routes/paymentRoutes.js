import { Router } from 'express';
import { body, param, query as q } from 'express-validator';
import * as c from '../controllers/paymentController.js';
import { authenticate, authorize, ROLES } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';

const router = Router();
const idParam = param('id').isInt({ min: 1 }).withMessage('Invalid payment id');
const orderId = body('orderId').isString().trim().isLength({ min: 5, max: 100 }).withMessage('Invalid order id');

// Provider webhook: no user auth, HMAC signature verified in the controller.
router.post('/webhook', h(c.webhook));

router.use(authenticate);
router.get('/config', h(c.getConfig));
router.get('/transactions', validate([q('type').optional({ values: 'falsy' }).isIn(['deposit', 'escrow_hold', 'release', 'platform_fee', 'refund'])]), h(c.listTransactions));
router.post('/orders', authorize(ROLES.CLIENT), validate([body('milestoneId').isInt({ min: 1 }).withMessage('Invalid milestone')]), h(c.createOrder));
router.post('/verify', authorize(ROLES.CLIENT), validate([
  orderId,
  body('paymentId').isString().trim().isLength({ min: 5, max: 100 }).withMessage('Invalid payment id'),
  body('signature').isString().trim().isLength({ min: 10, max: 200 }).withMessage('Invalid signature'),
]), h(c.verify));
router.post('/failed', authorize(ROLES.CLIENT), validate([orderId, body('reason').optional().trim().isLength({ max: 255 })]), h(c.reportFailure));
router.post('/simulate-checkout', authorize(ROLES.CLIENT), validate([orderId, body('outcome').optional().isIn(['success', 'fail'])]), h(c.simulateCheckout));
router.get('/', validate([
  q('status').optional({ values: 'falsy' }).isIn(['pending', 'processing', 'successful', 'held', 'release_pending', 'released', 'failed', 'refunded']),
  q('gateway').optional({ values: 'falsy' }).isIn(['razorpay', 'simulated']),
  q('from').optional({ values: 'falsy' }).isISO8601(), q('to').optional({ values: 'falsy' }).isISO8601(),
  q('contractId').optional({ values: 'falsy' }).isInt({ min: 1 }),
  q('format').optional({ values: 'falsy' }).isIn(['csv']),
]), h(c.listPayments));
router.get('/:id', validate([idParam]), h(c.getPayment));
router.get('/:id/receipt', validate([idParam]), h(c.receipt));

export default router;
