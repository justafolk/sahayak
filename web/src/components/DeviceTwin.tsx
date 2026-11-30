import { CheckCircle2, CircleDashed, Cpu } from 'lucide-react';

export type LedName = 'POWER' | 'PON' | 'LOS' | 'LAN' | 'WIFI' | 'INTERNET';

export type LedColor = 'green' | 'red' | 'amber' | 'off';

export type LedConfirmStatus = 'off' | 'pending' | 'confirmed';

export interface DeviceLedState {
  color: LedColor;
  blinking?: boolean;
  status: LedConfirmStatus;
}

export interface BoundingBoxFact {
  key: string;
  value: string;
  confidence?: number;
  bbox?: [number, number, number, number];
}

export interface DeviceTwinProps {
  leds: Partial<Record<LedName, DeviceLedState>>;
  photoUrl?: string | null;
  facts?: BoundingBoxFact[];
  modelLabel?: string;
}

const LED_ORDER: LedName[] = ['POWER', 'PON', 'LOS', 'LAN', 'WIFI', 'INTERNET'];

function getLedVisualClasses(state: DeviceLedState | undefined): {
  circleClass: string;
  labelClass: string;
  statusText: string;
} {
  if (!state || state.status === 'off' || state.color === 'off') {
    return {
      circleClass: 'bg-slate-700 border border-slate-600',
      labelClass: 'text-slate-300',
      statusText: 'Off',
    };
  }

  if (state.status === 'pending') {
    const borderByColor: Record<Exclude<LedColor, 'off'>, string> = {
      green: 'border-emerald-400 bg-emerald-950/60',
      red: 'border-red-400 bg-red-950/60',
      amber: 'border-amber-400 bg-amber-950/60',
    };
    return {
      circleClass: `border-2 border-dashed ${borderByColor[state.color]} motion-safe:animate-pulse`,
      labelClass: 'text-slate-100',
      statusText: `Pending (${state.color})`,
    };
  }

  const confirmedByColor: Record<Exclude<LedColor, 'off'>, string> = {
    green: 'bg-emerald-500 border border-emerald-300 shadow-[0_2px_10px_rgba(16,185,129,0.65)]',
    red: 'bg-red-500 border border-red-300 shadow-[0_2px_10px_rgba(239,68,68,0.7)]',
    amber: 'bg-amber-400 border border-amber-200 shadow-[0_2px_10px_rgba(251,191,36,0.65)]',
  };

  return {
    circleClass: `${confirmedByColor[state.color]} ${state.blinking ? 'motion-safe:animate-pulse' : ''}`,
    labelClass: 'text-white font-semibold',
    statusText: state.blinking ? `${state.color} blinking` : `${state.color} steady`,
  };
}

/**
 * Drawn HX-200 front panel showing the 6 indicator LEDs and optional snapshot bounding boxes.
 */
export function DeviceTwin({
  leds,
  photoUrl,
  facts = [],
  modelLabel = 'NetBridge HX-200',
}: DeviceTwinProps) {
  const factsWithBbox = facts.filter(
    (f): f is BoundingBoxFact & { bbox: [number, number, number, number] } =>
      Array.isArray(f.bbox) && f.bbox.length === 4,
  );

  return (
    <section aria-label="Device Twin" className="space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
          <h3 className="text-xs font-bold uppercase tracking-wide text-[var(--ink-primary)]">
            {modelLabel}
          </h3>
        </div>
        <div className="flex items-center gap-3 text-[11px] font-medium text-[var(--ink-secondary)]">
          <span className="inline-flex items-center gap-1">
            <CircleDashed className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
            Pending
          </span>
          <span className="inline-flex items-center gap-1">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
            Confirmed
          </span>
        </div>
      </div>

      <div className="rounded-xl border border-[var(--border-rail)] bg-[var(--bg-rail)] px-3.5 py-3.5 text-slate-100">
        <div className="mb-3 flex items-center justify-between border-b border-[var(--border-rail)] pb-2">
          <span className="text-xs font-semibold tracking-wide text-slate-200">{modelLabel}</span>
          <span className="rounded-md bg-[var(--bg-rail-elevated)] px-2 py-0.5 font-mono text-[11px] text-slate-300">
            GPON ONT
          </span>
        </div>

        <ul className="grid grid-cols-3 gap-2.5 text-center sm:grid-cols-6">
          {LED_ORDER.map((name) => {
            const state = leds[name];
            const visual = getLedVisualClasses(state);
            return (
              <li key={name} className="flex flex-col items-center gap-1.5">
                <span className={`text-[10px] tracking-tight ${visual.labelClass}`}>{name}</span>
                <span
                  aria-hidden="true"
                  className={`block h-5 w-5 rounded-full transition-colors ${visual.circleClass}`}
                />
                <span className="text-[10px] leading-tight text-slate-300">
                  {visual.statusText}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      {facts.length > 0 && (
        <div className="flex flex-wrap gap-1.5" aria-label="Observed hardware facts">
          {facts.map((fact) => (
            <span
              key={`${fact.key}-${fact.value}`}
              className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-white px-2 py-1 text-xs font-medium text-[var(--ink-primary)]"
            >
              <span className="text-[var(--ink-secondary)]">{fact.key}:</span>
              <span className="font-mono font-semibold">{fact.value}</span>
            </span>
          ))}
        </div>
      )}

      {photoUrl ? (
        <div>
          <p className="mb-1.5 text-xs font-semibold text-[var(--ink-primary)]">Analyzed Frame</p>
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-rail)]">
            <img
              src={photoUrl}
              alt="Analyzed device front panel"
              width={320}
              height={180}
              className="h-full w-full object-contain"
            />
            {factsWithBbox.length > 0 ? (
              <svg
                viewBox="0 0 320 180"
                className="pointer-events-none absolute inset-0 h-full w-full"
                aria-label="Detected indicator bounding boxes"
              >
                {factsWithBbox.map((fact) => {
                  const [x, y, w, h] = fact.bbox;
                  const isRed = fact.value.includes('red');
                  const stroke = isRed ? '#ef4444' : '#2563eb';
                  const tagText = `${fact.key}: ${fact.value}`;
                  const tagWidth = Math.min(200, Math.max(64, tagText.length * 5.4 + 10));
                  return (
                    <g key={tagText}>
                      <rect
                        x={x}
                        y={y}
                        width={w}
                        height={h}
                        rx="3"
                        fill="none"
                        stroke={stroke}
                        strokeWidth="2"
                      />
                      <rect
                        x={x}
                        y={Math.max(0, y - 14)}
                        width={tagWidth}
                        height="13"
                        rx="2"
                        fill={stroke}
                      />
                      <text
                        x={x + 4}
                        y={Math.max(10, y - 4)}
                        fontSize="8"
                        fontWeight="700"
                        fill="#ffffff"
                      >
                        {tagText}
                      </text>
                    </g>
                  );
                })}
              </svg>
            ) : null}
          </div>
        </div>
      ) : null}
    </section>
  );
}
