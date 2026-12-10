import { Router } from 'express';
import { authenticate, authorize, ROLES } from '../../middleware/auth.js';
import { notImplemented } from '../../utils/notImplemented.js';

// auth module - planned endpoints (handlers to be implemented)
const router = Router();

router.post('/register', notImplemented); // sign up as client or freelancer
router.post('/login', notImplemented); // returns JWT
router.post('/logout', authenticate, notImplemented);
router.get('/me', authenticate, notImplemented);

export default router;
