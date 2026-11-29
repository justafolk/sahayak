import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type Database from 'better-sqlite3';
import {
  getSttLocale,
  type LangDetectionResult,
  type ScriptType,
  type SupportedLang,
} from '../lang.js';
import { classifyIntents, extractTargetLanguage } from '../lexicons.js';
import type { AgentTools, VisionFact } from '../tools.js';
import type { TraceBus } from '../trace.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const LINES_PATH = path.resolve(__dirname, '..', 'scripts', 'lines.json');

interface LineEntry {
  display: string;
  tts: string;
  translation_en: string;
}

type LineBank = Record<
  string,
  {
    en: LineEntry;
    hi: LineEntry;
    hi_latin: LineEntry;
    mr: LineEntry;
  }
>;

let cachedLines: LineBank | null = null;
function getLineBank(): LineBank {
  if (!cachedLines) {
    cachedLines = JSON.parse(fs.readFileSync(LINES_PATH, 'utf8')) as LineBank;
  }
  return cachedLines;
}

function interpolate(text: string, vars: Record<string, string | number>): string {
  return text.replace(/\{\{(\w+)\}\}/g, (_m, k: string) =>
    vars[k] !== undefined ? String(vars[k]) : '',
  );
}

export function pickLine(
  key: string,
  lang: SupportedLang,
  script: ScriptType,
  vars: Record<string, string | number> = {},
): LineEntry {
  const bank = getLineBank();
  const group = bank[key];
  if (!group) {
    return {
      display: key,
      tts: key,
      translation_en: key,
    };
  }

  let variant: LineEntry;
  if (lang === 'en') {
    variant = group.en;
  } else if (lang === 'mr') {
    variant = group.mr;
  } else if (lang === 'hi') {
    variant = group.hi;
  } else {
    variant = script === 'devanagari' ? group.hi : group.hi_latin;
  }

  return {
    display: interpolate(variant.display, vars),
    tts: interpolate(variant.tts, vars),
    translation_en: interpolate(variant.translation_en, vars),
  };
}

export interface SessionRecord {
  id: string;
  company_id: string;
  channel: string;
  lang: SupportedLang;
  script: ScriptType;
  lang_locked: number;
  state: string;
  slots_json: string;
}

export interface SessionSlots {
  productId?: string;
  productName?: string;
  flowKey?: string;
  flowCardId?: string;
  stepIndex?: number;
  totalSteps?: number;
  failedUnderstandings?: number;
  silenceCount?: number;
  awaitingLangChoice?: boolean;
  slowMode?: boolean;
  pendingFacts?: Array<{ key: string; value: string; confidence?: number }>;
  confirmedFacts?: Array<{ key: string; value: string; confidence?: number }>;
  images?: Array<{ photoId: string; facts: VisionFact[] }>;
  stepsTried?: Array<{ step: string; outcome: 'done' | 'not_done' | 'pending' }>;
  usedKbCardIds?: string[];
  lastSummary?: string;
}

export interface AgentReply {
  display: string;
  tts: string;
  translation_en: string;
  lang: SupportedLang;
  kbCardIds: string[];
  substantive: boolean;
}

export interface TurnInput {
  session: SessionRecord;
  companyName: string;
  companySlug: string;
  text: string;
  maskedText: string;
  demoPhotoId?: string;
  confidence?: number;
  langHint?: SupportedLang;
  langDetection: LangDetectionResult;
}

export interface TurnOutput {
  nextState: string;
  lang: SupportedLang;
  script: ScriptType;
  langLocked: boolean;
  slots: SessionSlots;
  replies: AgentReply[];
  ui: {
    capture?: { kind: string; instructions: string };
    chips?: Array<{ label: string; text: string }>;
    state: string;
    lang: SupportedLang;
    script: ScriptType;
    sttLocale: 'en-IN' | 'hi-IN' | 'mr-IN';
    confirmedFacts: Array<{ key: string; value: string; confidence?: number }>;
    slowMode: boolean;
    caseId?: string;
  };
}

