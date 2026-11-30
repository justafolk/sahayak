import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BookPlus,
  CheckCircle2,
  Clock,
  ExternalLink,
  MessageSquare,
  Phone,
  Sparkles,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { AnnotatedMediaGallery, DraftKbForm } from './CaseMediaAndKb';
import { langBadgeLabel, statusPillClass, urgencyBadgeClass, type CaseSummary } from './types';

interface CaseBriefPanelProps {
  selectedCase: CaseSummary;
  busyAction: string | null;
  feedback: { kind: 'ok' | 'err'; text: string } | null;
  createdKbCardId: string | null;
  showKbForm: boolean;
  kbTitle: string;
  kbType: string;
  kbSnippet: string;
  onTakeOver: () => void;
  onResolve: () => void;
  onToggleKbForm: () => void;
  onKbTitleChange: (value: string) => void;
  onKbTypeChange: (value: string) => void;
  onKbSnippetChange: (value: string) => void;
  onSubmitKbForm: (e: React.FormEvent) => void;
}

function StepOutcomeIcon({ outcome }: { outcome: 'done' | 'not_done' | 'pending' }) {
  if (outcome === 'done') {
    return <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />;
  }
  if (outcome === 'not_done') {
    return <XCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />;
  }
  return <Clock className="h-4 w-4 shrink-0 text-amber-700" aria-hidden="true" />;
}

/**
 * Flat hairline-divided escalation brief with actions, annotated media, and KB draft creation.
 */
