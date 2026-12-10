import { query, queryOne } from '../config/db.js';

const PUBLIC_COLS = 'id, full_name, email, role, avatar_url, status, email_verified, profile_completed, created_at, last_login_at';

export const findByEmail = (email) => queryOne('SELECT * FROM users WHERE email = ?', [email]);
export const findById = (id) => queryOne(`SELECT ${PUBLIC_COLS} FROM users WHERE id = ?`, [id]);
export const findAuthById = (id) => queryOne('SELECT * FROM users WHERE id = ?', [id]);

export async function create({ fullName, email, passwordHash, role, verifyHash }, conn) {
  const res = await query(
    `INSERT INTO users (full_name, email, password_hash, role, email_verify_token, email_verify_expires)
     VALUES (?, ?, ?, ?, ?, DATE_ADD(NOW(), INTERVAL 24 HOUR))`,
    [fullName, email, passwordHash, role, verifyHash],
    conn,
  );
  return res.insertId;
}

export const update = (id, fields, conn) => {
  const keys = Object.keys(fields);
  if (!keys.length) return null;
  return query(`UPDATE users SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`, [...keys.map((k) => fields[k]), id], conn);
};

/** Shape returned to the frontend. */
export const toPublic = (u) => u && ({
  id: u.id,
  fullName: u.full_name,
  email: u.email,
  role: u.role,
  avatarUrl: u.avatar_url,
  status: u.status,
  emailVerified: Boolean(u.email_verified),
  profileCompleted: Boolean(u.profile_completed),
  createdAt: u.created_at,
});
