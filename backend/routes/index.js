import { Router } from 'express';
import auth from './authRoutes.js';
import { usersRouter, clientsRouter, freelancersRouter, categoriesRouter, skillsRouter } from './profileRoutes.js';
import dashboard from './dashboardRoutes.js';
import jobs from './jobRoutes.js';
import proposals from './proposalRoutes.js';
import contact from './contactRoutes.js';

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

export default router;
