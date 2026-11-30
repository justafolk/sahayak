import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, Camera, Volume2 } from 'lucide-react';
import { CameraOverlay } from '../components/CameraOverlay';
import { DemoChips } from '../components/DemoChips';
import { GlassBox } from '../components/GlassBox/GlassBox';
import { CallHeader } from '../components/call/CallHeader';
import { CaptionsTranscript, type CaptionMessage } from '../components/call/CaptionsTranscript';
import { VoiceControls } from '../components/call/VoiceControls';
import { useAppStore } from '../store/appStore';
import { BargeInGuard } from '../voice/bargeIn';
import { SttController, isSttSupported, type SttLocale } from '../voice/stt';
import { cancelSpeech, speakText, type TtsLang } from '../voice/tts';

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

/**
 * Customer Voice Call split workspace with live captions, voice/camera controls, and docked Glass Box.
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
  const [cameraOpen, setCameraOpen] = useState(false);
  const [confirmedFacts, setConfirmedFacts] = useState<
    Array<{ key: string; value: string; confidence?: number }>
  >([]);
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
      attachments?: string[];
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
    setConfirmedFacts([]);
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
      attachments?: string[];
      confidence?: number;
      langHint?: TtsLang;
    }) => {
      if (!sessionId) return;
      const cleanText = opts.text?.trim();
      if (!cleanText && !opts.demoPhotoId && !opts.attachments?.length) return;

      setSending(true);
      setInterimText('');
      setOptionChips([]);

      const userLabel =
        cleanText || (opts.demoPhotoId ? `[Photo: ${opts.demoPhotoId}]` : '[Photo]');
      setCaptions((prev) => [
        ...prev,
        { id: `u_${Date.now()}_${Math.random()}`, sender: 'user', text: userLabel },
      ]);

      try {
        const res = await fetch('/api/turn', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId,
            text: cleanText,
            demoPhotoId: opts.demoPhotoId,
            attachments: opts.attachments,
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
        if (data.ui.confirmedFacts) setConfirmedFacts(data.ui.confirmedFacts);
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
      onSpeechStart: () => bargeIn.handleSpeechStart(),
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
      onStateChange: (listening) => setIsListening(listening),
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

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="grid min-h-[calc(100vh-3.5rem)] grid-cols-1 lg:h-screen lg:grid-cols-[1fr_430px] lg:overflow-hidden"
    >
      <div className="flex min-h-0 flex-col bg-white">
        <CallHeader
          companyName={activeCompany?.name ?? 'NetBridge Broadband'}
          companyDomain={activeCompany?.domain ?? 'Fibre Broadband'}
          elapsedSeconds={elapsedSec}
          agentState={agentState}
          lang={lang}
          sttLocale={sttLocale}
          onLanguageOverride={(newLang) => {
            setLang(newLang);
            void sendTurn({ text: `reply in ${newLang}`, langHint: newLang });
          }}
          onNewCall={() => void startNewSession(activeCompanySlug)}
        />

        {micBanner && (
          <div
            role="alert"
            className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs font-medium text-amber-950"
          >
            <AlertCircle className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />
            <span>{micBanner}</span>
          </div>
        )}

        {ttsNotice && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-5 py-1.5 text-xs text-[var(--ink-secondary)]"
          >
            <Volume2 className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{ttsNotice}</span>
          </div>
        )}

        {capturePrompt && (
          <div
            role="status"
            aria-live="polite"
            className="flex flex-wrap items-center justify-between gap-3 border-b border-violet-200 bg-violet-50 px-5 py-2.5 text-xs text-violet-950"
          >
            <div className="flex items-center gap-2">
              <Camera className="h-4 w-4 shrink-0 text-violet-700" aria-hidden="true" />
              <div>
                <span className="font-semibold">Photo requested ({capturePrompt.kind}): </span>
                <span>{capturePrompt.instructions}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setCameraOpen(true)}
              className="rounded-lg bg-violet-800 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-violet-900"
            >
              Open Camera / Snapshots
            </button>
          </div>
        )}

        <CaptionsTranscript
          captions={captions}
          interimText={interimText}
          optionChips={optionChips}
          onSelectChip={(text) => void sendTurn({ text })}
        />

        <VoiceControls
          isListening={isListening}
          isSpeaking={isSpeaking}
          sending={sending}
          slowMode={slowMode}
          showTypeInput={showTypeInput}
          typedText={typedText}
          captureRequested={Boolean(capturePrompt)}
          onToggleMic={toggleMic}
          onToggleSlower={() => {
            const next = !slowMode;
            setSlowMode(next);
            if (next) void sendTurn({ text: 'speak slower' });
          }}
          onToggleTypeInput={() => setShowTypeInput((v) => !v)}
          onOpenCamera={() => setCameraOpen(true)}
          onTypedTextChange={setTypedText}
          onSubmitTyped={(e) => {
            e.preventDefault();
            if (!typedText.trim()) return;
            const msg = typedText;
            setTypedText('');
            void sendTurn({ text: msg });
          }}
        />

        <DemoChips
          agentState={agentState}
          disabled={sending || !sessionId}
          onSendText={(text, confidence) => void sendTurn({ text, confidence })}
          onSendPhoto={(demoPhotoId) => void sendTurn({ demoPhotoId })}
        />
      </div>

      <GlassBox sessionId={sessionId} agentState={agentState} confirmedFacts={confirmedFacts} />

      <CameraOverlay
        open={cameraOpen}
        onClose={() => setCameraOpen(false)}
        onCapture={(imageBase64) => {
          setCameraOpen(false);
          void sendTurn({ text: 'Captured device photo', attachments: [imageBase64] });
        }}
        onSelectDemoPhoto={(demoId) => void sendTurn({ demoPhotoId: demoId })}
        onUploadImage={(imageBase64) =>
          void sendTurn({ text: 'Uploaded device photo', attachments: [imageBase64] })
        }
      />
    </main>
  );
}
