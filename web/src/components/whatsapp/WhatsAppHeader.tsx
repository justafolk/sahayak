import { AlertCircle, MessageSquare, RotateCcw, Volume2, X } from 'lucide-react';

/**
 * Flush workspace top bar for the WhatsApp Simulator surface.
 */
export function WhatsAppWorkspaceHeader({
  companyName,
  sending,
  agentState,
  onNewChat,
}: {
  companyName: string;
  sending: boolean;
  agentState: string;
  onNewChat: () => void;
}) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-white px-5 py-3.5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-700 text-white">
          <MessageSquare className="h-4.5 w-4.5" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1
              id="whatsapp-sim-heading"
              className="text-balance text-base font-bold tracking-[-0.01em] text-[var(--ink-primary)]"
            >
              {companyName} — WhatsApp Simulator
            </h1>
            <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-900">
              {agentState}
            </span>
          </div>
          <p className="text-xs font-medium text-[var(--ink-secondary)]">
            Adapter ready for WhatsApp Business API · {sending ? 'Replying…' : 'Online'}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={onNewChat}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
      >
        <RotateCcw className="h-3.5 w-3.5 text-[var(--ink-secondary)]" aria-hidden="true" />
        New Chat
      </button>
    </header>
  );
}

/**
 * Inline notices for microphone permissions and TTS voice availability.
 */
export function WhatsAppBanners({
  micBanner,
  ttsNotice,
  onDismissMicBanner,
}: {
  micBanner: string | null;
  ttsNotice: string | null;
  onDismissMicBanner: () => void;
}) {
  return (
    <>
      {micBanner && (
        <div
          role="alert"
          className="flex items-center gap-2 border-b border-amber-200 bg-amber-50 px-5 py-2 text-xs text-amber-950"
        >
          <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
          <span className="flex-1">{micBanner}</span>
          <button
            type="button"
            aria-label="Dismiss microphone notice"
            onClick={onDismissMicBanner}
            className="rounded p-0.5 text-amber-800 hover:bg-amber-100"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {ttsNotice && (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-5 py-1.5 text-[11px] text-[var(--ink-secondary)]"
        >
          <Volume2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{ttsNotice}</span>
        </div>
      )}
    </>
  );
}
