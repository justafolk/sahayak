import crypto from 'node:crypto';
import { Router } from 'express';
import type Database from 'better-sqlite3';
import { consoleBus } from '../agent/consoleBus.js';
import { maskPii } from '../agent/pii.js';
import type { EscalationBrief } from '../agent/tools.js';
import type { TraceBus } from '../agent/trace.js';

export { consoleBus };

interface CaseJoinedRow {
  id: string;
  session_id: string;
  status: 'open' | 'taken' | 'resolved';
  urgency: number;
  brief_json: string;
  assigned_agent: string | null;
  created_at: string;
  channel: string;
  lang: string;
  script: string;
  company_id: string;
  company_slug: string;
  company_name: string;
}

const VALID_KB_TYPES = new Set([
  'product',
  'indicator',
  'error_code',
  'fix_flow',
  'safety',
  'escalation_rule',
]);

function mapCaseRow(row: CaseJoinedRow) {
  const brief = JSON.parse(row.brief_json) as EscalationBrief;
  return {
    id: row.id,
    sessionId: row.session_id,
    status: row.status,
    urgency: row.urgency,
    assignedAgent: row.assigned_agent,
    createdAt: row.created_at,
    channel: row.channel,
    lang: row.lang,
    script: row.script,
    companyId: row.company_id,
    companySlug: row.company_slug,
    companyName: row.company_name,
    product: brief.product,
    summary: brief.summary,
    sentiment: brief.sentiment,
    brief,
  };
}

function queryCaseById(db: Database.Database, caseId: string): CaseJoinedRow | undefined {
  return db
    .prepare(
      `SELECT c.id, c.session_id, c.status, c.urgency, c.brief_json, c.assigned_agent, c.created_at,
              s.channel, s.lang, s.script, s.company_id,
              comp.slug AS company_slug, comp.name AS company_name
       FROM cases c
       JOIN sessions s ON s.id = c.session_id
       JOIN companies comp ON comp.id = s.company_id
       WHERE c.id = ?`,
    )
    .get(caseId) as CaseJoinedRow | undefined;
}

/**
 * Create the Agent Console, cases, SSE stream, and dashboard router (mounted at /api).
 */
