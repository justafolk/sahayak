import { useState } from 'react';
import { AlertTriangle, Camera, ChevronDown, ChevronUp, MessageSquarePlus } from 'lucide-react';
import { useAppStore } from '../store/appStore';

interface DemoChipsProps {
  agentState: string;
  onSendText: (text: string, confidence?: number) => void;
  onSendPhoto: (demoPhotoId: string) => void;
  disabled?: boolean;
}

interface ChipItem {
  label: string;
  text: string;
  confidence?: number;
}

function getSuggestedUtterances(companySlug: string, agentState: string): ChipItem[] {
  if (companySlug === 'washwell') {
    return [
      { label: 'Washer shows E3 error', text: 'My washing machine shows E3 error' },
      { label: 'Done, working now', text: 'done, working now' },
    ];
  }
  if (companySlug === 'tasknest') {
    return [
      { label: 'My sync is stuck', text: 'My sync is stuck' },
      { label: "I can't log in", text: "I can't log in to TaskNest" },
      { label: 'Done, working now', text: 'done, working now' },
    ];
  }

  if (agentState === 'VISION_CONFIRM') {
    return [
      { label: 'haan (confirm)', text: 'haan' },
      { label: 'हो (Marathi confirm)', text: 'हो' },
      { label: 'nahi (wrong)', text: 'nahi' },
    ];
  }

  if (agentState.startsWith('STEP_')) {
    return [
      { label: 'ho gaya', text: 'ho gaya' },
      { label: 'ab chal raha hai', text: 'ab chal raha hai' },
      { label: 'abhi bhi nahi chal raha', text: 'abhi bhi nahi chal raha' },
    ];
  }

  if (agentState === 'VERIFY') {
    return [
      { label: 'ab chal raha hai', text: 'ab chal raha hai' },
      { label: 'nahi chal raha', text: 'nahi chal raha' },
    ];
  }

  return [
    {
      label: 'WiFi nahi chal raha, laal light jal rahi hai',
      text: 'WiFi nahi chal raha, laal light jal rahi hai.',
    },
    {
      label: 'माझं इंटरनेट बंद आहे, लाल दिवा लागला आहे',
      text: 'माझं इंटरनेट बंद आहे, लाल दिवा लागला आहे.',
    },
    {
      label: 'मला माणसाशी बोलायचं आहे',
      text: 'मला माणसाशी बोलायचं आहे',
    },
    {
      label: 'mujhe insaan se baat karni hai',
      text: 'mujhe insaan se baat karni hai',
    },
  ];
}

const ERROR_CHIPS: ChipItem[] = [
  { label: '[noise]', text: '[noise]', confidence: 0.25 },
  { label: '[silence]', text: '[silence]' },
  { label: 'Can I open the router?', text: 'Can I open the router?' },
  { label: 'OTP is 483921', text: 'My billing is wrong and OTP is 483921' },
  { label: 'DTH no signal (out of KB)', text: 'My DTH shows no signal' },
];

const DEMO_PHOTOS: Array<{ id: string; label: string }> = [
  { id: 'router_label', label: 'router_label' },
  { id: 'router_internet_red', label: 'router_internet_red' },
  { id: 'router_los_red', label: 'router_los_red' },
  { id: 'router_blurry', label: 'router_blurry' },
  { id: 'washer_e3', label: 'washer_e3' },
  { id: 'tasknest_sync_error', label: 'tasknest_sync_error' },
];

/**
 * Compact, collapsible demo helper bar for utterances, snapshots, and guardrail paths.
 */
export function DemoChips({
  agentState,
  onSendText,
  onSendPhoto,
  disabled = false,
}: DemoChipsProps) {
  const { demoMode, activeCompanySlug } = useAppStore();
  const [expanded, setExpanded] = useState(false);

  if (!demoMode) return null;

  const utterances = getSuggestedUtterances(activeCompanySlug, agentState);

  return (
    <section
      aria-label="Demo quick actions"
      className="border-t border-[var(--border-hairline)] bg-white"
    >
      <div className="flex items-center justify-between px-4 py-2.5">
        <div className="flex items-center gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
            Demo Script Tray
          </h2>
          {!expanded && (
            <div className="hidden flex-wrap items-center gap-1.5 sm:flex">
              {utterances.slice(0, 2).map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSendText(chip.text, chip.confidence)}
                  className="rounded-md border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] px-2 py-1 text-[11px] font-semibold text-[var(--accent-primary-hover)] transition-colors hover:bg-blue-100 disabled:opacity-50"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-muted)]"
        >
          <span>{expanded ? 'Hide All' : 'All Demo Chips'}</span>
          {expanded ? (
            <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>
      </div>

      {expanded && (
        <div className="max-h-56 space-y-3 overflow-y-auto overscroll-contain border-t border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3">
          <div>
            <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)]">
              <MessageSquarePlus
                className="h-3.5 w-3.5 text-[var(--accent-primary)]"
                aria-hidden="true"
              />
              <span>Suggested Utterances</span>
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {utterances.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSendText(chip.text, chip.confidence)}
                  className="rounded-lg border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] px-2.5 py-1.5 text-left text-xs font-semibold text-[var(--accent-primary-hover)] transition-colors hover:bg-blue-100 disabled:opacity-50"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)]">
              <Camera className="h-3.5 w-3.5 text-violet-700" aria-hidden="true" />
              <span>Demo Snapshots</span>
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {DEMO_PHOTOS.map((photo) => (
                <button
                  key={photo.id}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSendPhoto(photo.id)}
                  className="rounded-lg border border-violet-200 bg-violet-50 px-2.5 py-1.5 font-mono text-xs font-medium text-violet-950 transition-colors hover:bg-violet-100 disabled:opacity-50"
                >
                  {photo.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)]">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
              <span>Guardrail &amp; Error Paths</span>
            </h3>
            <div className="flex flex-wrap gap-1.5">
              {ERROR_CHIPS.map((chip) => (
                <button
                  key={chip.label}
                  type="button"
                  disabled={disabled}
                  onClick={() => onSendText(chip.text, chip.confidence)}
                  className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-950 transition-colors hover:bg-amber-100 disabled:opacity-50"
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
