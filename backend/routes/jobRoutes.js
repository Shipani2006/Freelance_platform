import { Router } from 'express';
import { body, param } from 'express-validator';
import * as c from '../controllers/jobController.js';
import { authenticate, authorize, optionalAuth, ROLES } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { upload } from '../middleware/upload.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';

const router = Router();
const idParam = param('id').isInt({ min: 1 }).withMessage('Invalid job id');

const jobRules = [
  body('title').trim().isLength({ min: 10, max: 200 }).withMessage('Title must be 10-200 characters'),
  body('description').trim().isLength({ min: 50, max: 10000 }).withMessage('Description must be at least 50 characters'),
  body('categoryId').isInt({ min: 1 }).withMessage('Choose a category'),
  body('experienceLevel').isIn(['entry', 'intermediate', 'expert']).withMessage('Choose an experience level'),
  body('budgetType').isIn(['fixed', 'hourly']).withMessage('Choose fixed price or hourly'),
  body('budgetMin').isFloat({ min: 1 }).withMessage('Minimum budget must be positive'),
  body('budgetMax').isFloat({ min: 1 }).withMessage('Maximum budget must be positive')
    .custom((v, { req }) => Number(v) >= Number(req.body.budgetMin)).withMessage('Maximum budget must be ≥ minimum budget'),
  body('deadline').optional({ values: 'falsy' }).isISO8601().withMessage('Invalid deadline')
    .custom((v) => new Date(v) >= new Date(new Date().toDateString())).withMessage('Deadline cannot be in the past'),
  body('deliveryDays').optional({ values: 'falsy' }).isInt({ min: 1, max: 365 }).withMessage('Delivery time must be 1-365 days'),
  body('additionalRequirements').optional({ values: 'falsy' }).trim().isLength({ max: 3000 }),
];
const files = upload('jobs', { maxFiles: 5 }).array('attachments', 5);

router.get('/', h(c.searchJobs));
router.get('/mine', authenticate, authorize(ROLES.CLIENT), h(c.myJobs));
router.get('/:id', optionalAuth, validate([idParam]), h(c.getJob));
router.post('/', authenticate, authorize(ROLES.CLIENT), files, validate(jobRules), h(c.createJob));
router.put('/:id', authenticate, authorize(ROLES.CLIENT, ROLES.ADMIN), files, validate([idParam, ...jobRules]), h(c.updateJob));
router.patch('/:id/status', authenticate, authorize(ROLES.CLIENT, ROLES.ADMIN), validate([
  idParam, body('status').isIn(['open', 'paused', 'closed', 'cancelled']).withMessage('Invalid status'),
]), h(c.changeStatus));
router.delete('/:id', authenticate, authorize(ROLES.CLIENT, ROLES.ADMIN), validate([idParam]), h(c.deleteJob));

export default router;
