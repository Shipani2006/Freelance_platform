import { Router } from 'express';
import auth from './auth/auth.routes.js';
import users from './users/users.routes.js';
import dashboard from './dashboard/dashboard.routes.js';
import jobs from './jobs/jobs.routes.js';
import proposals from './proposals/proposals.routes.js';
import contracts from './contracts/contracts.routes.js';
import payments from './payments/payments.routes.js';
import messages from './messages/messages.routes.js';
import notifications from './notifications/notifications.routes.js';
import reviews from './reviews/reviews.routes.js';
import reports from './reports/reports.routes.js';
import admin from './admin/admin.routes.js';

const api = Router();

api.use('/auth', auth);
api.use('/users', users);
api.use('/dashboard', dashboard);
api.use('/jobs', jobs);
api.use('/proposals', proposals);
api.use('/contracts', contracts);
api.use('/payments', payments);
api.use('/messages', messages);
api.use('/notifications', notifications);
api.use('/reviews', reviews);
api.use('/reports', reports);
api.use('/admin', admin);

export default api;
