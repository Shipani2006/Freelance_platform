// Creates the database, tables and reference data from schema.sql + seed.sql.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mysql from 'mysql2/promise';
import { env } from '../src/config/env.js';

const dir = path.dirname(fileURLToPath(import.meta.url));
const { database, ...conn } = env.db;

const connection = await mysql.createConnection({ ...conn, multipleStatements: true });
try {
  for (const file of ['schema.sql', 'seed.sql']) {
    const sql = (await fs.readFile(path.join(dir, file), 'utf8')).replaceAll('freelance_marketplace', database);
    await connection.query(sql);
    console.log(`Applied ${file}`);
  }
  console.log(`Database "${database}" is ready.`);
} catch (err) {
  console.error('DB init failed:', err.message);
  process.exitCode = 1;
} finally {
  await connection.end();
}
