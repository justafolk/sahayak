import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BookPlus,
  CheckCircle2,
  Clock,
  ExternalLink,
  Headphones,
  Languages,
  MessageSquare,
  Phone,
  Send,
  ShieldAlert,
  Sparkles,
  UserCheck,
  Volume2,
  XCircle,
} from 'lucide-react';
import { useAppStore } from '../store/appStore';

interface VisionFact {
  key: string;
  value: string;
  confidence: number;
  bbox?: number[];
}

interface EscalationBrief {
  companySlug: string;
  companyName: string;
  channel: string;
  lang: string;
  script: string;
  product: string | null;
  summary: string;
  facts: Array<{ key: string; value: string; confidence?: number }>;
  images: Array<{ photoId: string; facts: VisionFact[] }>;
  stepsTried: Array<{ step: string; outcome: 'done' | 'not_done' | 'pending' }>;
  kbCards: Array<{ id: string; title: string; sourceRef: string }>;
  sentiment: 'frustrated' | 'neutral' | 'calm';
  confidence: number;
  suggestedNextAction: string;
  resolutionSummary?: string;
}

interface CaseSummary {
  id: string;
  sessionId: string;
  status: 'open' | 'taken' | 'resolved';
  urgency: number;
  assignedAgent: string | null;
  createdAt: string;
  channel: string;
  lang: string;
  companySlug: string;
  companyName: string;
  product: string | null;
  summary: string;
  sentiment: 'frustrated' | 'neutral' | 'calm';
  brief: EscalationBrief;
}

interface CaseMessage {
  id: string;
  sender: 'user' | 'agent' | 'human';
  text_masked: string;
  translation_en: string | null;
  audio_ref: string | null;
  lang: string;
  at: string;
}

interface DashboardStats {
  resolvedByAi: number;
  escalated: number;
  openCases: number;
  topIssues: Array<{ issue: string; count: number }>;
  languagesUsed: Array<{ lang: string; count: number }>;
}

interface QuickReply {
  id: string;
  label: string;
  en: string;
  hi: string;
  mr: string;
}

const QUICK_REPLIES: QuickReply[] = [
  {
    id: 'joined',
    label: 'Joined',
    en: 'Hello, I am a support specialist taking over your case now.',
    hi: 'नमस्ते, मैं सपोर्ट विशेषज्ञ हूँ और अब आपकी केस संभाल रहा हूँ।',
    mr: 'नमस्कार, मी सपोर्ट तज्ज्ञ आहे आणि आता तुमची केस पाहत आहे.',
  },
  {
    id: 'tech_visit',
    label: 'Technician visit',
    en: 'We are scheduling a technician visit to inspect your line.',
    hi: 'हम आपकी लाइन की जांच के लिए तकनीशियन भेज रहे हैं।',
    mr: 'तुमच्या लाईनची तपासणी करण्यासाठी आम्ही तंत्रज्ञ पाठवत आहोत.',
  },
  {
    id: 'slot_confirm',
    label: 'Confirm slot',
    en: 'Will tomorrow between 10 AM and 1 PM work for the visit?',
    hi: 'क्या कल सुबह 10 से दोपहर 1 बजे के बीच का समय ठीक रहेगा?',
    mr: 'उद्या सकाळी १० ते दुपारी १ ही वेळ तुमच्यासाठी सोयीची आहे का?',
  },
  {
    id: 'safety_reminder',
    label: 'Safety reminder',
    en: 'Please do not open the device or touch the fibre cable.',
    hi: 'कृपया डिवाइस न खोलें और फाइबर केबल को हाथ न लगाएं।',
    mr: 'कृपया डिव्हाइस उघडू नका आणि फायबर केबलला हात लावू नका.',
  },
  {
    id: 'power_check',
    label: 'Power check',
    en: 'Please confirm the power adapter is firmly plugged in.',
    hi: 'कृपया जांच लें कि पावर एडॉप्टर ठीक से लगा हुआ है।',
    mr: 'कृपया पॉवर अ‍ॅडॉप्टर नीट लावले आहे का ते तपासा.',
  },
  {
    id: 'area_outage',
    label: 'Area outage',
    en: 'There is a maintenance outage in your area; service will resume soon.',
    hi: 'आपके क्षेत्र में मेंटेनेंस चल रहा है, सेवा जल्द शुरू होगी।',
    mr: 'तुमच्या भागात दुरुस्तीचे काम सुरू आहे, सेवा लवकरच सुरू होईल.',
  },
  {
    id: 'ticket_shared',
    label: 'Ticket shared',
    en: 'Your priority ticket is logged and you will receive SMS updates.',
    hi: 'आपका प्रायोरिटी टिकट दर्ज हो गया है, आपको SMS अपडेट मिलेंगे।',
    mr: 'तुमची प्रायोरिटी तक्रार नोंदवली आहे, तुम्हाला SMS अपडेट मिळतील.',
  },
  {
    id: 'billing_review',
    label: 'Billing review',
    en: 'I am checking your billing account and will update you shortly.',
    hi: 'मैं आपका बिलिंग खाता जांच रहा हूँ और अभी जानकारी देता हूँ।',
    mr: 'मी तुमचे बिलिंग खाते तपासत आहे आणि लगेच माहिती देतो.',
  },
  {
    id: 'confirm_working',
    label: 'Confirm working',
    en: 'Is your connection working normally now?',
    hi: 'क्या आपका कनेक्शन अब सामान्य रूप से चल रहा है?',
    mr: 'तुमचे कनेक्शन आता व्यवस्थित सुरू आहे का?',
  },
  {
    id: 'closing',
    label: 'Closing',
    en: 'Thank you for your patience. Reach out anytime if you need help.',
    hi: 'धैर्य रखने के लिए धन्यवाद। किसी भी मदद के लिए कभी भी संपर्क करें।',
    mr: 'संयम ठेवल्याबद्दल धन्यवाद. मदतीसाठी कधीही संपर्क साधा.',
  },
];

