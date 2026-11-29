# First-Time Setup

## Prerequisites

- **Node.js**: `>= 20` (tested with Node 22)
- **pnpm**: `10.33.2` (`corepack enable` or `npm install -g pnpm@10.33.2`)
- **Docker & Docker Compose**: for single-command container runs (`docker compose up`)
- **Git**: for Husky hooks (`prepare`)
- **Optional CLI tools**:
  - `apm` (`curl -sSL https://aka.ms/apm-unix | sh`) for skill/MCP management
  - `openspec` (`npm install -g @fission-ai/openspec`) for spec-driven change management
  - `semgrep` for local SAST scanning (`pnpm run semgrep`)

## Bootstrap Steps

```bash
# 1. Install workspace dependencies and configure Husky git hooks
pnpm install

# 2. (Optional) Copy environment template if configuring OpenRouter
cp .env.example .env
```

The application is designed to run **without** a `.env` file or any API keys.
