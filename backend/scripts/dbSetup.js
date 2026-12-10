// Drops & recreates the database from database/schema.sql, then loads database/seed.sql.
// Usage: npm run db:setup            (schema + reference data + demo data)
//        npm run db:setup -- --no-seed
import fs from 'node:fs/promises';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { env } from '../config/env.js';

const dbDir = path.join(env.rootDir, '..', 'database');
const { database, ...conn } = env.db;
const files = process.argv.includes('--no-seed') ? ['schema.sql'] : ['schema.sql', 'seed.sql'];

const connection = await mysql.createConnection({ ...conn, multipleStatements: true });
try {
  for (const file of files) {
    let sql = await fs.readFile(path.join(dbDir, file), 'utf8');
    if (database !== 'freelance_marketplace') sql = sql.replaceAll('freelance_marketplace', database);
    await connection.query(sql);
    console.log(`Applied ${file}`);
  }
  console.log(`Database "${database}" is ready.`);
} catch (err) {
  console.error('Database setup failed:', err.message);
  process.exitCode = 1;
} finally {
  await connection.end();
}
