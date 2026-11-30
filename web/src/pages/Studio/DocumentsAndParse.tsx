import { useState } from 'react';
import { AlertCircle, ClipboardPaste, FileText, Upload } from 'lucide-react';
import type { KbCard, StudioDocument } from './types';

const SAMPLE_CSV = `code,meaning,action,page
E112,PPPoE session limit reached,Wait 5 minutes or clear stale session in OLT portal; escalate if persistent.,4
E215,DHCP pool exhausted on LAN,Restart router and check connected device count; escalate if >32 devices.,4
E320,Optical RX power marginal (-25 dBm),Check fibre patch cord seating without bending; escalate if below -27 dBm.,5
E410,Firmware update pending reboot,Power cycle router for 30 seconds to apply staged firmware.,5`;

const SAMPLE_MARKDOWN = `| Code | Meaning | Action | Page |
| --- | --- | --- | --- |
| E112 | PPPoE session limit reached | Wait 5 minutes or clear stale session in OLT portal; escalate if persistent. | 4 |
| E215 | DHCP pool exhausted on LAN | Restart router and check connected device count; escalate if >32 devices. | 4 |
| E320 | Optical RX power marginal (-25 dBm) | Check fibre patch cord seating without bending; escalate if below -27 dBm. | 5 |
| E410 | Firmware update pending reboot | Power cycle router for 30 seconds to apply staged firmware. | 5 |`;

interface DocumentsAndParseProps {
  companySlug: string;
  documents: StudioDocument[];
  freeFormPdfEnabled: boolean;
  onParsed: (cards: KbCard[]) => void;
  onToast: (message: string) => void;
}

/**
 * Documents list, Paste & Parse CSV/Markdown tool, and gated free-form PDF upload.
 */
