import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCheck,
  ImagePlus,
  MessageCircle,
  Mic,
  Paperclip,
  Pause,
  Play,
  RotateCcw,
  Send,
  Volume2,
  X,
} from 'lucide-react';
import { DemoChips } from '../components/DemoChips';
import { DemoTray, type DemoPhotoItem } from '../components/DemoTray';
import { GlassBox } from '../components/GlassBox/GlassBox';
import { useAppStore } from '../store/appStore';
import { AudioRecorder } from '../voice/recorder';
import { SttController, type SttLocale } from '../voice/stt';
import { cancelSpeech, speakText, type TtsLang } from '../voice/tts';

interface ChatMessage {
  id: string;
  sender: 'user' | 'agent';
  text: string;
  timestamp: string;
  lang?: TtsLang;
  ttsText?: string;
  audioRef?: string;
  imageUrl?: string;
  demoPhotoId?: string;
  kbCardIds?: string[];
  delivered?: boolean;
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
    slowMode: boolean;
    caseId?: string;
  };
}

const WAVEFORM_BARS = [35, 65, 90, 50, 80, 45, 95, 60, 75, 40, 85, 55, 70, 45, 60, 35];

function formatClock(date = new Date()): string {
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
}

function estimateDurationLabel(text: string): string {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const sec = Math.max(2, Math.round(words * 0.45));
  return `0:${String(sec).padStart(2, '0')}`;
}

/**
 * WhatsApp Simulator screen with phone-frame chat, hold-to-record voice notes,
 * photo/clip attachments, voice-note TTS replies, and docked Glass Box.
 */
