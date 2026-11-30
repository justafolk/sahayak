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
  Images,
} from 'lucide-react';
import { useAppStore, type RuntimeStatus } from '../store/appStore';

const NAV_ITEMS = [
  { to: '/call', label: 'Customer Call', shortLabel: 'Call', icon: Phone },
  { to: '/whatsapp', label: 'WhatsApp Sim', shortLabel: 'WhatsApp', icon: MessageSquare },
  { to: '/console', label: 'Agent Console', shortLabel: 'Console', icon: Headphones },
  { to: '/studio', label: 'Company Studio', shortLabel: 'Studio', icon: BookOpen },
];

function RailModeSwitches({
  demoMode,
  presenterMode,
  onToggleDemo,
  onTogglePresenter,
}: {
  demoMode: boolean;
  presenterMode: boolean;
  onToggleDemo: () => void;
  onTogglePresenter: () => void;
}) {
  return (
    <div className="grid grid-cols-2 gap-1.5 lg:grid-cols-1">
      <button
        type="button"
        role="switch"
        aria-checked={demoMode}
        onClick={onToggleDemo}
        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
          demoMode
            ? 'border-blue-500/50 bg-blue-500/15 text-blue-100'
            : 'border-[var(--border-rail)] bg-[var(--bg-rail-elevated)] text-[var(--ink-rail-muted)] hover:text-white'
        }`}
      >
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="h-3.5 w-3.5 text-blue-400" aria-hidden="true" />
          <span>Demo Mode</span>
        </span>
        <span className="font-mono text-[10px] uppercase">{demoMode ? 'On' : 'Off'}</span>
      </button>

      <button
        type="button"
        role="switch"
        aria-checked={presenterMode}
        onClick={onTogglePresenter}
        className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
          presenterMode
            ? 'border-amber-400/50 bg-amber-500/15 text-amber-100'
            : 'border-[var(--border-rail)] bg-[var(--bg-rail-elevated)] text-[var(--ink-rail-muted)] hover:text-white'
        }`}
      >
        <span className="inline-flex items-center gap-1.5">
          <MonitorPlay className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
          <span>Presenter</span>
        </span>
        <span className="font-mono text-[10px] uppercase">{presenterMode ? 'On' : 'Off'}</span>
      </button>
    </div>
  );
}

function RailCapabilities({ status }: { status: RuntimeStatus | null }) {
  const isLlmBrain = status?.brain === 'llm';
  const isLiveVision = status?.visionMode === 'llm';
  const brainLabel = isLlmBrain
    ? `LLM${status?.llmModel ? ` (${status.llmModel})` : ''}`
    : 'Scripted (keyless)';
  const visionLabel = isLiveVision ? 'Live Vision' : 'Demo snapshots';

  return (
    <div
      aria-label="Runtime capabilities"
      className="space-y-1.5 rounded-lg border border-[var(--border-rail)] bg-[var(--bg-rail-elevated)] p-2.5 text-[11px]"
    >
      <div className="flex items-center justify-between gap-2 text-[var(--ink-rail-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <Cpu className="h-3 w-3 text-blue-400" aria-hidden="true" />
          <span>Brain</span>
        </span>
        <span className={`font-semibold ${isLlmBrain ? 'text-emerald-300' : 'text-amber-200'}`}>
          {brainLabel}
        </span>
      </div>
      <div className="flex items-center justify-between gap-2 text-[var(--ink-rail-muted)]">
        <span className="inline-flex items-center gap-1.5">
          <Eye className="h-3 w-3 text-blue-400" aria-hidden="true" />
          <span>Vision</span>
        </span>
        <span className={`font-semibold ${isLiveVision ? 'text-emerald-300' : 'text-slate-200'}`}>
          {visionLabel}
        </span>
      </div>
    </div>
  );
}

