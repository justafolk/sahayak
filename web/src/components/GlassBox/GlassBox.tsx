import { useEffect, useMemo, useState } from 'react';
import { useAppStore } from '../../store/appStore';
import { NarrationBar, type TraceEventItem } from './NarrationBar';
import { SourceCard } from './SourceCard';
import { Timeline } from './Timeline';

interface GlassBoxProps {
  sessionId: string | null;
  agentState: string;
}

/**
 * Docked Glass Box panel subscribing to live SSE trace events for the active session.
 */
export function GlassBox({ sessionId, agentState }: GlassBoxProps) {
  const presenterMode = useAppStore((s) => s.presenterMode);
  const [events, setEvents] = useState<TraceEventItem[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [selectedKbCardId, setSelectedKbCardId] = useState<string | null>(null);

  useEffect(() => {
    setEvents([]);
    setSelectedEventId(null);
    setSelectedKbCardId(null);

    if (!sessionId) return;

    const es = new EventSource(`/api/trace/stream?sessionId=${encodeURIComponent(sessionId)}`);
    es.addEventListener('trace', (msg) => {
      try {
        const evt = JSON.parse((msg as MessageEvent<string>).data) as TraceEventItem;
        setEvents((prev) => {
          if (prev.some((p) => p.id === evt.id)) return prev;
          return [...prev, evt];
        });
        if (evt.kbCardId) {
          setSelectedKbCardId(evt.kbCardId);
        }
      } catch {
        // ignore malformed event
      }
    });

    return () => {
      es.close();
    };
  }, [sessionId]);

  const latestNarration = useMemo(() => {
    for (let i = events.length - 1; i >= 0; i -= 1) {
      const n = events[i]?.narration?.en;
      if (n) return n;
    }
    return '';
  }, [events]);

  const latestRuleText = useMemo(() => {
    for (let i = events.length - 1; i >= 0; i -= 1) {
      const evt = events[i];
      if (evt?.type === 'rule') {
        return evt.narration?.en ?? evt.output ?? evt.name;
      }
    }
    return null;
  }, [events]);

  const handleSelectEvent = (evt: TraceEventItem) => {
    setSelectedEventId(evt.id);
    if (evt.kbCardId) {
      setSelectedKbCardId(evt.kbCardId);
    }
  };

  return (
    <aside
      aria-label="Sahayak Glass Box"
      className="flex h-full max-h-[calc(100vh-8rem)] flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs"
    >
      <NarrationBar
        narration={latestNarration}
        agentState={agentState}
        lastRuleText={latestRuleText}
        presenterMode={presenterMode}
      />

      <SourceCard kbCardId={selectedKbCardId} presenterMode={presenterMode} />

      <div className="flex-1 overflow-y-auto">
        <Timeline
          events={events}
          selectedEventId={selectedEventId}
          onSelectEvent={handleSelectEvent}
          presenterMode={presenterMode}
        />
      </div>
    </aside>
  );
}
