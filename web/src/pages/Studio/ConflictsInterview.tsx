import { useMemo, useRef, useState } from 'react';
import { CheckCircle2, MessageSquareText, Mic, MicOff, Send, Sparkles } from 'lucide-react';
import type { CoverageGap, KbConflict } from './types';

interface SpeechRecognitionInstance {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

interface ConflictsInterviewProps {
  companySlug: string;
  conflicts: KbConflict[];
  gaps: CoverageGap[];
  initialGapId?: string | null;
  onResolved: () => Promise<void>;
  onToast: (message: string) => void;
}

type InterviewItem =
  | { kind: 'conflict'; id: string; conflict: KbConflict }
  | { kind: 'gap'; id: string; gap: CoverageGap };

function VoiceAnswerButton({
  listening,
  idleLabel,
  onClick,
}: {
  listening: boolean;
  idleLabel: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={listening}
      onClick={onClick}
      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
        listening
          ? 'border-red-300 bg-red-100 text-red-950'
          : 'border-[var(--border-hairline)] bg-white text-[var(--ink-primary)] hover:bg-[var(--bg-subtle)]'
      }`}
    >
      {listening ? (
        <>
          <MicOff className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Listening…</span>
        </>
      ) : (
        <>
          <Mic className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{idleLabel}</span>
        </>
      )}
    </button>
  );
}

/**
 * One-question-at-a-time Studio Interview for resolving conflicts and filling KB coverage gaps.
 */
export function ConflictsInterview({
  companySlug,
  conflicts,
  gaps,
  initialGapId,
  onResolved,
  onToast,
}: ConflictsInterviewProps) {
  const queue = useMemo<InterviewItem[]>(() => {
    const items: InterviewItem[] = [
      ...conflicts
        .filter((c) => c.status === 'open')
        .map((c) => ({ kind: 'conflict' as const, id: c.id, conflict: c })),
      ...gaps
        .filter((g) => g.severity === 'missing')
        .map((g) => ({ kind: 'gap' as const, id: g.id, gap: g })),
    ];

    if (initialGapId) {
      const idx = items.findIndex((item) => item.id === initialGapId);
      if (idx > 0) {
        const [picked] = items.splice(idx, 1);
        if (picked) items.unshift(picked);
      }
    }
    return items;
  }, [conflicts, gaps, initialGapId]);

  const [answerText, setAnswerText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);

  const current = queue[0];

  async function resolveCurrentConflict(conflictId: string, resolution: string) {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/kb/conflicts/${conflictId}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          resolution,
          resolvedBy: 'Priya Nair (Lead Ops)',
        }),
      });
      if (!res.ok) throw new Error('Failed to resolve conflict');
      setAnswerText('');
      await onResolved();
      onToast('Conflict resolved! Knowledge card updated and coverage recalculated.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to resolve conflict');
    } finally {
      setSubmitting(false);
    }
  }

  async function submitGapAnswer(gap: CoverageGap) {
    if (!answerText.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/kb/cards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companySlug,
          type: gap.type,
          title: gap.title,
          fields: {
            flowKey: gap.suggestedKey ?? gap.id,
            guidance: answerText.trim(),
            source: 'Studio Interview',
          },
          snippet: answerText.trim(),
          reason: `Answered gap question: ${gap.question}`,
        }),
      });
      if (!res.ok) throw new Error('Failed to save draft card');
      setAnswerText('');
      await onResolved();
      onToast(
        `Created draft ${gap.type} card "${gap.title}". Review & Verify it in Knowledge Cards.`,
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save answer');
    } finally {
      setSubmitting(false);
    }
  }

  function toggleVoiceMic() {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionInstance;
      webkitSpeechRecognition?: new () => SpeechRecognitionInstance;
    };
    const SpeechRec = w.SpeechRecognition ?? w.webkitSpeechRecognition;
    if (!SpeechRec) {
      onToast('Voice mic requires Web Speech API; type your answer or tap an option below.');
      return;
    }

    const rec = new SpeechRec();
    rec.lang = 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    rec.onresult = (event) => {
      const transcript = event.results[0]?.[0]?.transcript ?? '';
      if (!transcript) return;
      setAnswerText(transcript);
      if (current?.kind === 'conflict') {
        if (/\b5\b|five/i.test(transcript)) {
          void resolveCurrentConflict(current.conflict.id, current.conflict.option_b);
        } else if (/\b10\b|ten|manual/i.test(transcript)) {
          void resolveCurrentConflict(current.conflict.id, current.conflict.option_a);
        }
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    recognitionRef.current = rec;
    setListening(true);
    rec.start();
  }

  const resolvedConflicts = conflicts.filter((c) => c.status === 'resolved');

  return (
    <section
      aria-labelledby="interview-heading"
      className="space-y-5 rounded-xl border border-[var(--border-hairline)] bg-white p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MessageSquareText className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
          <h2 id="interview-heading" className="text-base font-bold text-[var(--ink-primary)]">
            Conflicts &amp; Coverage Interview
          </h2>
        </div>
        <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums text-[var(--ink-secondary)]">
          {queue.length} question{queue.length === 1 ? '' : 's'} remaining
        </span>
      </div>

      {!current ? (
        <div
          role="status"
          aria-live="polite"
          className="flex items-center gap-3 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-emerald-950"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" aria-hidden="true" />
          <div>
            <p className="text-sm font-bold">All conflicts and coverage gaps are addressed!</p>
            <p className="text-xs text-emerald-800">
              Your knowledge base has 0 open conflicts. Check the Go-Live checklist to publish.
            </p>
          </div>
        </div>
      ) : current.kind === 'conflict' ? (
        <div className="space-y-4 rounded-xl border border-amber-200 bg-amber-50 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="rounded-md bg-amber-200 px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-amber-950">
              Conflict · Question 1 of {queue.length}
            </span>
            <VoiceAnswerButton
              listening={listening}
              idleLabel="Answer by Voice"
              onClick={toggleVoiceMic}
            />
          </div>

          <p className="text-base font-bold text-[var(--ink-primary)]">
            {current.conflict.question}
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                void resolveCurrentConflict(current.conflict.id, current.conflict.option_a)
              }
              className="rounded-lg border border-[var(--border-hairline)] bg-white p-3.5 text-left text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--accent-primary-soft)] disabled:opacity-50"
            >
              {current.conflict.option_a}
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() =>
                void resolveCurrentConflict(current.conflict.id, current.conflict.option_b)
              }
              className="rounded-lg border border-[var(--border-hairline)] bg-white p-3.5 text-left text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--accent-primary-soft)] disabled:opacity-50"
            >
              {current.conflict.option_b}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="conflict-custom-answer" className="sr-only">
              Custom conflict resolution
            </label>
            <input
              id="conflict-custom-answer"
              type="text"
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder='Or type / speak your answer (e.g. "10 seconds")…'
              className="min-w-0 flex-1 rounded-lg border border-[var(--border-hairline)] bg-white px-3 py-2 text-sm text-[var(--ink-primary)]"
            />
            <button
              type="button"
              disabled={submitting || !answerText.trim()}
              onClick={() => void resolveCurrentConflict(current.conflict.id, answerText.trim())}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              Resolve
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 rounded-md border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] px-2.5 py-0.5 text-xs font-semibold text-[var(--accent-primary-hover)]">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Coverage Gap · {current.gap.type}
            </span>
            <VoiceAnswerButton
              listening={listening}
              idleLabel="Speak Answer"
              onClick={toggleVoiceMic}
            />
          </div>

          <p className="text-base font-bold text-[var(--ink-primary)]">{current.gap.question}</p>

          <div>
            <label htmlFor="gap-answer-input" className="sr-only">
              Answer for {current.gap.title}
            </label>
            <textarea
              id="gap-answer-input"
              rows={3}
              value={answerText}
              onChange={(e) => setAnswerText(e.target.value)}
              placeholder="Describe how Sahayak should handle this (creates a draft KB card)…"
              className="w-full rounded-lg border border-[var(--border-hairline)] bg-white p-3 text-sm text-[var(--ink-primary)]"
            />
          </div>

          <div className="flex items-center justify-end">
            <button
              type="button"
              disabled={submitting || !answerText.trim()}
              onClick={() => void submitGapAnswer(current.gap)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              Save as Draft Card
            </button>
          </div>
        </div>
      )}

      {resolvedConflicts.length > 0 && (
        <div className="border-t border-[var(--border-hairline)] pt-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
            Recently Resolved Conflicts
          </h3>
          <ul className="mt-2 space-y-2">
            {resolvedConflicts.map((c) => (
              <li
                key={c.id}
                className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-950"
              >
                <p className="font-semibold">{c.question}</p>
                <p className="mt-0.5 text-emerald-800">
                  Resolved: {c.resolution} · by {c.resolved_by}
                </p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
