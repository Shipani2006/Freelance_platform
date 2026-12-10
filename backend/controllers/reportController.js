import PDFDocument from 'pdfkit';
import { query, queryOne } from '../config/db.js';
import { ok } from '../utils/response.js';
import { toCsv } from '../utils/csv.js';
import { lastMonths, monthlySeries } from '../services/statsService.js';
import { logReq } from '../services/activityService.js';

const MONTHS = [3, 6, 12, 24];
const monthsOf = (q) => (MONTHS.includes(Number(q.months)) ? Number(q.months) : 6);
const startOf = (months) => `${lastMonths(months)[0]}-01`;

async function freelancerReport(uid, months) {
  const start = startOf(months);
  const [earnings, proposals, summary, proposalsByStatus, contractsByStatus, topClients, ratings, rows] = await Promise.all([
    monthlySeries("SELECT DATE_FORMAT(released_at, '%Y-%m') AS ym, SUM(freelancer_amount) AS value FROM payments WHERE freelancer_id = ? AND status = 'released' AND released_at >= ? GROUP BY ym", [uid], months),
    monthlySeries("SELECT DATE_FORMAT(created_at, '%Y-%m') AS ym, COUNT(*) AS value FROM proposals WHERE freelancer_id = ? AND created_at >= ? GROUP BY ym", [uid], months),
    queryOne(
      `SELECT (SELECT COALESCE(SUM(freelancer_amount),0) FROM payments WHERE freelancer_id = ? AND status = 'released' AND released_at >= ?) AS earned,
              (SELECT COALESCE(SUM(platform_fee),0) FROM payments WHERE freelancer_id = ? AND status = 'released' AND released_at >= ?) AS fees,
              (SELECT COALESCE(SUM(amount),0) FROM payments WHERE freelancer_id = ? AND status IN ('held','release_pending')) AS pending,
              (SELECT COUNT(*) FROM proposals WHERE freelancer_id = ? AND created_at >= ?) AS proposals,
              (SELECT COUNT(*) FROM proposals WHERE freelancer_id = ? AND status = 'accepted' AND created_at >= ?) AS accepted,
              (SELECT COUNT(*) FROM contracts WHERE freelancer_id = ? AND status = 'completed' AND completed_at >= ?) AS completed`,
      [uid, start, uid, start, uid, uid, start, uid, start, uid, start]),
    query("SELECT status AS name, COUNT(*) AS value FROM proposals WHERE freelancer_id = ? AND created_at >= ? GROUP BY status", [uid, start]),
    query('SELECT status AS name, COUNT(*) AS value FROM contracts WHERE freelancer_id = ? GROUP BY status', [uid]),
    query(`SELECT u.full_name AS name, SUM(p.freelancer_amount) AS value FROM payments p JOIN users u ON u.id = p.client_id
            WHERE p.freelancer_id = ? AND p.status = 'released' AND p.released_at >= ? GROUP BY u.id ORDER BY value DESC LIMIT 5`, [uid, start]),
    queryOne(`SELECT COALESCE(AVG(rating_quality),0) AS quality, COALESCE(AVG(rating_communication),0) AS communication,
                     COALESCE(AVG(rating_timeliness),0) AS timeliness, COALESCE(AVG(rating_professionalism),0) AS professionalism, COUNT(*) AS count
                FROM reviews WHERE reviewee_id = ? AND is_hidden = 0`, [uid]),
    query(`SELECT p.receipt_number, p.released_at AS date, c.title AS contract, m.title AS milestone, u.full_name AS client,
                  p.amount AS gross, p.platform_fee AS fee, p.freelancer_amount AS net, p.status
             FROM payments p JOIN contracts c ON c.id = p.contract_id JOIN milestones m ON m.id = p.milestone_id JOIN users u ON u.id = p.client_id
            WHERE p.freelancer_id = ? AND p.status IN ('held','release_pending','released','refunded') AND p.created_at >= ? ORDER BY p.created_at DESC`, [uid, start]),
  ]);
  summary.success_rate = summary.proposals ? Math.round((summary.accepted / summary.proposals) * 100) : 0;
  return {
    summary,
    charts: { earnings, proposals, proposalsByStatus, contractsByStatus, topClients, ratings: ['quality', 'communication', 'timeliness', 'professionalism'].map((k) => ({ name: k, value: Math.round(Number(ratings[k]) * 100) / 100 })) },
    rows, title: 'Freelancer earnings report',
  };
}

