import { Router } from 'express';
import auth from './authRoutes.js';
import { usersRouter, clientsRouter, freelancersRouter, categoriesRouter, skillsRouter } from './profileRoutes.js';
import dashboard from './dashboardRoutes.js';
import jobs from './jobRoutes.js';
import proposals from './proposalRoutes.js';
import contact from './contactRoutes.js';
import { contractsRouter, milestonesRouter } from './contractRoutes.js';
import payments from './paymentRoutes.js';
import { conversationsRouter, notificationsRouter } from './messageRoutes.js';
import reviews from './reviewRoutes.js';
import reports from './reportRoutes.js';
import disputes from './disputeRoutes.js';
import admin from './adminRoutes.js';

const router = Router();

router.use('/auth', auth);
router.use('/users', usersRouter);
router.use('/clients', clientsRouter);
router.use('/freelancers', freelancersRouter);
router.use('/categories', categoriesRouter);
router.use('/skills', skillsRouter);
router.use('/dashboard', dashboard);
router.use('/jobs', jobs);
router.use('/proposals', proposals);
router.use('/contact', contact);
router.use('/contracts', contractsRouter);
router.use('/milestones', milestonesRouter);
router.use('/payments', payments);
router.use('/conversations', conversationsRouter);
router.use('/notifications', notificationsRouter);
router.use('/reviews', reviews);
router.use('/reports', reports);
router.use('/disputes', disputes);
router.use('/admin', admin);

export default router;
