import { useEffect, useMemo, useState } from 'react';
import { Activity, Cpu } from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import type { DemoPhotoItem } from '../DemoTray';
import {
  DeviceTwin,
  type BoundingBoxFact,
  type DeviceLedState,
  type LedColor,
  type LedName,
} from '../DeviceTwin';
import { NarrationBar, type TraceEventItem } from './NarrationBar';
import { SourceCard } from './SourceCard';
import { Timeline } from './Timeline';

interface ConfirmedFact {
  key: string;
  value: string;
  confidence?: number;
}

interface GlassBoxProps {
  sessionId: string | null;
  agentState: string;
  confirmedFacts?: ConfirmedFact[];
}

const LED_KEYS = new Set<LedName>(['POWER', 'PON', 'LOS', 'LAN', 'WIFI', 'INTERNET']);

function parseLedColor(value: string): LedColor {
  const lower = value.toLowerCase();
  if (lower.includes('red')) return 'red';
  if (lower.includes('amber') || lower.includes('orange')) return 'amber';
  if (lower.includes('green')) return 'green';
  return 'off';
}

function buildDeviceTwinState(
  confirmedFacts: ConfirmedFact[],
  matchedPhoto: DemoPhotoItem | null,
  agentState: string,
): {
  leds: Partial<Record<LedName, DeviceLedState>>;
  facts: BoundingBoxFact[];
  photoUrl: string | null;
} {
  const sourceFacts: BoundingBoxFact[] = matchedPhoto ? matchedPhoto.result.facts : confirmedFacts;
  const leds: Partial<Record<LedName, DeviceLedState>> = {};

  for (const fact of sourceFacts) {
    const upperKey = fact.key.toUpperCase() as LedName;
    if (!LED_KEYS.has(upperKey)) continue;
    const color = parseLedColor(fact.value);
    const isConfirmed =
      confirmedFacts.some((cf) => cf.key.toUpperCase() === upperKey) ||
      (agentState !== 'VISION_CONFIRM' && agentState !== 'NEED_VISUAL');
    leds[upperKey] = {
      color,
      blinking: fact.value.toLowerCase().includes('blink'),
      status: color === 'off' ? 'off' : isConfirmed ? 'confirmed' : 'pending',
    };
  }

  for (const cf of confirmedFacts) {
    const upperKey = cf.key.toUpperCase() as LedName;
    if (!LED_KEYS.has(upperKey)) continue;
    const color = parseLedColor(cf.value);
    leds[upperKey] = {
      color,
      blinking: cf.value.toLowerCase().includes('blink'),
      status: color === 'off' ? 'off' : 'confirmed',
    };
  }

  return {
    leds,
    facts: sourceFacts,
    photoUrl: matchedPhoto?.thumbnailUrl ?? null,
  };
}

/**
 * Full-height Glass Box inspector subscribing to live SSE trace events, cited KB source, and Device Twin.
 */
