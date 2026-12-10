import { Router } from 'express';
import { authenticate, authorize, ROLES } from '../../middleware/auth.js';
import { notImplemented } from '../../utils/notImplemented.js';

// users module - planned endpoints (handlers to be implemented)
const router = Router();

router.get('/freelancers', notImplemented); // discover freelancers by skill, rating, rate
router.get('/:id', notImplemented); // public profile + reviews
router.put('/me/profile', authenticate, notImplemented); // skills, portfolio, rate, company, photo

export default router;
