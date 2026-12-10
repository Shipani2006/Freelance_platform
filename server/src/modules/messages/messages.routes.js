import { Router } from 'express';
import { authenticate, authorize, ROLES } from '../../middleware/auth.js';
import { notImplemented } from '../../utils/notImplemented.js';

// messages module - planned endpoints (handlers to be implemented)
const router = Router();

router.get('/conversations', authenticate, notImplemented);
router.get('/conversations/:id', authenticate, notImplemented);
router.post('/conversations', authenticate, notImplemented);
router.post('/conversations/:id/messages', authenticate, notImplemented); // text + attachments
router.patch('/conversations/:id/read', authenticate, notImplemented);

export default router;