export function createCasesRouter(db: Database.Database, traceBus: TraceBus): Router {
  const router = Router();

  router.get('/cases', (_req, res) => {
    const rows = db
      .prepare(
        `SELECT c.id, c.session_id, c.status, c.urgency, c.brief_json, c.assigned_agent, c.created_at,
                s.channel, s.lang, s.script, s.company_id,
                comp.slug AS company_slug, comp.name AS company_name
         FROM cases c
         JOIN sessions s ON s.id = c.session_id
         JOIN companies comp ON comp.id = s.company_id
         ORDER BY c.urgency DESC, c.created_at ASC`,
      )
      .all() as CaseJoinedRow[];

    res.json({ cases: rows.map(mapCaseRow) });
  });

  router.get('/cases/:id', (req, res) => {
    const row = queryCaseById(db, req.params.id);
    if (!row) {
      res.status(404).json({ error: 'Case not found' });
      return;
    }

    const msgRows = db
      .prepare(
        `SELECT id, sender, text_masked, lang, translation_en, attachments_json, audio_ref, confidence, at
         FROM messages
         WHERE session_id = ?
         ORDER BY rowid ASC`,
      )
      .all(row.session_id) as Array<{
      id: string;
      sender: 'user' | 'agent' | 'human';
      text_masked: string;
      lang: string;
      translation_en: string | null;
      attachments_json: string;
      audio_ref: string | null;
      confidence: number | null;
      at: string;
    }>;

    const messages = msgRows.map((m) => ({
      id: m.id,
      sender: m.sender,
      text_masked: m.text_masked,
      translation_en: m.translation_en,
      audio_ref: m.audio_ref,
      attachments: JSON.parse(m.attachments_json) as string[],
      confidence: m.confidence,
      lang: m.lang,
      at: m.at,
    }));

    const traceEvents = traceBus.listForSession(row.session_id);

    res.json({
      case: mapCaseRow(row),
      messages,
      traceEvents,
    });
  });

  router.post('/cases/:id/take', (req, res) => {
    const row = queryCaseById(db, req.params.id);
    if (!row) {
      res.status(404).json({ error: 'Case not found' });
      return;
    }

    const body = (req.body ?? {}) as { agentName?: string };
    const agentName = body.agentName?.trim() || 'Human Agent';

    db.prepare(`UPDATE cases SET status = 'taken', assigned_agent = ? WHERE id = ?`).run(
      agentName,
      row.id,
    );

    traceBus.emit({
      sessionId: row.session_id,
      type: 'handoff',
      name: 'agent_takeover',
      input: agentName,
      output: 'A human agent has joined',
      narration: {
        en: 'A human agent has joined',
        hi: 'एक मानव एजेंट जुड़ गए हैं',
        mr: 'एक मानवी एजंट जॉईन झाले आहेत',
      },
    });

    const updated = queryCaseById(db, row.id)!;
    const mapped = mapCaseRow(updated);
    consoleBus.emit('case_updated', mapped);

    res.json({ ok: true, case: mapped });
  });

  router.post('/cases/:id/message', (req, res) => {
    const row = queryCaseById(db, req.params.id);
    if (!row) {
      res.status(404).json({ error: 'Case not found' });
      return;
    }

    const body = (req.body ?? {}) as {
      text?: string;
      lang?: string;
      quickReplyId?: string;
    };
    const rawText = (body.text ?? '').trim();
    if (!rawText) {
      res.status(400).json({ error: 'text is required' });
      return;
    }

    const piiResult = maskPii(rawText);
    if (piiResult.maskedCount > 0) {
      traceBus.emit({
        sessionId: row.session_id,
        type: 'rule',
        name: 'mask_pii',
        input: piiResult.types.join(', '),
        output: `PII masked (${piiResult.maskedCount} item${piiResult.maskedCount > 1 ? 's' : ''})`,
        narration: {
          en: `PII masked (${piiResult.types.join(', ')}) before storage and display`,
        },
      });
    }

    const msgId = `msg_${crypto.randomUUID().slice(0, 8)}`;
    const lang = body.lang?.trim() || row.lang || 'en';
    const at = new Date().toISOString();

    db.prepare(
      `INSERT INTO messages (id, session_id, sender, text_masked, lang, translation_en, attachments_json, audio_ref, confidence, at)
       VALUES (?, ?, 'human', ?, ?, ?, '[]', NULL, 1.0, ?)`,
    ).run(msgId, row.session_id, piiResult.maskedText, lang, piiResult.maskedText, at);

    traceBus.emit({
      sessionId: row.session_id,
      type: 'said',
      name: 'human_agent_reply',
      input: body.quickReplyId ?? undefined,
      output: piiResult.maskedText,
      narration: { en: piiResult.maskedText },
    });

    const message = {
      id: msgId,
      sender: 'human' as const,
      text_masked: piiResult.maskedText,
      translation_en: piiResult.maskedText,
      audio_ref: null,
      lang,
      at,
    };

    consoleBus.emit('case_message', {
      caseId: row.id,
      sessionId: row.session_id,
      quickReplyId: body.quickReplyId ?? null,
      message,
    });

    res.status(201).json({ ok: true, message });
  });

  router.post('/cases/:id/resolve', (req, res) => {
    const row = queryCaseById(db, req.params.id);
    if (!row) {
      res.status(404).json({ error: 'Case not found' });
      return;
    }

    const body = (req.body ?? {}) as { summary?: string };
    const brief = JSON.parse(row.brief_json) as EscalationBrief & { resolutionSummary?: string };
    if (body.summary?.trim()) {
      brief.resolutionSummary = body.summary.trim();
    }

    db.prepare(`UPDATE cases SET status = 'resolved', brief_json = ? WHERE id = ?`).run(
      JSON.stringify(brief),
      row.id,
    );

    const updated = queryCaseById(db, row.id)!;
    const mapped = mapCaseRow(updated);
    consoleBus.emit('case_updated', mapped);

    res.json({ ok: true, case: mapped });
  });

  router.post('/cases/:id/add-to-kb', (req, res) => {
    const row = queryCaseById(db, req.params.id);
    if (!row) {
      res.status(404).json({ error: 'Case not found' });
      return;
    }

    const body = (req.body ?? {}) as {
      title?: string;
      type?: string;
      snippet?: string;
      productId?: string;
    };

    const brief = JSON.parse(row.brief_json) as EscalationBrief;
    const title = body.title?.trim() || brief.summary || `Resolution from Case #${row.id}`;
    const cardType =
      body.type && VALID_KB_TYPES.has(body.type) ? body.type : 'fix_flow';
    const snippet = body.snippet?.trim() || brief.summary || title;
    const source = `Case #${row.id}`;

    let productId: string | null = body.productId ?? null;
    if (!productId && brief.product) {
      const productRow = db
        .prepare(`SELECT id FROM products WHERE company_id = ? AND name = ? LIMIT 1`)
        .get(row.company_id, brief.product) as { id: string } | undefined;
      productId = productRow?.id ?? null;
    }

    const cardId = `kb_${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const fields = {
      source,
      summary: brief.summary,
      steps: brief.stepsTried.map((s) => s.step),
      suggestedNextAction: brief.suggestedNextAction,
    };

    db.prepare(
      `INSERT INTO kb_cards (
         id, company_id, product_id, type, title, fields_json,
         source_doc_id, source_page, snippet, status, approver, version, created_at, updated_at
       ) VALUES (?, ?, ?, ?, ?, ?, NULL, NULL, ?, 'draft', NULL, 1, ?, ?)`,
    ).run(
      cardId,
      row.company_id,
      productId,
      cardType,
      title,
      JSON.stringify(fields),
      snippet,
      now,
      now,
    );

    db.prepare(
      `INSERT INTO kb_versions (id, card_id, version, fields_json, changed_by, reason, at)
       VALUES (?, ?, 1, ?, 'agent_console', ?, ?)`,
    ).run(
      `ver_${crypto.randomUUID().slice(0, 8)}`,
      cardId,
      JSON.stringify(fields),
      `Created from ${source}`,
      now,
    );

    res.status(201).json({
      ok: true,
      card: {
        id: cardId,
        companyId: row.company_id,
        productId,
        type: cardType,
        title,
        fields,
        snippet,
        status: 'draft',
        source,
        version: 1,
        createdAt: now,
      },
    });
  });

  router.get('/console/stream', (req, res) => {
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    res.write(`event: connected\ndata: ${JSON.stringify({ ok: true })}\n\n`);

    const onCreated = (payload: unknown) => {
      res.write(`event: case_created\ndata: ${JSON.stringify(payload)}\n\n`);
    };
    const onUpdated = (payload: unknown) => {
      res.write(`event: case_updated\ndata: ${JSON.stringify(payload)}\n\n`);
    };
    const onMessage = (payload: unknown) => {
      res.write(`event: case_message\ndata: ${JSON.stringify(payload)}\n\n`);
    };

    consoleBus.on('case_created', onCreated);
    consoleBus.on('case_updated', onUpdated);
    consoleBus.on('case_message', onMessage);

    const heartbeat = setInterval(() => {
      res.write(': heartbeat\n\n');
    }, 15_000);

    req.on('close', () => {
      clearInterval(heartbeat);
      consoleBus.off('case_created', onCreated);
      consoleBus.off('case_updated', onUpdated);
      consoleBus.off('case_message', onMessage);
      res.end();
    });
  });

  router.get('/dashboard', (_req, res) => {
    const resolvedRow = db
      .prepare(`SELECT COUNT(*) AS cnt FROM sessions WHERE state = 'SOLVED'`)
      .get() as { cnt: number };
    const escalatedRow = db
      .prepare(`SELECT COUNT(*) AS cnt FROM cases`)
      .get() as { cnt: number };
    const openRow = db
      .prepare(`SELECT COUNT(*) AS cnt FROM cases WHERE status IN ('open', 'taken')`)
      .get() as { cnt: number };

    const caseBriefRows = db
      .prepare(`SELECT brief_json FROM cases`)
      .all() as Array<{ brief_json: string }>;

    const issueCounts = new Map<string, number>();
    for (const row of caseBriefRows) {
      const brief = JSON.parse(row.brief_json) as EscalationBrief;
      const issue = (brief.summary || brief.suggestedNextAction || 'General escalation').trim();
      issueCounts.set(issue, (issueCounts.get(issue) ?? 0) + 1);
    }

    const topIssues = Array.from(issueCounts.entries())
      .map(([issue, count]) => ({ issue, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    const languagesUsed = db
      .prepare(
        `SELECT lang, COUNT(*) AS count
         FROM sessions
         GROUP BY lang
         ORDER BY count DESC`,
      )
      .all() as Array<{ lang: string; count: number }>;

    res.json({
      resolvedByAi: resolvedRow.cnt,
      escalated: escalatedRow.cnt,
      openCases: openRow.cnt,
      topIssues,
      languagesUsed,
    });
  });

  return router;
}
