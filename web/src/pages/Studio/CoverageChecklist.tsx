import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Circle,
  Play,
  Rocket,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import type { CoverageData, StudioCompany, TestCallResult } from './types';

interface CoverageChecklistProps {
  company: StudioCompany;
  coverage: CoverageData;
  onJumpToInterview: (gapId: string) => void;
  onRefresh: () => Promise<void>;
  onToast: (message: string) => void;
}

/**
 * Coverage score breakdown, gaps list linking to interview, test-call runner, and Go-live gate.
 */
export function CoverageChecklist({
  company,
  coverage,
  onJumpToInterview,
  onRefresh,
  onToast,
}: CoverageChecklistProps) {
  const [runningTest, setRunningTest] = useState(false);
  const [testResult, setTestResult] = useState<TestCallResult | null>(null);
  const [publishing, setPublishing] = useState(false);

  async function handleRunTestCall() {
    setRunningTest(true);
    try {
      const res = await fetch('/api/studio/test-call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companySlug: company.slug }),
      });
      const data = (await res.json()) as TestCallResult & { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Test call failed');
      setTestResult(data);
      await onRefresh();
      onToast(
        data.passed
          ? 'Golden-path test call passed against ScriptedBrain!'
          : 'Golden-path test call had failing steps.',
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Unable to run test call');
    } finally {
      setRunningTest(false);
    }
  }

  async function handleGoLive() {
    setPublishing(true);
    try {
      const res = await fetch(`/api/companies/${company.slug}/go-live`, {
        method: 'POST',
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Checklist is not complete');
      await onRefresh();
      onToast(`${company.name} is now LIVE!`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to go live');
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Go-Live Gate & Test Runner */}
      <section
        aria-labelledby="golive-heading"
        className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-white p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 id="golive-heading" className="text-base font-bold text-[var(--ink-primary)]">
              Go-Live Readiness Checklist
            </h2>
          </div>
          <span
            className={`rounded-md border px-2.5 py-0.5 text-xs font-semibold ${
              company.status === 'live'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                : coverage.goLiveReady
                  ? 'border-[var(--accent-primary-border)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary-hover)]'
                  : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]'
            }`}
          >
            {company.status === 'live'
              ? 'Live'
              : coverage.goLiveReady
                ? 'Ready to Publish'
                : 'Blocked'}
          </span>
        </div>

        <ul className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
          {coverage.checklist.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                {item.passed ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
                ) : (
                  <Circle
                    className="h-4 w-4 shrink-0 text-[var(--ink-secondary)]"
                    aria-hidden="true"
                  />
                )}
                <span className="text-xs font-semibold text-[var(--ink-primary)]">
                  {item.label}
                </span>
              </div>
              <span className="text-xs text-[var(--ink-secondary)]">{item.detail}</span>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center gap-3 border-t border-[var(--border-hairline)] pt-4">
          <button
            type="button"
            disabled={runningTest}
            onClick={() => void handleRunTestCall()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-white px-4 py-2 text-sm font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)] disabled:opacity-50"
          >
            <Play className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            {runningTest ? 'Running test call…' : 'Run test call'}
          </button>

          <button
            type="button"
            disabled={!coverage.goLiveReady || publishing || company.status === 'live'}
            onClick={() => void handleGoLive()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Rocket className="h-4 w-4" aria-hidden="true" />
            {company.status === 'live' ? 'Company is Live' : publishing ? 'Publishing…' : 'Go live'}
          </button>
        </div>

        {testResult && (
          <div
            role="status"
            aria-live="polite"
            className={`rounded-lg border p-3.5 text-xs ${
              testResult.passed
                ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                : 'border-red-200 bg-red-50 text-red-950'
            }`}
          >
            <p className="font-semibold">{testResult.details}</p>
            <ul className="mt-2 space-y-1">
              {testResult.steps.map((s) => (
                <li key={s.step} className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    {s.passed ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                    ) : (
                      <XCircle className="h-3.5 w-3.5 text-red-700" aria-hidden="true" />
                    )}
                    <span className="sr-only">{s.passed ? 'Passed:' : 'Failed:'}</span>
                    <span>{s.step}</span>
                  </span>
                  <span className="font-mono text-[11px] tabular-nums opacity-80">
                    {s.actualState} ({s.kbCardIds.length} KB)
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Coverage Breakdown & Open Gaps */}
      <section
        aria-labelledby="coverage-heading"
        className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-white p-5"
      >
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 id="coverage-heading" className="text-base font-bold text-[var(--ink-primary)]">
              Knowledge Coverage Breakdown
            </h2>
            <p className="text-xs text-[var(--ink-secondary)]">
              <span className="tabular-nums">{coverage.verifiedSlots}</span> of{' '}
              <span className="tabular-nums">{coverage.totalSlots}</span> expected slots verified
            </p>
          </div>
          <div className="text-right">
            <span
              className={`font-mono text-2xl font-bold tabular-nums ${
                coverage.score >= 80 ? 'text-emerald-800' : 'text-amber-800'
              }`}
            >
              {coverage.score}%
            </span>
            <p className="text-xs text-[var(--ink-secondary)]">Target: 80%</p>
          </div>
        </div>

        <div className="space-y-3">
          {coverage.breakdown.map((item) => (
            <div key={item.type} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--ink-primary)]">{item.label}</span>
                <span className="tabular-nums text-[var(--ink-secondary)]">
                  {item.verified}/{item.expected} verified
                  {item.draft > 0 ? ` · ${item.draft} draft` : ''}
                  {item.conflict > 0 ? ` · ${item.conflict} conflict` : ''}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label={`${item.label} verification progress`}
                aria-valuenow={item.percentage}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-2 w-full overflow-hidden rounded-full bg-[var(--bg-muted)]"
              >
                <div
                  className={`h-full rounded-full transition-all ${
                    item.conflict > 0
                      ? 'bg-red-500'
                      : item.percentage >= 80
                        ? 'bg-emerald-600'
                        : 'bg-amber-500'
                  }`}
                  style={{ width: `${item.percentage}%` }}
                />
              </div>
            </div>
          ))}
        </div>

        <div className="border-t border-[var(--border-hairline)] pt-4">
          <h3 className="text-sm font-bold text-[var(--ink-primary)]">
            Open Conflicts &amp; Coverage Gaps ({coverage.gaps.length})
          </h3>
          {coverage.gaps.length === 0 ? (
            <p className="mt-2 text-xs font-medium text-emerald-800">
              No gaps or conflicts remaining.
            </p>
          ) : (
            <ul className="mt-2.5 space-y-2">
              {coverage.gaps.map((gap) => (
                <li
                  key={gap.id}
                  className={`flex items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 ${
                    gap.severity === 'conflict'
                      ? 'border-red-200 bg-red-50 text-red-950'
                      : 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-primary)]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {gap.severity === 'conflict' && (
                        <AlertTriangle
                          className="h-3.5 w-3.5 shrink-0 text-red-700"
                          aria-hidden="true"
                        />
                      )}
                      <span className="text-xs font-bold">{gap.title}</span>
                    </div>
                    <p className="mt-0.5 text-xs opacity-85">{gap.question}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onJumpToInterview(gap.conflictId ?? gap.id)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-white px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-muted)]"
                  >
                    Resolve
                    <ArrowRight className="h-3 w-3" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
