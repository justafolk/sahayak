import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Headphones,
  Keyboard,
  Languages,
  Mic,
  MicOff,
  PhoneCall,
  RotateCcw,
  Send,
  Volume2,
  AlertCircle,
} from 'lucide-react';
import { DemoChips } from '../components/DemoChips';
import { GlassBox } from '../components/GlassBox/GlassBox';
import { useAppStore } from '../store/appStore';
import { BargeInGuard } from '../voice/bargeIn';
import { SttController, isSttSupported, type SttLocale } from '../voice/stt';
import { cancelSpeech, speakText, type TtsLang } from '../voice/tts';

interface CaptionMessage {
  id: string;
  sender: 'user' | 'agent';
  text: string;
  kbCardIds?: string[];
  interrupted?: boolean;
}

interface TurnResponse {
  replies: Array<{
    display: string;
    tts: string;
    translation_en: string;
    lang: TtsLang;
    kbCardIds: string[];
  }>;
  ui: {
    capture?: { kind: string; instructions: string };
    chips?: Array<{ label: string; text: string }>;
    state: string;
    lang: TtsLang;
    script: 'latin' | 'devanagari';
    sttLocale: SttLocale;
    confirmedFacts?: Array<{ key: string; value: string; confidence?: number }>;
    slowMode: boolean;
    caseId?: string;
  };
}

