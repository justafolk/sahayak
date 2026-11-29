# Local Validation Workflow

Deterministic checks are configured in **advisory mode**: all checks run and surface findings without blocking local commits, pushes, or CI.

## Unified Validation Command

Run all deterministic checks in one invocation:

```bash
pnpm run validate
```

This runs, in order:

1. `pnpm run lint` (`eslint . || true`)
2. `pnpm run type-check` (`pnpm -r exec tsc --noEmit || true`)
3. `pnpm run test` (`vitest run || true`)
4. `pnpm run build` (`pnpm -r build || true`)
5. `pnpm run semgrep` (`semgrep scan --config auto . || true`)
6. `pnpm run audit` (`pnpm audit --audit-level=high || true`)

## Git Hooks (Husky + lint-staged)

- **Pre-commit** (`.husky/pre-commit`): runs `pnpm exec lint-staged || true` (ESLint `--fix` + Prettier on staged files).
- **Pre-push** (`.husky/pre-push`): runs `pnpm run validate || true`.

## Upgrading from Advisory to Enforced Mode

When the team is ready to make checks blocking:

1. Remove `|| true` suffixes from `package.json` scripts, `.husky/pre-commit`, and `.husky/pre-push`.
2. In `eslint.config.mjs`, change harness-added rules (`sonarjs/*`, `no-console`, `unused-imports/*`, etc.) from `'warn'` to `'error'`.
3. In `.github/workflows/ci.yml`, remove `continue-on-error: true` from `deterministic-checks` steps.
