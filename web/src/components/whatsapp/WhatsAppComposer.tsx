import { useRef } from 'react';
import { ImagePlus, Mic, Paperclip, Send } from 'lucide-react';
import { DemoTray } from '../DemoTray';

interface WhatsAppComposerProps {
  sessionId: string | null;
  sending: boolean;
  isRecording: boolean;
  liveTranscript: string;
  textInput: string;
  showTray: boolean;
  captureHighlighted: boolean;
  optionChips: Array<{ label: string; text: string }>;
  onTextInputChange: (value: string) => void;
  onSubmitText: (e: React.FormEvent) => void;
  onToggleTray: () => void;
  onSelectDemoPhoto: (demoId: string) => void;
  onUploadImage: (base64: string) => void;
  onFileAttach: (file: File) => void;
  onStartHold: () => void;
  onStopHold: () => void;
  onSelectChip: (text: string) => void;
}

/**
 * WhatsApp message composer with option chips, demo photo tray, file attach, and voice-note capture.
 */
export function WhatsAppComposer({
  sessionId,
  sending,
  isRecording,
  liveTranscript,
  textInput,
  showTray,
  captureHighlighted,
  optionChips,
  onTextInputChange,
  onSubmitText,
  onToggleTray,
  onSelectDemoPhoto,
  onUploadImage,
  onFileAttach,
  onStartHold,
  onStopHold,
  onSelectChip,
}: WhatsAppComposerProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  return (
    <div className="border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
      {optionChips.length > 0 && (
        <div
          aria-label="Quick replies"
          className="flex flex-wrap gap-1.5 border-b border-[var(--border-hairline)] bg-white px-5 py-2.5"
        >
          {optionChips.map((chip) => (
            <button
              key={chip.label}
              type="button"
              disabled={sending}
              onClick={() => onSelectChip(chip.text)}
              className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-100"
            >
              {chip.label}
            </button>
          ))}
        </div>
      )}

      {showTray && (
        <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-muted)] p-3">
          <DemoTray
            highlighted={captureHighlighted}
            onSelectDemoPhoto={onSelectDemoPhoto}
            onUploadImage={onUploadImage}
          />
        </div>
      )}

      {isRecording && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center justify-between border-b border-red-200 bg-red-50 px-5 py-2 text-xs text-red-950"
        >
          <span className="font-semibold">
            Recording voice note… {liveTranscript ? `“${liveTranscript}”` : 'speak now'}
          </span>
          <span className="font-mono text-[11px]">Release or press Space to send</span>
        </div>
      )}

      <form onSubmit={onSubmitText} className="flex items-center gap-2 px-5 py-3">
        <button
          type="button"
          onClick={onToggleTray}
          aria-label="Toggle demo photo tray"
          aria-pressed={showTray}
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-colors ${
            showTray
              ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]'
              : 'border-[var(--border-hairline)] bg-white text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)]'
          }`}
        >
          <ImagePlus className="h-4 w-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          aria-label="Attach photo or video"
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-white text-[var(--ink-secondary)] transition-colors hover:bg-[var(--bg-muted)]"
        >
          <Paperclip className="h-4 w-4" aria-hidden="true" />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          aria-label="Select photo or video file"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onFileAttach(file);
            e.target.value = '';
          }}
          className="sr-only"
        />

        <label htmlFor="whatsapp-message-input" className="sr-only">
          WhatsApp message
        </label>
        <input
          id="whatsapp-message-input"
          type="text"
          autoComplete="off"
          value={textInput}
          onChange={(e) => onTextInputChange(e.target.value)}
          placeholder="Type a message…"
          className="min-w-0 flex-1 rounded-lg border border-[var(--border-hairline)] bg-white px-3.5 py-2 text-sm text-[var(--ink-primary)] focus:border-emerald-700"
        />

        {textInput.trim() ? (
          <button
            type="submit"
            disabled={sending || !sessionId}
            aria-label="Send message"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white transition-colors hover:bg-emerald-800 disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            disabled={sending || !sessionId}
            onPointerDown={onStartHold}
            onPointerUp={onStopHold}
            onPointerLeave={() => {
              if (isRecording) onStopHold();
            }}
            onPointerCancel={onStopHold}
            onKeyDown={(e) => {
              if (e.key === ' ' || e.key === 'Enter') {
                e.preventDefault();
                if (isRecording) onStopHold();
                else onStartHold();
              }
            }}
            aria-label="Hold to record voice note, or press Space to toggle"
            aria-pressed={isRecording}
            className={`flex h-9 w-9 shrink-0 touch-none select-none items-center justify-center rounded-lg transition-colors disabled:opacity-50 ${
              isRecording
                ? 'bg-red-600 text-white ring-4 ring-red-100'
                : 'bg-emerald-700 text-white hover:bg-emerald-800'
            }`}
          >
            <Mic className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </form>
    </div>
  );
}
