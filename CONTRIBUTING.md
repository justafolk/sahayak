# Contributing to Sahayak

## Quick Start

1. Read [docs/workflow-overview.md](docs/workflow-overview.md) and [docs/dev-environment/first-time-setup.md](docs/dev-environment/first-time-setup.md).
2. Install dependencies with `pnpm install`.
3. Follow [SAHAYAK_BUILD_PLAN.md](SAHAYAK_BUILD_PLAN.md) milestone by milestone.

## Spec-Driven Development (OpenSpec)

Non-trivial changes require an OpenSpec change container under `openspec/changes/` before implementation:

- `/openspec-propose` — create proposal, specs, design, and tasks
- `/opsx-new` / `/opsx-continue` / `/opsx-ff` — step-by-step artifact creation
- `/opsx-apply` — implement tasks
- `/opsx-verify` — verify implementation against specs
- `/opsx-archive` — archive completed change

## Validation

Run the unified validation command before pushing or opening a PR:

```bash
pnpm run validate
```

Checks currently run in **advisory mode** (see [docs/validation/local-validation-workflow.md](docs/validation/local-validation-workflow.md) and [docs/validation/ci-pipeline.md](docs/validation/ci-pipeline.md)).
