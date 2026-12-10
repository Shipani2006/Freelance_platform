import { Router } from 'express';
import { body, param } from 'express-validator';
import * as c from '../controllers/disputeController.js';
import { authenticate, authorize, ROLES } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { upload } from '../middleware/upload.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';

const router = Router();
router.use(authenticate);
const id = param('id').isInt({ min: 1 }).withMessage('Invalid dispute id');
const files = upload('disputes', { maxFiles: 5 }).array('files', 5);

router.get('/', h(c.listDisputes));
router.post('/', authorize(ROLES.CLIENT, ROLES.FREELANCER), files, validate([
  body('contractId').isInt({ min: 1 }).withMessage('Choose a contract'),
  body('milestoneId').optional({ values: 'falsy' }).isInt({ min: 1 }),
  body('reason').trim().isLength({ min: 5, max: 150 }).withMessage('Reason must be 5-150 characters'),
  body('description').trim().isLength({ min: 30, max: 5000 }).withMessage('Describe the problem in 30-5000 characters'),
]), h(c.createDispute));
router.get('/:id', validate([id]), h(c.getDispute));
router.post('/:id/evidence', files, validate([id, body('description').optional().trim().isLength({ max: 5000 })]), h(c.addDisputeEvidence));
router.patch('/:id/status', authorize(ROLES.ADMIN), validate([id, body('status').isIn(['under_review', 'awaiting_response']), body('note').optional().trim().isLength({ max: 2000 })]), h(c.updateStatus));
router.post('/:id/resolve', authorize(ROLES.ADMIN), validate([id,
  body('resolution').isIn(['release_to_freelancer', 'refund_to_client', 'no_action']).withMessage('Choose a resolution'),
  body('notes').trim().isLength({ min: 10, max: 3000 }).withMessage('Explain the decision (10-3000 characters)'),
]), h(c.resolveDispute));
router.post('/:id/reject', authorize(ROLES.ADMIN), validate([id, body('notes').trim().isLength({ min: 10, max: 3000 }).withMessage('Explain the decision (10-3000 characters)')]), h(c.resolveDispute));
export default router;
