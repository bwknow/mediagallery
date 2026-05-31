import React, { useEffect, useCallback } from 'react';
import { MediaItem } from '@/lib/fileSystem';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Camera,
  Aperture,
  Timer,
  Sun,
  Ruler,
  MapPin,
  Calendar,
} from 'lucide-react';

interface Props {
  items: MediaItem[];
  index: number;
  onClose: () => void;
  onIndexChange: (i: number) => void;
}

const fmtExposure = (s?: number) => {
  if (!s) return null;
  if (s >= 1) return `${s}s`;
  return `1/${Math.round(1 / s)}s`;
};
const fmtDate = (iso?: string) => {
  if (!iso) return null;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
};

const ExifPanel: React.FC<{ item: MediaItem }> = ({ item }) => {
  const exif = item.exif;
  if (!exif || Object.keys(exif).length === 0) {
    return (
      <div className="text-xs text-slate-400 italic">
        No EXIF metadata available for this file.
      </div>
    );
  }
  const rows: { icon: React.ReactNode; label: string; value: React.ReactNode }[] = [];
  if (exif.camera) rows.push({ icon: <Camera className="w-3.5 h-3.5" />, label: 'Camera', value: exif.camera });
  if (exif.lens) rows.push({ icon: <Ruler className="w-3.5 h-3.5" />, label: 'Lens', value: exif.lens });
  if (exif.iso != null) rows.push({ icon: <Sun className="w-3.5 h-3.5" />, label: 'ISO', value: String(exif.iso) });
  if (exif.fNumber != null) rows.push({ icon: <Aperture className="w-3.5 h-3.5" />, label: 'Aperture', value: `ƒ/${exif.fNumber}` });
  const exposure = fmtExposure(exif.exposureTime);
  if (exposure) rows.push({ icon: <Timer className="w-3.5 h-3.5" />, label: 'Shutter', value: exposure });
  if (exif.focalLength) rows.push({ icon: <Ruler className="w-3.5 h-3.5" />, label: 'Focal length', value: `${exif.focalLength}mm` });
  const date = fmtDate(exif.capturedAt);
  if (date) rows.push({ icon: <Calendar className="w-3.5 h-3.5" />, label: 'Captured', value: date });
  if (exif.width && exif.height) rows.push({ icon: <Ruler className="w-3.5 h-3.5" />, label: 'Dimensions', value: `${exif.width} × ${exif.height}` });
  if (exif.gps) {
    rows.push({
      icon: <MapPin className="w-3.5 h-3.5" />,
      label: 'GPS',
      value: (
        <a
          href={`https://www.openstreetmap.org/?mlat=${exif.gps.lat}&mlon=${exif.gps.lon}#map=15/${exif.gps.lat}/${exif.gps.lon}`}
          target="_blank"
          rel="noopener noreferrer"
          className="underline text-sky-300 hover:text-sky-200"
        >
          {exif.gps.lat.toFixed(5)}, {exif.gps.lon.toFixed(5)}
        </a>
      ),
    });
  }

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1.5 text-xs">
      {rows.map((r) => (
        <div key={r.label} className="flex items-center gap-2 text-slate-200">
          <span className="text-slate-400">{r.icon}</span>
          <span className="text-slate-400 w-20 shrink-0">{r.label}</span>
          <span className="font-medium truncate">{r.value}</span>
        </div>
      ))}
    </div>
  );
};

const PreviewDialog: React.FC<Props> = ({ items, index, onClose, onIndexChange }) => {
  const item = index >= 0 && index < items.length ? items[index] : null;
  const isOpen = !!item;
  const total = items.length;

  const goNext = useCallback(() => {
    if (!total) return;
    onIndexChange((index + 1) % total);
  }, [index, total, onIndexChange]);

  const goPrev = useCallback(() => {
    if (!total) return;
    onIndexChange((index - 1 + total) % total);
  }, [index, total, onIndexChange]);

  // Keyboard navigation: Escape closes, Left/Right cycles through items.
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, goNext, goPrev]);

  if (!item) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Preview: ${item.name}`}
    >
      <button
        onClick={onClose}
        aria-label="Close preview (Esc)"
        className="absolute top-4 right-4 p-2 rounded-full bg-white/10 text-white hover:bg-white/20 z-10"
      >
        <X className="w-5 h-5" />
      </button>

      {total > 1 && (
        <>
          <button
            onClick={(e) => { e.stopPropagation(); goPrev(); }}
            aria-label="Previous image (Left arrow)"
            className="absolute left-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-white/10 text-white hover:bg-white/25 z-10"
          >
            <ChevronLeft className="w-6 h-6" />
          </button>
          <button
            onClick={(e) => { e.stopPropagation(); goNext(); }}
            aria-label="Next image (Right arrow)"
            className="absolute right-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-white/10 text-white hover:bg-white/25 z-10"
          >
            <ChevronRight className="w-6 h-6" />
          </button>
          <div className="absolute top-4 left-4 px-2.5 py-1 rounded-full bg-white/10 text-white text-xs z-10">
            {index + 1} / {total}
          </div>
        </>
      )}

      <div
        className="max-w-6xl w-full flex flex-col items-center"
        onClick={(e) => e.stopPropagation()}
      >
        {item.type === 'youtube' ? (
          <div className="aspect-video w-full">
            <iframe
              src={item.url}
              title={item.name}
              className="w-full h-full rounded-lg"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          </div>
        ) : item.type === 'video' ? (
          <video
            src={item.url}
            controls
            autoPlay
            className="w-full max-h-[70vh] rounded-lg bg-black"
          />
        ) : (
          <img
            src={item.url}
            alt={item.name}
            className="w-full max-h-[70vh] object-contain rounded-lg"
          />
        )}

        <div className="w-full mt-3 bg-slate-900/60 backdrop-blur rounded-lg p-3 border border-white/10">
          <div className="flex items-center justify-between gap-3 mb-2">
            <p className="text-white text-sm font-medium truncate">{item.name}</p>
            <p className="text-[11px] text-slate-400 hidden sm:block">
              Esc to close · ← → to navigate
            </p>
          </div>
          <ExifPanel item={item} />
        </div>
      </div>
    </div>
  );
};

export default PreviewDialog;
