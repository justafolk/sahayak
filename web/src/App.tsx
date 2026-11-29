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
 * Root application shell with navigation across the four Sahayak surfaces.
 */
export function App() {
  const fetchBootstrap = useAppStore((s) => s.fetchBootstrap);

  useEffect(() => {
    void fetchBootstrap();
  }, [fetchBootstrap]);

  return (
    <BrowserRouter>
      <div className="min-h-screen bg-[#F6F4EF] text-[#15181C]">
        <ShellHeader />
        <Routes>
          <Route path="/" element={<Navigate to="/call" replace />} />
          <Route path="/call" element={<Call />} />
          <Route path="/dev/photos" element={<DevPhotos />} />
          <Route path="/whatsapp" element={<WhatsApp />} />
          <Route path="/console" element={<Console />} />
          <Route path="/studio" element={<Studio />} />
        </Routes>
      </div>
    </BrowserRouter>
  );
}
