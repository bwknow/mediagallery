import React from 'react';
import { X, Sun, Moon, Trash2 } from 'lucide-react';
import { useMedia } from '@/contexts/MediaContext';
import { deleteCookie } from '@/lib/cookies';
import { toast } from '@/components/ui/use-toast';

interface Props {
  open: boolean;
  onClose: () => void;
}

const SettingsDialog: React.FC<Props> = ({ open, onClose }) => {
  const { theme, setTheme, pageSize, setPageSize, thumbnailSize, setThumbnailSize, favorites, ratings, comments } = useMedia();

  if (!open) return null;

  const reset = () => {
    if (!confirm('Clear all saved settings (favorites, ratings, comments, theme)?')) return;
    ['sr_favorites', 'sr_ratings', 'sr_comments', 'sr_favonly', 'sr_theme', 'sr_sort', 'sr_size', 'sr_path']
      .forEach(deleteCookie);
    toast({ title: 'Settings cleared', description: 'Reload to see defaults.' });
  };

  const favCount = Object.values(favorites).filter(Boolean).length;
  const ratedCount = Object.keys(ratings).length;
  const commentCount = Object.keys(comments).filter((k) => comments[k]).length;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" onClick={onClose}>
      <div className="bg-white dark:bg-slate-900 rounded-xl shadow-2xl w-full max-w-lg" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-semibold text-lg text-slate-900 dark:text-white">Settings</h3>
          <button onClick={onClose} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-800">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">Theme</label>
            <div className="flex gap-2">
              <button
                onClick={() => setTheme('light')}
                className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-md border ${theme === 'light' ? 'border-sky-500 bg-sky-50 dark:bg-sky-900/20 text-sky-700 dark:text-sky-300' : 'border-slate-200 dark:border-slate-700'}`}
              >
                <Sun className="w-4 h-4" /> Light
              </button>
              <button
                onClick={() => setTheme('dark')}
                className={`flex-1 flex items-center justify-center gap-2 px-3 py-2 rounded-md border ${theme === 'dark' ? 'border-sky-500 bg-sky-50 dark:bg-sky-900/20 text-sky-700 dark:text-sky-300' : 'border-slate-200 dark:border-slate-700'}`}
              >
                <Moon className="w-4 h-4" /> Dark
              </button>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Default page size: {pageSize}
            </label>
            <input
              type="range" min={4} max={48} step={4}
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              className="w-full accent-sky-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Thumbnail size: {thumbnailSize}px
            </label>
            <input
              type="range" min={120} max={320} step={10}
              value={thumbnailSize}
              onChange={(e) => setThumbnailSize(Number(e.target.value))}
              className="w-full accent-sky-500"
            />
          </div>

          <div className="grid grid-cols-3 gap-3 text-center">
            <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800">
              <div className="text-2xl font-bold text-amber-500">{favCount}</div>
              <div className="text-xs text-slate-500">Favorites</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800">
              <div className="text-2xl font-bold text-sky-500">{ratedCount}</div>
              <div className="text-xs text-slate-500">Ratings</div>
            </div>
            <div className="p-3 rounded-lg bg-slate-100 dark:bg-slate-800">
              <div className="text-2xl font-bold text-emerald-500">{commentCount}</div>
              <div className="text-xs text-slate-500">Comments</div>
            </div>
          </div>

          <button
            onClick={reset}
            className="w-full flex items-center justify-center gap-2 px-4 py-2 rounded-md bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40"
          >
            <Trash2 className="w-4 h-4" /> Clear all saved data
          </button>

          <p className="text-xs text-slate-400 text-center">
            All settings are saved to browser cookies and restored automatically.
          </p>
        </div>
      </div>
    </div>
  );
};

export default SettingsDialog;
