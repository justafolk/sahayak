import { ArrowRight, CheckCircle2, FileText, Layers, Rocket, ShieldCheck } from 'lucide-react';
import type { CoverageData, KbCard, StudioCompany, StudioDocument } from './types';

interface PipelineStripProps {
  documents: StudioDocument[];
  cards: KbCard[];
  coverage: CoverageData;
  company: StudioCompany;
}

/**
 * Five-stage knowledge pipeline strip with live document and card counts.
 */
export function PipelineStrip({ documents, cards, coverage, company }: PipelineStripProps) {
  const extractedDocs = documents.filter((d) => d.status === 'extracted').length;
  const draftOrConflict = cards.filter((c) => c.status !== 'verified').length;
  const verifiedCards = cards.filter((c) => c.status === 'verified').length;

  const stages = [
    {
      label: 'Ingest',
      count: `${documents.length} doc${documents.length === 1 ? '' : 's'}`,
      detail: `${documents.reduce((acc, d) => acc + d.pages, 0)} total pages`,
      done: documents.length > 0,
      icon: FileText,
    },
    {
      label: 'Extract',
      count: `${extractedDocs}/${documents.length} extracted`,
      detail: 'Tables & procedures parsed',
      done: extractedDocs === documents.length && documents.length > 0,
      icon: Layers,
    },
    {
      label: 'Structure',
      count: `${cards.length} cards`,
      detail: '6 typed card schemas',
      done: cards.length > 0,
      icon: CheckCircle2,
    },
    {
      label: 'Review',
      count: `${verifiedCards} verified · ${draftOrConflict} pending`,
      detail:
        coverage.openConflicts > 0
          ? `${coverage.openConflicts} conflict open`
          : '0 conflicts open',
      done: coverage.openConflicts === 0 && draftOrConflict === 0,
      icon: ShieldCheck,
    },
    {
      label: 'Publish',
      count: company.status === 'live' ? 'Live' : 'Draft',
      detail: `${coverage.score}% coverage`,
      done: company.status === 'live',
      icon: Rocket,
    },
  ];

  return (
    <section
      aria-label="Knowledge pipeline status"
      className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        {stages.map((stage, idx) => {
          const Icon = stage.icon;
          return (
            <div key={stage.label} className="flex flex-1 items-center gap-2 min-w-[160px]">
              <div
                className={`flex flex-1 items-center gap-2.5 rounded-lg border px-3 py-2.5 ${
                  stage.done
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                    : 'border-slate-200 bg-slate-50 text-slate-900'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    stage.done ? 'text-emerald-700' : 'text-slate-600'
                  }`}
                  aria-hidden="true"
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs font-semibold uppercase tracking-wide">
                      {stage.label}
                    </span>
                    <span className="text-xs font-medium text-slate-700">{stage.count}</span>
                  </div>
                  <p className="truncate text-xs text-slate-600">{stage.detail}</p>
                </div>
              </div>
              {idx < stages.length - 1 && (
                <ArrowRight className="hidden h-4 w-4 shrink-0 text-slate-400 lg:block" aria-hidden="true" />
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
