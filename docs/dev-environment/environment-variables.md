# Environment Variables

All runtime environment variables are **optional**. Sahayak must start and complete its core flows with no `.env` file and no secret keys.

## Application Runtime Variables (`.env.example`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `OPENROUTER_API_KEY` | *(empty)* | Enables `LLMBrain` and live vision when set to a real key (placeholder values are treated as unset) |
| `LLM_MODEL` | *(empty)* | OpenRouter model ID supporting tool calling (e.g. `provider/model-name`); never hardcoded |
| `LLM_VISION_MODEL` | *(empty)* | Optional separate image-capable model ID; defaults to `LLM_MODEL` |
| `OPENROUTER_BASE_URL` | `https://openrouter.ai/api/v1` | OpenRouter API base URL |
| `PORT` | `3000` | HTTP server port |

## CI / GitHub Agentic Workflows Variables

| Variable | Where Set | Purpose |
| --- | --- | --- |
| `COPILOT_GITHUB_TOKEN` | GitHub Actions Secrets | Fine-grained PAT (`Copilot Requests: Read`) required for `.github/workflows/daily-doc-updater.md` (`gh aw`) |

Never commit `.env` files or real tokens to git.