function formatTimer(seconds: number): string {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

/**
 * Customer Voice Call screen with STT, TTS, barge-in, live captions, and docked Glass Box.
 */
export function Call() {
  const { companies, activeCompanySlug } = useAppStore();
  const activeCompany = useMemo(
    () => companies.find((c) => c.slug === activeCompanySlug),
    [companies, activeCompanySlug],
  );

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [agentState, setAgentState] = useState<string>('GREETING');
  const [lang, setLang] = useState<TtsLang>('hinglish');
  const [sttLocale, setSttLocale] = useState<SttLocale>('hi-IN');
  const [slowMode, setSlowMode] = useState(false);
  const [showTypeInput, setShowTypeInput] = useState(false);
  const [typedText, setTypedText] = useState('');
  const [captions, setCaptions] = useState<CaptionMessage[]>([]);
  const [interimText, setInterimText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [micBanner, setMicBanner] = useState<string | null>(null);
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);
  const [capturePrompt, setCapturePrompt] = useState<{ kind: string; instructions: string } | null>(
    null,
  );
  const [optionChips, setOptionChips] = useState<Array<{ label: string; text: string }>>([]);
  const [sending, setSending] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  const isSpeakingRef = useRef(false);
  const sttRef = useRef<SttController | null>(null);
  const bargeInRef = useRef<BargeInGuard | null>(null);
  const sendTurnRef = useRef<
    (opts: {
      text?: string;
      demoPhotoId?: string;
      confidence?: number;
      langHint?: TtsLang;
    }) => Promise<void>
  >(async () => {});

  useEffect(() => {
    isSpeakingRef.current = isSpeaking;
  }, [isSpeaking]);

  const startNewSession = useCallback(async (slug: string) => {
    cancelSpeech();
    setCaptions([]);
    setInterimText('');
    setCapturePrompt(null);
    setOptionChips([]);
    setElapsedSec(0);
    setAgentState('GREETING');
    setMicBanner(null);

    const res = await fetch('/api/session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ companySlug: slug, channel: 'call' }),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        sessionId: string;
        state: string;
        lang: TtsLang;
        sttLocale: SttLocale;
      };
      setSessionId(data.sessionId);
      setAgentState(data.state);
      setLang(data.lang);
      setSttLocale(data.sttLocale);
    }
  }, []);

  useEffect(() => {
    void startNewSession(activeCompanySlug);
  }, [activeCompanySlug, startNewSession]);

  useEffect(() => {
    const timer = setInterval(() => {
      setElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [sessionId]);

  const speakAgentReply = useCallback((text: string, replyLang: TtsLang, isSlow: boolean) => {
    bargeInRef.current?.reset();
    speakText({
      text,
      lang: replyLang,
      rate: isSlow ? 0.75 : 1.0,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onNotice: (n) => setTtsNotice(n),
    });
  }, []);

  const sendTurn = useCallback(
    async (opts: {
      text?: string;
      demoPhotoId?: string;
      confidence?: number;
      langHint?: TtsLang;
    }) => {
      if (!sessionId) return;
      const cleanText = opts.text?.trim();
      if (!cleanText && !opts.demoPhotoId) return;

      setSending(true);
      setInterimText('');
      setOptionChips([]);

      if (cleanText || opts.demoPhotoId) {
        setCaptions((prev) => [
          ...prev,
          {
            id: `u_${Date.now()}_${Math.random()}`,
            sender: 'user',
            text: cleanText || `[Photo: ${opts.demoPhotoId}]`,
          },
        ]);
      }

      try {
        const res = await fetch('/api/turn', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId,
            text: cleanText,
            demoPhotoId: opts.demoPhotoId,
            confidence: opts.confidence,
            langHint: opts.langHint,
          }),
        });
        if (!res.ok) return;
        const data = (await res.json()) as TurnResponse;

        setAgentState(data.ui.state);
        setLang(data.ui.lang);
        setSttLocale(data.ui.sttLocale);
        setSlowMode(data.ui.slowMode);
        setCapturePrompt(data.ui.capture ?? null);
        setOptionChips(data.ui.chips ?? []);

        sttRef.current?.setLocale(data.ui.sttLocale);

        for (const r of data.replies) {
          setCaptions((prev) => [
            ...prev,
            {
              id: `a_${Date.now()}_${Math.random()}`,
              sender: 'agent',
              text: r.display,
              kbCardIds: r.kbCardIds,
            },
          ]);
          speakAgentReply(r.tts, r.lang, data.ui.slowMode);
        }
      } finally {
        setSending(false);
      }
    },
    [sessionId, speakAgentReply],
  );

  useEffect(() => {
    sendTurnRef.current = sendTurn;
  }, [sendTurn]);

  useEffect(() => {
    const bargeIn = new BargeInGuard({
      isAgentSpeaking: () => isSpeakingRef.current,
      onBargeInTriggered: () => {
        setIsSpeaking(false);
        setCaptions((prev) => {
          const next = [...prev];
          for (let i = next.length - 1; i >= 0; i -= 1) {
            if (next[i]?.sender === 'agent') {
              next[i] = { ...next[i]!, interrupted: true };
              break;
            }
          }
          return next;
        });
      },
    });
    bargeInRef.current = bargeIn;

    const stt = new SttController({
      onSpeechStart: () => {
        bargeIn.handleSpeechStart();
      },
      onInterim: (text) => {
        bargeIn.handleInterim(text);
        setInterimText(text);
      },
      onFinal: (text, confidence) => {
        setInterimText('');
        void sendTurnRef.current({ text, confidence });
      },
      onError: (code, message) => {
        if (code === 'not-allowed' || code === 'unsupported') {
          setMicBanner(message);
          setShowTypeInput(true);
        }
      },
      onStateChange: (listening) => {
        setIsListening(listening);
      },
    });
    sttRef.current = stt;

    if (!isSttSupported()) {
      setMicBanner(
        'Web Speech recognition is unavailable in this browser. Type mode and demo chips work fully.',
      );
    }

    return () => {
      stt.stop();
      cancelSpeech();
    };
  }, []);

  const toggleMic = () => {
    if (!sttRef.current) return;
    if (isListening) {
      sttRef.current.stop();
    } else {
      setMicBanner(null);
      sttRef.current.start(sttLocale);
    }
  };

  const handleToggleSlower = () => {
    const next = !slowMode;
    setSlowMode(next);
    if (next) {
      void sendTurn({ text: 'speak slower' });
    }
  };

  const handleLanguageOverride = (newLang: TtsLang) => {
    setLang(newLang);
    void sendTurn({ text: `reply in ${newLang}`, langHint: newLang });
  };

  const handleSendTyped = (e: React.FormEvent) => {
    e.preventDefault();
    if (!typedText.trim()) return;
    const msg = typedText;
    setTypedText('');
    void sendTurn({ text: msg });
  };

  return (
    <main className="mx-auto max-w-[1440px] px-5 py-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[1fr_440px]">
        {/* Left column: Phone Call Surface */}
        <section aria-label="Voice Call" className="space-y-4">
          {/* Caller Card */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E5E0D5] bg-white px-5 py-4">
            <div className="flex items-center gap-3.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#0D5C63] text-white">
                <PhoneCall className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h1 className="text-base font-bold tracking-[-0.01em] text-[#15181C]">
                  {activeCompany?.name ?? 'NetBridge Broadband'}
                </h1>
                <p className="text-xs font-medium text-[#535A63]">
                  {activeCompany?.domain ?? 'Fibre Broadband'} · Sahayak Voice Support
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <span className="rounded-lg border border-[#E5E0D5] bg-[#FAF8F4] px-3 py-1.5 font-mono text-sm font-semibold tabular-nums text-[#15181C]">
                {formatTimer(elapsedSec)}
              </span>
              <button
                type="button"
                onClick={() => void startNewSession(activeCompanySlug)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-white px-3 py-1.5 text-xs font-semibold text-[#15181C] transition-colors hover:bg-[#FAF8F4]"
              >
                <RotateCcw className="h-3.5 w-3.5 text-[#535A63]" aria-hidden="true" />
                New Call
              </button>
            </div>
          </div>

          {/* Alerts / Notices */}
          {micBanner && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-950"
            >
              <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
              <span>{micBanner}</span>
            </div>
          )}

          {ttsNotice && (
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-100 px-3.5 py-2 text-xs text-slate-700">
              <Volume2 className="h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
              <span>{ttsNotice}</span>
            </div>
          )}

          {capturePrompt && (
            <div className="flex items-center justify-between gap-3 rounded-lg border border-purple-200 bg-purple-50 px-4 py-3 text-xs text-purple-950">
              <div className="flex items-center gap-2">
                <Camera className="h-4 w-4 shrink-0 text-purple-700" aria-hidden="true" />
                <div>
                  <span className="font-semibold">Photo requested ({capturePrompt.kind}): </span>
                  <span>{capturePrompt.instructions}</span>
                </div>
              </div>
            </div>
          )}

          {/* Live Captions */}
          <div className="rounded-2xl border border-[#E5E0D5] bg-white p-5">
            <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E0D5] pb-3">
              <h2 className="text-sm font-bold tracking-[-0.01em] text-[#15181C]">Live Captions</h2>

              <div className="flex flex-wrap items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-[#FAF8F4] px-2.5 py-1 text-xs font-medium text-[#535A63]">
                  <Languages className="h-3.5 w-3.5 text-[#0D5C63]" aria-hidden="true" />
                  <span className="sr-only">Language</span>
                  <select
                    aria-label="Language override"
                    value={lang}
                    onChange={(e) => handleLanguageOverride(e.target.value as TtsLang)}
                    className="cursor-pointer bg-transparent font-semibold text-[#15181C] focus:outline-none"
                  >
                    <option value="hinglish">Hinglish</option>
                    <option value="hi">Hindi (हिन्दी)</option>
                    <option value="mr">Marathi (मराठी)</option>
                    <option value="en">English</option>
                  </select>
                </label>

                <span
                  title="Active Web Speech STT recognition locale"
                  className="rounded-lg border border-[#E5E0D5] bg-[#FAF8F4] px-2.5 py-1 font-mono text-[11px] font-medium text-[#535A63]"
                >
                  STT: {sttLocale}
                </span>
              </div>
            </div>

            <div className="min-h-[190px] max-h-[290px] space-y-3 overflow-y-auto pr-1">
              {captions.length === 0 && !interimText && (
                <p className="py-12 text-center text-sm text-[#535A63]">
                  Tap the mic or choose a demo utterance below to start talking with Sahayak.
                </p>
              )}

              {captions.map((msg) => (
                <div
                  key={msg.id}
                  className={`flex flex-col ${msg.sender === 'user' ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                      msg.sender === 'user'
                        ? 'bg-[#15181C] text-white'
                        : 'border border-[#B8D9DC] bg-[#E8F3F3] text-[#15181C]'
                    }`}
                  >
                    <p className="leading-relaxed">{msg.text}</p>
                    {msg.interrupted && (
                      <p className="mt-1 font-mono text-[11px] font-semibold text-amber-800">
                        [Interrupted by caller · Barge-in]
                      </p>
                    )}
                    {msg.kbCardIds && msg.kbCardIds.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {msg.kbCardIds.map((id) => (
                          <span
                            key={id}
                            className="rounded bg-white px-1.5 py-0.5 font-mono text-[11px] font-medium text-teal-800 border border-teal-200"
                          >
                            {id}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}

              {interimText && (
                <div className="flex justify-end">
                  <div className="max-w-[85%] rounded-xl border border-slate-200 bg-slate-100 px-3.5 py-2 text-sm italic text-slate-500">
                    {interimText}
                  </div>
                </div>
              )}
            </div>

            {/* Option chips after 2x low-confidence or silence */}
            {optionChips.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2 border-t border-slate-100 pt-3">
                {optionChips.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    onClick={() => void sendTurn({ text: chip.text })}
                    className="rounded-lg border border-teal-300 bg-teal-50 px-3 py-1.5 text-xs font-semibold text-teal-950 hover:bg-teal-100"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Big Mic & Controls */}
          <div className="flex flex-col items-center gap-3.5 rounded-2xl border border-[#E5E0D5] bg-white p-5">
            <div className="flex items-center gap-5">
              <button
                type="button"
                onClick={toggleMic}
                aria-label={isListening ? 'Stop microphone' : 'Start microphone'}
                aria-pressed={isListening}
                className={`flex h-16 w-16 items-center justify-center rounded-full transition-all ${
                  isListening
                    ? 'bg-red-600 text-white ring-4 ring-red-100 hover:bg-red-700'
                    : 'bg-[#0D5C63] text-white hover:bg-[#09464C]'
                }`}
              >
                {isListening ? (
                  <MicOff className="h-7 w-7" aria-hidden="true" />
                ) : (
                  <Mic className="h-7 w-7" aria-hidden="true" />
                )}
              </button>

              {/* Live Waveform Indicator */}
              <div className="flex h-10 items-center gap-1" aria-hidden="true">
                {[0.4, 0.8, 1, 0.7, 0.5].map((scale, idx) => (
                  <span
                    key={idx}
                    className={`w-1.5 rounded-full transition-all ${
                      isListening || isSpeaking
                        ? isSpeaking
                          ? 'bg-teal-600 animate-pulse'
                          : 'bg-red-500 animate-pulse'
                        : 'bg-slate-200'
                    }`}
                    style={{
                      height: isListening || isSpeaking ? `${Math.round(scale * 32)}px` : '8px',
                    }}
                  />
                ))}
              </div>
            </div>

            <p className="text-xs font-medium text-slate-700">
              {isSpeaking
                ? 'Sahayak is speaking… (speak to interrupt)'
                : isListening
                  ? 'Listening… speak naturally'
                  : sending
                    ? 'Thinking…'
                    : 'Tap the mic to speak'}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleToggleSlower}
                aria-pressed={slowMode}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  slowMode
                    ? 'border-teal-700 bg-teal-50 text-teal-900'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                Speak slower {slowMode ? '(0.75x)' : ''}
              </button>

              <button
                type="button"
                onClick={() => setShowTypeInput((v) => !v)}
                aria-pressed={showTypeInput}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                  showTypeInput
                    ? 'border-slate-800 bg-slate-900 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
                I&apos;d rather type
              </button>
            </div>

            {showTypeInput && (
              <form onSubmit={handleSendTyped} className="mt-1 flex w-full gap-2">
                <input
                  type="text"
                  value={typedText}
                  onChange={(e) => setTypedText(e.target.value)}
                  placeholder="Type in English, Hinglish, Hindi, or Marathi…"
                  aria-label="Message input"
                  className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={sending || !typedText.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                  Send
                </button>
              </form>
            )}

            <p className="flex items-center gap-1.5 text-[11px] text-slate-500">
              <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
              Tip: Use headphones so Sahayak doesn&apos;t hear its own voice.
            </p>
          </div>

          <DemoChips
            agentState={agentState}
            disabled={sending || !sessionId}
            onSendText={(text, confidence) => void sendTurn({ text, confidence })}
            onSendPhoto={(demoPhotoId) => void sendTurn({ demoPhotoId })}
          />
        </section>

        {/* Right column: Docked Glass Box */}
        <GlassBox sessionId={sessionId} agentState={agentState} />
      </div>
    </main>
  );
}
