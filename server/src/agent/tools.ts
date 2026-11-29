import crypto from 'node:crypto';
import type Database from 'better-sqlite3';
import { consoleBus } from './consoleBus.js';
import { detectLanguage, type LangDetectionResult, type SupportedLang } from './lang.js';
import { maskPii, type PiiMaskResult } from './pii.js';
import type { TraceBus } from './trace.js';

export interface KbCardHit {
  id: string;
  companyId: string;
  productId: string | null;
  type: 'product' | 'indicator' | 'error_code' | 'fix_flow' | 'safety' | 'escalation_rule';
  title: string;
  fields: Record<string, unknown>;
  sourceDocTitle: string;
  sourcePage: number | null;
  snippet: string;
  status: 'draft' | 'verified' | 'conflict';
  score: number;
}

export interface ProductHit {
  id: string;
  name: string;
  modelCodes: string[];
  category: string;
  kbCardId?: string;
  kbRef?: string;
}

export interface VisionFact {
  key: string;
  value: string;
  confidence: number;
  bbox?: number[];
}

export interface VisionAnalysisResult {
  photoId: string;
  quality: 'ok' | 'blurry' | 'dark' | 'off_target';
  summary: { en: string; hi: string; mr: string };
  facts: VisionFact[];
  kbRefs: string[];
  confidence: number;
}

export interface EscalationBrief {
  companySlug: string;
  companyName: string;
  channel: string;
  lang: string;
  script: string;
  product: string | null;
  summary: string;
  facts: Array<{ key: string; value: string; confidence?: number }>;
  images: Array<{ photoId: string; facts: VisionFact[] }>;
  stepsTried: Array<{ step: string; outcome: 'done' | 'not_done' | 'pending' }>;
  kbCards: Array<{ id: string; title: string; sourceRef: string }>;
  sentiment: 'frustrated' | 'neutral' | 'calm';
  confidence: number;
  suggestedNextAction: string;
  transcript: Array<{
    sender: string;
    textMasked: string;
    lang: string;
    translationEn: string | null;
    audioRef: string | null;
    at: string;
  }>;
}

export class AgentTools {
  constructor(
    private readonly db: Database.Database,
    private readonly traceBus: TraceBus,
  ) {}

  detect_language(sessionId: string, text: string): LangDetectionResult {
    const result = detectLanguage(text);
    this.traceBus.emit({
      sessionId,
      type: 'tool',
      name: 'detect_language',
      input: text.slice(0, 80),
      output: `${result.lang} (${result.script}, conf ${result.confidence.toFixed(2)})`,
      confidence: result.confidence,
      narration: {
        en: `Understood ${result.lang === 'hinglish' ? 'Hinglish' : result.lang.toUpperCase()} (${result.script})`,
      },
    });
    return result;
  }

  mask_pii(sessionId: string, text: string): PiiMaskResult {
    const result = maskPii(text);
    if (result.maskedCount > 0) {
      this.traceBus.emit({
        sessionId,
        type: 'rule',
        name: 'mask_pii',
        input: `${result.types.join(', ')}`,
        output: `PII masked (${result.maskedCount} item${result.maskedCount > 1 ? 's' : ''})`,
        narration: {
          en: `PII masked (${result.types.join(', ')}) before storage and display`,
        },
      });
    }
    return result;
  }

