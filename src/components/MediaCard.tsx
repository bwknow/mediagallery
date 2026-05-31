import React, { useState } from 'react';
import { Star, Share2, Trash2, MessageSquare, Pencil, Play } from 'lucide-react';
import { MediaItem } from '@/lib/fileSystem';
import { useMedia } from '@/contexts/MediaContext';
import { cn } from '@/lib/utils';
import { toast } from '@/components/ui/use-toast';

interface Props {
  item: MediaItem;
  size: number;
  onComment: (item: MediaItem) => void;
  onPreview: (item: MediaItem) => void;
}

const MediaCard: React.FC<Props> = ({ item, size, onComment, onPreview }) => {
  const { favorites, ratings, toggleFavorite, setRating, deleteItem, renameItem } = useMedia();
  const [hover, setHover] = useState(0);
  const fav = !!favorites[item.id];
  const rating = ratings[item.id] || 0;

  const share = async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#${encodeURIComponent(item.id)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: item.name, url: shareUrl });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        toast({ title: 'Link copied', description: 'Share URL copied to clipboard.' });
      }
    } catch {
      toast({ title: 'Share cancelled' });
    }
  };

  const rename = () => {
    const n = window.prompt('Rename item', item.name);
    if (n && n.trim()) {
      renameItem(item.id, n.trim());
      toast({ title: 'Renamed', description: `→ ${n.trim()}` });
    }
  };

  const remove = () => {
    if (confirm(`Delete "${item.name}"?`)) {
      deleteItem(item.id);
      toast({ title: 'Deleted', description: item.name });
    }
  };

  return (
    <div
      className="group relative bg-white dark:bg-slate-800 rounded-xl overflow-hidden shadow-sm hover:shadow-xl ring-1 ring-slate-200 dark:ring-slate-700 transition-all"
      style={{ width: size }}
      data-testid="media-card"
    >
      <div
        className="relative overflow-hidden bg-slate-100 dark:bg-slate-900 cursor-pointer"
        style={{ height: size * 0.75 }}
        onClick={() => onPreview(item)}
      >
        <img
          src={item.thumbnail}
          alt={item.name}
          loading="lazy"
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
        />
        {item.type === 'youtube' && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/30">
            <div className="bg-red-600 rounded-full p-3 shadow-lg">
              <Play className="w-6 h-6 text-white fill-white" />
            </div>
          </div>
        )}
        <button
          aria-label="Toggle favorite"
          onClick={(e) => {
            e.stopPropagation();
            toggleFavorite(item.id);
          }}
          className="absolute top-2 right-2 p-1.5 rounded-full bg-white/90 dark:bg-slate-900/90 hover:bg-white shadow"
        >
          <Star className={cn('w-4 h-4', fav ? 'fill-amber-400 text-amber-400' : 'text-slate-400')} />
        </button>
      </div>

      <div className="p-2.5">
        <div className="text-xs font-medium truncate text-slate-800 dark:text-slate-200" title={item.name}>
          {item.name}
        </div>
        <div className="text-[10px] text-slate-500 truncate">{item.folderPath}</div>

        <div className="flex items-center justify-between mt-2">
          <div className="flex" onMouseLeave={() => setHover(0)}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                aria-label={`Rate ${n}`}
                onMouseEnter={() => setHover(n)}
                onClick={() => setRating(item.id, n === rating ? 0 : n)}
                className="p-0.5"
              >
                <Star
                  className={cn(
                    'w-3.5 h-3.5 transition-colors',
                    (hover || rating) >= n ? 'fill-amber-400 text-amber-400' : 'text-slate-300 dark:text-slate-600'
                  )}
                />
              </button>
            ))}
          </div>
          <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
            <button onClick={() => onComment(item)} title="Comment" className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700">
              <MessageSquare className="w-3.5 h-3.5 text-slate-500" />
            </button>
            <button onClick={share} title="Share" className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700">
              <Share2 className="w-3.5 h-3.5 text-slate-500" />
            </button>
            <button onClick={rename} title="Rename" className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700">
              <Pencil className="w-3.5 h-3.5 text-slate-500" />
            </button>
            <button onClick={remove} title="Delete" className="p-1 rounded hover:bg-red-50 dark:hover:bg-red-900/30">
              <Trash2 className="w-3.5 h-3.5 text-red-500" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MediaCard;
