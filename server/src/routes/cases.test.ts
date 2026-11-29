import express from 'express';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import type Database from 'better-sqlite3';
import { initDatabase } from '../db/migrate.js';
import { TraceBus } from '../agent/trace.js';
import { AgentEngine } from '../agent/engine.js';
import { AgentTools } from '../agent/tools.js';
import { consoleBus, createCasesRouter } from './cases.js';

describe('cases, console stream, and dashboard routes', () => {
  let db: Database.Database;
  let traceBus: TraceBus;
  let baseUrl: string;
  let server: ReturnType<express.Express['listen']>;

  beforeEach(async () => {
    db = initDatabase(':memory:');
    traceBus = new TraceBus(db);
    const app = express();
    app.use(express.json());
    app.use('/api', createCasesRouter(db, traceBus));

    await new Promise<void>((resolve) => {
      server = app.listen(0, () => {
        const addr = server.address();
        if (addr && typeof addr === 'object') {
          baseUrl = `http://127.0.0.1:${addr.port}`;
        }
        resolve();
      });
    });
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => {
      server.close(() => resolve());
    });
    db.close();
  });

  function seedEscalatedCase(opts: {
    lang?: 'mr' | 'hi' | 'en' | 'hinglish';
    channel?: string;
    urgency?: number;
    sentiment?: 'frustrated' | 'neutral' | 'calm';
    summary?: string;
    productName?: string | null;
  }) {
    const engine = new AgentEngine(db, traceBus);
    const session = engine.createSession('netbridge', opts.channel ?? 'call');
    const tools = new AgentTools(db, traceBus);

    const company = db
      .prepare(`SELECT id FROM companies WHERE slug = 'netbridge'`)
      .get() as { id: string };

    db.prepare(`UPDATE sessions SET lang = ?, state = 'ESCALATED' WHERE id = ?`).run(
      opts.lang ?? 'mr',
      session.sessionId,
    );

    db.prepare(
      `INSERT INTO messages (id, session_id, sender, text_masked, lang, translation_en, attachments_json, audio_ref, confidence, at)
       VALUES (?, ?, 'user', ?, ?, ?, '[]', ?, 0.94, ?)`,
    ).run(
      `msg_u_${Math.random().toString(36).slice(2, 8)}`,
      session.sessionId,
      'माझं इंटरनेट बंद आहे, लाल दिवा लागला आहे.',
      opts.lang ?? 'mr',
      'My internet is down, red light is glowing.',
      '/demo-assets/audio/sample.webm',
      new Date().toISOString(),
    );

    const { caseId } = tools.escalate_to_human(session.sessionId, company.id, 'fibre_los', {
      channel: opts.channel ?? 'call',
      lang: opts.lang ?? 'mr',
      script: opts.lang === 'mr' ? 'devanagari' : 'latin',
      productName: opts.productName ?? 'HX-200',
      summary: opts.summary ?? 'LOS LED is red steady — fibre signal lost',
      facts: [{ key: 'LOS', value: 'red_steady', confidence: 0.95 }],
      images: [
        {
          photoId: 'router_los_red',
          facts: [{ key: 'LOS', value: 'red_steady', confidence: 0.95, bbox: [120, 110, 24, 24] }],
        },
      ],
      stepsTried: [{ step: 'Checked router LEDs via photo', outcome: 'done' }],
      kbCardIds: [],
      sentiment: opts.sentiment ?? 'frustrated',
      confidence: 0.95,
      suggestedNextAction: 'Schedule fibre technician visit',
      urgency: opts.urgency,
    });

    return { sessionId: session.sessionId, caseId };
  }

  it('lists cases sorted by urgency DESC, created_at ASC and returns full brief on GET /api/cases/:id', async () => {
    const low = seedEscalatedCase({
      lang: 'en',
      channel: 'whatsapp-sim',
      urgency: 2,
      sentiment: 'calm',
      summary: 'Billing inquiry',
    });
    const high = seedEscalatedCase({
      lang: 'mr',
      channel: 'call',
      urgency: 5,
      sentiment: 'frustrated',
      summary: 'LOS LED red steady',
    });

    const listRes = await fetch(`${baseUrl}/api/cases`);
    expect(listRes.status).toBe(200);
    const listBody = (await listRes.json()) as {
      cases: Array<{ id: string; urgency: number; lang: string; channel: string; companySlug: string }>;
    };
    expect(listBody.cases).toHaveLength(2);
    expect(listBody.cases[0]?.id).toBe(high.caseId);
    expect(listBody.cases[0]?.urgency).toBe(5);
    expect(listBody.cases[0]?.lang).toBe('mr');
    expect(listBody.cases[0]?.companySlug).toBe('netbridge');
    expect(listBody.cases[1]?.id).toBe(low.caseId);

    const detailRes = await fetch(`${baseUrl}/api/cases/${high.caseId}`);
    expect(detailRes.status).toBe(200);
    const detailBody = (await detailRes.json()) as {
      case: { id: string; brief: { summary: string; images: Array<{ photoId: string }> } };
      messages: Array<{ text_masked: string; translation_en: string | null; audio_ref: string | null }>;
      traceEvents: Array<{ type: string; name: string }>;
    };
    expect(detailBody.case.id).toBe(high.caseId);
    expect(detailBody.case.brief.summary).toBe('LOS LED red steady');
    expect(detailBody.case.brief.images[0]?.photoId).toBe('router_los_red');
    expect(detailBody.messages).toHaveLength(1);
    expect(detailBody.messages[0]?.translation_en).toBe('My internet is down, red light is glowing.');
    expect(detailBody.messages[0]?.audio_ref).toBe('/demo-assets/audio/sample.webm');
    expect(detailBody.traceEvents.some((e) => e.type === 'handoff')).toBe(true);
  });

  it('handles take-over, PII-masked human message, resolve, and add-to-kb draft card creation', async () => {
    const { caseId, sessionId } = seedEscalatedCase({ lang: 'mr', urgency: 5 });

    const events: string[] = [];
    const onUpdated = () => events.push('case_updated');
    const onMessage = () => events.push('case_message');
    consoleBus.on('case_updated', onUpdated);
    consoleBus.on('case_message', onMessage);

    try {
      // 1. Take over
      const takeRes = await fetch(`${baseUrl}/api/cases/${caseId}/take`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentName: 'Agent Asha' }),
      });
      expect(takeRes.status).toBe(200);
      const takeBody = (await takeRes.json()) as {
        ok: boolean;
        case: { status: string; assignedAgent: string };
      };
      expect(takeBody.ok).toBe(true);
      expect(takeBody.case.status).toBe('taken');
      expect(takeBody.case.assignedAgent).toBe('Agent Asha');

      const tracesAfterTake = traceBus.listForSession(sessionId);
      expect(
        tracesAfterTake.some(
          (t) => t.type === 'handoff' && t.output === 'A human agent has joined',
        ),
      ).toBe(true);

      // 2. Human message with PII
      const msgRes = await fetch(`${baseUrl}/api/cases/${caseId}/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: 'Please share OTP 483921 with technician',
          lang: 'en',
          quickReplyId: 'tech_visit',
        }),
      });
      expect(msgRes.status).toBe(201);
      const msgBody = (await msgRes.json()) as {
        ok: boolean;
        message: { sender: string; text_masked: string };
      };
      expect(msgBody.ok).toBe(true);
      expect(msgBody.message.sender).toBe('human');
      expect(msgBody.message.text_masked).not.toContain('483921');
      expect(msgBody.message.text_masked).toContain('OTP ••••••');

      // 3. Resolve
      const resolveRes = await fetch(`${baseUrl}/api/cases/${caseId}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary: 'Dispatched fibre technician for splice repair' }),
      });
      expect(resolveRes.status).toBe(200);
      const resolveBody = (await resolveRes.json()) as {
        ok: boolean;
        case: { status: string };
      };
      expect(resolveBody.case.status).toBe('resolved');

      // 4. Add to KB
      const kbRes = await fetch(`${baseUrl}/api/cases/${caseId}/add-to-kb`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: 'Fibre LOS Red Steady — Technician Dispatch',
          type: 'fix_flow',
          snippet: 'When LOS is red steady, dispatch a fibre technician.',
        }),
      });
      expect(kbRes.status).toBe(201);
      const kbBody = (await kbRes.json()) as {
        ok: boolean;
        card: { id: string; status: string; source: string; type: string };
      };
      expect(kbBody.ok).toBe(true);
      expect(kbBody.card.status).toBe('draft');
      expect(kbBody.card.source).toBe(`Case #${caseId}`);
      expect(kbBody.card.type).toBe('fix_flow');

      const dbCard = db
        .prepare(`SELECT status, fields_json FROM kb_cards WHERE id = ?`)
        .get(kbBody.card.id) as { status: string; fields_json: string };
      expect(dbCard.status).toBe('draft');
      expect(JSON.parse(dbCard.fields_json).source).toBe(`Case #${caseId}`);

      expect(events).toEqual(['case_updated', 'case_message', 'case_updated']);
    } finally {
      consoleBus.off('case_updated', onUpdated);
      consoleBus.off('case_message', onMessage);
    }
  });

  it('computes accurate counts for GET /api/dashboard and emits case_created on escalation', async () => {
    // Create 1 AI-solved session
    const engine = new AgentEngine(db, traceBus);
    const solvedSession = engine.createSession('netbridge', 'call');
    db.prepare(`UPDATE sessions SET lang = 'hinglish', state = 'SOLVED' WHERE id = ?`).run(
      solvedSession.sessionId,
    );

    let createdId = '';
    const onCreated = (payload: { id?: string }) => {
      createdId = payload.id ?? '';
    };
    consoleBus.on('case_created', onCreated);

    let escalatedId = '';
    try {
      const created = seedEscalatedCase({
        lang: 'mr',
        urgency: 5,
        summary: 'LOS LED red steady',
      });
      escalatedId = created.caseId;
      expect(createdId).toBe(escalatedId);
    } finally {
      consoleBus.off('case_created', onCreated);
    }

    const dashRes = await fetch(`${baseUrl}/api/dashboard`);
    expect(dashRes.status).toBe(200);
    const dash = (await dashRes.json()) as {
      resolvedByAi: number;
      escalated: number;
      openCases: number;
      topIssues: Array<{ issue: string; count: number }>;
      languagesUsed: Array<{ lang: string; count: number }>;
    };

    expect(dash.resolvedByAi).toBe(1);
    expect(dash.escalated).toBe(1);
    expect(dash.openCases).toBe(1);
    expect(dash.topIssues[0]?.issue).toBe('LOS LED red steady');
    expect(dash.topIssues[0]?.count).toBe(1);
    expect(dash.languagesUsed.length).toBeGreaterThanOrEqual(2);
  });
});
