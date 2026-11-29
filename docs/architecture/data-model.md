# Data Model & Seed Data

Sahayak uses SQLite (`better-sqlite3`, or Node's built-in `node:sqlite` as fallback) stored at `/app/data/sahayak.db` in Docker. Migrations and seed data run automatically on first start (`server/src/db/migrate.ts`, `server/src/db/seed/`).

## Core Tables

| Table | Purpose |
| --- | --- |
| `companies` | Company profile, tone, hours, escalation contacts, `status` (`draft \| live`) |
| `products` | Product catalog and accepted model codes (`model_codes_json`) |
| `documents` | Uploaded/ingested manuals, FAQs, error tables, guides |
| `kb_cards` | Six card types (`product \| indicator \| error_code \| fix_flow \| safety \| escalation_rule`), `status` (`draft \| verified \| conflict`), `version` |
| `kb_versions` | Audit trail of card edits and conflict resolutions |
| `conflicts` | Open/resolved contradictions between source documents |
| `rules` | Per-company runtime rules (`ai_may_resolve_alone`, `always_escalate`, `tone`, `hours`, `max_failed_understandings`, `silence_seconds`) |
| `sessions` | Active customer sessions with `channel`, detected `lang`, `script`, `lang_locked`, and `state` |
| `messages` | Masked conversation turns (`text_masked`, `translation_en`, `audio_ref`, `confidence`) |
| `cases` | Escalated human cases (`open \| taken \| resolved`, `urgency`, `brief_json`) |
| `trace_events` | Persisted Glass Box events (`heard \| thought \| tool \| said \| rule \| error \| handoff`) |
| `demo_photos` | Pre-authored demo photo registry with perceptual hashes (`phash`) and `result_json` |

## Seeded Companies

1. **NetBridge Broadband** (full demo company): `HX-200` fibre router/ONT, 6 indicator states, 4 fix flows (`restart_router`, `wifi_button`, `check_power`, `factory_reset`), safety cards, error-code table, escalation rules, and 1 seeded conflict (10 s vs 5 s reset pin) keeping initial coverage at ~78% until resolved in Studio.
2. **WashWell** (thin stub): Washing machine errors (`E3`, `UE`), escalation rule, and demo photo.
3. **TaskNest** (thin stub): SaaS login/sync troubleshooting cards, escalation rule, and demo photo.
