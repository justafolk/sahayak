import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DemoChips } from '../components/DemoChips';
import { type DemoPhotoItem } from '../components/DemoTray';
import { GlassBox } from '../components/GlassBox/GlassBox';
import { WhatsAppComposer } from '../components/whatsapp/WhatsAppComposer';
import { WhatsAppBanners, WhatsAppWorkspaceHeader } from '../components/whatsapp/WhatsAppHeader';
import { WhatsAppThread, type ChatMessage } from '../components/whatsapp/WhatsAppThread';
import { useAppStore } from '../store/appStore';
import { AudioRecorder } from '../voice/recorder';
import { SttController, type SttLocale } from '../voice/stt';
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

interface TurnOptions {
  text?: string;
  audioRef?: string;
  demoPhotoId?: string;
  imageUrl?: string;
  attachments?: string[];
  confidence?: number;
}

function formatClock(date = new Date()): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

function buildUserChatMessage(opts: TurnOptions, previewUrl?: string): ChatMessage {
  const cleanText = opts.text?.trim();
  const fallbackLabel = opts.demoPhotoId ? `Sent photo: ${opts.demoPhotoId}` : 'Sent attachment';
  return {
    id: `wa_u_${Date.now()}_${Math.random()}`,
    sender: 'user',
    text: cleanText || fallbackLabel,
    timestamp: formatClock(),
    audioRef: opts.audioRef,
    imageUrl: opts.imageUrl ?? previewUrl,
    demoPhotoId: opts.demoPhotoId,
    delivered: true,
  };
}

function mapReplyMessages(replies: TurnResponse['replies']): ChatMessage[] {
  const clock = formatClock();
  return replies.map((r, idx) => ({
    id: `wa_a_${Date.now()}_${idx}_${Math.random()}`,
    sender: 'agent',
    text: r.display,
    ttsText: r.tts,
    lang: r.lang,
    kbCardIds: r.kbCardIds,
    timestamp: clock,
  }));
}

async function postTurnRequest(sessionId: string, opts: TurnOptions): Promise<TurnResponse | null> {
  const res = await fetch('/api/turn', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      sessionId,
      text: opts.text?.trim(),
      audioRef: opts.audioRef,
      demoPhotoId: opts.demoPhotoId,
      attachments: opts.attachments ?? (opts.demoPhotoId ? [opts.demoPhotoId] : undefined),
      confidence: opts.confidence,
    }),
  });
  return res.ok ? ((await res.json()) as TurnResponse) : null;
}

/**
 * WhatsApp Simulator split workspace with voice notes, photo attachments, and docked Glass Box.
 */
