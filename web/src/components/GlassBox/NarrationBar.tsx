import { ShieldAlert, Sparkles } from 'lucide-react';

export interface TraceEventItem {
  id: string;
  sessionId: string;
  tMs: number;
  type: 'heard' | 'thought' | 'tool' | 'said' | 'rule' | 'error' | 'handoff';
  name: string;
  input?: string;
  output?: string;
  kbCardId?: string;
  kbRef?: string;
  confidence?: number;
  narration?: { en: string; hi?: string; mr?: string };
  at: string;
}

interface NarrationBarProps {
  narration: string;
  agentState: string;
  lastRuleText: string | null;
  presenterMode: boolean;
}

const STATE_BADGE_COLORS: Record<string, string> = {
  SOLVED: 'border-emerald-300 bg-emerald-50 text-emerald-900',
  ESCALATED: 'border-red-300 bg-red-50 text-red-900',
  VISION_CONFIRM: 'border-violet-300 bg-violet-50 text-violet-900',
  NEED_VISUAL: 'border-amber-300 bg-amber-50 text-amber-950',
};

/**
 * Plain-language narration header with live state tag and guardrail notice.
 */
export function NarrationBar({
  narration,
  agentState,
  lastRuleText,
  presenterMode,
}: NarrationBarProps) {
  const stateClasses =
    STATE_BADGE_COLORS[agentState] ??
    'border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary-hover)]';

  return (
    <div className="space-y-2.5 border-b border-[var(--border-hairline)] bg-white px-4 py-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
            Glass Box Inspector
          </h2>
        </div>
        <span
          className={`rounded-md border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${stateClasses}`}
        >
          {agentState}
        </span>
      </div>

      <p
        aria-live="polite"
        className={`font-semibold leading-snug tracking-[-0.01em] text-[var(--ink-primary)] ${
          presenterMode ? 'text-lg' : 'text-[14px]'
        }`}
      >
        {narration || 'Waiting for conversation to begin…'}
      </p>

      {lastRuleText && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1.5 font-medium text-amber-950 ${
            presenterMode ? 'text-sm' : 'text-xs'
          }`}
        >
          <ShieldAlert className="h-3.5 w-3.5 shrink-0 text-amber-700" aria-hidden="true" />
          <span className="truncate">{lastRuleText}</span>
        </div>
      )}
    </div>
  );
}
