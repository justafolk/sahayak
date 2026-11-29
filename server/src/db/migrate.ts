import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import Database from 'better-sqlite3';
import { seedIfEmpty } from './seed/index.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/**
 * Resolve the SQLite database file path from env or local default.
 */
export function resolveDbPath(): string {
  return process.env.DB_PATH || path.resolve(process.cwd(), 'data', 'sahayak.db');
}

/**
 * Open, migrate, and auto-seed the SQLite database.
 */
export function initDatabase(customPath?: string): Database.Database {
  const dbPath = customPath ?? resolveDbPath();
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }

  const db = new Database(dbPath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');

  const schemaSql = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  db.exec(schemaSql);
  seedIfEmpty(db);

  return db;
}