  identify_product(sessionId: string, companyId: string, textOrPhotoId: string): ProductHit | null {
    const rows = this.db
      .prepare(`SELECT id, name, model_codes_json, category FROM products WHERE company_id = ?`)
      .all(companyId) as Array<{
      id: string;
      name: string;
      model_codes_json: string;
      category: string;
    }>;

    const needle = textOrPhotoId.toLowerCase();
    let matched: ProductHit | null = null;

    for (const row of rows) {
      const codes = JSON.parse(row.model_codes_json) as string[];
      const hit =
        codes.some((c) => needle.includes(c.toLowerCase())) ||
        needle.includes(row.name.toLowerCase()) ||
        (needle.includes('router_label') && codes.some((c) => c.toLowerCase().includes('hx')));
      if (hit) {
        matched = {
          id: row.id,
          name: row.name,
          modelCodes: codes,
          category: row.category,
        };
        break;
      }
    }

    // Fallback to single product if user sent a device-specific photo
    if (!matched && rows.length === 1 && /router_|washer_|tasknest_/.test(needle)) {
      const row = rows[0]!;
      matched = {
        id: row.id,
        name: row.name,
        modelCodes: JSON.parse(row.model_codes_json) as string[],
        category: row.category,
      };
    }

    if (matched) {
      const card = this.db
        .prepare(
          `SELECT k.id, k.source_page, d.title AS doc_title
           FROM kb_cards k
           LEFT JOIN documents d ON d.id = k.source_doc_id
           WHERE k.company_id = ? AND k.product_id = ? AND k.type = 'product'
           LIMIT 1`,
        )
        .get(companyId, matched.id) as
        { id: string; source_page: number | null; doc_title: string | null } | undefined;

      if (card) {
        matched.kbCardId = card.id;
        matched.kbRef = `${card.doc_title ?? 'Manual'} p.${card.source_page ?? 1}`;
      }

      this.traceBus.emit({
        sessionId,
        type: 'tool',
        name: 'identify_product',
        input: textOrPhotoId.slice(0, 60),
        output: matched.name,
        kbCardId: matched.kbCardId,
        kbRef: matched.kbRef,
        confidence: 0.95,
        narration: { en: `Identified product: ${matched.name}` },
      });
    }

    return matched;
  }

  search_kb(sessionId: string, companyId: string, query: string, productId?: string): KbCardHit[] {
    const rows = this.db
      .prepare(
        `SELECT k.id, k.company_id, k.product_id, k.type, k.title, k.fields_json,
                k.source_page, k.snippet, k.status, d.title AS doc_title
         FROM kb_cards k
         LEFT JOIN documents d ON d.id = k.source_doc_id
         WHERE k.company_id = ?
           AND (? IS NULL OR k.product_id IS NULL OR k.product_id = ?)`,
      )
      .all(companyId, productId ?? null, productId ?? null) as Array<{
      id: string;
      company_id: string;
      product_id: string | null;
      type: KbCardHit['type'];
      title: string;
      fields_json: string;
      source_page: number | null;
      snippet: string;
      status: KbCardHit['status'];
      doc_title: string | null;
    }>;

    const tokens = query
      .toLowerCase()
      .split(/[\s,._-]+/)
      .filter((t) => t.length >= 2);

    const hits: KbCardHit[] = rows
      .map((row) => {
        const haystack = `${row.id} ${row.title} ${row.snippet} ${row.fields_json}`.toLowerCase();
        let score = 0;
        for (const tok of tokens) {
          if (haystack.includes(tok)) {
            score += row.title.toLowerCase().includes(tok) ? 3 : 1;
          }
        }
        return {
          id: row.id,
          companyId: row.company_id,
          productId: row.product_id,
          type: row.type,
          title: row.title,
          fields: JSON.parse(row.fields_json) as Record<string, unknown>,
          sourceDocTitle: row.doc_title ?? 'Knowledge Base',
          sourcePage: row.source_page,
          snippet: row.snippet,
          status: row.status,
          score,
        };
      })
      .filter((h) => h.score > 0)
      .sort((a, b) => b.score - a.score);

    const top = hits[0];
    this.traceBus.emit({
      sessionId,
      type: 'tool',
      name: 'search_kb',
      input: query,
      output: top
        ? `${top.title} (${hits.length} match${hits.length > 1 ? 'es' : ''})`
        : 'No match',
      kbCardId: top?.id,
      kbRef: top ? `${top.sourceDocTitle} p.${top.sourcePage ?? 1}` : undefined,
      confidence: top ? 0.92 : 0.2,
      narration: {
        en: top
          ? `Found KB card: ${top.title} (${top.sourceDocTitle} p.${top.sourcePage ?? 1})`
          : `No verified KB card found for "${query}"`,
      },
    });

    return hits;
  }

