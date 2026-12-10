import { Router } from 'express';
import { body, param, query as q } from 'express-validator';
import * as a from '../controllers/adminController.js';
import { authenticate, authorize, ROLES } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';

const router = Router();
router.use(authenticate, authorize(ROLES.ADMIN));
const id = param('id').isInt({ min: 1 }).withMessage('Invalid id');
const name = body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters');

router.get('/users', validate([q('sort').optional().isString().isLength({ max: 30 }), q('dir').optional({ values: 'falsy' }).isIn(['asc', 'desc']), q('role').optional({ values: 'falsy' }).isIn(['client', 'freelancer', 'admin']), q('status').optional({ values: 'falsy' }).isIn(['active', 'suspended'])]), h(a.listUsers));
const ids = body('ids').isArray({ min: 1, max: 200 }).withMessage('Select 1-200 items');
const sortQ = [q('sort').optional().isString().isLength({ max: 30 }), q('dir').optional({ values: 'falsy' }).isIn(['asc', 'desc'])];
router.patch('/users/bulk-status', validate([ids, body('status').isIn(['active', 'suspended']).withMessage('Invalid status'), body('reason').optional().trim().isLength({ max: 500 })]), h(a.bulkUserStatus));
router.get('/users/:id', validate([id]), h(a.getUser));
router.patch('/users/:id/status', validate([id, body('status').isIn(['active', 'suspended']).withMessage('Invalid status'), body('reason').optional().trim().isLength({ max: 500 })]), h(a.setUserStatus));

router.get('/verifications', validate([...sortQ, q('status').optional({ values: 'falsy' }).isIn(['pending', 'approved', 'rejected', 'all'])]), h(a.listVerifications));
router.patch('/verifications/:id', validate([id, body('decision').isIn(['approve', 'reject']), body('notes').optional().trim().isLength({ max: 500 })]), h(a.reviewVerification));

router.get('/categories', h(a.listCategories));
const catRules = [name, body('description').optional().trim().isLength({ max: 255 }), body('icon').optional().trim().isLength({ max: 50 }), body('isActive').optional().isBoolean()];
router.post('/categories', validate(catRules), h(a.saveCategory));
router.put('/categories/:id', validate([id, ...catRules]), h(a.saveCategory));
router.delete('/categories/:id', validate([id]), h(a.deleteCategory));

router.get('/skills', h(a.listSkills));
const skillRules = [name, body('categoryId').optional({ values: 'null' }).isInt({ min: 1 }), body('isActive').optional().isBoolean()];
router.post('/skills', validate(skillRules), h(a.saveSkill));
router.put('/skills/:id', validate([id, ...skillRules]), h(a.saveSkill));
router.delete('/skills/:id', validate([id]), h(a.deleteSkill));

router.get('/jobs', validate(sortQ), h(a.listJobs));
router.patch('/jobs/bulk-moderate', validate([ids, body('removed').isBoolean(), body('reason').optional().trim().isLength({ max: 500 })]), h(a.bulkModerateJobs));
router.get('/jobs/:id', validate([id]), h(a.getJob));
router.patch('/jobs/:id/moderate', validate([id, body('removed').isBoolean(), body('reason').optional().trim().isLength({ max: 500 })]), h(a.moderateJob));

router.get('/reviews', validate([...sortQ, q('maxRating').optional({ values: 'falsy' }).isFloat({ min: 1, max: 5 })]), h(a.listReviews));
router.patch('/reviews/bulk', validate([ids, body('hidden').isBoolean(), body('reason').optional().trim().isLength({ max: 255 })]), h(a.bulkModerateReviews));
router.patch('/reviews/:id', validate([id, body('hidden').isBoolean(), body('reason').optional().trim().isLength({ max: 255 })]), h(a.moderateReview));

router.get('/settings', h(a.getPlatformSettings));
router.put('/settings', validate([
  body('platform_fee_percent').optional().isFloat({ min: 0, max: 50 }).withMessage('Fee must be 0-50%'),
  body('min_job_budget').optional().isFloat({ min: 0, max: 10000000 }).withMessage('Invalid minimum budget'),
  body('max_proposals_per_day').optional().isInt({ min: 1, max: 500 }).withMessage('Must be 1-500'),
  body('currency').optional().isIn(['INR']).withMessage('Only INR is supported by the payment gateway setup'),
]), h(a.updatePlatformSettings));

router.get('/logs', validate([q('from').optional({ values: 'falsy' }).isISO8601(), q('to').optional({ values: 'falsy' }).isISO8601()]), h(a.listLogs));
export default router;
