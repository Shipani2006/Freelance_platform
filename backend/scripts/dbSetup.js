// Drops & recreates the database, then loads reference data and the generated demo data.
//
//   npm run db:setup                    schema.sql + seed.sql (reference data) + demo data
//   npm run db:setup -- --no-seed       schema.sql + seed.sql (categories, skills, settings) - no demo users/jobs
//   npm run db:setup -- --schema-only   schema.sql only (empty tables)
//
// Demo data is produced by scripts/demoData.js (deterministic, fixed random seed). It is written to
// database/demo_data.sql (so it can be inspected or loaded with the mysql CLI) and then executed.
// Timestamps inside it are relative to NOW(), so re-running db:setup always gives fresh-looking data.
import fs from 'node:fs/promises';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { env } from '../config/env.js';
import { writeDemoSql } from './demoData.js';

const dbDir = path.join(env.rootDir, '..', 'database');
const { database, ...conn } = env.db;
const schemaOnly = process.argv.includes('--schema-only');
const noDemo = schemaOnly || process.argv.includes('--no-seed');

/** Small placeholder PDFs so the admin can open the demo verification documents. */
async function writeVerificationFiles(files) {
  const dir = path.join(env.uploadDir || path.join(env.rootDir, 'uploads'), 'verifications');
  await fs.mkdir(dir, { recursive: true });
  for (const f of files) {
    const text = `FreelanceHub DEMO document - ${f.user} - ${f.docType.replace('_', ' ')} (placeholder, not a real document)`;
    const stream = `BT /F1 14 Tf 40 780 Td (${text.replace(/[()\\]/g, '')}) Tj ET`;
    const objs = [
      '<< /Type /Catalog /Pages 2 0 R >>',
      '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
      '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
      '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ];
    let pdf = '%PDF-1.4\n';
    const offsets = [];
    objs.forEach((o, i) => { offsets.push(pdf.length); pdf += `${i + 1} 0 obj\n${o}\nendobj\n`; });
    const xref = pdf.length;
    pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')}`;
    pdf += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    await fs.writeFile(path.join(dir, f.fileName), pdf);
  }
}

const connection = await mysql.createConnection({ ...conn, multipleStatements: true });
try {
  const files = schemaOnly ? ['schema.sql'] : ['schema.sql', 'seed.sql'];
  let demo = null;
  if (!noDemo) {
    demo = writeDemoSql(path.join(dbDir, 'demo_data.sql'));
    files.push('demo_data.sql');
  }
  for (const file of files) {
    let sql = await fs.readFile(path.join(dbDir, file), 'utf8');
    if (database !== 'freelance_marketplace') sql = sql.replaceAll('freelance_marketplace', database);
    await connection.query(sql);
    console.log(`Applied ${file}`);
  }
  if (demo) {
    await writeVerificationFiles(demo.verificationFiles);
    const c = demo.counts;
    console.log(`Demo data: ${c.users} users, ${c.jobs} jobs, ${c.proposals} proposals, ${c.contracts} contracts, ${c.milestones} milestones, `
      + `${c.payments} payments, ${c.transactions} ledger rows, ${c.reviews} reviews, ${c.disputes} disputes, ${c.messages} messages, ${c.notifications} notifications`);
  }
  console.log(`Database "${database}" is ready.`);
} catch (err) {
  console.error('Database setup failed:', err.message);
  process.exitCode = 1;
} finally {
  await connection.end();
}
