# Running the App

## Containerized Run (Recommended)

Once the application packages (`server/` and `web/`), `Dockerfile`, and `docker-compose.yml` are implemented:

```bash
docker compose up --build
```

- Exposes port `3000` (`http://localhost:3000`).
- Auto-migrates and seeds `/app/data/sahayak.db` on first start.
- Runs in keyless mode (`Brain: Scripted (no key)`, `Vision: Demo photos`) when no `.env` is present.

## Workspace Build & Test Commands

```bash
# Build all workspace packages (server + web)
pnpm run build

# Run type-checking across all workspaces
pnpm run type-check

# Run Vitest suite
pnpm run test
```

## Replacing Demo Photos

Once `/dev/photos` is implemented, open `http://localhost:3000/dev/photos` in Chrome to upload real router photos and map their perceptual hashes to demo IDs (`router_label`, `router_internet_red`, `router_los_red`, etc.).
