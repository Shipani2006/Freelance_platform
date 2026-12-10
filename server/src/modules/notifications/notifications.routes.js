import { Router } from 'express';
import { authenticate, authorize, ROLES } from '../../middleware/auth.js';
import { notImplemented } from '../../utils/notImplemented.js';

// notifications module - planned endpoints (handlers to be implemented)
const router = Router();

router.get('/', authenticate, notImplemented);
router.patch('/:id/read', authenticate, notImplemented);
router.patch('/read-all', authenticate, notImplemented);

export default router;
