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
      labelClass: 'text-slate-400',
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
      labelClass: 'text-slate-200',
      statusText: 'Pending',
    };
  }

  const confirmedByColor: Record<Exclude<LedColor, 'off'>, string> = {
    green: 'bg-emerald-500 border border-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.75)]',
    red: 'bg-red-500 border border-red-300 shadow-[0_0_12px_rgba(239,68,68,0.8)]',
    amber: 'bg-amber-400 border border-amber-200 shadow-[0_0_12px_rgba(251,191,36,0.75)]',
  };

  return {
    circleClass: `${confirmedByColor[state.color]} ${state.blinking ? 'motion-safe:animate-pulse' : ''}`,
    labelClass: 'text-white font-semibold',
    statusText: state.blinking ? 'Blinking' : 'Confirmed',
  };
}

/**
 * Drawn HX-200 front panel showing the 6 indicator LEDs and optional photo bounding boxes.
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
    <section
      aria-label="Device Twin"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Cpu className="h-4 w-4 text-teal-700" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-slate-900">Device Twin — {modelLabel}</h3>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-600">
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

      {/* Drawn HX-200 Front Panel */}
      <div className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-4 text-slate-100">
        <div className="mb-3 flex items-center justify-between border-b border-slate-800 pb-2">
          <span className="text-xs font-semibold tracking-wide text-slate-200">{modelLabel}</span>
          <span className="rounded bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
            GPON ONT
          </span>
        </div>

        <div className="grid grid-cols-6 gap-2 text-center">
          {LED_ORDER.map((name) => {
            const state = leds[name];
            const visual = getLedVisualClasses(state);
            return (
              <div key={name} className="flex flex-col items-center gap-1.5">
                <span className={`text-[10px] tracking-tight ${visual.labelClass}`}>{name}</span>
                <div
                  role="status"
                  aria-label={`${name} LED ${visual.statusText}`}
                  className={`h-5 w-5 rounded-full transition-all ${visual.circleClass}`}
                />
                <span className="text-[10px] text-slate-400">{visual.statusText}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Analyzed Photo + Bounding Box Overlay */}
      {photoUrl ? (
        <div className="mt-3">
          <p className="mb-1.5 text-xs font-medium text-slate-700">Analyzed Photo</p>
          <div className="relative aspect-[16/9] w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-950">
            <img
              src={photoUrl}
              alt="Analyzed device"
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
                  const stroke = isRed ? '#ef4444' : '#14b8a6';
                  return (
                    <g key={`${fact.key}-${fact.value}`}>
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
                        width={Math.max(54, fact.key.length * 6 + 10)}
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
                        {fact.key}: {fact.value}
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
