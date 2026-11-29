# Engineering Workflow Overview

Sahayak uses a spec-driven, agent-assisted engineering workflow built on **OpenSpec**, **APM**, **pnpm**, and **GitHub Actions**.

## 1. Plan Non-Trivial Changes with OpenSpec

All non-trivial features and milestones (such as M1–M7 from [SAHAYAK_BUILD_PLAN.md](../SAHAYAK_BUILD_PLAN.md)) are planned under `openspec/changes/` using OpenSpec:

- `/openspec-propose` or `/opsx-new` -> proposal, capability specs (`specs/<capability>/spec.md`), design, and tasks
- `/opsx-apply` -> implement tasks
- `/opsx-verify` -> verify against spec
- `/opsx-archive` -> archive completed change

Durable engineering docs live in `docs/`; transient change plans live in `openspec/changes/`.

## 2. Develop with Stack Conventions & AI Tooling

- Follow [coding-standards.md](conventions/coding-standards.md) and [pnpm-usage.md](conventions/pnpm-usage.md).
- Manage AI skills and MCP servers through [apm-management.md](conventions/apm-management.md) (`apm.yml`, `apm.lock.yaml`).

## 3. Validate Locally and in CI

- Run `pnpm run validate` before opening a PR (see [local-validation-workflow.md](validation/local-validation-workflow.md)).
- CI (`.github/workflows/ci.yml`) mirrors all local checks and verifies APM deployed files are in sync (see [ci-pipeline.md](validation/ci-pipeline.md)).
- Log discovered debt in [tech-debt.md](tech-debt.md) rather than fixing unrelated issues inline.
