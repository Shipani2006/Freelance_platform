import { Router } from 'express';
import { authenticate, authorize, ROLES } from '../../middleware/auth.js';
import { notImplemented } from '../../utils/notImplemented.js';

// jobs module - planned endpoints (handlers to be implemented)
const router = Router();

router.get('/', notImplemented); // search + filters: q, category, skills, budget, deadline
router.get('/mine', authenticate, authorize(ROLES.CLIENT), notImplemented);
router.get('/:id', notImplemented);
router.post('/', authenticate, authorize(ROLES.CLIENT), notImplemented);
router.put('/:id', authenticate, authorize(ROLES.CLIENT), notImplemented);
router.patch('/:id/status', authenticate, authorize(ROLES.CLIENT), notImplemented); // draft/open/paused/closed
router.delete('/:id', authenticate, authorize(ROLES.CLIENT, ROLES.ADMIN), notImplemented);

export default router;
