import { query } from '../config/db.js';

/** Recompute a user's rating from visible reviews (called inside the review/moderation transaction). */
export async function recomputeRating(userId, conn) {
  const [{ avg, cnt }] = await query('SELECT COALESCE(AVG(rating_overall),0) AS avg, COUNT(*) AS cnt FROM reviews WHERE reviewee_id = ? AND is_hidden = 0', [userId], conn);
  const [u] = await query('SELECT role FROM users WHERE id = ?', [userId], conn);
  const table = u?.role === 'client' ? 'client_profiles' : 'freelancer_profiles';
  await query(`UPDATE ${table} SET rating_avg = ?, rating_count = ? WHERE user_id = ?`, [Math.round(Number(avg) * 100) / 100, Number(cnt), userId], conn);
}
