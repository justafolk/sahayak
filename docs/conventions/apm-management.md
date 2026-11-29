# APM Management

[Agent Package Manager (APM)](https://github.com/microsoft/apm) manages reusable AI skills and MCP server definitions for Sahayak via `apm.yml` and `apm.lock.yaml`.

## Installed Skills and Targets

Skills are installed for all team targets (`opencode`, `cursor`, `copilot`, `codex`, `antigravity`):

```bash
apm install -t opencode,cursor,copilot,codex,antigravity --allow-protocol-fallback \
  vercel-labs/agent-skills/skills/react-best-practices \
  vercel-labs/agent-skills/skills/web-design-guidelines \
  github/awesome-copilot/skills/webapp-testing
```

- `vercel-labs/agent-skills/skills/react-best-practices` — React 18 performance and component patterns
- `vercel-labs/agent-skills/skills/web-design-guidelines` — UI, accessibility, and design quality review
- `github/awesome-copilot/skills/webapp-testing` — Browser and end-to-end web app testing

## Where APM Materializes Content

- `.agents/skills/` — shared skill definitions for OpenCode, Cursor, Copilot, Codex, and Antigravity
- `.github/` — Copilot prompts, skills, instructions, and hooks
- `.opencode/` — OpenCode runtime config (`opencode.jsonc`, `.opencode/package.json`) and skill links

## What to Commit vs. Gitignore

- **Commit**: `apm.yml`, `apm.lock.yaml`, and all deployed files in `.agents/skills/`, `.github/`, and `.opencode/`. This ensures every contributor and GitHub Copilot gets agent context without running `apm install`.
- **Gitignore**: `apm_modules/` is listed in `.gitignore` and must never be committed.
- **OpenSpec**: Planning artifacts live under `openspec/changes/` and `openspec/specs/` (tracked in git, not ignored).

## Adding Skills and Syncing

```bash
# Add a new skill for all team targets
apm install -t opencode,cursor,copilot,codex,antigravity --allow-protocol-fallback <owner>/<repo>/<path>

# Sync local deployed files after pulling changes
apm install

# Inspect installed packages
apm deps list
apm deps tree
```

Check for local drift after `apm install`:

```bash
if [ -d .claude ]; then
  git status --porcelain .github/ .claude/
else
  git status --porcelain .github/
fi
```

## CI Drift Check

`.github/workflows/ci.yml` includes an `apm-drift-check` job that runs `apm install` and fails if `.github/`, `.claude/`, or `.opencode/` have uncommitted changes.