/**
 * Persistent dark Obsidian navigation rail on desktop and compact top navigation bar on mobile.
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

  return (
    <aside
      aria-label="Sahayak workspace navigation"
      className="sticky top-0 z-30 flex shrink-0 flex-col border-b border-[var(--border-rail)] bg-[var(--bg-rail)] text-[var(--ink-rail)] lg:h-screen lg:w-60 lg:border-b-0 lg:border-r"
    >
      {/* Brand + Company Switcher */}
      <div className="flex items-center justify-between gap-3 px-4 py-3 lg:flex-col lg:items-stretch lg:gap-4 lg:border-b lg:border-[var(--border-rail)] lg:py-4">
        <NavLink
          to="/call"
          className="flex items-center gap-2.5 rounded-lg focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          <span
            aria-hidden="true"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-primary)] text-sm font-bold text-white"
          >
            S
          </span>
          <span className="flex flex-col leading-none">
            <span translate="no" className="text-[15px] font-bold tracking-[-0.02em] text-white">
              Sahayak
            </span>
            <span className="mt-0.5 text-[11px] font-medium text-[var(--ink-rail-muted)]">
              Voice AI Operations
            </span>
          </span>
        </NavLink>

        <label className="flex items-center gap-2 rounded-lg border border-[var(--border-rail)] bg-[var(--bg-rail-elevated)] px-2.5 py-2 text-xs transition-colors hover:border-slate-500 focus-within:ring-2 focus-within:ring-blue-400">
          <Building2 className="h-3.5 w-3.5 shrink-0 text-blue-400" aria-hidden="true" />
          <span className="sr-only">Active company</span>
          <select
            aria-label="Active company"
            value={activeCompanySlug}
            onChange={(e) => setActiveCompanySlug(e.target.value)}
            className="w-full min-w-0 cursor-pointer bg-transparent font-semibold text-white focus:outline-none"
          >
            {companies.length === 0 ? (
              <option value={activeCompanySlug}>NetBridge Broadband</option>
            ) : (
              companies.map((c) => (
                <option key={c.id} value={c.slug}>
                  {c.name}
                </option>
              ))
            )}
          </select>
        </label>
      </div>

      {/* Primary Surface Navigation */}
      <nav
        aria-label="Primary surfaces"
        className="flex items-center gap-1 overflow-x-auto px-3 pb-2.5 lg:flex-1 lg:flex-col lg:items-stretch lg:gap-1 lg:overflow-y-auto lg:px-3 lg:py-4"
      >
        {NAV_ITEMS.map(({ to, label, shortLabel, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            className={({ isActive }) =>
              `inline-flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors ${
                isActive
                  ? 'bg-[var(--accent-primary)] text-white'
                  : 'text-[var(--ink-rail-muted)] hover:bg-[var(--bg-rail-elevated)] hover:text-white'
              }`
            }
          >
            <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="lg:hidden">{shortLabel}</span>
            <span className="hidden lg:inline">{label}</span>
          </NavLink>
        ))}

        {(demoMode || presenterMode) && (
          <NavLink
            to="/dev/photos"
            className={({ isActive }) =>
              `inline-flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-semibold transition-colors ${
                isActive
                  ? 'bg-[var(--accent-primary)] text-white'
                  : 'text-[var(--ink-rail-muted)] hover:bg-[var(--bg-rail-elevated)] hover:text-white'
              }`
            }
          >
            <Images className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="lg:hidden">Photos</span>
            <span className="hidden lg:inline">Photo Registry</span>
          </NavLink>
        )}
      </nav>

      {/* Bottom Controls & Runtime Status */}
      <div className="hidden space-y-3 border-t border-[var(--border-rail)] p-3 lg:block">
        <RailModeSwitches
          demoMode={demoMode}
          presenterMode={presenterMode}
          onToggleDemo={toggleDemoMode}
          onTogglePresenter={togglePresenterMode}
        />
        <RailCapabilities status={status} />
      </div>

      {/* Compact Mobile Mode Toggles */}
      <div className="border-t border-[var(--border-rail)] px-3 py-2 lg:hidden">
        <RailModeSwitches
          demoMode={demoMode}
          presenterMode={presenterMode}
          onToggleDemo={toggleDemoMode}
          onTogglePresenter={togglePresenterMode}
        />
      </div>
    </aside>
  );
}
