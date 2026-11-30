import { useMemo, useState } from 'react';
import { Clock, MessageSquare, Phone } from 'lucide-react';
import { langBadgeLabel, statusPillClass, urgencyBadgeClass, type CaseSummary } from './types';

interface EscalationQueueProps {
  cases: CaseSummary[];
  selectedId: string | null;
  highlightedId: string | null;
  onSelectCase: (id: string) => void;
}

type StatusFilter = 'all' | 'open' | 'taken' | 'resolved';

/**
 * Flush master list rail for live escalated cases with status filter tabs.
 */
export function EscalationQueue({
  cases,
  selectedId,
  highlightedId,
  onSelectCase,
}: EscalationQueueProps) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return cases;
    return cases.filter((c) => c.status === statusFilter);
  }, [cases, statusFilter]);

  return (
    <aside
      aria-labelledby="escalation-queue-heading"
      className="flex min-h-0 flex-col border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] lg:border-b-0 lg:border-r"
    >
      <div className="space-y-2.5 border-b border-[var(--border-hairline)] bg-white px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <h2
            id="escalation-queue-heading"
            className="text-xs font-bold uppercase tracking-wider text-[var(--ink-secondary)]"
          >
            Escalation Queue ({cases.length})
          </h2>
        </div>

        <div
          role="group"
          aria-label="Filter queue by status"
          className="grid grid-cols-4 gap-1 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-muted)] p-1"
        >
          {(['all', 'open', 'taken', 'resolved'] as const).map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                aria-pressed={active}
                onClick={() => setStatusFilter(status)}
                className={`rounded-md px-2 py-1 text-xs font-semibold capitalize transition-colors ${
                  active
                    ? 'bg-white text-[var(--ink-primary)] shadow-2xs'
                    : 'text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]'
                }`}
              >
                {status}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto overscroll-contain p-3">
        {filtered.length === 0 ? (
          <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-white p-6 text-center">
            <p className="text-sm font-semibold text-[var(--ink-primary)]">
              {cases.length === 0 ? 'No escalated cases' : `No ${statusFilter} cases`}
            </p>
            <p className="mt-1 text-xs text-[var(--ink-secondary)]">
              {cases.length === 0
                ? 'Escalate a call (e.g. Marathi LOS red light or “talk to a human”) and the brief will appear here in real time.'
                : 'Switch the status filter above to inspect other cases.'}
            </p>
          </div>
        ) : (
          <ul className="space-y-2" aria-label="Escalated cases">
            {filtered.map((c) => {
              const isSelected = c.id === selectedId;
              const isHighlighted = c.id === highlightedId;
              return (
                <li key={c.id}>
                  <button
                    type="button"
                    aria-current={isSelected ? 'true' : undefined}
                    onClick={() => onSelectCase(c.id)}
                    className={`w-full rounded-lg border p-3 text-left transition-colors ${
                      isSelected
                        ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)]'
                        : isHighlighted
                          ? 'border-amber-400 bg-amber-50'
                          : 'border-[var(--border-hairline)] bg-white hover:bg-[var(--bg-muted)]/60'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`inline-flex items-center rounded-md px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums ${urgencyBadgeClass(
                            c.urgency,
                          )}`}
                        >
                          P{c.urgency}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[11px] font-semibold text-[var(--ink-primary)]">
                          {c.channel === 'whatsapp-sim' ? (
                            <MessageSquare
                              className="h-3 w-3 text-emerald-700"
                              aria-hidden="true"
                            />
                          ) : (
                            <Phone
                              className="h-3 w-3 text-[var(--accent-primary)]"
                              aria-hidden="true"
                            />
                          )}
                          {langBadgeLabel(c.lang)}
                        </span>
                      </div>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold capitalize ${statusPillClass(
                          c.status,
                        )}`}
                      >
                        {c.status}
                      </span>
                    </div>

                    <p className="mt-1.5 line-clamp-2 text-sm font-semibold text-[var(--ink-primary)]">
                      {c.summary}
                    </p>

                    <div className="mt-2 flex items-center justify-between text-xs text-[var(--ink-secondary)]">
                      <span className="truncate">
                        {c.companyName}
                        {c.product ? ` · ${c.product}` : ''}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-mono tabular-nums">
                        <Clock className="h-3 w-3" aria-hidden="true" />
                        {new Date(c.createdAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