  request_capture(
    sessionId: string,
    kind: 'label' | 'leds' | 'display' | 'screen',
    instructions: string,
  ): { kind: string; instructions: string } {
    this.traceBus.emit({
      sessionId,
      type: 'tool',
      name: 'request_capture',
      input: kind,
      output: instructions,
      narration: { en: `Asking for a ${kind} photo` },
    });
    return { kind, instructions };
  }

  analyze_image(sessionId: string, demoPhotoId: string): VisionAnalysisResult | null {
    const row = this.db
      .prepare(
        `SELECT id, filename, kind, result_json FROM demo_photos WHERE id = ? OR filename = ?`,
      )
      .get(demoPhotoId, demoPhotoId) as
      { id: string; filename: string; kind: string; result_json: string } | undefined;

    if (!row) {
      this.traceBus.emit({
        sessionId,
        type: 'error',
        name: 'analyze_image',
        input: demoPhotoId,
        output: 'Unrecognized image in keyless demo mode',
        narration: { en: `Could not match photo "${demoPhotoId}"` },
      });
      return null;
    }

    const parsed = JSON.parse(row.result_json) as {
      quality: VisionAnalysisResult['quality'];
      summary: { en: string; hi: string; mr: string };
      facts: VisionFact[];
      kbRefs: string[];
    };

    const topKbId = parsed.kbRefs[0];
    let kbRef: string | undefined;
    if (topKbId) {
      const card = this.db
        .prepare(
          `SELECT k.source_page, d.title FROM kb_cards k
           LEFT JOIN documents d ON d.id = k.source_doc_id
           WHERE k.id = ?`,
        )
        .get(topKbId) as { source_page: number | null; title: string | null } | undefined;
      if (card) {
        kbRef = `${card.title ?? 'Manual'} p.${card.source_page ?? 1}`;
      }
    }

    const avgConf =
      parsed.facts.length > 0
        ? parsed.facts.reduce((sum, f) => sum + f.confidence, 0) / parsed.facts.length
        : 0.35;

    this.traceBus.emit({
      sessionId,
      type: parsed.quality === 'ok' ? 'tool' : 'error',
      name: 'analyze_image',
      input: row.filename,
      output: parsed.summary.en,
      kbCardId: topKbId,
      kbRef,
      confidence: Number(avgConf.toFixed(2)),
      narration: {
        en:
          parsed.quality === 'ok'
            ? `Looking at photo: ${parsed.summary.en}`
            : `Photo quality issue (${parsed.quality}): requesting retake`,
      },
    });

    return {
      photoId: row.id,
      quality: parsed.quality,
      summary: parsed.summary,
      facts: parsed.facts,
      kbRefs: parsed.kbRefs,
      confidence: avgConf,
    };
  }

  confirm_fact(sessionId: string, factSummary: string, kbCardId?: string): void {
    this.traceBus.emit({
      sessionId,
      type: 'tool',
      name: 'confirm_fact',
      input: factSummary,
      output: 'Asked customer to confirm observed state',
      kbCardId,
      narration: { en: `Confirming observed facts with customer` },
    });
  }

  give_step(
    sessionId: string,
    companyId: string,
    flowKey: string,
    stepIndex: number,
    lang: SupportedLang,
  ): {
    stepText: string;
    stepEn: string;
    totalSteps: number;
    kbCardId: string;
    kbRef: string;
  } | null {
    const cards = this.db
      .prepare(
        `SELECT k.id, k.fields_json, k.source_page, d.title AS doc_title
         FROM kb_cards k
         LEFT JOIN documents d ON d.id = k.source_doc_id
         WHERE k.company_id = ? AND k.type = 'fix_flow'`,
      )
      .all(companyId) as Array<{
      id: string;
      fields_json: string;
      source_page: number | null;
      doc_title: string | null;
    }>;

    const match = cards.find((c) => {
      const f = JSON.parse(c.fields_json) as { flowKey?: string };
      return f.flowKey === flowKey;
    });

    if (!match) return null;

    const fields = JSON.parse(match.fields_json) as {
      steps?: Array<{ en: string; hi: string; mr: string }>;
    };
    const steps = fields.steps ?? [];
    const step = steps[stepIndex];
    if (!step) return null;

    const resolvedLang = lang === 'hinglish' ? 'hi' : lang;
    const stepText = step[resolvedLang] ?? step.en;
    const kbRef = `${match.doc_title ?? 'Manual'} p.${match.source_page ?? 1}`;

    this.traceBus.emit({
      sessionId,
      type: 'tool',
      name: 'give_step',
      input: `${flowKey} step ${stepIndex + 1}/${steps.length}`,
      output: step.en,
      kbCardId: match.id,
      kbRef,
      confidence: 0.96,
      narration: {
        en: `Giving step ${stepIndex + 1} of ${steps.length} from ${kbRef}`,
      },
    });

    return {
      stepText,
      stepEn: step.en,
      totalSteps: steps.length,
      kbCardId: match.id,
      kbRef,
    };
  }

