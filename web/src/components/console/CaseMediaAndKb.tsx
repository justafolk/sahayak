import { BookPlus } from 'lucide-react';
import type { VisionFact } from './types';

interface DraftKbFormProps {
  caseId: string;
  kbTitle: string;
  kbType: string;
  kbSnippet: string;
  disabled: boolean;
  onKbTitleChange: (value: string) => void;
  onKbTypeChange: (value: string) => void;
  onKbSnippetChange: (value: string) => void;
  onCancel: () => void;
  onSubmit: (e: React.FormEvent) => void;
}

/**
 * Inline form for turning an escalated case into a draft Knowledge Base card.
 */
export function DraftKbForm({
  caseId,
  kbTitle,
  kbType,
  kbSnippet,
  disabled,
  onKbTitleChange,
  onKbTypeChange,
  onKbSnippetChange,
  onCancel,
  onSubmit,
}: DraftKbFormProps) {
  return (
    <form
      onSubmit={onSubmit}
      className="mt-4 space-y-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4"
    >
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-bold text-[var(--ink-primary)]">
          Create Draft KB Card (Case #{caseId})
        </h3>
        <button
          type="button"
          onClick={onCancel}
          className="text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
        >
          Cancel
        </button>
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <label className="block sm:col-span-2">
          <span className="text-xs font-semibold text-[var(--ink-primary)]">Title</span>
          <input
            type="text"
            required
            value={kbTitle}
            onChange={(e) => onKbTitleChange(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[var(--border-hairline)] bg-white px-3 py-1.5 text-sm text-[var(--ink-primary)]"
          />
        </label>
        <label className="block">
          <span className="text-xs font-semibold text-[var(--ink-primary)]">Card Type</span>
          <select
            value={kbType}
            onChange={(e) => onKbTypeChange(e.target.value)}
            className="mt-1 w-full rounded-lg border border-[var(--border-hairline)] bg-white px-3 py-1.5 text-sm text-[var(--ink-primary)]"
          >
            <option value="fix_flow">Fix Flow</option>
            <option value="escalation_rule">Escalation Rule</option>
            <option value="indicator">Indicator</option>
            <option value="error_code">Error Code</option>
            <option value="safety">Safety</option>
          </select>
        </label>
      </div>
      <label className="block">
        <span className="text-xs font-semibold text-[var(--ink-primary)]">
          Snippet / Resolution
        </span>
        <textarea
          rows={2}
          value={kbSnippet}
          onChange={(e) => onKbSnippetChange(e.target.value)}
          className="mt-1 w-full rounded-lg border border-[var(--border-hairline)] bg-white px-3 py-1.5 text-sm text-[var(--ink-primary)]"
        />
      </label>
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={disabled}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
        >
          <BookPlus className="h-4 w-4" aria-hidden="true" />
          Save Draft to Studio
        </button>
      </div>
    </form>
  );
}

/**
 * Annotated device capture viewer with AI bounding box overlays.
 */
export function AnnotatedMediaGallery({
  images,
}: {
  images: Array<{ photoId: string; facts: VisionFact[] }>;
}) {
  if (images.length === 0) {
    return (
      <div className="mt-2 rounded-lg border border-dashed border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-6 text-center text-xs text-[var(--ink-secondary)]">
        No device snapshots attached to this case
      </div>
    );
  }

  return (
    <div className="mt-2 space-y-3">
      {images.map((img) => {
        const bboxFacts = img.facts.filter(
          (f): f is VisionFact & { bbox: [number, number, number, number] } =>
            Array.isArray(f.bbox) && f.bbox.length === 4,
        );
        return (
          <div
            key={img.photoId}
            className="relative aspect-[16/9] w-full overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-rail)]"
          >
            <img
              src={`/demo-assets/photos/${img.photoId}.svg`}
              alt={`Device diagnostic frame ${img.photoId.replaceAll('_', ' ')}`}
              width={320}
              height={180}
              className="h-full w-full object-contain"
            />
            {bboxFacts.length > 0 && (
              <svg
                viewBox="0 0 320 180"
                className="pointer-events-none absolute inset-0 h-full w-full"
                aria-label="AI bounding box annotations"
              >
                {bboxFacts.map((fact) => {
                  const [x, y, w, h] = fact.bbox;
                  const stroke = fact.value.includes('red') ? '#ef4444' : '#2563eb';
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
                        fill="#ffffff"
                        fontSize="9"
                        fontWeight="700"
                      >
                        {fact.key}
                      </text>
                    </g>
                  );
                })}
              </svg>
            )}
          </div>
        );
      })}
    </div>
  );
}
