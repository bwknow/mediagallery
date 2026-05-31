import React, { useState, useCallback } from 'react';
import { useMedia } from '@/contexts/MediaContext';
import MediaCard from './MediaCard';
import CommentsDialog from './CommentsDialog';
import PreviewDialog from './PreviewDialog';
import { MediaItem } from '@/lib/fileSystem';
import { ChevronLeft, ChevronRight, UploadCloud, ImageOff, Sparkles } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';

const Gallery: React.FC = () => {
  const {
    visibleItems, page, setPage, pageSize, setPageSize,
    thumbnailSize, currentPath, tree, addImageFromFile,
  } = useMedia();
  const [commentItem, setCommentItem] = useState<MediaItem | null>(null);
  const [previewIndex, setPreviewIndex] = useState<number>(-1);
  const [dragOver, setDragOver] = useState(false);

  const totalPages = Math.max(1, Math.ceil(visibleItems.length / pageSize));
  const pageItems = visibleItems.slice((page - 1) * pageSize, page * pageSize);
  const isSmart = currentPath.startsWith('/smart/');

  const openPreview = (item: MediaItem) => {
    const idx = visibleItems.findIndex((i) => i.id === item.id);
    setPreviewIndex(idx >= 0 ? idx : 0);
  };

  const onDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (isSmart) {
      toast({ title: 'Cannot import here', description: 'Smart albums are virtual — switch to a real folder.', variant: 'destructive' });
      return;
    }
    const target = currentPath || tree.path;
    const files = Array.from(e.dataTransfer.files).filter((f) => f.type.startsWith('image/'));
    files.forEach((f) => addImageFromFile(f, target));
    if (files.length) toast({ title: 'Dropped', description: `${files.length} image(s) imported.` });
  }, [currentPath, tree.path, addImageFromFile, isSmart]);

  // Pretty header label for smart-album paths.
  const headerTitle = (() => {
    if (!isSmart) return currentPath.split('/').filter(Boolean).pop() || 'Gallery';
    const parts = currentPath.split('/').filter(Boolean);
    if (parts[1] === 'camera') return `Shot with ${decodeURIComponent(parts.slice(2).join('/')).replace(/-/g, ' ')}`;
    if (parts[1] === 'month') {
      const [y, m] = parts[2]?.split('-') || [];
      const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
      if (y && m) return `Photos from ${months[Number(m) - 1]} ${y}`;
    }
    return 'Smart Album';
  })();

  return (
    <div className="flex-1 overflow-y-auto bg-slate-50 dark:bg-slate-950">
      <div
        onDragOver={(e) => { if (!isSmart) { e.preventDefault(); setDragOver(true); } }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        className="p-6 min-h-full relative"
      >
        {dragOver && !isSmart && (
          <div className="absolute inset-3 z-20 border-4 border-dashed border-sky-400 bg-sky-50/80 dark:bg-sky-900/30 rounded-2xl flex flex-col items-center justify-center pointer-events-none">
            <UploadCloud className="w-12 h-12 text-sky-500 mb-2" />
            <p className="text-lg font-semibold text-sky-700 dark:text-sky-200">Drop images to import</p>
          </div>
        )}

        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <div className="text-xs text-slate-500 flex items-center gap-1">
              {isSmart && <Sparkles className="w-3 h-3 text-purple-500" />}
              {currentPath}
            </div>
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">{headerTitle}</h2>
            <p className="text-sm text-slate-500">{visibleItems.length} items</p>
          </div>
          <div className="flex items-center gap-2 text-sm">
            <label className="text-slate-500">Per page</label>
            <select
              value={pageSize}
              onChange={(e) => { setPageSize(Number(e.target.value)); setPage(1); }}
              className="px-2 py-1 rounded bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700"
            >
              {[8, 12, 24, 48].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>

        {pageItems.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 text-slate-400">
            <ImageOff className="w-16 h-16 mb-3" />
            <p className="text-lg">No media here yet.</p>
            <p className="text-sm">Drag &amp; drop images, or use the Import button.</p>
          </div>
        ) : (
          <div className="flex flex-wrap gap-4" data-testid="gallery-grid">
            {pageItems.map((item) => (
              <MediaCard
                key={item.id}
                item={item}
                size={thumbnailSize}
                onComment={setCommentItem}
                onPreview={openPreview}
              />
            ))}
          </div>
        )}

        {totalPages > 1 && (
          <div className="flex items-center justify-center gap-2 mt-8">
            <button
              onClick={() => setPage(Math.max(1, page - 1))}
              disabled={page === 1}
              className="p-2 rounded-md bg-white dark:bg-slate-800 disabled:opacity-40 border border-slate-200 dark:border-slate-700"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-sm text-slate-600 dark:text-slate-300">
              Page {page} / {totalPages}
            </span>
            <button
              onClick={() => setPage(Math.min(totalPages, page + 1))}
              disabled={page === totalPages}
              className="p-2 rounded-md bg-white dark:bg-slate-800 disabled:opacity-40 border border-slate-200 dark:border-slate-700"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      <CommentsDialog item={commentItem} onClose={() => setCommentItem(null)} />
      <PreviewDialog
        items={visibleItems}
        index={previewIndex}
        onClose={() => setPreviewIndex(-1)}
        onIndexChange={setPreviewIndex}
      />
    </div>
  );
};

export default Gallery;