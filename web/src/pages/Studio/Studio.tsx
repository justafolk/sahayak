import { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  FileText,
  Layers,
  MessageSquareText,
  Sliders,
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

/**
 * Company Studio page: Intent panel, pipeline, documents & paste-parse, cards, conflicts interview, rules, and Go-live checklist.
 */
export function Studio() {
  const { activeCompanySlug, status, fetchBootstrap } = useAppStore();
  const [data, setData] = useState<StudioKbPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<StudioTab>('overview');
  const [focusedGapId, setFocusedGapId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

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
      if (!res.ok) {
        throw new Error(`Failed to load Studio data for ${activeCompanySlug}`);
      }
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

  function handleJumpToInterview(gapId: string) {
    setFocusedGapId(gapId);
    setActiveTab('interview');
  }

  const openQuestionsCount = data
    ? data.conflicts.filter((c) => c.status === 'open').length +
      data.coverage.gaps.filter((g) => g.severity === 'missing').length
    : 0;

  const tabs: Array<{ id: StudioTab; label: string; icon: typeof ClipboardCheck; badge?: number }> = [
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
  ];

  return (
    <main className="mx-auto max-w-[1440px] space-y-5 px-5 py-6">
      {toast && (
        <div
          role="status"
          className="fixed right-5 bottom-5 z-50 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-900 px-4 py-3 text-sm font-medium text-white shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" aria-hidden="true" />
          <span>{toast}</span>
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-900">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          Loading Company Studio...
        </div>
      ) : data ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#E5E0D5] bg-white px-6 py-4">
            <div>
              <div className="flex items-center gap-2.5">
                <h1 className="text-xl font-bold tracking-[-0.02em] text-[#15181C]">
                  {data.company.name} — Company Studio
                </h1>
                <span
                  className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                    data.company.status === 'live'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-amber-200 bg-amber-50 text-amber-900'
                  }`}
                >
                  {data.company.status === 'live' ? 'Live' : 'Draft'}
                </span>
              </div>
              <p className="mt-0.5 text-sm text-[#535A63]">{data.company.domain}</p>
            </div>

            <div className="flex items-center gap-3">
              <div className="rounded-xl border border-[#E5E0D5] bg-[#FAF8F4] px-4 py-2 text-right">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#535A63]">Coverage</p>
                <p
                  className={`font-mono text-lg font-bold tabular-nums ${
                    data.coverage.score >= 80 ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {data.coverage.score}%
                </p>
              </div>
              <div className="rounded-xl border border-[#E5E0D5] bg-[#FAF8F4] px-4 py-2 text-right">
                <p className="text-[11px] font-semibold uppercase tracking-wide text-[#535A63]">Open Conflicts</p>
                <p
                  className={`font-mono text-lg font-bold tabular-nums ${
                    data.coverage.openConflicts === 0 ? 'text-emerald-700' : 'text-red-700'
                  }`}
                >
                  {data.coverage.openConflicts}
                </p>
              </div>
            </div>
          </div>

          <PipelineStrip
            documents={data.documents}
            cards={data.cards}
            coverage={data.coverage}
            company={data.company}
          />

          <nav aria-label="Studio sections" className="flex flex-wrap gap-2 border-b border-[#E5E0D5] pb-3.5">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition-all ${
                    active
                      ? 'bg-[#0D5C63] text-white'
                      : 'border border-[#E5E0D5] bg-white text-[#535A63] hover:bg-[#FAF8F4] hover:text-[#15181C]'
                  }`}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span>{tab.label}</span>
                  {tab.badge !== undefined && (
                    <span
                      className={`rounded-full px-2 py-0.5 font-mono text-xs font-semibold tabular-nums ${
                        active ? 'bg-[#09464C] text-white' : 'bg-[#F6F4EF] text-[#15181C]'
                      }`}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {activeTab === 'overview' && (
            <div className="space-y-6">
              <IntentPanel />
              <CoverageChecklist
                company={data.company}
                coverage={data.coverage}
                onJumpToInterview={handleJumpToInterview}
                onRefresh={refreshAll}
                onToast={showToast}
              />
            </div>
          )}

          {activeTab === 'documents' && (
            <DocumentsAndParse
              companySlug={data.company.slug}
              documents={data.documents}
              freeFormPdfEnabled={Boolean(status?.features.freeFormPdfExtraction)}
              onParsed={() => {
                void refreshAll();
              }}
              onToast={showToast}
            />
          )}

          {activeTab === 'cards' && (
            <KnowledgeCards
              cards={data.cards}
              products={data.products}
              onCardUpdated={refreshAll}
              onToast={showToast}
            />
          )}

          {activeTab === 'interview' && (
            <ConflictsInterview
              companySlug={data.company.slug}
              conflicts={data.conflicts}
              gaps={data.coverage.gaps}
              initialGapId={focusedGapId}
              onResolved={refreshAll}
              onToast={showToast}
            />
          )}

          {activeTab === 'rules' && (
            <RulesEditor
              companySlug={data.company.slug}
              initialRules={data.rules}
              onSaved={refreshAll}
              onToast={showToast}
            />
          )}
        </>
      ) : null}
    </main>
  );
}

export default Studio;
