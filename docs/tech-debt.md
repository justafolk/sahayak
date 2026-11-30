# Tech Debt

Known setup and baseline gaps discovered during harness bootstrap:

1. **`cisco-open/ai-harness-toolkit` transitive tag resolution**: `apm install cisco-open/ai-harness-toolkit/packages/stack-react` failed because its transitive dependencies reference `core-v1.0.4` and `stack-javascript-typescript-v1.0.4`, which do not exist in the upstream repository. Equivalent React, web design, and web testing skills were installed directly from `vercel-labs/agent-skills` and `github/awesome-copilot` instead.
2. **Local `semgrep` binary**: `semgrep` is not pre-installed in the local environment; `pnpm run semgrep` runs in advisory mode (`|| true`) until Semgrep is installed locally or run in CI.
3. **Application milestones M1–M7 pending**: `server/` and `web/` currently contain workspace manifests and TypeScript configs only; implementation follows [SAHAYAK_BUILD_PLAN.md](../SAHAYAK_BUILD_PLAN.md).
4. **GitHub Agentic Workflow secret & approval**: `.github/workflows/daily-doc-updater.md` requires setting `COPILOT_GITHUB_TOKEN` in repository secrets and approving the workflow before scheduled runs.
5. **Advisory enforcement mode**: Deterministic checks (`eslint.config.mjs`, `package.json`, `.husky/`, `.github/workflows/ci.yml`) are currently configured in advisory mode and should be upgraded to enforced once M1–M2 code is in place.
6. **Static asset path resolution in compiled server**: `server/src/app.ts` (`demoAssetsDir`, `webDistDir`) and `server/src/index.ts` (`demoPhotosDir`) resolve `../../../` from `__dirname` (`server/dist` or `server/src`), which resolves one level above the repository root rather than the workspace root.