async function clientReport(uid, months) {
  const start = startOf(months);
  const [spending, jobsPosted, summary, jobsByStatus, contractsByStatus, topFreelancers, byCategory, rows] = await Promise.all([
    monthlySeries("SELECT DATE_FORMAT(paid_at, '%Y-%m') AS ym, SUM(amount) AS value FROM payments WHERE client_id = ? AND status IN ('held','release_pending','released') AND paid_at >= ? GROUP BY ym", [uid], months),
    monthlySeries("SELECT DATE_FORMAT(created_at, '%Y-%m') AS ym, COUNT(*) AS value FROM jobs WHERE client_id = ? AND created_at >= ? GROUP BY ym", [uid], months),
    queryOne(
      `SELECT (SELECT COALESCE(SUM(amount),0) FROM payments WHERE client_id = ? AND status IN ('held','release_pending','released') AND paid_at >= ?) AS spent,
              (SELECT COALESCE(SUM(amount),0) FROM payments WHERE client_id = ? AND status IN ('held','release_pending')) AS held,
              (SELECT COALESCE(SUM(amount),0) FROM payments WHERE client_id = ? AND status = 'refunded' AND refunded_at >= ?) AS refunded,
              (SELECT COUNT(*) FROM jobs WHERE client_id = ? AND created_at >= ?) AS jobs,
              (SELECT COUNT(*) FROM proposals p JOIN jobs j ON j.id = p.job_id WHERE j.client_id = ? AND p.created_at >= ?) AS proposals,
              (SELECT COUNT(*) FROM contracts WHERE client_id = ? AND created_at >= ?) AS hires`,
      [uid, start, uid, uid, start, uid, start, uid, start, uid, start]),
    query('SELECT status AS name, COUNT(*) AS value FROM jobs WHERE client_id = ? GROUP BY status', [uid]),
    query('SELECT status AS name, COUNT(*) AS value FROM contracts WHERE client_id = ? GROUP BY status', [uid]),
    query(`SELECT u.full_name AS name, SUM(p.amount) AS value FROM payments p JOIN users u ON u.id = p.freelancer_id
            WHERE p.client_id = ? AND p.status IN ('held','release_pending','released') AND p.paid_at >= ? GROUP BY u.id ORDER BY value DESC LIMIT 5`, [uid, start]),
    query(`SELECT cat.name, SUM(p.amount) AS value FROM payments p JOIN contracts c ON c.id = p.contract_id JOIN jobs j ON j.id = c.job_id
             JOIN job_categories cat ON cat.id = j.category_id
            WHERE p.client_id = ? AND p.status IN ('held','release_pending','released') AND p.paid_at >= ? GROUP BY cat.id ORDER BY value DESC`, [uid, start]),
    query(`SELECT p.receipt_number, p.paid_at AS date, c.title AS contract, m.title AS milestone, u.full_name AS freelancer,
                  p.amount, p.platform_fee AS fee, p.status
             FROM payments p JOIN contracts c ON c.id = p.contract_id JOIN milestones m ON m.id = p.milestone_id JOIN users u ON u.id = p.freelancer_id
            WHERE p.client_id = ? AND p.status IN ('held','release_pending','released','refunded') AND p.created_at >= ? ORDER BY p.created_at DESC`, [uid, start]),
  ]);
  return { summary, charts: { spending, jobsPosted, jobsByStatus, contractsByStatus, topFreelancers, byCategory }, rows, title: 'Client spending report' };
}

