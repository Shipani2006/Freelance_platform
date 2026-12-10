import { query, queryOne, withTransaction } from '../config/db.js';
import * as Jobs from '../models/jobModel.js';
import { attachSkills as attachFreelancerSkills } from '../models/freelancerModel.js';
import { ApiError } from '../utils/ApiError.js';
import { ok, created } from '../utils/response.js';
import { getPagination, pageMeta, pickSort } from '../utils/pagination.js';
import { toAttachments, removeUpload } from '../utils/files.js';
import { logReq } from '../services/activityService.js';
import { notify } from '../services/notificationService.js';
import { getSettings } from '../services/settingsService.js';
import { createContractFromProposal } from '../services/contractService.js';

const ACTIVE = ['submitted', 'viewed', 'shortlisted'];

async function attachAttachments(rows) {
  if (!rows.length) return rows;
  const files = await query('SELECT id, proposal_id, file_name, file_path, mime_type, size_bytes FROM proposal_attachments WHERE proposal_id IN (?)', [rows.map((r) => r.id)]);
  rows.forEach((r) => { r.attachments = files.filter((f) => f.proposal_id === r.id); });
  return rows;
}

export async function submitProposal(req, res) {
  const b = req.body;
  const me = req.user;
  if (!me.profile_completed) throw ApiError.unprocessable('Complete your profile (title, bio, rate and skills) before submitting proposals');

  const job = await Jobs.findById(b.jobId);
  if (!job || job.removed_by_admin) throw ApiError.notFound('Job not found');
  if (job.status !== 'open') throw ApiError.unprocessable('This job is not accepting proposals');
  if (job.client_id === me.id) throw ApiError.forbidden('You cannot apply to your own job');

  const existing = await queryOne(`SELECT id FROM proposals WHERE job_id = ? AND freelancer_id = ? AND status IN ('submitted','viewed','shortlisted','accepted')`, [job.id, me.id]);
  if (existing) throw ApiError.conflict('You already have an active proposal for this job');

  const settings = await getSettings();
  const [{ today }] = await query('SELECT COUNT(*) AS today FROM proposals WHERE freelancer_id = ? AND created_at >= CURDATE()', [me.id]);
  if (today >= Number(settings.max_proposals_per_day || 20)) throw ApiError.unprocessable('Daily proposal limit reached. Try again tomorrow.');

  const id = await withTransaction(async (conn) => {
    const r = await query(
      `INSERT INTO proposals (job_id, freelancer_id, cover_letter, bid_amount, delivery_days, relevant_experience, additional_comments)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [job.id, me.id, b.coverLetter.trim(), b.bidAmount, b.deliveryDays, b.relevantExperience?.trim() || null, b.additionalComments?.trim() || null],
      conn,
    );
    const files = toAttachments(req.files, 'proposals');
    if (files.length) {
      await query('INSERT INTO proposal_attachments (proposal_id, file_name, file_path, mime_type, size_bytes) VALUES ?',
        [files.map((f) => [r.insertId, f.file_name, f.file_path, f.mime_type, f.size_bytes])], conn);
    }
    await Jobs.refreshProposalCount(job.id, conn);
    return r.insertId;
  });

  logReq(req, 'proposal.submit', 'proposal', id, { jobId: job.id });
  notify(job.client_id, {
    type: 'proposal_received', title: 'New proposal received',
    message: `${me.full_name} sent a proposal for "${job.title}".`, url: `/client/jobs/${job.id}/proposals`, email: true,
  });
  created(res, await queryOne('SELECT * FROM proposals WHERE id = ?', [id]), 'Proposal submitted');
}

export async function myProposals(req, res) {
  const pg = getPagination(req.query, 10, 50);
  const where = ['p.freelancer_id = ?'];
  const params = [req.user.id];
  if (req.query.status === 'active') where.push("p.status IN ('submitted','viewed','shortlisted')");
  else if (req.query.status) { where.push('p.status = ?'); params.push(req.query.status); }
  if (req.query.q) { where.push('(j.title LIKE ? OR u.full_name LIKE ?)'); params.push(`%${req.query.q}%`, `%${req.query.q}%`); }
  const w = where.join(' AND ');
  const [{ total }] = await query(`SELECT COUNT(*) AS total FROM proposals p JOIN jobs j ON j.id = p.job_id JOIN users u ON u.id = j.client_id WHERE ${w}`, params);
  const rows = await query(
    `SELECT p.*, j.title AS job_title, j.status AS job_status, j.budget_type, j.budget_min, j.budget_max, j.proposals_count, j.client_id,
            u.full_name AS client_name, u.avatar_url AS client_avatar, cp.company_name AS client_company,
            (SELECT id FROM contracts c WHERE c.proposal_id = p.id) AS contract_id,
            (SELECT status FROM contracts c WHERE c.proposal_id = p.id) AS contract_status
       FROM proposals p JOIN jobs j ON j.id = p.job_id JOIN users u ON u.id = j.client_id LEFT JOIN client_profiles cp ON cp.user_id = u.id
      WHERE ${w} ORDER BY p.updated_at DESC LIMIT ? OFFSET ?`,
    [...params, pg.limit, pg.offset],
  );
  ok(res, await attachAttachments(rows), 'OK', pageMeta(pg, total));
}

const SORTS = { newest: 'p.created_at DESC', bid_low: 'p.bid_amount ASC', bid_high: 'p.bid_amount DESC', rating: 'fp.rating_avg DESC', delivery: 'p.delivery_days ASC' };

export async function jobProposals(req, res) {
  const job = await Jobs.findById(req.params.jobId);
  if (!job) throw ApiError.notFound('Job not found');
  if (job.client_id !== req.user.id && req.user.role !== 'admin') throw ApiError.forbidden();
  const where = ['p.job_id = ?', "p.status <> 'withdrawn'"];
  const params = [job.id];
  if (req.query.status) { where.push('p.status = ?'); params.push(req.query.status); }
  const rows = await query(
    `SELECT p.*, u.full_name AS freelancer_name, u.avatar_url, fp.title AS freelancer_title, fp.hourly_rate, fp.rating_avg, fp.rating_count,
            fp.completed_projects, fp.experience_level, fp.is_verified, fp.location,
            (SELECT COUNT(*) FROM freelancer_skills fs JOIN job_skills js ON js.skill_id = fs.skill_id AND js.job_id = p.job_id WHERE fs.freelancer_id = p.freelancer_id) AS matching_skills
       FROM proposals p JOIN users u ON u.id = p.freelancer_id JOIN freelancer_profiles fp ON fp.user_id = p.freelancer_id
      WHERE ${where.join(' AND ')} ORDER BY ${pickSort(req.query.sort, SORTS, 'newest')}`,
    params,
  );
  await attachAttachments(rows);
  // reuse freelancer skill attach (expects .id = user id)
  const tmp = rows.map((r) => ({ id: r.freelancer_id }));
  await attachFreelancerSkills(tmp);
  rows.forEach((r, i) => { r.freelancer_skills = tmp[i].skills; });
  const [{ n: skillCount }] = await query('SELECT COUNT(*) AS n FROM job_skills WHERE job_id = ?', [job.id]);
  const contract = await queryOne("SELECT id, status, proposal_id FROM contracts WHERE job_id = ? AND status <> 'cancelled'", [job.id]);
  ok(res, { job: { id: job.id, title: job.title, status: job.status, budget_type: job.budget_type, budget_min: job.budget_min, budget_max: job.budget_max, skill_count: skillCount }, proposals: rows, contract });
}

async function loadForParty(req) {
  const p = await queryOne(
    `SELECT p.*, j.client_id, j.title AS job_title, j.status AS job_status, j.budget_type, j.budget_min, j.budget_max,
            u.full_name AS freelancer_name, u.avatar_url, fp.title AS freelancer_title, fp.rating_avg, fp.rating_count, fp.completed_projects, fp.is_verified
       FROM proposals p JOIN jobs j ON j.id = p.job_id JOIN users u ON u.id = p.freelancer_id JOIN freelancer_profiles fp ON fp.user_id = p.freelancer_id
      WHERE p.id = ?`, [req.params.id],
  );
  if (!p) throw ApiError.notFound('Proposal not found');
  const isClient = p.client_id === req.user.id;
  const isFreelancer = p.freelancer_id === req.user.id;
  if (!isClient && !isFreelancer && req.user.role !== 'admin') throw ApiError.forbidden();
  return { p, isClient, isFreelancer };
}

export async function getProposal(req, res) {
  const { p, isClient } = await loadForParty(req);
  if (isClient && p.status === 'submitted') {
    await query("UPDATE proposals SET status = 'viewed' WHERE id = ? AND status = 'submitted'", [p.id]);
    p.status = 'viewed';
    notify(p.freelancer_id, { type: 'proposal_viewed', title: 'Proposal viewed', message: `The client viewed your proposal for "${p.job_title}".`, url: '/freelancer/proposals' });
  }
  await attachAttachments([p]);
  p.contract_id = (await queryOne('SELECT id FROM contracts WHERE proposal_id = ?', [p.id]))?.id || null;
  ok(res, p);
}

export async function updateProposal(req, res) {
  const { p, isFreelancer } = await loadForParty(req);
  if (!isFreelancer) throw ApiError.forbidden('Only the freelancer can edit this proposal');
  if (!['submitted', 'viewed'].includes(p.status) || p.job_status !== 'open') throw ApiError.unprocessable('This proposal can no longer be edited');
  const b = req.body;
  await query('UPDATE proposals SET cover_letter = ?, bid_amount = ?, delivery_days = ?, relevant_experience = ?, additional_comments = ? WHERE id = ?',
    [b.coverLetter.trim(), b.bidAmount, b.deliveryDays, b.relevantExperience?.trim() || null, b.additionalComments?.trim() || null, p.id]);
  logReq(req, 'proposal.update', 'proposal', p.id);
  ok(res, await queryOne('SELECT * FROM proposals WHERE id = ?', [p.id]), 'Proposal updated');
}

export async function withdrawProposal(req, res) {
  const { p, isFreelancer } = await loadForParty(req);
  if (!isFreelancer) throw ApiError.forbidden();
  if (!ACTIVE.includes(p.status)) throw ApiError.unprocessable('Only active proposals can be withdrawn');
  await withTransaction(async (conn) => {
    await query("UPDATE proposals SET status = 'withdrawn' WHERE id = ?", [p.id], conn);
    await Jobs.refreshProposalCount(p.job_id, conn);
  });
  logReq(req, 'proposal.withdraw', 'proposal', p.id);
  ok(res, null, 'Proposal withdrawn');
}

async function clientTransition(req, res, { from, to, title, message, action }) {
  const { p, isClient } = await loadForParty(req);
  if (!isClient) throw ApiError.forbidden('Only the job owner can do this');
  if (!from.includes(p.status)) throw ApiError.unprocessable(`A ${p.status} proposal cannot be ${to}`);
  await query('UPDATE proposals SET status = ? WHERE id = ?', [to, p.id]);
  logReq(req, action, 'proposal', p.id);
  notify(p.freelancer_id, { type: `proposal_${to}`, title, message: message(p), url: '/freelancer/proposals', email: to === 'rejected' });
  ok(res, { ...p, status: to }, title);
}

export const shortlistProposal = (req, res) => clientTransition(req, res, {
  from: ['submitted', 'viewed'], to: 'shortlisted', action: 'proposal.shortlist',
  title: 'Proposal shortlisted', message: (p) => `Your proposal for "${p.job_title}" was shortlisted.`,
});

export const rejectProposal = (req, res) => clientTransition(req, res, {
  from: ACTIVE, to: 'rejected', action: 'proposal.reject',
  title: 'Proposal rejected', message: (p) => `Your proposal for "${p.job_title}" was not selected.`,
});

export async function acceptProposal(req, res) {
  const { p, isClient } = await loadForParty(req);
  if (!isClient) throw ApiError.forbidden('Only the job owner can accept proposals');
  const contract = await createContractFromProposal(p.id, req.user.id, req.body);
  logReq(req, 'proposal.accept', 'proposal', p.id, { contractId: contract.id });
  notify(p.freelancer_id, {
    type: 'proposal_accepted', title: 'Your proposal was accepted!',
    message: `The client accepted your proposal for "${p.job_title}". Review and accept the contract to start.`, url: `/contracts/${contract.id}`, email: true,
  });
  notify(req.user.id, { type: 'contract_created', title: 'Contract created', message: `Contract ${contract.contract_number} was sent to ${p.freelancer_name}.`, url: `/contracts/${contract.id}` });
  created(res, contract, 'Proposal accepted - contract sent to the freelancer');
}

/** Move a shortlisted proposal back to the regular (viewed) pile. */
export async function unshortlistProposal(req, res) {
  const { p, isClient } = await loadForParty(req);
  if (!isClient) throw ApiError.forbidden('Only the job owner can do this');
  if (p.status !== 'shortlisted') throw ApiError.unprocessable('Only shortlisted proposals can be removed from the shortlist');
  await query("UPDATE proposals SET status = 'viewed' WHERE id = ?", [p.id]);
  logReq(req, 'proposal.unshortlist', 'proposal', p.id);
  ok(res, { ...p, status: 'viewed' }, 'Removed from shortlist');
}
