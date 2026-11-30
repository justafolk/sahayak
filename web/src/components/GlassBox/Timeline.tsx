import type { TraceEventItem } from './NarrationBar';

interface TimelineProps {
  events: TraceEventItem[];
  selectedEventId: string | null;
  onSelectEvent: (event: TraceEventItem) => void;
  presenterMode: boolean;
}

const TYPE_STYLES: Record<TraceEventItem['type'], { row: string; badge: string; label: string }> = {
  heard: {
    row: 'border-blue-200 bg-blue-50/60 text-[var(--ink-primary)]',
    badge: 'bg-blue-100 text-blue-900',
    label: 'heard',
  },
  thought: {
    row: 'border-[var(--border-hairline)] bg-white text-[var(--ink-primary)]',
    badge: 'bg-[var(--bg-muted)] text-[var(--ink-primary)]',
    label: 'thought',
  },
  tool: {
    row: 'border-violet-200 bg-violet-50/60 text-[var(--ink-primary)]',
    badge: 'bg-violet-100 text-violet-900',
    label: 'tool',
  },
  rule: {
    row: 'border-amber-200 bg-amber-50/70 text-[var(--ink-primary)]',
    badge: 'bg-amber-100 text-amber-950',
    label: 'rule',
  },
  said: {
    row: 'border-emerald-200 bg-emerald-50/60 text-[var(--ink-primary)]',
    badge: 'bg-emerald-100 text-emerald-900',
    label: 'said',
  },
  error: {
    row: 'border-red-200 bg-red-50/70 text-red-950',
    badge: 'bg-red-100 text-red-950',
    label: 'error',
  },
  handoff: {
    row: 'border-[var(--bg-rail)] bg-[var(--bg-rail)] text-white',
    badge: 'bg-slate-700 text-slate-100',
    label: 'handoff',
  },
};

/**
 * Colour-coded live trace timeline; clicking a row highlights its cited KB card.
 */
export function Timeline({ events, selectedEventId, onSelectEvent, presenterMode }: TimelineProps) {
  if (events.length === 0) {
    return (
      <div className="p-6 text-center text-xs text-[var(--ink-secondary)]">
        Trace events will stream here as soon as you speak or send a message.
      </div>
    );
  }

  return (
    <ul className="space-y-2 p-3" aria-label="Agent trace timeline">
      {events.map((evt) => {
        const style = TYPE_STYLES[evt.type] ?? TYPE_STYLES.thought;
        const isSelected = evt.id === selectedEventId;
        const isHandoff = evt.type === 'handoff';

        return (
          <li key={evt.id}>
            <button
              type="button"
              aria-pressed={isSelected}
              onClick={() => onSelectEvent(evt)}
              className={`w-full rounded-lg border p-2.5 text-left transition-colors ${style.row} ${
                isSelected
                  ? 'ring-2 ring-[var(--accent-primary)] ring-offset-1'
                  : 'hover:brightness-98'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold uppercase ${style.badge}`}
                  >
                    {style.label}
                  </span>
                  <span className={`font-semibold ${presenterMode ? 'text-sm' : 'text-xs'}`}>
                    {evt.name}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {evt.kbRef && (
                    <span className="rounded-md border border-[var(--accent-primary-border)] bg-white px-1.5 py-0.5 font-mono text-[11px] font-medium text-[var(--accent-primary)]">
                      {evt.kbRef}
                    </span>
                  )}
                  {typeof evt.confidence === 'number' && (
                    <span
                      className={`font-mono text-[11px] tabular-nums ${
                        isHandoff ? 'text-slate-300' : 'text-[var(--ink-secondary)]'
                      }`}
                    >
                      {Math.round(evt.confidence * 100)}%
                    </span>
                  )}
                </div>
              </div>

              {(evt.output || evt.input) && (
                <p
                  className={`mt-1 line-clamp-2 ${
                    presenterMode ? 'text-sm' : 'text-xs'
                  } ${isHandoff ? 'text-slate-200' : 'text-[var(--ink-secondary)]'}`}
                >
                  {evt.output ?? evt.input}
                </p>
              )}
            </button>
          </li>
        );
      })}
    </ul>
  );
}
