import { query, queryOne, withTransaction } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created } from '../utils/response.js';
import { getPagination, pageMeta } from '../utils/pagination.js';
import { logReq } from '../services/activityService.js';
import { notify } from '../services/notificationService.js';
import { recomputeRating } from '../services/reviewService.js';

const COLS = `r.id, r.contract_id, r.reviewer_id, r.reviewee_id, r.rating_quality, r.rating_communication, r.rating_timeliness,
  r.rating_professionalism, r.rating_overall, r.comment, r.is_hidden, r.moderation_reason, r.created_at,
  ru.full_name AS reviewer_name, ru.avatar_url AS reviewer_avatar, ru.role AS reviewer_role,
  ee.full_name AS reviewee_name, ee.avatar_url AS reviewee_avatar, c.title AS contract_title`;
const JOINS = 'FROM reviews r JOIN users ru ON ru.id = r.reviewer_id JOIN users ee ON ee.id = r.reviewee_id JOIN contracts c ON c.id = r.contract_id';

/** Only parties of a COMPLETED contract, once each. Rating recomputed in the same transaction. */
export async function createReview(req, res) {
  const { contractId, quality, communication, timeliness, professionalism } = req.body;
  const comment = String(req.body.comment || '').trim() || null;
  const result = await withTransaction(async (conn) => {
    const c = await queryOne('SELECT * FROM contracts WHERE id = ? FOR UPDATE', [contractId], conn);
    if (!c) throw ApiError.notFound('Contract not found');
    if (![c.client_id, c.freelancer_id].includes(req.user.id)) throw ApiError.forbidden('Only contract parties can leave reviews');
    if (c.status !== 'completed') throw ApiError.unprocessable('Reviews can be left only after the contract is completed');
    const revieweeId = c.client_id === req.user.id ? c.freelancer_id : c.client_id;
    const overall = Math.round(((quality + communication + timeliness + professionalism) / 4) * 100) / 100;
    try {
      const r = await query(
        `INSERT INTO reviews (contract_id, reviewer_id, reviewee_id, rating_quality, rating_communication, rating_timeliness, rating_professionalism, rating_overall, comment)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [c.id, req.user.id, revieweeId, quality, communication, timeliness, professionalism, overall, comment], conn);
      await recomputeRating(revieweeId, conn);
      return { id: r.insertId, c, revieweeId, overall };
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') throw ApiError.conflict('You have already reviewed this contract');
      throw err;
    }
  });
  logReq(req, 'review.created', 'contract', result.c.id, { reviewId: result.id, rating: result.overall });
  notify(result.revieweeId, { type: 'review_received', title: 'You received a review', message: `${req.user.full_name} rated you ${result.overall.toFixed(1)}/5 for "${result.c.title}".`, url: req.user.role === 'client' ? '/freelancer/reviews' : `/clients/${result.revieweeId}`, email: true });
  created(res, await queryOne(`SELECT ${COLS} ${JOINS} WHERE r.id = ?`, [result.id]), 'Review submitted');
}

/** Public reviews for a user. */
export async function userReviews(req, res) {
  const pg = getPagination(req.query, 10, 50);
  const [{ total }] = await query('SELECT COUNT(*) AS total FROM reviews WHERE reviewee_id = ? AND is_hidden = 0', [req.params.id]);
  const rows = await query(`SELECT ${COLS} ${JOINS} WHERE r.reviewee_id = ? AND r.is_hidden = 0 ORDER BY r.created_at DESC LIMIT ? OFFSET ?`, [req.params.id, pg.limit, pg.offset]);
  ok(res, rows, 'OK', pageMeta(pg, total));
}

/** My reviews: received (default) or given, plus a category breakdown and contracts still awaiting my review. */
export async function myReviews(req, res) {
  const me = req.user.id;
  const given = req.query.type === 'given';
  const rows = await query(`SELECT ${COLS} ${JOINS} WHERE ${given ? 'r.reviewer_id' : 'r.reviewee_id'} = ? ORDER BY r.created_at DESC LIMIT 200`, [me]);
  const breakdown = await queryOne(
    `SELECT COUNT(*) AS count, COALESCE(AVG(rating_overall),0) AS overall, COALESCE(AVG(rating_quality),0) AS quality,
            COALESCE(AVG(rating_communication),0) AS communication, COALESCE(AVG(rating_timeliness),0) AS timeliness,
            COALESCE(AVG(rating_professionalism),0) AS professionalism,
            SUM(ROUND(rating_overall) = 5) AS s5, SUM(ROUND(rating_overall) = 4) AS s4, SUM(ROUND(rating_overall) = 3) AS s3,
            SUM(ROUND(rating_overall) = 2) AS s2, SUM(ROUND(rating_overall) = 1) AS s1
       FROM reviews WHERE reviewee_id = ? AND is_hidden = 0`, [me]);
  const pending = await query(
    `SELECT c.id, c.title, c.contract_number, c.agreed_amount, c.completed_at, u.id AS other_id, u.full_name AS other_name, u.avatar_url AS other_avatar, u.role AS other_role FROM contracts c
       JOIN users u ON u.id = IF(c.client_id = ?, c.freelancer_id, c.client_id)
      WHERE c.status = 'completed' AND (c.client_id = ? OR c.freelancer_id = ?)
        AND NOT EXISTS (SELECT 1 FROM reviews r WHERE r.contract_id = c.id AND r.reviewer_id = ?)
      ORDER BY c.completed_at DESC`, [me, me, me, me]);
  ok(res, { reviews: rows, breakdown, pending });
}
