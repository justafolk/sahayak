import { NavLink } from 'react-router-dom';
import {
  Phone,
  MessageSquare,
  Headphones,
  BookOpen,
  Cpu,
  Eye,
  Sparkles,
  MonitorPlay,
  Building2,
} from 'lucide-react';
import { useAppStore } from '../store/appStore';

const NAV_ITEMS = [
  { to: '/call', label: 'Call', icon: Phone },
  { to: '/whatsapp', label: 'WhatsApp', icon: MessageSquare },
  { to: '/console', label: 'Console', icon: Headphones },
  { to: '/studio', label: 'Studio', icon: BookOpen },
];

/**
 * Top navigation shell with company switcher, route tabs, and runtime capability badges.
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
    <header className="sticky top-0 z-30 border-b border-[#E5E0D5] bg-white/95 backdrop-blur-xs">
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-5 py-2.5">
        {/* Brand + Company Switcher */}
        <div className="flex items-center gap-3.5">
          <div className="flex items-center gap-2.5">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#0D5C63] text-sm font-bold tracking-tight text-white">
              S
            </span>
            <div className="flex flex-col leading-none">
              <span className="text-[15px] font-bold tracking-[-0.02em] text-[#15181C]">
                Sahayak
              </span>
              <span className="text-[11px] font-medium text-[#535A63]">
                Voice AI Support
              </span>
            </div>
          </div>

          <div className="hidden h-5 w-px bg-[#E5E0D5] sm:block" aria-hidden="true" />

          <label className="relative flex items-center gap-1.5 rounded-lg border border-[#E5E0D5] bg-[#FAF8F4] px-2.5 py-1.5 text-sm transition-colors hover:border-[#C9C2B4]">
            <Building2 className="h-3.5 w-3.5 shrink-0 text-[#0D5C63]" aria-hidden="true" />
            <span className="sr-only">Company</span>
            <select
              aria-label="Company switcher"
              value={activeCompanySlug}
              onChange={(e) => setActiveCompanySlug(e.target.value)}
              className="cursor-pointer bg-transparent pr-1 text-[13px] font-semibold text-[#15181C] focus:outline-none"
            >
              {companies.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Primary Surface Navigation */}
        <nav
          aria-label="Primary surfaces"
          className="flex items-center gap-1 rounded-xl border border-[#E5E0D5] bg-[#F6F4EF] p-1"
        >
          {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[13px] font-semibold transition-all ${
                  isActive
                    ? 'bg-[#0D5C63] text-white shadow-xs'
                    : 'text-[#535A63] hover:bg-white/70 hover:text-[#15181C]'
                }`
              }
            >
              <Icon className="h-3.5 w-3.5" aria-hidden="true" />
              {label}
            </NavLink>
          ))}
        </nav>

        {/* Runtime Capability Badges + Mode Toggles */}
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
              status?.brain === 'llm'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-amber-200 bg-amber-50 text-amber-900'
            }`}
          >
            <Cpu className="h-3 w-3" aria-hidden="true" />
            {brainLabel}
          </span>

          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold ${
              status?.visionMode === 'llm'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-[#E5E0D5] bg-[#FAF8F4] text-[#535A63]'
            }`}
          >
            <Eye className="h-3 w-3" aria-hidden="true" />
            {visionLabel}
          </span>

          <div className="hidden h-4 w-px bg-[#E5E0D5] md:block" aria-hidden="true" />

          <button
            type="button"
            onClick={toggleDemoMode}
            aria-pressed={demoMode}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
              demoMode
                ? 'border-[#0D5C63]/30 bg-[#E8F3F3] text-[#0D5C63]'
                : 'border-[#E5E0D5] bg-white text-[#535A63] hover:bg-[#FAF8F4]'
            }`}
          >
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Demo {demoMode ? 'On' : 'Off'}
          </button>

          <button
            type="button"
            onClick={togglePresenterMode}
            aria-pressed={presenterMode}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
              presenterMode
                ? 'border-indigo-300 bg-indigo-50 text-indigo-900'
                : 'border-[#E5E0D5] bg-white text-[#535A63] hover:bg-[#FAF8F4]'
            }`}
          >
            <MonitorPlay className="h-3 w-3" aria-hidden="true" />
            Presenter {presenterMode ? 'On' : 'Off'}
          </button>
        </div>
      </div>
    </header>
  );
}
