# Sahayak: Master Build Plan (for the coding agent)

> Read this whole file before writing code. Build milestone by milestone (section 12). Commit after each milestone. Do not ask the human questions; where this plan is silent, choose the simplest option that keeps the demo working and note it in `README.md` under "Decisions".

---

## 0. What we are building

**Sahayak** is a voice-first AI support platform for hardware and software companies in India. A company uploads its manuals once and Sahayak turns them into a reviewable knowledge base (KB). Customers then solve common problems by *talking* (phone-call screen or WhatsApp voice notes) in their own language, including code-mixed speech. Humans only get the hard cases, with a full structured brief.

One web app, one container, four surfaces:

| Surface | Route | Purpose |
|---|---|---|
| Customer call | `/call` | Voice call with live captions, barge-in, camera capture |
| WhatsApp simulator | `/whatsapp` | Phone-frame chat: voice notes, photos, voice-note replies (simulated, no keys) |
| Agent Console | `/console` | Escalation queue, case brief, take-over, mini dashboard |
| Company Studio | `/studio` | The company's knowledge base: pipeline, cards, conflicts, rules, coverage, go-live |

Plus the **Glass Box**: a live panel, docked beside `/call` and `/whatsapp`, that shows everything the agent hears, thinks, calls and says, with the KB source it cites. It is the "bonus points" feature, so it must be polished.

**The demo this must support** (a presenter talks to the system for about 3 minutes, and the UI visually narrates every action): see section 13.

---

## 1. Hard constraints (submission rules; non-negotiable)

