import { queryOne } from '../config/db.js';
import { ApiError } from '../utils/ApiError.js';
import { verifyToken } from '../utils/jwt.js';

export const ROLES = Object.freeze({ CLIENT: 'client', FREELANCER: 'freelancer', ADMIN: 'admin' });

async function loadUser(req) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return null;
  let payload;
  try {
    payload = verifyToken(token);
  } catch (err) {
    throw ApiError.unauthorized(err.name === 'TokenExpiredError' ? 'Session expired, please log in again' : 'Invalid token');
  }
  const user = await queryOne(
    'SELECT id, full_name, email, role, status, email_verified, avatar_url, profile_completed FROM users WHERE id = ?',
    [payload.sub],
  );
  if (!user) throw ApiError.unauthorized('Account no longer exists');
  if (user.status === 'suspended') throw ApiError.forbidden('Your account has been suspended');
  return user;
}

/** Require a valid Bearer token; sets req.user (fresh from DB so suspensions take effect immediately). */
export async function authenticate(req, _res, next) {
  try {
    const user = await loadUser(req);
    if (!user) throw ApiError.unauthorized();
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

/** Attach req.user when a valid token is present, otherwise continue anonymously. */
export async function optionalAuth(req, _res, next) {
  try {
    req.user = (await loadUser(req)) || null;
  } catch {
    req.user = null;
  }
  next();
}

/** Role-based access control: authorize('client', 'admin') */
export const authorize = (...roles) => (req, _res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!roles.includes(req.user.role)) return next(ApiError.forbidden());
  next();
};
