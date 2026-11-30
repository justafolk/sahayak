import { Send, ShieldAlert, Volume2 } from 'lucide-react';
import {
  QUICK_REPLIES,
  getQuickReplyText,
  langBadgeLabel,
  type CaseMessage,
  type CaseSummary,
} from './types';

interface CaseTranscriptComposerProps {
  selectedCase: CaseSummary;
  messages: CaseMessage[];
  replyText: string;
  busyAction: string | null;
  autoTranslationEnabled: boolean;
  onReplyTextChange: (value: string) => void;
  onSendMessage: (text: string, quickReplyId?: string) => void;
}

/**
 * Dual-language PII-masked transcript, customer audio players, and localized agent reply composer.
 */
export function CaseTranscriptComposer({
  selectedCase,
  messages,
  replyText,
  busyAction,
  autoTranslationEnabled,
  onReplyTextChange,
  onSendMessage,
}: CaseTranscriptComposerProps) {
  const audioRefs = messages.filter((m): m is CaseMessage & { audio_ref: string } =>
    Boolean(m.audio_ref),
  );

  return (
    <section aria-labelledby="transcript-heading" className="bg-white px-6 py-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2
          id="transcript-heading"
          className="text-sm font-bold tracking-[-0.01em] text-[var(--ink-primary)]"
        >
          Dual-Language Transcript (PII Masked)
        </h2>
        <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-xs font-semibold text-[var(--ink-secondary)]">
          <ShieldAlert className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
          Original + English
        </span>
      </div>

      {audioRefs.length > 0 && (
        <div className="mt-3 space-y-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)]">
            <Volume2 className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            Original Customer Audio
          </p>
          {audioRefs.map((m, idx) => (
            <audio
              key={m.id}
              controls
              aria-label={`Customer audio clip ${idx + 1}`}
              src={m.audio_ref}
              className="h-9 w-full"
            >
              <track kind="captions" label="Transcript shown below" />
            </audio>
          ))}
        </div>
      )}

      <div
        role="log"
        aria-live="polite"
        aria-label="Case conversation transcript"
        className="mt-3 max-h-80 space-y-2.5 overflow-y-auto overscroll-contain pr-1"
      >
        {messages.map((m) => {
          const showTranslation =
            m.translation_en && m.translation_en.trim() !== m.text_masked.trim();
          return (
            <div
              key={m.id}
              className={`rounded-lg border p-3 ${
                m.sender === 'human'
                  ? 'border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)]'
                  : m.sender === 'agent'
                    ? 'border-[var(--border-hairline)] bg-[var(--bg-subtle)]'
                    : 'border-[var(--border-hairline)] bg-white'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ink-primary)]">
                  {m.sender === 'human'
                    ? 'Human Agent'
                    : m.sender === 'agent'
                      ? 'Sahayak AI'
                      : 'Customer'}
                </span>
                <div className="flex items-center gap-2 text-[var(--ink-secondary)]">
                  <span className="rounded-md border border-[var(--border-hairline)] bg-white px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase text-[var(--ink-primary)]">
                    {m.lang}
                  </span>
                  <span className="font-mono tabular-nums">
                    {new Date(m.at).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </span>
                </div>
              </div>
              <p className="mt-1 text-sm text-[var(--ink-primary)]">{m.text_masked}</p>
              {showTranslation && (
                <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                  <span className="font-semibold">EN: </span>
                  {m.translation_en}
                </p>
              )}
            </div>
          );
        })}
      </div>

      <div className="mt-5 border-t border-[var(--border-hairline)] pt-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
            Quick Replies ({langBadgeLabel(selectedCase.lang)})
          </h3>
          {!autoTranslationEnabled && (
            <span className="inline-flex items-center gap-1 rounded-md border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-950">
              Key not set. Add OPENROUTER_API_KEY to enable auto-translate.
            </span>
          )}
        </div>

        <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
          {QUICK_REPLIES.map((qr) => {
            const localized = getQuickReplyText(qr, selectedCase.lang);
            return (
              <button
                key={qr.id}
                type="button"
                disabled={busyAction !== null}
                onClick={() => onSendMessage(localized, qr.id)}
                className="flex flex-col items-start rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-left transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--accent-primary-soft)] disabled:opacity-50"
              >
                <span className="text-xs font-semibold text-[var(--ink-primary)]">{qr.label}</span>
                <span className="line-clamp-1 text-[11px] text-[var(--ink-secondary)]">
                  {localized}
                </span>
              </button>
            );
          })}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSendMessage(replyText);
          }}
          className="mt-3 flex gap-2"
        >
          <label htmlFor="console-reply-input" className="sr-only">
            Reply to customer
          </label>
          <input
            id="console-reply-input"
            type="text"
            autoComplete="off"
            value={replyText}
            onChange={(e) => onReplyTextChange(e.target.value)}
            placeholder={
              autoTranslationEnabled
                ? `Reply to customer (auto-translated to ${langBadgeLabel(selectedCase.lang)})…`
                : 'Type a message (sent as typed without auto-translation)…'
            }
            className="min-w-0 flex-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-2 text-sm text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:bg-white"
          />
          <button
            type="submit"
            disabled={busyAction !== null || !replyText.trim()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            Send
          </button>
        </form>
      </div>
    </section>
  );
}
