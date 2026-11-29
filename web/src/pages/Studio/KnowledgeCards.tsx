import { useMemo, useState } from 'react';
import { CheckCircle2, Edit3, History, Save, X } from 'lucide-react';
import type { CardStatus, CardType, KbCard, StudioProduct } from './types';

interface KnowledgeCardsProps {
  cards: KbCard[];
  products: StudioProduct[];
  onCardUpdated: () => Promise<void>;
  onToast: (message: string) => void;
}

const STATUS_BADGE: Record<CardStatus, string> = {
  verified: 'bg-emerald-100 text-emerald-900 border-emerald-200',
  draft: 'bg-amber-100 text-amber-900 border-amber-200',
  conflict: 'bg-red-100 text-red-900 border-red-200',
};

/**
 * Filterable Knowledge Cards browser with inline editing, Verify action, and version history.
 */
export function KnowledgeCards({ cards, products, onCardUpdated, onToast }: KnowledgeCardsProps) {
  const [typeFilter, setTypeFilter] = useState<'all' | CardType>('all');
  const [productFilter, setProductFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | CardStatus>('all');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSnippet, setEditSnippet] = useState('');
  const [editFieldsJson, setEditFieldsJson] = useState('');
  const [editReason, setEditReason] = useState('');
  const [historyOpenId, setHistoryOpenId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    return cards.filter((c) => {
      if (typeFilter !== 'all' && c.type !== typeFilter) return false;
      if (productFilter !== 'all' && c.productId !== productFilter) return false;
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      return true;
    });
  }, [cards, typeFilter, productFilter, statusFilter]);

  function startEdit(card: KbCard) {
    setEditingId(card.id);
    setEditTitle(card.title);
    setEditSnippet(card.snippet);
    setEditFieldsJson(JSON.stringify(card.fields, null, 2));
    setEditReason('');
    setEditError(null);
  }

  async function saveEdit(cardId: string) {
    setSaving(true);
    setEditError(null);
    try {
      const parsedFields = JSON.parse(editFieldsJson) as Record<string, unknown>;
      const res = await fetch(`/api/kb/cards/${cardId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: editTitle,
          snippet: editSnippet,
          fields: parsedFields,
          reason: editReason || 'Edited in Company Studio',
        }),
      });
      if (!res.ok) {
        const err = (await res.json()) as { error?: string };
        throw new Error(err.error ?? 'Failed to update card');
      }
      setEditingId(null);
      await onCardUpdated();
      onToast('Card updated and new version recorded.');
    } catch (err) {
      setEditError(err instanceof Error ? err.message : 'Invalid JSON or save error');
    } finally {
      setSaving(false);
    }
  }

  async function verifyCard(cardId: string) {
    setSaving(true);
    try {
      const res = await fetch(`/api/kb/cards/${cardId}/verify`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ approver: 'Priya Nair (Lead Ops)' }),
      });
      if (!res.ok) {
        throw new Error('Failed to verify card');
      }
      await onCardUpdated();
      onToast('Card marked as verified.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to verify card');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold text-slate-900">
          Knowledge Cards ({filtered.length} of {cards.length})
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Filter by card type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | CardType)}
            className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800"
          >
            <option value="all">All types</option>
            <option value="product">Product</option>
            <option value="indicator">Indicator</option>
            <option value="error_code">Error Code</option>
            <option value="fix_flow">Fix Flow</option>
            <option value="safety">Safety</option>
            <option value="escalation_rule">Escalation Rule</option>
          </select>

          <select
            aria-label="Filter by product"
            value={productFilter}
            onChange={(e) => setProductFilter(e.target.value)}
            className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800"
          >
            <option value="all">All products</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | CardStatus)}
            className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-800"
          >
            <option value="all">All statuses</option>
            <option value="verified">Verified</option>
            <option value="draft">Draft</option>
            <option value="conflict">Conflict</option>
          </select>
        </div>
      </div>

      <div className="space-y-3">
        {filtered.map((card) => {
          const isEditing = editingId === card.id;
          const isHistoryOpen = historyOpenId === card.id;

          return (
            <article key={card.id} className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-800">
                      {card.type}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE[card.status]}`}
                    >
                      {card.status}
                    </span>
                    <span className="text-xs font-medium text-slate-600">v{card.version}</span>
                    {card.sourceDocTitle && (
                      <span className="text-xs text-slate-600">
                        Source: {card.sourceDocTitle}
                        {card.sourcePage ? ` p.${card.sourcePage}` : ''}
                      </span>
                    )}
                    {!card.sourceDocTitle && card.sourcePage && (
                      <span className="text-xs text-slate-600">Page {card.sourcePage}</span>
                    )}
                  </div>
                  <h3 className="mt-1.5 text-sm font-semibold text-slate-900">{card.title}</h3>
                  <p className="mt-1 text-xs text-slate-700">{card.snippet}</p>
                  {card.approver && (
                    <p className="mt-1 text-xs text-slate-600">Approved by: {card.approver}</p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {card.status === 'draft' && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void verifyCard(card.id)}
                      className="inline-flex items-center gap-1 rounded-md bg-emerald-700 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Verify
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => (isEditing ? setEditingId(null) : startEdit(card))}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    {isEditing ? 'Cancel' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setHistoryOpenId(isHistoryOpen ? null : card.id)}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    <History className="h-3.5 w-3.5" aria-hidden="true" />
                    History ({card.versions.length})
                  </button>
                </div>
              </div>

              {isEditing && (
                <div className="mt-3 space-y-3 rounded-lg border border-slate-200 bg-white p-3.5">
                  <div>
                    <label
                      htmlFor={`edit-title-${card.id}`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Title
                    </label>
                    <input
                      id={`edit-title-${card.id}`}
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`edit-snippet-${card.id}`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Quoted Snippet
                    </label>
                    <textarea
                      id={`edit-snippet-${card.id}`}
                      rows={2}
                      value={editSnippet}
                      onChange={(e) => setEditSnippet(e.target.value)}
                      className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`edit-fields-${card.id}`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Structured Fields (JSON)
                    </label>
                    <textarea
                      id={`edit-fields-${card.id}`}
                      rows={5}
                      value={editFieldsJson}
                      onChange={(e) => setEditFieldsJson(e.target.value)}
                      className="mt-1 w-full rounded-md border border-slate-300 font-mono text-xs text-slate-900 p-2"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`edit-reason-${card.id}`}
                      className="block text-xs font-medium text-slate-700"
                    >
                      Change Reason
                    </label>
                    <input
                      id={`edit-reason-${card.id}`}
                      type="text"
                      value={editReason}
                      onChange={(e) => setEditReason(e.target.value)}
                      placeholder="e.g. Updated step wording"
                      className="mt-1 w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                    />
                  </div>
                  {editError && <p className="text-xs font-medium text-red-700">{editError}</p>}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void saveEdit(card.id)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-teal-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-50"
                    >
                      <Save className="h-3.5 w-3.5" aria-hidden="true" />
                      {saving ? 'Saving...' : 'Save New Version'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {isHistoryOpen && (
                <div className="mt-3 rounded-lg border border-slate-200 bg-white p-3.5">
                  <h4 className="text-xs font-semibold text-slate-900">Version History</h4>
                  <ul className="mt-2 space-y-2">
                    {card.versions.map((v) => (
                      <li
                        key={v.id}
                        className="rounded border border-slate-200 bg-slate-50 p-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-slate-900">
                            v{v.version} · {v.changedBy}
                          </span>
                          <span className="text-slate-500">{new Date(v.at).toLocaleString()}</span>
                        </div>
                        <p className="mt-0.5 text-slate-700">{v.reason}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          );
        })}

        {filtered.length === 0 && (
          <p className="py-6 text-center text-sm text-slate-600">
            No knowledge cards match the selected filters.
          </p>
        )}
      </div>
    </section>
  );
}
