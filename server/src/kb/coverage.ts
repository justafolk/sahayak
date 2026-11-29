import type Database from 'better-sqlite3';

export type CardType =
  | 'product'
  | 'indicator'
  | 'error_code'
  | 'fix_flow'
  | 'safety'
  | 'escalation_rule';

export interface CoverageBreakdownItem {
  type: CardType;
  label: string;
  verified: number;
  draft: number;
  conflict: number;
  expected: number;
  percentage: number;
}

export interface CoverageGap {
  id: string;
  type: CardType;
  title: string;
  question: string;
  severity: 'conflict' | 'missing';
  conflictId?: string;
  suggestedKey?: string;
}

export interface GoLiveChecklistItem {
  id: string;
  label: string;
  passed: boolean;
  detail: string;
}

export interface CoverageResult {
  companySlug: string;
  score: number;
  verifiedSlots: number;
  totalSlots: number;
  openConflicts: number;
  breakdown: CoverageBreakdownItem[];
  gaps: CoverageGap[];
  checklist: GoLiveChecklistItem[];
  goLiveReady: boolean;
  testCallPassed: boolean;
}

interface CompanyRow {
  id: string;
  slug: string;
  tone: string;
  hours_json: string;
  escalation_contacts_json: string;
}

interface CardRow {
  id: string;
  type: CardType;
  title: string;
  fields_json: string;
  status: 'draft' | 'verified' | 'conflict';
}

interface ConflictRow {
  id: string;
  card_a_id: string;
  question: string;
  status: 'open' | 'resolved';
}

interface RuleRow {
  key: string;
  value_json: string;
}

const TYPE_LABELS: Record<CardType, string> = {
  product: 'Products',
  indicator: 'Indicators (LEDs)',
  error_code: 'Error Codes',
  fix_flow: 'Fix Flows',
  safety: 'Safety Rules',
  escalation_rule: 'Escalation Rules',
};

const ALL_TYPES: CardType[] = [
  'product',
  'indicator',
  'error_code',
  'fix_flow',
  'safety',
  'escalation_rule',
];

interface ExpectedGapSpec {
  id: string;
  type: CardType;
  title: string;
  question: string;
  suggestedKey: string;
  matchTokens: string[];
}

const NETBRIDGE_GAP_SPECS: ExpectedGapSpec[] = [
  {
    id: 'gap_nb_dth_signal',
    type: 'fix_flow',
    title: 'DTH No Signal fix flow',
    question: 'No fix flow for DTH no signal. How should the agent handle it?',
    suggestedKey: 'dth_no_signal',
    matchTokens: ['dth', 'no signal', 'set-top'],
  },
  {
    id: 'gap_nb_slow_speed',
    type: 'fix_flow',
    title: 'Slow broadband speed fix flow',
    question: 'No fix flow for slow Wi-Fi or broadband speed. What steps should the agent guide?',
    suggestedKey: 'slow_speed',
    matchTokens: ['slow', 'speed', 'bandwidth'],
  },
  {
    id: 'gap_nb_drops',
    type: 'fix_flow',
    title: 'Intermittent Wi-Fi drops fix flow',
    question: 'No fix flow for frequent Wi-Fi disconnections. How should the agent troubleshoot?',
    suggestedKey: 'intermittent_drops',
    matchTokens: ['intermittent', 'disconnect', 'drop'],
  },
  {
    id: 'gap_nb_wan_port',
    type: 'fix_flow',
    title: 'LAN / WAN port link down fix flow',
    question: 'No fix flow for LAN/WAN port link down. How should the agent guide cable checks?',
    suggestedKey: 'wan_port_down',
    matchTokens: ['wan_port_down', 'lan/wan port'],
  },
  {
    id: 'gap_nb_legal',
    type: 'escalation_rule',
    title: 'Legal / regulatory escalation rule',
    question: 'No escalation rule for legal or regulatory notices. How should the agent route them?',
    suggestedKey: 'legal',
    matchTokens: ['legal', 'regulatory'],
  },
  {
    id: 'gap_nb_stb_error',
    type: 'error_code',
    title: 'DTH set-top box error code (STB-01)',
    question: 'No error code card for DTH set-top box errors (e.g. STB-01). What does it mean?',
    suggestedKey: 'STB-01',
    matchTokens: ['stb', 'set-top', 'dth'],
  },
];

