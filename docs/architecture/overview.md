# Architecture Overview

Sahayak is a voice-first AI support platform for hardware and software companies in India, delivered as a single containerised web application with two pnpm workspace packages:

- `server/` — Node 20 + Express + TypeScript backend serving `/api/*`, Server-Sent Events (SSE), and the built frontend static bundle on port `3000`.
- `web/` — React 18 + Vite + TypeScript + Tailwind CSS + React Router + Zustand frontend.

For the full product specification and milestone plan, see [SAHAYAK_BUILD_PLAN.md](../../SAHAYAK_BUILD_PLAN.md).

## Four Application Surfaces

| Surface | Route | Purpose |
| --- | --- | --- |
| Customer Call | `/call` | Voice call with live captions, barge-in, camera capture, and demo tray |
| WhatsApp Simulator | `/whatsapp` | Phone-frame chat with voice notes, photo attachments, and simulated delivery ticks |
| Agent Console | `/console` | Live SSE escalation queue, structured case brief, take-over, and mini dashboard |
| Company Studio | `/studio` | Knowledge base pipeline, cards, conflicts interview, rules editor, coverage, and go-live |

The **Glass Box** docks beside `/call` and `/whatsapp`, displaying four synchronised panels: Timeline (SSE trace events), Device Twin (pending/confirmed LEDs), Source Card (cited `kb_card_id`), and Narration Bar (with Presenter mode).

## Agent Engine & Keyless Default

- **Keyless default (`ScriptedBrain`)**: A deterministic, data-driven state machine (`server/src/agent/brains/scripted.ts` + `server/src/agent/scripts/*.json`) supporting `en`, `hi`, `mr`, and `hinglish`.
- **Key-gated (`LLMBrain`)**: Activates only when `OPENROUTER_API_KEY` and `LLM_MODEL` are set (`server/src/agent/brains/llm.ts`), calling OpenRouter via `fetch` with automatic fallback to `ScriptedBrain` on error or missing tool support.
- **Grounding rule**: Every substantive agent reply must cite a `kb_card_id`; otherwise the engine refuses to guess and escalates to a human.
- **Channels**: Both `/call` and `/whatsapp` share one agent engine through `ChannelAdapter` (`server/src/channels/adapter.ts`).
