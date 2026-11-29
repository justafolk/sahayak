export type CardType =
  | 'product'
  | 'indicator'
  | 'error_code'
  | 'fix_flow'
  | 'safety'
  | 'escalation_rule';

export type CardStatus = 'draft' | 'verified' | 'conflict';

export interface StudioCompany {
  id: string;
  name: string;
  slug: string;
  domain: string;
  tone: string;
  hours: Record<string, unknown>;
  escalationContacts: Array<{ name: string; role: string; phone: string }>;
  status: 'draft' | 'live';
}

export interface StudioProduct {
  id: string;
  companyId: string;
  name: string;
  modelCodes: string[];
  category: string;
  imageHint: string | null;
}

export interface StudioDocument {
  id: string;
  company_id: string;
  title: string;
  kind: string;
  pages: number;
  status: string;
  ingested_at: string;
}

export interface KbVersionEntry {
  id: string;
  version: number;
  fields: Record<string, unknown>;
  changedBy: string;
  reason: string;
  at: string;
}

export interface KbCard {
  id: string;
  companyId: string;
  productId: string | null;
  type: CardType;
  title: string;
  fields: Record<string, unknown>;
  sourceDocId: string | null;
  sourceDocTitle: string | null;
  sourcePage: number | null;
  snippet: string;
  status: CardStatus;
  approver: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  versions: KbVersionEntry[];
}

export interface KbConflict {
  id: string;
  company_id: string;
  card_a_id: string;
  card_b_id: string | null;
  question: string;
  option_a: string;
  option_b: string;
  status: 'open' | 'resolved';
  resolution: string | null;
  resolved_by: string | null;
  at: string;
}

export interface CompanyRules {
  ai_may_resolve_alone: string[];
  always_escalate: string[];
  tone: string;
  hours: string;
  escalation_contacts: Array<{ name: string; role: string; phone: string }>;
  max_failed_understandings: number;
  silence_seconds: number;
}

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

export interface CoverageData {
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

export interface StudioKbPayload {
  company: StudioCompany;
  products: StudioProduct[];
  documents: StudioDocument[];
  cards: KbCard[];
  conflicts: KbConflict[];
  rules: Partial<CompanyRules>;
  coverage: CoverageData;
}

export interface TestCallStep {
  step: string;
  input: string;
  expectedState: string;
  actualState: string;
  kbCardIds: string[];
  passed: boolean;
}

export interface TestCallResult {
  passed: boolean;
  companySlug: string;
  steps: TestCallStep[];
  details: string;
  coverage: CoverageData;
}