function getOptionChips(lang: SupportedLang): Array<{ label: string; text: string }> {
  if (lang === 'mr') {
    return [
      { label: 'इंटरनेट बंद आहे', text: 'माझं इंटरनेट बंद आहे, लाल दिवा लागला आहे.' },
      { label: 'लाल दिवा लागला आहे', text: 'लाल दिवा लागला आहे' },
      { label: 'प्रतिनिधीशी बोला', text: 'मला माणसाशी बोलायचं आहे' },
    ];
  }
  if (lang === 'en') {
    return [
      { label: 'Internet not working', text: 'My internet is not working and red light is on' },
      { label: 'Red light on router', text: 'Red light is blinking on my router' },
      { label: 'Talk to a human', text: 'I want to talk to a human agent' },
    ];
  }
  return [
    { label: 'WiFi nahi chal raha', text: 'WiFi nahi chal raha, laal light jal rahi hai.' },
    { label: 'Laal light jal rahi hai', text: 'Router mein laal light jal rahi hai' },
    { label: 'Insaan se baat karni hai', text: 'Mujhe insaan se baat karni hai' },
  ];
}

export class ScriptedBrain {
  constructor(
    private readonly db: Database.Database,
    private readonly tools: AgentTools,
    private readonly traceBus: TraceBus,
  ) {}

