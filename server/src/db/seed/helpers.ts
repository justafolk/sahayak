import type Database from 'better-sqlite3';

export interface SeedCompanyInput {
  id: string;
  name: string;
  slug: string;
  domain: string;
  tone: string;
  hours: { start: string; end: string; tz: string; note: string };
  escalationContacts: Array<{ name: string; role: string; phone: string }>;
  status: 'draft' | 'live';
}

export interface SeedCardInput {
  id: string;
  companyId: string;
  productId?: string | null;
  type: 'product' | 'indicator' | 'error_code' | 'fix_flow' | 'safety' | 'escalation_rule';
  title: string;
  fields: Record<string, unknown>;
  sourceDocId?: string | null;
  sourcePage?: number | null;
  snippet: string;
  status: 'draft' | 'verified' | 'conflict';
  approver?: string | null;
  version?: number;
}

export const SEED_TIMESTAMP = '2026-01-15T10:00:00.000Z';

/**
 * Insert a company row.
 */
export function insertCompany(db: Database.Database, company: SeedCompanyInput): void {
  db.prepare(
    `INSERT INTO companies (id, name, slug, domain, tone, hours_json, escalation_contacts_json, status)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    company.id,
    company.name,
    company.slug,
    company.domain,
    company.tone,
    JSON.stringify(company.hours),
    JSON.stringify(company.escalationContacts),
    company.status,
  );
}

/**
 * Insert a KB card and its initial version history row.
 */
export function insertCard(db: Database.Database, card: SeedCardInput): void {
  const version = card.version ?? 1;
  const fieldsJson = JSON.stringify(card.fields);
  db.prepare(
    `INSERT INTO kb_cards (
      id, company_id, product_id, type, title, fields_json,
      source_doc_id, source_page, snippet, status, approver, version, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    card.id,
    card.companyId,
    card.productId ?? null,
    card.type,
    card.title,
    fieldsJson,
    card.sourceDocId ?? null,
    card.sourcePage ?? null,
    card.snippet,
    card.status,
    card.approver ?? null,
    version,
    SEED_TIMESTAMP,
    SEED_TIMESTAMP,
  );

  db.prepare(
    `INSERT INTO kb_versions (id, card_id, version, fields_json, changed_by, reason, at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
  ).run(
    `ver_${card.id}_v${version}`,
    card.id,
    version,
    fieldsJson,
    'seed-importer',
    'Initial knowledge base import',
    SEED_TIMESTAMP,
  );
}

/**
 * Insert company rule key/value pairs.
 */
export function insertRules(
  db: Database.Database,
  companyId: string,
  rules: Record<string, unknown>,
): void {
  const stmt = db.prepare(`INSERT INTO rules (company_id, key, value_json) VALUES (?, ?, ?)`);
  for (const [key, value] of Object.entries(rules)) {
    stmt.run(companyId, key, JSON.stringify(value));
  }
}
