# External Integrations

## Browser Voice & Capture (Keyless Default)

- **Speech-to-Text (STT)**: Browser `SpeechRecognition` (`web/src/voice/stt.ts`), starting at `hi-IN` and switching to `mr-IN` or `en-IN` based on server language detection. Chrome desktop is the primary target; unsupported browsers display a banner and keep text input and demo chips working.
- **Text-to-Speech (TTS)**: Browser `speechSynthesis` (`web/src/voice/tts.ts`) with locale priority (`mr-IN` -> `hi-IN` fallback -> captions-only notice).
- **Barge-in**: `web/src/voice/bargeIn.ts` keeps recognition armed during TTS and cancels speech immediately on user speech.
- **Voice Notes**: `MediaRecorder` (`web/src/voice/recorder.ts`) records audio blobs for `/whatsapp` playback and case briefs.

## Optional LLM & Vision (`OPENROUTER_API_KEY`)

- **OpenRouter API**: `OpenRouterClient` (`server/src/agent/brains/llm.ts`) calls `POST {OPENROUTER_BASE_URL}/chat/completions` (default `https://openrouter.ai/api/v1`) using plain `fetch` with OpenAI-compatible `tools` / `tool_calls` and base64 `image_url` parts. No vendor SDK is used, and no model ID is hardcoded.
- **Keyless Vision**: `server/src/agent/vision.ts` uses `sharp` to compute a 9x8 grayscale dHash and matches against `demo_photos` (Hamming distance <= 12 of 64).

## Channel Adapters

- `server/src/channels/simulator.ts` implements `ChannelAdapter` for the WhatsApp simulator (`/whatsapp`).
- `server/src/channels/whatsapp.ts` is an unwired documentation stub mapping WhatsApp Business API / Twilio webhook fields to `InboundMessage`.
