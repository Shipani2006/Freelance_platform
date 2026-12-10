import { Router } from 'express';
import { body } from 'express-validator';
import * as c from '../controllers/authController.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';

const router = Router();
router.use(authLimiter);

const strongPassword = (field) => body(field)
  .isLength({ min: 8, max: 72 }).withMessage('Password must be 8-72 characters')
  .matches(/[A-Za-z]/).withMessage('Password must contain a letter')
  .matches(/\d/).withMessage('Password must contain a number');

router.post('/register', validate([
  body('fullName').trim().isLength({ min: 2, max: 120 }).withMessage('Full name must be 2-120 characters'),
  body('email').trim().isEmail().withMessage('Enter a valid email').normalizeEmail({ gmail_remove_dots: false }),
  strongPassword('password'),
  body('confirmPassword').custom((v, { req }) => v === req.body.password).withMessage('Passwords do not match'),
  body('role').isIn(['client', 'freelancer']).withMessage('Role must be client or freelancer'),
]), h(c.register));

router.post('/login', validate([
  body('email').trim().isEmail().withMessage('Enter a valid email').normalizeEmail({ gmail_remove_dots: false }),
  body('password').notEmpty().withMessage('Password is required'),
]), h(c.login));

router.post('/logout', authenticate, h(c.logout));
router.get('/me', authenticate, h(c.me));
router.post('/verify-email', validate([body('token').isHexadecimal().isLength({ min: 64, max: 64 }).withMessage('Invalid token')]), h(c.verifyEmail));
router.post('/resend-verification', authenticate, h(c.resendVerification));
router.post('/forgot-password', validate([body('email').trim().isEmail().withMessage('Enter a valid email').normalizeEmail({ gmail_remove_dots: false })]), h(c.forgotPassword));
router.post('/reset-password', validate([
  body('token').isHexadecimal().isLength({ min: 64, max: 64 }).withMessage('Invalid token'),
  strongPassword('password'),
  body('confirmPassword').custom((v, { req }) => v === req.body.password).withMessage('Passwords do not match'),
]), h(c.resetPassword));
router.post('/change-password', authenticate, validate([
  body('currentPassword').notEmpty().withMessage('Current password is required'),
  strongPassword('newPassword'),
]), h(c.changePassword));

export default router;
