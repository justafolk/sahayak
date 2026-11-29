import crypto from 'node:crypto';
import { Router } from 'express';
import type Database from 'better-sqlite3';
import { AgentEngine } from '../agent/engine.js';
import type { TraceBus } from '../agent/trace.js';
import { resolveConflict } from '../kb/conflicts.js';
import { computeCoverage, type CardType } from '../kb/coverage.js';
import { parseErrorTableText } from '../kb/parser.js';

interface CompanyDbRow {
  id: string;
  name: string;
  slug: string;
  domain: string;
  tone: string;
  hours_json: string;
  escalation_contacts_json: string;
  status: 'draft' | 'live';
}

interface ProductDbRow {
  id: string;
  company_id: string;
  name: string;
  model_codes_json: string;
  category: string;
  image_hint: string | null;
}

interface DocumentDbRow {
  id: string;
  company_id: string;
  title: string;
  kind: string;
  pages: number;
  status: string;
  ingested_at: string;
}

interface CardDbRow {
  id: string;
  company_id: string;
  product_id: string | null;
  type: CardType;
  title: string;
  fields_json: string;
  source_doc_id: string | null;
  source_page: number | null;
  snippet: string;
  status: 'draft' | 'verified' | 'conflict';
  approver: string | null;
  version: number;
  created_at: string;
  updated_at: string;
}

interface VersionDbRow {
  id: string;
  card_id: string;
  version: number;
  fields_json: string;
  changed_by: string;
  reason: string;
  at: string;
}

const EDITABLE_RULE_KEYS = [
  'ai_may_resolve_alone',
  'always_escalate',
  'tone',
  'hours',
  'escalation_contacts',
  'max_failed_understandings',
  'silence_seconds',
] as const;

function parseJsonSafe<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function hydrateCard(
  db: Database.Database,
  card: CardDbRow,
  docTitles: Map<string, string>,
) {
  const versions = db
    .prepare(
      `SELECT id, card_id, version, fields_json, changed_by, reason, at
       FROM kb_versions WHERE card_id = ? ORDER BY version DESC`,
    )
    .all(card.id) as VersionDbRow[];

  return {
    id: card.id,
    companyId: card.company_id,
    productId: card.product_id,
    type: card.type,
    title: card.title,
    fields: parseJsonSafe<Record<string, unknown>>(card.fields_json, {}),
    sourceDocId: card.source_doc_id,
    sourceDocTitle: card.source_doc_id ? (docTitles.get(card.source_doc_id) ?? null) : null,
    sourcePage: card.source_page,
    snippet: card.snippet,
    status: card.status,
    approver: card.approver,
    version: card.version,
    createdAt: card.created_at,
    updatedAt: card.updated_at,
    versions: versions.map((v) => ({
      id: v.id,
      version: v.version,
      fields: parseJsonSafe<Record<string, unknown>>(v.fields_json, {}),
      changedBy: v.changed_by,
      reason: v.reason,
      at: v.at,
    })),
  };
}

function readCompanyRules(db: Database.Database, companyId: string): Record<string, unknown> {
  const rows = db
    .prepare(`SELECT key, value_json FROM rules WHERE company_id = ?`)
    .all(companyId) as Array<{ key: string; value_json: string }>;

  const result: Record<string, unknown> = {};
  for (const row of rows) {
    if (row.key === 'studio_test_call_passed') continue;
    result[row.key] = parseJsonSafe<unknown>(row.value_json, null);
  }
  return result;
}

interface TestCallStepResult {
  step: string;
  input: string;
  expectedState: string;
  actualState: string;
  kbCardIds: string[];
  passed: boolean;
}

