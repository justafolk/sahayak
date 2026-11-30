import { CheckCircle2, FileText, Layers, Rocket, ShieldCheck } from 'lucide-react';
import type { CoverageData, KbCard, StudioCompany, StudioDocument } from './types';

interface PipelineStripProps {
  documents: StudioDocument[];
  cards: KbCard[];
  coverage: CoverageData;
  company: StudioCompany;
}

/**
 * Flush five-stage knowledge pipeline stepper integrated into the Studio header.
 */
export function PipelineStrip({ documents, cards, coverage, company }: PipelineStripProps) {
  const extractedDocs = documents.filter((d) => d.status === 'extracted').length;
  const draftOrConflict = cards.filter((c) => c.status !== 'verified').length;
  const verifiedCards = cards.filter((c) => c.status === 'verified').length;

  const stages = [
    {
      label: 'Ingest',
      count: `${documents.length} doc${documents.length === 1 ? '' : 's'}`,
      detail: `${documents.reduce((acc, d) => acc + d.pages, 0)} pages`,
      done: documents.length > 0,
      icon: FileText,
    },
    {
      label: 'Extract',
      count: `${extractedDocs}/${documents.length}`,
      detail: 'Tables & flows',
      done: extractedDocs === documents.length && documents.length > 0,
      icon: Layers,
    },
    {
      label: 'Structure',
      count: `${cards.length} cards`,
      detail: '6 schemas',
      done: cards.length > 0,
      icon: CheckCircle2,
    },
    {
      label: 'Review',
      count: `${verifiedCards} verified · ${draftOrConflict} pending`,
      detail: `${coverage.openConflicts} conflict${coverage.openConflicts === 1 ? '' : 's'}`,
      done: coverage.openConflicts === 0 && draftOrConflict === 0,
      icon: ShieldCheck,
    },
    {
      label: 'Publish',
      count: company.status === 'live' ? 'Live' : 'Draft',
      detail: `${coverage.score}% score`,
      done: company.status === 'live',
      icon: Rocket,
    },
  ];

  return (
    <section
      aria-label="Knowledge pipeline stages"
      className="border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-6 py-3"
    >
      <ol className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-5">
        {stages.map((stage) => {
          const Icon = stage.icon;
          return (
            <li
              key={stage.label}
              className={`flex items-center gap-2.5 rounded-lg border px-3 py-2 ${
                stage.done
                  ? 'border-emerald-200 bg-emerald-50/70 text-emerald-950'
                  : 'border-[var(--border-hairline)] bg-white text-[var(--ink-primary)]'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  stage.done ? 'text-emerald-700' : 'text-[var(--ink-secondary)]'
                }`}
                aria-hidden="true"
              />
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider">
                    {stage.label}
                  </span>
                  <span className="font-mono text-[11px] font-semibold tabular-nums text-[var(--ink-secondary)]">
                    {stage.count}
                  </span>
                </div>
                <p className="truncate text-[11px] text-[var(--ink-secondary)]">{stage.detail}</p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
