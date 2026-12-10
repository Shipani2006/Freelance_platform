import { Router } from 'express';
import { authenticate, authorize, ROLES } from '../../middleware/auth.js';
import { notImplemented } from '../../utils/notImplemented.js';

// reports module - planned endpoints (handlers to be implemented)
const router = Router();

router.get('/earnings', authenticate, authorize(ROLES.FREELANCER), notImplemented);
router.get('/spending', authenticate, authorize(ROLES.CLIENT), notImplemented);
router.get('/transactions', authenticate, notImplemented); // ?from&to&format=csv|pdf
router.get('/insights', authenticate, authorize(ROLES.ADMIN), notImplemented); // skill demand, job stats

export default router;
