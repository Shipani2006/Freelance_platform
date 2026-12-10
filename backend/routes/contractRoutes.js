import { Router } from 'express';
import { body, param, query as q } from 'express-validator';
import * as c from '../controllers/contractController.js';
import { authenticate, authorize, ROLES } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { upload } from '../middleware/upload.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';

export const contractsRouter = Router();
export const milestonesRouter = Router();
contractsRouter.use(authenticate);
milestonesRouter.use(authenticate);

const idParam = param('id').isInt({ min: 1 }).withMessage('Invalid id');
const today = () => new Date().toISOString().slice(0, 10);
const milestoneRules = [
  body('title').trim().isLength({ min: 3, max: 200 }).withMessage('Title must be 3-200 characters'),
  body('description').optional({ values: 'falsy' }).trim().isLength({ max: 3000 }),
  body('deliverables').optional({ values: 'falsy' }).trim().isLength({ max: 3000 }),
  body('amount').isFloat({ min: 1, max: 10000000 }).withMessage('Enter a valid amount'),
  body('dueDate').optional({ values: 'falsy' }).isISO8601().withMessage('Invalid date')
    .custom((v) => v.slice(0, 10) >= today()).withMessage('Due date cannot be in the past'),
];

contractsRouter.get('/', validate([
  q('status').optional({ values: 'falsy' }).isIn(['pending', 'active', 'completed', 'cancelled', 'disputed']),
  q('sort').optional({ values: 'falsy' }).isIn(['recent', 'newest', 'oldest', 'amount_high', 'amount_low', 'due']),
  q('q').optional().isString().isLength({ max: 100 }),
]), h(c.listContracts));
contractsRouter.get('/:id', validate([idParam]), h(c.getContract));
contractsRouter.post('/:id/accept', authorize(ROLES.FREELANCER), validate([idParam]), h(c.acceptContract));
contractsRouter.post('/:id/decline', authorize(ROLES.FREELANCER, ROLES.CLIENT), validate([idParam, body('reason').optional().trim().isLength({ max: 500 })]), h(c.declineContract));
contractsRouter.post('/:id/complete', authorize(ROLES.CLIENT), validate([idParam]), h(c.completeContract));
contractsRouter.post('/:id/cancel', authorize(ROLES.CLIENT, ROLES.FREELANCER), validate([idParam, body('reason').optional().trim().isLength({ max: 500 })]), h(c.cancelContract));
contractsRouter.post('/:id/milestones', authorize(ROLES.CLIENT), validate([idParam, ...milestoneRules]), h(c.createMilestone));

milestonesRouter.put('/:id', authorize(ROLES.CLIENT), validate([idParam, ...milestoneRules]), h(c.updateMilestone));
milestonesRouter.delete('/:id', authorize(ROLES.CLIENT), validate([idParam]), h(c.deleteMilestone));
milestonesRouter.post('/:id/start', authorize(ROLES.FREELANCER), validate([idParam]), h(c.startMilestone));
milestonesRouter.post('/:id/submit', authorize(ROLES.FREELANCER), upload('submissions', { maxFiles: 10 }).array('files', 10),
  validate([idParam, body('notes').trim().isLength({ min: 10, max: 5000 }).withMessage('Describe what you delivered (10-5000 characters)')]), h(c.submitMilestone));
milestonesRouter.post('/:id/request-revision', authorize(ROLES.CLIENT),
  validate([idParam, body('feedback').trim().isLength({ min: 10, max: 3000 }).withMessage('Explain what needs to change (10-3000 characters)')]), h(c.requestRevision));
milestonesRouter.post('/:id/approve', authorize(ROLES.CLIENT), validate([idParam, body('feedback').optional().trim().isLength({ max: 3000 })]), h(c.approveMilestone));
milestonesRouter.post('/:id/cancel', authorize(ROLES.CLIENT), validate([idParam, body('reason').optional().trim().isLength({ max: 255 })]), h(c.cancelFundedMilestone));
