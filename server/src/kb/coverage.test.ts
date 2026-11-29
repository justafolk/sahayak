import express from 'express';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type Database from 'better-sqlite3';
import { AgentEngine } from '../agent/engine.js';
import { TraceBus } from '../agent/trace.js';
import { initDatabase } from '../db/migrate.js';
import { createStudioRouter } from '../routes/studio.js';
import { resolveConflict } from './conflicts.js';
import { computeCoverage, type CoverageResult } from './coverage.js';

describe('KB coverage, conflict resolution, and Studio API', () => {
  let db: Database.Database;
  let traceBus: TraceBus;
  let server: ReturnType<express.Express['listen']>;
  let baseUrl: string;

  beforeEach(async () => {
    db = initDatabase(':memory:');
    traceBus = new TraceBus(db);
    const app = express();
    app.use(express.json());
    app.use('/api', createStudioRouter(db, traceBus));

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

  it('starts NetBridge below 80% coverage with 1 open conflict blocking Go-Live', () => {
    const cov = computeCoverage(db, 'netbridge');
    expect(cov.score).toBe(78);
    expect(cov.score).toBeLessThan(80);
    expect(cov.openConflicts).toBe(1);
    expect(cov.goLiveReady).toBe(false);
    expect(
      cov.gaps.some((g) => g.severity === 'conflict' && g.conflictId === 'conf_nb_reset_pin'),
    ).toBe(true);
  });

  it('resolves the 10s vs 5s conflict, updates card_nb_flow_reset, logs kb_versions, and lifts coverage >= 80%', () => {
    const { conflict, card } = resolveConflict(
      db,
      'conf_nb_reset_pin',
      'Hold reset pin for 10 seconds (HX-200 User Manual p.9)',
      'Priya Nair',
    );

    expect(conflict.status).toBe('resolved');
    expect(card.id).toBe('card_nb_flow_reset');
    expect(card.status).toBe('verified');
    expect(card.version).toBe(2);
    expect(JSON.parse(card.fields_json)).toMatchObject({ holdSeconds: 10 });

    const versions = db
      .prepare(
        `SELECT version, changed_by, reason FROM kb_versions WHERE card_id = ? ORDER BY version DESC`,
      )
      .all('card_nb_flow_reset') as Array<{
      version: number;
      changed_by: string;
      reason: string;
    }>;
    expect(versions[0]).toMatchObject({
      version: 2,
      changed_by: 'Priya Nair',
    });

    const covAfter = computeCoverage(db, 'netbridge');
    expect(covAfter.openConflicts).toBe(0);
    expect(covAfter.score).toBeGreaterThanOrEqual(80);
  });

  it('completes the Studio Go-Live flow via HTTP routes (resolve conflict + test call + go-live)', async () => {
    const blockedRes = await fetch(`${baseUrl}/api/companies/netbridge/go-live`, {
      method: 'POST',
    });
    expect(blockedRes.status).toBe(400);

    const resolveRes = await fetch(`${baseUrl}/api/kb/conflicts/conf_nb_reset_pin/resolve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        resolution: 'Hold reset pin for 10 seconds',
        resolvedBy: 'Priya Nair',
      }),
    });
    expect(resolveRes.status).toBe(200);
    const resolveBody = (await resolveRes.json()) as { coverage: CoverageResult };
    expect(resolveBody.coverage.score).toBeGreaterThanOrEqual(80);
    expect(resolveBody.coverage.openConflicts).toBe(0);

    const testCallRes = await fetch(`${baseUrl}/api/studio/test-call`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companySlug: 'netbridge' }),
    });
    expect(testCallRes.status).toBe(200);
    const testCallBody = (await testCallRes.json()) as {
      passed: boolean;
      coverage: CoverageResult;
    };
    expect(testCallBody.passed).toBe(true);
    expect(testCallBody.coverage.goLiveReady).toBe(true);

    const goLiveRes = await fetch(`${baseUrl}/api/companies/netbridge/go-live`, {
      method: 'POST',
    });
    expect(goLiveRes.status).toBe(200);
    const goLiveBody = (await goLiveRes.json()) as { company: { status: string } };
    expect(goLiveBody.company.status).toBe('live');
  });

  it('parses pasted CSV into draft error_code cards via POST /api/kb/parse', async () => {
    const res = await fetch(`${baseUrl}/api/kb/parse`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        companySlug: 'netbridge',
        text: 'code,meaning,action,page\nE777,Test fault,Restart unit,9',
      }),
    });

    expect(res.status).toBe(201);
    const body = (await res.json()) as {
      count: number;
      cards: Array<{
        type: string;
        status: string;
        sourcePage: number;
        fields: Record<string, unknown>;
      }>;
    };
    expect(body.count).toBe(1);
    expect(body.cards[0]).toMatchObject({
      type: 'error_code',
      status: 'draft',
      sourcePage: 9,
      fields: {
        code: 'E777',
        source: 'pasted text, line 2',
      },
    });
  });

  it('updates rules via PUT /api/companies/:slug/rules and affects live AgentEngine behavior', async () => {
    const engine = new AgentEngine(db, traceBus);

    const s1 = engine.createSession('netbridge', 'call');
    const before = engine.processTurn({ sessionId: s1.sessionId, text: 'I have a billing question' });
    expect(before.ui.state).toBe('ESCALATED');

    const putRes = await fetch(`${baseUrl}/api/companies/netbridge/rules`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        always_escalate: ['refund', 'safety', 'angry_customer', 'fibre_fault', 'legal'],
      }),
    });
    expect(putRes.status).toBe(200);

    const s2 = engine.createSession('netbridge', 'call');
    const after = engine.processTurn({ sessionId: s2.sessionId, text: 'I have a billing question' });
    expect(after.ui.state).not.toBe('ESCALATED');
  });
});
