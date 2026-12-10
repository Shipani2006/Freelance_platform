import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';

const IMAGE = { mimes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'], exts: ['.jpg', '.jpeg', '.png', '.webp', '.gif'] };
const DOCS = {
  mimes: [
    ...IMAGE.mimes,
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'text/csv',
    'application/zip',
    'application/x-zip-compressed',
  ],
  exts: [...IMAGE.exts, '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx', '.txt', '.csv', '.zip'],
};

/**
 * Upload middleware factory.
 * @param folder  sub-folder of backend/uploads
 * @param kind    'image' | 'docs'
 */
export function upload(folder, { kind = 'docs', maxFiles = 5, maxMb = env.maxUploadMb } = {}) {
  const rule = kind === 'image' ? IMAGE : DOCS;
  const dir = path.join(env.uploadDir, folder);
  fs.mkdirSync(dir, { recursive: true });

  return multer({
    storage: multer.diskStorage({
      destination: dir,
      filename: (_req, file, cb) => cb(null, `${crypto.randomBytes(16).toString('hex')}${path.extname(file.originalname).toLowerCase()}`),
    }),
    limits: { fileSize: maxMb * 1024 * 1024, files: maxFiles },
    fileFilter: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      if (rule.mimes.includes(file.mimetype) && rule.exts.includes(ext)) return cb(null, true);
      cb(ApiError.badRequest(`File type not allowed: ${file.originalname}. Allowed: ${rule.exts.join(', ')}`));
    },
  });
}
