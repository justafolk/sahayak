import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Circle,
  Play,
  Rocket,
  ShieldCheck,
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
      if (!res.ok) {
        throw new Error(data.error ?? 'Test call failed');
      }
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
      if (!res.ok) {
        throw new Error(data.error ?? 'Checklist is not complete');
      }
      await onRefresh();
      onToast(`${company.name} is now LIVE!`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to go live');
    } finally {
      setPublishing(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Knowledge Coverage</h2>
            <p className="text-xs text-slate-600">
              {coverage.verifiedSlots} of {coverage.totalSlots} expected slots verified
            </p>
          </div>
          <div className="text-right">
            <span
              className={`text-2xl font-bold ${
                coverage.score >= 80 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {coverage.score}%
            </span>
            <p className="text-xs text-slate-600">Target: 80%</p>
          </div>
        </div>

        <div className="space-y-2.5">
          {coverage.breakdown.map((item) => (
            <div key={item.type} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-800">{item.label}</span>
                <span className="text-slate-600">
                  {item.verified}/{item.expected} verified
                  {item.draft > 0 ? ` · ${item.draft} draft` : ''}
                  {item.conflict > 0 ? ` · ${item.conflict} conflict` : ''}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full ${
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

        <div className="border-t border-slate-200 pt-4">
          <h3 className="text-sm font-semibold text-slate-900">
            Open Conflicts &amp; Coverage Gaps ({coverage.gaps.length})
          </h3>
          {coverage.gaps.length === 0 ? (
            <p className="mt-2 text-xs text-emerald-800">No gaps or conflicts remaining.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {coverage.gaps.map((gap) => (
                <li
                  key={gap.id}
                  className={`flex items-center justify-between gap-3 rounded-lg border px-3 py-2.5 ${
                    gap.severity === 'conflict'
                      ? 'border-red-200 bg-red-50 text-red-950'
                      : 'border-slate-200 bg-slate-50 text-slate-900'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {gap.severity === 'conflict' && (
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-700" />
                      )}
                      <span className="text-xs font-semibold">{gap.title}</span>
                    </div>
                    <p className="mt-0.5 text-xs opacity-85">{gap.question}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onJumpToInterview(gap.conflictId ?? gap.id)}
                    className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100"
                  >
                    Resolve
                    <ArrowRight className="h-3 w-3" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-teal-700" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">Go-Live Checklist</h2>
          </div>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
              company.status === 'live'
                ? 'bg-emerald-100 text-emerald-900'
                : coverage.goLiveReady
                  ? 'bg-teal-100 text-teal-900'
                  : 'bg-slate-100 text-slate-700'
            }`}
          >
            {company.status === 'live'
              ? 'Live'
              : coverage.goLiveReady
                ? 'Ready to Publish'
                : 'Blocked'}
          </span>
        </div>

        <ul className="space-y-2">
          {coverage.checklist.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2"
            >
              <div className="flex items-center gap-2">
                {item.passed ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
                ) : (
                  <Circle className="h-4 w-4 shrink-0 text-slate-400" />
                )}
                <span className="text-xs font-medium text-slate-900">{item.label}</span>
              </div>
              <span className="text-xs text-slate-600">{item.detail}</span>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center gap-3 border-t border-slate-200 pt-4">
          <button
            type="button"
            disabled={runningTest}
            onClick={() => void handleRunTestCall()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
          >
            <Play className="h-4 w-4 text-teal-700" aria-hidden="true" />
            {runningTest ? 'Running test call...' : 'Run test call'}
          </button>

          <button
            type="button"
            disabled={!coverage.goLiveReady || publishing || company.status === 'live'}
            onClick={() => void handleGoLive()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Rocket className="h-4 w-4" aria-hidden="true" />
            {company.status === 'live'
              ? 'Company is Live'
              : publishing
                ? 'Publishing...'
                : 'Go live'}
          </button>
        </div>

        {testResult && (
          <div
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
                  <span>
                    {s.passed ? '✔' : '✘'} {s.step}
                  </span>
                  <span className="font-mono text-[11px] opacity-80">
                    {s.actualState} ({s.kbCardIds.length} KB)
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
