import { ApiError } from '../utils/ApiError.js';

/** Minimal required-field check: validateBody(['email', 'password']) */
export const validateBody = (fields) => (req, _res, next) => {
  const missing = fields.filter((f) => req.body?.[f] === undefined || req.body?.[f] === '');
  if (missing.length) return next(ApiError.badRequest('Missing required fields', { missing }));
  next();
};
