import { Router } from 'express';
import { query as q } from 'express-validator';
import * as c from '../controllers/reportController.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';

const router = Router();
router.use(authenticate);
const months = q('months').optional().isIn(['3', '6', '12', '24']).withMessage('months must be 3, 6, 12 or 24');
router.get('/', validate([months]), h(c.getReport));
router.get('/export', validate([months, q('format').optional().isIn(['csv', 'pdf'])]), h(c.exportReport));
export default router;
