import { useEffect, useRef } from 'react';
import { Mic } from 'lucide-react';

export interface CaptionMessage {
  id: string;
  sender: 'user' | 'agent';
  text: string;
  kbCardIds?: string[];
  interrupted?: boolean;
}

interface CaptionsTranscriptProps {
  captions: CaptionMessage[];
  interimText: string;
  optionChips: Array<{ label: string; text: string }>;
  onSelectChip: (text: string) => void;
}

/**
 * Full-height live transcript stream with speaker attribution, citations, and inline option chips.
 */
export function CaptionsTranscript({
  captions,
  interimText,
  optionChips,
  onSelectChip,
}: CaptionsTranscriptProps) {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [captions, interimText]);

  return (
    <section
      aria-label="Live Captions"
      className="flex min-h-[260px] flex-1 flex-col overflow-hidden bg-white"
    >
      <div
        ref={scrollRef}
        role="log"
        aria-live="polite"
        aria-relevant="additions text"
        className="flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-5 py-5"
      >
        {captions.length === 0 && !interimText && (
          <div className="flex h-full min-h-[220px] flex-col items-center justify-center text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
              <Mic className="h-5 w-5" aria-hidden="true" />
            </div>
            <p className="text-sm font-semibold text-[var(--ink-primary)]">
              Ready for voice or text input
            </p>
            <p className="mt-1 max-w-sm text-xs text-[var(--ink-secondary)]">
              Tap the microphone below, switch to keyboard input, or choose a demo utterance.
            </p>
          </div>
        )}

        {captions.map((msg) => {
          const isUser = msg.sender === 'user';
          return (
            <div key={msg.id} className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}>
              <span className="mb-1 px-1 text-[11px] font-semibold text-[var(--ink-secondary)]">
                {isUser ? 'Caller' : 'Sahayak AI'}
              </span>
              <div
                className={`max-w-[82%] rounded-xl px-4 py-2.5 text-sm ${
                  isUser
                    ? 'bg-[var(--bg-rail)] text-white'
                    : 'border border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]'
                }`}
              >
                <p className="leading-relaxed">{msg.text}</p>
                {msg.interrupted && (
                  <p className="mt-1 font-mono text-[11px] font-semibold text-amber-700">
                    [Interrupted by caller · Barge-in]
                  </p>
                )}
                {msg.kbCardIds && msg.kbCardIds.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {msg.kbCardIds.map((id) => (
                      <span
                        key={id}
                        className="rounded-md border border-[var(--accent-primary-border)] bg-white px-1.5 py-0.5 font-mono text-[11px] font-medium text-[var(--accent-primary)]"
                      >
                        {id}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          );
        })}

        {interimText && (
          <div className="flex justify-end">
            <div className="max-w-[82%] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2 text-sm italic text-[var(--ink-secondary)]">
              {interimText}
            </div>
          </div>
        )}
      </div>

      {optionChips.length > 0 && (
        <div
          aria-label="Quick responses"
          className="flex flex-wrap gap-2 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-5 py-3"
        >
          {optionChips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => onSelectChip(chip.text)}
              className="rounded-lg border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] px-3 py-1.5 text-xs font-semibold text-[var(--accent-primary-hover)] transition-colors hover:bg-blue-100"
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
