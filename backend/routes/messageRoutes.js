import { Router } from 'express';
import { body, param, query } from 'express-validator';
import * as c from '../controllers/messageController.js';
import * as n from '../controllers/notificationController.js';
import { authenticate } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { upload } from '../middleware/upload.js';
import { asyncHandler as h } from '../utils/asyncHandler.js';

const idParam = param('id').isInt({ min: 1 }).withMessage('Invalid id');

export const conversationsRouter = Router();
conversationsRouter.use(authenticate);
conversationsRouter.get('/', h(c.listConversations));
conversationsRouter.get('/unread-count', h(c.unreadCount));
conversationsRouter.post('/', validate([
  body('userId').isInt({ min: 1 }).withMessage('Choose a recipient'),
  body('jobId').optional({ values: 'null' }).isInt({ min: 1 }),
  body('contractId').optional({ values: 'null' }).isInt({ min: 1 }),
]), h(c.startConversation));
conversationsRouter.get('/:id', validate([idParam]), h(c.getConversation));
conversationsRouter.get('/:id/messages', validate([idParam]), h(c.listMessages));
conversationsRouter.post('/:id/messages', upload('messages', { maxFiles: 5 }).array('files', 5),
  validate([idParam, body('body').optional().isString().isLength({ max: 5000 }).withMessage('Message is too long (max 5000)')]), h(c.sendMessage));
conversationsRouter.patch('/:id/read', validate([idParam]), h(c.markRead));

export const notificationsRouter = Router();
notificationsRouter.use(authenticate);
notificationsRouter.get('/', validate([query('category').optional({ values: 'falsy' }).isIn(['messages', 'proposals', 'contracts', 'payments', 'disputes', 'reviews', 'account'])]), h(n.list));
notificationsRouter.get('/unread-count', h(n.unreadCount));
notificationsRouter.patch('/read-all', h(n.markAllRead));
notificationsRouter.get('/preferences', h(n.getPreferences));
notificationsRouter.put('/preferences', validate([body('email').isObject().withMessage('email preferences must be an object')]), h(n.updatePreferences));
notificationsRouter.patch('/:id/unread', validate([idParam]), h(n.markUnread));
notificationsRouter.patch('/:id/read', validate([idParam]), h(n.markRead));
notificationsRouter.delete('/:id', validate([idParam]), h(n.remove));
