import type { TraceEventItem } from './NarrationBar';

interface TimelineProps {
  events: TraceEventItem[];
  selectedEventId: string | null;
  onSelectEvent: (event: TraceEventItem) => void;
  presenterMode: boolean;
}

const TYPE_STYLES: Record<TraceEventItem['type'], { row: string; badge: string; label: string }> = {
  heard: {
    row: 'border-blue-200 bg-blue-50/70 text-slate-900',
    badge: 'bg-blue-100 text-blue-900',
    label: 'heard',
  },
  thought: {
    row: 'border-slate-200 bg-slate-50 text-slate-800',
    badge: 'bg-slate-200 text-slate-800',
    label: 'thought',
  },
  tool: {
    row: 'border-purple-200 bg-purple-50/70 text-slate-900',
    badge: 'bg-purple-100 text-purple-900',
    label: 'tool',
  },
  rule: {
    row: 'border-amber-200 bg-amber-50/80 text-slate-900',
    badge: 'bg-amber-100 text-amber-900',
    label: 'rule',
  },
  said: {
    row: 'border-emerald-200 bg-emerald-50/70 text-slate-900',
    badge: 'bg-emerald-100 text-emerald-900',
    label: 'said',
  },
  error: {
    row: 'border-red-200 bg-red-50/80 text-red-950',
    badge: 'bg-red-100 text-red-900',
    label: 'error',
  },
  handoff: {
    row: 'border-slate-800 bg-slate-900 text-white',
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
      <div className="p-4 text-center text-xs text-slate-500">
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
              onClick={() => onSelectEvent(evt)}
              className={`w-full rounded-lg border p-2.5 text-left transition-colors ${style.row} ${
                isSelected ? 'ring-2 ring-teal-600 ring-offset-1' : 'hover:brightness-98'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded px-1.5 py-0.5 font-mono text-[11px] font-semibold uppercase ${style.badge}`}
                  >
                    {style.label}
                  </span>
                  <span className={`font-semibold ${presenterMode ? 'text-sm' : 'text-xs'}`}>
                    {evt.name}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  {evt.kbRef && (
                    <span className="rounded bg-white/90 px-1.5 py-0.5 font-mono text-[11px] font-medium text-teal-800 border border-teal-200">
                      {evt.kbRef}
                    </span>
                  )}
                  {typeof evt.confidence === 'number' && (
                    <span
                      className={`font-mono text-[11px] ${
                        isHandoff ? 'text-slate-300' : 'text-slate-500'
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
                  } ${isHandoff ? 'text-slate-200' : 'text-slate-700'}`}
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
