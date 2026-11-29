import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Images } from 'lucide-react';

export interface DemoPhotoItem {
  id: string;
  filename: string;
  kind: string;
  phash: string;
  thumbnailUrl: string;
  result: {
    quality: string;
    summary: { en: string; hi?: string; mr?: string };
    facts: Array<{
      key: string;
      value: string;
      confidence?: number;
      bbox?: [number, number, number, number];
    }>;
    kbRefs: string[];
  };
}

export interface DemoTrayProps {
  onSelectDemoPhoto: (demoId: string) => void;
  onUploadImage: (imageBase64: string) => void;
  highlighted?: boolean;
  selectedId?: string | null;
}

function formatDemoLabel(id: string): string {
  return id.replaceAll('_', ' ');
}

/**
 * Thumbnail strip of demo photos plus file upload fallback for keyless vision testing.
 */
export function DemoTray({
  onSelectDemoPhoto,
  onUploadImage,
  highlighted = false,
  selectedId = null,
}: DemoTrayProps) {
  const [photos, setPhotos] = useState<DemoPhotoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/demo-photos')
      .then((res) => {
        if (!res.ok) throw new Error('Failed to load demo photos');
        return res.json() as Promise<{ photos: DemoPhotoItem[] }>;
      })
      .then((data) => {
        if (!active) return;
        setPhotos(data.photos);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Unable to load demo photos');
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onUploadImage(reader.result);
      }
    };
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  return (
    <section
      aria-label="Demo photo tray"
      className={`rounded-xl border bg-white p-3 transition-shadow ${
        highlighted ? 'border-amber-500 ring-2 ring-amber-400' : 'border-slate-200'
      }`}
    >
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Images className="h-4 w-4 text-teal-700" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-slate-900">Demo Photos</h3>
          {highlighted ? (
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-900">
              Pick a demo photo
            </span>
          ) : null}
        </div>

        <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-800 hover:bg-slate-100">
          <ImagePlus className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
          Upload photo
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="sr-only"
          />
        </label>
      </div>

      {loading ? (
        <p className="py-4 text-center text-xs text-slate-600">Loading demo photos...</p>
      ) : error ? (
        <p className="py-3 text-center text-xs text-red-700">{error}</p>
      ) : (
        <div className="flex gap-2.5 overflow-x-auto pb-1">
          {photos.map((photo) => {
            const isSelected = selectedId === photo.id;
            return (
              <button
                key={photo.id}
                type="button"
                onClick={() => onSelectDemoPhoto(photo.id)}
                className={`group flex w-28 shrink-0 flex-col overflow-hidden rounded-lg border text-left transition-colors focus:outline-none focus:ring-2 focus:ring-teal-600 ${
                  isSelected
                    ? 'border-teal-700 bg-teal-50'
                    : 'border-slate-200 bg-slate-50 hover:border-slate-400'
                }`}
              >
                <div className="aspect-[16/9] w-full bg-slate-900">
                  <img
                    src={photo.thumbnailUrl}
                    alt={formatDemoLabel(photo.id)}
                    className="h-full w-full object-cover"
                  />
                </div>
                <span className="truncate px-2 py-1 text-[11px] font-medium text-slate-800">
                  {formatDemoLabel(photo.id)}
                </span>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
