import { Router } from 'express';
import { body, param } from 'express-validator';
import * as c from '../controllers/reviewController.js';
import { authenticate, authorize, ROLES } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';

const router = Router();
const star = (f) => body(f).isInt({ min: 1, max: 5 }).withMessage('Rate from 1 to 5').toInt();

router.get('/user/:id', validate([param('id').isInt({ min: 1 })]), h(c.userReviews));
router.get('/mine', authenticate, h(c.myReviews));
router.post('/', authenticate, authorize(ROLES.CLIENT, ROLES.FREELANCER), validate([
  body('contractId').isInt({ min: 1 }).withMessage('Invalid contract').toInt(),
  star('quality'), star('communication'), star('timeliness'), star('professionalism'),
  body('comment').optional().trim().isLength({ max: 2000 }).withMessage('Comment is too long (max 2000)'),
]), h(c.createReview));

export default router;
