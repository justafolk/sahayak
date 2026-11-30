import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Layers,
  MessageSquareText,
  Sliders,
  X,
} from 'lucide-react';
import { useAppStore } from '../../store/appStore';
import { ConflictsInterview } from './ConflictsInterview';
import { CoverageChecklist } from './CoverageChecklist';
import { DocumentsAndParse } from './DocumentsAndParse';
import { IntentPanel } from './IntentPanel';
import { KnowledgeCards } from './KnowledgeCards';
import { PipelineStrip } from './PipelineStrip';
import { RulesEditor } from './RulesEditor';
import type { StudioKbPayload } from './types';

type StudioTab = 'overview' | 'documents' | 'cards' | 'interview' | 'rules';

const VALID_TABS = new Set<StudioTab>(['overview', 'documents', 'cards', 'interview', 'rules']);

function resolveInitialTab(tabParam: string | null, cardParam: string | null): StudioTab {
  if (tabParam && VALID_TABS.has(tabParam as StudioTab)) return tabParam as StudioTab;
  return cardParam ? 'cards' : 'overview';
}

function StudioTabPanel({
  activeTab,
  data,
  cardParam,
  focusedGapId,
  freeFormPdfEnabled,
  onJumpToInterview,
  onRefresh,
  onToast,
}: {
  activeTab: StudioTab;
  data: StudioKbPayload;
  cardParam: string | null;
  focusedGapId: string | null;
  freeFormPdfEnabled: boolean;
  onJumpToInterview: (gapId: string) => void;
  onRefresh: () => Promise<void>;
  onToast: (message: string) => void;
}) {
  if (activeTab === 'overview') {
    return (
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <CoverageChecklist
            company={data.company}
            coverage={data.coverage}
            onJumpToInterview={onJumpToInterview}
            onRefresh={onRefresh}
            onToast={onToast}
          />
        </div>
        <div className="xl:col-span-5">
          <IntentPanel />
        </div>
      </div>
    );
  }
  if (activeTab === 'documents') {
    return (
      <DocumentsAndParse
        companySlug={data.company.slug}
        documents={data.documents}
        freeFormPdfEnabled={freeFormPdfEnabled}
        onParsed={() => void onRefresh()}
        onToast={onToast}
      />
    );
  }
  if (activeTab === 'cards') {
    return (
      <KnowledgeCards
        cards={data.cards}
        products={data.products}
        highlightedCardId={cardParam}
        onCardUpdated={onRefresh}
        onToast={onToast}
      />
    );
  }
  if (activeTab === 'interview') {
    return (
      <ConflictsInterview
        companySlug={data.company.slug}
        conflicts={data.conflicts}
        gaps={data.coverage.gaps}
        initialGapId={focusedGapId}
        onResolved={onRefresh}
        onToast={onToast}
      />
    );
  }
  return (
    <RulesEditor
      companySlug={data.company.slug}
      initialRules={data.rules}
      onSaved={onRefresh}
      onToast={onToast}
    />
  );
}

/**
 * Company Studio workbench with flush pipeline strip, WAI-ARIA tablist, and URL-synced views.
 */
