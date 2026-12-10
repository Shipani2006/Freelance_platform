import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
dotenv.config({ path: path.join(root, '.env') });

const bool = (v, d = false) => (v === undefined || v === '' ? d : ['1', 'true', 'yes'].includes(String(v).toLowerCase()));

export const env = {
  rootDir: root,
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'freelance_marketplace',
    // MySQL 8's caching_sha2_password needs the server's RSA key on a non-TLS connection.
    // Fetching it is only safe when the server is on this machine (no network to intercept).
    allowPublicKeyRetrieval: ['localhost', '127.0.0.1', '::1'].includes(process.env.DB_HOST || 'localhost'),
    // Cloud MySQL (Aiven, TiDB Cloud, PlanetScale...) needs TLS. DB_SSL_CA: the provider's CA certificate (PEM text),
    // needed when the provider signs with its own CA (e.g. Aiven); public-CA providers work without it.
    ...(bool(process.env.DB_SSL)
      ? { ssl: { minVersion: 'TLSv1.2', rejectUnauthorized: true, ...(process.env.DB_SSL_CA ? { ca: process.env.DB_SSL_CA.replace(/\\n/g, '\n') } : {}) } }
      : {}),
  },
  // Serverless functions each hold their own pool, so keep it small there.
  dbPoolLimit: Number(process.env.DB_POOL_LIMIT) || (process.env.VERCEL ? 3 : 15),
  onVercel: Boolean(process.env.VERCEL),
  jwt: {
    secret: process.env.JWT_SECRET || '',
    expiresIn: process.env.JWT_EXPIRES_IN || '1d',
  },
  requireEmailVerification: bool(process.env.REQUIRE_EMAIL_VERIFICATION),
  smtp: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT) || 587,
    secure: bool(process.env.SMTP_SECURE),
    user: process.env.SMTP_USER || '',
    pass: process.env.SMTP_PASS || '',
    from: process.env.MAIL_FROM || 'FreelanceHub <no-reply@freelancehub.test>',
  },
  adminEmail: process.env.ADMIN_EMAIL || '',
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  },
  maxUploadMb: Number(process.env.MAX_UPLOAD_MB) || 10,
  // Vercel's filesystem is read-only except /tmp, and /tmp is wiped between invocations:
  // uploads work there but are not kept. Point UPLOAD_DIR elsewhere for persistent hosting.
  uploadDir: process.env.UPLOAD_DIR || (process.env.VERCEL ? '/tmp/uploads' : path.join(root, 'uploads')),
};

if (!env.jwt.secret) {
  if (env.isProd) throw new Error('JWT_SECRET must be set in production');
  env.jwt.secret = 'dev_only_insecure_secret_change_me';
  console.warn('[env] JWT_SECRET not set - using an insecure development secret. Copy backend/.env.example to backend/.env.');
}
