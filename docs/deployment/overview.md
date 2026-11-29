# Deployment Overview

Sahayak is designed to ship as a single multi-stage Docker container orchestrated by `docker-compose.yml`:

- **Multi-stage `Dockerfile`**: Builds the `web/` React + Vite bundle, compiles `server/` TypeScript, and runs a slim Node 20 runtime image.
- **Single command startup**: `docker compose up` publishes `3000:3000` so `http://localhost:3000` serves the built frontend and `/api/*` endpoints from one Express process.
- **Persistence**: SQLite database stored at `/app/data/sahayak.db` on a Docker volume, auto-migrated and auto-seeded on first start.
- **Zero-secret boot**: `docker-compose.yml` passes optional OpenRouter variables with empty defaults (`${VAR:-}`), never requiring a `.env` file.
