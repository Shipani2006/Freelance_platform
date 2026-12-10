import { ApiError } from '../utils/ApiError.js';
import { verifyToken } from '../utils/jwt.js';

export const ROLES = Object.freeze({ CLIENT: 'client', FREELANCER: 'freelancer', ADMIN: 'admin' });

/** Require a valid "Authorization: Bearer <token>" header; sets req.user = { id, role }. */
export function authenticate(req, _res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) return next(ApiError.unauthorized('Missing token'));
  try {
    const payload = verifyToken(token);
    req.user = { id: payload.id, role: payload.role };
    next();
  } catch {
    next(ApiError.unauthorized('Invalid or expired token'));
  }
}

/** Role-based access control: authorize('client', 'admin') */
export const authorize = (...roles) => (req, _res, next) => {
  if (!req.user) return next(ApiError.unauthorized());
  if (!roles.includes(req.user.role)) return next(ApiError.forbidden('Insufficient role'));
  next();
};
