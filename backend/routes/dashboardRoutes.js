import { Router } from 'express';
import { getBadges, getCounts, getDashboard, publicStats } from '../controllers/dashboardController.js';
import { authenticate } from '../middleware/auth.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';

const router = Router();
router.get('/public', h(publicStats));
// Role is taken from the verified token (req.user); each handler scopes its queries to that user/role.
router.get('/', authenticate, h(getDashboard));
router.get('/counts', authenticate, h(getCounts));
router.get('/badges', authenticate, h(getBadges));
export default router;
