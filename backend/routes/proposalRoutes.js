import { Router } from 'express';
import { body, param } from 'express-validator';
import * as c from '../controllers/proposalController.js';
import { authenticate, authorize, ROLES } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { upload } from '../middleware/upload.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';

const router = Router();
router.use(authenticate);
const idParam = param('id').isInt({ min: 1 }).withMessage('Invalid proposal id');

const rules = [
  body('coverLetter').trim().isLength({ min: 50, max: 5000 }).withMessage('Cover letter must be 50-5000 characters'),
  body('bidAmount').isFloat({ min: 1, max: 10000000 }).withMessage('Enter a valid bid amount'),
  body('deliveryDays').isInt({ min: 1, max: 365 }).withMessage('Delivery time must be 1-365 days'),
  body('relevantExperience').optional({ values: 'falsy' }).trim().isLength({ max: 3000 }),
  body('additionalComments').optional({ values: 'falsy' }).trim().isLength({ max: 2000 }),
];

router.post('/', authorize(ROLES.FREELANCER), upload('proposals', { maxFiles: 5 }).array('attachments', 5),
  validate([body('jobId').isInt({ min: 1 }).withMessage('Invalid job'), ...rules]), h(c.submitProposal));
router.get('/mine', authorize(ROLES.FREELANCER), h(c.myProposals));
router.get('/job/:jobId', authorize(ROLES.CLIENT, ROLES.ADMIN), validate([param('jobId').isInt({ min: 1 })]), h(c.jobProposals));
router.get('/:id', validate([idParam]), h(c.getProposal));
router.put('/:id', authorize(ROLES.FREELANCER), validate([idParam, ...rules]), h(c.updateProposal));
router.patch('/:id/withdraw', authorize(ROLES.FREELANCER), validate([idParam]), h(c.withdrawProposal));
router.patch('/:id/shortlist', authorize(ROLES.CLIENT), validate([idParam]), h(c.shortlistProposal));
router.patch('/:id/reject', authorize(ROLES.CLIENT), validate([idParam]), h(c.rejectProposal));
router.patch('/:id/unshortlist', authorize(ROLES.CLIENT), validate([idParam]), h(c.unshortlistProposal));
router.post('/:id/accept', authorize(ROLES.CLIENT), validate([
  idParam,
  body('startDate').optional({ values: 'falsy' }).isISO8601(),
  body('expectedEndDate').optional({ values: 'falsy' }).isISO8601()
    .custom((v, { req }) => !req.body.startDate || v >= req.body.startDate).withMessage('End date must be after start date'),
  body('terms').optional({ values: 'falsy' }).trim().isLength({ max: 5000 }),
]), h(c.acceptProposal));

export default router;
