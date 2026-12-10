import { Router } from 'express';
import { authenticate, authorize, ROLES } from '../../middleware/auth.js';
import { notImplemented } from '../../utils/notImplemented.js';

// contracts module - planned endpoints (handlers to be implemented)
const router = Router();

router.get('/', authenticate, notImplemented);
router.get('/:id', authenticate, notImplemented);
router.post('/:id/milestones', authenticate, authorize(ROLES.CLIENT), notImplemented);
router.post('/milestones/:milestoneId/submit', authenticate, authorize(ROLES.FREELANCER), notImplemented);
router.post('/milestones/:milestoneId/approve', authenticate, authorize(ROLES.CLIENT), notImplemented);
router.post('/milestones/:milestoneId/request-revision', authenticate, authorize(ROLES.CLIENT), notImplemented);
router.patch('/:id/status', authenticate, notImplemented); // complete / cancel
router.post('/:id/dispute', authenticate, notImplemented);

export default router;
