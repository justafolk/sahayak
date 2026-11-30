import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, ImagePlus, X } from 'lucide-react';
import { DemoTray } from './DemoTray';

export interface CameraOverlayProps {
  open: boolean;
  onClose: () => void;
  onCapture: (imageBase64: string) => void;
  onSelectDemoPhoto?: (demoId: string) => void;
  onUploadImage?: (imageBase64: string) => void;
}

const CAPTURE_INSTRUCTION =
  'Hold the phone 20 cm from the device, keep all lights in frame, record 5 seconds, stay steady';
const COUNTDOWN_SECONDS = 5;

/**
 * Guided camera capture modal with Escape handling, focus management, 5s countdown ring, and DemoTray fallback.
 */
export function CameraOverlay({
  open,
  onClose,
  onCapture,
  onSelectDemoPhoto,
  onUploadImage,
}: CameraOverlayProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [countdown, setCountdown] = useState<number | null>(null);

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (!open) {
      stopStream();
      setCountdown(null);
      if (previousFocusRef.current) {
        previousFocusRef.current.focus();
        previousFocusRef.current = null;
      }
      return;
    }

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeButtonRef.current?.focus();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    let cancelled = false;
    setCameraError(null);

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera is not supported in this browser.');
      return () => {
        window.removeEventListener('keydown', handleKeyDown);
      };
    }

    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'environment' }, audio: false })
      .then((stream) => {
        if (cancelled) {
          for (const track of stream.getTracks()) track.stop();
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch(() => {
        if (!cancelled) {
          setCameraError(
            'Camera access is unavailable. Upload an image file or choose a demo snapshot below.',
          );
        }
      });

    return () => {
      cancelled = true;
      stopStream();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose, stopStream]);

  const captureFrame = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0 || video.videoHeight === 0) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    stopStream();
    onCapture(dataUrl);
  }, [onCapture, stopStream]);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      captureFrame();
      return;
    }
    const timer = window.setTimeout(() => {
      setCountdown((c) => (c !== null ? c - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [countdown, captureFrame]);

  if (!open) return null;

  const progress =
    countdown !== null ? ((COUNTDOWN_SECONDS - countdown) / COUNTDOWN_SECONDS) * 100 : 0;
  const circumference = 2 * Math.PI * 22;
  const strokeOffset = circumference - (progress / 100) * circumference;

  const handleFallbackUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        if (onUploadImage) onUploadImage(reader.result);
        else onCapture(reader.result);
        onClose();
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="camera-overlay-title"
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto overscroll-contain bg-[var(--bg-rail)]/80 p-4"
    >
      <div className="w-full max-w-xl overflow-hidden rounded-xl border border-[var(--border-rail)] bg-[var(--bg-rail)] text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-[var(--border-rail)] px-4 py-3">
          <div className="flex items-center gap-2">
            <Camera className="h-4 w-4 text-blue-400" aria-hidden="true" />
            <h2 id="camera-overlay-title" className="text-sm font-semibold text-white">
              Capture Device Lights
            </h2>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            aria-label="Close camera capture"
            className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-[var(--bg-rail-elevated)] hover:text-white"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="space-y-4 p-4">
          {cameraError ? (
            <div className="space-y-4">
              <div
                role="alert"
                className="rounded-lg border border-amber-500/50 bg-amber-950/60 p-4 text-sm text-amber-100"
              >
                <p className="font-medium">{cameraError}</p>
              </div>

              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--border-rail)] bg-[var(--bg-rail-elevated)] px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 focus-within:ring-2 focus-within:ring-blue-400">
                <ImagePlus className="h-4 w-4 text-blue-400" aria-hidden="true" />
                <span>Choose image file</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFallbackUpload}
                  className="sr-only"
                />
              </label>

              {onSelectDemoPhoto ? (
                <div className="text-[var(--ink-primary)]">
                  <DemoTray
                    onSelectDemoPhoto={(id) => {
                      onSelectDemoPhoto(id);
                      onClose();
                    }}
                    onUploadImage={(base64) => {
                      if (onUploadImage) onUploadImage(base64);
                      else onCapture(base64);
                      onClose();
                    }}
                    highlighted
                  />
                </div>
              ) : null}
            </div>
          ) : (
            <div className="space-y-4">
              <div className="relative aspect-[16/9] w-full overflow-hidden rounded-xl bg-black">
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="h-full w-full object-cover"
                />
                <div className="pointer-events-none absolute inset-6 flex items-end justify-center rounded-xl border-2 border-dashed border-blue-400/90 p-3">
                  <span className="rounded-md bg-[var(--bg-rail)]/85 px-3 py-1 text-xs font-medium text-blue-100">
                    Keep all lights inside
                  </span>
                </div>

                {countdown !== null ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className="pointer-events-none absolute right-4 top-4 flex h-14 w-14 items-center justify-center rounded-full bg-[var(--bg-rail)]/85"
                  >
                    <svg className="h-12 w-12 -rotate-90" viewBox="0 0 52 52" aria-hidden="true">
                      <circle cx="26" cy="26" r="22" fill="none" stroke="#334155" strokeWidth="4" />
                      <circle
                        cx="26"
                        cy="26"
                        r="22"
                        fill="none"
                        stroke="#3b82f6"
                        strokeWidth="4"
                        strokeDasharray={circumference}
                        strokeDashoffset={strokeOffset}
                        strokeLinecap="round"
                      />
                    </svg>
                    <span className="absolute text-sm font-bold tabular-nums text-white">
                      {countdown}
                    </span>
                  </div>
                ) : null}
              </div>

              <p className="rounded-lg bg-[var(--bg-rail-elevated)] px-3 py-2 text-center text-sm text-slate-200">
                {CAPTURE_INSTRUCTION}
              </p>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setCountdown(COUNTDOWN_SECONDS)}
                  disabled={countdown !== null}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[var(--accent-primary-hover)] disabled:opacity-60"
                >
                  <Camera className="h-4 w-4" aria-hidden="true" />
                  {countdown !== null ? `Capturing in ${countdown}s…` : 'Start 5s Capture'}
                </button>
                <button
                  type="button"
                  onClick={captureFrame}
                  className="rounded-lg border border-[var(--border-rail)] bg-[var(--bg-rail-elevated)] px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-slate-800"
                >
                  Capture now
                </button>
              </div>

              {onSelectDemoPhoto ? (
                <div className="pt-1 text-[var(--ink-primary)]">
                  <DemoTray
                    onSelectDemoPhoto={(id) => {
                      onSelectDemoPhoto(id);
                      onClose();
                    }}
                    onUploadImage={(base64) => {
                      if (onUploadImage) onUploadImage(base64);
                      else onCapture(base64);
                      onClose();
                    }}
                  />
                </div>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
