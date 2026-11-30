import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ShellHeader } from './components/ShellHeader';
import { Call } from './pages/Call';
import { Console } from './pages/Console';
import { DevPhotos } from './pages/DevPhotos';
import { Studio } from './pages/Studio/Studio';
import { WhatsApp } from './pages/WhatsApp';
import { useAppStore } from './store/appStore';

/**
 * Root application shell with persistent Obsidian navigation rail and workspace canvas.
 */
export function App() {
  const fetchBootstrap = useAppStore((s) => s.fetchBootstrap);

  useEffect(() => {
    void fetchBootstrap();
  }, [fetchBootstrap]);

  return (
    <BrowserRouter>
      <div className="flex min-h-screen flex-col bg-[var(--bg-canvas)] text-[var(--ink-primary)] lg:flex-row">
        <a href="#main-content" className="skip-link">
          Skip to main content
        </a>
        <ShellHeader />
        <div className="min-w-0 flex-1">
          <Routes>
            <Route path="/" element={<Navigate to="/call" replace />} />
            <Route path="/call" element={<Call />} />
            <Route path="/dev/photos" element={<DevPhotos />} />
            <Route path="/whatsapp" element={<WhatsApp />} />
            <Route path="/console" element={<Console />} />
            <Route path="/studio" element={<Studio />} />
          </Routes>
        </div>
      </div>
    </BrowserRouter>
  );
}
