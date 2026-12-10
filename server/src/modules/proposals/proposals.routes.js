import { Router } from 'express';
import { authenticate, authorize, ROLES } from '../../middleware/auth.js';
import { notImplemented } from '../../utils/notImplemented.js';

// proposals module - planned endpoints (handlers to be implemented)
const router = Router();

router.post('/', authenticate, authorize(ROLES.FREELANCER), notImplemented); // cover letter, bid, delivery time
router.get('/mine', authenticate, authorize(ROLES.FREELANCER), notImplemented);
router.get('/job/:jobId', authenticate, authorize(ROLES.CLIENT), notImplemented); // compare proposals
router.patch('/:id/shortlist', authenticate, authorize(ROLES.CLIENT), notImplemented);
router.patch('/:id/reject', authenticate, authorize(ROLES.CLIENT), notImplemented);
router.post('/:id/accept', authenticate, authorize(ROLES.CLIENT), notImplemented); // creates contract
router.patch('/:id/withdraw', authenticate, authorize(ROLES.FREELANCER), notImplemented);

export default router;
