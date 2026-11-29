import { useAppStore } from '../store/appStore';

interface PlaceholderPageProps {
  title: string;
  description: string;
  milestone: string;
}

/**
 * M1 surface shell displaying active company seed status and runtime mode.
 */
export function PlaceholderPage({ title, description, milestone }: PlaceholderPageProps) {
  const { companies, activeCompanySlug, status, loading, error } = useAppStore();
  const activeCompany = companies.find((c) => c.slug === activeCompanySlug);

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-block rounded bg-teal-50 px-2 py-0.5 text-xs font-semibold text-teal-800">
              {milestone}
            </span>
            <h1 className="mt-2 text-2xl font-bold text-slate-900">{title}</h1>
            <p className="mt-1 text-sm text-slate-600">{description}</p>
          </div>
        </div>

        {error && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}

        {loading && (
          <p className="mt-4 text-sm text-slate-500">Loading workspace bootstrap...</p>
        )}

        {activeCompany && (
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Active Company
              </p>
              <p className="mt-1 text-base font-semibold text-slate-900">
                {activeCompany.name}
              </p>
              <p className="text-xs text-slate-600">{activeCompany.domain}</p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Seeded KB Cards
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {activeCompany.cardCount}
              </p>
              <p className="text-xs text-slate-600">
                Open conflicts: {activeCompany.openConflicts}
              </p>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                Keyless Mode
              </p>
              <p className="mt-1 text-base font-semibold text-slate-900">
                {status?.llmKeySet ? 'OpenRouter Key Set' : 'No API Key Required'}
              </p>
              <p className="text-xs text-slate-600">
                {status?.brain === 'llm'
                  ? 'LLMBrain active'
                  : 'ScriptedBrain + Demo photos active'}
              </p>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
