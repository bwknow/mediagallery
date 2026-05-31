import React, { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  initialFileSystem,
  FolderNode,
  MediaItem,
  findFolder,
  flattenItems,
  addItemToFolder,
  removeItemFromTree,
  renameItemInTree,
  parseYouTubeId,
} from '@/lib/fileSystem';
import {
  isFsAccessSupported,
  pickDirectory,
  buildTreeFromHandle,
  createHandleMaps,
  writeFileToDir,
  deleteFileFromDir,
  renameFileInDir,
  revokeAllUrls,
  HandleMaps,
  DirHandle,
} from '@/lib/fsAccess';
import { parseExif } from '@/lib/exif';
import {
  indexDirectory,
  loadAll,
  querySync,
  clearAll as clearSearchIndex,
  IndexedEntry,
} from '@/lib/searchIndex';
import { getJSONCookie, setJSONCookie, getCookie, setCookie } from '@/lib/cookies';
import { toast } from '@/components/ui/use-toast';

export type SortKey = 'name' | 'date' | 'rating';
export type Theme = 'light' | 'dark';
export type FsMode = 'demo' | 'real';

export interface SmartAlbum {
  id: string;        // path-friendly id, e.g. "camera/Apple-iPhone-15-Pro"
  path: string;      // full virtual path, e.g. "/smart/camera/Apple-iPhone-15-Pro"
  kind: 'camera' | 'month';
  label: string;
  count: number;
}

interface MediaContextType {
  tree: FolderNode;
  currentPath: string;
  setCurrentPath: (p: string) => void;
  currentFolder: FolderNode | null;
  visibleItems: MediaItem[];

  // file-system source
  fsMode: FsMode;
  fsSupported: boolean;
  fsRootName: string | null;
  isLoadingFs: boolean;
  connectFileSystem: () => Promise<void>;
  refreshFileSystem: () => Promise<void>;
  disconnectFileSystem: () => void;

  // smart albums (derived from EXIF)
  smartAlbums: SmartAlbum[];

  // global search index
  globalSearchResults: IndexedEntry[];
  isIndexing: boolean;
  indexProgress: number;
  reindexFileSystem: () => Promise<void>;
  jumpToFolder: (folderPath: string) => void;

  // user state (cookie-persisted)
  favorites: Record<string, boolean>;
  ratings: Record<string, number>;
  comments: Record<string, string>;
  toggleFavorite: (id: string) => void;
  setRating: (id: string, value: number) => void;
  setComment: (id: string, text: string) => void;

  // filter / sort / view
  showFavoritesOnly: boolean;
  setShowFavoritesOnly: (v: boolean) => void;
  search: string;
  setSearch: (s: string) => void;
  minRating: number;
  setMinRating: (n: number) => void;
  sortKey: SortKey;
  setSortKey: (k: SortKey) => void;
  thumbnailSize: number;
  setThumbnailSize: (n: number) => void;

  // EXIF filters
  cameraFilter: string;          // '' = any
  setCameraFilter: (s: string) => void;
  isoMin: number | null;
  isoMax: number | null;
  setIsoRange: (min: number | null, max: number | null) => void;
  dateFrom: string;              // YYYY-MM-DD ('' = any)
  dateTo: string;
  setDateRange: (from: string, to: string) => void;
  availableCameras: string[];

  // theme
  theme: Theme;
  setTheme: (t: Theme) => void;

  // pagination
  page: number;
  setPage: (p: number) => void;
  pageSize: number;
  setPageSize: (n: number) => void;

  // CRUD
  addImageFromFile: (file: File, folderPath: string) => void;
  addYouTube: (url: string, folderPath: string) => boolean;
  deleteItem: (id: string) => void;
  renameItem: (id: string, newName: string) => void;
}

const MediaContext = createContext<MediaContextType | null>(null);

export const useMedia = () => {
  const ctx = useContext(MediaContext);
  if (!ctx) throw new Error('useMedia must be used inside MediaProvider');
  return ctx;
};

const COOKIE = {
  fav: 'sr_favorites',
  rating: 'sr_ratings',
  comments: 'sr_comments',
  favOnly: 'sr_favonly',
  theme: 'sr_theme',
  sort: 'sr_sort',
  size: 'sr_size',
  path: 'sr_path',
};