function cardMatchesSpec(card: CardRow, spec: ExpectedGapSpec): boolean {
  const haystack = `${card.title} ${card.fields_json}`.toLowerCase();
  return spec.matchTokens.some((tok) => haystack.includes(tok));
}

function parseJsonSafe<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

/**
 * Compute KB coverage breakdown, gaps, and Go-Live checklist for a company.
 */
export function computeCoverage(db: Database.Database, companySlug: string): CoverageResult {
  const company = db
    .prepare(
      `SELECT id, slug, tone, hours_json, escalation_contacts_json
       FROM companies WHERE slug = ?`,
    )
    .get(companySlug) as CompanyRow | undefined;

  if (!company) {
    throw new Error(`Company not found: ${companySlug}`);
  }

  const productCountRow = db
    .prepare(`SELECT COUNT(*) AS cnt FROM products WHERE company_id = ?`)
    .get(company.id) as { cnt: number };
  const productCount = productCountRow.cnt;

  const cards = db
    .prepare(`SELECT id, type, title, fields_json, status FROM kb_cards WHERE company_id = ?`)
    .all(company.id) as CardRow[];

  const openConflictsRows = db
    .prepare(
      `SELECT id, card_a_id, question, status
       FROM conflicts WHERE company_id = ? AND status = 'open'`,
    )
    .all(company.id) as ConflictRow[];

  const ruleRows = db
    .prepare(`SELECT key, value_json FROM rules WHERE company_id = ?`)
    .all(company.id) as RuleRow[];

  const rulesMap = new Map<string, unknown>();
  for (const r of ruleRows) {
    rulesMap.set(r.key, parseJsonSafe(r.value_json, null));
  }

  const gaps: CoverageGap[] = [];
  for (const c of openConflictsRows) {
    gaps.push({
      id: `conflict_${c.id}`,
      type: 'fix_flow',
      title: 'Unresolved knowledge conflict',
      question: c.question,
      severity: 'conflict',
      conflictId: c.id,
    });
  }

  const countsByType: Record<CardType, { verified: number; draft: number; conflict: number }> = {
    product: { verified: 0, draft: 0, conflict: 0 },
    indicator: { verified: 0, draft: 0, conflict: 0 },
    error_code: { verified: 0, draft: 0, conflict: 0 },
    fix_flow: { verified: 0, draft: 0, conflict: 0 },
    safety: { verified: 0, draft: 0, conflict: 0 },
    escalation_rule: { verified: 0, draft: 0, conflict: 0 },
  };

  for (const card of cards) {
    const bucket = countsByType[card.type];
    if (bucket) {
      bucket[card.status] += 1;
    }
  }

  const missingByType: Record<CardType, number> = {
    product: 0,
    indicator: 0,
    error_code: 0,
    fix_flow: 0,
    safety: 0,
    escalation_rule: 0,
  };

  if (company.slug === 'netbridge') {
    for (const spec of NETBRIDGE_GAP_SPECS) {
      const covered = cards.some(
        (c) => c.type === spec.type && c.status === 'verified' && cardMatchesSpec(c, spec),
      );
      if (!covered) {
        missingByType[spec.type] += 1;
        gaps.push({
          id: spec.id,
          type: spec.type,
          title: spec.title,
          question: spec.question,
          severity: 'missing',
          suggestedKey: spec.suggestedKey,
        });
      }
    }
  } else {
    // Generic baseline expectations for stub/new companies
    for (const type of ALL_TYPES) {
      const minExpected = type === 'escalation_rule' ? 2 : 1;
      const verified = countsByType[type].verified;
      if (verified < minExpected && countsByType[type].conflict === 0) {
        const missing = minExpected - verified;
        missingByType[type] += missing;
        gaps.push({
          id: `gap_${company.slug}_${type}`,
          type,
          title: `Missing ${TYPE_LABELS[type].toLowerCase()}`,
          question: `No verified ${TYPE_LABELS[type].toLowerCase()} card found. What should the agent know?`,
          severity: 'missing',
        });
      }
    }
  }

  let verifiedSlots = 0;
  let totalSlots = 0;

  const breakdown: CoverageBreakdownItem[] = ALL_TYPES.map((type) => {
    const { verified, draft, conflict } = countsByType[type];
    const missing = missingByType[type];
    // Expected slots = verified + conflicts + missing expected gaps (drafts don't inflate expected)
    const expected = Math.max(1, verified + conflict + missing);
    verifiedSlots += verified;
    totalSlots += expected;

    return {
      type,
      label: TYPE_LABELS[type],
      verified,
      draft,
      conflict,
      expected,
      percentage: Math.min(100, Math.round((verified / expected) * 100)),
    };
  });

  const score = totalSlots > 0 ? Math.min(100, Math.round((verifiedSlots / totalSlots) * 100)) : 0;

  const aiResolve = rulesMap.get('ai_may_resolve_alone');
  const alwaysEscalate = rulesMap.get('always_escalate');
  const rulesConfigured =
    Array.isArray(aiResolve) &&
    aiResolve.length > 0 &&
    Array.isArray(alwaysEscalate) &&
    alwaysEscalate.length > 0;

  const contacts = parseJsonSafe<Array<{ name: string; phone: string }>>(
    company.escalation_contacts_json,
    [],
  );
  const ruleContacts = rulesMap.get('escalation_contacts');
  const hasContacts =
    (Array.isArray(ruleContacts) && ruleContacts.length > 0) || contacts.length > 0;

  const ruleHours = rulesMap.get('hours');
  const hasHours =
    (typeof ruleHours === 'string' && ruleHours.trim().length > 0) ||
    company.hours_json.trim().length > 2;

  const ruleTone = rulesMap.get('tone');
  const hasTone =
    (typeof ruleTone === 'string' && ruleTone.trim().length > 0) ||
    company.tone.trim().length > 0;

  const testCallPassed = rulesMap.get('studio_test_call_passed') === true;
  const openConflicts = openConflictsRows.length;

  const checklist: GoLiveChecklistItem[] = [
    {
      id: 'product',
      label: 'At least 1 product configured',
      passed: productCount >= 1,
      detail: `${productCount} product(s)`,
    },
    {
      id: 'coverage',
      label: 'Coverage score >= 80%',
      passed: score >= 80,
      detail: `${score}% (${verifiedSlots}/${totalSlots} slots verified)`,
    },
    {
      id: 'conflicts',
      label: '0 open knowledge conflicts',
      passed: openConflicts === 0,
      detail: openConflicts === 0 ? 'All resolved' : `${openConflicts} open conflict(s)`,
    },
    {
      id: 'rules',
      label: 'Autonomy & escalation rules set',
      passed: rulesConfigured,
      detail: rulesConfigured ? 'Configured' : 'Incomplete rules',
    },
    {
      id: 'contacts',
      label: 'Escalation contact set',
      passed: hasContacts,
      detail: hasContacts ? 'Contact configured' : 'Missing contact',
    },
    {
      id: 'hours',
      label: 'Support hours set',
      passed: hasHours,
      detail: hasHours ? 'Configured' : 'Missing hours',
    },
    {
      id: 'tone',
      label: 'Agent tone set',
      passed: hasTone,
      detail: hasTone ? 'Configured' : 'Missing tone',
    },
    {
      id: 'test_call',
      label: 'Golden-path test call passed',
      passed: testCallPassed,
      detail: testCallPassed ? 'Passed' : 'Not run yet',
    },
  ];

  const goLiveReady = checklist.every((item) => item.passed);

  return {
    companySlug: company.slug,
    score,
    verifiedSlots,
    totalSlots,
    openConflicts,
    breakdown,
    gaps,
    checklist,
    goLiveReady,
    testCallPassed,
  };
}
