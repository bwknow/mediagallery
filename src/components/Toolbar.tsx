import React, { useRef, useState } from 'react';
import { Search, Upload, Youtube, Plus, X } from 'lucide-react';
import { useMedia, SortKey } from '@/contexts/MediaContext';
import { toast } from '@/components/ui/use-toast';
import SearchResults from './SearchResults';
import ExifFilters from './ExifFilters';

const Toolbar: React.FC = () => {
  const {
    search, setSearch,
    showFavoritesOnly, setShowFavoritesOnly,
    minRating, setMinRating,
    sortKey, setSortKey,
    thumbnailSize, setThumbnailSize,
    currentPath, tree, addImageFromFile, addYouTube,
    globalSearchResults, jumpToFolder,
  } = useMedia();

  const fileRef = useRef<HTMLInputElement>(null);
  const [ytOpen, setYtOpen] = useState(false);
  const [ytUrl, setYtUrl] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const searchWrapRef = useRef<HTMLDivElement>(null);
  // Always target a real folder path so the FS writer can resolve a dir handle.
  const targetFolder = currentPath || tree.path;

  const onPickFiles = (files: FileList | null) => {
    if (!files) return;
    Array.from(files).forEach((f) => {
      if (f.type.startsWith('image/')) addImageFromFile(f, targetFolder);
    });
    toast({ title: 'Imported', description: `${files.length} file(s) added to ${targetFolder}` });
  };

  const submitYt = () => {
    if (addYouTube(ytUrl, targetFolder)) {
      toast({ title: 'YouTube video added', description: ytUrl });
      setYtUrl('');
      setYtOpen(false);
    } else {
      toast({ title: 'Invalid YouTube URL', variant: 'destructive' });
    }
  };

  // Close the search dropdown on outside click.
  React.useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!searchWrapRef.current) return;
      if (!searchWrapRef.current.contains(e.target as Node)) setSearchFocused(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  return (
    <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
      <div className="p-3 flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[200px] max-w-md" ref={searchWrapRef}>
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            aria-label="Search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onFocus={() => setSearchFocused(true)}
            placeholder="Search media (name, ext, EXIF date)…"
            className="w-full pl-9 pr-9 py-2 text-sm rounded-md bg-slate-100 dark:bg-slate-800 border border-transparent focus:border-sky-400 focus:bg-white dark:focus:bg-slate-900 outline-none"
          />
          {search && (
            <button
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700"
            >
              <X className="w-3.5 h-3.5 text-slate-400" />
            </button>
          )}
          {searchFocused && (
            <SearchResults
              query={search}
              results={globalSearchResults}
              onJump={jumpToFolder}
              onClose={() => setSearchFocused(false)}
            />
          )}
        </div>

        <label className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300 cursor-pointer select-none px-2">
          <input
            type="checkbox"
            checked={showFavoritesOnly}
            onChange={(e) => setShowFavoritesOnly(e.target.checked)}
            className="accent-amber-500"
          />
          Favorites only
        </label>

        <select
          aria-label="Min rating"
          value={minRating}
          onChange={(e) => setMinRating(Number(e.target.value))}
          className="text-sm px-2 py-2 rounded-md bg-slate-100 dark:bg-slate-800 border border-transparent"
        >
          <option value={0}>Any rating</option>
          {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>{n}+ stars</option>)}
        </select>

        <select
          aria-label="Sort"
          value={sortKey}
          onChange={(e) => setSortKey(e.target.value as SortKey)}
          className="text-sm px-2 py-2 rounded-md bg-slate-100 dark:bg-slate-800 border border-transparent"
        >
          <option value="name">Sort: Name</option>
          <option value="date">Sort: Date</option>
          <option value="rating">Sort: Rating</option>
        </select>

        <div className="flex items-center gap-2 px-2">
          <span className="text-xs text-slate-500">Size</span>
          <input
            aria-label="Thumbnail size"
            type="range"
            min={120}
            max={320}
            step={10}
            value={thumbnailSize}
            onChange={(e) => setThumbnailSize(Number(e.target.value))}
            className="accent-sky-500"
          />
        </div>

        <div className="flex items-center gap-2 ml-auto">
          <button
            onClick={() => fileRef.current?.click()}
            className="flex items-center gap-1.5 text-sm px-3 py-2 rounded-md bg-sky-500 text-white hover:bg-sky-600"
          >
            <Upload className="w-4 h-4" /> Import
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={(e) => onPickFiles(e.target.files)}
          />
          <button
            onClick={() => setYtOpen((v) => !v)}
            className="flex items-center gap-1.5 text-sm px-3 py-2 rounded-md bg-red-500 text-white hover:bg-red-600"
          >
            <Youtube className="w-4 h-4" /> YouTube
          </button>
        </div>

        {ytOpen && (
          <div className="w-full flex items-center gap-2 pt-2">
            <Plus className="w-4 h-4 text-red-500" />
            <input
              value={ytUrl}
              onChange={(e) => setYtUrl(e.target.value)}
              placeholder="Paste YouTube URL (https://youtu.be/...)"
              className="flex-1 px-3 py-2 text-sm rounded-md bg-slate-100 dark:bg-slate-800 outline-none focus:ring-2 focus:ring-red-400"
            />
            <button onClick={submitYt} className="text-sm px-3 py-2 rounded-md bg-red-500 text-white hover:bg-red-600">
              Add Video
            </button>
          </div>
        )}
      </div>

      <ExifFilters />
    </div>
  );
};

export default Toolbar;
