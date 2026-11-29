import { NavLink } from 'react-router-dom';
import { Phone, MessageSquare, Headphones, BookOpen, Cpu, Eye } from 'lucide-react';
import { useAppStore } from '../store/appStore';

const NAV_ITEMS = [
  { to: '/call', label: 'Call', icon: Phone },
  { to: '/whatsapp', label: 'WhatsApp', icon: MessageSquare },
  { to: '/console', label: 'Console', icon: Headphones },
  { to: '/studio', label: 'Studio', icon: BookOpen },
];

/**
 * Top navigation shell with company switcher, route tabs, and runtime badges.
 */
export function ShellHeader() {
  const {
    status,
    companies,
    activeCompanySlug,
    demoMode,
    presenterMode,
    setActiveCompanySlug,
    toggleDemoMode,
    togglePresenterMode,
  } = useAppStore();

  const brainLabel =
    status?.brain === 'llm'
      ? `Brain: LLM${status.llmModel ? ` (${status.llmModel})` : ''}`
      : 'Brain: Scripted (no key)';

  const visionLabel =
    status?.visionMode === 'llm' ? 'Vision: Live' : 'Vision: Demo photos';

  return (
    <header className="border-b border-slate-200 bg-white px-4 py-3 shadow-xs">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-teal-700 text-sm font-bold text-white">
              S
            </span>
            <span className="text-lg font-semibold tracking-tight text-slate-900">
              Sahayak
            </span>
          </div>

          <label className="flex items-center gap-1.5 text-sm text-slate-600">
            <span className="sr-only">Company</span>
            <select
              aria-label="Company switcher"
              value={activeCompanySlug}
              onChange={(e) => setActiveCompanySlug(e.target.value)}
              className="rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-sm font-medium text-slate-800 focus:border-teal-600 focus:outline-none"
            >
              {companies.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        <nav aria-label="Primary surfaces" className="flex items-center gap-1">
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`
              }
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
              status?.brain === 'llm'
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-amber-100 text-amber-900'
            }`}
          >
            <Cpu className="h-3.5 w-3.5" aria-hidden="true" />
            {brainLabel}
          </span>

          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${
              status?.visionMode === 'llm'
                ? 'bg-emerald-100 text-emerald-800'
                : 'bg-slate-200 text-slate-800'
            }`}
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            {visionLabel}
          </span>

          <button
            type="button"
            onClick={toggleDemoMode}
            aria-pressed={demoMode}
            className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
              demoMode
                ? 'border-teal-700 bg-teal-50 text-teal-800'
                : 'border-slate-300 bg-white text-slate-600'
            }`}
          >
            Demo mode: {demoMode ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={togglePresenterMode}
            aria-pressed={presenterMode}
            className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
              presenterMode
                ? 'border-indigo-700 bg-indigo-50 text-indigo-800'
                : 'border-slate-300 bg-white text-slate-600'
            }`}
          >
            Presenter: {presenterMode ? 'On' : 'Off'}
          </button>
        </div>
      </div>
    </header>
  );
}
