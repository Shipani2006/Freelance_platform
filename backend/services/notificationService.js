import { query, queryOne } from '../config/db.js';
import { emitToUser } from '../sockets/index.js';
import { sendEmail, link } from './emailService.js';
import { wantsEmail } from './preferenceService.js';

/**
 * Create an in-app notification, push it over Socket.IO and (optionally) email it.
 * Never throws: a failed notification must not undo the business action.
 */
export async function notify(userId, { type, title, message = '', url = null, email = false }) {
  try {
    const res = await query(
      'INSERT INTO notifications (user_id, type, title, message, link) VALUES (?, ?, ?, ?, ?)',
      [userId, type, title.slice(0, 200), message.slice(0, 500), url],
    );
    const row = await queryOne('SELECT * FROM notifications WHERE id = ?', [res.insertId]);
    emitToUser(userId, 'notification:new', row);
    if (email && await wantsEmail(userId, type)) {
      const user = await queryOne('SELECT email FROM users WHERE id = ?', [userId]);
      sendEmail({ to: user?.email, subject: title, title, text: message, cta: url ? { label: 'Open FreelanceHub', url: link(url) } : null });
    }
    return row;
  } catch (err) {
    console.error('[notify] failed:', err.message);
    return null;
  }
}
