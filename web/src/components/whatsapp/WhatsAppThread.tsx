import { useEffect, useRef } from 'react';
import { CheckCheck, MessageCircle, Pause, Play } from 'lucide-react';
import type { TtsLang } from '../../voice/tts';

export interface ChatMessage {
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

interface WhatsAppThreadProps {
  messages: ChatMessage[];
  sending: boolean;
  playingMsgId: string | null;
  onPlayVoiceNote: (msg: ChatMessage) => void;
}

const WAVEFORM_BARS = [35, 65, 90, 50, 80, 45, 95, 60, 75, 40, 85, 55, 70, 45, 60, 35];

function estimateDurationLabel(text: string): string {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  const sec = Math.max(2, Math.round(words * 0.45));
  return `0:${String(sec).padStart(2, '0')}`;
}

/**
 * Scrollable WhatsApp conversation canvas with voice-note playback and delivery ticks.
 */
export function WhatsAppThread({
  messages,
  sending,
  playingMsgId,
  onPlayVoiceNote,
}: WhatsAppThreadProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [messages, sending]);

  return (
    <div
      ref={containerRef}
      role="log"
      aria-live="polite"
      aria-label="WhatsApp conversation thread"
      className="min-h-[260px] flex-1 space-y-3 overflow-y-auto overscroll-contain bg-[#ECECE7] px-5 py-5"
    >
      {messages.length === 0 ? (
        <div className="flex h-full min-h-[220px] flex-col items-center justify-center px-6 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-700">
            <MessageCircle className="h-5 w-5" aria-hidden="true" />
          </div>
          <p className="text-sm font-semibold text-[var(--ink-primary)]">WhatsApp channel ready</p>
          <p className="mt-1 max-w-sm text-xs text-[var(--ink-secondary)]">
            Hold the microphone to send a voice note, attach a device snapshot, or type below.
          </p>
        </div>
      ) : (
        messages.map((msg) => {
          const isUser = msg.sender === 'user';
          const isPlaying = playingMsgId === msg.id;
          const duration = estimateDurationLabel(msg.ttsText ?? msg.text);

          return (
            <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
              <div
                className={`max-w-[82%] rounded-xl px-4 py-2.5 text-sm shadow-2xs ${
                  isUser
                    ? 'border border-emerald-200 bg-[#DCFCE7] text-[var(--ink-primary)]'
                    : 'border border-[var(--border-hairline)] bg-white text-[var(--ink-primary)]'
                }`}
              >
                <span className="sr-only">{isUser ? 'Customer:' : 'Sahayak:'}</span>

                {msg.imageUrl && (
                  <div className="mb-2 overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-rail)]">
                    <img
                      src={msg.imageUrl}
                      alt={
                        msg.demoPhotoId
                          ? `Device attachment ${msg.demoPhotoId.replaceAll('_', ' ')}`
                          : 'Customer device attachment'
                      }
                      width={320}
                      height={180}
                      className="max-h-44 w-full object-contain"
                    />
                  </div>
                )}

                {(!isUser || msg.audioRef) && (
                  <div className="mb-2 flex items-center gap-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5">
                    <button
                      type="button"
                      onClick={() => onPlayVoiceNote(msg)}
                      aria-label={`${isPlaying ? 'Pause' : 'Play'} voice note (${duration})`}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white transition-colors hover:bg-emerald-800"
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
                            isPlaying ? 'bg-emerald-700' : 'bg-slate-300'
                          }`}
                        />
                      ))}
                    </div>

                    <span className="font-mono text-[11px] tabular-nums text-[var(--ink-secondary)]">
                      {duration}
                    </span>
                  </div>
                )}

                <p className="whitespace-pre-wrap text-[13px] leading-relaxed text-[var(--ink-primary)]">
                  {msg.text}
                </p>

                <div className="mt-1.5 flex items-center justify-end gap-1.5 text-[10px] text-[var(--ink-secondary)]">
                  {msg.kbCardIds && msg.kbCardIds.length > 0 && (
                    <span className="mr-auto rounded-md border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] px-1.5 py-0.5 font-mono text-[10px] text-[var(--accent-primary)]">
                      {msg.kbCardIds.join(', ')}
                    </span>
                  )}
                  <span className="font-mono tabular-nums">{msg.timestamp}</span>
                  {isUser && msg.delivered && (
                    <CheckCheck className="h-3.5 w-3.5 text-blue-600" aria-label="Delivered" />
                  )}
                </div>
              </div>
            </div>
          );
        })
      )}

      {sending && (
        <div className="flex justify-start">
          <div className="rounded-xl border border-[var(--border-hairline)] bg-white px-3.5 py-2 text-xs font-medium text-[var(--ink-secondary)]">
            typing…
          </div>
        </div>
      )}
    </div>
  );
}
