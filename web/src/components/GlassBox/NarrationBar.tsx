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
  SOLVED: 'bg-emerald-100 text-emerald-900 border-emerald-300',
  ESCALATED: 'bg-red-100 text-red-900 border-red-300',
  VISION_CONFIRM: 'bg-purple-100 text-purple-900 border-purple-300',
  NEED_VISUAL: 'bg-amber-100 text-amber-900 border-amber-300',
};

/**
 * Plain-language narration bar with live state chip and rule-applied strip.
 */
export function NarrationBar({
  narration,
  agentState,
  lastRuleText,
  presenterMode,
}: NarrationBarProps) {
  const stateClasses = STATE_BADGE_COLORS[agentState] ?? 'bg-[#E8F3F3] text-[#0D5C63] border-[#B8D9DC]';

  return (
    <div className="space-y-2.5 border-b border-[#E5E0D5] bg-[#FAF8F4] p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-[#535A63] uppercase">
          <Sparkles className="h-3.5 w-3.5 text-[#0D5C63]" aria-hidden="true" />
          <span>Glass Box</span>
        </div>
        <span
          className={`rounded-full border px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${stateClasses}`}
        >
          {agentState}
        </span>
      </div>

      <p
        className={`font-semibold leading-snug tracking-[-0.01em] text-[#15181C] ${
          presenterMode ? 'text-lg' : 'text-[15px]'
        }`}
      >
        {narration || 'Waiting for conversation to begin…'}
      </p>

      {lastRuleText && (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 font-medium text-amber-950 ${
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