export function DocumentsAndParse({
  companySlug,
  documents,
  freeFormPdfEnabled,
  onParsed,
  onToast,
}: DocumentsAndParseProps) {
  const [pasteText, setPasteText] = useState('');
  const [parsing, setParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [lastParsedCards, setLastParsedCards] = useState<KbCard[]>([]);

  async function handleParse() {
    if (!pasteText.trim()) return;
    setParsing(true);
    setParseError(null);
    try {
      const res = await fetch('/api/kb/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companySlug, text: pasteText }),
      });
      const body = (await res.json()) as {
        error?: string;
        cards?: KbCard[];
        count?: number;
      };
      if (!res.ok) throw new Error(body.error ?? 'Failed to parse error table');
      const created = body.cards ?? [];
      setLastParsedCards(created);
      onParsed(created);
      onToast(`Parsed ${created.length} draft error_code card(s) from pasted text.`);
    } catch (err) {
      setParseError(err instanceof Error ? err.message : 'Unable to parse text');
    } finally {
      setParsing(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section
        aria-labelledby="source-docs-heading"
        className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-white p-5"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 id="source-docs-heading" className="text-base font-bold text-[var(--ink-primary)]">
            Source Documents
          </h2>
          <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums text-[var(--ink-secondary)]">
            {documents.length} document{documents.length === 1 ? '' : 's'}
          </span>
        </div>

        <ul className="divide-y divide-[var(--border-hairline)] overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)]">
          {documents.map((doc) => (
            <li key={doc.id} className="flex items-center justify-between gap-3 px-3.5 py-2.5">
              <div className="flex min-w-0 items-center gap-2.5">
                <FileText
                  className="h-4 w-4 shrink-0 text-[var(--accent-primary)]"
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-[var(--ink-primary)]">
                    {doc.title}
                  </p>
                  <p className="text-xs tabular-nums text-[var(--ink-secondary)]">
                    {doc.kind} · {doc.pages} page{doc.pages === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-semibold text-emerald-900">
                {doc.status}
              </span>
            </li>
          ))}
        </ul>

        <div className="rounded-lg border border-dashed border-[var(--border-strong)] bg-[var(--bg-subtle)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Upload className="h-4 w-4 text-[var(--ink-primary)]" aria-hidden="true" />
              <span className="text-sm font-semibold text-[var(--ink-primary)]">
                Free-form PDF Extraction
              </span>
            </div>
            {!freeFormPdfEnabled && (
              <span className="inline-flex items-center gap-1.5 rounded-md border border-amber-300 bg-amber-50 px-2 py-0.5 text-xs font-medium text-amber-950">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Key not set. Add OPENROUTER_API_KEY to enable.
              </span>
            )}
          </div>
          <p className="mt-1.5 text-xs text-[var(--ink-secondary)]">
            Upload a full product manual PDF for LLM-assisted card extraction when an OpenRouter key
            is configured, or use Paste &amp; Parse on the right in keyless mode.
          </p>
          <input
            type="file"
            accept=".pdf"
            disabled={!freeFormPdfEnabled}
            aria-label="Upload PDF manual"
            className="mt-3 block w-full text-xs text-[var(--ink-secondary)] file:mr-3 file:rounded-lg file:border file:border-[var(--border-hairline)] file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[var(--ink-primary)] disabled:cursor-not-allowed disabled:opacity-60"
          />
        </div>
      </section>

      <section
        aria-labelledby="paste-parse-heading"
        className="space-y-4 rounded-xl border border-[var(--border-hairline)] bg-white p-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardPaste className="h-4 w-4 text-[var(--accent-primary)]" aria-hidden="true" />
            <h2 id="paste-parse-heading" className="text-base font-bold text-[var(--ink-primary)]">
              Paste &amp; Parse Error Table
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPasteText(SAMPLE_CSV)}
              className="rounded-lg border border-[var(--border-hairline)] bg-white px-2.5 py-1 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              Load sample CSV
            </button>
            <button
              type="button"
              onClick={() => setPasteText(SAMPLE_MARKDOWN)}
              className="rounded-lg border border-[var(--border-hairline)] bg-white px-2.5 py-1 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              Load sample Markdown
            </button>
          </div>
        </div>

        <p className="text-xs text-[var(--ink-secondary)]">
          Paste any CSV or Markdown error-code table. Our rule-based parser extracts draft{' '}
          <code className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1 py-0.5 text-[var(--ink-primary)]">
            error_code
          </code>{' '}
          cards with{' '}
          <code className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-1 py-0.5 text-[var(--ink-primary)]">
            pasted text, line N
          </code>{' '}
          provenance — no LLM key required.
        </p>

        <div>
          <label htmlFor="studio-paste-table" className="sr-only">
            Paste CSV or Markdown error code table
          </label>
          <textarea
            id="studio-paste-table"
            rows={7}
            spellCheck={false}
            value={pasteText}
            onChange={(e) => setPasteText(e.target.value)}
            placeholder="Paste CSV or Markdown error code table here…"
            className="w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] p-3 font-mono text-xs text-[var(--ink-primary)] focus:border-[var(--accent-primary)] focus:bg-white"
          />
        </div>

        {parseError && (
          <div
            role="alert"
            className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-950"
          >
            {parseError}
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={parsing || !pasteText.trim()}
            onClick={() => void handleParse()}
            className="inline-flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {parsing ? 'Parsing…' : 'Parse & Create Draft Cards'}
          </button>
          {pasteText.trim() && (
            <button
              type="button"
              onClick={() => {
                setPasteText('');
                setParseError(null);
              }}
              className="text-xs font-semibold text-[var(--ink-secondary)] hover:text-[var(--ink-primary)]"
            >
              Clear
            </button>
          )}
        </div>

        {lastParsedCards.length > 0 && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-lg border border-emerald-200 bg-emerald-50 p-3.5"
          >
            <p className="text-xs font-bold text-emerald-950">
              Created {lastParsedCards.length} draft card(s):
            </p>
            <ul className="mt-1.5 space-y-1">
              {lastParsedCards.map((c) => (
                <li key={c.id} className="text-xs text-emerald-900">
                  <span className="font-semibold">{c.title}</span> —{' '}
                  <span className="text-emerald-800">{String(c.fields.source ?? '')}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
