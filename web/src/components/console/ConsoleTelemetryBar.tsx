import { Headphones, Languages } from 'lucide-react';
import { langBadgeLabel, type DashboardStats } from './types';

interface ConsoleTelemetryBarProps {
  dashboard: DashboardStats | null;
  sseConnected: boolean;
}

/**
 * Flush operational header bar with live SSE status and compact console metrics.
 */
export function ConsoleTelemetryBar({ dashboard, sseConnected }: ConsoleTelemetryBarProps) {
  return (
    <header className="flex flex-col gap-3 border-b border-[var(--border-hairline)] bg-white px-5 py-3.5 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-white">
          <Headphones className="h-4.5 w-4.5" aria-hidden="true" />
        </div>
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-balance text-base font-bold tracking-[-0.01em] text-[var(--ink-primary)]">
              Agent Console
            </h1>
            <span
              role="status"
              aria-live="polite"
              className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                sseConnected
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
              }`}
            >
              <span
                aria-hidden="true"
                className={`h-1.5 w-1.5 rounded-full ${
                  sseConnected ? 'bg-emerald-600' : 'bg-slate-400'
                }`}
              />
              {sseConnected ? 'Live SSE' : 'Connecting…'}
            </span>
          </div>
          <p className="text-xs text-[var(--ink-secondary)]">
            Escalation queue, structured briefs, and live human take-over.
          </p>
        </div>
      </div>

      <dl
        aria-label="Live console summary"
        className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-[var(--border-hairline)] pt-2.5 lg:border-t-0 lg:pt-0"
      >
        <div className="flex items-baseline gap-2">
          <dt className="text-xs font-medium text-[var(--ink-secondary)]">AI Resolved</dt>
          <dd className="font-mono text-base font-bold tabular-nums text-emerald-800">
            {dashboard?.resolvedByAi ?? 0}
          </dd>
        </div>

        <div className="flex items-baseline gap-2">
          <dt className="text-xs font-medium text-[var(--ink-secondary)]">Escalated</dt>
          <dd className="flex items-baseline gap-1.5">
            <span className="font-mono text-base font-bold tabular-nums text-[var(--ink-primary)]">
              {dashboard?.escalated ?? 0}
            </span>
            <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold tabular-nums text-amber-950">
              {dashboard?.openCases ?? 0} open
            </span>
          </dd>
        </div>

        <div className="flex items-center gap-1.5">
          <dt className="text-xs font-medium text-[var(--ink-secondary)]">Top:</dt>
          <dd className="flex flex-wrap gap-1">
            {dashboard?.topIssues.length ? (
              dashboard.topIssues.slice(0, 2).map((item) => (
                <span
                  key={item.issue}
                  title={item.issue}
                  className="inline-flex max-w-[160px] items-center gap-1 truncate rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-xs font-medium text-[var(--ink-primary)]"
                >
                  <span className="truncate">{item.issue}</span>
                  <span className="font-mono tabular-nums text-[var(--ink-secondary)]">
                    ({item.count})
                  </span>
                </span>
              ))
            ) : (
              <span className="text-xs text-[var(--ink-secondary)]">None yet</span>
            )}
          </dd>
        </div>

        <div className="flex items-center gap-1.5">
          <dt className="sr-only">Languages</dt>
          <dd className="flex flex-wrap gap-1">
            {dashboard?.languagesUsed.length ? (
              dashboard.languagesUsed.map((l) => (
                <span
                  key={l.lang}
                  className="inline-flex items-center gap-1 rounded-md border border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[var(--accent-primary-hover)]"
                >
                  <Languages className="h-3 w-3" aria-hidden="true" />
                  {langBadgeLabel(l.lang)} · {l.count}
                </span>
              ))
            ) : (
              <span className="text-xs text-[var(--ink-secondary)]">No sessions</span>
            )}
          </dd>
        </div>
      </dl>
    </header>
  );
}
