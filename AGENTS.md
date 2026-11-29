# AGENTS

This file is a routing map. Read the linked docs for details.

## Repo Map

```text
├── server/                     - Node 20 + Express + TypeScript backend workspace
│   ├── package.json            - @sahayak/server manifest
│   └── tsconfig.json           - server TypeScript config
├── web/                        - React 18 + Vite + TypeScript + Tailwind workspace
│   ├── package.json            - @sahayak/web manifest
│   └── tsconfig.json           - web TypeScript config
├── docs/                       - engineering docs (see links below)
│   ├── architecture/           - system overview, data model, integrations
│   ├── conventions/            - coding standards, APM, pnpm usage
│   ├── deployment/             - Docker and runtime overview
│   ├── dev-environment/        - setup, run commands, env vars
│   ├── security/               - PII masking, SAST, dependency audit
│   └── validation/             - local validation, CI, testing strategy
├── openspec/                   - change proposals and specs
│   ├── changes/                - active OpenSpec change containers
│   └── specs/                  - capability specifications
├── .github/                    - CI, Dependabot, Copilot, and agentic workflows
│   ├── workflows/              - ci.yml and daily-doc-updater.md
│   └── copilot-instructions.md - GitHub Copilot instructions
├── .cursor/                    - Cursor IDE rules
│   └── rules/                  - sahayak.mdc
├── .opencode/                  - OpenCode plugins and commands
├── .agents/                    - shared APM & OpenSpec skills
├── .husky/                     - pre-commit and pre-push git hooks
├── SAHAYAK_BUILD_PLAN.md       - master product & milestone build plan
├── apm.yml                     - APM skill and MCP manifest
├── opencode.jsonc              - OpenCode runtime configuration
├── eslint.config.mjs           - ESLint flat config (advisory mode)
├── pnpm-workspace.yaml         - pnpm workspace definition (server, web)
└── package.json                - root scripts and devDependencies
```

## Validation Commands

- Unified validation (advisory mode): `pnpm run validate`
- Individual checks: `pnpm run lint`, `pnpm run type-check`, `pnpm run test`, `pnpm run build`, `pnpm run semgrep`, `pnpm run audit`

## Understand the System

- **Architecture**: `docs/architecture/overview.md`
- **Data model**: `docs/architecture/data-model.md`
- **External integrations**: `docs/architecture/integrations.md`

## Set Up and Run

- **First-time setup**: `docs/dev-environment/first-time-setup.md`
- **Run the app locally**: `docs/dev-environment/running-the-app.md`
- **Environment variables**: `docs/dev-environment/environment-variables.md`

## Validate Before PR

- **Local validation**: `docs/validation/local-validation-workflow.md`
- **CI pipeline**: `docs/validation/ci-pipeline.md`
- **Testing strategy**: `docs/validation/testing-strategy.md`

## Conventions

- **Coding standards**: `docs/conventions/coding-standards.md`
- **APM management**: `docs/conventions/apm-management.md`
- **pnpm usage**: `docs/conventions/pnpm-usage.md`

## Workflow

- **Full workflow overview**: `docs/workflow-overview.md`
- **Contributing**: `CONTRIBUTING.md`
- **Security**: `docs/security/security.md`

## Tech Debt

- **Known tech debt**: `docs/tech-debt.md`
- When you encounter tech debt during any task (deprecated patterns, dead code, missing tests, workarounds, TODOs), log it in `docs/tech-debt.md` rather than fixing it inline. Keep entries actionable with file paths and brief descriptions.

## Change Planning

Use OpenSpec for non-trivial changes. Create proposals, specs, designs, and tasks under `openspec/changes/`. Do not create planning docs under `docs/`.

## Deployment

- **How we ship**: `docs/deployment/overview.md`