1. Public GitHub repo. `docker compose up` starts everything. One command, no manual steps.
2. `docker-compose.yml` publishes `3000:3000`. `http://localhost:3000` must show the real app (not a default page).
3. **The app must start and show its main screen with no secret keys and no `.env` file.** Any feature that needs a key shows a visible "key not set" badge and degrades gracefully.
4. Provide `.env.example` with placeholder values only.
5. All code written fresh (well over 300 lines). No template with small edits.
6. Browser target: **Chrome desktop** (Web Speech API). Show a clear banner on unsupported browsers and keep the text and demo-chip paths working.
7. No outbound network calls at runtime in keyless mode (the app must work offline once built, other than the browser's own speech service).

---

## 2. Tech stack

- **Frontend:** React 18 + Vite + TypeScript + Tailwind. React Router. Zustand for state.
- **Backend:** Node 20 + Express + TypeScript, serves the built frontend as static files and `/api/*`. One process, port 3000.
- **DB:** SQLite via `better-sqlite3` (file at `/app/data/sahayak.db`, a Docker volume). Auto-migrate and auto-seed on first start. If `better-sqlite3` fails to install in the image, use Node's built-in `node:sqlite` instead.
- **Realtime:** Server-Sent Events (SSE) for trace events and console updates. No websockets needed.
- **Images:** `sharp` on the server (perceptual hashing, thumbnails, SVG rasterising).
- **Voice (keyless default):** browser `SpeechRecognition` (STT) and `speechSynthesis` (TTS), plus `MediaRecorder` for recording voice-note audio.
- **LLM (optional):** adapter that activates only if `OPENROUTER_API_KEY` is set. It talks to **OpenRouter's OpenAI-compatible API** (`POST {OPENROUTER_BASE_URL}/chat/completions`, default base `https://openrouter.ai/api/v1`) using plain `fetch`, with no vendor SDK. Tool calling uses the OpenAI-style `tools` / `tool_calls` format, and images are sent as `image_url` content parts (base64 data URLs). The model is chosen only by env var (`LLM_MODEL`, and optionally `LLM_VISION_MODEL`), and **no model name is hardcoded anywhere in the code**.
- **Tests:** Vitest.
- **Docker:** multi-stage build (build frontend, then slim runtime). Keep the image small and the first start fast.

### Repo layout

```
sahayak/
  docker-compose.yml
  Dockerfile
  .env.example
  README.md
  package.json            (workspaces: server, web)
  server/src/
    index.ts              express app, static serving, SSE
    db/ (schema.sql, migrate.ts, seed/*.ts)
    agent/
      engine.ts           session loop: turn in -> tools -> trace out
      tools.ts            the tool implementations (shared by both brains)
      brains/scripted.ts  ScriptedBrain (default)
      brains/llm.ts       LLMBrain (key-gated)
      lang.ts             language + script detection, lexicons
      pii.ts              masking
      trace.ts            trace event bus
      vision.ts           demo-photo matching + LLM vision
      scripts/*.json      flow scripts and line bank (en / hi / mr)
    channels/
      adapter.ts          ChannelAdapter interface
      simulator.ts        WhatsApp simulator adapter
      whatsapp.ts         STUB for real WhatsApp Business API / Twilio (not wired)
    kb/ (parser.ts, coverage.ts, conflicts.ts)
    routes/ (turn, trace, cases, kb, studio, demo)
  web/src/
    pages/ (Call, WhatsApp, Console, Studio/*, DevPhotos)
    components/ (GlassBox/*, DeviceTwin, CameraOverlay, DemoChips, KbCard, ...)
    voice/ (stt.ts, tts.ts, bargeIn.ts, recorder.ts)
    store/
  demo-assets/
    photos/*.svg          placeholder demo photos (replaceable, see section 9)
    kb-samples/*.md       sample manuals, FAQ, error-code table to paste in Studio
  scripts/smoke.sh
```

---

## 3. Environment and key behaviour

`.env.example`:
```
# Everything below is OPTIONAL. The app runs fully without any of it.
OPENROUTER_API_KEY=your-openrouter-key-here
# Any OpenRouter model id that supports tool calling, e.g. "provider/model-name"
LLM_MODEL=provider/model-name
# Optional: a separate image-capable model id. Defaults to LLM_MODEL if empty.
LLM_VISION_MODEL=
# Optional: override only if you proxy OpenRouter
OPENROUTER_BASE_URL=https://openrouter.ai/api/v1
PORT=3000
```

`docker-compose.yml` must pass these through with defaults, not an `env_file` that could be missing:
```yaml
environment:
  - OPENROUTER_API_KEY=${OPENROUTER_API_KEY:-}
  - LLM_MODEL=${LLM_MODEL:-}
  - LLM_VISION_MODEL=${LLM_VISION_MODEL:-}
  - OPENROUTER_BASE_URL=${OPENROUTER_BASE_URL:-https://openrouter.ai/api/v1}
```

`GET /api/status` returns `{ brain: "scripted"|"llm", llmKeySet: bool, llmModel: string|null, visionMode: "demo-photos"|"llm", features: {...} }`. Never return the key itself. Treat a key equal to the `.env.example` placeholder, or an empty `LLM_MODEL`, as **not set**.

**Global header badges (always visible):**
- `Brain: Scripted (no key)` or `Brain: LLM`
- `Vision: Demo photos` or `Vision: Live`
- Where an LLM-only feature is used without a key, the UI shows an inline amber chip: **"Key not set. Add OPENROUTER_API_KEY to enable."** Never a crash, never a blank screen.

LLM-only features (all show the badge when keyless): free-form PDF/manual extraction, vision on arbitrary photos, open-ended answers beyond scripted flows, auto-translation of arbitrary agent messages.

---

## 4. Data model (SQLite)

```
companies(id, name, slug, domain, tone, hours_json, escalation_contacts_json, status)   -- status: draft|live
products(id, company_id, name, model_codes_json, category, image_hint)
documents(id, company_id, title, kind, pages, status, ingested_at)  -- kind: manual|faq|error_table|guide
kb_cards(id, company_id, product_id, type, title, fields_json, source_doc_id, source_page,
         snippet, status, approver, version, created_at, updated_at)
  -- type: product | indicator | error_code | fix_flow | safety | escalation_rule
  -- status: draft | verified | conflict
kb_versions(id, card_id, version, fields_json, changed_by, reason, at)
conflicts(id, company_id, card_a_id, card_b_id, question, option_a, option_b, status, resolution, resolved_by, at)
rules(company_id, key, value_json)      -- see section 6.4
sessions(id, company_id, channel, lang, script, lang_locked, state, slots_json, started_at)
messages(id, session_id, sender, text_masked, lang, translation_en, attachments_json, audio_ref, confidence, at)
cases(id, session_id, status, urgency, brief_json, assigned_agent, created_at)   -- status: open|taken|resolved
trace_events(id, session_id, t_ms, type, name, input, output, kb_card_id, confidence, at)
demo_photos(id, filename, phash, kind, result_json)
```

---

## 5. Seed data

All data is seeded on first start so everything works instantly. Use these **fictional** companies.

### 5.1 NetBridge Broadband (fully seeded, the demo company)
Fibre broadband plus DTH. Product `HX-200` fibre router/ONT (also accepts "HX200", "hx 200").

**Indicator cards** (LEDs on HX-200: `POWER`, `PON`, `LOS`, `LAN`, `WIFI`, `INTERNET`):

| State | Meaning | Action |
|---|---|---|
| POWER off | No power | Check adapter and socket, then restart flow |
| PON blinking green | Searching for fibre signal | Wait 2 min, then restart flow |
| PON steady green, LOS off, INTERNET red | Fibre OK, no internet session | **Restart flow** |
| LOS red steady | Fibre signal lost (cable cut or damaged) | **Escalate to technician.** AI must not touch or inspect the fibre |
| WIFI off | Wi-Fi switched off | Wi-Fi button flow |
| All green, still no internet | Device-side issue | Restart flow, then escalate |

**Fix flows** (steps stored as `{en, hi, mr}`):
1. `restart_router`: unplug adapter, wait 30 seconds, plug in, wait 2 minutes, check INTERNET light.
2. `wifi_button`: press and release the Wi-Fi button on the side for 2 seconds, check WIFI light.
3. `check_power`: check socket and adapter pin seated.
4. `factory_reset`: hold the reset pin (see the conflict below). **Risky**: always requires explicit customer confirmation and a warning that the Wi-Fi name and password reset. The rule engine marks it `needs_confirmation`.

**Safety cards:** never open the router; never look into a fibre end or connector; never pull or bend the fibre cable.

**Error-code table** (about 8 rows, e.g. `E101` auth failure, `E204` no DHCP, `E309` line fault), each with source page.

**Escalation rules:** billing or refund → human; LOS red → human (technician visit); customer frustrated or asks for a human → human immediately; safety → human.

**Documents:** `HX-200 User Manual` (24 pages), `Support FAQ` (6 pages), `Error Code Reference` (3 pages). Every card references a document and page, with a short quoted snippet.

**Seeded conflict (the Studio interview hero moment):**
> Manual p.9 says "hold the reset pin for **10 seconds**". FAQ p.3 says "hold for **5 seconds**". Which is right?

Resolving to 10 s updates the `factory_reset` card live, bumps its version, and logs a `kb_versions` row.

**Seeded status:** coverage about 78%, 1 open conflict, so **Go-live is blocked** until the conflict is resolved. Resolving it lifts coverage to at least 80% and turns the checklist green. This is a demoable moment.

### 5.2 WashWell (washing machine) and TaskNest (SaaS) are thin stubs
Each gets 1 product, 4 to 6 cards (e.g. WashWell error `E3` = drain blockage, `UE` = unbalanced load; TaskNest: "can't log in", "sync stuck", app version info), 1 escalation rule, and 1 demo photo. Their purpose is to prove "any company can plug in" via the company switcher. The call flow must work for them with 1 short script each (symptom → one fix → verify), driven by the same engine.

### 5.3 Rules (per company, editable in Studio)
```
ai_may_resolve_alone: ["connectivity", "indicator_lookup", "restart", "wifi_settings"]
always_escalate: ["billing", "refund", "safety", "angry_customer", "fibre_fault", "legal"]
tone: "warm, simple, respectful, no jargon"
hours: "08:00-22:00 IST" (AI answers 24x7; humans only in hours; outside hours escalated cases are queued with a callback promise)
escalation_contacts: [{name, role, phone}]
max_failed_understandings: 2
silence_seconds: 6
```
The engine **reads these rules at runtime**. Changing a rule in Studio changes behaviour live. Make this visible in the Glass Box ("Rule applied: billing → always escalate").

---

## 6. Agent engine

### 6.1 Tools (shared by both brains; every call emits a trace event)

| Tool | Purpose |
|---|---|
| `detect_language(text)` | → `{lang: en|hi|mr|hinglish, script: latin|devanagari, confidence, codeMixed}` |
| `identify_product(text|image)` | → product and model, from model text or a label photo |
| `search_kb(query, company, product)` | → ranked KB cards with source doc and page |
| `request_capture(kind, instructions)` | UI opens the camera overlay or the demo tray with captioned instructions |
| `analyze_image(image)` | → `{quality, facts[], summary, bbox[], confidence}` (see section 9) |
| `give_step(flow, n)` | → one step; engine waits for "done" |
| `confirm_fact(fact)` | agent repeats the fact back and the user confirms |
| `mask_pii(text)` | masks card numbers, OTPs and passwords before storage and display |
| `refuse_risky_step(reason)` | refuses and escalates |
| `apply_rule(category)` | consults company rules → resolve or escalate |
| `escalate_to_human(reason)` | builds the case brief, creates the case, notifies the console |

**Grounding rule:** every substantive agent answer carries `kb_card_id`s. If no card supports an answer, the agent must **not** answer; it says it doesn't have that information and escalates. Enforce this in the engine (reject any reply without citations unless it is a pure conversational line such as a greeting, a retry prompt or a confirmation).

### 6.2 Trace events (this drives the Glass Box)

```json
{
  "id": "evt_123", "sessionId": "s1", "tMs": 4200,
  "type": "heard | thought | tool | said | rule | error | handoff",
  "name": "analyze_image",
  "input": "router_internet_red.svg",
  "output": "PON green steady; LOS off; INTERNET red steady",
  "kbCardId": "card_42", "kbRef": "HX-200 Manual p.14",
  "confidence": 0.91,
  "narration": { "en": "Looking at your photo to read the lights" }
}
```

Every event carries a short plain-language `narration`. The presenter-mode UI displays it as a big caption (section 10.3). `GET /api/trace/stream?sessionId=` is the SSE endpoint. Events are also persisted.

### 6.3 ScriptedBrain (default, keyless)

A deterministic state machine, **data-driven**: flows and lines live in `scripts/*.json`, not in code. States:

`GREETING → IDENTIFY_COMPANY → IDENTIFY_PRODUCT → SYMPTOM → NEED_VISUAL → VISION_CONFIRM → DIAGNOSE → STEP(n) → VERIFY → SOLVED | ESCALATED`

Intent classification uses per-language **lexicons** (regex lists) for: `yes`, `no`, `done`, `not_done`, `frustrated`, `want_human`, `slower`, `switch_language`, `risky_request`, `billing`, `refund`, `symptom_internet_down`, `symptom_light_red`, `model_hx200`, and so on. Keep one `lexicon.ts` per language and make adding a phrase trivial.

Every user and agent line stores `{display, tts, translation_en}` so the agent can show an English transcript on the console with no translation key.

**Line bank:** every agent line exists in `en`, `hi` and `mr`. Hinglish replies use `hi` content, rendered in the **same script as the user's last message** (Devanagari if their STT came back in Devanagari, Roman otherwise). `display` and `tts` can differ (e.g. Latin technical terms left in Latin for TTS). Sample lines (the agent writes the rest in the same style; **mark Marathi lines for native review in the README**):

- Greeting (hi): `जी, मैं नेटब्रिज ब्रॉडबैंड का सहायक बोल रहा हूँ। बताइए, क्या दिक्कत है?`
- Greeting (mr): `नमस्कार, मी नेटब्रिज ब्रॉडबँडचा सहायक बोलत आहे. तुमची काय अडचण आहे?`
- Ask model (mr): `तुमच्या राउटरचं मॉडेल सांगा, किंवा त्यावरच्या लेबलचा फोटो दाखवा.`
- Capture instructions (en): `Hold the phone 20 cm from the router. Keep all the lights in the frame. Record for 5 seconds and stay steady.`
- Capture instructions (mr): `फोन राउटरपासून २० सें.मी. अंतरावर धरा. सगळे दिवे फ्रेममध्ये ठेवा. ५ सेकंद स्थिर राहा.`
- Vision confirm (hi): `मुझे INTERNET वाली लाइट लाल दिख रही है और PON हरी है। क्या यह सही है?`
- Vision confirm (mr): `मला LOS दिवा लाल आणि स्थिर दिसतोय. बरोबर आहे का?`
- Escalate, fibre (mr): `हे फायबर केबलचं काम आहे आणि ते मी सुरक्षितपणे सांगू शकत नाही. मी तुमची केस तंत्रज्ञांकडे पाठवत आहे. त्यांना सगळी माहिती दिली आहे, तुम्हाला पुन्हा काही सांगावं लागणार नाही.`

### 6.4 LLMBrain (key-gated; build last)

Implement behind an `LLMClient` interface (`chat({messages, tools, model})`) with one implementation, `OpenRouterClient`: `fetch` to `${OPENROUTER_BASE_URL}/chat/completions` with `Authorization: Bearer $OPENROUTER_API_KEY`, 20 s timeout, one retry on 429/5xx, then fall back (see below). Send `HTTP-Referer` and `X-Title: Sahayak` headers. The tool loop runs until the model returns a plain message or a max of 6 tool rounds. Because model support varies, if the chosen model rejects `tools`, emit an `error` event ("Model doesn't support tool calling, using scripted flow") and fall back. Keep the client thin so another OpenAI-compatible provider can be swapped in later.

Tool-calling loop over the same tools, with a system prompt containing: company rules, tone, "answer only from `search_kb` results", "one short question or one step at a time", "reply in the user's language and script", and "refuse risky steps". It must emit the same trace events and return the same output shapes. If any LLM call fails, fall back to the ScriptedBrain for that turn and emit an `error` event ("LLM unavailable, using scripted flow"). Vision (`analyze_image`) uses `LLM_VISION_MODEL` (or `LLM_MODEL` if empty) with the image as a base64 `image_url` part; if the model doesn't accept images, show "Vision model not set or not image-capable" and fall back to demo photos.

### 6.5 Language handling

- Never hardcode a language *picker* as the primary UX. Detect per message. A small **language chip** shows the detected language and lets the user override.
- **Script-based detection first:** Devanagari vs Latin by Unicode range.
- **Then lexicon scoring** to separate Marathi, Hindi, Hinglish and English. Examples of Marathi markers: `आहे, नाही, माझा/माझं, काय, झालं/झाले, करा, चालत नाही, दिवा`; Romanised: `ahe, maza, kay, zala, chalat nahi, diva`. Hindi markers: `है, नहीं, रहा, जल रही, कर दो`; Romanised: `hai, nahi, raha, ho gaya`. Code-mixed (Latin technical words in Devanagari, or Hindi grammar with English nouns) is classified as `hinglish` with `codeMixed: true`.
- **Switching:** if the user switches language mid-conversation, the agent switches on the next reply. Support "speak slower" (lower TTS rate to 0.75, shorter sentences) and "reply in Marathi/Hindi/English" (lock language).
- **Wrong-language path:** if detection confidence is under 0.6, ask once in both candidate languages (*"Hindi mein baat karein ya Marathi mein? / हिंदी की मराठी?"*), then **lock** to the answer. Don't ask again.
- **STT language reality (important):** Web Speech cannot auto-detect. Start recognition with `hi-IN` (it transcribes Hinglish and many Marathi words as Devanagari). When detection returns Marathi, restart recognition with `mr-IN` for subsequent turns. When it returns English, switch to `en-IN`. Show the active recognition locale in a tiny debug chip.

### 6.6 PII masking

Mask before persisting and before display (Glass Box, console, case brief): 12 to 16 digit card numbers → `•••• •••• •••• 1234`; "OTP" followed by 4 to 8 digits → `OTP ••••••`; "password/पासवर्ड is X" → masked. Emit a `rule` trace event "PII masked". Unit-test with Hindi and Marathi phrasings and spoken digit strings.

### 6.7 Error paths (each must be demoable, and each has a demo chip)

| Situation | Behaviour |
|---|---|
| Low STT confidence (under 0.5) or empty result | "I couldn't hear that clearly, could you say it again?" in the user's language. After **2** failures, show tappable option chips and **read them aloud** |
| Silence over `silence_seconds` (6) | Re-prompt once, then show option chips |
| Wrong language | Ask once, lock (section 6.5) |
| Blurry, dark or off-target image | Explain the reason and request a specific retake ("It's too dark. Turn on a room light and keep the router in the middle of the frame") |
| Answer not in KB | Never guess. Say so, then escalate with the brief |
| Risky step requested (open the router, rewire, delete data) | `refuse_risky_step` → refuse politely, cite the safety card, escalate |
| Frustration or "talk to a human" | Escalate **immediately** (no further questions) |
| Mic permission denied | Banner + fall back to a text input and file upload |
| Camera permission denied | Fall back to file upload / demo tray |
| Unsupported browser | Banner; demo chips and text still work |
| LLM key missing | "key not set" chip, scripted flow continues |

---

## 7. Voice layer (web)

- `stt.ts`: wraps `SpeechRecognition` (`continuous`, `interimResults`). Emits `interim` and `final` with confidence. Handles `no-speech`, `not-allowed`, `network` errors.
- `tts.ts`: picks a voice by locale priority. **Marathi:** `mr-IN` voice → else a `hi-IN` voice reading the Devanagari text (works acceptably) → else captions only with a small notice "Marathi voice not installed on this device; showing captions". Never block the flow if no voice exists. `rate` is user-adjustable (slower mode).
- `bargeIn.ts`: while TTS is speaking, keep recognition armed. On the first interim result with at least 2 words, or speech start, call `speechSynthesis.cancel()` immediately and treat it as the next user turn. The Glass Box logs "Barge-in: agent stopped". Add a note in the UI that **headphones** avoid the agent hearing itself.
- `recorder.ts`: `MediaRecorder` captures audio for WhatsApp voice notes while `SpeechRecognition` runs in parallel for the transcript (keyless mode cannot transcribe a recorded blob afterwards). Keep the blob URL for playback and for the case brief's "original audio".
- **Demo chips** (toggle, section 10.1): large tappable suggested utterances that go through the *same* `/api/turn` path, so the presenter can recover live if STT misfires.

---

## 8. Channels

```ts
interface ChannelAdapter {
  name: "call" | "whatsapp-sim" | "whatsapp-live" | "twilio";
  receive(msg: InboundMessage): Promise<void>;
  send(sessionId: string, out: OutboundMessage): Promise<void>;
}
```

- `simulator.ts` implements the WhatsApp simulator. `whatsapp.ts` is a stub class implementing the same interface, with comments mapping the Business API webhook fields to `InboundMessage`. **Not wired, no keys.** The UI label reads: *"Simulator · adapter ready for WhatsApp Business API"*.
- The engine only sees `InboundMessage {sessionId, channel, text?, audioRef?, attachments[], langHint?}`; it never knows which channel it is on. Both channels share **one agent brain**.
- WhatsApp replies are a **voice note** (waveform bubble that plays through TTS) **plus** text.

---

## 9. Vision

**Output shape (identical in both modes):**
```json
{
  "quality": "ok | blurry | dark | off_target",
  "summary": {"en": "...", "hi": "...", "mr": "..."},
  "facts": [{"key": "INTERNET", "value": "red_steady", "confidence": 0.92, "bbox": [x, y, w, h]}],
  "kbRefs": ["card_14"]
}
```

**Keyless (demo-photos mode):**
- A `demo_photos` table with these ids: `router_label` (model sticker with HX-200 and serial), `router_internet_red` (Call 1), `router_los_red` (Call 2), `router_pon_blinking`, `router_normal`, `router_blurry` (retake path), `dth_no_signal`, `washer_e3`, `tasknest_sync_error`.
- Ship **placeholder SVG illustrations** in `demo-assets/photos/` (a clean router drawing with LEDs coloured to match each state, label drawn with text). Each has a pre-authored result with bounding boxes and confidence.
- **Demo tray** in the call and WhatsApp UIs: thumbnails of these photos; tapping one sends it as an attachment with `demoId` (exact match, always works).
- **Uploaded or captured images** are matched by **perceptual hash**: dHash 9x8 grayscale computed server-side with `sharp`, Hamming distance ≤ 12 of 64 → matched. No match → `analyze_image` returns "Vision key not set. Pick a demo photo." with the tray highlighted.
- **Dev page `/dev/photos`:** the presenter drops their *real* photos of the router and maps each to a demo id; the server stores the hash. This lets the team swap in real photos without touching code. Document this in the README.

**Keyed:** `analyze_image` sends the real image through OpenRouter to the vision-capable model with the HX-200 LED-reading prompt, requests the same JSON shape, and validates it (reject and retry once on invalid JSON, then fall back).

**Capture UX (browser):** `CameraOverlay` opens `getUserMedia`, draws a guide frame (rounded rectangle plus "keep all lights inside"), shows a countdown ring, and **captions the exact instruction** ("Hold the phone 20 cm from the device, keep all lights in frame, record 5 seconds, stay steady") while TTS reads it. Capture one frame (or 5 s clip). If the camera is denied, fall back to the demo tray and file upload.

**Confirmation:** after `analyze_image`, the agent states what it sees ("The INTERNET light looks red and steady") and the user must confirm (yes/no, voice or chip) before the engine uses the fact. Facts marked confirmed light up on the **Device Twin**.

---

## 10. UI specification

Aesthetic: calm, trustworthy, high contrast, large touch targets, Indian-context friendly. Tailwind. Light theme with one strong accent. Respect `prefers-reduced-motion`. Avoid generic-template looks: pick a distinctive type pairing and a considered palette.

### 10.1 Shell
Top bar: logo · **company switcher** (NetBridge / WashWell / TaskNest) · nav (Call, WhatsApp, Console, Studio) · badges (Brain, Vision) · **Demo mode** toggle · **Presenter mode** toggle. Demo mode shows suggested-utterance chips under the mic (per state, in the active language, e.g. "WiFi nahi chal raha, laal light jal rahi hai", "माझं इंटरनेट बंद आहे", "ho gaya", "mujhe insaan se baat karni hai", plus error-path chips: "[noise]", "[silence]", "[blurry photo]", "can I open the router?").

### 10.2 Call screen `/call`
Phone-call layout: caller card with the company, timer, **big mic button** with listening/speaking states and a live waveform, **live captions** (interim text in grey, final in black, agent lines distinguished), language chip, "speak slower" button, "I'd rather type" toggle, camera button, demo tray. Barge-in must be visibly obvious (agent caption cuts off with a marker).

### 10.3 Glass Box (the star)
Docked on the right of `/call` and `/whatsapp`. Four synchronised parts:

1. **Timeline:** events animate in as they happen, colour-coded: *heard* (blue), *thought* (grey), *tool* (purple), *rule* (amber), *said* (green), *error* (red), *handoff* (dark). Each row shows name, one-line input and output, confidence, and the KB reference chip. Clicking a row highlights the source card.
2. **Device Twin:** a drawn HX-200 whose LEDs light up as facts are extracted and **confirmed** (pending = pulsing outline; confirmed = solid). Shows bounding-box overlays on the user's photo next to it.
3. **Source Card:** the KB card currently being cited, with source doc and page, the quoted snippet and its status badge. Makes "grounded, never guesses" visible.
4. **Narration bar:** a large single-line caption of what Sahayak is doing in plain words ("Listening… Understood Hinglish… Searching the manual p.14… Asking for a photo…"). **Presenter mode** enlarges this bar and the Glass Box fonts so it reads on a recorded screen. Also show a live **state chip** (`NEED_VISUAL`, `STEP 2/4`, …).

Include a "Rule applied" strip that flashes when company rules change behaviour.

### 10.4 WhatsApp simulator `/whatsapp`
Phone frame, WhatsApp-style bubbles, header with company name and "online". **Hold-to-record** mic (real microphone), photo and short-video attach (file picker and the demo tray), delivery ticks, typing indicator, replies as voice-note bubbles with waveform and play button, plus text beneath. A visible label: *Simulator · adapter ready for WhatsApp Business API*. Glass Box docked beside it.

### 10.5 Agent Console `/console`
- **Live queue** (SSE), sorted by urgency (computed from sentiment, safety, repeat contacts and wait time), with a language chip and channel icon.
- **Case brief** (the moment of escalation, it pops into the queue with a highlight):
  - customer, channel, **language**, product/model, one-line issue summary
  - extracted facts (indicator states, error codes, software version) as chips
  - images and clips with **AI annotations** (bounding boxes)
  - steps tried and outcomes (✔/✘)
  - KB articles used (links to Studio cards)
  - sentiment, confidence, **suggested next action**
  - **original audio player** + transcript with each line shown in the original language **and** the agent's language (English). PII masked.
- **Take over:** the agent joins the same thread mid-conversation. The customer UI shows "A human agent has joined". Agent messages go out through the channel adapter (voice note and text on WhatsApp; TTS on the call). Keyless translation is handled by a **quick-reply library** (about 10 canned replies with en, hi and mr versions); arbitrary free text shows "auto-translation needs a key" and is sent as typed.
- **Add to knowledge base:** after the agent resolves a case, a button turns their fix into a **draft KB card** (source "Case #id"), which appears in Studio's review queue.
- **Mini dashboard:** resolved by AI vs escalated, top issues, languages used. Simple counts from the DB.

### 10.6 Company Studio `/studio` (build it for real, with clear intent)
The Studio must communicate **what we store, why, and how**.

1. **Intent panel (top of the page):** a short explainer: *"Sahayak turns your manuals into six kinds of knowledge cards so that every answer is traceable to a page you approved."* A visual grid of the six card types (product, indicator, error code, fix flow, safety, escalation rule), each with its field schema, an example, and why it matters ("Indicator cards let the agent read a photo of blinking lights").
2. **Pipeline strip:** **Ingest → Extract → Structure → Review → Publish**, with live per-document status and counts.
3. **Documents:** list with page counts and extraction status. **Paste & parse:** paste a CSV or markdown error-code table (sample in `demo-assets/kb-samples/`) and a **rule-based parser** turns it into `error_code` draft cards with `source: pasted text, line N`. This really works, keyless. Free-form PDF upload shows the amber "key not set" chip unless `OPENROUTER_API_KEY` is set.
4. **Knowledge cards:** filterable by type, product and status. Each is an editable card: title, structured fields, source doc and page, quoted snippet, status badge (draft / verified / conflict), approver, version. Editing creates a new version; "Verify" sets approver and status. Show version history.
5. **Conflicts interview:** an "Interview" mode that asks the company **one question at a time** about gaps and conflicts, by **voice (mic) or text**: *"The manual says hold reset for 10 seconds, the FAQ says 5. Which is right?"* Answer by tapping an option or speaking it. The answer updates the card and coverage **live**, with a toast and a version-history entry. Also generate gap questions from coverage ("No fix flow for DTH no signal. How should the agent handle it?"); free-text answers become draft cards.
6. **Rules page:** the rules from section 5.3 as an editable form (what the AI may resolve alone, what always escalates, tone, hours, escalation contacts, retry and silence thresholds). Changes affect the live engine immediately.
7. **Coverage score and Go-live checklist:**
   - `coverage = verified expected slots / total expected slots`. Expected slots per product: an indicator card for every LED state, ≥1 fix flow per symptom, error-code cards, ≥1 safety card, escalation rules for billing, refund and safety. Show breakdown by card type and a **gaps list** that links to the interview.
   - **Go-live checklist:** ≥1 product · coverage ≥ 80% · 0 open conflicts · rules configured · escalation contact set · hours set · tone set · **test call passed** (a button that runs the golden-path regression against the scripted engine and shows pass or fail). "Go live" is disabled until all are green.

---

## 11. API (suggested)

```
GET  /api/health
GET  /api/status
POST /api/session                {companySlug, channel}        -> {sessionId}
POST /api/turn                   {sessionId, text?, audioRef?, attachments?, langHint?, demoPhotoId?}
                                  -> {replies:[{display, tts, lang, kbCardIds}], ui:{capture?, chips?, state}}
GET  /api/trace/stream?sessionId= (SSE)
GET  /api/cases                  GET /api/cases/:id    POST /api/cases/:id/take  POST /api/cases/:id/message  POST /api/cases/:id/resolve
POST /api/cases/:id/add-to-kb
GET  /api/console/stream         (SSE: new cases, updates, messages)
GET  /api/dashboard
GET  /api/companies   GET /api/companies/:slug/kb   PATCH /api/kb/cards/:id   POST /api/kb/cards/:id/verify
GET  /api/kb/conflicts   POST /api/kb/conflicts/:id/resolve
POST /api/kb/parse               {companySlug, text}   -> draft cards
GET  /api/kb/coverage?company=   GET/PUT /api/companies/:slug/rules
POST /api/studio/test-call       -> regression result
POST /api/dev/photos             (register real demo photos)
```

---

## 12. Milestones (each ends with something demoable; commit and tag each)

**M1: Scaffold, Docker, seed, trace pipeline**
Monorepo, Dockerfile, `docker-compose.yml`, `.env.example`, Express serving a placeholder React shell, SQLite schema and **full seed for all three companies** (section 5), `/api/health`, `/api/status`, trace bus with SSE.
*Accept:* fresh clone → `docker compose up` → `localhost:3000` shows the shell with badges. No `.env`. A `curl` to `/api/health` returns ok.

**M2: Agent engine + call screen + Glass Box**
ScriptedBrain, tools, language detection, line bank (en, hi, mr), PII masking, `/api/turn`. Voice layer (STT, TTS, barge-in), call screen, Glass Box (timeline, narration bar, source card, state chip), demo chips.
*Accept:* typing or saying "WiFi nahi chal raha, laal light jal rahi hai" yields a Hinglish reply with spoken audio and a populated Glass Box. Barge-in stops speech. Low-confidence and silence paths work.

**M3: Vision flow**
Demo photo registry and tray, perceptual hash matching, `/dev/photos`, `analyze_image`, camera overlay with captioned instructions, Device Twin with pending/confirmed LEDs, retake path for blurry photos, "key not set" vision message.
*Accept:* the Call-1 golden path (section 13) runs end to end through to **solved**, with the twin lighting up.

**M4: Escalation, case brief, Agent Console**
`escalate_to_human`, brief generation, console queue (SSE), brief view, original audio with en transcript, take-over, quick replies, risky-step refusal, frustration escalation, mini dashboard.
*Accept:* the Call-2 (Marathi) golden path escalates and the brief appears in the console within 1 second, with a translated transcript. Take-over messages reach the customer screen.

**M5: Company Studio**
Intent panel, pipeline strip, documents, paste-and-parse, editable cards with versions, conflicts interview (voice or text), rules page wired to the engine, coverage and Go-live checklist with test-call button, "Add to KB" from the console.
*Accept:* resolve the 10 s vs 5 s conflict → card updates live, coverage rises, checklist turns green, "Go live" enables. Toggling a rule (e.g. removing "billing" from always-escalate) visibly changes agent behaviour.

**M6: WhatsApp simulator**
`ChannelAdapter` and simulator, phone frame, hold-to-record voice notes (real mic), attachments and tray, voice-note replies with waveform, adapter stub with docs.
*Accept:* the Call-1 flow completes over WhatsApp using voice notes and a demo photo, sharing the same Glass Box.

**M7: LLMBrain, hardening, fresh-clone test**
LLM adapter with fallback, vision via LLM, free-form extraction behind the key. Error-path polish. README. Fresh-clone `docker compose up` test on a clean machine. Run `npm test` and `scripts/smoke.sh`.
*Accept:* everything above still works with **no keys**. With a key, the badges flip and the same flows run on the LLM.

---

## 13. Golden paths (these double as the regression tests and the demo script)

**Call 1: Hinglish, solved (about 60 s).** Company: NetBridge.
1. User: "WiFi nahi chal raha, laal light jal rahi hai." → detect Hinglish → greet → ask for the model or a label photo.
2. User sends `router_label` → model HX-200 identified, card cited.
3. Agent requests a capture with instructions → user sends `router_internet_red` → vision reads "PON green, LOS off, INTERNET red" → agent repeats back → user: "haan".
4. KB lookup → `restart_router`. Agent gives **step 1 only**: "Adapter nikaaliye." User: "ho gaya." → step 2 (wait 30 s) → step 3 → step 4 (check the INTERNET light).
5. User: "ab chal raha hai" → verify → **solved** → short summary sent.

**Call 2: Marathi, escalated (about 60 s).**
1. User: "माझं इंटरनेट बंद आहे, लाल दिवा लागला आहे." → detect Marathi → switch STT to `mr-IN` → reply in Marathi.
2. Photo `router_los_red` → "LOS दिवा लाल आणि स्थिर दिसतोय" → confirmed → KB: fibre signal lost → **escalation rule** → agent refuses to inspect the cable (safety card) → escalates.
3. The console shows the brief: language Marathi, HX-200, facts (LOS red steady), annotated photo, steps tried, KB cards used, sentiment, suggested action "Schedule fibre technician visit", transcript translated to English.
4. Optional: the user says "मला माणसाशी बोलायचं आहे" mid-flow → immediate escalation.

**Error-path chips:** noise ×2 → options read aloud; silence; wrong language; blurry photo → specific retake; "can I open the router?" → refuse and escalate; "OTP is 483921" → masked; billing question → escalate by rule; out-of-KB question → "I don't have that information" and escalate.

**Studio moment:** resolve the reset-time conflict by voice → coverage rises, Go-live turns green.

---

## 14. Testing

Vitest unit and flow tests, run with `npm test`:
- Language detection: ≥ 20 sample utterances across en, hi, mr, hinglish (Devanagari and Roman).
- PII masking (including Hindi and Marathi phrasings).
- Perceptual hash matching: the exact demo photo, a resized copy, a re-encoded JPEG, and a non-matching image.
- Rule-based paste parser: the sample CSV and the markdown table.
- Coverage calculation and Go-live gating.
- ScriptedBrain golden paths 1 and 2 as turn-by-turn tests, **asserting every substantive reply has a KB citation**.
- Error paths: retry ×2, silence, risky step, frustration, out-of-KB.

`scripts/smoke.sh`: `docker compose up -d --build`, wait for `/api/health`, assert `/` returns HTML containing the app root, assert `/api/status` reports `brain: scripted`, `docker compose down`.

---

## 15. README and definition of done

`README.md` must contain: what Sahayak is, one-command run, the keyless behaviour and badges, the demo script (section 13), how to swap in real demo photos (`/dev/photos`), the architecture (brain adapter and channel adapter), **honest limitations** (keyless vision recognises only the predefined photos; Web Speech is Chrome-only; Marathi TTS voice availability varies by OS; scripted brain handles only seeded flows), a "Decisions" section, and the roadmap (real WhatsApp Business API or Twilio via `ChannelAdapter`, PDF extraction at scale, cloud STT/TTS adapters for better Indic accuracy).

**Done when:**
- [ ] Fresh clone + `docker compose up` works with no `.env` and no keys; `localhost:3000` shows the real app.
- [ ] Call 1 and Call 2 golden paths run by **voice in Chrome** and by demo chips.
- [ ] The Glass Box visibly narrates every step (timeline, device twin, source card, narration bar), and presenter mode is legible at 1080p.
- [ ] The escalation brief appears in the console with a translated transcript and annotated images.
- [ ] The Studio conflict → coverage → Go-live flow works, and rule edits change live behaviour.
- [ ] The WhatsApp simulator completes Call 1 with voice notes and is clearly labelled as a simulator.
- [ ] Every error path in section 6.7 is reachable and handled.
- [ ] `npm test` and `scripts/smoke.sh` pass.
- [ ] No secrets in the repo; `.env.example` has placeholders only.

---

## 16. Out of scope (do not build)

Real WhatsApp or Twilio wiring, user accounts and auth, payments, multi-tenant billing, production-grade PDF OCR, native mobile apps, languages beyond en, hi, mr and hinglish. Mention these in the README roadmap only.
