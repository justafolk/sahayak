import { Camera, Headphones, Keyboard, Mic, MicOff, Send, Volume2 } from 'lucide-react';

interface VoiceControlsProps {
  isListening: boolean;
  isSpeaking: boolean;
  sending: boolean;
  slowMode: boolean;
  showTypeInput: boolean;
  typedText: string;
  captureRequested: boolean;
  onToggleMic: () => void;
  onToggleSlower: () => void;
  onToggleTypeInput: () => void;
  onOpenCamera: () => void;
  onTypedTextChange: (value: string) => void;
  onSubmitTyped: (e: React.FormEvent) => void;
}

const WAVE_BAR_SCALES = [0.45, 0.85, 1, 0.7, 0.5];

/**
 * Ergonomic bottom voice deck with mic button, live waveform, mode actions, and typed fallback.
 */
export function VoiceControls({
  isListening,
  isSpeaking,
  sending,
  slowMode,
  showTypeInput,
  typedText,
  captureRequested,
  onToggleMic,
  onToggleSlower,
  onToggleTypeInput,
  onOpenCamera,
  onTypedTextChange,
  onSubmitTyped,
}: VoiceControlsProps) {
  const statusLabel = isSpeaking
    ? 'Sahayak is speaking… speak to interrupt'
    : isListening
      ? 'Listening… speak naturally'
      : sending
        ? 'Thinking…'
        : 'Tap microphone to speak';

  return (
    <section
      aria-label="Voice and input controls"
      className="space-y-3 border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-5 py-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={onToggleMic}
            aria-label={isListening ? 'Stop microphone' : 'Start microphone'}
            aria-pressed={isListening}
            className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full transition-colors ${
              isListening
                ? 'bg-red-600 text-white ring-4 ring-red-100 hover:bg-red-700'
                : 'bg-[var(--accent-primary)] text-white hover:bg-[var(--accent-primary-hover)]'
            }`}
          >
            {isListening ? (
              <MicOff className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Mic className="h-5 w-5" aria-hidden="true" />
            )}
          </button>

          <div className="flex items-center gap-3">
            <div className="flex h-7 items-center gap-1" aria-hidden="true">
              {WAVE_BAR_SCALES.map((scale, idx) => (
                <span
                  key={idx}
                  className={`w-1 rounded-full transition-all ${
                    isListening || isSpeaking
                      ? isSpeaking
                        ? 'animate-pulse bg-[var(--accent-primary)]'
                        : 'animate-pulse bg-red-500'
                      : 'bg-[var(--border-strong)]'
                  }`}
                  style={{
                    height: isListening || isSpeaking ? `${Math.round(scale * 24)}px` : '6px',
                  }}
                />
              ))}
            </div>
            <div>
              <p
                role="status"
                aria-live="polite"
                className="text-xs font-semibold text-[var(--ink-primary)]"
              >
                {statusLabel}
              </p>
              <p className="flex items-center gap-1 text-[11px] text-[var(--ink-secondary)]">
                <Headphones className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>Headphones prevent echo during live calls</span>
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleSlower}
            aria-pressed={slowMode}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              slowMode
                ? 'border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary-hover)]'
                : 'border-[var(--border-hairline)] bg-white text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            Speak slower {slowMode ? '(0.75x)' : ''}
          </button>

          <button
            type="button"
            onClick={onToggleTypeInput}
            aria-pressed={showTypeInput}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              showTypeInput
                ? 'border-[var(--bg-rail)] bg-[var(--bg-rail)] text-white'
                : 'border-[var(--border-hairline)] bg-white text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
            Type
          </button>

          <button
            type="button"
            onClick={onOpenCamera}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
              captureRequested
                ? 'border-violet-400 bg-violet-50 text-violet-950 ring-2 ring-violet-200 hover:bg-violet-100'
                : 'border-[var(--border-hairline)] bg-white text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--ink-primary)]'
            }`}
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            {captureRequested ? 'Capture / Send Photo' : 'Send Photo'}
          </button>
        </div>
      </div>

      {showTypeInput && (
        <form onSubmit={onSubmitTyped} className="flex w-full gap-2">
          <label htmlFor="call-typed-input" className="sr-only">
            Type a message in English, Hinglish, Hindi, or Marathi
          </label>
          <input
            id="call-typed-input"
            type="text"
            autoComplete="off"
            value={typedText}
            onChange={(e) => onTypedTextChange(e.target.value)}
            placeholder="Type in English, Hinglish, Hindi, or Marathi…"
            className="min-w-0 flex-1 rounded-lg border border-[var(--border-hairline)] bg-white px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-primary)]"
          />
          <button
            type="submit"
            disabled={sending || !typedText.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            Send
          </button>
        </form>
      )}
    </section>
  );
}
