import { Router } from 'express';
import type Database from 'better-sqlite3';

/**
 * Create companies listing router.
 */
export function createCompaniesRouter(db: Database.Database): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    const companies = db
      .prepare(
        `SELECT c.id, c.name, c.slug, c.domain, c.tone, c.status,
                (SELECT COUNT(*) FROM kb_cards k WHERE k.company_id = c.id) AS cardCount,
                (SELECT COUNT(*) FROM conflicts cf WHERE cf.company_id = c.id AND cf.status = 'open') AS openConflicts
         FROM companies c
         ORDER BY CASE c.slug WHEN 'netbridge' THEN 0 WHEN 'washwell' THEN 1 ELSE 2 END`,
      )
      .all();

    res.json({ companies });
  });

  return router;
}
