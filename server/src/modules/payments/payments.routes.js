import { Router } from 'express';
import { authenticate, authorize, ROLES } from '../../middleware/auth.js';
import { notImplemented } from '../../utils/notImplemented.js';

// payments module - planned endpoints (handlers to be implemented)
const router = Router();

router.post('/milestones/:milestoneId/fund', authenticate, authorize(ROLES.CLIENT), notImplemented); // into escrow
router.post('/milestones/:milestoneId/release', authenticate, authorize(ROLES.CLIENT), notImplemented);
router.post('/milestones/:milestoneId/refund', authenticate, authorize(ROLES.ADMIN), notImplemented);
router.get('/transactions', authenticate, notImplemented);

export default router;
