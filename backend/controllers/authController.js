import bcrypt from 'bcryptjs';
import { queryOne, withTransaction, query } from '../config/db.js';
import { env } from '../config/env.js';
import * as Users from '../models/userModel.js';
import { ApiError } from '../utils/ApiError.js';
import { signToken } from '../utils/jwt.js';
import { ok, created } from '../utils/response.js';
import { createToken, hashToken } from '../utils/tokens.js';
import { sendEmail, link } from '../services/emailService.js';
import { logActivity } from '../services/activityService.js';

const authPayload = (user) => ({ token: signToken(user), user: Users.toPublic(user) });

function sendVerificationEmail(user, token) {
  return sendEmail({
    to: user.email,
    subject: 'Verify your FreelanceHub email',
    title: `Welcome, ${user.full_name}!`,
    text: 'Please confirm your email address to secure your account. This link expires in 24 hours.',
    cta: { label: 'Verify email', url: link(`/verify-email?token=${token}`) },
  });
}

export async function register(req, res) {
  const { fullName, email, password, role } = req.body;
  if (await Users.findByEmail(email)) throw ApiError.conflict('An account with this email already exists');

  const passwordHash = await bcrypt.hash(password, 10);
  const { token, hash } = createToken();

  const userId = await withTransaction(async (conn) => {
    const id = await Users.create({ fullName, email, passwordHash, role, verifyHash: hash }, conn);
    const table = role === 'client' ? 'client_profiles' : 'freelancer_profiles';
    await query(`INSERT INTO ${table} (user_id) VALUES (?)`, [id], conn);
    return id;
  });

  const user = await Users.findAuthById(userId);
  sendVerificationEmail(user, token);
  logActivity({ userId, action: 'auth.register', entityType: 'user', entityId: userId, details: { role }, ip: req.ip });

  if (env.requireEmailVerification) {
    return created(res, { user: Users.toPublic(user), requiresVerification: true }, 'Account created. Check your email to verify your account.');
  }
  created(res, authPayload(user), 'Account created successfully');
}

export async function login(req, res) {
  const { email, password } = req.body;
  const user = await Users.findByEmail(email);
  // Same message for unknown email and wrong password (no account enumeration).
  if (!user || !(await bcrypt.compare(password, user.password_hash))) throw ApiError.unauthorized('Invalid email or password');
  if (user.status === 'suspended') throw ApiError.forbidden('Your account has been suspended. Contact support.');
  if (env.requireEmailVerification && !user.email_verified) throw ApiError.forbidden('Please verify your email before logging in');

  await Users.update(user.id, { last_login_at: new Date() });
  logActivity({ userId: user.id, action: 'auth.login', entityType: 'user', entityId: user.id, ip: req.ip });
  ok(res, authPayload(user), 'Logged in');
}

export async function logout(req, res) {
  // JWTs are stateless: the client discards the token. We record the event for the audit trail.
  logActivity({ userId: req.user.id, action: 'auth.logout', entityType: 'user', entityId: req.user.id, ip: req.ip });
  ok(res, null, 'Logged out');
}

export async function me(req, res) {
  const user = await Users.findById(req.user.id);
  ok(res, { user: Users.toPublic(user) });
}

export async function verifyEmail(req, res) {
  const hash = hashToken(req.body.token);
  const user = await queryOne('SELECT id FROM users WHERE email_verify_token = ? AND email_verify_expires > NOW()', [hash]);
  if (!user) throw ApiError.badRequest('Verification link is invalid or has expired');
  await Users.update(user.id, { email_verified: 1, email_verify_token: null, email_verify_expires: null });
  logActivity({ userId: user.id, action: 'auth.email_verified', entityType: 'user', entityId: user.id, ip: req.ip });
  ok(res, null, 'Email verified successfully');
}

export async function resendVerification(req, res) {
  const user = await Users.findAuthById(req.user.id);
  if (user.email_verified) return ok(res, null, 'Email is already verified');
  const { token, hash } = createToken();
  await query('UPDATE users SET email_verify_token = ?, email_verify_expires = DATE_ADD(NOW(), INTERVAL 24 HOUR) WHERE id = ?', [hash, user.id]);
  sendVerificationEmail(user, token);
  ok(res, null, 'Verification email sent');
}

export async function forgotPassword(req, res) {
  const user = await Users.findByEmail(req.body.email);
  const data = {};
  if (user && user.status === 'active') {
    const { token, hash } = createToken();
    await query('UPDATE users SET reset_token = ?, reset_token_expires = DATE_ADD(NOW(), INTERVAL 1 HOUR) WHERE id = ?', [hash, user.id]);
    const url = link(`/reset-password?token=${token}`);
    sendEmail({
      to: user.email,
      subject: 'Reset your FreelanceHub password',
      title: 'Password reset requested',
      text: 'Click the button below to choose a new password. The link expires in 1 hour. If you did not request this, ignore this email.',
      cta: { label: 'Reset password', url },
    });
    logActivity({ userId: user.id, action: 'auth.password_reset_requested', entityType: 'user', entityId: user.id, ip: req.ip });
    // Development convenience only (no SMTP configured): expose the link so the flow can be tested locally.
    if (!env.isProd && !env.smtp.host) data.devResetUrl = url;
  }
  // Always the same response (no account enumeration).
  ok(res, data, 'If an account exists for that email, a reset link has been sent');
}

export async function resetPassword(req, res) {
  const hash = hashToken(req.body.token);
  const user = await queryOne('SELECT id FROM users WHERE reset_token = ? AND reset_token_expires > NOW()', [hash]);
  if (!user) throw ApiError.badRequest('Reset link is invalid or has expired');
  const passwordHash = await bcrypt.hash(req.body.password, 10);
  await Users.update(user.id, { password_hash: passwordHash, reset_token: null, reset_token_expires: null });
  logActivity({ userId: user.id, action: 'auth.password_reset', entityType: 'user', entityId: user.id, ip: req.ip });
  ok(res, null, 'Password updated. You can now log in.');
}

export async function changePassword(req, res) {
  const user = await Users.findAuthById(req.user.id);
  if (!(await bcrypt.compare(req.body.currentPassword, user.password_hash))) throw ApiError.badRequest('Current password is incorrect');
  await Users.update(user.id, { password_hash: await bcrypt.hash(req.body.newPassword, 10) });
  logActivity({ userId: user.id, action: 'auth.password_changed', entityType: 'user', entityId: user.id, ip: req.ip });
  ok(res, null, 'Password changed');
}
