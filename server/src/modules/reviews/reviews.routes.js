import { Router } from 'express';
import { authenticate, authorize, ROLES } from '../../middleware/auth.js';
import { notImplemented } from '../../utils/notImplemented.js';

// reviews module - planned endpoints (handlers to be implemented)
const router = Router();

router.post('/', authenticate, notImplemented); // only for completed contracts
router.get('/user/:userId', notImplemented);

export default router;
