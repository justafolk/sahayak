# Sahayak

**Sahayak** is a voice-first AI support platform for hardware and software companies in India. A company turns its manuals into a reviewable knowledge base (KB), and customers resolve common issues by _talking_ in their own language (`en`, `hi`, `mr`, and code-mixed `hinglish`)—with every agent thought, tool call, rule check, and KB citation visible live in the **Glass Box**. Hard cases escalate to humans with a full structured brief.

<img width="1013" height="605" alt="image" src="https://github.com/user-attachments/assets/be4300f2-a00e-41e7-9838-06158640bd07" />


> **Current Status:** Milestone 1 (Scaffold, Docker, SQLite schema & full seed for 3 companies, `/api/health`, `/api/status`, `/api/companies`, SSE trace bus, and React shell) is implemented. Milestones M2–M7 are tracked in [SAHAYAK_BUILD_PLAN.md](SAHAYAK_BUILD_PLAN.md).

---

## One-Command Run

```bash
docker compose up --build
```

Open `http://localhost:3000`. No `.env` file or API keys are required.

### Local Development

```bash
pnpm install
pnpm dev
```

- **Unified validation (advisory mode):** `pnpm run validate` (`lint`, `type-check`, `test`, `build`, `semgrep`, `audit`)
- **Tests:** `pnpm run test`

---

## Keyless Behaviour and Badges

Sahayak is designed to boot and run its core flows with **zero secret keys** and **no `.env` file**:

- **Global Header Badges (always visible):**
  - `Brain: Scripted (no key)` (or `Brain: LLM` when `OPENROUTER_API_KEY` + `LLM_MODEL` are set)
  - `Vision: Demo photos` (or `Vision: Live` when `OPENROUTER_API_KEY` + `LLM_VISION_MODEL` / `LLM_MODEL` are set)
- Placeholder values from [.env.example](.env.example) (`your-openrouter-key-here`, `provider/model-name`) are treated as **not set**.
- `GET /api/status` reports runtime capabilities without ever returning secret values.

---

## Four Surfaces + Glass Box

| Surface            | Route       | Purpose                                                                              |
| ------------------ | ----------- | ------------------------------------------------------------------------------------ |
| Customer Call      | `/call`     | Voice call with live captions, barge-in, camera capture, and demo tray               |
| WhatsApp Simulator | `/whatsapp` | Phone-frame chat with voice notes, photo attachments, and simulated delivery ticks   |
| Agent Console      | `/console`  | Live SSE escalation queue, structured case brief, take-over, and mini dashboard      |
| Company Studio     | `/studio`   | KB pipeline, 6 card types, conflicts interview, runtime rules, coverage, and go-live |

Docked beside `/call` and `/whatsapp`, the **Glass Box** displays four synchronised panels: **Timeline** (SSE trace events), **Device Twin** (pending/confirmed LEDs), **Source Card** (cited `kb_card_id`), and **Narration Bar** (with Presenter mode).

---

## Architecture

- **Frontend (`web/`):** React 18 + Vite + TypeScript + Tailwind CSS + React Router + Zustand.
- **Backend (`server/`):** Node 20 + Express + TypeScript serving `/api/*`, Server-Sent Events (`/api/trace/stream`), and the built frontend static bundle on port `3000`.
- **Database:** SQLite via `better-sqlite3` (`/app/data/sahayak.db` in Docker), auto-migrated and auto-seeded on first start for **NetBridge Broadband**, **WashWell Appliances**, and **TaskNest SaaS**.
- **Brain Adapter:** `ScriptedBrain` (keyless deterministic state machine driven by JSON scripts & lexicons) and `LLMBrain` (optional OpenRouter `fetch` adapter with tool calling and automatic fallback to `ScriptedBrain`).
- **Channel Adapter:** `ChannelAdapter` (`simulator.ts` for `/whatsapp`; `whatsapp.ts` stub documenting WhatsApp Business API / Twilio webhook mapping) feeding one shared agent engine.

For deeper engineering docs, see [docs/workflow-overview.md](docs/workflow-overview.md) and [AGENTS.md](AGENTS.md).

---

## Demo Script (Golden Paths)

1. **Call 1 — Hinglish, solved (~60 s, NetBridge):**
   - Customer: _"WiFi nahi chal raha, laal light jal rahi hai."_ -> detects Hinglish, asks for model/label.
   - Customer sends `router_label` -> identifies `HX-200`, cites product card.
   - Customer sends `router_internet_red` -> vision reads `PON green, LOS off, INTERNET red` -> user confirms _"haan"_.
   - Agent guides `restart_router` step by step -> customer confirms _"ab chal raha hai"_ -> **solved**.
2. **Call 2 — Marathi, escalated (~60 s, NetBridge):**
   - Customer: _"माझं इंटरनेट बंद आहे, लाल दिवा लागला आहे."_ -> detects Marathi, switches STT to `mr-IN`.
   - Customer sends `router_los_red` -> `LOS red steady` -> safety/escalation rule triggers -> refuses fibre inspection and escalates with translated English brief to `/console`.
3. **Studio Moment:**
   - Resolve the seeded NetBridge `factory_reset` conflict (Manual p.9 `10 seconds` vs FAQ p.3 `5 seconds`) -> card updates live, coverage rises >= 80%, go-live checklist turns green.

### Swapping in Real Demo Photos (`/dev/photos`)

Once `/dev/photos` (M3) is active, drop real router photos onto `/dev/photos` and map each to a `demo_photos` ID (`router_label`, `router_internet_red`, `router_los_red`, etc.). The server stores their perceptual dHash (`sharp`) so uploaded/camera photos match without editing code.

---

## Honest Limitations

- **Keyless vision** recognises only predefined demo photos (exact `demoId` or perceptual dHash match).
- **Web Speech API** (`SpeechRecognition`) is Chrome-desktop focused; unsupported browsers fall back to text input and demo chips.
- **Marathi (`mr-IN`) TTS voice** availability varies by OS/browser (falls back to `hi-IN` voice or captions-only notice).
- **ScriptedBrain** handles seeded flows and lexicons only; open-ended questions outside the KB escalate or require `OPENROUTER_API_KEY`.
- **Marathi (`mr`) lines** in seed data and script banks should be reviewed by a native Marathi speaker before production use.

---

## Decisions

- **Package manager:** Configured `pnpm` (`10.33.2`) workspaces (`server/`, `web/`) with `better-sqlite3` and `esbuild` native build scripts explicitly enabled in `package.json`.
- **Advisory deterministic checks:** ESLint, TypeScript, Vitest, Semgrep, and `pnpm audit` are wired in advisory mode during early milestone build-out (see [docs/validation/local-validation-workflow.md](docs/validation/local-validation-workflow.md)).
- **Spec-driven workflow:** Non-trivial feature milestones are planned under `openspec/changes/` using OpenSpec.

---

## Roadmap (Out of Scope for Demo)

- Real WhatsApp Business API or Twilio webhook wiring via `ChannelAdapter`
- Production-grade PDF OCR and extraction at scale
- Cloud STT/TTS adapters for higher Indic accuracy across all browsers
- Authentication, multi-tenant billing, and additional languages beyond `en`, `hi`, `mr`, and `hinglish`
