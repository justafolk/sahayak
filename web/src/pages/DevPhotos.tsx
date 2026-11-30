import { useCallback, useEffect, useState } from 'react';
import { AlertCircle, CheckCircle2, RefreshCw, Upload } from 'lucide-react';
import type { DemoPhotoItem } from '../components/DemoTray';

/**
 * Presenter tool page (/dev/photos) to drop real router photos and map them to demo_photos IDs.
 */
export function DevPhotos() {
  const [photos, setPhotos] = useState<DemoPhotoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const loadPhotos = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/demo-photos');
      if (!res.ok) throw new Error('Failed to load demo photos');
      const data = (await res.json()) as { photos: DemoPhotoItem[] };
      setPhotos(data.photos);
    } catch (err) {
      setStatusMessage({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load demo photos',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPhotos();
  }, [loadPhotos]);

  const registerPhotoFile = (demoId: string, file: File) => {
    setSavingId(demoId);
    setStatusMessage(null);
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        if (typeof reader.result !== 'string') throw new Error('Could not read image file');
        const res = await fetch('/api/dev/photos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ demoId, imageBase64: reader.result }),
        });
        const payload = (await res.json()) as {
          ok?: boolean;
          demoId?: string;
          phash?: string;
          error?: string;
        };
        if (!res.ok || !payload.ok || !payload.phash) {
          throw new Error(payload.error ?? 'Failed to register photo hash');
        }
        setPhotos((prev) =>
          prev.map((p) => (p.id === demoId ? { ...p, phash: payload.phash! } : p)),
        );
        setStatusMessage({
          type: 'success',
          text: `Updated dHash for ${demoId}. Real captures matching this photo will now resolve automatically.`,
        });
      } catch (err) {
        setStatusMessage({
          type: 'error',
          text: err instanceof Error ? err.message : 'Failed to update photo hash',
        });
      } finally {
        setSavingId(null);
      }
    };
    reader.readAsDataURL(file);
  };

  return (
    <main id="main-content" tabIndex={-1} className="min-h-screen">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-white px-6 py-4">
        <div>
          <h1 className="text-balance text-lg font-bold tracking-[-0.02em] text-[var(--ink-primary)]">
            Demo Photo Hash Registry
          </h1>
          <p className="mt-0.5 text-xs text-[var(--ink-secondary)]">
            Drop real device snapshots onto any slot below to compute and store its 64-bit dHash in
            SQLite without changing code.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadPhotos()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--ink-primary)] transition-colors hover:bg-[var(--bg-muted)]"
        >
          <RefreshCw className="h-3.5 w-3.5 text-[var(--ink-secondary)]" aria-hidden="true" />
          Refresh Slots
        </button>
      </header>

      <div className="space-y-5 p-6">
        {statusMessage && (
          <div
            role={statusMessage.type === 'error' ? 'alert' : 'status'}
            aria-live="polite"
            className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-sm font-medium ${
              statusMessage.type === 'success'
                ? 'border-emerald-300 bg-emerald-50 text-emerald-950'
                : 'border-red-300 bg-red-50 text-red-950'
            }`}
          >
            {statusMessage.type === 'success' ? (
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
            ) : (
              <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
            )}
            <span>{statusMessage.text}</span>
          </div>
        )}

        {loading ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true">
            {[1, 2, 3].map((slot) => (
              <div
                key={slot}
                className="h-64 animate-pulse rounded-xl border border-[var(--border-hairline)] bg-white p-4"
              />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {photos.map((photo) => {
              const isSaving = savingId === photo.id;
              return (
                <article
                  key={photo.id}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={(e) => {
                    e.preventDefault();
                    const file = e.dataTransfer.files?.[0];
                    if (file) registerPhotoFile(photo.id, file);
                  }}
                  className="flex flex-col justify-between rounded-xl border border-[var(--border-hairline)] bg-white p-4"
                >
                  <div>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <h2 className="font-mono text-sm font-semibold text-[var(--ink-primary)]">
                        {photo.id}
                      </h2>
                      <span className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[11px] font-semibold text-[var(--ink-secondary)]">
                        {photo.kind}
                      </span>
                    </div>

                    <div className="aspect-[16/9] w-full overflow-hidden rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-rail)]">
                      <img
                        src={photo.thumbnailUrl}
                        alt={`${photo.id.replaceAll('_', ' ')} reference frame`}
                        width={320}
                        height={180}
                        className="h-full w-full object-contain"
                      />
                    </div>

                    <p className="mt-2.5 text-xs text-[var(--ink-secondary)]">
                      {photo.result.summary.en}
                    </p>

                    <div className="mt-2.5 rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-subtle)] px-2.5 py-1.5 font-mono text-[11px] text-[var(--ink-secondary)]">
                      <span className="font-semibold text-[var(--ink-primary)]">dHash: </span>
                      <span className="break-all">{photo.phash}</span>
                    </div>
                  </div>

                  <label className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-[var(--accent-primary)] bg-[var(--accent-primary-soft)] px-3 py-2 text-xs font-semibold text-[var(--accent-primary-hover)] transition-colors hover:bg-blue-100 focus-within:ring-2 focus-within:ring-[var(--accent-primary)]">
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isSaving ? 'Computing dHash…' : 'Drop or select file'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={isSaving}
                      aria-label={`Upload image for ${photo.id}`}
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) registerPhotoFile(photo.id, file);
                        e.target.value = '';
                      }}
                      className="sr-only"
                    />
                  </label>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
