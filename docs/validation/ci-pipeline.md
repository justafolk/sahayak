# CI Pipeline

GitHub Actions workflows live in `.github/workflows/`.

## `.github/workflows/ci.yml`

Mirrors the local validation commands 1:1 in **advisory mode** (`continue-on-error: true` on each check step):

1. `pnpm install --frozen-lockfile`
2. `pnpm run lint`
3. `pnpm run type-check`
4. `pnpm run test`
5. `pnpm run semgrep`
6. `pnpm run audit`
7. `pnpm run build`

A separate `apm-drift-check` job runs `apm install` and fails if `.github/`, `.claude/`, or `.opencode/` have uncommitted drift relative to `apm.yml` and `apm.lock.yaml`.

## GitHub Agentic Workflows (`.github/workflows/daily-doc-updater.md`)

Added via `gh aw add https://github.com/github/gh-aw/blob/v0.45.5/.github/workflows/daily-doc-updater.md`.

### Post-Install Secret Setup Required

To run `daily-doc-updater` on GitHub Actions, configure the `COPILOT_GITHUB_TOKEN` repository secret:

1. Create a fine-grained GitHub PAT owned by your user account with `Permissions -> Account permissions -> Copilot Requests: Read`.
2. Set the secret via CLI or GitHub UI:
   ```bash
   gh aw secrets set COPILOT_GITHUB_TOKEN --value "<your-github-pat>"
   ```
3. Note: `daily-doc-updater.md` also flagged `ANTHROPIC_API_KEY` as a new restricted secret during import; review and approve `.github/workflows/daily-doc-updater.md` before enabling scheduled runs.
