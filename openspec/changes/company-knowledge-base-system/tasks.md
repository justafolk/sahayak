# Implementation Tasks: Company Knowledge Base System

## Phase 1: Schema, FTS5 Index & Company Onboarding

- [ ] **1.1** Add `content_text TEXT` to `documents` in `server/src/db/schema.sql` (with safe `ALTER TABLE` migration check in `server/src/db/migrate.ts` for existing DBs).
- [ ] **1.2** Add SQLite `kb_cards_fts` FTS5 virtual table + triggers (`INSERT`, `UPDATE`, `DELETE`) in `server/src/db/schema.sql` and backfill existing seeded cards.
- [ ] **1.3** Add `POST /api/companies` and `POST /api/companies/:slug/products` in `server/src/routes/companies.ts` (with slug validation, default `rules` seeding, and `409` duplicate slug handling).
- [ ] **1.4** Add a "New Company" onboarding modal/drawer in `web/src/components/ShellHeader.tsx` or `web/src/pages/Studio/Studio.tsx` wired to `POST /api/companies` and `fetchBootstrap()`.

## Phase 2: Multi-Format Ingestion & Auto-Conflict Detection

- [ ] **2.1** Create `server/src/kb/ingest.ts` with `ingestDocument(db, { companySlug, productId, title, kind, text })` supporting:
  - Markdown/TXT section & numbered-step extraction -> `fix_flow` cards
  - Markdown/CSV LED state tables -> `indicator` cards
  - Error-code tables -> `error_code` cards (reusing `parseErrorTableText` in `server/src/kb/parser.ts`)
  - Safety/Warning callouts -> `safety` cards
  - Escalation policy lines -> `escalation_rule` cards
- [ ] **2.2** Add optional `extractWithLlm()` in `server/src/kb/ingest.ts` using `OpenRouterClient` when `OPENROUTER_API_KEY` is set, with clean fallback to the deterministic extractor.
- [ ] **2.3** Extend `server/src/kb/conflicts.ts` with `detectConflictsForCards(db, companyId, newCards)` to detect numeric/action contradictions (e.g., conflicting reset hold times or error-code actions) and insert `conflicts` rows.
- [ ] **2.4** Wire `POST /api/kb/ingest` and `GET /api/documents/:id` (returns full `content_text` + linked cards) in `server/src/routes/studio.ts`.
- [ ] **2.5** Write unit tests in `server/src/kb/ingest.test.ts` covering multi-type extraction and automatic conflict generation.

## Phase 3: FTS5 Retrieval & Dynamic KB Grounding

- [ ] **3.1** Upgrade `AgentTools.search_kb()` in `server/src/agent/tools.ts` to query `kb_cards_fts` with BM25 ranking (filtering `status = 'verified'` and active `company_id`), falling back to `LIKE` if FTS query syntax has special characters.
- [ ] **3.2** Update `ScriptedBrain` (`server/src/agent/brains/scripted.ts`) so that when no fixed golden-path intent matches, it runs `search_kb` on verified cards and returns a grounded response citing `kbCardIds` (only escalating when no verified card matches).
- [ ] **3.3** Write an integration test in `server/src/agent/brains/scripted.test.ts` verifying that a newly ingested + verified card is immediately answerable with its `kbCardId` citation.

## Phase 4: Studio UI Upgrades (Provenance, Diff, Live Sandbox)

- [ ] **4.1** Update `web/src/pages/Studio/DocumentsAndParse.tsx` to support full-manual upload (`.md`, `.txt`, `.csv`) and paste ingestion via `POST /api/kb/ingest`, showing extracted card counts by type and newly flagged conflicts.
- [ ] **4.2** Add a **Document Provenance Drawer** when clicking `sourceDocTitle · p.N` on any card in `KnowledgeCards.tsx`.
- [ ] **4.3** Add a **Version Diff** view inside `KnowledgeCards.tsx` comparing `v(N-1)` vs `v(N)` `fields_json`.
- [ ] **4.4** Add an **"Ask Your KB" Live Sandbox** widget in `Studio.tsx` so operators can test newly verified cards against `/api/turn` without leaving Studio.

## Phase 5: End-to-End Verification

- [ ] **5.1** Add an end-to-end Vitest flow test: create new company -> ingest sample manual -> auto-detect conflict -> resolve conflict -> verify cards -> run test call -> go live -> query via `/api/turn` and assert `kbCardIds` citation.
- [ ] **5.2** Run `pnpm -r exec tsc --noEmit`, `pnpm exec vitest run`, and `pnpm -r build`.