// ---------- Smart-album helpers ----------

const slug = (s: string) => s.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const MONTH_LABELS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const monthKey = (iso: string) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};
const monthLabel = (key: string) => {
  const [y, m] = key.split('-');
  return `${MONTH_LABELS[Number(m) - 1]} ${y}`;
};

const computeSmartAlbums = (items: MediaItem[]): SmartAlbum[] => {
  const byCamera = new Map<string, number>();
  const byMonth = new Map<string, number>();
  for (const it of items) {
    if (!it.exif) continue;
    if (it.exif.camera) byCamera.set(it.exif.camera, (byCamera.get(it.exif.camera) || 0) + 1);
    const capture = it.exif.capturedAt;
    if (capture) {
      const k = monthKey(capture);
      if (k) byMonth.set(k, (byMonth.get(k) || 0) + 1);
    }
  }
  const cameras: SmartAlbum[] = Array.from(byCamera.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([cam, count]) => ({
      id: `camera/${slug(cam)}`,
      path: `/smart/camera/${slug(cam)}`,
      kind: 'camera' as const,
      label: `Shot with ${cam}`,
      count,
    }));
  const months: SmartAlbum[] = Array.from(byMonth.entries())
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([k, count]) => ({
      id: `month/${k}`,
      path: `/smart/month/${k}`,
      kind: 'month' as const,
      label: `Photos from ${monthLabel(k)}`,
      count,
    }));
  return [...months, ...cameras];
};

const matchesSmartAlbum = (item: MediaItem, smartPath: string): boolean => {
  if (!smartPath.startsWith('/smart/')) return false;
  const [, , kind, ...rest] = smartPath.split('/');
  const key = rest.join('/');
  if (kind === 'camera') return slug(item.exif?.camera || '') === key;
  if (kind === 'month') {
    const k = item.exif?.capturedAt ? monthKey(item.exif.capturedAt) : null;
    return k === key;
  }
  return false;
};