export function Studio() {
  const { activeCompanySlug, status, fetchBootstrap } = useAppStore();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get('tab');
  const cardParam = searchParams.get('card');
  const activeTab = resolveInitialTab(tabParam, cardParam);

  const [data, setData] = useState<StudioKbPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [focusedGapId, setFocusedGapId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const setTab = useCallback(
    (nextTab: StudioTab) => {
      const nextParams = new URLSearchParams(searchParams);
      nextParams.set('tab', nextTab);
      if (nextTab !== 'cards') nextParams.delete('card');
      setSearchParams(nextParams, { replace: true });
    },
    [searchParams, setSearchParams],
  );

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((prev) => (prev === message ? null : prev));
    }, 4500);
  }, []);

  const loadStudioData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/companies/${activeCompanySlug}/kb`);
      if (!res.ok) throw new Error(`Failed to load Studio data for ${activeCompanySlug}`);
      const payload = (await res.json()) as StudioKbPayload;
      setData(payload);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load Studio data');
    } finally {
      setLoading(false);
    }
  }, [activeCompanySlug]);

  useEffect(() => {
    void loadStudioData();
  }, [loadStudioData]);

  async function refreshAll() {
    await Promise.all([loadStudioData(), fetchBootstrap()]);
  }

  const openQuestionsCount = useMemo(() => {
    if (!data) return 0;
    const openConflicts = data.conflicts.filter((c) => c.status === 'open').length;
    const missingGaps = data.coverage.gaps.filter((g) => g.severity === 'missing').length;
    return openConflicts + missingGaps;
  }, [data]);

  const tabs: Array<{ id: StudioTab; label: string; icon: typeof ClipboardCheck; badge?: number }> =
    useMemo(
      () => [
        { id: 'overview', label: 'Overview & Go-Live', icon: ClipboardCheck },
        { id: 'documents', label: 'Documents & Parse', icon: FileText },
        { id: 'cards', label: 'Knowledge Cards', icon: Layers, badge: data?.cards.length },
        {
          id: 'interview',
          label: 'Conflicts Interview',
          icon: MessageSquareText,
          badge: openQuestionsCount > 0 ? openQuestionsCount : undefined,
        },
        { id: 'rules', label: 'Rules', icon: Sliders },
      ],
      [data?.cards.length, openQuestionsCount],
    );

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    const keyMap: Record<string, number> = {
      ArrowRight: (idx + 1) % tabs.length,
      ArrowLeft: (idx - 1 + tabs.length) % tabs.length,
      Home: 0,
      End: tabs.length - 1,
    };
    const nextIdx = keyMap[e.key];
    if (nextIdx === undefined) return;
    e.preventDefault();
    const targetTab = tabs[nextIdx];
    if (targetTab) {
      setTab(targetTab.id);
      tabRefs.current[nextIdx]?.focus();
    }
  };

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen">
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 rounded-lg border border-emerald-200 bg-emerald-900 px-4 py-3 text-sm font-medium text-white shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
          <span>{toast}</span>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToast(null)}
            className="rounded p-0.5 text-emerald-200 hover:bg-emerald-800 hover:text-white"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="m-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-950"
        >
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="space-y-4 p-6" aria-busy="true" aria-label="Loading Company Studio">
          <div className="h-24 animate-pulse rounded-xl border border-[var(--border-hairline)] bg-white" />
          <div className="h-20 animate-pulse rounded-xl border border-[var(--border-hairline)] bg-white" />
          <div className="h-64 animate-pulse rounded-xl border border-[var(--border-hairline)] bg-white" />
        </div>
      ) : null}

      {data && (
        <>
          <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-hairline)] bg-white px-6 py-4">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-balance text-lg font-bold tracking-[-0.02em] text-[var(--ink-primary)]">
                  {data.company.name} — Company Studio
                </h1>
                <span
                  className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${
                    data.company.status === 'live'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-amber-200 bg-amber-50 text-amber-950'
                  }`}
                >
                  {data.company.status === 'live' ? 'Live' : 'Draft'}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">{data.company.domain}</p>
            </div>

            <dl className="flex items-center gap-6">
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                  Coverage
                </dt>
                <dd
                  className={`font-mono text-lg font-bold tabular-nums ${
                    data.coverage.score >= 80 ? 'text-emerald-800' : 'text-amber-800'
                  }`}
                >
                  {data.coverage.score}%
                </dd>
              </div>
              <div className="h-7 w-px bg-[var(--border-hairline)]" aria-hidden="true" />
              <div>
                <dt className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ink-secondary)]">
                  Open Conflicts
                </dt>
                <dd
                  className={`font-mono text-lg font-bold tabular-nums ${
                    data.coverage.openConflicts === 0 ? 'text-emerald-800' : 'text-red-700'
                  }`}
                >
                  {data.coverage.openConflicts}
                </dd>
              </div>
            </dl>
          </header>

          <PipelineStrip
            documents={data.documents}
            cards={data.cards}
            coverage={data.coverage}
            company={data.company}
          />

          <div
            role="tablist"
            aria-label="Studio workspace sections"
            className="flex flex-wrap gap-1 border-b border-[var(--border-hairline)] bg-white px-6 pt-2"
          >
            {tabs.map((tab, idx) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  id={`studio-tab-${tab.id}`}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-controls={`studio-panel-${tab.id}`}
                  tabIndex={active ? 0 : -1}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  onClick={() => setTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-t-lg border-b-2 px-3.5 py-2.5 text-xs font-semibold transition-colors ${
                    active
                      ? 'border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] text-[var(--accent-primary-hover)]'
                      : 'border-transparent text-[var(--ink-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--ink-primary)]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                        active
                          ? 'bg-[var(--accent-primary)] text-white'
                          : 'bg-[var(--bg-muted)] text-[var(--ink-primary)]'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div
            id={`studio-panel-${activeTab}`}
            role="tabpanel"
            aria-labelledby={`studio-tab-${activeTab}`}
            className="p-6"
          >
            <StudioTabPanel
              activeTab={activeTab}
              data={data}
              cardParam={cardParam}
              focusedGapId={focusedGapId}
              freeFormPdfEnabled={Boolean(status?.features.freeFormPdfExtraction)}
              onJumpToInterview={(gapId) => {
                setFocusedGapId(gapId);
                setTab('interview');
              }}
              onRefresh={refreshAll}
              onToast={showToast}
            />
          </div>
        </>
      )}
    </main>
  );
}

export default Studio;