  apply_rule(
    sessionId: string,
    companyId: string,
    category: string,
  ): { action: 'escalate' | 'resolve' | 'unknown'; category: string; matchedRule: string | null } {
    const rows = this.db
      .prepare(`SELECT key, value_json FROM rules WHERE company_id = ?`)
      .all(companyId) as Array<{ key: string; value_json: string }>;

    const rulesMap = new Map<string, unknown>();
    for (const r of rows) {
      rulesMap.set(r.key, JSON.parse(r.value_json));
    }

    const alwaysEscalate = (rulesMap.get('always_escalate') as string[] | undefined) ?? [];
    const aiResolve = (rulesMap.get('ai_may_resolve_alone') as string[] | undefined) ?? [];

    let action: 'escalate' | 'resolve' | 'unknown' = 'unknown';
    let matchedRule: string | null = null;

    if (alwaysEscalate.includes(category)) {
      action = 'escalate';
      matchedRule = 'always_escalate';
    } else if (aiResolve.includes(category)) {
      action = 'resolve';
      matchedRule = 'ai_may_resolve_alone';
    }

    this.traceBus.emit({
      sessionId,
      type: 'rule',
      name: 'apply_rule',
      input: category,
      output:
        action === 'escalate'
          ? `${category} -> always escalate`
          : action === 'resolve'
            ? `${category} -> AI may resolve`
            : `${category} -> no explicit rule`,
      narration: {
        en:
          action === 'escalate'
            ? `Rule applied: ${category} → always escalate`
            : `Rule applied: ${category} → ${action === 'resolve' ? 'AI may resolve' : 'check KB'}`,
      },
    });

    return { action, category, matchedRule };
  }

  refuse_risky_step(
    sessionId: string,
    companyId: string,
    reason: string,
  ): { kbCardId: string | null; kbRef: string | null } {
    const card = this.db
      .prepare(
        `SELECT k.id, k.title, k.source_page, d.title AS doc_title
         FROM kb_cards k
         LEFT JOIN documents d ON d.id = k.source_doc_id
         WHERE k.company_id = ? AND k.type = 'safety'
         LIMIT 1`,
      )
      .get(companyId) as
      | { id: string; title: string; source_page: number | null; doc_title: string | null }
      | undefined;

    const kbRef = card ? `${card.doc_title ?? 'Manual'} p.${card.source_page ?? 1}` : null;

    this.traceBus.emit({
      sessionId,
      type: 'rule',
      name: 'refuse_risky_step',
      input: reason,
      output: card ? `Refused citing ${card.title}` : 'Refused unsafe action',
      kbCardId: card?.id,
      kbRef: kbRef ?? undefined,
      narration: {
        en: `Safety rule: refused risky step (${reason})`,
      },
    });

    return { kbCardId: card?.id ?? null, kbRef };
  }

