import fs from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';

/** Public URL path for a stored upload, e.g. /uploads/jobs/abc.pdf */
export const fileUrl = (file, folder) => `/uploads/${folder}/${file.filename}`;

/** Map multer files to attachment rows. */
export const toAttachments = (files = [], folder) =>
  files.map((f) => ({ file_name: f.originalname.slice(0, 255), file_path: fileUrl(f, folder), mime_type: f.mimetype, size_bytes: f.size }));

/** Best-effort removal of an uploaded file referenced by its /uploads/... URL. */
export async function removeUpload(urlPath) {
  if (!urlPath || !urlPath.startsWith('/uploads/')) return;
  const abs = path.join(env.uploadDir, urlPath.replace('/uploads/', ''));
  if (!abs.startsWith(env.uploadDir)) return;
  await fs.unlink(abs).catch(() => {});
}
