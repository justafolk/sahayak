# pnpm Workspace Usage

Sahayak uses `pnpm` (`10.33.2`, declared in `package.json` `packageManager`) with workspaces defined in `pnpm-workspace.yaml`:

- `server/` (`@sahayak/server`)
- `web/` (`@sahayak/web`)

## Common Commands

```bash
# Install all workspace dependencies
pnpm install

# Add a dependency to a specific workspace
pnpm --filter @sahayak/server add express better-sqlite3 sharp
pnpm --filter @sahayak/web add react react-dom react-router-dom zustand

# Run a script across all workspaces
pnpm -r build
pnpm -r exec tsc --noEmit

# Run root deterministic checks
pnpm run validate
```