export function WhatsApp() {
  const { companies, activeCompanySlug } = useAppStore();
  const activeCompany = useMemo(
    () => companies.find((c) => c.slug === activeCompanySlug),
    [companies, activeCompanySlug],
  );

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
  const [optionChips, setOptionChips] = useState<Array<{ label: string; text: string }>>([]);
  const [demoPhotos, setDemoPhotos] = useState<DemoPhotoItem[]>([]);

  const recorderRef = useRef<AudioRecorder | null>(null);
  const sttRef = useRef<SttController | null>(null);
  const recordedTranscriptRef = useRef<string>('');
  const recordedConfidenceRef = useRef<number>(0.85);
  const isHoldingRef = useRef<boolean>(false);
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chatEndRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/demo-photos')
      .then((res) => (res.ok ? (res.json() as Promise<{ photos: DemoPhotoItem[] }>) : null))
      .then((data) => {
        if (active && data?.photos) {
          setDemoPhotos(data.photos);
        }
      })
      .catch(() => {
        // DemoTray handles its own error state if needed
      });
    return () => {
      active = false;
    };
  }, []);

  const demoPhotoMap = useMemo(() => {
    const map = new Map<string, DemoPhotoItem>();
    for (const p of demoPhotos) {
      map.set(p.id, p);
    }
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
      setOptionChips([]);
      setMicBanner(null);
      setTtsNotice(null);
      setAgentState('GREETING');

      const res = await fetch('/api/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companySlug: slug, channel: 'whatsapp-sim' }),
      });
      if (res.ok) {
        const data = (await res.json()) as {
          sessionId: string;
          state: string;
          sttLocale: SttLocale;
        };
        setSessionId(data.sessionId);
        setAgentState(data.state);
        setSttLocale(data.sttLocale);
      }
    },
    [stopPlayback],
  );

  useEffect(() => {
    void startNewSession(activeCompanySlug);
  }, [activeCompanySlug, startNewSession]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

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
        void audio.play().catch(() => {
          setPlayingMsgId(null);
        });
        return;
      }

      const textToSpeak = msg.ttsText ?? msg.text;
      speakText({
        text: textToSpeak,
        lang: msg.lang ?? 'en',
        rate: slowMode ? 0.75 : 1.0,
        onEnd: () => setPlayingMsgId(null),
        onNotice: (n) => setTtsNotice(n),
      });
    },
    [playingMsgId, slowMode, stopPlayback],
  );

  const sendTurn = useCallback(
    async (opts: {
      text?: string;
      audioRef?: string;
      demoPhotoId?: string;
      imageUrl?: string;
      attachments?: string[];
      confidence?: number;
    }) => {
      if (!sessionId) return;
      const cleanText = opts.text?.trim();
      if (!cleanText && !opts.demoPhotoId && (!opts.attachments || opts.attachments.length === 0)) {
        return;
      }

      const photoMeta = opts.demoPhotoId ? demoPhotoMap.get(opts.demoPhotoId) : undefined;
      const previewUrl = opts.imageUrl ?? photoMeta?.thumbnailUrl;

      const userMsg: ChatMessage = {
        id: `wa_u_${Date.now()}_${Math.random()}`,
        sender: 'user',
        text:
          cleanText || (opts.demoPhotoId ? `Sent photo: ${opts.demoPhotoId}` : 'Sent attachment'),
        timestamp: formatClock(),
        audioRef: opts.audioRef,
        imageUrl: previewUrl,
        demoPhotoId: opts.demoPhotoId,
        delivered: true,
      };

      setMessages((prev) => [...prev, userMsg]);
      setSending(true);
      setOptionChips([]);
      setShowTray(false);

      try {
        const res = await fetch('/api/turn', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            sessionId,
            text: cleanText,
            audioRef: opts.audioRef,
            demoPhotoId: opts.demoPhotoId,
            attachments: opts.attachments ?? (opts.demoPhotoId ? [opts.demoPhotoId] : undefined),
            confidence: opts.confidence,
          }),
        });

        if (!res.ok) return;
        const data = (await res.json()) as TurnResponse;

        setAgentState(data.ui.state);
        setSttLocale(data.ui.sttLocale);
        setSlowMode(data.ui.slowMode);
        setCapturePrompt(data.ui.capture ?? null);
        setOptionChips(data.ui.chips ?? []);
        if (data.ui.capture) {
          setShowTray(true);
        }

        const replyMsgs: ChatMessage[] = data.replies.map((r, idx) => ({
          id: `wa_a_${Date.now()}_${idx}_${Math.random()}`,
          sender: 'agent',
          text: r.display,
          ttsText: r.tts,
          lang: r.lang,
          kbCardIds: r.kbCardIds,
          timestamp: formatClock(),
        }));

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
    [demoPhotoMap, sessionId],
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
        if (code === 'not-allowed' || code === 'unsupported') {
          setMicBanner(message);
        }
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
      setMicBanner(
        'Recorded audio clip, but no speech transcript was detected. Try typing or Demo Chips.',
      );
    }
  };

  const handleSubmitText = (e: React.FormEvent) => {
    e.preventDefault();
    const value = textInput.trim();
    if (!value || sending) return;
    setTextInput('');
    void sendTurn({ text: value });
  };

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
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
    e.target.value = '';
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-5">
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-[1fr_430px]">
        {/* Left column: Phone frame + DemoChips */}
        <section aria-label="WhatsApp Simulator" className="flex flex-col items-center gap-4">
          <div className="flex h-[680px] w-full max-w-md flex-col overflow-hidden rounded-[2rem] border-4 border-slate-800 bg-stone-100 shadow-sm">
            {/* WhatsApp Header */}
            <header className="bg-teal-800 px-4 py-3 text-white">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-600 text-sm font-bold text-white">
                    {(activeCompany?.name ?? 'N').slice(0, 1)}
                  </div>
                  <div>
                    <h1 className="text-sm font-semibold leading-tight text-white">
                      {activeCompany?.name ?? 'NetBridge Broadband'}
                    </h1>
                    <p className="text-xs text-teal-100">{sending ? 'typing…' : 'online'}</p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void startNewSession(activeCompanySlug)}
                  className="inline-flex items-center gap-1 rounded-lg border border-teal-600 bg-teal-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-teal-600"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  New Chat
                </button>
              </div>

              <div className="mt-2 rounded-md bg-teal-900/70 px-2.5 py-1 text-[11px] font-medium text-teal-50">
                Simulator · adapter ready for WhatsApp Business API
              </div>
            </header>

            {/* Notices */}
            {micBanner && (
              <div
                role="alert"
                className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-950"
              >
                <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
                <span className="flex-1">{micBanner}</span>
                <button
                  type="button"
                  aria-label="Dismiss alert"
                  onClick={() => setMicBanner(null)}
                  className="text-amber-800 hover:text-amber-950"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {ttsNotice && (
              <div className="flex items-center gap-2 border-b border-slate-200 bg-slate-100 px-3 py-1.5 text-[11px] text-slate-700">
                <Volume2 className="h-3.5 w-3.5 shrink-0 text-slate-600" aria-hidden="true" />
                <span>{ttsNotice}</span>
              </div>
            )}

            {/* Message Thread */}
            <div className="flex-1 space-y-2.5 overflow-y-auto px-3 py-3">
              {messages.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center px-6 text-center">
                  <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-teal-100 text-teal-800">
                    <MessageCircle className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p className="text-xs font-medium text-slate-700">
                    Hold the mic to send a voice note, attach a router photo, or type below.
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isUser = msg.sender === 'user';
                  const isPlaying = playingMsgId === msg.id;

                  return (
                    <div
                      key={msg.id}
                      className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
                    >
                      <div
                        className={`max-w-[85%] rounded-2xl px-3 py-2 text-sm shadow-2xs ${
                          isUser
                            ? 'rounded-br-xs border border-emerald-200 bg-emerald-100 text-slate-900'
                            : 'rounded-bl-xs border border-slate-200 bg-white text-slate-900'
                        }`}
                      >
                        {msg.imageUrl && (
                          <div className="mb-2 overflow-hidden rounded-lg border border-slate-200 bg-slate-900">
                            <img
                              src={msg.imageUrl}
                              alt={msg.demoPhotoId ?? 'Attached photo'}
                              className="max-h-40 w-full object-contain"
                            />
                          </div>
                        )}

                        {/* Voice-note waveform bubble for agent replies (and recorded user voice notes) */}
                        {(!isUser || msg.audioRef) && (
                          <div className="mb-1.5 flex items-center gap-2 rounded-xl bg-slate-100 px-2.5 py-1.5">
                            <button
                              type="button"
                              onClick={() => playVoiceNote(msg)}
                              aria-label={isPlaying ? 'Pause voice note' : 'Play voice note'}
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-teal-700 text-white hover:bg-teal-800"
                            >
                              {isPlaying ? (
                                <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <Play className="h-3.5 w-3.5 translate-x-0.5" aria-hidden="true" />
                              )}
                            </button>

                            <div className="flex flex-1 items-center gap-0.5" aria-hidden="true">
                              {WAVEFORM_BARS.map((height, idx) => (
                                <span
                                  key={idx}
                                  style={{ height: `${Math.round(height * 0.22)}px` }}
                                  className={`w-1 rounded-full ${
                                    isPlaying ? 'bg-teal-700' : 'bg-slate-400'
                                  }`}
                                />
                              ))}
                            </div>

                            <span className="font-mono text-[11px] text-slate-600">
                              {estimateDurationLabel(msg.ttsText ?? msg.text)}
                            </span>
                          </div>
                        )}

                        <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-slate-900">
                          {msg.text}
                        </p>

                        <div className="mt-1 flex items-center justify-end gap-1 text-[10px] text-slate-500">
                          {msg.kbCardIds && msg.kbCardIds.length > 0 && (
                            <span className="mr-auto rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] text-slate-700">
                              {msg.kbCardIds.join(', ')}
                            </span>
                          )}
                          <span>{msg.timestamp}</span>
                          {isUser && msg.delivered && (
                            <CheckCheck
                              className="h-3.5 w-3.5 text-sky-600"
                              aria-label="Delivered"
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}

              {sending && (
                <div className="flex justify-start">
                  <div className="rounded-2xl rounded-bl-xs border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600">
                    typing…
                  </div>
                </div>
              )}

              <div ref={chatEndRef} />
            </div>

            {/* Option quick-reply chips */}
            {optionChips.length > 0 && (
              <div className="flex flex-wrap gap-1.5 border-t border-slate-200 bg-white px-3 py-2">
                {optionChips.map((chip) => (
                  <button
                    key={chip.label}
                    type="button"
                    disabled={sending}
                    onClick={() => void sendTurn({ text: chip.text })}
                    className="rounded-full border border-teal-300 bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-900 hover:bg-teal-100"
                  >
                    {chip.label}
                  </button>
                ))}
              </div>
            )}

            {/* Collapsible DemoTray */}
            {showTray && (
              <div className="border-t border-slate-200 bg-slate-50 p-2">
                <DemoTray
                  highlighted={Boolean(capturePrompt)}
                  onSelectDemoPhoto={(demoId) => void sendTurn({ demoPhotoId: demoId })}
                  onUploadImage={(imageBase64) =>
                    void sendTurn({
                      text: 'Uploaded photo',
                      imageUrl: imageBase64,
                      attachments: ['uploaded-photo'],
                    })
                  }
                />
              </div>
            )}

            {/* Live recording banner */}
            {isRecording && (
              <div className="flex items-center justify-between border-t border-red-200 bg-red-50 px-3 py-1.5 text-xs text-red-900">
                <span className="font-medium">
                  Recording voice note… {liveTranscript ? `"${liveTranscript}"` : 'speak now'}
                </span>
                <span className="font-mono text-[11px]">Release to send</span>
              </div>
            )}

            {/* Composer */}
            <form
              onSubmit={handleSubmitText}
              className="flex items-center gap-1.5 border-t border-slate-200 bg-white px-2.5 py-2"
            >
              <button
                type="button"
                onClick={() => setShowTray((v) => !v)}
                aria-label="Toggle demo photo tray"
                aria-pressed={showTray}
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border text-slate-700 ${
                  showTray
                    ? 'border-teal-700 bg-teal-50 text-teal-800'
                    : 'border-slate-200 bg-slate-50 hover:bg-slate-100'
                }`}
              >
                <ImagePlus className="h-4 w-4" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach photo or video"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
              >
                <Paperclip className="h-4 w-4" aria-hidden="true" />
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*,video/*"
                onChange={handleFileAttach}
                className="sr-only"
              />

              <input
                type="text"
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Type a message…"
                aria-label="WhatsApp message input"
                className="min-w-0 flex-1 rounded-full border border-slate-300 bg-slate-50 px-3.5 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:bg-white focus:outline-none"
              />

              {textInput.trim() ? (
                <button
                  type="submit"
                  disabled={sending || !sessionId}
                  aria-label="Send message"
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-700 text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={sending || !sessionId}
                  onPointerDown={() => void handleStartHold()}
                  onPointerUp={() => void handleStopHold()}
                  onPointerLeave={() => {
                    if (isHoldingRef.current) void handleStopHold();
                  }}
                  onPointerCancel={() => void handleStopHold()}
                  onKeyDown={(e) => {
                    if (e.key === ' ' || e.key === 'Enter') {
                      e.preventDefault();
                      if (isHoldingRef.current) {
                        void handleStopHold();
                      } else {
                        void handleStartHold();
                      }
                    }
                  }}
                  aria-label="Hold to record voice note"
                  aria-pressed={isRecording}
                  className={`flex h-9 w-9 shrink-0 select-none items-center justify-center rounded-full transition-colors disabled:opacity-50 ${
                    isRecording
                      ? 'bg-red-600 text-white'
                      : 'bg-teal-700 text-white hover:bg-teal-800'
                  }`}
                >
                  <Mic className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </form>
          </div>

          <div className="w-full max-w-md">
            <DemoChips
              agentState={agentState}
              disabled={sending || !sessionId}
              onSendText={(text, confidence) => void sendTurn({ text, confidence })}
              onSendPhoto={(demoPhotoId) => void sendTurn({ demoPhotoId })}
            />
          </div>
        </section>

        {/* Right column: Docked Glass Box */}
        <GlassBox sessionId={sessionId} agentState={agentState} />
      </div>
    </main>
  );
}
