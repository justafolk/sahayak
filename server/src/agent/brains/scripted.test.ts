import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type Database from 'better-sqlite3';
import { initDatabase } from '../../db/migrate.js';
import { AgentEngine } from '../engine.js';
import { TraceBus } from '../trace.js';

describe('ScriptedBrain & AgentEngine', () => {
  let db: Database.Database;
  let traceBus: TraceBus;
  let engine: AgentEngine;

  beforeEach(() => {
    db = initDatabase(':memory:');
    traceBus = new TraceBus(db);
    engine = new AgentEngine(db, traceBus);
  });

  afterEach(() => {
    db.close();
  });

  it('runs NetBridge Call 1 (Hinglish, solved) end-to-end with KB citations on every substantive reply', () => {
    const { sessionId } = engine.createSession('netbridge', 'call');

    // 1. Symptom in Hinglish
    const t1 = engine.processTurn({
      sessionId,
      text: 'WiFi nahi chal raha, laal light jal rahi hai.',
    });
    expect(t1.ui.state).toBe('IDENTIFY_PRODUCT');
    expect(t1.ui.lang).toBe('hinglish');
    expect(t1.ui.sttLocale).toBe('hi-IN');
    expect(t1.replies[0]!.kbCardIds.length).toBeGreaterThan(0);

    // 2. Router label photo
    const t2 = engine.processTurn({ sessionId, demoPhotoId: 'router_label' });
    expect(t2.ui.state).toBe('NEED_VISUAL');
    expect(t2.ui.capture?.kind).toBe('leds');
    expect(t2.replies[0]!.kbCardIds).toContain('card_nb_product_hx200');

    // 3. Router LEDs photo (INTERNET red)
    const t3 = engine.processTurn({ sessionId, demoPhotoId: 'router_internet_red' });
    expect(t3.ui.state).toBe('VISION_CONFIRM');
    expect(t3.replies[0]!.kbCardIds).toContain('card_nb_ind_internet');

    // 4. Confirm facts -> Step 1 of restart_router
    const t4 = engine.processTurn({ sessionId, text: 'haan' });
    expect(t4.ui.state).toBe('STEP_1');
    expect(t4.ui.confirmedFacts?.length).toBeGreaterThan(0);
    expect(t4.replies[0]!.kbCardIds).toContain('card_nb_flow_restart');

    // 5..7 Steps 2, 3, 4
    const t5 = engine.processTurn({ sessionId, text: 'ho gaya' });
    expect(t5.ui.state).toBe('STEP_2');
    expect(t5.replies[0]!.kbCardIds).toContain('card_nb_flow_restart');

    const t6 = engine.processTurn({ sessionId, text: 'ho gaya' });
    expect(t6.ui.state).toBe('STEP_3');
    expect(t6.replies[0]!.kbCardIds).toContain('card_nb_flow_restart');

    const t7 = engine.processTurn({ sessionId, text: 'ho gaya' });
    expect(t7.ui.state).toBe('STEP_4');
    expect(t7.replies[0]!.kbCardIds).toContain('card_nb_flow_restart');

    // 8. Final verification -> SOLVED
    const t8 = engine.processTurn({ sessionId, text: 'ab chal raha hai' });
    expect(t8.ui.state).toBe('SOLVED');
    expect(t8.replies[0]!.kbCardIds).toContain('card_nb_flow_restart');

    // Verify messages persisted with translation_en
    const msgs = db
      .prepare('SELECT sender, text_masked, translation_en FROM messages WHERE session_id = ?')
      .all(sessionId) as Array<{ sender: string; text_masked: string; translation_en: string }>;
    expect(msgs.length).toBeGreaterThanOrEqual(10);
    expect(msgs.every((m) => Boolean(m.translation_en))).toBe(true);
  });

  it('runs NetBridge Call 2 (Marathi, LOS red -> escalated with case brief)', () => {
    const { sessionId } = engine.createSession('netbridge', 'call');

    const t1 = engine.processTurn({
      sessionId,
      text: 'माझं इंटरनेट बंद आहे, लाल दिवा लागला आहे.',
    });
    expect(t1.ui.lang).toBe('mr');
    expect(t1.ui.sttLocale).toBe('mr-IN');
    expect(t1.ui.state).toBe('IDENTIFY_PRODUCT');
    expect(t1.replies[0]!.kbCardIds.length).toBeGreaterThan(0);

    const t2 = engine.processTurn({ sessionId, demoPhotoId: 'router_los_red' });
    expect(t2.ui.state).toBe('VISION_CONFIRM');
    expect(t2.replies[0]!.kbCardIds).toContain('card_nb_ind_los');

    const t3 = engine.processTurn({ sessionId, text: 'हो' });
    expect(t3.ui.state).toBe('ESCALATED');
    expect(t3.ui.caseId).toBeTruthy();
    expect(t3.replies[0]!.kbCardIds.length).toBeGreaterThan(0);

    const caseRow = db
      .prepare('SELECT status, brief_json FROM cases WHERE id = ?')
      .get(t3.ui.caseId) as { status: string; brief_json: string };
    expect(caseRow.status).toBe('open');
    const brief = JSON.parse(caseRow.brief_json) as {
      lang: string;
      suggestedNextAction: string;
      kbCards: Array<{ id: string }>;
      transcript: Array<{ translationEn: string }>;
    };
    expect(brief.lang).toBe('mr');
    expect(brief.suggestedNextAction).toContain('technician');
    expect(brief.kbCards.length).toBeGreaterThan(0);
    expect(brief.transcript.length).toBeGreaterThan(0);
  });

  it('handles WashWell E3 and TaskNest sync_stuck flows', () => {
    const ww = engine.createSession('washwell', 'call');
    const ww1 = engine.processTurn({ sessionId: ww.sessionId, text: 'Washer shows E3 error' });
    expect(ww1.ui.state).toBe('STEP_1');
    expect(ww1.replies[0]!.kbCardIds).toContain('card_ww_flow_e3');
    const ww2 = engine.processTurn({ sessionId: ww.sessionId, text: 'done, working now' });
    expect(ww2.ui.state).toBe('SOLVED');

    const tn = engine.createSession('tasknest', 'call');
    const tn1 = engine.processTurn({ sessionId: tn.sessionId, text: 'My sync is stuck' });
    expect(tn1.ui.state).toBe('STEP_1');
    expect(tn1.replies[0]!.kbCardIds).toContain('card_tn_sync');
    const tn2 = engine.processTurn({ sessionId: tn.sessionId, text: 'done, working now' });
    expect(tn2.ui.state).toBe('SOLVED');
  });

  it('handles error paths: noise x2 -> chips, silence x2 -> chips, blurry photo, risky step, want_human, billing, out-of-KB, PII masking', () => {
    // Noise x2 -> option chips
    const sNoise = engine.createSession('netbridge', 'call');
    const n1 = engine.processTurn({
      sessionId: sNoise.sessionId,
      text: '[noise]',
      confidence: 0.2,
    });
    expect(n1.ui.chips).toBeUndefined();
    const n2 = engine.processTurn({
      sessionId: sNoise.sessionId,
      text: '[noise]',
      confidence: 0.2,
    });
    expect(n2.ui.chips?.length).toBeGreaterThanOrEqual(2);

    // Silence x2 -> option chips
    const sSil = engine.createSession('netbridge', 'call');
    const sil1 = engine.processTurn({ sessionId: sSil.sessionId, text: '[silence]' });
    expect(sil1.ui.chips).toBeUndefined();
    const sil2 = engine.processTurn({ sessionId: sSil.sessionId, text: '[silence]' });
    expect(sil2.ui.chips?.length).toBeGreaterThanOrEqual(2);

    // Blurry photo -> retake
    const sBlur = engine.createSession('netbridge', 'call');
    const blur = engine.processTurn({ sessionId: sBlur.sessionId, demoPhotoId: 'router_blurry' });
    expect(blur.ui.state).toBe('NEED_VISUAL');
    expect(blur.ui.capture).toBeDefined();

    // Risky step -> refuse citing safety card & escalate
    const sRisk = engine.createSession('netbridge', 'call');
    const risk = engine.processTurn({
      sessionId: sRisk.sessionId,
      text: 'Can I open the router with a screwdriver?',
    });
    expect(risk.ui.state).toBe('ESCALATED');
    expect(risk.replies[0]!.kbCardIds).toContain('card_nb_safety_open');

    // Frustration / want_human -> immediate escalate
    const sHuman = engine.createSession('netbridge', 'call');
    const human = engine.processTurn({
      sessionId: sHuman.sessionId,
      text: 'मला माणसाशी बोलायचं आहे',
    });
    expect(human.ui.state).toBe('ESCALATED');
    expect(human.ui.caseId).toBeTruthy();

    // Billing -> escalate by live rule + mask OTP PII
    const sBill = engine.createSession('netbridge', 'call');
    const bill = engine.processTurn({
      sessionId: sBill.sessionId,
      text: 'My billing is wrong and my OTP is 483921',
    });
    expect(bill.ui.state).toBe('ESCALATED');
    expect(bill.replies[0]!.kbCardIds).toContain('card_nb_esc_billing');
    const savedMsg = db
      .prepare("SELECT text_masked FROM messages WHERE session_id = ? AND sender = 'user'")
      .get(sBill.sessionId) as { text_masked: string };
    expect(savedMsg.text_masked).not.toContain('483921');
    expect(savedMsg.text_masked).toContain('••••••');

    // Out-of-KB -> escalate
    const sOob = engine.createSession('netbridge', 'call');
    const oob = engine.processTurn({ sessionId: sOob.sessionId, demoPhotoId: 'dth_no_signal' });
    expect(oob.ui.state).toBe('ESCALATED');
  });

  it('asks once and locks language when detection confidence is low', () => {
    const { sessionId } = engine.createSession('netbridge', 'call');
    const t1 = engine.processTurn({ sessionId, text: 'hmm xyz' });
    expect(t1.replies[0]!.display).toContain('Hindi');
    const t2 = engine.processTurn({ sessionId, text: 'Marathi' });
    expect(t2.ui.lang).toBe('mr');
    const row = db.prepare('SELECT lang_locked FROM sessions WHERE id = ?').get(sessionId) as {
      lang_locked: number;
    };
    expect(row.lang_locked).toBe(1);
  });
});
