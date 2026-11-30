import { Languages, PhoneCall, RotateCcw } from 'lucide-react';
import type { SttLocale } from '../../voice/stt';
import type { TtsLang } from '../../voice/tts';

interface CallHeaderProps {
  companyName: string;
  companyDomain: string;
  elapsedSeconds: number;
  agentState: string;
  lang: TtsLang;
  sttLocale: SttLocale;
  onLanguageOverride: (lang: TtsLang) => void;
  onNewCall: () => void;
}

function formatTimer(seconds: number): string {
  const m = String(Math.floor(seconds / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return `${m}:${s}`;
}

/**
 * Flush workspace top bar for the Voice Call stage combining identity, language controls, timer, and reset.
 */
export function CallHeader({
  companyName,
  companyDomain,
  elapsedSeconds,
  agentState,
  lang,
  sttLocale,
  onLanguageOverride,
  onNewCall,
}: CallHeaderProps) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-white px-5 py-3.5">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-white">
          <PhoneCall className="h-4.5 w-4.5" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-balance text-base font-bold tracking-[-0.01em] text-[var(--ink-primary)]">
              {companyName}
            </h1>
            <span className="rounded-md border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] px-2 py-0.5 font-mono text-[11px] font-semibold text-[var(--accent-primary-hover)]">
              {agentState}
            </span>
          </div>
          <p className="text-xs font-medium text-[var(--ink-secondary)]">
            {companyDomain} · Live Voice Channel
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink-secondary)] focus-within:ring-2 focus-within:ring-[var(--accent-primary)]">
          <Languages className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
          <span className="sr-only">Response language</span>
          <select
            aria-label="Response language"
            value={lang}
            onChange={(e) => onLanguageOverride(e.target.value as TtsLang)}
            className="cursor-pointer bg-transparent font-semibold text-[var(--ink-primary)] focus:outline-none"
          >
            <option value="hinglish">Hinglish</option>
            <option value="hi">Hindi (हिन्दी)</option>
            <option value="mr">Marathi (मराठी)</option>
            <option value="en">English</option>
          </select>
        </label>

        <span
          title="Active Web Speech STT recognition locale"
          className="hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 font-mono text-[11px] font-medium text-[var(--ink-secondary)] sm:inline-flex"
        >
          STT: {sttLocale}
        </span>

        <span
          aria-label={`Call duration ${formatTimer(elapsedSeconds)}`}
          className="rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 font-mono text-xs font-semibold tabular-nums text-[var(--ink-primary)]"
        >
          {formatTimer(elapsedSeconds)}
        </span>

        <button
          type="button"
          onClick={onNewCall}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
        >
          <RotateCcw className="h-3.5 w-3.5 text-[var(--ink-secondary)]" aria-hidden="true" />
          New Call
        </button>
      </div>
    </header>
  );
}
