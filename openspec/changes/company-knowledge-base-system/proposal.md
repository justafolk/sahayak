# Proposal: End-to-End Company Knowledge Base System

## Why

Right now, Sahayak has a strong Studio UI (`web/src/pages/Studio/`) and initial KB helpers (`server/src/kb/parser.ts`, `coverage.ts`, `conflicts.ts`), but the knowledge base is still largely **seed-driven**:

1. **No self-serve company onboarding**: Users can switch between the 3 seeded companies (`netbridge`, `washwell`, `tasknest`), but cannot create a new company + product from scratch.
2. **Limited document ingestion**: Only CSV/Markdown error-code tables are parsed; full manuals, FAQs, safety notices, and LED indicator tables are not automatically extracted into the 6 structured card types (`product`, `indicator`, `error_code`, `fix_flow`, `safety`, `escalation_rule`), nor are new conflicts automatically detected on ingest.
3. **Newly added KB cards don't immediately power keyless answers**: `ScriptedBrain` handles seeded flows, while newly pasted/ingested cards or Console "Add to KB" cards are not indexed with full-text search (SQLite FTS5) for dynamic KB-grounded replies.
4. **Missing provenance & diff polish**: Operators cannot inspect the exact source document line/page alongside a card or view a side-by-side diff across `kb_versions`.

Building the full **Company Knowledge Base System** makes Sahayak's core promise real: _any company uploads its manuals once, resolves ambiguities in an interview, and immediately gets a grounded voice & WhatsApp agent._

---

## What Changes

### 1. Self-Serve Company & Product Onboarding

- **`POST /api/companies`**: Create a new company (`name`, `slug`, `domain`, `tone`, `hours`, `escalationContacts`) with default runtime rules and initial `draft` status.
- **`POST /api/companies/:slug/products`**: Add products with model codes/aliases (`model_codes_json`) and image hints.
- **Studio "New Company" Modal / Drawer**: Accessible from the company switcher or Studio header so a presenter can onboard a fresh company live in under 30 seconds.

### 2. Multi-Format Ingestion & Automatic Conflict Detection (`server/src/kb/ingest.ts`)

- **Schema update** (`server/src/db/schema.sql`): Add `content_text` column to `documents` so ingested manuals/FAQs are stored and inspectable.
- **Deterministic Keyless Extractor**: Parse Markdown/TXT/CSV manuals into all 6 card types using section/heading/table/bullet heuristics:
  - LED tables -> `indicator` cards
  - Numbered troubleshooting steps -> `fix_flow` cards (`{en}` with optional translation)
  - Warning/Caution/Never blocks -> `safety` cards
  - Error-code tables -> `error_code` cards
  - Billing/escalation policies -> `escalation_rule` cards
- **Optional LLM Extractor** (when `OPENROUTER_API_KEY` is set): Structured JSON extraction for arbitrary/free-form manuals and PDFs, with automatic fallback to the deterministic extractor.
- **Automatic Conflict Detector** (`server/src/kb/conflicts.ts`): When new draft cards are extracted, compare numeric durations, error-code meanings, and escalation actions against existing cards for the same product and automatically create `open` rows in `conflicts` when contradictions are found.

### 3. SQLite FTS5 Search & Dynamic Keyless Grounding

- **FTS5 Virtual Table (`kb_cards_fts`)**: Index `title`, `snippet`, and `fields_json` for fast BM25-ranked retrieval in `search_kb(query, company, product)`.
- **Dynamic KB-Grounded Reply in `ScriptedBrain`**: When a user query does not match a hardcoded golden-path script, query `search_kb` (verified cards only) and, if a strong match is found, reply with the grounded card content + `kbCardIds` citation instead of immediately escalating.

### 4. Studio Provenance, Version Diff & Live KB Sandbox

- **Document Viewer & Provenance**: Clicking a card's `sourceDocTitle · p.N` opens the source document snippet/line in context.
- **Side-by-Side Version Diff** (`web/src/pages/Studio/KnowledgeCards.tsx`): Compare any two `kb_versions` rows (highlighting changed fields and resolution reason).
- **Inline "Ask Your KB" Sandbox**: A compact test prompt inside Studio's Overview/Cards view that hits `POST /api/turn` and displays the cited `kb_card_id` and Glass Box narration immediately after verifying a card.

---

## Non-Goals (Out of Scope)

- Multi-tenant auth/RBAC or billing
- External vector databases (SQLite FTS5 keeps the single-container, zero-dependency architecture intact)
- Production OCR for scanned image-only PDFs