export function GlassBox({ sessionId, agentState, confirmedFacts = [] }: GlassBoxProps) {
  const presenterMode = useAppStore((s) => s.presenterMode);
  const [events, setEvents] = useState<TraceEventItem[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [selectedKbCardId, setSelectedKbCardId] = useState<string | null>(null);
  const [activePane, setActivePane] = useState<'trace' | 'twin'>('trace');
  const [demoPhotos, setDemoPhotos] = useState<DemoPhotoItem[]>([]);

  useEffect(() => {
    let active = true;
    fetch('/api/demo-photos')
      .then((res) => (res.ok ? (res.json() as Promise<{ photos: DemoPhotoItem[] }>) : null))
      .then((data) => {
        if (active && data?.photos) setDemoPhotos(data.photos);
      })
      .catch(() => {
        // Non-critical enrichment for Device Twin bounding boxes
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    setEvents([]);
    setSelectedEventId(null);
    setSelectedKbCardId(null);

    if (!sessionId) return;

    const es = new EventSource(`/api/trace/stream?sessionId=${encodeURIComponent(sessionId)}`);
    es.addEventListener('trace', (msg) => {
      try {
        const evt = JSON.parse((msg as MessageEvent<string>).data) as TraceEventItem;
        setEvents((prev) => (prev.some((p) => p.id === evt.id) ? prev : [...prev, evt]));
        if (evt.kbCardId) setSelectedKbCardId(evt.kbCardId);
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
      if (evt?.type === 'rule') return evt.narration?.en ?? evt.output ?? evt.name;
    }
    return null;
  }, [events]);

  const matchedPhoto = useMemo(() => {
    for (let i = events.length - 1; i >= 0; i -= 1) {
      const evt = events[i];
      if (evt?.name === 'analyze_image' && evt.input) {
        const found = demoPhotos.find((p) => p.filename === evt.input || p.id === evt.input);
        if (found) return found;
      }
    }
    return null;
  }, [events, demoPhotos]);

  const twin = useMemo(
    () => buildDeviceTwinState(confirmedFacts, matchedPhoto, agentState),
    [confirmedFacts, matchedPhoto, agentState],
  );

  const hasTwinFacts = twin.facts.length > 0 || Boolean(twin.photoUrl);

  const handleSelectEvent = (evt: TraceEventItem) => {
    setSelectedEventId(evt.id);
    if (evt.kbCardId) setSelectedKbCardId(evt.kbCardId);
  };

  return (
    <aside
      aria-label="Sahayak Glass Box"
      className="flex min-h-[420px] flex-col overflow-hidden border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] lg:h-full lg:border-l lg:border-t-0"
    >
      <NarrationBar
        narration={latestNarration}
        agentState={agentState}
        lastRuleText={latestRuleText}
        presenterMode={presenterMode}
      />

      <div
        role="tablist"
        aria-label="Glass Box inspection panels"
        className="grid grid-cols-2 border-b border-[var(--border-hairline)] bg-[var(--bg-muted)] p-1"
      >
        <button
          id="glassbox-tab-trace"
          type="button"
          role="tab"
          aria-selected={activePane === 'trace'}
          aria-controls="glassbox-panel-trace"
          onClick={() => setActivePane('trace')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
            activePane === 'trace'
              ? 'bg-white text-[var(--ink-primary)] shadow-2xs'
              : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
          }`}
        >
          <Activity className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
          <span>Trace &amp; Source</span>
          {events.length > 0 && (
            <span className="rounded bg-[var(--bg-muted)] px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-[var(--ink-primary)]">
              {events.length}
            </span>
          )}
        </button>

        <button
          id="glassbox-tab-twin"
          type="button"
          role="tab"
          aria-selected={activePane === 'twin'}
          aria-controls="glassbox-panel-twin"
          onClick={() => setActivePane('twin')}
          className={`inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
            activePane === 'twin'
              ? 'bg-white text-[var(--ink-primary)] shadow-2xs'
              : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
          }`}
        >
          <Cpu className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
          <span>Device Twin</span>
          {hasTwinFacts && (
            <span
              className="h-2 w-2 rounded-full bg-emerald-600"
              aria-label="Hardware state detected"
            />
          )}
        </button>
      </div>

      {activePane === 'trace' ? (
        <div
          id="glassbox-panel-trace"
          role="tabpanel"
          aria-labelledby="glassbox-tab-trace"
          className="flex min-h-0 flex-1 flex-col"
        >
          <SourceCard kbCardId={selectedKbCardId} presenterMode={presenterMode} />
          <div className="flex-1 overflow-y-auto overscroll-contain">
            <Timeline
              events={events}
              selectedEventId={selectedEventId}
              onSelectEvent={handleSelectEvent}
              presenterMode={presenterMode}
            />
          </div>
        </div>
      ) : (
        <div
          id="glassbox-panel-twin"
          role="tabpanel"
          aria-labelledby="glassbox-tab-twin"
          className="flex-1 overflow-y-auto overscroll-contain"
        >
          <DeviceTwin leds={twin.leds} photoUrl={twin.photoUrl} facts={twin.facts} />
        </div>
      )}
    </aside>
  );
}
