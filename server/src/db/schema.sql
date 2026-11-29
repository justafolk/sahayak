CREATE TABLE IF NOT EXISTS companies (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  domain TEXT NOT NULL,
  tone TEXT NOT NULL,
  hours_json TEXT NOT NULL,
  escalation_contacts_json TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft', 'live'))
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  model_codes_json TEXT NOT NULL,
  category TEXT NOT NULL,
  image_hint TEXT
);

CREATE TABLE IF NOT EXISTS documents (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  kind TEXT NOT NULL CHECK (kind IN ('manual', 'faq', 'error_table', 'guide')),
  pages INTEGER NOT NULL,
  status TEXT NOT NULL,
  ingested_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS kb_cards (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  product_id TEXT REFERENCES products(id) ON DELETE SET NULL,
  type TEXT NOT NULL CHECK (type IN ('product', 'indicator', 'error_code', 'fix_flow', 'safety', 'escalation_rule')),
  title TEXT NOT NULL,
  fields_json TEXT NOT NULL,
  source_doc_id TEXT REFERENCES documents(id) ON DELETE SET NULL,
  source_page INTEGER,
  snippet TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('draft', 'verified', 'conflict')),
  approver TEXT,
  version INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS kb_versions (
  id TEXT PRIMARY KEY,
  card_id TEXT NOT NULL REFERENCES kb_cards(id) ON DELETE CASCADE,
  version INTEGER NOT NULL,
  fields_json TEXT NOT NULL,
  changed_by TEXT NOT NULL,
  reason TEXT NOT NULL,
  at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS conflicts (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  card_a_id TEXT NOT NULL REFERENCES kb_cards(id) ON DELETE CASCADE,
  card_b_id TEXT REFERENCES kb_cards(id) ON DELETE SET NULL,
  question TEXT NOT NULL,
  option_a TEXT NOT NULL,
  option_b TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('open', 'resolved')),
  resolution TEXT,
  resolved_by TEXT,
  at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS rules (
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  key TEXT NOT NULL,
  value_json TEXT NOT NULL,
  PRIMARY KEY (company_id, key)
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  company_id TEXT NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
  channel TEXT NOT NULL,
  lang TEXT NOT NULL DEFAULT 'en',
  script TEXT NOT NULL DEFAULT 'latin',
  lang_locked INTEGER NOT NULL DEFAULT 0,
  state TEXT NOT NULL DEFAULT 'GREETING',
  slots_json TEXT NOT NULL DEFAULT '{}',
  started_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  sender TEXT NOT NULL CHECK (sender IN ('user', 'agent', 'human')),
  text_masked TEXT NOT NULL,
  lang TEXT NOT NULL,
  translation_en TEXT,
  attachments_json TEXT NOT NULL DEFAULT '[]',
  audio_ref TEXT,
  confidence REAL,
  at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS cases (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK (status IN ('open', 'taken', 'resolved')),
  urgency INTEGER NOT NULL DEFAULT 1,
  brief_json TEXT NOT NULL,
  assigned_agent TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS trace_events (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  t_ms INTEGER NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('heard', 'thought', 'tool', 'said', 'rule', 'error', 'handoff')),
  name TEXT NOT NULL,
  input TEXT,
  output TEXT,
  kb_card_id TEXT,
  confidence REAL,
  at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS demo_photos (
  id TEXT PRIMARY KEY,
  filename TEXT NOT NULL,
  phash TEXT NOT NULL,
  kind TEXT NOT NULL,
  result_json TEXT NOT NULL
);
