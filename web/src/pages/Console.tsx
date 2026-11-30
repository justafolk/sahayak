import { useCallback, useEffect, useState } from 'react';
import { Headphones } from 'lucide-react';
import { CaseBriefPanel } from '../components/console/CaseBriefPanel';
import { CaseTranscriptComposer } from '../components/console/CaseTranscriptComposer';
import { ConsoleTelemetryBar } from '../components/console/ConsoleTelemetryBar';
import { EscalationQueue } from '../components/console/EscalationQueue';
import {
  sortCases,
  type CaseMessage,
  type CaseSummary,
  type DashboardStats,
} from '../components/console/types';
import { useAppStore } from '../store/appStore';

/**
 * Agent Console master-detail workbench with live SSE escalation queue, brief, and human take-over.
 */
export function Console() {
  const runtimeStatus = useAppStore((s) => s.status);
  const autoTranslationEnabled = runtimeStatus?.features.autoTranslation ?? false;

  const [cases, setCases] = useState<CaseSummary[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedCase, setSelectedCase] = useState<CaseSummary | null>(null);
  const [messages, setMessages] = useState<CaseMessage[]>([]);
  const [dashboard, setDashboard] = useState<DashboardStats | null>(null);
  const [sseConnected, setSseConnected] = useState(false);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  const [replyText, setReplyText] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const [showKbForm, setShowKbForm] = useState(false);
  const [kbTitle, setKbTitle] = useState('');
  const [kbType, setKbType] = useState('fix_flow');
  const [kbSnippet, setKbSnippet] = useState('');
  const [createdKbCardId, setCreatedKbCardId] = useState<string | null>(null);

  const fetchCasesAndDashboard = useCallback(async () => {
    try {
      const [casesRes, dashRes] = await Promise.all([fetch('/api/cases'), fetch('/api/dashboard')]);
      if (casesRes.ok) {
        const data = (await casesRes.json()) as { cases: CaseSummary[] };
        const sorted = sortCases(data.cases);
        setCases(sorted);
        setSelectedId((prev) => prev ?? sorted[0]?.id ?? null);
      }
      if (dashRes.ok) {
        const dash = (await dashRes.json()) as DashboardStats;
        setDashboard(dash);
      }
    } catch {
      // Ignore transient network errors during initial load
    }
  }, []);

  const fetchCaseDetail = useCallback(async (caseId: string) => {
    try {
      const res = await fetch(`/api/cases/${caseId}`);
      if (!res.ok) return;
      const data = (await res.json()) as { case: CaseSummary; messages: CaseMessage[] };
      setSelectedCase(data.case);
      setMessages(data.messages);
      setKbTitle(data.case.brief.summary || `Resolution for ${data.case.id}`);
      setKbSnippet(data.case.brief.suggestedNextAction || data.case.brief.summary || '');
      setCreatedKbCardId(null);
      setShowKbForm(false);
    } catch {
      // Ignore transient errors
    }
  }, []);

  useEffect(() => {
    void fetchCasesAndDashboard();
  }, [fetchCasesAndDashboard]);

  useEffect(() => {
    if (selectedId) {
      void fetchCaseDetail(selectedId);
    } else {
      setSelectedCase(null);
      setMessages([]);
    }
  }, [selectedId, fetchCaseDetail]);

  useEffect(() => {
    const es = new EventSource('/api/console/stream');
    es.addEventListener('connected', () => setSseConnected(true));
    es.addEventListener('case_created', (evt) => {
      try {
        const incoming = JSON.parse((evt as MessageEvent<string>).data) as CaseSummary;
        setCases((prev) => sortCases([incoming, ...prev.filter((c) => c.id !== incoming.id)]));
        setHighlightedId(incoming.id);
        setSelectedId((prev) => prev ?? incoming.id);
        void fetchCasesAndDashboard();
      } catch {
        // Ignore malformed SSE payload
      }
    });
    es.addEventListener('case_updated', (evt) => {
      try {
        const updated = JSON.parse((evt as MessageEvent<string>).data) as CaseSummary;
        setCases((prev) => sortCases(prev.map((c) => (c.id === updated.id ? updated : c))));
        setSelectedCase((prev) => (prev?.id === updated.id ? updated : prev));
        void fetchCasesAndDashboard();
      } catch {
        // Ignore malformed SSE payload
      }
    });
    es.addEventListener('case_message', (evt) => {
      try {
        const payload = JSON.parse((evt as MessageEvent<string>).data) as {
          caseId: string;
          message: CaseMessage;
        };
        setMessages((prev) => {
          if (selectedId !== payload.caseId) return prev;
          if (prev.some((m) => m.id === payload.message.id)) return prev;
          return [...prev, payload.message];
        });
      } catch {
        // Ignore malformed SSE payload
      }
    });
    es.onerror = () => setSseConnected(false);

    return () => es.close();
  }, [selectedId, fetchCasesAndDashboard]);

  const handleTakeOver = async () => {
    if (!selectedCase) return;
    setBusyAction('take');
    setFeedback(null);
    try {
      const res = await fetch(`/api/cases/${selectedCase.id}/take`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ agentName: 'Agent Asha' }),
      });
      if (!res.ok) throw new Error('Failed to take over case');
      const data = (await res.json()) as { case: CaseSummary };
      setSelectedCase(data.case);
      setCases((prev) => sortCases(prev.map((c) => (c.id === data.case.id ? data.case : c))));
      setFeedback({ kind: 'ok', text: 'You joined this thread. Customer notified.' });
      void fetchCasesAndDashboard();
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to take over case',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendMessage = async (textToSend: string, quickReplyId?: string) => {
    if (!selectedCase || !textToSend.trim()) return;
    setBusyAction('message');
    setFeedback(null);
    try {
      const res = await fetch(`/api/cases/${selectedCase.id}/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: textToSend.trim(),
          lang: selectedCase.lang,
          quickReplyId,
        }),
      });
      if (!res.ok) throw new Error('Failed to send message');
      const data = (await res.json()) as { message: CaseMessage };
      setMessages((prev) =>
        prev.some((m) => m.id === data.message.id) ? prev : [...prev, data.message],
      );
      if (!quickReplyId) setReplyText('');
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to send message',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleResolve = async () => {
    if (!selectedCase) return;
    setBusyAction('resolve');
    setFeedback(null);
    try {
      const res = await fetch(`/api/cases/${selectedCase.id}/resolve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ summary: selectedCase.brief.suggestedNextAction }),
      });
      if (!res.ok) throw new Error('Failed to resolve case');
      const data = (await res.json()) as { case: CaseSummary };
      setSelectedCase(data.case);
      setCases((prev) => sortCases(prev.map((c) => (c.id === data.case.id ? data.case : c))));
      setFeedback({ kind: 'ok', text: 'Case marked as resolved.' });
      void fetchCasesAndDashboard();
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to resolve case',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddToKb = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCase || !kbTitle.trim()) return;
    setBusyAction('kb');
    setFeedback(null);
    try {
      const res = await fetch(`/api/cases/${selectedCase.id}/add-to-kb`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: kbTitle.trim(),
          type: kbType,
          snippet: kbSnippet.trim() || kbTitle.trim(),
        }),
      });
      if (!res.ok) throw new Error('Failed to create draft KB card');
      const data = (await res.json()) as { card: { id: string } };
      setCreatedKbCardId(data.card.id);
      setShowKbForm(false);
      setFeedback({
        kind: 'ok',
        text: `Draft KB card ${data.card.id} added to Studio review queue.`,
      });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to add to Knowledge Base',
      });
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="flex min-h-screen flex-col lg:h-screen lg:overflow-hidden"
    >
      <ConsoleTelemetryBar dashboard={dashboard} sseConnected={sseConnected} />

      <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[340px_1fr]">
        <EscalationQueue
          cases={cases}
          selectedId={selectedId}
          highlightedId={highlightedId}
          onSelectCase={(id) => {
            setSelectedId(id);
            if (highlightedId === id) setHighlightedId(null);
          }}
        />

        <div className="min-h-0 overflow-y-auto overscroll-contain bg-white">
          {!selectedCase ? (
            <div className="flex h-full min-h-[360px] flex-col items-center justify-center p-10 text-center">
              <Headphones className="h-8 w-8 text-[var(--ink-secondary)]" aria-hidden="true" />
              <h2 className="mt-2 text-base font-bold text-[var(--ink-primary)]">
                Select a case to inspect its brief
              </h2>
              <p className="mt-1 max-w-md text-sm text-[var(--ink-secondary)]">
                Structured facts, annotated device frames, dual-language transcript, and take-over
                controls will appear here.
              </p>
            </div>
          ) : (
            <>
              <CaseBriefPanel
                selectedCase={selectedCase}
                busyAction={busyAction}
                feedback={feedback}
                createdKbCardId={createdKbCardId}
                showKbForm={showKbForm}
                kbTitle={kbTitle}
                kbType={kbType}
                kbSnippet={kbSnippet}
                onTakeOver={() => void handleTakeOver()}
                onResolve={() => void handleResolve()}
                onToggleKbForm={() => setShowKbForm((v) => !v)}
                onKbTitleChange={setKbTitle}
                onKbTypeChange={setKbType}
                onKbSnippetChange={setKbSnippet}
                onSubmitKbForm={(e) => void handleAddToKb(e)}
              />

              <CaseTranscriptComposer
                selectedCase={selectedCase}
                messages={messages}
                replyText={replyText}
                busyAction={busyAction}
                autoTranslationEnabled={autoTranslationEnabled}
                onReplyTextChange={setReplyText}
                onSendMessage={(text, qrId) => void handleSendMessage(text, qrId)}
              />
            </>
          )}
        </div>
      </div>
    </main>
  );
}
