import rateLimit from 'express-rate-limit';
import { env } from '../config/env.js';

const handler = (_req, res) => res.status(429).json({ success: false, message: 'Too many requests, please try again later.' });

export const apiLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: env.isProd ? 300 : 3000, standardHeaders: 'draft-7', legacyHeaders: false, handler });

export const authLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: env.isProd ? 20 : 300, standardHeaders: 'draft-7', legacyHeaders: false, handler });