  handleTurn(input: TurnInput): TurnOutput {
    const { session, companyName, companySlug, maskedText, demoPhotoId, confidence } = input;
    const slots: SessionSlots = JSON.parse(session.slots_json || '{}') as SessionSlots;
    slots.usedKbCardIds = slots.usedKbCardIds ?? [];
    slots.confirmedFacts = slots.confirmedFacts ?? [];
    slots.images = slots.images ?? [];
    slots.stepsTried = slots.stepsTried ?? [];

    let lang: SupportedLang = session.lang || 'en';
    let script: ScriptType = session.script || 'latin';
    let langLocked = session.lang_locked === 1;

    const intents = classifyIntents(maskedText);

    // Language update (unless locked or pure short/noise input)
    if (input.langHint) {
      lang = input.langHint;
      script = lang === 'mr' || lang === 'hi' ? 'devanagari' : 'latin';
      langLocked = true;
    } else if (
      !langLocked &&
      maskedText.trim().length > 0 &&
      !intents.includes('noise') &&
      !intents.includes('silence') &&
      input.langDetection.confidence >= 0.6
    ) {
      lang = input.langDetection.lang;
      script = input.langDetection.script;
    }

    const reply = (
      lineKey: string,
      kbCardIds: string[],
      substantive: boolean,
      vars: Record<string, string | number> = {},
    ): AgentReply => {
      const picked = pickLine(lineKey, lang, script, { company: companyName, ...vars });
      if (kbCardIds.length > 0) {
        slots.usedKbCardIds = Array.from(new Set([...(slots.usedKbCardIds ?? []), ...kbCardIds]));
      }
      return {
        ...picked,
        lang,
        kbCardIds,
        substantive,
      };
    };

    const buildOutput = (
      nextState: string,
      replies: AgentReply[],
      extraUi?: {
        capture?: { kind: string; instructions: string };
        chips?: Array<{ label: string; text: string }>;
        caseId?: string;
      },
    ): TurnOutput => ({
      nextState,
      lang,
      script,
      langLocked,
      slots,
      replies,
      ui: {
        capture: extraUi?.capture,
        chips: extraUi?.chips,
        state: nextState,
        lang,
        script,
        sttLocale: getSttLocale(lang),
        confirmedFacts: slots.confirmedFacts ?? [],
        slowMode: Boolean(slots.slowMode),
        caseId: extraUi?.caseId,
      },
    });

    const escalate = (
      reason: string,
      suggestedNextAction: string,
      lineKey: string,
      kbCardIds: string[],
      sentiment: 'frustrated' | 'neutral' | 'calm' = 'neutral',
      substantive = true,
    ): TurnOutput => {
      const { caseId } = this.tools.escalate_to_human(session.id, session.company_id, reason, {
        channel: session.channel,
        lang,
        script,
        productName: slots.productName ?? null,
        summary: slots.lastSummary ?? (maskedText || reason),
        facts: slots.confirmedFacts ?? [],
        images: slots.images ?? [],
        stepsTried: slots.stepsTried ?? [],
        kbCardIds: Array.from(new Set([...(slots.usedKbCardIds ?? []), ...kbCardIds])),
        sentiment,
        confidence: input.langDetection.confidence,
        suggestedNextAction,
      });
      return buildOutput('ESCALATED', [reply(lineKey, kbCardIds, substantive)], { caseId });
    };

    // 1. Utility: speak slower
    if (intents.includes('slower')) {
      slots.slowMode = true;
      this.traceBus.emit({
        sessionId: session.id,
        type: 'thought',
        name: 'slow_mode',
        output: 'Enabled slower speech (0.75x)',
        narration: { en: 'Switching to slower speech rate (0.75x)' },
      });
      return buildOutput(session.state, [reply('slower_ack', [], false)]);
    }

    // 2. Utility: explicit language switch or awaiting language choice
    if (intents.includes('switch_language') || slots.awaitingLangChoice) {
      const target = extractTargetLanguage(maskedText);
      if (target) {
        lang = target;
        script = target === 'mr' || target === 'hi' ? 'devanagari' : 'latin';
        langLocked = true;
        slots.awaitingLangChoice = false;
        return buildOutput(session.state, [reply('language_locked', [], false)]);
      }
    }

    // 3. Immediate escalation: frustration or want_human
    if (intents.includes('want_human') || intents.includes('frustrated')) {
      const sentiment = intents.includes('frustrated') ? 'frustrated' : 'neutral';
      this.tools.apply_rule(session.id, session.company_id, 'angry_customer');
      return escalate(
        intents.includes('frustrated') ? 'frustrated_customer' : 'customer_requested_human',
        'Human agent takeover requested',
        'escalate_human',
        [],
        sentiment,
        false,
      );
    }

    // 4. Immediate safety refusal: risky step
    if (intents.includes('risky_request')) {
      const safety = this.tools.refuse_risky_step(
        session.id,
        session.company_id,
        'customer_requested_risky_action',
      );
      const kbIds = safety.kbCardId ? [safety.kbCardId] : [];
      return escalate(
        'risky_step_requested',
        'Safety escalation - customer requested opening/rewiring device',
        'refuse_risky',
        kbIds,
        'neutral',
        kbIds.length > 0,
      );
    }

    // 5. Billing rule check
    if (intents.includes('billing')) {
      const ruleRes = this.tools.apply_rule(session.id, session.company_id, 'billing');
      const kbHits = this.tools.search_kb(
        session.id,
        session.company_id,
        'billing refund',
        slots.productId,
      );
      const kbIds = kbHits.slice(0, 1).map((h) => h.id);
      if (ruleRes.action === 'escalate') {
        return escalate(
          'billing_rule',
          'Route to Billing Desk',
          'escalate_human',
          kbIds,
          'neutral',
          kbIds.length > 0,
        );
      }
      // If Studio removed billing from always_escalate, do not auto-escalate
      if (kbIds.length > 0) {
        return buildOutput(session.state, [reply('out_of_kb', kbIds, true)]);
      }
    }

    // 6. Out-of-KB check
    if (intents.includes('out_of_kb') || demoPhotoId === 'dth_no_signal') {
      if (demoPhotoId === 'dth_no_signal') {
        this.tools.analyze_image(session.id, demoPhotoId);
      }
      this.tools.search_kb(session.id, session.company_id, maskedText || 'dth no signal');
      return escalate(
        'out_of_kb',
        'Out of knowledge base - human review needed',
        'out_of_kb',
        [],
        'neutral',
        false,
      );
    }

    // 7. Noise / low STT confidence
    if (
      !demoPhotoId &&
      (intents.includes('noise') || (confidence !== undefined && confidence < 0.5))
    ) {
      const maxFailed = this.tools.getRuleNumber(
        session.company_id,
        'max_failed_understandings',
        2,
      );
      const count = (slots.failedUnderstandings ?? 0) + 1;
      slots.failedUnderstandings = count;
      this.traceBus.emit({
        sessionId: session.id,
        type: 'error',
        name: 'low_confidence',
        input: maskedText,
        output: `Failure ${count}/${maxFailed}`,
        confidence: confidence ?? 0.3,
        narration: { en: `Low audio clarity (${count}/${maxFailed})` },
      });
      if (count >= maxFailed) {
        slots.failedUnderstandings = 0;
        return buildOutput(session.state, [reply('retry_options', [], false)], {
          chips: getOptionChips(lang),
        });
      }
      return buildOutput(session.state, [reply('retry_unclear', [], false)]);
    }

    // 8. Silence
    if (!demoPhotoId && intents.includes('silence')) {
      const count = (slots.silenceCount ?? 0) + 1;
      slots.silenceCount = count;
      this.traceBus.emit({
        sessionId: session.id,
        type: 'error',
        name: 'silence_timeout',
        output: `Silence count ${count}`,
        narration: { en: `Customer silent (${count})` },
      });
      if (count >= 2) {
        slots.silenceCount = 0;
        return buildOutput(session.state, [reply('retry_options', [], false)], {
          chips: getOptionChips(lang),
        });
      }
      return buildOutput(session.state, [reply('silence_prompt', [], false)]);
    }

    // Reset failure counters on valid input
    slots.failedUnderstandings = 0;
    slots.silenceCount = 0;

    // 9. Wrong-language / ambiguous-language check (ask once & lock)
    const isShortAck =
      intents.includes('yes') || intents.includes('no') || intents.includes('done');
    if (
      !demoPhotoId &&
      !langLocked &&
      !isShortAck &&
      input.langDetection.confidence < 0.6 &&
      (session.state === 'GREETING' || session.state === 'IDENTIFY_PRODUCT')
    ) {
      slots.awaitingLangChoice = true;
      return buildOutput(session.state, [reply('ask_language_once', [], false)]);
    }

    // 10. Handle demoPhotoId (vision flow) in any active pre-step state
    if (demoPhotoId) {
      if (demoPhotoId === 'router_label') {
        const prod = this.tools.identify_product(session.id, session.company_id, demoPhotoId);
        this.tools.analyze_image(session.id, demoPhotoId);
        if (prod) {
          slots.productId = prod.id;
          slots.productName = prod.name;
        }
        const cap = pickLine('capture_instructions', lang, script, {
          model: slots.productName ?? 'HX-200',
        });
        this.tools.request_capture(session.id, 'leds', cap.display);
        const kbIds = prod?.kbCardId ? [prod.kbCardId] : ['card_nb_product_hx200'];
        return buildOutput(
          'NEED_VISUAL',
          [reply('capture_instructions', kbIds, true, { model: 'HX-200' })],
          {
            capture: { kind: 'leds', instructions: cap.display },
          },
        );
      }

      const vision = this.tools.analyze_image(session.id, demoPhotoId);
      if (!vision) {
        return escalate(
          'unknown_photo',
          'Human review of uploaded photo',
          'out_of_kb',
          [],
          'neutral',
          false,
        );
      }

      if (vision.quality !== 'ok') {
        const cap = pickLine('blurry_retake', lang, script);
        return buildOutput('NEED_VISUAL', [reply('blurry_retake', [], false)], {
          capture: { kind: 'leds', instructions: cap.display },
        });
      }

      // Ensure product is set if user jumped straight to LED/display photo
      if (!slots.productId) {
        const prod = this.tools.identify_product(session.id, session.company_id, demoPhotoId);
        if (prod) {
          slots.productId = prod.id;
          slots.productName = prod.name;
        }
      }

      slots.pendingFacts = vision.facts.map((f) => ({
        key: f.key,
        value: f.value,
        confidence: f.confidence,
      }));
      slots.images = [...(slots.images ?? []), { photoId: demoPhotoId, facts: vision.facts }];

      const summaryText = vision.summary[lang === 'hinglish' ? 'hi' : lang] ?? vision.summary.en;
      this.tools.confirm_fact(session.id, vision.summary.en, vision.kbRefs[0]);

      let confirmKey = 'vision_confirm_generic';
      if (demoPhotoId === 'router_internet_red') confirmKey = 'vision_confirm_internet_red';
      if (demoPhotoId === 'router_los_red') confirmKey = 'vision_confirm_los_red';

      return buildOutput('VISION_CONFIRM', [
        reply(confirmKey, vision.kbRefs, vision.kbRefs.length > 0, { summary: summaryText }),
      ]);
    }

    // 11. State machine progression for text turns
    if (session.state === 'GREETING' || session.state === 'IDENTIFY_PRODUCT') {
      if (maskedText.trim()) {
        slots.lastSummary = slots.lastSummary ?? maskedText;
      }

      // WashWell E3 / UE
      if (
        companySlug === 'washwell' ||
        intents.includes('washer_e3') ||
        intents.includes('washer_ue')
      ) {
        const prod = this.tools.identify_product(session.id, session.company_id, 'WW-PRO7');
        if (prod) {
          slots.productId = prod.id;
          slots.productName = prod.name;
        }
        const flowKey = intents.includes('washer_ue')
          ? 'redistribute_laundry'
          : 'clean_drain_filter';
        const kbHits = this.tools.search_kb(
          session.id,
          session.company_id,
          'E3 drain',
          slots.productId,
        );
        const stepRes = this.tools.give_step(session.id, session.company_id, flowKey, 0, lang);
        if (stepRes) {
          slots.flowKey = flowKey;
          slots.flowCardId = stepRes.kbCardId;
          slots.stepIndex = 0;
          slots.totalSteps = stepRes.totalSteps;
          slots.stepsTried = [{ step: stepRes.stepEn, outcome: 'pending' }];
          return buildOutput('STEP_1', [
            reply('step_prompt', [stepRes.kbCardId, ...kbHits.slice(0, 1).map((k) => k.id)], true, {
              num: 1,
              total: stepRes.totalSteps,
              step: stepRes.stepText,
            }),
          ]);
        }
      }

      // TaskNest sync / login
      if (
        companySlug === 'tasknest' ||
        intents.includes('tasknest_sync') ||
        intents.includes('tasknest_login')
      ) {
        const prod = this.tools.identify_product(session.id, session.company_id, 'TaskNest');
        if (prod) {
          slots.productId = prod.id;
          slots.productName = prod.name;
        }
        const flowKey = intents.includes('tasknest_login') ? 'cant_login' : 'sync_stuck';
        const stepRes = this.tools.give_step(session.id, session.company_id, flowKey, 0, lang);
        if (stepRes) {
          slots.flowKey = flowKey;
          slots.flowCardId = stepRes.kbCardId;
          slots.stepIndex = 0;
          slots.totalSteps = stepRes.totalSteps;
          slots.stepsTried = [{ step: stepRes.stepEn, outcome: 'pending' }];
          return buildOutput('STEP_1', [
            reply('step_prompt', [stepRes.kbCardId], true, {
              num: 1,
              total: stepRes.totalSteps,
              step: stepRes.stepText,
            }),
          ]);
        }
      }

      // NetBridge: user explicitly gave HX-200
      if (intents.includes('model_hx200')) {
        const prod = this.tools.identify_product(session.id, session.company_id, 'HX-200');
        if (prod) {
          slots.productId = prod.id;
          slots.productName = prod.name;
        }
        const cap = pickLine('capture_instructions', lang, script, { model: 'HX-200' });
        this.tools.request_capture(session.id, 'leds', cap.display);
        const kbIds = prod?.kbCardId ? [prod.kbCardId] : ['card_nb_product_hx200'];
        return buildOutput(
          'NEED_VISUAL',
          [reply('capture_instructions', kbIds, true, { model: 'HX-200' })],
          {
            capture: { kind: 'leds', instructions: cap.display },
          },
        );
      }

      // NetBridge: symptom reported, ask for model or label photo
      this.tools.apply_rule(session.id, session.company_id, 'connectivity');
      const kbHits = this.tools.search_kb(
        session.id,
        session.company_id,
        'HX-200 router product',
        slots.productId,
      );
      const kbIds = kbHits.slice(0, 1).map((h) => h.id);
      if (kbIds.length === 0) kbIds.push('card_nb_product_hx200');

      const cap = pickLine('greeting_ask_model', lang, script, { company: companyName });
      return buildOutput('IDENTIFY_PRODUCT', [reply('greeting_ask_model', kbIds, true)], {
        capture: { kind: 'label', instructions: cap.display },
      });
    }

    if (session.state === 'VISION_CONFIRM') {
      if (intents.includes('yes') || intents.includes('done')) {
        slots.confirmedFacts = [...(slots.confirmedFacts ?? []), ...(slots.pendingFacts ?? [])];
        slots.pendingFacts = [];

        const hasLosRed = slots.confirmedFacts.some(
          (f) => f.key === 'LOS' && f.value === 'red_steady',
        );
        if (hasLosRed) {
          const kbHits = this.tools.search_kb(
            session.id,
            session.company_id,
            'LOS red steady fibre',
            slots.productId,
          );
          this.tools.apply_rule(session.id, session.company_id, 'fibre_fault');
          const safety = this.tools.refuse_risky_step(
            session.id,
            session.company_id,
            'fibre_cable_inspection',
          );
          const kbIds = Array.from(
            new Set([
              'card_nb_ind_los',
              'card_nb_esc_los',
              ...(safety.kbCardId ? [safety.kbCardId] : []),
              ...kbHits.slice(0, 1).map((h) => h.id),
            ]),
          );
          return escalate(
            'fibre_fault_los_red',
            'Schedule fibre technician visit',
            'escalate_fibre',
            kbIds,
            'neutral',
            true,
          );
        }

        // Determine fix flow
        let flowKey = 'restart_router';
        if (slots.confirmedFacts.some((f) => f.key === 'ERROR_CODE' && f.value === 'E3')) {
          flowKey = 'clean_drain_filter';
        } else if (slots.confirmedFacts.some((f) => f.key === 'SYNC_BADGE')) {
          flowKey = 'sync_stuck';
        }

        this.tools.search_kb(session.id, session.company_id, flowKey, slots.productId);
        const stepRes = this.tools.give_step(session.id, session.company_id, flowKey, 0, lang);
        if (stepRes) {
          slots.flowKey = flowKey;
          slots.flowCardId = stepRes.kbCardId;
          slots.stepIndex = 0;
          slots.totalSteps = stepRes.totalSteps;
          slots.stepsTried = [{ step: stepRes.stepEn, outcome: 'pending' }];
          return buildOutput('STEP_1', [
            reply('step_prompt', [stepRes.kbCardId], true, {
              num: 1,
              total: stepRes.totalSteps,
              step: stepRes.stepText,
            }),
          ]);
        }
      }

      if (intents.includes('no')) {
        slots.pendingFacts = [];
        const cap = pickLine('capture_instructions', lang, script, {
          model: slots.productName ?? 'HX-200',
        });
        return buildOutput('NEED_VISUAL', [reply('blurry_retake', [], false)], {
          capture: { kind: 'leds', instructions: cap.display },
        });
      }
    }

    if (session.state.startsWith('STEP_')) {
      const flowKey = slots.flowKey ?? 'restart_router';
      const currentIdx = slots.stepIndex ?? 0;
      const totalSteps = slots.totalSteps ?? 1;

      if (intents.includes('not_done') || intents.includes('no')) {
        if (slots.stepsTried && slots.stepsTried[currentIdx]) {
          slots.stepsTried[currentIdx]!.outcome = 'not_done';
        }
        return escalate(
          'step_failed',
          'Human agent follow-up after troubleshooting step failed',
          'escalate_human',
          slots.flowCardId ? [slots.flowCardId] : [],
          'neutral',
          Boolean(slots.flowCardId),
        );
      }

      if (intents.includes('done') || intents.includes('yes')) {
        if (slots.stepsTried && slots.stepsTried[currentIdx]) {
          slots.stepsTried[currentIdx]!.outcome = 'done';
        }

        const nextIdx = currentIdx + 1;
        if (nextIdx < totalSteps) {
          const stepRes = this.tools.give_step(
            session.id,
            session.company_id,
            flowKey,
            nextIdx,
            lang,
          );
          if (stepRes) {
            slots.stepIndex = nextIdx;
            slots.stepsTried = [
              ...(slots.stepsTried ?? []),
              { step: stepRes.stepEn, outcome: 'pending' },
            ];
            return buildOutput(`STEP_${nextIdx + 1}`, [
              reply('step_prompt', [stepRes.kbCardId], true, {
                num: nextIdx + 1,
                total: stepRes.totalSteps,
                step: stepRes.stepText,
              }),
            ]);
          }
        }

        // All steps done! If user already confirmed it's working ("ab chal raha hai" / "working")
        const alreadyConfirmedWorking =
          /\b(ab chal raha|chal raha hai|working|fixed|resolved)\b/i.test(maskedText) ||
          /(चल रहा है|चालू झालं)/.test(maskedText);

        const flowCardIds = slots.flowCardId ? [slots.flowCardId] : [];
        if (alreadyConfirmedWorking) {
          this.traceBus.emit({
            sessionId: session.id,
            type: 'thought',
            name: 'issue_resolved',
            output: 'Customer confirmed service restored',
            kbCardId: flowCardIds[0],
            narration: { en: 'Issue verified and marked SOLVED' },
          });
          return buildOutput('SOLVED', [
            reply('solved_summary', flowCardIds, flowCardIds.length > 0),
          ]);
        }

        return buildOutput('VERIFY', [reply('verify_working', [], false)]);
      }
    }

    if (session.state === 'VERIFY') {
      const flowCardIds = slots.flowCardId ? [slots.flowCardId] : [];
      if (intents.includes('done') || intents.includes('yes')) {
        this.traceBus.emit({
          sessionId: session.id,
          type: 'thought',
          name: 'issue_resolved',
          output: 'Customer confirmed service restored',
          kbCardId: flowCardIds[0],
          narration: { en: 'Issue verified and marked SOLVED' },
        });
        return buildOutput('SOLVED', [
          reply('solved_summary', flowCardIds, flowCardIds.length > 0),
        ]);
      }
      if (intents.includes('not_done') || intents.includes('no')) {
        return escalate(
          'unresolved_after_steps',
          'Escalate to technical support - issue persists after fix flow',
          'escalate_human',
          flowCardIds,
          'neutral',
          flowCardIds.length > 0,
        );
      }
    }

    // Fallback: search KB for the text, if no hit -> out_of_kb escalate
    const fallbackHits = this.tools.search_kb(
      session.id,
      session.company_id,
      maskedText,
      slots.productId,
    );
    if (fallbackHits.length === 0) {
      return escalate(
        'out_of_kb',
        'No verified KB match - human review',
        'out_of_kb',
        [],
        'neutral',
        false,
      );
    }

    return buildOutput(session.state, [reply('retry_unclear', [], false)]);
  }
}
