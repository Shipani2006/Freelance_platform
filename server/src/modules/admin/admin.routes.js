import { Router } from 'express';
import { authenticate, authorize, ROLES } from '../../middleware/auth.js';
import { notImplemented } from '../../utils/notImplemented.js';

// admin module - planned endpoints (handlers to be implemented)
const router = Router();

router.use(authenticate, authorize(ROLES.ADMIN));

router.get('/users', notImplemented);
router.patch('/users/:id/verify', notImplemented);
router.patch('/users/:id/suspend', notImplemented);
router.delete('/jobs/:id', notImplemented);
router.get('/disputes', notImplemented);
router.post('/disputes/:id/resolve', notImplemented); // release or refund
router.delete('/reviews/:id', notImplemented);
router.get('/categories', notImplemented);
router.post('/categories', notImplemented);
router.get('/settings', notImplemented);
router.put('/settings', notImplemented);
router.get('/logs', notImplemented);

export default router;