export function WhatsApp() {
  const { companies, activeCompanySlug } = useAppStore();
  const activeCompany = useMemo(
    () => companies.find((c) => c.slug === activeCompanySlug),
    [companies, activeCompanySlug],
  );
  const companyName = activeCompany?.name ?? 'NetBridge Broadband';

  const [sessionId, setSessionId] = useState<string | null>(null);
  const [agentState, setAgentState] = useState<string>('GREETING');
  const [sttLocale, setSttLocale] = useState<SttLocale>('hi-IN');
  const [slowMode, setSlowMode] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [textInput, setTextInput] = useState('');
  const [sending, setSending] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [micBanner, setMicBanner] = useState<string | null>(null);
  const [ttsNotice, setTtsNotice] = useState<string | null>(null);
  const [playingMsgId, setPlayingMsgId] = useState<string | null>(null);
  const [showTray, setShowTray] = useState(false);
  const [capturePrompt, setCapturePrompt] = useState<{ kind: string; instructions: string } | null>(
    null,
  );
  const [confirmedFacts, setConfirmedFacts] = useState<
    Array<{ key: string; value: string; confidence?: number }>
  >([]);
  const [optionChips, setOptionChips] = useState<Array<{ label: string; text: string }>>([]);
  const [demoPhotos, setDemoPhotos] = useState<DemoPhotoItem[]>([]);

  const recorderRef = useRef<AudioRecorder | null>(null);
  const sttRef = useRef<SttController | null>(null);
  const recordedTranscriptRef = useRef<string>('');
  const recordedConfidenceRef = useRef<number>(0.85);
  const isHoldingRef = useRef<boolean>(false);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/demo-photos')
      .then((res) => (res.ok ? (res.json() as Promise<{ photos: DemoPhotoItem[] }>) : null))
      .then((data) => {
        if (active && data?.photos) setDemoPhotos(data.photos);
      })
      .catch(() => {
        // DemoTray handles its own fallback state
      });
    return () => {
      active = false;
    };
  }, []);

  const demoPhotoMap = useMemo(() => {
    const map = new Map<string, DemoPhotoItem>();
    for (const p of demoPhotos) map.set(p.id, p);
    return map;
  }, [demoPhotos]);

  const stopPlayback = useCallback(() => {
    cancelSpeech();
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause();
      audioPlayerRef.current = null;
    }
    setPlayingMsgId(null);
  }, []);

  const startNewSession = useCallback(
    async (slug: string) => {
      stopPlayback();
      setMessages([]);
      setTextInput('');
      setLiveTranscript('');
      setCapturePrompt(null);
      setConfirmedFacts([]);
      setOptionChips([]);
      setMicBanner(null);
      setTtsNotice(null);
      setAgentState('GREETING');

      const res = await fetch('/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companySlug: slug, channel: 'whatsapp-sim' }),
      });
      if (!res.ok) return;
      const data = (await res.json()) as {
        sessionId: string;
        state: string;
        sttLocale: SttLocale;
      };
      setSessionId(data.sessionId);
      setAgentState(data.state);
      setSttLocale(data.sttLocale);
    },
    [stopPlayback],
  );

  useEffect(() => {
    void startNewSession(activeCompanySlug);
  }, [activeCompanySlug, startNewSession]);

  useEffect(() => {
    return () => {
      stopPlayback();
      sttRef.current?.stop();
    };
  }, [stopPlayback]);

  const playVoiceNote = useCallback(
    (msg: ChatMessage) => {
      if (playingMsgId === msg.id) {
        stopPlayback();
        return;
      }
      stopPlayback();
      setPlayingMsgId(msg.id);

      if (msg.audioRef) {
        const audio = new Audio(msg.audioRef);
        audioPlayerRef.current = audio;
        audio.onended = () => {
          setPlayingMsgId(null);
          audioPlayerRef.current = null;
        };
        audio.onerror = () => {
          setPlayingMsgId(null);
          audioPlayerRef.current = null;
        };
        void audio.play().catch(() => setPlayingMsgId(null));
        return;
      }

      speakText({
        text: msg.ttsText ?? msg.text,
        lang: msg.lang ?? 'en',
        rate: slowMode ? 0.75 : 1.0,
        onEnd: () => setPlayingMsgId(null),
        onNotice: (n) => setTtsNotice(n),
      });
    },
    [playingMsgId, slowMode, stopPlayback],
  );

  const applyTurnUiState = useCallback((ui: TurnResponse['ui']) => {
    setAgentState(ui.state);
    setSttLocale(ui.sttLocale);
    setSlowMode(ui.slowMode);
    setCapturePrompt(ui.capture ?? null);
    setOptionChips(ui.chips ?? []);
    if (ui.confirmedFacts) setConfirmedFacts(ui.confirmedFacts);
    if (ui.capture) setShowTray(true);
  }, []);

  const sendTurn = useCallback(
    async (opts: TurnOptions) => {
      if (!sessionId) return;
      if (!opts.text?.trim() && !opts.demoPhotoId && !opts.attachments?.length) return;

      const photoMeta = opts.demoPhotoId ? demoPhotoMap.get(opts.demoPhotoId) : undefined;
      setMessages((prev) => [...prev, buildUserChatMessage(opts, photoMeta?.thumbnailUrl)]);
      setSending(true);
      setOptionChips([]);
      setShowTray(false);

      try {
        const data = await postTurnRequest(sessionId, opts);
        if (!data) return;

        applyTurnUiState(data.ui);
        const replyMsgs = mapReplyMessages(data.replies);
        setMessages((prev) => [...prev, ...replyMsgs]);

        const firstReply = replyMsgs[0];
        if (firstReply) {
          setPlayingMsgId(firstReply.id);
          speakText({
            text: firstReply.ttsText ?? firstReply.text,
            lang: firstReply.lang ?? 'en',
            rate: data.ui.slowMode ? 0.75 : 1.0,
            onEnd: () => setPlayingMsgId(null),
            onNotice: (n) => setTtsNotice(n),
          });
        }
      } finally {
        setSending(false);
      }
    },
    [applyTurnUiState, demoPhotoMap, sessionId],
  );

  const handleStartHold = async () => {
    if (isHoldingRef.current || sending || !sessionId) return;
    isHoldingRef.current = true;
    setMicBanner(null);
    setLiveTranscript('');
    recordedTranscriptRef.current = '';
    recordedConfidenceRef.current = 0.85;
    stopPlayback();

    const recorder = new AudioRecorder();
    recorderRef.current = recorder;
    const micStarted = await recorder.start();
    if (!micStarted) {
      setMicBanner('Microphone unavailable or permission denied. Type or use Demo Chips below.');
    }

    const stt = new SttController({
      onInterim: (text, confidence) => {
        setLiveTranscript(text);
        recordedTranscriptRef.current = text;
        recordedConfidenceRef.current = confidence;
      },
      onFinal: (text, confidence) => {
        setLiveTranscript(text);
        recordedTranscriptRef.current = text;
        recordedConfidenceRef.current = confidence;
      },
      onError: (code, message) => {
        if (code === 'not-allowed' || code === 'unsupported') setMicBanner(message);
      },
    });
    sttRef.current = stt;
    stt.start(sttLocale);
    setIsRecording(true);
  };

  const handleStopHold = async () => {
    if (!isHoldingRef.current) return;
    isHoldingRef.current = false;
    setIsRecording(false);

    sttRef.current?.stop();
    const recorded = await recorderRef.current?.stop();
    const transcript = recordedTranscriptRef.current.trim();
    setLiveTranscript('');

    if (transcript) {
      await sendTurn({
        text: transcript,
        audioRef: recorded?.blobUrl,
        confidence: recordedConfidenceRef.current,
      });
    } else if (recorded?.blobUrl) {
      setMicBanner('Recorded audio clip, but no speech was detected. Try typing or Demo Chips.');
    }
  };

  const handleFileAttach = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        void sendTurn({
          text: `Attached ${file.name}`,
          imageUrl: file.type.startsWith('image/') ? reader.result : undefined,
          attachments: [file.name],
        });
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="grid min-h-[calc(100vh-3.5rem)] grid-cols-1 lg:h-screen lg:grid-cols-[1fr_430px] lg:overflow-hidden"
    >
      <section aria-labelledby="whatsapp-sim-heading" className="flex min-h-0 flex-col bg-white">
        <WhatsAppWorkspaceHeader
          companyName={companyName}
          sending={sending}
          agentState={agentState}
          onNewChat={() => void startNewSession(activeCompanySlug)}
        />

        <WhatsAppBanners
          micBanner={micBanner}
          ttsNotice={ttsNotice}
          onDismissMicBanner={() => setMicBanner(null)}
        />

        <WhatsAppThread
          messages={messages}
          sending={sending}
          playingMsgId={playingMsgId}
          onPlayVoiceNote={playVoiceNote}
        />

        <WhatsAppComposer
          sessionId={sessionId}
          sending={sending}
          isRecording={isRecording}
          liveTranscript={liveTranscript}
          textInput={textInput}
          showTray={showTray}
          captureHighlighted={Boolean(capturePrompt)}
          optionChips={optionChips}
          onTextInputChange={setTextInput}
          onSubmitText={(e) => {
            e.preventDefault();
            const value = textInput.trim();
            if (!value || sending) return;
            setTextInput('');
            void sendTurn({ text: value });
          }}
          onToggleTray={() => setShowTray((v) => !v)}
          onSelectDemoPhoto={(demoId) => void sendTurn({ demoPhotoId: demoId })}
          onUploadImage={(imageBase64) =>
            void sendTurn({
              text: 'Uploaded photo',
              imageUrl: imageBase64,
              attachments: ['uploaded-photo'],
            })
          }
          onFileAttach={handleFileAttach}
          onStartHold={() => void handleStartHold()}
          onStopHold={() => void handleStopHold()}
          onSelectChip={(text) => void sendTurn({ text })}
        />

        <DemoChips
          agentState={agentState}
          disabled={sending || !sessionId}
          onSendText={(text, confidence) => void sendTurn({ text, confidence })}
          onSendPhoto={(demoPhotoId) => void sendTurn({ demoPhotoId })}
        />
      </section>

      <GlassBox sessionId={sessionId} agentState={agentState} confirmedFacts={confirmedFacts} />
    </main>
  );
}
