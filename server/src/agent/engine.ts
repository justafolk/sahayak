import crypto from 'node:crypto';
import type Database from 'better-sqlite3';
import { getSttLocale, type SupportedLang } from './lang.js';
import {
  pickLine,
  ScriptedBrain,
  type AgentReply,
  type SessionRecord,
  type TurnOutput,
} from './brains/scripted.js';
import { AgentTools } from './tools.js';
import type { TraceBus } from './trace.js';

export interface CreateSessionResult {
  sessionId: string;
  companyId: string;
  companySlug: string;
  companyName: string;
  channel: string;
  state: string;
  lang: SupportedLang;
  sttLocale: 'en-IN' | 'hi-IN' | 'mr-IN';
}

export interface ProcessTurnRequest {
  sessionId: string;
  text?: string;
  audioRef?: string;
  attachments?: string[];
  langHint?: SupportedLang;
  demoPhotoId?: string;
  confidence?: number;
}

export interface ProcessTurnResponse {
  replies: Array<{
    display: string;
    tts: string;
    translation_en: string;
    lang: SupportedLang;
    kbCardIds: string[];
  }>;
  ui: TurnOutput['ui'];
}

export class AgentEngine {
  private readonly tools: AgentTools;
  private readonly scriptedBrain: ScriptedBrain;

  constructor(
    private readonly db: Database.Database,
    private readonly traceBus: TraceBus,
  ) {
    this.tools = new AgentTools(db, traceBus);
    this.scriptedBrain = new ScriptedBrain(db, this.tools, traceBus);
  }

  createSession(companySlug = 'netbridge', channel = 'call'): CreateSessionResult {
    const company = this.db
      .prepare(`SELECT id, name, slug FROM companies WHERE slug = ?`)
      .get(companySlug) as { id: string; name: string; slug: string } | undefined;

    if (!company) {
      throw new Error(`Unknown company slug: ${companySlug}`);
    }

    const sessionId = `sess_${crypto.randomUUID().slice(0, 10)}`;
    const now = new Date().toISOString();

    this.db
      .prepare(
        `INSERT INTO sessions (id, company_id, channel, lang, script, lang_locked, state, slots_json, started_at)
         VALUES (?, ?, ?, 'en', 'latin', 0, 'GREETING', '{}', ?)`,
      )
      .run(sessionId, company.id, channel, now);

    this.traceBus.emit({
      sessionId,
      type: 'thought',
      name: 'session_started',
      input: `${company.slug} (${channel})`,
      output: 'State: GREETING',
      narration: { en: `Call started with ${company.name}` },
    });

    return {
      sessionId,
      companyId: company.id,
      companySlug: company.slug,
      companyName: company.name,
      channel,
      state: 'GREETING',
      lang: 'en',
      sttLocale: 'hi-IN',
    };
  }

