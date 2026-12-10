import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { checkDbConnection } from './config/db.js';
import routes from './routes/index.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFound } from './middleware/errorHandler.js';

const app = express();

app.set('trust proxy', 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: env.clientUrl, credentials: true }));
// Keep the raw body: Razorpay webhook signatures are computed over the exact bytes.
app.use(express.json({ limit: '1mb', verify: (req, _res, buf) => { req.rawBody = buf; } }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));
if (env.nodeEnv !== 'test' && !process.env.QUIET_HTTP_LOG) app.use(morgan(env.isProd ? 'combined' : 'dev'));

// Uploaded files (random, unguessable names). nosniff + attachment-safe content types via helmet.
app.use('/uploads', express.static(env.uploadDir, { fallthrough: false, index: false, dotfiles: 'deny' }));

app.get('/api/health', async (_req, res) => {
  res.json({ success: true, message: 'OK', data: { status: 'ok', db: (await checkDbConnection()) ? 'connected' : 'disconnected' } });
});

app.use('/api', apiLimiter, routes);

app.use(notFound);
app.use(errorHandler);

export default app;
