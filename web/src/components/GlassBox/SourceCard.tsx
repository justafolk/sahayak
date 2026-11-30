import { useEffect, useState } from 'react';
import { BookCheck, FileText } from 'lucide-react';

interface KbCardDetail {
  id: string;
  type: string;
  title: string;
  sourceDocTitle: string | null;
  sourcePage: number | null;
  snippet: string;
  status: 'draft' | 'verified' | 'conflict';
}

interface SourceCardProps {
  kbCardId: string | null;
  presenterMode: boolean;
}

const cardCache = new Map<string, KbCardDetail>();

/**
 * Displays the currently cited KB card with source doc, page, snippet, and verification badge.
 */
export function SourceCard({ kbCardId, presenterMode }: SourceCardProps) {
  const [card, setCard] = useState<KbCardDetail | null>(
    kbCardId ? (cardCache.get(kbCardId) ?? null) : null,
  );

  useEffect(() => {
    if (!kbCardId) {
      setCard(null);
      return;
    }

    const cached = cardCache.get(kbCardId);
    if (cached) {
      setCard(cached);
      return;
    }

    let cancelled = false;
    fetch(`/api/kb/cards/${encodeURIComponent(kbCardId)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { card?: KbCardDetail } | null) => {
        if (!cancelled && data?.card) {
          cardCache.set(kbCardId, data.card);
          setCard(data.card);
        }
      })
      .catch(() => {
        // ignore fetch errors
      });

    return () => {
      cancelled = true;
    };
  }, [kbCardId]);

  if (!kbCardId || !card) {
    return (
      <div className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-4 py-3 text-xs text-[var(--ink-secondary)]">
        <div className="flex items-center gap-1.5 font-semibold text-[var(--ink-primary)]">
          <FileText className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
          <span>Cited KB Source</span>
        </div>
        <p className="mt-1">
          No KB card cited yet. Substantive replies cite a verified manual page.
        </p>
      </div>
    );
  }

  const statusColors: Record<KbCardDetail['status'], string> = {
    verified: 'border-emerald-200 bg-emerald-50 text-emerald-900',
    conflict: 'border-amber-200 bg-amber-50 text-amber-950',
    draft: 'border-[var(--border-hairline)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)]',
  };

  return (
    <div className="border-b border-[var(--border-hairline)] bg-white px-4 py-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent-primary)]">
          <BookCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Cited Source Card</span>
        </div>
        <span
          className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold uppercase ${statusColors[card.status]}`}
        >
          {card.status}
        </span>
      </div>

      <p
        className={`mt-1.5 font-semibold text-[var(--ink-primary)] ${
          presenterMode ? 'text-base' : 'text-sm'
        }`}
      >
        {card.title}
      </p>
      <p className="mt-0.5 font-mono text-xs text-[var(--ink-secondary)]">
        {card.sourceDocTitle ?? 'Knowledge Base'} · p.{card.sourcePage ?? 1}
      </p>
      <p
        className={`mt-2 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-2.5 text-[var(--ink-primary)] ${
          presenterMode ? 'text-sm' : 'text-xs'
        }`}
      >
        “{card.snippet}”
      </p>
    </div>
  );
}
