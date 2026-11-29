import type Database from 'better-sqlite3';
import { seedNetBridge } from './netbridge.js';
import { seedDemoPhotos, seedStubCompanies } from './stubs.js';

/**
 * Populate initial seed data when the database has no companies yet.
 */
export function seedIfEmpty(db: Database.Database): void {
  const row = db.prepare('SELECT COUNT(*) AS count FROM companies').get() as { count: number };
  if (row.count > 0) {
    return;
  }

  const runSeed = db.transaction(() => {
    seedNetBridge(db);
    seedStubCompanies(db);
    seedDemoPhotos(db);
  });

  runSeed();
}
