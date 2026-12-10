import { Router } from 'express';
import { authenticate, authorize, ROLES } from '../../middleware/auth.js';
import { notImplemented } from '../../utils/notImplemented.js';

// dashboard module - planned endpoints (handlers to be implemented)
const router = Router();

router.get('/', authenticate, notImplemented); // role-specific stats, jobs, proposals, contracts, earnings

export default router;