async function adminReport(months) {
  const start = startOf(months);
  const [revenue, volume, registrations, jobsPosted, summary, byCategory, paymentsByStatus, disputesByStatus, topFreelancers, topClients, rows] = await Promise.all([
    monthlySeries("SELECT DATE_FORMAT(released_at, '%Y-%m') AS ym, SUM(platform_fee) AS value FROM payments WHERE status = 'released' AND released_at >= ? GROUP BY ym", [], months),
    monthlySeries("SELECT DATE_FORMAT(paid_at, '%Y-%m') AS ym, SUM(amount) AS value FROM payments WHERE status IN ('held','release_pending','released','refunded') AND paid_at >= ? GROUP BY ym", [], months),
    monthlySeries("SELECT DATE_FORMAT(created_at, '%Y-%m') AS ym, COUNT(*) AS value FROM users WHERE role <> 'admin' AND created_at >= ? GROUP BY ym", [], months),
    monthlySeries("SELECT DATE_FORMAT(created_at, '%Y-%m') AS ym, COUNT(*) AS value FROM jobs WHERE created_at >= ? GROUP BY ym", [], months),
    queryOne(
      `SELECT (SELECT COALESCE(SUM(platform_fee),0) FROM payments WHERE status = 'released' AND released_at >= ?) AS revenue,
              (SELECT COALESCE(SUM(amount),0) FROM payments WHERE status IN ('held','release_pending','released','refunded') AND paid_at >= ?) AS volume,
              (SELECT COALESCE(SUM(amount),0) FROM payments WHERE status IN ('held','release_pending')) AS held,
              (SELECT COALESCE(SUM(amount),0) FROM payments WHERE status = 'refunded' AND refunded_at >= ?) AS refunded,
              (SELECT COUNT(*) FROM users WHERE role <> 'admin' AND created_at >= ?) AS new_users,
              (SELECT COUNT(*) FROM jobs WHERE created_at >= ?) AS jobs,
              (SELECT COUNT(*) FROM contracts WHERE status = 'completed' AND completed_at >= ?) AS completed,
              (SELECT COUNT(*) FROM disputes WHERE created_at >= ?) AS disputes`,
      [start, start, start, start, start, start, start]),
    query(`SELECT c.name, COUNT(j.id) AS value FROM job_categories c JOIN jobs j ON j.category_id = c.id WHERE j.created_at >= ? GROUP BY c.id ORDER BY value DESC`, [start]),
    query('SELECT status AS name, COUNT(*) AS value FROM payments WHERE created_at >= ? GROUP BY status', [start]),
    query('SELECT status AS name, COUNT(*) AS value FROM disputes GROUP BY status'),
    query(`SELECT u.full_name AS name, SUM(p.freelancer_amount) AS value FROM payments p JOIN users u ON u.id = p.freelancer_id
            WHERE p.status = 'released' AND p.released_at >= ? GROUP BY u.id ORDER BY value DESC LIMIT 5`, [start]),
    query(`SELECT u.full_name AS name, SUM(p.amount) AS value FROM payments p JOIN users u ON u.id = p.client_id
            WHERE p.status IN ('held','release_pending','released') AND p.paid_at >= ? GROUP BY u.id ORDER BY value DESC LIMIT 5`, [start]),
    query(`SELECT p.receipt_number, p.created_at AS date, cu.full_name AS client, fu.full_name AS freelancer, c.title AS contract,
                  p.amount, p.platform_fee AS fee, p.gateway, p.status
             FROM payments p JOIN contracts c ON c.id = p.contract_id JOIN users cu ON cu.id = p.client_id JOIN users fu ON fu.id = p.freelancer_id
            WHERE p.created_at >= ? ORDER BY p.created_at DESC LIMIT 2000`, [start]),
  ]);
  return { summary, charts: { revenue, volume, registrations, jobsPosted, byCategory, paymentsByStatus, disputesByStatus, topFreelancers, topClients }, rows, title: 'Platform report' };
}

const build = (user, months) => (user.role === 'admin' ? adminReport(months) : user.role === 'client' ? clientReport(user.id, months) : freelancerReport(user.id, months));

export async function getReport(req, res) {
  const months = monthsOf(req.query);
  const r = await build(req.user, months);
  ok(res, { ...r, months, rows: r.rows.slice(0, 50), rowCount: r.rows.length });
}

