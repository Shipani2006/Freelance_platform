import { Router } from 'express';
import { body } from 'express-validator';
import { query } from '../config/db.js';
import { env } from '../config/env.js';
import { validate } from '../middleware/validate.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';
import { ok } from '../utils/response.js';
import { sendEmail } from '../services/emailService.js';
import { notify } from '../services/notificationService.js';
import { logActivity } from '../services/activityService.js';
import { getSettings } from '../services/settingsService.js';

const router = Router();

/** Public, non-sensitive platform terms shown on the About/Contact pages (whitelisted keys only). */
router.get('/info', h(async (_req, res) => {
  const s = await getSettings();
  ok(res, {
    platformFeePercent: Number(s.platform_fee_percent),
    currency: s.currency,
    minJobBudget: Number(s.min_job_budget),
    maxProposalsPerDay: Number(s.max_proposals_per_day),
  });
}));

router.post('/', authLimiter, validate([
  body('name').trim().isLength({ min: 2, max: 120 }).withMessage('Enter your name'),
  body('email').trim().isEmail().withMessage('Enter a valid email'),
  body('subject').trim().isLength({ min: 3, max: 150 }).withMessage('Enter a subject'),
  body('message').trim().isLength({ min: 10, max: 5000 }).withMessage('Message must be 10-5000 characters'),
]), h(async (req, res) => {
  const { name, email, subject, message } = req.body;
  await sendEmail({ to: env.adminEmail, subject: `[Contact] ${subject}`, title: `Message from ${name}`, text: `From: ${name} <${email}>\n\n${message}` });
  const admins = await query("SELECT id FROM users WHERE role = 'admin' AND status = 'active'");
  admins.forEach((a) => notify(a.id, { type: 'contact_message', title: `Contact form: ${subject.slice(0, 120)}`, message: `${name} (${email}): ${message.slice(0, 300)}` }));
  logActivity({ action: 'contact.message', details: { name, email, subject }, ip: req.ip });
  ok(res, null, 'Message sent');
}));

export default router;
