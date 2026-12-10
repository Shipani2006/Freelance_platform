import { query } from '../config/db.js';

/** Append to the audit trail. Never throws. */
export async function logActivity({ userId = null, action, entityType = null, entityId = null, details = null, ip = null }, conn) {
  try {
    await query(
      'INSERT INTO activity_logs (user_id, action, entity_type, entity_id, details, ip_address) VALUES (?, ?, ?, ?, ?, ?)',
      [userId, action, entityType, entityId, details ? JSON.stringify(details) : null, ip],
      conn,
    );
  } catch (err) {
    console.error('[activity] log failed:', err.message);
  }
}

/** Shortcut using an Express request. */
export const logReq = (req, action, entityType, entityId, details) =>
  logActivity({ userId: req.user?.id, action, entityType, entityId, details, ip: req.ip });
