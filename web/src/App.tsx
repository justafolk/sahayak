import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ShellHeader } from './components/ShellHeader';
import { PlaceholderPage } from './pages/PlaceholderPage';
import { useAppStore } from './store/appStore';

/**
 * Root application shell with navigation across the four Sahayak surfaces.
 */
export function App() {
  const fetchBootstrap = useAppStore((s) => s.fetchBootstrap);

  useEffect(() => {
    void fetchBootstrap();
  }, [fetchBootstrap]);

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-slate-50">
        <ShellHeader />
        <Routes>
          <Route path="/" element={<Navigate to="/call" replace />} />
          <Route
            path="/call"
            element={
              <PlaceholderPage
                title="Customer Voice Call"
                description="Voice call surface with live captions, barge-in, camera capture, and docked Glass Box."
                milestone="M1 Shell · Next: M2 Agent Engine & Voice"
              />
            }
          />
          <Route
            path="/whatsapp"
            element={
              <PlaceholderPage
                title="WhatsApp Simulator"
                description="Simulator · adapter ready for WhatsApp Business API. Voice notes, photo tray, and docked Glass Box."
                milestone="M1 Shell · Next: M6 WhatsApp Simulator"
              />
            }
          />
          <Route
            path="/console"
            element={
              <PlaceholderPage
                title="Agent Console"
                description="Live SSE escalation queue, structured case briefs, take-over, and mini dashboard."
                milestone="M1 Shell · Next: M4 Agent Console"
              />
            }
          />
          <Route
            path="/studio"
            element={
              <PlaceholderPage
                title="Company Studio"
                description="Knowledge base pipeline, cards, conflicts interview, rules editor, coverage, and go-live checklist."
                milestone="M1 Shell · Next: M5 Company Studio"
              />
            }
          />
        </Routes>
      </div>
    </BrowserRouter>
  );
}
