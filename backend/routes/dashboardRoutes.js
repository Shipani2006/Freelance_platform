import { Router } from 'express';
import { getDashboard, publicStats } from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';

const router = Router();
router.get('/public', h(publicStats));
router.get('/', authenticate, h(getDashboard));
export default router;
