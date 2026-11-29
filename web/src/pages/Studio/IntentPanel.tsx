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
    whyItMatters: 'Identifies the exact hardware model from labels or speech.',
    icon: Cpu,
  },
  {
    type: 'indicator',
    label: 'Indicator',
    schema: 'state, meaning, action, leds[]',
    example: 'LOS red steady -> Fibre signal lost -> Escalate',
    whyItMatters: 'Lets the agent read a photo of blinking router lights.',
    icon: Lightbulb,
  },
  {
    type: 'error_code',
    label: 'Error Code',
    schema: 'code, meaning, action, source',
    example: 'E101 -> PPPoE auth failure -> Escalate to provisioning',
    whyItMatters: 'Maps on-screen or spoken codes directly to approved fixes.',
    icon: AlertTriangle,
  },
  {
    type: 'fix_flow',
    label: 'Fix Flow',
    schema: 'flowKey, needs_confirmation, steps[{en, hi, mr}]',
    example: 'restart_router: 4 verified steps in EN / HI / MR',
    whyItMatters: 'Guides customers one step at a time in their own language.',
    icon: Wrench,
  },
  {
    type: 'safety',
    label: 'Safety',
    schema: 'rule, action',
    example: 'never_open_router -> refuse_and_escalate',
    whyItMatters: 'Hard-blocks dangerous DIY actions before they happen.',
    icon: ShieldAlert,
  },
  {
    type: 'escalation_rule',
    label: 'Escalation Rule',
    schema: 'category, target',
    example: 'fibre_fault -> Field Technician',
    whyItMatters: 'Routes billing, safety, and frustrated callers to humans.',
    icon: UserCheck,
  },
];

/**
 * Studio intent panel explaining the six structured KB card types and why each exists.
 */
export function IntentPanel() {
  return (
    <section
      aria-labelledby="studio-intent-heading"
      className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-700">
            <BookOpen className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 id="studio-intent-heading" className="text-base font-semibold text-slate-900">
              How Sahayak Structures Your Knowledge Base
            </h2>
            <p className="mt-0.5 text-sm text-slate-700">
              Sahayak turns your manuals into six kinds of knowledge cards so that every answer is
              traceable to a page you approved.
            </p>
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {CARD_SCHEMAS.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.type}
              className="rounded-lg border border-slate-200 bg-slate-50 p-3.5"
            >
              <div className="flex items-center gap-2">
                <Icon className="h-4 w-4 text-teal-700" aria-hidden="true" />
                <span className="text-sm font-semibold text-slate-900">{item.label}</span>
              </div>
              <p className="mt-1.5 font-mono text-xs text-slate-600">{item.schema}</p>
              <p className="mt-1.5 text-xs text-slate-800">
                <span className="font-medium">Example:</span> {item.example}
              </p>
              <p className="mt-1 text-xs text-slate-600">{item.whyItMatters}</p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