function runGoldenTestCall(
  db: Database.Database,
  traceBus: TraceBus,
  companySlug: string,
): { passed: boolean; steps: TestCallStepResult[]; details: string } {
  const engine = new AgentEngine(db, traceBus);
  const { sessionId } = engine.createSession(companySlug, 'call');
  const steps: TestCallStepResult[] = [];

  if (companySlug === 'netbridge') {
    const plan: Array<{
      label: string;
      input: { text?: string; demoPhotoId?: string };
      expectedState: string;
      requireKb?: boolean;
    }> = [
      {
        label: '1. Symptom in Hinglish',
        input: { text: 'WiFi nahi chal raha, laal light jal rahi hai.' },
        expectedState: 'IDENTIFY_PRODUCT',
        requireKb: true,
      },
      {
        label: '2. Router label photo',
        input: { demoPhotoId: 'router_label' },
        expectedState: 'NEED_VISUAL',
        requireKb: true,
      },
      {
        label: '3. Router LEDs photo (INTERNET red)',
        input: { demoPhotoId: 'router_internet_red' },
        expectedState: 'VISION_CONFIRM',
        requireKb: true,
      },
      {
        label: '4. Confirm LEDs -> Step 1',
        input: { text: 'haan' },
        expectedState: 'STEP_1',
        requireKb: true,
      },
      {
        label: '5. Step 2',
        input: { text: 'ho gaya' },
        expectedState: 'STEP_2',
        requireKb: true,
      },
      {
        label: '6. Step 3',
        input: { text: 'ho gaya' },
        expectedState: 'STEP_3',
        requireKb: true,
      },
      {
        label: '7. Step 4',
        input: { text: 'ho gaya' },
        expectedState: 'STEP_4',
        requireKb: true,
      },
      {
        label: '8. Verify -> SOLVED',
        input: { text: 'ab chal raha hai' },
        expectedState: 'SOLVED',
        requireKb: true,
      },
    ];

    for (const item of plan) {
      const res = engine.processTurn({ sessionId, ...item.input });
      const kbCardIds = res.replies.flatMap((r) => r.kbCardIds);
      const passed =
        res.ui.state === item.expectedState && (!item.requireKb || kbCardIds.length > 0);
      steps.push({
        step: item.label,
        input: item.input.text ?? `[photo: ${item.input.demoPhotoId}]`,
        expectedState: item.expectedState,
        actualState: res.ui.state,
        kbCardIds,
        passed,
      });
    }
  } else if (companySlug === 'washwell') {
    const t1 = engine.processTurn({ sessionId, text: 'Washer shows E3 error' });
    steps.push({
      step: '1. Report E3 error',
      input: 'Washer shows E3 error',
      expectedState: 'STEP_1',
      actualState: t1.ui.state,
      kbCardIds: t1.replies.flatMap((r) => r.kbCardIds),
      passed: t1.ui.state === 'STEP_1' && t1.replies.flatMap((r) => r.kbCardIds).length > 0,
    });
    const t2 = engine.processTurn({ sessionId, text: 'done, working now' });
    steps.push({
      step: '2. Confirm resolved',
      input: 'done, working now',
      expectedState: 'SOLVED',
      actualState: t2.ui.state,
      kbCardIds: t2.replies.flatMap((r) => r.kbCardIds),
      passed: t2.ui.state === 'SOLVED',
    });
  } else {
    const t1 = engine.processTurn({ sessionId, text: 'My tasks are stuck syncing' });
    steps.push({
      step: '1. Report sync issue',
      input: 'My tasks are stuck syncing',
      expectedState: 'STEP_1',
      actualState: t1.ui.state,
      kbCardIds: t1.replies.flatMap((r) => r.kbCardIds),
      passed: t1.ui.state === 'STEP_1' && t1.replies.flatMap((r) => r.kbCardIds).length > 0,
    });
    const t2 = engine.processTurn({ sessionId, text: 'working now' });
    steps.push({
      step: '2. Confirm resolved',
      input: 'working now',
      expectedState: 'SOLVED',
      actualState: t2.ui.state,
      kbCardIds: t2.replies.flatMap((r) => r.kbCardIds),
      passed: t2.ui.state === 'SOLVED',
    });
  }

  const passed = steps.length > 0 && steps.every((s) => s.passed);
  const details = passed
    ? `All ${steps.length} golden-path turn(s) passed against ScriptedBrain with KB citations.`
    : `${steps.filter((s) => !s.passed).length} of ${steps.length} turn(s) failed.`;

  return { passed, steps, details };
}

/**
 * Create Company Studio, KB, Coverage, Conflicts, and Rules router (mounted at /api).
 */
