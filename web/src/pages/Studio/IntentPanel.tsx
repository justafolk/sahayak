import {
  AlertTriangle,
  BookOpen,
  Cpu,
  Lightbulb,
  ShieldAlert,
  UserCheck,
  Wrench,
} from 'lucide-react';
import type { CardType } from './types';

interface CardSchemaInfo {
  type: CardType;
  label: string;
  schema: string;
  example: string;
  whyItMatters: string;
  icon: typeof Cpu;
}

const CARD_SCHEMAS: CardSchemaInfo[] = [
  {
    type: 'product',
    label: 'Product',
    schema: 'model, aliases[], ports[]',
    example: 'HX-200 Fibre ONT (aliases: HX200, hx 200)',
    whyItMatters: 'Identifies exact hardware from labels or speech.',
    icon: Cpu,
  },
  {
    type: 'indicator',
    label: 'Indicator',
    schema: 'state, meaning, action, leds[]',
    example: 'LOS red steady → Fibre signal lost → Escalate',
    whyItMatters: 'Lets the agent interpret router LED snapshots.',
    icon: Lightbulb,
  },
  {
    type: 'error_code',
    label: 'Error Code',
    schema: 'code, meaning, action, source',
    example: 'E101 → PPPoE auth failure → Escalate',
    whyItMatters: 'Maps spoken or screen codes to approved fixes.',
    icon: AlertTriangle,
  },
  {
    type: 'fix_flow',
    label: 'Fix Flow',
    schema: 'flowKey, needs_confirmation, steps[{en, hi, mr}]',
    example: 'restart_router: 4 steps in EN / HI / MR',
    whyItMatters: 'Guides customers step-by-step in their language.',
    icon: Wrench,
  },
  {
    type: 'safety',
    label: 'Safety',
    schema: 'rule, action',
    example: 'never_open_router → refuse_and_escalate',
    whyItMatters: 'Hard-blocks unsafe DIY actions before they happen.',
    icon: ShieldAlert,
  },
  {
    type: 'escalation_rule',
    label: 'Escalation Rule',
    schema: 'category, target',
    example: 'fibre_fault → Field Technician',
    whyItMatters: 'Routes billing, safety, and frustrated callers to humans.',
    icon: UserCheck,
  },
];

/**
 * Compact schema reference list explaining the six typed KB card schemas.
 */
export function IntentPanel() {
  return (
    <section
      aria-labelledby="studio-intent-heading"
      className="overflow-hidden rounded-xl border border-[var(--border-hairline)] bg-white"
    >
      <div className="flex items-start gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-5 py-4">
        <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-primary-soft)] text-[var(--accent-primary)]">
          <BookOpen className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 id="studio-intent-heading" className="text-sm font-bold text-[var(--ink-primary)]">
            Knowledge Schema Architecture
          </h2>
          <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
            Six typed schemas keep every reply grounded in an approved manual page.
          </p>
        </div>
      </div>

      <dl className="divide-y divide-[var(--border-hairline)]">
        {CARD_SCHEMAS.map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.type} className="px-5 py-3.5">
              <dt className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 text-xs font-bold text-[var(--ink-primary)]">
                  <Icon className="h-3.5 w-3.5 text-[var(--accent-primary)]" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                <code className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] text-[var(--ink-secondary)]">
                  {item.schema}
                </code>
              </dt>
              <dd className="mt-1.5 space-y-0.5 text-xs">
                <p className="text-[var(--ink-primary)]">
                  <span className="font-semibold">Example:</span> {item.example}
                </p>
                <p className="text-[var(--ink-secondary)]">{item.whyItMatters}</p>
              </dd>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