  processTurn(req: ProcessTurnRequest): ProcessTurnResponse {
    const session = this.db
      .prepare(
        `SELECT id, company_id, channel, lang, script, lang_locked, state, slots_json
         FROM sessions WHERE id = ?`,
      )
      .get(req.sessionId) as SessionRecord | undefined;

    if (!session) {
      throw new Error(`Session not found: ${req.sessionId}`);
    }

    const company = this.db
      .prepare(`SELECT id, name, slug FROM companies WHERE id = ?`)
      .get(session.company_id) as { id: string; name: string; slug: string };

    const rawText = (req.text ?? '').trim();
    const piiResult = this.tools.mask_pii(session.id, rawText);
    const maskedText = piiResult.maskedText;

    const langDetection =
      maskedText.length > 0
        ? this.tools.detect_language(session.id, maskedText)
        : {
            lang: session.lang,
            script: session.script,
            confidence: 0.9,
            codeMixed: session.lang === 'hinglish',
          };

    this.traceBus.emit({
      sessionId: session.id,
      type: 'heard',
      name: req.demoPhotoId ? 'media_received' : 'user_utterance',
      input: req.demoPhotoId ? `photo:${req.demoPhotoId}` : maskedText || '[empty]',
      output: maskedText || req.demoPhotoId || '[silence]',
      confidence: req.confidence ?? langDetection.confidence,
      narration: {
        en: req.demoPhotoId
          ? `Received photo: ${req.demoPhotoId}`
          : `Heard: "${maskedText || '[silence]'}"`,
      },
    });

    const now = new Date().toISOString();
    if (maskedText || req.demoPhotoId || (req.attachments && req.attachments.length > 0)) {
      const userMsgText =
        maskedText || (req.demoPhotoId ? `[Photo: ${req.demoPhotoId}]` : '[Audio]');
      this.db
        .prepare(
          `INSERT INTO messages (id, session_id, sender, text_masked, lang, translation_en, attachments_json, audio_ref, confidence, at)
           VALUES (?, ?, 'user', ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          `msg_${crypto.randomUUID().slice(0, 8)}`,
          session.id,
          userMsgText,
          langDetection.lang,
          userMsgText,
          JSON.stringify(req.attachments ?? (req.demoPhotoId ? [req.demoPhotoId] : [])),
          req.audioRef ?? null,
          req.confidence ?? langDetection.confidence,
          now,
        );
    }

    const turnOut = this.scriptedBrain.handleTurn({
      session,
      companyName: company.name,
      companySlug: company.slug,
      text: rawText,
      maskedText,
      demoPhotoId: req.demoPhotoId,
      confidence: req.confidence,
      langHint: req.langHint,
      langDetection,
    });

    // Enforce grounding rule: substantive replies MUST carry at least one kbCardId
    const enforcedReplies: AgentReply[] = [];
    for (const r of turnOut.replies) {
      if (r.substantive && r.kbCardIds.length === 0) {
        this.traceBus.emit({
          sessionId: session.id,
          type: 'error',
          name: 'grounding_check_failed',
          output: 'Rejected ungrounded substantive reply; escalating to human',
          narration: { en: 'No KB citation found — refusing to guess and escalating' },
        });
        const fallback = pickLine('out_of_kb', turnOut.lang, turnOut.script);
        enforcedReplies.push({
          ...fallback,
          lang: turnOut.lang,
          kbCardIds: [],
          substantive: false,
        });
        turnOut.nextState = 'ESCALATED';
        turnOut.ui.state = 'ESCALATED';
      } else {
        enforcedReplies.push(r);
      }
    }

    // Persist session updates
    this.db
      .prepare(
        `UPDATE sessions
         SET lang = ?, script = ?, lang_locked = ?, state = ?, slots_json = ?
         WHERE id = ?`,
      )
      .run(
        turnOut.lang,
        turnOut.script,
        turnOut.langLocked ? 1 : 0,
        turnOut.nextState,
        JSON.stringify(turnOut.slots),
        session.id,
      );

    // Persist agent replies and emit 'said' trace events
    for (const r of enforcedReplies) {
      this.db
        .prepare(
          `INSERT INTO messages (id, session_id, sender, text_masked, lang, translation_en, attachments_json, audio_ref, confidence, at)
           VALUES (?, ?, 'agent', ?, ?, ?, '[]', NULL, 1.0, ?)`,
        )
        .run(
          `msg_${crypto.randomUUID().slice(0, 8)}`,
          session.id,
          r.display,
          r.lang,
          r.translation_en,
          new Date().toISOString(),
        );

      this.traceBus.emit({
        sessionId: session.id,
        type: 'said',
        name: turnOut.nextState,
        input: r.kbCardIds.join(', ') || undefined,
        output: r.display,
        kbCardId: r.kbCardIds[0],
        narration: { en: r.translation_en },
      });
    }

    return {
      replies: enforcedReplies.map((r) => ({
        display: r.display,
        tts: r.tts,
        translation_en: r.translation_en,
        lang: r.lang,
        kbCardIds: r.kbCardIds,
      })),
      ui: {
        ...turnOut.ui,
        sttLocale: getSttLocale(turnOut.lang),
      },
    };
  }
}