export function CaseBriefPanel({
  selectedCase,
  busyAction,
  feedback,
  createdKbCardId,
  showKbForm,
  kbTitle,
  kbType,
  kbSnippet,
  onTakeOver,
  onResolve,
  onToggleKbForm,
  onKbTitleChange,
  onKbTypeChange,
  onKbSnippetChange,
  onSubmitKbForm,
}: CaseBriefPanelProps) {
  const isWhatsApp = selectedCase.channel === 'whatsapp-sim';

  return (
    <section
      aria-labelledby="case-brief-heading"
      className="divide-y divide-[var(--border-hairline)] border-b border-[var(--border-hairline)] bg-white"
    >
      <div className="px-6 py-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="case-brief-heading"
                className="text-lg font-bold tracking-[-0.01em] text-[var(--ink-primary)]"
              >
                {selectedCase.companyName}
              </h2>
              <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-xs text-[var(--ink-secondary)]">
                {selectedCase.id}
              </span>
              <span
                className={`rounded-md border px-2 py-0.5 text-xs font-semibold capitalize ${statusPillClass(
                  selectedCase.status,
                )}`}
              >
                {selectedCase.status}
              </span>
              <span
                className={`rounded-md px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${urgencyBadgeClass(
                  selectedCase.urgency,
                )}`}
              >
                Urgency {selectedCase.urgency}/5
              </span>
            </div>

            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[var(--ink-secondary)]">
              <span className="inline-flex items-center gap-1">
                {isWhatsApp ? (
                  <MessageSquare className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                ) : (
                  <Phone className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                )}
                Channel:{' '}
                <strong className="text-[var(--ink-primary)]">{selectedCase.channel}</strong>
              </span>
              <span>
                Language:{' '}
                <strong className="text-[var(--ink-primary)]">
                  {langBadgeLabel(selectedCase.lang)}
                </strong>
              </span>
              {selectedCase.product && (
                <span>
                  Product:{' '}
                  <strong className="text-[var(--ink-primary)]">{selectedCase.product}</strong>
                </span>
              )}
              {selectedCase.assignedAgent && (
                <span>
                  Assigned:{' '}
                  <strong className="text-[var(--accent-primary)]">
                    {selectedCase.assignedAgent}
                  </strong>
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {selectedCase.status === 'open' && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={onTakeOver}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
              >
                <UserCheck className="h-4 w-4" aria-hidden="true" />
                Take over
              </button>
            )}
            {selectedCase.status !== 'resolved' && (
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={onResolve}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-900 transition-colors hover:bg-emerald-100 disabled:opacity-50"
              >
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                Resolve
              </button>
            )}
            <button
              type="button"
              aria-expanded={showKbForm}
              disabled={busyAction !== null}
              onClick={onToggleKbForm}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-white px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-50"
            >
              <BookPlus className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
              Add to KB
            </button>
          </div>
        </div>

        {feedback && (
          <div
            role={feedback.kind === 'err' ? 'alert' : 'status'}
            aria-live="polite"
            className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
              feedback.kind === 'ok'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                : 'border-red-200 bg-red-50 text-red-950'
            }`}
          >
            <span>{feedback.text}</span>
            {createdKbCardId && (
              <Link
                to={`/studio?tab=cards&card=${createdKbCardId}`}
                className="inline-flex items-center gap-1 font-semibold text-[var(--accent-primary)] underline"
              >
                Open in Studio
                <ExternalLink className="h-3 w-3" aria-hidden="true" />
              </Link>
            )}
          </div>
        )}

        {showKbForm && (
          <DraftKbForm
            caseId={selectedCase.id}
            kbTitle={kbTitle}
            kbType={kbType}
            kbSnippet={kbSnippet}
            disabled={busyAction !== null}
            onKbTitleChange={onKbTitleChange}
            onKbTypeChange={onKbTypeChange}
            onKbSnippetChange={onKbSnippetChange}
            onCancel={onToggleKbForm}
            onSubmit={onSubmitKbForm}
          />
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 bg-[var(--bg-subtle)] px-6 py-4 md:grid-cols-3">
        <div className="md:col-span-2">
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
            Issue Summary
          </h3>
          <p className="mt-1 text-sm font-semibold text-[var(--ink-primary)]">
            {selectedCase.brief.summary}
          </p>
          <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)]">
            <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Next Action: {selectedCase.brief.suggestedNextAction}</span>
          </p>
        </div>

        <dl className="space-y-2 border-t border-[var(--border-hairline)] pt-3 md:border-l md:border-t-0 md:pl-4 md:pt-0">
          <div className="flex items-center justify-between text-xs">
            <dt className="text-[var(--ink-secondary)]">Sentiment</dt>
            <dd className="inline-flex items-center gap-1 font-semibold capitalize text-[var(--ink-primary)]">
              {selectedCase.brief.sentiment === 'frustrated' && (
                <AlertTriangle className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
              )}
              {selectedCase.brief.sentiment}
            </dd>
          </div>
          <div className="flex items-center justify-between text-xs">
            <dt className="text-[var(--ink-secondary)]">AI Confidence</dt>
            <dd className="font-mono font-semibold tabular-nums text-[var(--ink-primary)]">
              {Math.round(selectedCase.brief.confidence * 100)}%
            </dd>
          </div>
        </dl>
      </div>

      <div className="grid grid-cols-1 gap-6 px-6 py-5 md:grid-cols-2">
        <div className="space-y-4">
          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
              Extracted Facts
            </h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {selectedCase.brief.facts.length > 0 ? (
                selectedCase.brief.facts.map((fact) => (
                  <span
                    key={`${fact.key}-${fact.value}`}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-medium text-[var(--ink-primary)]"
                  >
                    <span className="text-[var(--ink-secondary)]">{fact.key}:</span>
                    <span className="font-mono font-semibold">{fact.value}</span>
                  </span>
                ))
              ) : (
                <span className="text-xs text-[var(--ink-secondary)]">
                  No structured facts captured
                </span>
              )}
            </div>
          </div>

          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
              Steps Tried
            </h3>
            <ul className="mt-2 space-y-1.5">
              {selectedCase.brief.stepsTried.length > 0 ? (
                selectedCase.brief.stepsTried.map((step, idx) => (
                  <li
                    key={`${step.step}-${idx}`}
                    className="flex items-center gap-2 text-xs text-[var(--ink-primary)]"
                  >
                    <StepOutcomeIcon outcome={step.outcome} />
                    <span>{step.step}</span>
                  </li>
                ))
              ) : (
                <li className="text-xs text-[var(--ink-secondary)]">
                  Escalated before troubleshooting steps
                </li>
              )}
            </ul>
          </div>

          <div>
            <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
              KB Articles Cited
            </h3>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {selectedCase.brief.kbCards.length > 0 ? (
                selectedCase.brief.kbCards.map((card) => (
                  <Link
                    key={card.id}
                    to={`/studio?tab=cards&card=${card.id}`}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--accent-primary-hover)] transition-colors hover:bg-blue-100"
                  >
                    <span>{card.title}</span>
                    <span className="font-normal opacity-85">({card.sourceRef})</span>
                    <ExternalLink className="h-3 w-3" aria-hidden="true" />
                  </Link>
                ))
              ) : (
                <span className="text-xs text-[var(--ink-secondary)]">No KB cards cited</span>
              )}
            </div>
          </div>
        </div>

        <div>
          <h3 className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-secondary)]">
            Annotated Media
          </h3>
          <AnnotatedMediaGallery images={selectedCase.brief.images} />
        </div>
      </div>
    </section>
  );
}