export async function exportReport(req, res) {
  const months = monthsOf(req.query);
  const r = await build(req.user, months);
  const stamp = new Date().toISOString().slice(0, 10);
  logReq(req, 'report.exported', 'report', null, { format: req.query.format, months });

  if (req.query.format !== 'pdf') {
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="report-${req.user.role}-${stamp}.csv"`);
    return res.send(toCsv(r.rows));
  }

  const doc = new PDFDocument({ size: 'A4', margin: 40, bufferPages: true });
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="report-${req.user.role}-${stamp}.pdf"`);
  doc.pipe(res);
  const L = 40;
  const W = 515;
  const ink = '#0f172a';
  const muted = '#64748b';
  const isMoneyKey = (k) => /earned|fees|pending|spent|held|refunded|revenue|volume|gross|fee|net|amount/.test(k);
  const fmt = (k, v) => {
    if (v === null || v === undefined) return '-';
    if (k === 'success_rate') return `${v}%`;
    if (isMoneyKey(k) && !Number.isNaN(Number(v))) return `INR ${Number(v).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
    if (v instanceof Date) return v.toISOString().slice(0, 10);
    if (/date/.test(k) && v) return String(v).slice(0, 10);
    return String(v);
  };

  // Title block
  doc.rect(0, 0, 595, 70).fill('#0f2a4a');
  doc.fillColor('#ffffff').fontSize(18).text(`FreelanceHub - ${r.title}`, L, 22);
  doc.fillColor('#aec3df').fontSize(9).text(`${req.user.full_name}  |  last ${months} months  |  generated ${new Date().toLocaleString('en-IN')}`, L, 46);
  doc.y = 90;

  // Summary tiles (3 per row)
  const entries = Object.entries(r.summary);
  const tileW = (W - 20) / 3;
  entries.forEach(([k, v], i) => {
    const x = L + (i % 3) * (tileW + 10);
    const y = 90 + Math.floor(i / 3) * 52;
    doc.roundedRect(x, y, tileW, 44, 6).fill('#f1f5f9');
    doc.fillColor(muted).fontSize(8).text(k.replace(/_/g, ' '), x + 10, y + 8, { width: tileW - 20 });
    doc.fillColor(ink).fontSize(13).text(fmt(k, v), x + 10, y + 20, { width: tileW - 20 });
  });
  doc.y = 90 + Math.ceil(entries.length / 3) * 52 + 10;

  // Monthly bar chart
  const seriesKey = Object.keys(r.charts).find((k) => Array.isArray(r.charts[k]) && r.charts[k][0]?.month);
  if (seriesKey) {
    const series = r.charts[seriesKey];
    const max = Math.max(1, ...series.map((p) => Number(p.value)));
    doc.fillColor(ink).fontSize(12).text(`Monthly ${seriesKey}`, L, doc.y);
    const top = doc.y + 8;
    const h = 110;
    const bw = W / series.length;
    doc.moveTo(L, top + h).lineTo(L + W, top + h).strokeColor('#e2e8f0').stroke();
    series.forEach((p, i) => {
      const bh = (Number(p.value) / max) * (h - 14);
      const x = L + i * bw + bw * 0.2;
      if (bh > 0) doc.rect(x, top + h - bh, bw * 0.6, bh).fill('#2f5a94');
      doc.fillColor(muted).fontSize(6).text(p.month, L + i * bw, top + h + 3, { width: bw, align: 'center' });
    });
    doc.fillColor(muted).fontSize(7).text(`max ${fmt(seriesKey, max)}`, L, top - 2, { width: W, align: 'right' });
    doc.y = top + h + 22;
  }

  // Transactions table
  doc.fillColor(ink).fontSize(12).text(`Transactions (${r.rows.length})`, L, doc.y);
  doc.moveDown(0.4);
  if (!r.rows.length) {
    doc.fillColor(muted).fontSize(9).text('No transactions in this period.');
  } else {
    const cols = Object.keys(r.rows[0]);
    const colW = W / cols.length;
    const header = () => {
      const y = doc.y;
      doc.rect(L, y, W, 16).fill('#e2e8f0');
      cols.forEach((c, i) => doc.fillColor('#334155').fontSize(7).text(c.replace(/_/g, ' '), L + i * colW + 3, y + 5, { width: colW - 6, lineBreak: false, ellipsis: true }));
      doc.y = y + 18;
    };
    header();
    r.rows.slice(0, 400).forEach((row, ri) => {
      if (doc.y > 790) { doc.addPage(); doc.y = 40; header(); }
      const y = doc.y;
      if (ri % 2) doc.rect(L, y - 2, W, 14).fill('#f8fafc');
      cols.forEach((c, i) => doc.fillColor(ink).fontSize(7).text(fmt(c, row[c]), L + i * colW + 3, y + 1, { width: colW - 6, lineBreak: false, ellipsis: true }));
      doc.y = y + 14;
    });
    if (r.rows.length > 400) doc.moveDown().fillColor(muted).fontSize(8).text(`${r.rows.length - 400} more rows - use the CSV export for the full list.`, L);
  }
  const range = doc.bufferedPageRange();
  for (let i = range.start; i < range.start + range.count; i += 1) {
    doc.switchToPage(i);
    doc.fillColor('#94a3b8').fontSize(7).text(`Page ${i + 1} of ${range.count}`, L, 815, { width: W, align: 'right', lineBreak: false });
  }
  doc.end();
  return undefined;
}
