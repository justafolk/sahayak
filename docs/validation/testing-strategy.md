# Testing Strategy

Sahayak uses **Vitest** (`pnpm run test`) for unit and turn-by-turn flow tests, plus `scripts/smoke.sh` for containerized end-to-end verification.

## Planned Test Coverage (per `SAHAYAK_BUILD_PLAN.md`)

- **Language detection**: >= 20 utterances across `en`, `hi`, `mr`, and `hinglish` (Devanagari and Roman scripts).
- **PII masking**: card numbers (12-16 digits), OTPs, and passwords in English, Hindi, and Marathi phrasings.
- **Perceptual hash matching**: exact demo photo, resized copy, re-encoded JPEG, and non-matching image rejection.
- **Rule-based paste parser**: sample CSV and markdown error-code tables.
- **Coverage & Go-live gating**: slot calculation and conflict resolution lifting coverage >= 80%.
- **Golden paths**: Call 1 (Hinglish, solved) and Call 2 (Marathi, escalated) turn-by-turn tests asserting every substantive reply carries a `kb_card_id` citation.
- **Error paths**: low-confidence retry x2, silence, risky step refusal, frustration escalation, and out-of-KB escalation.

## Container Smoke Test

`scripts/smoke.sh` verifies `docker compose up -d --build`, waits for `/api/health`, asserts `/` serves the app HTML, asserts `/api/status` reports `brain: scripted`, and tears down with `docker compose down`.
