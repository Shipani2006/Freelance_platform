import { query, queryOne, withTransaction } from '../config/db.js';
import * as Jobs from '../models/jobModel.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created } from '../utils/response.js';
import { getPagination, pageMeta } from '../utils/pagination.js';
import { toAttachments, removeUpload } from '../utils/files.js';
import { logReq } from '../services/activityService.js';
import { getSettings } from '../services/settingsService.js';

const listParam = (v) => [].concat(v ?? []).flatMap((x) => String(x).split(',')).map(Number).filter((n) => Number.isInteger(n) && n > 0);
const num = (v) => (v === undefined || v === '' ? undefined : Number(v));

export async function searchJobs(req, res) {
  const pg = getPagination(req.query, 10, 50);
  const q = req.query;
  const { rows, total } = await Jobs.search({
    q: q.q?.trim(),
    categoryId: num(q.categoryId),
    skills: listParam(q.skills),
    experience: q.experience,
    budgetType: q.budgetType,
    budgetMin: num(q.budgetMin),
    budgetMax: num(q.budgetMax),
    deadlineBefore: q.deadlineBefore,
    postedWithin: num(q.postedWithin),
    clientId: num(q.clientId),
    excludeId: num(q.excludeId),
    sort: q.sort,
  }, pg);
  ok(res, rows, 'OK', pageMeta(pg, total));
}

export async function myJobs(req, res) {
  const pg = getPagination(req.query, 10, 50);
  const { rows, total } = await Jobs.listForClient(req.user.id, { status: req.query.status, q: req.query.q?.trim() }, pg);
  ok(res, rows, 'OK', pageMeta(pg, total));
}

export async function getJob(req, res) {
  const job = await Jobs.getDetail(req.params.id);
  if (!job) throw ApiError.notFound('Job not found');
  const user = req.user;
  const isOwner = user?.id === job.client_id;
  const isAdmin = user?.role === 'admin';

  let myProposal = null;
  if (user?.role === 'freelancer') {
    myProposal = await queryOne(
      "SELECT id, status, bid_amount, delivery_days, created_at FROM proposals WHERE job_id = ? AND freelancer_id = ? ORDER BY (status IN ('withdrawn','rejected')), created_at DESC LIMIT 1",
      [job.id, user.id],
    );
  }
  const publicVisible = job.status === 'open' && !job.removed_by_admin;
  if (!publicVisible && !isOwner && !isAdmin && !myProposal) throw ApiError.notFound('Job not found');

  let contract = null;
  if (isOwner || isAdmin || myProposal) {
    contract = await queryOne("SELECT id, status, freelancer_id FROM contracts WHERE job_id = ? AND status <> 'cancelled' LIMIT 1", [job.id]);
    if (contract && !isOwner && !isAdmin && contract.freelancer_id !== user.id) contract = null;
  }
  ok(res, { ...job, isOwner, myProposal, contract });
}

async function validateJobInput(b) {
  const settings = await getSettings();
  const min = Number(settings.min_job_budget) || 0;
  if (Number(b.budgetMax) < min) throw ApiError.badRequest(`Budget must be at least ${min}`, [{ field: 'budgetMax', message: `Minimum budget is ${min}` }]);
  if (b.categoryId) {
    const cat = await queryOne('SELECT id FROM job_categories WHERE id = ? AND is_active = 1', [b.categoryId]);
    if (!cat) throw ApiError.badRequest('Choose a valid category', [{ field: 'categoryId', message: 'Invalid category' }]);
  }
}

async function setSkills(jobId, skillIds, conn) {
  await query('DELETE FROM job_skills WHERE job_id = ?', [jobId], conn);
  if (!skillIds.length) return;
  const valid = await query('SELECT id FROM skills WHERE id IN (?) AND is_active = 1', [skillIds], conn);
  if (valid.length) await query('INSERT INTO job_skills (job_id, skill_id) VALUES ?', [valid.map((s) => [jobId, s.id])], conn);
}

async function addAttachments(jobId, files, conn) {
  const rows = toAttachments(files, 'jobs');
  if (rows.length) {
    await query('INSERT INTO job_attachments (job_id, file_name, file_path, mime_type, size_bytes) VALUES ?',
      [rows.map((a) => [jobId, a.file_name, a.file_path, a.mime_type, a.size_bytes])], conn);
  }
}

const jobValues = (b) => [
  b.categoryId, b.title.trim(), b.description.trim(), b.experienceLevel, b.budgetType, b.budgetMin, b.budgetMax,
  b.deadline || null, b.deliveryDays || null, b.additionalRequirements?.trim() || null,
];