function sortCases(list: CaseSummary[]): CaseSummary[] {
  return [...list].sort((a, b) => {
    if (b.urgency !== a.urgency) return b.urgency - a.urgency;
    return a.createdAt.localeCompare(b.createdAt);
  });
}

function langBadgeLabel(lang: string): string {
  switch (lang) {
    case 'mr':
      return 'MR';
    case 'hi':
      return 'HI';
    case 'hinglish':
      return 'HINGLISH';
    default:
      return 'EN';
  }
}

function getQuickReplyText(reply: QuickReply, lang: string): string {
  if (lang === 'mr') return reply.mr;
  if (lang === 'hi' || lang === 'hinglish') return reply.hi;
  return reply.en;
}

function statusPillClass(status: CaseSummary['status']): string {
  if (status === 'resolved') return 'bg-emerald-100 text-emerald-800';
  if (status === 'taken') return 'bg-teal-100 text-teal-800';
  return 'bg-amber-100 text-amber-900';
}

function urgencyBadgeClass(urgency: number): string {
  if (urgency >= 4) return 'bg-red-100 text-red-800';
  if (urgency === 3) return 'bg-amber-100 text-amber-900';
  return 'bg-slate-200 text-slate-800';
}

/**
 * Agent Console workspace: live SSE escalation queue, structured case brief,
 * human take-over with multilingual quick replies, and mini DB dashboard.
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
      const [casesRes, dashRes] = await Promise.all([
        fetch('/api/cases'),
        fetch('/api/dashboard'),
      ]);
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
      const data = (await res.json()) as {
        case: CaseSummary;
        messages: CaseMessage[];
      };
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
    es.addEventListener('connected', () => {
      setSseConnected(true);
    });
    es.addEventListener('case_created', (evt) => {
      try {
        const incoming = JSON.parse((evt as MessageEvent<string>).data) as CaseSummary;
        setCases((prev) => {
          const without = prev.filter((c) => c.id !== incoming.id);
          return sortCases([incoming, ...without]);
        });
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
        setCases((prev) =>
          sortCases(prev.map((c) => (c.id === updated.id ? updated : c))),
        );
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
    es.onerror = () => {
      setSseConnected(false);
    };

    return () => {
      es.close();
    };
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
      if (!quickReplyId) {
        setReplyText('');
      }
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
      setFeedback({ kind: 'ok', text: `Draft KB card ${data.card.id} added to Studio review queue.` });
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Unable to add to Knowledge Base',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const audioRefs = useMemo(
    () => messages.filter((m): m is CaseMessage & { audio_ref: string } => Boolean(m.audio_ref)),
    [messages],
  );

  return (
    <main className="mx-auto max-w-7xl space-y-4 px-4 py-5">
      {/* Mini Dashboard Strip */}
      <section aria-label="Console metrics" className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Resolved by AI</p>
          <p className="mt-1 text-2xl font-bold text-emerald-700">
            {dashboard?.resolvedByAi ?? 0}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Escalated Cases</p>
          <div className="mt-1 flex items-baseline gap-2">
            <p className="text-2xl font-bold text-slate-900">{dashboard?.escalated ?? 0}</p>
            <span className="text-xs font-medium text-amber-800">
              {dashboard?.openCases ?? 0} open
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Top Issues</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {dashboard?.topIssues.length ? (
              dashboard.topIssues.slice(0, 2).map((item) => (
                <span
                  key={item.issue}
                  className="inline-flex max-w-full items-center gap-1 truncate rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700"
                  title={item.issue}
                >
                  <span className="truncate">{item.issue}</span>
                  <span className="text-slate-500">({item.count})</span>
                </span>
              ))
            ) : (
              <span className="text-xs text-slate-400">No escalations yet</span>
            )}
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-xs font-medium text-slate-500">Languages Used</p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {dashboard?.languagesUsed.length ? (
              dashboard.languagesUsed.map((l) => (
                <span
                  key={l.lang}
                  className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-teal-800"
                >
                  <Languages className="h-3 w-3" aria-hidden="true" />
                  {langBadgeLabel(l.lang)} · {l.count}
                </span>
              ))
            ) : (
              <span className="text-xs text-slate-400">No sessions yet</span>
            )}
          </div>
        </div>
      </section>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Live Escalation Queue */}
        <aside className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Headphones className="h-4 w-4 text-teal-700" aria-hidden="true" />
              <h1 className="text-base font-semibold text-slate-900">Escalation Queue</h1>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium ${
                sseConnected
                  ? 'bg-emerald-100 text-emerald-800'
                  : 'bg-slate-100 text-slate-600'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  sseConnected ? 'bg-emerald-600' : 'bg-slate-400'
                }`}
              />
              {sseConnected ? 'Live SSE' : 'Connecting'}
            </span>
          </div>

          {cases.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-200 p-6 text-center">
              <p className="text-sm font-medium text-slate-700">No escalated cases</p>
              <p className="mt-1 text-xs text-slate-500">
                Escalate a call (e.g. Marathi LOS red light or “talk to a human”) and the brief will
                appear here in real time.
              </p>
            </div>
          ) : (
            <ul className="space-y-2" aria-label="Escalated cases">
              {cases.map((c) => {
                const isSelected = c.id === selectedId;
                const isHighlighted = c.id === highlightedId;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedId(c.id);
                        if (highlightedId === c.id) setHighlightedId(null);
                      }}
                      className={`w-full rounded-xl border p-3.5 text-left transition-all ${
                        isSelected
                          ? 'border-[#0D5C63] bg-[#E8F3F3]/70'
                          : isHighlighted
                            ? 'border-amber-400 bg-amber-50'
                            : 'border-[#E5E0D5] bg-white hover:bg-[#FAF8F4]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`inline-flex items-center rounded px-1.5 py-0.5 text-[11px] font-bold ${urgencyBadgeClass(
                              c.urgency,
                            )}`}
                          >
                            P{c.urgency}
                          </span>
                          <span className="inline-flex items-center gap-1 rounded bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-800">
                            {c.channel === 'whatsapp-sim' ? (
                              <MessageSquare className="h-3 w-3 text-emerald-700" aria-hidden="true" />
                            ) : (
                              <Phone className="h-3 w-3 text-teal-700" aria-hidden="true" />
                            )}
                            {langBadgeLabel(c.lang)}
                          </span>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] font-medium capitalize ${statusPillClass(
                            c.status,
                          )}`}
                        >
                          {c.status}
                        </span>
                      </div>

                      <p className="mt-1.5 line-clamp-2 text-sm font-medium text-slate-900">
                        {c.summary}
                      </p>

                      <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                        <span>
                          {c.companyName}
                          {c.product ? ` · ${c.product}` : ''}
                        </span>
                        <span className="inline-flex items-center gap-1">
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
        </aside>

        {/* Case Brief & Take-Over Panel */}
        <section className="space-y-4 lg:col-span-8">
          {!selectedCase ? (
            <div className="rounded-xl border border-slate-200 bg-white p-10 text-center shadow-xs">
              <Headphones className="mx-auto h-8 w-8 text-slate-400" aria-hidden="true" />
              <h2 className="mt-2 text-base font-semibold text-slate-900">
                Select a case to view its brief
              </h2>
              <p className="mt-1 text-sm text-slate-600">
                Structured facts, annotated photos, dual-language transcript, and take-over controls
                will appear here.
              </p>
            </div>
          ) : (
            <>
              {/* Brief Header + Actions */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-semibold text-slate-900">
                        {selectedCase.companyName}
                      </h2>
                      <span className="rounded bg-slate-100 px-2 py-0.5 text-xs font-mono text-slate-700">
                        {selectedCase.id}
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${statusPillClass(
                          selectedCase.status,
                        )}`}
                      >
                        {selectedCase.status}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 text-xs font-bold ${urgencyBadgeClass(
                          selectedCase.urgency,
                        )}`}
                      >
                        Urgency {selectedCase.urgency}/5
                      </span>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                      <span className="inline-flex items-center gap-1">
                        {selectedCase.channel === 'whatsapp-sim' ? (
                          <MessageSquare className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        ) : (
                          <Phone className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                        )}
                        Channel: <strong className="text-slate-900">{selectedCase.channel}</strong>
                      </span>
                      <span>
                        Language:{' '}
                        <strong className="text-slate-900">
                          {langBadgeLabel(selectedCase.lang)}
                        </strong>
                      </span>
                      {selectedCase.product && (
                        <span>
                          Product: <strong className="text-slate-900">{selectedCase.product}</strong>
                        </span>
                      )}
                      {selectedCase.assignedAgent && (
                        <span>
                          Assigned:{' '}
                          <strong className="text-teal-800">{selectedCase.assignedAgent}</strong>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {selectedCase.status === 'open' && (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={handleTakeOver}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50"
                      >
                        <UserCheck className="h-4 w-4" aria-hidden="true" />
                        Take over
                      </button>
                    )}
                    {selectedCase.status !== 'resolved' && (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={handleResolve}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-700 bg-emerald-50 px-3.5 py-2 text-sm font-medium text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                        Resolve
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => setShowKbForm((v) => !v)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <BookPlus className="h-4 w-4 text-teal-700" aria-hidden="true" />
                      Add to Knowledge Base
                    </button>
                  </div>
                </div>

                {feedback && (
                  <div
                    role="status"
                    className={`mt-3 flex items-center justify-between rounded-lg px-3 py-2 text-xs font-medium ${
                      feedback.kind === 'ok'
                        ? 'bg-emerald-50 text-emerald-900'
                        : 'bg-red-50 text-red-900'
                    }`}
                  >
                    <span>{feedback.text}</span>
                    {createdKbCardId && (
                      <Link
                        to={`/studio?card=${createdKbCardId}`}
                        className="inline-flex items-center gap-1 font-semibold text-teal-800 underline"
                      >
                        Open in Studio
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </Link>
                    )}
                  </div>
                )}

                {/* Add to KB inline form */}
                {showKbForm && (
                  <form
                    onSubmit={handleAddToKb}
                    className="mt-4 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-slate-900">
                        Create Draft KB Card (Source: Case #{selectedCase.id})
                      </h3>
                      <button
                        type="button"
                        onClick={() => setShowKbForm(false)}
                        className="text-xs text-slate-500 hover:text-slate-800"
                      >
                        Cancel
                      </button>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <label className="block sm:col-span-2">
                        <span className="text-xs font-medium text-slate-700">Title</span>
                        <input
                          type="text"
                          required
                          value={kbTitle}
                          onChange={(e) => setKbTitle(e.target.value)}
                          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                        />
                      </label>
                      <label className="block">
                        <span className="text-xs font-medium text-slate-700">Card Type</span>
                        <select
                          value={kbType}
                          onChange={(e) => setKbType(e.target.value)}
                          className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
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
                      <span className="text-xs font-medium text-slate-700">Snippet / Resolution</span>
                      <textarea
                        rows={2}
                        value={kbSnippet}
                        onChange={(e) => setKbSnippet(e.target.value)}
                        className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                      />
                    </label>
                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={busyAction !== null}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50"
                      >
                        <BookPlus className="h-4 w-4" aria-hidden="true" />
                        Save Draft to Studio
                      </button>
                    </div>
                  </form>
                )}

                {/* Summary + Suggested Next Action */}
                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3">
                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 md:col-span-2">
                    <p className="text-xs font-medium text-slate-500">Issue Summary</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {selectedCase.brief.summary}
                    </p>
                    <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-teal-800">
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      Suggested Next Action: {selectedCase.brief.suggestedNextAction}
                    </p>
                  </div>

                  <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <p className="text-xs font-medium text-slate-500">Signals</p>
                    <div className="mt-1.5 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600">Sentiment</span>
                        <span className="inline-flex items-center gap-1 font-semibold capitalize text-slate-900">
                          {selectedCase.brief.sentiment === 'frustrated' && (
                            <AlertTriangle className="h-3.5 w-3.5 text-red-600" aria-hidden="true" />
                          )}
                          {selectedCase.brief.sentiment}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-slate-600">Confidence</span>
                        <span className="font-semibold text-slate-900">
                          {Math.round(selectedCase.brief.confidence * 100)}%
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Extracted Facts + Steps Tried + KB Cards */}
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Extracted Facts
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {selectedCase.brief.facts.length > 0 ? (
                        selectedCase.brief.facts.map((fact) => (
                          <span
                            key={`${fact.key}-${fact.value}`}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800"
                          >
                            <span className="text-slate-500">{fact.key}:</span>
                            <span className="font-semibold">{fact.value}</span>
                          </span>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">No structured facts captured</span>
                      )}
                    </div>

                    <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Steps Tried
                    </h3>
                    <ul className="mt-2 space-y-1.5">
                      {selectedCase.brief.stepsTried.length > 0 ? (
                        selectedCase.brief.stepsTried.map((step, idx) => (
                          <li
                            key={`${step.step}-${idx}`}
                            className="flex items-center gap-2 text-xs text-slate-800"
                          >
                            {step.outcome === 'done' ? (
                              <CheckCircle2
                                className="h-4 w-4 shrink-0 text-emerald-600"
                                aria-hidden="true"
                              />
                            ) : step.outcome === 'not_done' ? (
                              <XCircle
                                className="h-4 w-4 shrink-0 text-red-600"
                                aria-hidden="true"
                              />
                            ) : (
                              <Clock
                                className="h-4 w-4 shrink-0 text-amber-600"
                                aria-hidden="true"
                              />
                            )}
                            <span>{step.step}</span>
                          </li>
                        ))
                      ) : (
                        <li className="text-xs text-slate-400">Escalated before troubleshooting steps</li>
                      )}
                    </ul>

                    <h3 className="mt-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      KB Articles Cited
                    </h3>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {selectedCase.brief.kbCards.length > 0 ? (
                        selectedCase.brief.kbCards.map((card) => (
                          <Link
                            key={card.id}
                            to={`/studio?card=${card.id}`}
                            className="inline-flex items-center gap-1 rounded-md border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-medium text-teal-800 hover:bg-teal-100"
                          >
                            <span>{card.title}</span>
                            <span className="text-teal-600">({card.sourceRef})</span>
                            <ExternalLink className="h-3 w-3" aria-hidden="true" />
                          </Link>
                        ))
                      ) : (
                        <span className="text-xs text-slate-400">No KB cards cited</span>
                      )}
                    </div>
                  </div>

                  {/* Annotated Images */}
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Annotated Media
                    </h3>
                    {selectedCase.brief.images.length > 0 ? (
                      <div className="mt-2 space-y-3">
                        {selectedCase.brief.images.map((img) => {
                          const bboxFacts = img.facts.filter(
                            (f): f is VisionFact & { bbox: [number, number, number, number] } =>
                              Array.isArray(f.bbox) && f.bbox.length === 4,
                          );
                          return (
                            <div
                              key={img.photoId}
                              className="relative aspect-[16/9] w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-950"
                            >
                              <img
                                src={`/demo-assets/photos/${img.photoId}.svg`}
                                alt={`Customer photo ${img.photoId}`}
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
                                    const stroke = fact.value.includes('red')
                                      ? '#ef4444'
                                      : '#14b8a6';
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
                    ) : (
                      <div className="mt-2 rounded-lg border border-dashed border-slate-200 p-6 text-center text-xs text-slate-400">
                        No photos attached to this case
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Audio Player + Dual-Language Masked Transcript */}
              <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    Dual-Language Transcript (PII Masked)
                  </h3>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                    <ShieldAlert className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                    Original + English
                  </span>
                </div>

                {audioRefs.length > 0 && (
                  <div className="mt-3 space-y-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
                    <p className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                      <Volume2 className="h-4 w-4 text-teal-700" aria-hidden="true" />
                      Original Customer Audio
                    </p>
                    {audioRefs.map((m) => (
                      <audio key={m.id} controls src={m.audio_ref} className="h-9 w-full">
                        <track kind="captions" />
                      </audio>
                    ))}
                  </div>
                )}

                <div className="mt-3 max-h-80 space-y-2.5 overflow-y-auto pr-1">
                  {messages.map((m) => {
                    const showTranslation =
                      m.translation_en &&
                      m.translation_en.trim() !== m.text_masked.trim();
                    return (
                      <div
                        key={m.id}
                        className={`rounded-lg border p-3 ${
                          m.sender === 'human'
                            ? 'border-teal-200 bg-teal-50/70'
                            : m.sender === 'agent'
                              ? 'border-slate-200 bg-slate-50'
                              : 'border-slate-200 bg-white'
                        }`}
                      >
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold capitalize text-slate-900">
                            {m.sender === 'human'
                              ? 'Human Agent'
                              : m.sender === 'agent'
                                ? 'Sahayak AI'
                                : 'Customer'}
                          </span>
                          <div className="flex items-center gap-2 text-slate-500">
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-slate-700">
                              {m.lang}
                            </span>
                            <span>
                              {new Date(m.at).toLocaleTimeString([], {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </div>
                        </div>
                        <p className="mt-1 text-sm text-slate-900">{m.text_masked}</p>
                        {showTranslation && (
                          <p className="mt-1 text-xs text-slate-600">
                            <span className="font-medium text-slate-500">EN: </span>
                            {m.translation_en}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Take-over Composer: Quick Replies + Free Text */}
                <div className="mt-4 border-t border-slate-200 pt-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Quick Replies ({langBadgeLabel(selectedCase.lang)})
                    </h4>
                    {!autoTranslationEnabled && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-900">
                        Key not set. Add OPENROUTER_API_KEY to enable.
                      </span>
                    )}
                  </div>

                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {QUICK_REPLIES.map((qr) => {
                      const localized = getQuickReplyText(qr, selectedCase.lang);
                      return (
                        <button
                          key={qr.id}
                          type="button"
                          disabled={busyAction !== null}
                          onClick={() => handleSendMessage(localized, qr.id)}
                          title={`${localized} (${qr.en})`}
                          className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:border-teal-600 hover:bg-teal-50 disabled:opacity-50"
                        >
                          {qr.label}
                        </button>
                      );
                    })}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleSendMessage(replyText);
                    }}
                    className="mt-3 flex gap-2"
                  >
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder={
                        autoTranslationEnabled
                          ? `Reply to customer (auto-translated to ${langBadgeLabel(
                              selectedCase.lang,
                            )})...`
                          : 'Type a message (sent as typed without auto-translation)...'
                      }
                      className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-teal-600 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={busyAction !== null || !replyText.trim()}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:opacity-50"
                    >
                      <Send className="h-4 w-4" aria-hidden="true" />
                      Send
                    </button>
                  </form>
                </div>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  );
}