export function createStudioRouter(db: Database.Database, traceBus: TraceBus): Router {
  const router = Router();

  router.get('/companies/:slug/kb', (req, res) => {
    const company = db
      .prepare(`SELECT * FROM companies WHERE slug = ?`)
      .get(req.params.slug) as CompanyDbRow | undefined;

    if (!company) {
      res.status(404).json({ error: `Company not found: ${req.params.slug}` });
      return;
    }

    const products = db
      .prepare(`SELECT * FROM products WHERE company_id = ?`)
      .all(company.id) as ProductDbRow[];

    const documents = db
      .prepare(`SELECT * FROM documents WHERE company_id = ? ORDER BY ingested_at DESC`)
      .all(company.id) as DocumentDbRow[];

    const docTitles = new Map(documents.map((d) => [d.id, d.title]));

    const cardRows = db
      .prepare(`SELECT * FROM kb_cards WHERE company_id = ? ORDER BY updated_at DESC, id ASC`)
      .all(company.id) as CardDbRow[];

    const conflicts = db
      .prepare(`SELECT * FROM conflicts WHERE company_id = ? ORDER BY status ASC, at DESC`)
      .all(company.id);

    const rules = readCompanyRules(db, company.id);
    const coverage = computeCoverage(db, company.slug);

    res.json({
      company: {
        id: company.id,
        name: company.name,
        slug: company.slug,
        domain: company.domain,
        tone: company.tone,
        hours: parseJsonSafe<Record<string, unknown>>(company.hours_json, {}),
        escalationContacts: parseJsonSafe<Array<{ name: string; role: string; phone: string }>>(
          company.escalation_contacts_json,
          [],
        ),
        status: company.status,
      },
      products: products.map((p) => ({
        id: p.id,
        companyId: p.company_id,
        name: p.name,
        modelCodes: parseJsonSafe<string[]>(p.model_codes_json, []),
        category: p.category,
        imageHint: p.image_hint,
      })),
      documents,
      cards: cardRows.map((c) => hydrateCard(db, c, docTitles)),
      conflicts,
      rules,
      coverage,
    });
  });

  router.post('/kb/cards', (req, res) => {
    const { companySlug, productId, type, title, fields, snippet, reason } = req.body as {
      companySlug?: string;
      productId?: string | null;
      type?: CardType;
      title?: string;
      fields?: Record<string, unknown>;
      snippet?: string;
      reason?: string;
    };

    if (!companySlug || !type || !title) {
      res.status(400).json({ error: 'companySlug, type, and title are required' });
      return;
    }

    const company = db
      .prepare(`SELECT id, slug FROM companies WHERE slug = ?`)
      .get(companySlug) as { id: string; slug: string } | undefined;

    if (!company) {
      res.status(404).json({ error: `Company not found: ${companySlug}` });
      return;
    }

    const now = new Date().toISOString();
    const cardId = `card_${company.slug}_${crypto.randomUUID().slice(0, 8)}`;
    const fieldsJson = JSON.stringify(fields ?? {});
    const cardSnippet = (snippet ?? title).trim();

    db.prepare(
      `INSERT INTO kb_cards (
        id, company_id, product_id, type, title, fields_json,
        source_doc_id, source_page, snippet, status, approver, version, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, ?, 'draft', NULL, 1, ?, ?)`,
    ).run(cardId, company.id, productId ?? null, type, title.trim(), fieldsJson, cardSnippet, now, now);

    db.prepare(
      `INSERT INTO kb_versions (id, card_id, version, fields_json, changed_by, reason, at)
       VALUES (?, ?, 1, ?, ?, ?, ?)`,
    ).run(
      `ver_${cardId}_v1`,
      cardId,
      fieldsJson,
      'studio-interview',
      reason ?? 'Created from Studio gap interview',
      now,
    );

    const inserted = db.prepare(`SELECT * FROM kb_cards WHERE id = ?`).get(cardId) as CardDbRow;
    const coverage = computeCoverage(db, company.slug);
    res.status(201).json({
      card: hydrateCard(db, inserted, new Map()),
      coverage,
    });
  });

  router.patch('/kb/cards/:id', (req, res) => {
    const card = db
      .prepare(`SELECT * FROM kb_cards WHERE id = ?`)
      .get(req.params.id) as CardDbRow | undefined;

    if (!card) {
      res.status(404).json({ error: `Card not found: ${req.params.id}` });
      return;
    }

    const { title, fields, snippet, sourcePage, status, changedBy, reason } = req.body as {
      title?: string;
      fields?: Record<string, unknown>;
      snippet?: string;
      sourcePage?: number | null;
      status?: 'draft' | 'verified' | 'conflict';
      changedBy?: string;
      reason?: string;
    };

    const now = new Date().toISOString();
    const newVersion = card.version + 1;
    const nextTitle = title !== undefined ? title.trim() : card.title;
    const nextFieldsJson = fields !== undefined ? JSON.stringify(fields) : card.fields_json;
    const nextSnippet = snippet !== undefined ? snippet : card.snippet;
    const nextSourcePage = sourcePage !== undefined ? sourcePage : card.source_page;
    const nextStatus = status ?? card.status;
    const actor = changedBy?.trim() || 'Studio Editor';

    db.prepare(
      `UPDATE kb_cards
       SET title = ?, fields_json = ?, snippet = ?, source_page = ?, status = ?, version = ?, updated_at = ?
       WHERE id = ?`,
    ).run(
      nextTitle,
      nextFieldsJson,
      nextSnippet,
      nextSourcePage,
      nextStatus,
      newVersion,
      now,
      card.id,
    );

    db.prepare(
      `INSERT INTO kb_versions (id, card_id, version, fields_json, changed_by, reason, at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      `ver_${card.id}_v${newVersion}_${crypto.randomUUID().slice(0, 6)}`,
      card.id,
      newVersion,
      nextFieldsJson,
      actor,
      reason?.trim() || 'Edited in Company Studio',
      now,
    );

    const updated = db.prepare(`SELECT * FROM kb_cards WHERE id = ?`).get(card.id) as CardDbRow;
    const company = db
      .prepare(`SELECT slug FROM companies WHERE id = ?`)
      .get(card.company_id) as { slug: string };
    const docs = db
      .prepare(`SELECT id, title FROM documents WHERE company_id = ?`)
      .all(card.company_id) as Array<{ id: string; title: string }>;
    const docTitles = new Map(docs.map((d) => [d.id, d.title]));

    res.json({
      card: hydrateCard(db, updated, docTitles),
      coverage: computeCoverage(db, company.slug),
    });
  });

  router.post('/kb/cards/:id/verify', (req, res) => {
    const card = db
      .prepare(`SELECT * FROM kb_cards WHERE id = ?`)
      .get(req.params.id) as CardDbRow | undefined;

    if (!card) {
      res.status(404).json({ error: `Card not found: ${req.params.id}` });
      return;
    }

    const { approver } = (req.body ?? {}) as { approver?: string };
    const reviewer = approver?.trim() || 'Priya Nair (Lead Ops)';
    const now = new Date().toISOString();
    const newVersion = card.version + 1;

    db.prepare(
      `UPDATE kb_cards
       SET status = 'verified', approver = ?, version = ?, updated_at = ?
       WHERE id = ?`,
    ).run(reviewer, newVersion, now, card.id);

    db.prepare(
      `INSERT INTO kb_versions (id, card_id, version, fields_json, changed_by, reason, at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    ).run(
      `ver_${card.id}_v${newVersion}_${crypto.randomUUID().slice(0, 6)}`,
      card.id,
      newVersion,
      card.fields_json,
      reviewer,
      'Verified in Company Studio',
      now,
    );

    const updated = db.prepare(`SELECT * FROM kb_cards WHERE id = ?`).get(card.id) as CardDbRow;
    const company = db
      .prepare(`SELECT slug FROM companies WHERE id = ?`)
      .get(card.company_id) as { slug: string };
    const docs = db
      .prepare(`SELECT id, title FROM documents WHERE company_id = ?`)
      .all(card.company_id) as Array<{ id: string; title: string }>;
    const docTitles = new Map(docs.map((d) => [d.id, d.title]));

    res.json({
      card: hydrateCard(db, updated, docTitles),
      coverage: computeCoverage(db, company.slug),
    });
  });

  router.get('/kb/conflicts', (req, res) => {
    const slug = typeof req.query.company === 'string' ? req.query.company : undefined;
    if (slug) {
      const company = db
        .prepare(`SELECT id FROM companies WHERE slug = ?`)
        .get(slug) as { id: string } | undefined;
      if (!company) {
        res.status(404).json({ error: `Company not found: ${slug}` });
        return;
      }
      const conflicts = db
        .prepare(`SELECT * FROM conflicts WHERE company_id = ? ORDER BY status ASC, at DESC`)
        .all(company.id);
      res.json({ conflicts });
      return;
    }

    const conflicts = db
      .prepare(`SELECT * FROM conflicts ORDER BY status ASC, at DESC`)
      .all();
    res.json({ conflicts });
  });

  router.post('/kb/conflicts/:id/resolve', (req, res) => {
    const { resolution, resolvedBy } = (req.body ?? {}) as {
      resolution?: string;
      resolvedBy?: string;
    };

    if (!resolution || !resolution.trim()) {
      res.status(400).json({ error: 'resolution is required' });
      return;
    }

    try {
      const result = resolveConflict(
        db,
        req.params.id,
        resolution.trim(),
        resolvedBy?.trim() || 'Priya Nair (Lead Ops)',
      );
      const company = db
        .prepare(`SELECT slug FROM companies WHERE id = ?`)
        .get(result.conflict.company_id) as { slug: string };

      const coverage = computeCoverage(db, company.slug);
      const docs = db
        .prepare(`SELECT id, title FROM documents WHERE company_id = ?`)
        .all(result.conflict.company_id) as Array<{ id: string; title: string }>;
      const docTitles = new Map(docs.map((d) => [d.id, d.title]));

      res.json({
        conflict: result.conflict,
        card: hydrateCard(db, result.card as CardDbRow, docTitles),
        coverage,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to resolve conflict';
      res.status(404).json({ error: msg });
    }
  });

  router.post('/kb/parse', (req, res) => {
    const { companySlug, text, productId } = (req.body ?? {}) as {
      companySlug?: string;
      text?: string;
      productId?: string | null;
    };

    if (!companySlug || !text || !text.trim()) {
      res.status(400).json({ error: 'companySlug and text are required' });
      return;
    }

    const company = db
      .prepare(`SELECT id, slug FROM companies WHERE slug = ?`)
      .get(companySlug) as { id: string; slug: string } | undefined;

    if (!company) {
      res.status(404).json({ error: `Company not found: ${companySlug}` });
      return;
    }

    const parsed = parseErrorTableText(text);
    if (parsed.length === 0) {
      res.status(400).json({ error: 'No valid error code rows found in pasted text' });
      return;
    }

    const defaultProduct = productId
      ? productId
      : ((
          db
            .prepare(`SELECT id FROM products WHERE company_id = ? LIMIT 1`)
            .get(company.id) as { id: string } | undefined
        )?.id ?? null);

    const now = new Date().toISOString();
    const insertedCards: ReturnType<typeof hydrateCard>[] = [];

    const tx = db.transaction(() => {
      for (const item of parsed) {
        const cardId = `card_${company.slug}_err_${crypto.randomUUID().slice(0, 8)}`;
        const fieldsJson = JSON.stringify(item.fields);

        db.prepare(
          `INSERT INTO kb_cards (
            id, company_id, product_id, type, title, fields_json,
            source_doc_id, source_page, snippet, status, approver, version, created_at, updated_at
          ) VALUES (?, ?, ?, 'error_code', ?, ?, NULL, ?, ?, 'draft', NULL, 1, ?, ?)`,
        ).run(
          cardId,
          company.id,
          defaultProduct,
          item.title,
          fieldsJson,
          item.sourcePage,
          item.snippet,
          now,
          now,
        );

        db.prepare(
          `INSERT INTO kb_versions (id, card_id, version, fields_json, changed_by, reason, at)
           VALUES (?, ?, 1, ?, 'paste-parser', ?, ?)`,
        ).run(`ver_${cardId}_v1`, cardId, fieldsJson, item.source, now);

        const row = db.prepare(`SELECT * FROM kb_cards WHERE id = ?`).get(cardId) as CardDbRow;
        insertedCards.push(hydrateCard(db, row, new Map()));
      }
    });

    tx();

    res.status(201).json({
      cards: insertedCards,
      count: insertedCards.length,
      coverage: computeCoverage(db, company.slug),
    });
  });

  router.get('/kb/coverage', (req, res) => {
    const slug = typeof req.query.company === 'string' ? req.query.company : 'netbridge';
    try {
      res.json(computeCoverage(db, slug));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Company not found';
      res.status(404).json({ error: msg });
    }
  });

  router.get('/companies/:slug/rules', (req, res) => {
    const company = db
      .prepare(`SELECT id FROM companies WHERE slug = ?`)
      .get(req.params.slug) as { id: string } | undefined;

    if (!company) {
      res.status(404).json({ error: `Company not found: ${req.params.slug}` });
      return;
    }

    res.json({ rules: readCompanyRules(db, company.id) });
  });

  router.put('/companies/:slug/rules', (req, res) => {
    const company = db
      .prepare(`SELECT id, slug FROM companies WHERE slug = ?`)
      .get(req.params.slug) as { id: string; slug: string } | undefined;

    if (!company) {
      res.status(404).json({ error: `Company not found: ${req.params.slug}` });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const upsertStmt = db.prepare(
      `INSERT INTO rules (company_id, key, value_json)
       VALUES (?, ?, ?)
       ON CONFLICT(company_id, key) DO UPDATE SET value_json = excluded.value_json`,
    );

    const tx = db.transaction(() => {
      for (const key of EDITABLE_RULE_KEYS) {
        if (body[key] !== undefined) {
          upsertStmt.run(company.id, key, JSON.stringify(body[key]));
        }
      }

      if (typeof body.tone === 'string' && body.tone.trim()) {
        db.prepare(`UPDATE companies SET tone = ? WHERE id = ?`).run(body.tone.trim(), company.id);
      }
      if (Array.isArray(body.escalation_contacts)) {
        db.prepare(`UPDATE companies SET escalation_contacts_json = ? WHERE id = ?`).run(
          JSON.stringify(body.escalation_contacts),
          company.id,
        );
      }
    });

    tx();

    res.json({
      rules: readCompanyRules(db, company.id),
      coverage: computeCoverage(db, company.slug),
    });
  });

  router.post('/studio/test-call', (req, res) => {
    const { companySlug } = (req.body ?? {}) as { companySlug?: string };
    const slug = companySlug?.trim() || 'netbridge';

    const company = db
      .prepare(`SELECT id, slug FROM companies WHERE slug = ?`)
      .get(slug) as { id: string; slug: string } | undefined;

    if (!company) {
      res.status(404).json({ error: `Company not found: ${slug}` });
      return;
    }

    const result = runGoldenTestCall(db, traceBus, slug);

    db.prepare(
      `INSERT INTO rules (company_id, key, value_json)
       VALUES (?, 'studio_test_call_passed', ?)
       ON CONFLICT(company_id, key) DO UPDATE SET value_json = excluded.value_json`,
    ).run(company.id, JSON.stringify(result.passed));

    res.json({
      ...result,
      companySlug: slug,
      coverage: computeCoverage(db, slug),
    });
  });

  router.post('/companies/:slug/go-live', (req, res) => {
    const company = db
      .prepare(`SELECT * FROM companies WHERE slug = ?`)
      .get(req.params.slug) as CompanyDbRow | undefined;

    if (!company) {
      res.status(404).json({ error: `Company not found: ${req.params.slug}` });
      return;
    }

    const coverage = computeCoverage(db, company.slug);
    if (!coverage.goLiveReady) {
      res.status(400).json({
        error: 'Go-live checklist is not complete',
        coverage,
      });
      return;
    }

    db.prepare(`UPDATE companies SET status = 'live' WHERE id = ?`).run(company.id);

    res.json({
      company: {
        id: company.id,
        name: company.name,
        slug: company.slug,
        status: 'live' as const,
      },
      coverage,
    });
  });

  return router;
}
