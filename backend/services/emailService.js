import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

// Without SMTP settings, emails are rendered to JSON and printed (development mode).
const transporter = env.smtp.host
  ? nodemailer.createTransport({
    host: env.smtp.host,
    port: env.smtp.port,
    secure: env.smtp.secure,
    auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
  })
  : nodemailer.createTransport({ jsonTransport: true });

export const emailConfigured = Boolean(env.smtp.host);

const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function layout(title, bodyHtml, cta) {
  return `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#1f2937">
  <div style="background:#0f2a4a;color:#fff;padding:16px 24px;font-size:18px;font-weight:bold">FreelanceHub</div>
  <div style="padding:24px;border:1px solid #e5e7eb;border-top:0">
    <h2 style="margin-top:0;color:#0f2a4a">${escapeHtml(title)}</h2>
    ${bodyHtml}
    ${cta ? `<p style="margin:24px 0"><a href="${cta.url}" style="background:#16a34a;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none">${escapeHtml(cta.label)}</a></p>` : ''}
  </div></div>`;
}

/** Send an email; never throws (email failure must not break the main action). */
export async function sendEmail({ to, subject, title, text, cta }) {
  if (!to) return;
  try {
    const html = layout(title || subject, `<p>${escapeHtml(text).replace(/\n/g, '<br>')}</p>`, cta);
    const info = await transporter.sendMail({ from: env.smtp.from, to, subject, text: `${text}${cta ? `\n\n${cta.label}: ${cta.url}` : ''}`, html });
    if (!emailConfigured && !env.isProd && env.nodeEnv !== 'test') {
      console.log(`[email:dev] to=${to} subject="${subject}"${cta ? ` link=${cta.url}` : ''}`);
    }
    return info;
  } catch (err) {
    console.error('[email] send failed:', err.message);
  }
}

export const link = (p) => `${env.clientUrl}${p}`;
