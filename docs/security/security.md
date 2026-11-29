# Security

## Application Security Controls

- **PII Masking**: `mask_pii` (`server/src/agent/pii.ts`) must mask 12-16 digit card numbers, OTPs (4-8 digits), and passwords before persisting to SQLite or displaying in the Glass Box, Console, or case briefs, emitting a `rule` trace event.
- **Risky Step Refusal**: `refuse_risky_step` refuses unsafe physical actions (opening routers, inspecting fibre ends, bending fibre cables), cites the safety card, and escalates immediately.
- **No Secrets in Repo**: `.env` is gitignored; `.env.example` contains placeholder values only. `GET /api/status` never returns `OPENROUTER_API_KEY`.
- **Keyless Offline Safety**: In keyless mode, no outbound runtime network calls are made by the server.

## Scanning & Audits

- **SAST**: `pnpm run semgrep` runs `semgrep scan --config auto . || true` (with custom rules in `semgrep.yml`).
- **Dependency Audit**: `pnpm run audit` runs `pnpm audit --audit-level=high || true`.
- **Automated Updates**: `.github/dependabot.yml` checks `/`, `/server`, `/web` (`npm`), and `.github/workflows/` (`github-actions`) weekly.
