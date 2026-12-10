import { query, queryOne } from '../config/db.js';

/**
 * Per-user notification preferences.
 * Stored as JSON in platform_settings under `pref:notify:<userId>` (no schema change).
 * A dedicated user_preferences table would be the long-term home for this data.
 */
export const NOTIFY_CATEGORIES = ['messages', 'proposals', 'contracts', 'payments', 'disputes', 'reviews', 'account'];
export const DEFAULT_PREFS = Object.fromEntries(NOTIFY_CATEGORIES.map((c) => [c, true]));

const key = (userId) => `pref:notify:${userId}`;

/** Map a notification type to the preference category that controls its email. */
export function categoryOf(type = '') {
  if (type.startsWith('message')) return 'messages';
  if (type.startsWith('proposal')) return 'proposals';
  if (type.startsWith('contract') || type.startsWith('milestone') || type.startsWith('deliverable') || type.startsWith('revision')) return 'contracts';
  if (type.startsWith('payment')) return 'payments';
  if (type.startsWith('dispute')) return 'disputes';
  if (type.startsWith('review')) return 'reviews';
  return 'account';
}

export async function getNotifyPrefs(userId) {
  const row = await queryOne('SELECT setting_value FROM platform_settings WHERE setting_key = ?', [key(userId)]);
  if (!row) return { ...DEFAULT_PREFS };
  try {
    const saved = JSON.parse(row.setting_value);
    return Object.fromEntries(NOTIFY_CATEGORIES.map((c) => [c, saved[c] !== false]));
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

export async function saveNotifyPrefs(userId, patch) {
  const current = await getNotifyPrefs(userId);
  const next = Object.fromEntries(NOTIFY_CATEGORIES.map((c) => [c, patch[c] === undefined ? current[c] : Boolean(patch[c])]));
  // Security-relevant account emails (password reset, verification) never go through notify(), so turning
  // off "account" only silences account notices like moderation results.
  await query(
    `INSERT INTO platform_settings (setting_key, setting_value, description, updated_by) VALUES (?, ?, 'User notification preferences', ?)
     ON DUPLICATE KEY UPDATE setting_value = VALUES(setting_value), updated_by = VALUES(updated_by)`,
    [key(userId), JSON.stringify(next), userId],
  );
  return next;
}

/** Should an email be sent for this notification type? */
export async function wantsEmail(userId, type) {
  const prefs = await getNotifyPrefs(userId);
  return prefs[categoryOf(type)] !== false;
}
