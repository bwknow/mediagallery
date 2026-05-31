import React from 'react';
import { Camera, X } from 'lucide-react';
import { useMedia } from '@/contexts/MediaContext';

const ExifFilters: React.FC = () => {
  const {
    availableCameras,
    cameraFilter, setCameraFilter,
    isoMin, isoMax, setIsoRange,
    dateFrom, dateTo, setDateRange,
  } = useMedia();

  const active =
    !!cameraFilter || isoMin != null || isoMax != null || !!dateFrom || !!dateTo;

  return (
    <div className="w-full flex flex-wrap items-center gap-2 px-3 py-2 bg-slate-50 dark:bg-slate-900/60 border-t border-slate-200 dark:border-slate-800 text-xs">
      <span className="flex items-center gap-1 text-slate-500">
        <Camera className="w-3.5 h-3.5" /> EXIF:
      </span>

      <select
        aria-label="Filter by camera"
        value={cameraFilter}
        onChange={(e) => setCameraFilter(e.target.value)}
        className="px-2 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
      >
        <option value="">Any camera</option>
        {availableCameras.map((c) => (
          <option key={c} value={c}>{c}</option>
        ))}
      </select>

      <span className="text-slate-400">ISO</span>
      <input
        aria-label="Min ISO"
        type="number"
        value={isoMin ?? ''}
        onChange={(e) => setIsoRange(e.target.value ? Number(e.target.value) : null, isoMax)}
        placeholder="min"
        className="w-20 px-2 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
      />
      <span className="text-slate-400">–</span>
      <input
        aria-label="Max ISO"
        type="number"
        value={isoMax ?? ''}
        onChange={(e) => setIsoRange(isoMin, e.target.value ? Number(e.target.value) : null)}
        placeholder="max"
        className="w-20 px-2 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
      />

      <span className="text-slate-400 ml-2">Date</span>
      <input
        aria-label="Date from"
        type="date"
        value={dateFrom}
        onChange={(e) => setDateRange(e.target.value, dateTo)}
        className="px-2 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
      />
      <span className="text-slate-400">to</span>
      <input
        aria-label="Date to"
        type="date"
        value={dateTo}
        onChange={(e) => setDateRange(dateFrom, e.target.value)}
        className="px-2 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
      />

      {active && (
        <button
          onClick={() => {
            setCameraFilter('');
            setIsoRange(null, null);
            setDateRange('', '');
          }}
          className="ml-auto flex items-center gap-1 px-2 py-1 rounded bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-700 dark:text-slate-200"
        >
          <X className="w-3 h-3" /> Clear EXIF filters
        </button>
      )}
    </div>
  );
};

export default ExifFilters;
