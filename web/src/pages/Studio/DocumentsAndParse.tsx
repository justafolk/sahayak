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
      if (!res.ok) {
        throw new Error(body.error ?? 'Failed to parse error table');
      }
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
      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">Source Documents</h2>
          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
            {documents.length} document{documents.length === 1 ? '' : 's'}
          </span>
        </div>

        <ul className="space-y-2.5">
          {documents.map((doc) => (
            <li
              key={doc.id}
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <FileText className="h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">{doc.title}</p>
                  <p className="text-xs text-slate-600">
                    {doc.kind} · {doc.pages} page{doc.pages === 1 ? '' : 's'}
                  </p>
                </div>
              </div>
              <span className="shrink-0 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-medium text-emerald-900">
                {doc.status}
              </span>
            </li>
          ))}
        </ul>

        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Upload className="h-4 w-4 text-slate-700" aria-hidden="true" />
              <span className="text-sm font-medium text-slate-900">Free-form PDF Extraction</span>
            </div>
            {!freeFormPdfEnabled && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-900">
                <AlertCircle className="h-3.5 w-3.5" aria-hidden="true" />
                Key not set. Add OPENROUTER_API_KEY to enable.
              </span>
            )}
          </div>
          <p className="mt-1.5 text-xs text-slate-600">
            Upload a full product manual PDF for LLM-assisted card extraction when an OpenRouter key
            is configured, or use Paste &amp; Parse on the right in keyless mode.
          </p>
          <input
            type="file"
            accept=".pdf"
            disabled={!freeFormPdfEnabled}
            aria-label="Upload PDF manual"
            className="mt-3 block w-full text-xs text-slate-600 file:mr-3 file:rounded-md file:border file:border-slate-300 file:bg-white file:px-3 file:py-1.5 file:text-xs file:font-medium file:text-slate-700 disabled:cursor-not-allowed disabled:opacity-60"
          />
        </div>
      </section>

      <section className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ClipboardPaste className="h-4 w-4 text-teal-700" aria-hidden="true" />
            <h2 className="text-base font-semibold text-slate-900">
              Paste &amp; Parse Error Table
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPasteText(SAMPLE_CSV)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Load sample CSV
            </button>
            <button
              type="button"
              onClick={() => setPasteText(SAMPLE_MARKDOWN)}
              className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Load sample Markdown
            </button>
          </div>
        </div>

        <p className="text-xs text-slate-600">
          Paste any CSV or Markdown error-code table. Our rule-based parser extracts draft{' '}
          <code className="rounded bg-slate-100 px-1 py-0.5 text-slate-800">error_code</code> cards
          with <code className="rounded bg-slate-100 px-1 py-0.5 text-slate-800">pasted text, line N</code>{' '}
          provenance — no LLM key required.
        </p>

        <textarea
          rows={7}
          value={pasteText}
          onChange={(e) => setPasteText(e.target.value)}
          placeholder="Paste CSV or Markdown error code table here..."
          aria-label="Paste CSV or Markdown error code table"
          className="w-full rounded-lg border border-slate-300 bg-white p-3 font-mono text-xs text-slate-900 focus:border-teal-600 focus:outline-none"
        />

        {parseError && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-900">
            {parseError}
          </div>
        )}

        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={parsing || !pasteText.trim()}
            onClick={() => void handleParse()}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {parsing ? 'Parsing...' : 'Parse & Create Draft Cards'}
          </button>
          {pasteText.trim() && (
            <button
              type="button"
              onClick={() => {
                setPasteText('');
                setParseError(null);
              }}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Clear
            </button>
          )}
        </div>

        {lastParsedCards.length > 0 && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-3">
            <p className="text-xs font-semibold text-emerald-950">
              Created {lastParsedCards.length} draft card(s):
            </p>
            <ul className="mt-1.5 space-y-1">
              {lastParsedCards.map((c) => (
                <li key={c.id} className="text-xs text-emerald-900">
                  <span className="font-medium">{c.title}</span> —{' '}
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
