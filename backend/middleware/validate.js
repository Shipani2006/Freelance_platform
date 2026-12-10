import { validationResult } from 'express-validator';
import { ApiError } from '../utils/ApiError.js';

/** Run express-validator chains, then fail with 400 + field errors. Usage: validate([body('email').isEmail()]) */
export const validate = (chains) => [
  ...chains,
  (req, _res, next) => {
    const result = validationResult(req);
    if (result.isEmpty()) return next();
    const errors = result.array({ onlyFirstError: true }).map((e) => ({ field: e.path, message: e.msg }));
    next(ApiError.badRequest('Validation failed', errors));
  },
];