export const MediaProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [tree, setTree] = useState<FolderNode>(initialFileSystem);
  const [currentPath, setCurrentPathState] = useState<string>(getCookie(COOKIE.path) || '/main');

  // File-system mode
  const [fsMode, setFsMode] = useState<FsMode>('demo');
  const [fsRootName, setFsRootName] = useState<string | null>(null);
  const [isLoadingFs, setIsLoadingFs] = useState(false);
  const rootHandleRef = useRef<DirHandle | null>(null);
  const handleMapsRef = useRef<HandleMaps>(createHandleMaps());
  const fsSupported = isFsAccessSupported();

  // Search index
  const [isIndexing, setIsIndexing] = useState(false);
  const [indexProgress, setIndexProgress] = useState(0);
  const [globalSearchResults, setGlobalSearchResults] = useState<IndexedEntry[]>([]);

  // User state
  const [favorites, setFavorites] = useState<Record<string, boolean>>(() => getJSONCookie(COOKIE.fav, {}));
  const [ratings, setRatings] = useState<Record<string, number>>(() => getJSONCookie(COOKIE.rating, {}));
  const [comments, setComments] = useState<Record<string, string>>(() => getJSONCookie(COOKIE.comments, {}));
  const [showFavoritesOnly, setShowFavOnly] = useState<boolean>(() => getCookie(COOKIE.favOnly) === '1');
  const [search, setSearch] = useState('');
  const [minRating, setMinRating] = useState(0);
  const [sortKey, setSortKeyState] = useState<SortKey>(() => (getCookie(COOKIE.sort) as SortKey) || 'name');
  const [thumbnailSize, setThumbSize] = useState<number>(() => Number(getCookie(COOKIE.size)) || 200);
  const [theme, setThemeState] = useState<Theme>(() => (getCookie(COOKIE.theme) as Theme) || 'light');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(12);

  // EXIF filters
  const [cameraFilter, setCameraFilter] = useState('');
  const [isoMin, setIsoMin] = useState<number | null>(null);
  const [isoMax, setIsoMax] = useState<number | null>(null);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const setIsoRange = (min: number | null, max: number | null) => {
    setIsoMin(min);
    setIsoMax(max);
  };
  const setDateRange = (from: string, to: string) => {
    setDateFrom(from);
    setDateTo(to);
  };

  // Apply theme to root
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    setCookie(COOKIE.theme, theme);
  }, [theme]);

  // Persist user state in cookies
  useEffect(() => setJSONCookie(COOKIE.fav, favorites), [favorites]);
  useEffect(() => setJSONCookie(COOKIE.rating, ratings), [ratings]);
  useEffect(() => setJSONCookie(COOKIE.comments, comments), [comments]);
  useEffect(() => setCookie(COOKIE.favOnly, showFavoritesOnly ? '1' : '0'), [showFavoritesOnly]);
  useEffect(() => setCookie(COOKIE.sort, sortKey), [sortKey]);
  useEffect(() => setCookie(COOKIE.size, String(thumbnailSize)), [thumbnailSize]);
  useEffect(() => setCookie(COOKIE.path, currentPath), [currentPath]);

  // Warm the search index cache on mount.
  useEffect(() => {
    loadAll().catch(() => undefined);
  }, []);

  // Cleanup object URLs on unmount.
  useEffect(() => {
    const maps = handleMapsRef.current;
    return () => revokeAllUrls(maps);
  }, []);

  const setCurrentPath = useCallback((p: string) => {
    setCurrentPathState(p);
    setPage(1);
  }, []);

  const setTheme = (t: Theme) => setThemeState(t);
  const setSortKey = (k: SortKey) => setSortKeyState(k);
  const setShowFavoritesOnly = (v: boolean) => setShowFavOnly(v);
  const setThumbnailSize = (n: number) => setThumbSize(n);

  const isSmartPath = currentPath.startsWith('/smart/');
  const currentFolder = useMemo(
    () => (isSmartPath ? null : findFolder(tree, currentPath)),
    [tree, currentPath, isSmartPath]
  );

  const allItems = useMemo(() => flattenItems(tree), [tree]);

  const baseItems = useMemo(() => {
    if (isSmartPath) {
      return allItems.filter((i) => matchesSmartAlbum(i, currentPath));
    }
    if (!currentFolder) return allItems;
    if (currentFolder.path === tree.path) return allItems;
    return flattenItems(currentFolder);
  }, [tree, currentPath, currentFolder, isSmartPath, allItems]);

  const smartAlbums = useMemo(() => computeSmartAlbums(allItems), [allItems]);
  const availableCameras = useMemo(() => {
    const set = new Set<string>();
    for (const it of allItems) if (it.exif?.camera) set.add(it.exif.camera);
    return Array.from(set).sort();
  }, [allItems]);

  // Re-run sync search across the global index when the query changes.
  useEffect(() => {
    if (!search.trim()) {
      setGlobalSearchResults([]);
      return;
    }
    setGlobalSearchResults(querySync(search, 25));
  }, [search]);

  const visibleItems = useMemo(() => {
    let arr = [...baseItems];
    if (showFavoritesOnly) arr = arr.filter((i) => favorites[i.id]);
    if (search.trim()) {
      const q = search.toLowerCase();
      arr = arr.filter((i) => i.name.toLowerCase().includes(q));
    }
    if (minRating > 0) arr = arr.filter((i) => (ratings[i.id] || 0) >= minRating);

    // EXIF filters
    if (cameraFilter) arr = arr.filter((i) => i.exif?.camera === cameraFilter);
    if (isoMin != null) arr = arr.filter((i) => (i.exif?.iso ?? -1) >= isoMin);
    if (isoMax != null) arr = arr.filter((i) => (i.exif?.iso ?? Infinity) <= isoMax);
    if (dateFrom) {
      const from = new Date(dateFrom).getTime();
      arr = arr.filter((i) => {
        const t = i.exif?.capturedAt ? new Date(i.exif.capturedAt).getTime() : NaN;
        return !Number.isNaN(t) && t >= from;
      });
    }
    if (dateTo) {
      const to = new Date(dateTo).getTime() + 86399999;
      arr = arr.filter((i) => {
        const t = i.exif?.capturedAt ? new Date(i.exif.capturedAt).getTime() : NaN;
        return !Number.isNaN(t) && t <= to;
      });
    }

    arr.sort((a, b) => {
      if (sortKey === 'name') return a.name.localeCompare(b.name);
      if (sortKey === 'date') return new Date(b.dateAdded).getTime() - new Date(a.dateAdded).getTime();
      return (ratings[b.id] || 0) - (ratings[a.id] || 0);
    });
    return arr;
  }, [
    baseItems, showFavoritesOnly, favorites, search, minRating, ratings, sortKey,
    cameraFilter, isoMin, isoMax, dateFrom, dateTo,
  ]);

  const toggleFavorite = (id: string) => setFavorites((f) => ({ ...f, [id]: !f[id] }));
  const setRating = (id: string, value: number) => setRatings((r) => ({ ...r, [id]: value }));
  const setComment = (id: string, text: string) => setComments((c) => ({ ...c, [id]: text }));

  // ---------- Real file-system integration ----------

  const reloadFromHandle = useCallback(async (root: DirHandle) => {
    setIsLoadingFs(true);
    try {
      const newTree = await buildTreeFromHandle(root, handleMapsRef.current);
      setTree(newTree);
      setFsRootName(root.name);
      setCurrentPathState(newTree.path);
      setPage(1);
    } finally {
      setIsLoadingFs(false);
    }
  }, []);

  const runIndexer = useCallback(async (root: DirHandle) => {
    setIsIndexing(true);
    setIndexProgress(0);
    try {
      await indexDirectory(root, {
        parseExifFor: async (fh, name) => {
          try {
            const file = await fh.getFile();
            const meta = await parseExif(file);
            return {
              capturedAt: meta.capturedAt,
              width: meta.width,
              height: meta.height,
            };
          } catch {
            return {};
          }
        },
        onProgress: setIndexProgress,
      });
      // Refresh in-memory search snapshot.
      await loadAll();
    } finally {
      setIsIndexing(false);
    }
  }, []);

  const connectFileSystem = useCallback(async () => {
    if (!fsSupported) {
      toast({
        title: 'Not supported',
        description:
          "This browser doesn't expose the File System Access API. Try Chrome, Edge, or Opera on desktop.",
        variant: 'destructive',
      });
      return;
    }
    try {
      const handle = await pickDirectory('readwrite');
      if (!handle) return;
      rootHandleRef.current = handle as DirHandle;
      await reloadFromHandle(handle as DirHandle);
      setFsMode('real');
      toast({ title: 'Connected', description: `Reading from "${handle.name}"` });
      // Kick off background indexing.
      runIndexer(handle as DirHandle).then((c) => {
        toast({ title: 'Index ready', description: `${indexProgress || c || 0} files indexed for global search.` });
      });
    } catch (e: any) {
      toast({ title: 'Connection failed', description: e?.message || 'Unknown error', variant: 'destructive' });
    }
  }, [fsSupported, reloadFromHandle, runIndexer, indexProgress]);

  const refreshFileSystem = useCallback(async () => {
    if (!rootHandleRef.current) return;
    await reloadFromHandle(rootHandleRef.current);
    toast({ title: 'Refreshed', description: 'Folder contents reloaded from disk.' });
  }, [reloadFromHandle]);

  const reindexFileSystem = useCallback(async () => {
    if (!rootHandleRef.current) {
      toast({ title: 'No folder connected', description: 'Connect a folder first.', variant: 'destructive' });
      return;
    }
    await runIndexer(rootHandleRef.current);
    toast({ title: 'Search index rebuilt' });
  }, [runIndexer]);

  const disconnectFileSystem = useCallback(() => {
    revokeAllUrls(handleMapsRef.current);
    handleMapsRef.current = createHandleMaps();
    rootHandleRef.current = null;
    setFsRootName(null);
    setFsMode('demo');
    setTree(initialFileSystem);
    setCurrentPathState(initialFileSystem.path);
    setPage(1);
    clearSearchIndex().catch(() => undefined);
    setGlobalSearchResults([]);
    toast({ title: 'Disconnected', description: 'Reverted to the demo gallery.' });
  }, []);

  const jumpToFolder = useCallback(
    (folderPath: string) => {
      // If the target folder exists in the in-memory tree we navigate there;
      // otherwise we keep the user on the current view but still set the path
      // so the breadcrumb reflects the search result.
      const exists = findFolder(tree, folderPath);
      setCurrentPathState(exists ? folderPath : tree.path);
      setSearch('');
      setPage(1);
    },
    [tree]
  );

  // ---------- CRUD (mode-aware) ----------

  const addImageFromFile = (file: File, folderPath: string) => {
    if (fsMode === 'real') {
      const parent = handleMapsRef.current.dirs.get(folderPath);
      if (!parent) {
        toast({ title: 'Cannot write here', description: 'Folder handle missing.', variant: 'destructive' });
        return;
      }
      writeFileToDir(parent, file.name, file)
        .then(async () => {
          if (rootHandleRef.current) await reloadFromHandle(rootHandleRef.current);
        })
        .catch((e) => {
          toast({ title: 'Write failed', description: e.message, variant: 'destructive' });
        });
      return;
    }

    // Demo mode: load as data URL into the in-memory tree.
    const reader = new FileReader();
    reader.onload = async (e) => {
      const url = String(e.target?.result || '');
      // Best-effort EXIF for demo uploads.
      let exif;
      try {
        const parsed = await parseExif(file);
        if (Object.keys(parsed).length) exif = parsed;
      } catch {/* ignore */}
      const item: MediaItem = {
        id: `${folderPath}/upload-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        name: file.name,
        type: 'image',
        url,
        thumbnail: url,
        folderPath,
        dateAdded: new Date().toISOString(),
        size: file.size,
        exif,
      };
      setTree((t) => addItemToFolder(t, folderPath, item));
    };
    reader.readAsDataURL(file);
  };

  const addYouTube = (url: string, folderPath: string): boolean => {
    const id = parseYouTubeId(url);
    if (!id) return false;
    const item: MediaItem = {
      id: `${folderPath}/yt-${id}-${Date.now()}`,
      name: `YouTube ${id}`,
      type: 'youtube',
      url: `https://www.youtube.com/embed/${id}`,
      thumbnail: `https://img.youtube.com/vi/${id}/hqdefault.jpg`,
      folderPath,
      dateAdded: new Date().toISOString(),
    };
    setTree((t) => addItemToFolder(t, folderPath, item));
    return true;
  };

  const deleteItem = (id: string) => {
    if (fsMode === 'real') {
      const entry = handleMapsRef.current.files.get(id);
      if (entry) {
        deleteFileFromDir(entry.parent, entry.name)
          .then(async () => {
            handleMapsRef.current.files.delete(id);
            if (rootHandleRef.current) await reloadFromHandle(rootHandleRef.current);
          })
          .catch((e) => toast({ title: 'Delete failed', description: e.message, variant: 'destructive' }));
        return;
      }
    }
    setTree((t) => removeItemFromTree(t, id));
  };

  const renameItem = (id: string, newName: string) => {
    if (fsMode === 'real') {
      const entry = handleMapsRef.current.files.get(id);
      if (entry) {
        renameFileInDir(entry.parent, entry.file, entry.name, newName)
          .then(async () => {
            if (rootHandleRef.current) await reloadFromHandle(rootHandleRef.current);
          })
          .catch((e) => toast({ title: 'Rename failed', description: e.message, variant: 'destructive' }));
        return;
      }
    }
    setTree((t) => renameItemInTree(t, id, newName));
  };

  return (
    <MediaContext.Provider
      value={{
        tree,
        currentPath,
        setCurrentPath,
        currentFolder,
        visibleItems,

        fsMode,
        fsSupported,
        fsRootName,
        isLoadingFs,
        connectFileSystem,
        refreshFileSystem,
        disconnectFileSystem,

        smartAlbums,

        globalSearchResults,
        isIndexing,
        indexProgress,
        reindexFileSystem,
        jumpToFolder,

        favorites,
        ratings,
        comments,
        toggleFavorite,
        setRating,
        setComment,
        showFavoritesOnly,
        setShowFavoritesOnly,
        search,
        setSearch,
        minRating,
        setMinRating,
        sortKey,
        setSortKey,
        thumbnailSize,
        setThumbnailSize,

        cameraFilter,
        setCameraFilter,
        isoMin,
        isoMax,
        setIsoRange,
        dateFrom,
        dateTo,
        setDateRange,
        availableCameras,

        theme,
        setTheme,
        page,
        setPage,
        pageSize,
        setPageSize,
        addImageFromFile,
        addYouTube,
        deleteItem,
        renameItem,
      }}
    >
      {children}
    </MediaContext.Provider>
  );
};