  escalate_to_human(
    sessionId: string,
    companyId: string,
    reason: string,
    opts: {
      channel: string;
      lang: string;
      script: string;
      productName: string | null;
      summary: string;
      facts: Array<{ key: string; value: string; confidence?: number }>;
      images: Array<{ photoId: string; facts: VisionFact[] }>;
      stepsTried: Array<{ step: string; outcome: 'done' | 'not_done' | 'pending' }>;
      kbCardIds: string[];
      sentiment: 'frustrated' | 'neutral' | 'calm';
      confidence: number;
      suggestedNextAction: string;
      urgency?: number;
    },
  ): { caseId: string; brief: EscalationBrief } {
    const company = this.db
      .prepare(`SELECT name, slug FROM companies WHERE id = ?`)
      .get(companyId) as { name: string; slug: string } | undefined;

    const kbCards: EscalationBrief['kbCards'] = [];
    if (opts.kbCardIds.length > 0) {
      const uniqueIds = Array.from(new Set(opts.kbCardIds));
      for (const id of uniqueIds) {
        const row = this.db
          .prepare(
            `SELECT k.id, k.title, k.source_page, d.title AS doc_title
             FROM kb_cards k
             LEFT JOIN documents d ON d.id = k.source_doc_id
             WHERE k.id = ?`,
          )
          .get(id) as
          | { id: string; title: string; source_page: number | null; doc_title: string | null }
          | undefined;
        if (row) {
          kbCards.push({
            id: row.id,
            title: row.title,
            sourceRef: `${row.doc_title ?? 'KB'} p.${row.source_page ?? 1}`,
          });
        }
      }
    }

    const msgRows = this.db
      .prepare(
        `SELECT sender, text_masked, lang, translation_en, audio_ref, at
         FROM messages WHERE session_id = ? ORDER BY rowid ASC`,
      )
      .all(sessionId) as Array<{
      sender: string;
      text_masked: string;
      lang: string;
      translation_en: string | null;
      audio_ref: string | null;
      at: string;
    }>;

    const brief: EscalationBrief = {
      companySlug: company?.slug ?? 'netbridge',
      companyName: company?.name ?? 'NetBridge Broadband',
      channel: opts.channel,
      lang: opts.lang,
      script: opts.script,
      product: opts.productName,
      summary: opts.summary,
      facts: opts.facts,
      images: opts.images,
      stepsTried: opts.stepsTried,
      kbCards,
      sentiment: opts.sentiment,
      confidence: opts.confidence,
      suggestedNextAction: opts.suggestedNextAction,
      transcript: msgRows.map((m) => ({
        sender: m.sender,
        textMasked: m.text_masked,
        lang: m.lang,
        translationEn: m.translation_en,
        audioRef: m.audio_ref,
        at: m.at,
      })),
    };

    const caseId = `case_${crypto.randomUUID().slice(0, 8)}`;
    const now = new Date().toISOString();
    const urgency = opts.urgency ?? (opts.sentiment === 'frustrated' ? 5 : 3);

    this.db
      .prepare(
        `INSERT INTO cases (id, session_id, status, urgency, brief_json, assigned_agent, created_at)
         VALUES (?, ?, 'open', ?, ?, NULL, ?)`,
      )
      .run(caseId, sessionId, urgency, JSON.stringify(brief), now);

    consoleBus.emit('case_created', {
      id: caseId,
      sessionId,
      status: 'open',
      urgency,
      assignedAgent: null,
      createdAt: now,
      companySlug: brief.companySlug,
      companyName: brief.companyName,
      channel: brief.channel,
      lang: brief.lang,
      product: brief.product,
      summary: brief.summary,
      sentiment: brief.sentiment,
      brief,
    });

    this.traceBus.emit({
      sessionId,
      type: 'handoff',
      name: 'escalate_to_human',
      input: reason,
      output: `Created ${caseId} (${opts.suggestedNextAction})`,
      kbCardId: kbCards[0]?.id,
      kbRef: kbCards[0]?.sourceRef,
      narration: {
        en: `Escalated to human (${reason}) — brief ${caseId} ready`,
      },
    });

    return { caseId, brief };
  }

  getRuleNumber(companyId: string, key: string, fallback: number): number {
    const row = this.db
      .prepare(`SELECT value_json FROM rules WHERE company_id = ? AND key = ?`)
      .get(companyId, key) as { value_json: string } | undefined;
    if (!row) return fallback;
    const val = JSON.parse(row.value_json);
    return typeof val === 'number' ? val : fallback;
  }
}
