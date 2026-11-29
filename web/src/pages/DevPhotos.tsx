import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, RefreshCw, Upload } from 'lucide-react';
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
        if (typeof reader.result !== 'string') {
          throw new Error('Could not read image file');
        }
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
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Demo Photo Hash Registry</h1>
          <p className="mt-1 text-sm text-slate-600">
            Drop real device photos onto any slot below to compute and store its 64-bit dHash in
            SQLite without changing code.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadPhotos()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          Refresh
        </button>
      </div>

      {statusMessage ? (
        <div
          role="status"
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            statusMessage.type === 'success'
              ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
              : 'border-red-300 bg-red-50 text-red-900'
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{statusMessage.text}</span>
        </div>
      ) : null}

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-600">
          Loading demo photo slots...
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {photos.map((photo) => {
            const isSaving = savingId === photo.id;
            return (
              <div
                key={photo.id}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const file = e.dataTransfer.files?.[0];
                  if (file) registerPhotoFile(photo.id, file);
                }}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-xs"
              >
                <div>
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="font-mono text-sm font-semibold text-slate-900">
                      {photo.id}
                    </span>
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                      {photo.kind}
                    </span>
                  </div>

                  <div className="aspect-[16/9] w-full overflow-hidden rounded-lg border border-slate-200 bg-slate-900">
                    <img
                      src={photo.thumbnailUrl}
                      alt={photo.id}
                      className="h-full w-full object-contain"
                    />
                  </div>

                  <p className="mt-2.5 text-xs text-slate-700">{photo.result.summary.en}</p>

                  <div className="mt-2 rounded-md bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-600">
                    <span className="font-semibold text-slate-800">dHash: </span>
                    <span className="break-all">{photo.phash}</span>
                  </div>
                </div>

                <label className="mt-4 flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-teal-700 bg-teal-50/70 px-3 py-2 text-xs font-semibold text-teal-900 hover:bg-teal-100">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  {isSaving ? 'Computing dHash...' : 'Drop or select real photo'}
                  <input
                    type="file"
                    accept="image/*"
                    disabled={isSaving}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) registerPhotoFile(photo.id, file);
                      e.target.value = '';
                    }}
                    className="sr-only"
                  />
                </label>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
