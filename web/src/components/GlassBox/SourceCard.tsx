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
      <div className="border-b border-slate-200 bg-white px-3.5 py-2.5 text-xs text-slate-500">
        <div className="flex items-center gap-1.5 font-medium text-slate-600">
          <FileText className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Cited KB Source</span>
        </div>
        <p className="mt-1">
          No KB card cited yet. Every substantive answer cites a verified page.
        </p>
      </div>
    );
  }

  const statusColors: Record<KbCardDetail['status'], string> = {
    verified: 'bg-emerald-100 text-emerald-900',
    conflict: 'bg-amber-100 text-amber-900',
    draft: 'bg-slate-200 text-slate-800',
  };

  return (
    <div className="border-b border-slate-200 bg-white p-3.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-teal-800">
          <BookCheck className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Cited Source Card</span>
        </div>
        <span
          className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${statusColors[card.status]}`}
        >
          {card.status}
        </span>
      </div>

      <p
        className={`mt-1.5 font-semibold text-slate-900 ${presenterMode ? 'text-base' : 'text-sm'}`}
      >
        {card.title}
      </p>
      <p className="mt-0.5 font-mono text-xs text-slate-600">
        {card.sourceDocTitle ?? 'Knowledge Base'} · p.{card.sourcePage ?? 1}
      </p>
      <p
        className={`mt-1.5 rounded bg-slate-50 p-2 text-slate-700 border border-slate-200 ${
          presenterMode ? 'text-sm' : 'text-xs'
        }`}
      >
        “{card.snippet}”
      </p>
    </div>
  );
}