export async function createJob(req, res) {
  const b = req.body;
  await validateJobInput(b);
  const publish = b.publish === true || b.publish === 'true';
  const skillIds = listParam(b.skills);
  if (publish && !skillIds.length) throw ApiError.badRequest('Select at least one required skill', [{ field: 'skills', message: 'Select at least one skill' }]);

  const jobId = await withTransaction(async (conn) => {
    const r = await query(
      `INSERT INTO jobs (client_id, category_id, title, description, experience_level, budget_type, budget_min, budget_max, deadline, delivery_days,
                         additional_requirements, status, published_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [req.user.id, ...jobValues(b), publish ? 'open' : 'draft', publish ? new Date() : null],
      conn,
    );
    await setSkills(r.insertId, skillIds, conn);
    await addAttachments(r.insertId, req.files, conn);
    return r.insertId;
  });
  logReq(req, publish ? 'job.publish' : 'job.create_draft', 'job', jobId);
  created(res, await Jobs.getDetail(jobId), publish ? 'Job published' : 'Draft saved');
}

async function loadEditable(req) {
  const job = await Jobs.findById(req.params.id);
  if (!job) throw ApiError.notFound('Job not found');
  if (job.client_id !== req.user.id && req.user.role !== 'admin') throw ApiError.forbidden('Only the job owner can modify this job');
  return job;
}

export async function updateJob(req, res) {
  const job = await loadEditable(req);
  if (!['draft', 'open', 'paused'].includes(job.status)) throw ApiError.unprocessable(`A job that is ${job.status.replace('_', ' ')} can no longer be edited`);
  const b = req.body;
  await validateJobInput(b);
  const removeIds = listParam(b.removeAttachmentIds);
  const removed = removeIds.length ? await query('SELECT * FROM job_attachments WHERE job_id = ? AND id IN (?)', [job.id, removeIds]) : [];

  await withTransaction(async (conn) => {
    await query(
      `UPDATE jobs SET category_id = ?, title = ?, description = ?, experience_level = ?, budget_type = ?, budget_min = ?, budget_max = ?,
              deadline = ?, delivery_days = ?, additional_requirements = ? WHERE id = ?`,
      [...jobValues(b), job.id],
      conn,
    );
    await setSkills(job.id, listParam(b.skills), conn);
    if (removed.length) await query('DELETE FROM job_attachments WHERE id IN (?)', [removed.map((a) => a.id)], conn);
    await addAttachments(job.id, req.files, conn);
  });
  removed.forEach((a) => removeUpload(a.file_path));
  logReq(req, 'job.update', 'job', job.id);
  ok(res, await Jobs.getDetail(job.id), 'Job updated');
}

const TRANSITIONS = {
  open: ['draft', 'paused'],
  paused: ['open'],
  closed: ['draft', 'open', 'paused'],
  cancelled: ['draft', 'open', 'paused'],
};

export async function changeStatus(req, res) {
  const job = await loadEditable(req);
  const target = req.body.status;
  if (!TRANSITIONS[target]?.includes(job.status)) throw ApiError.unprocessable(`Cannot change a ${job.status.replace('_', ' ')} job to ${target}`);
  const live = await queryOne("SELECT id FROM contracts WHERE job_id = ? AND status <> 'cancelled'", [job.id]);
  if (live) throw ApiError.unprocessable('This job already has a contract');
  if (target === 'open') {
    const [{ n }] = await query('SELECT COUNT(*) AS n FROM job_skills WHERE job_id = ?', [job.id]);
    if (!n) throw ApiError.unprocessable('Add at least one required skill before publishing');
  }
  await query('UPDATE jobs SET status = ?, published_at = COALESCE(published_at, IF(? = \'open\', NOW(), NULL)) WHERE id = ?', [target, target, job.id]);
  // Closing/cancelling a job declines its pending proposals
  if (['closed', 'cancelled'].includes(target)) {
    await query("UPDATE proposals SET status = 'rejected' WHERE job_id = ? AND status IN ('submitted','viewed','shortlisted')", [job.id]);
  }
  logReq(req, `job.${target === 'open' ? (job.status === 'draft' ? 'publish' : 'resume') : target}`, 'job', job.id);
  ok(res, await Jobs.getDetail(job.id), `Job ${target === 'open' ? 'published' : target}`);
}

export async function deleteJob(req, res) {
  const job = await loadEditable(req);
  const live = await queryOne('SELECT id FROM contracts WHERE job_id = ?', [job.id]);
  if (live) throw ApiError.unprocessable('Jobs with contracts cannot be deleted; close the job instead');
  const [{ n }] = await query("SELECT COUNT(*) AS n FROM proposals WHERE job_id = ? AND status <> 'withdrawn'", [job.id]);
  if (n > 0 && req.user.role !== 'admin') throw ApiError.unprocessable('Jobs that received proposals cannot be deleted; close the job instead');
  const files = await query('SELECT file_path FROM job_attachments WHERE job_id = ?', [job.id]);
  await query('DELETE FROM jobs WHERE id = ?', [job.id]);
  files.forEach((f) => removeUpload(f.file_path));
  logReq(req, 'job.delete', 'job', job.id, { title: job.title });
  ok(res, null, 'Job deleted');
}
