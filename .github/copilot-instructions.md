# Sahayak — GitHub Copilot Instructions

## Project Overview

Sahayak is a voice-first AI support platform (monorepo with `server/` and `web/` pnpm workspaces) built on Node 20 + Express + TypeScript + SQLite (`better-sqlite3` / `node:sqlite`) and React 18 + Vite + TypeScript + Tailwind CSS + Zustand + Vitest. See [SAHAYAK_BUILD_PLAN.md](../SAHAYAK_BUILD_PLAN.md) and [docs/workflow-overview.md](../docs/workflow-overview.md).

## Validation and Build Commands

Deterministic checks are configured in **advisory mode** (findings surface as warnings without blocking commits or CI):

- Unified validation: `pnpm run validate`
- Individual checks: `pnpm run lint`, `pnpm run type-check`, `pnpm run test`, `pnpm run build`, `pnpm run semgrep`, `pnpm run audit`
- Container smoke test (once app is scaffolded): `scripts/smoke.sh`

## Coding Conventions and Constraints

- Package manager: always use `pnpm` (never `npm` or `yarn` for workspace installs).
- TypeScript: strict mode (`"strict": true`) across `server/` and `web/`.
- ESLint: flat config (`eslint.config.mjs`) with TypeScript, SonarJS (`cognitive-complexity` 15, `max-switch-cases` 30), `unused-imports`, React, React Hooks, and `jsx-a11y` rules.
- Keyless default: the app must start and run its core flows (`ScriptedBrain`, demo photos, Web Speech API) with zero `.env` or API keys. Never hardcode LLM model names or API keys.
- Grounding: every substantive agent reply must cite a `kb_card_id`.

## Routing to Docs, Specs, and Skills

- **Architecture & Data Model**: [docs/architecture/overview.md](../docs/architecture/overview.md), [docs/architecture/data-model.md](../docs/architecture/data-model.md)
- **Dev Environment & Validation**: [docs/dev-environment/first-time-setup.md](../docs/dev-environment/first-time-setup.md), [docs/validation/local-validation-workflow.md](../docs/validation/local-validation-workflow.md)
- **Spec-Driven Development (OpenSpec)**: All non-trivial changes must use OpenSpec under `openspec/changes/` (`/openspec-propose`, `/opsx-new`, `/opsx-apply`, `/opsx-verify`, `/opsx-archive`).
- **Skills & Agents**: See [AGENTS.md](../AGENTS.md) and [docs/conventions/apm-management.md](../docs/conventions/apm-management.md).

## Safety Boundaries

- Never commit `.env`, secrets, API keys (`OPENROUTER_API_KEY`), or SQLite `.db` files.
- Never bypass PII masking (`mask_pii` for card numbers, OTPs, passwords) before storage or UI display.
- Never advise customers on risky physical actions (opening routers, inspecting fibre ends); refuse and escalate via `refuse_risky_step`.
- Do not modify `.github/dependabot.yml` or CI enforcement settings without explicit approval.
