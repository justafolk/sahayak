import { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, Edit3, History, Save, X } from 'lucide-react';
import type { CardStatus, CardType, KbCard, StudioProduct } from './types';

interface KnowledgeCardsProps {
  cards: KbCard[];
  products: StudioProduct[];
  highlightedCardId?: string | null;
  onCardUpdated: () => Promise<void>;
  onToast: (message: string) => void;
}

const STATUS_BADGE: Record<CardStatus, string> = {
  verified: 'bg-emerald-50 text-emerald-900 border-emerald-200',
  draft: 'bg-amber-50 text-amber-950 border-amber-200',
  conflict: 'bg-red-50 text-red-950 border-red-200',
};

/**
 * Filterable Knowledge Cards browser with inline editing, Verify action, deep-link highlighting, and version history.
 */
export function KnowledgeCards({
  cards,
  products,
  highlightedCardId = null,
  onCardUpdated,
  onToast,
}: KnowledgeCardsProps) {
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

  const highlightedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (highlightedCardId && highlightedRef.current) {
      highlightedRef.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [highlightedCardId, cards]);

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
      if (!res.ok) throw new Error('Failed to verify card');
      await onCardUpdated();
      onToast('Card marked as verified.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to verify card');
    } finally {
      setSaving(false);
    }
  }

  return (
    <section
      aria-labelledby="kb-cards-heading"
      className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] px-5 py-4">
        <h2 id="kb-cards-heading" className="text-base font-bold text-[var(--ink-primary)]">
          Knowledge Cards (<span className="tabular-nums">{filtered.length}</span> of{' '}
          <span className="tabular-nums">{cards.length}</span>)
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)] focus-within:ring-2 focus-within:ring-[var(--accent-primary)]">
            <span className="sr-only">Filter by card type</span>
            <select
              aria-label="Filter by card type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | CardType)}
              className="cursor-pointer bg-transparent focus:outline-none"
            >
              <option value="all">All types</option>
              <option value="product">Product</option>
              <option value="indicator">Indicator</option>
              <option value="error_code">Error Code</option>
              <option value="fix_flow">Fix Flow</option>
              <option value="safety">Safety</option>
              <option value="escalation_rule">Escalation Rule</option>
            </select>
          </label>

          <label className="inline-flex items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)] focus-within:ring-2 focus-within:ring-[var(--accent-primary)]">
            <span className="sr-only">Filter by product</span>
            <select
              aria-label="Filter by product"
              value={productFilter}
              onChange={(e) => setProductFilter(e.target.value)}
              className="cursor-pointer bg-transparent focus:outline-none"
            >
              <option value="all">All products</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>

          <label className="inline-flex items-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 text-xs font-semibold text-[var(--ink-primary)] focus-within:ring-2 focus-within:ring-[var(--accent-primary)]">
            <span className="sr-only">Filter by status</span>
            <select
              aria-label="Filter by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | CardStatus)}
              className="cursor-pointer bg-transparent focus:outline-none"
            >
              <option value="all">All statuses</option>
              <option value="verified">Verified</option>
              <option value="draft">Draft</option>
              <option value="conflict">Conflict</option>
            </select>
          </label>
        </div>
      </div>

      <div className="divide-y divide-[var(--border-hairline)]">
        {filtered.map((card) => {
          const isEditing = editingId === card.id;
          const isHistoryOpen = historyOpenId === card.id;
          const isHighlighted = highlightedCardId === card.id;

          return (
            <article
              key={card.id}
              ref={isHighlighted ? highlightedRef : undefined}
              className={`p-5 transition-colors ${
                isHighlighted ? 'bg-[var(--accent-primary-soft)]/70' : 'bg-white'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 font-mono text-xs font-medium text-[var(--ink-primary)]">
                      {card.type}
                    </span>
                    <span
                      className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${STATUS_BADGE[card.status]}`}
                    >
                      {card.status}
                    </span>
                    <span className="font-mono text-xs font-medium tabular-nums text-[var(--ink-secondary)]">
                      v{card.version}
                    </span>
                    {card.sourceDocTitle && (
                      <span className="text-xs text-[var(--ink-secondary)]">
                        Source: {card.sourceDocTitle}
                        {card.sourcePage ? ` p.${card.sourcePage}` : ''}
                      </span>
                    )}
                    {!card.sourceDocTitle && card.sourcePage && (
                      <span className="text-xs text-[var(--ink-secondary)]">
                        Page {card.sourcePage}
                      </span>
                    )}
                  </div>
                  <h3 className="mt-1.5 text-sm font-bold text-[var(--ink-primary)]">
                    {card.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--ink-secondary)]">
                    {card.snippet}
                  </p>
                  {card.approver && (
                    <p className="mt-1 text-xs text-[var(--ink-secondary)]">
                      Approved by: {card.approver}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {card.status === 'draft' && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void verifyCard(card.id)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-800 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Verify
                    </button>
                  )}
                  <button
                    type="button"
                    aria-expanded={isEditing}
                    onClick={() => (isEditing ? setEditingId(null) : startEdit(card))}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                  >
                    <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    {isEditing ? 'Cancel' : 'Edit'}
                  </button>
                  <button
                    type="button"
                    aria-expanded={isHistoryOpen}
                    onClick={() => setHistoryOpenId(isHistoryOpen ? null : card.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
                  >
                    <History className="h-3.5 w-3.5" aria-hidden="true" />
                    History (<span className="tabular-nums">{card.versions.length}</span>)
                  </button>
                </div>
              </div>

              {isEditing && (
                <div className="mt-3 space-y-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-4">
                  <div>
                    <label
                      htmlFor={`edit-title-${card.id}`}
                      className="block text-xs font-semibold text-[var(--ink-primary)]"
                    >
                      Title
                    </label>
                    <input
                      id={`edit-title-${card.id}`}
                      type="text"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[var(--border-hairline)] bg-white px-2.5 py-1.5 text-sm text-[var(--ink-primary)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`edit-snippet-${card.id}`}
                      className="block text-xs font-semibold text-[var(--ink-primary)]"
                    >
                      Quoted Snippet
                    </label>
                    <textarea
                      id={`edit-snippet-${card.id}`}
                      rows={2}
                      value={editSnippet}
                      onChange={(e) => setEditSnippet(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[var(--border-hairline)] bg-white px-2.5 py-1.5 text-xs text-[var(--ink-primary)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`edit-fields-${card.id}`}
                      className="block text-xs font-semibold text-[var(--ink-primary)]"
                    >
                      Structured Fields (JSON)
                    </label>
                    <textarea
                      id={`edit-fields-${card.id}`}
                      rows={5}
                      spellCheck={false}
                      value={editFieldsJson}
                      onChange={(e) => setEditFieldsJson(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-[var(--border-hairline)] bg-white p-2 font-mono text-xs text-[var(--ink-primary)]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor={`edit-reason-${card.id}`}
                      className="block text-xs font-semibold text-[var(--ink-primary)]"
                    >
                      Change Reason
                    </label>
                    <input
                      id={`edit-reason-${card.id}`}
                      type="text"
                      value={editReason}
                      onChange={(e) => setEditReason(e.target.value)}
                      placeholder="e.g. Updated step wording…"
                      className="mt-1 w-full rounded-lg border border-[var(--border-hairline)] bg-white px-2.5 py-1.5 text-xs text-[var(--ink-primary)]"
                    />
                  </div>
                  {editError && (
                    <p role="alert" className="text-xs font-semibold text-red-700">
                      {editError}
                    </p>
                  )}
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void saveEdit(card.id)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--accent-primary)] px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-50"
                    >
                      <Save className="h-3.5 w-3.5" aria-hidden="true" />
                      {saving ? 'Saving…' : 'Save New Version'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingId(null)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-hairline)] bg-white px-3 py-1.5 text-xs font-semibold text-[var(--ink-secondary)] hover:bg-[var(--bg-muted)]"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {isHistoryOpen && (
                <div className="mt-3 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3.5">
                  <h4 className="text-xs font-bold text-[var(--ink-primary)]">Version History</h4>
                  <ul className="mt-2 space-y-2">
                    {card.versions.map((v) => (
                      <li
                        key={v.id}
                        className="rounded-lg border border-[var(--border-hairline)] bg-white p-2.5 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--ink-primary)]">
                            v{v.version} · {v.changedBy}
                          </span>
                          <span className="font-mono tabular-nums text-[var(--ink-secondary)]">
                            {new Date(v.at).toLocaleString()}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[var(--ink-secondary)]">{v.reason}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </article>
          );
        })}

        {filtered.length === 0 && (
          <div className="p-8 text-center">
            <p className="text-sm font-medium text-[var(--ink-secondary)]">
              No knowledge cards match the selected filters.
            </p>
            <button
              type="button"
              onClick={() => {
                setTypeFilter('all');
                setProductFilter('all');
                setStatusFilter('all');
              }}
              className="mt-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--ink-primary)] hover:bg-[var(--bg-muted)]"
            >
              Reset filters
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
