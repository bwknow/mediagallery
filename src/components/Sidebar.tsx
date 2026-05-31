import React, { useState } from 'react';
import {
  ChevronRight,
  ChevronDown,
  Folder,
  FolderOpen,
  Settings,
  Home,
  Star,
  HardDrive,
  RefreshCw,
  Plug,
  Unplug,
  AlertTriangle,
  Loader2,
  Sparkles,
  Camera,
  CalendarDays,
  Database,
} from 'lucide-react';
import { FolderNode } from '@/lib/fileSystem';
import { useMedia } from '@/contexts/MediaContext';
import { cn } from '@/lib/utils';

interface NodeRowProps {
  node: FolderNode;
  depth: number;
}

const NodeRow: React.FC<NodeRowProps> = ({ node, depth }) => {
  const { currentPath, setCurrentPath } = useMedia();
  const [open, setOpen] = useState(depth < 1);
  const hasChildren = node.children.length > 0;
  const active = currentPath === node.path;

  return (
    <div>
      <button
        onClick={() => {
          setCurrentPath(node.path);
          if (hasChildren) setOpen((o) => !o);
        }}
        className={cn(
          'w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-sm transition-colors text-left',
          active
            ? 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-300 font-medium'
            : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
        )}
        style={{ paddingLeft: 8 + depth * 14 }}
      >
        {hasChildren ? (
          open ? <ChevronDown className="w-3.5 h-3.5 shrink-0" /> : <ChevronRight className="w-3.5 h-3.5 shrink-0" />
        ) : (
          <span className="w-3.5" />
        )}
        {open && hasChildren ? (
          <FolderOpen className="w-4 h-4 text-sky-500 shrink-0" />
        ) : (
          <Folder className="w-4 h-4 text-sky-500 shrink-0" />
        )}
        <span className="truncate flex-1">{node.name}</span>
        <span className="text-[10px] text-slate-400 tabular-nums">{node.items.length}</span>
      </button>
      {open && hasChildren && (
        <div>
          {node.children.map((c) => (
            <NodeRow key={c.path} node={c} depth={depth + 1} />
          ))}
        </div>
      )}
    </div>
  );
};

interface SidebarProps {
  onOpenSettings: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ onOpenSettings }) => {
  const {
    tree,
    setCurrentPath,
    currentPath,
    setShowFavoritesOnly,
    showFavoritesOnly,
    fsMode,
    fsSupported,
    fsRootName,
    isLoadingFs,
    connectFileSystem,
    refreshFileSystem,
    disconnectFileSystem,
    smartAlbums,
    isIndexing,
    indexProgress,
    reindexFileSystem,
  } = useMedia();

  const monthAlbums = smartAlbums.filter((a) => a.kind === 'month').slice(0, 12);
  const cameraAlbums = smartAlbums.filter((a) => a.kind === 'camera').slice(0, 10);

  return (
    <aside className="w-64 shrink-0 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 h-full flex flex-col">
      <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-3">
        <img
          src="https://d64gsuwffb70l.cloudfront.net/6a120b434c4409dabb5c0c0e_1779567537467_33293216.jpg"
          alt="SkyRiver logo"
          className="w-9 h-9 rounded-lg object-cover ring-2 ring-sky-200 dark:ring-sky-800"
        />
        <div>
          <h1 className="font-bold text-lg leading-tight text-slate-900 dark:text-white">SkyRiver</h1>
          <p className="text-[10px] text-slate-500 uppercase tracking-wider">Media Gallery</p>
        </div>
      </div>

      {/* File-system source panel */}
      <div className="p-3 border-b border-slate-200 dark:border-slate-800 space-y-2">
        {!fsSupported && (
          <div className="flex items-start gap-2 p-2 rounded-md bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-200 text-[11px]">
            <AlertTriangle className="w-3.5 h-3.5 mt-0.5 shrink-0" />
            <span>
              Your browser doesn&apos;t support the File System Access API. Demo gallery only.
              Try Chrome, Edge, or Opera on desktop.
            </span>
          </div>
        )}

        {fsMode === 'real' ? (
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300">
              <HardDrive className="w-3.5 h-3.5" />
              <span className="font-medium truncate">{fsRootName}</span>
              <span className="ml-auto px-1.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/40 text-[9px] uppercase">
                Live
              </span>
            </div>
            <div className="flex gap-1.5">
              <button
                onClick={refreshFileSystem}
                disabled={isLoadingFs}
                className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs disabled:opacity-50"
              >
                {isLoadingFs ? <Loader2 className="w-3 h-3 animate-spin" /> : <RefreshCw className="w-3 h-3" />}
                Refresh
              </button>
              <button
                onClick={disconnectFileSystem}
                className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-xs"
              >
                <Unplug className="w-3 h-3" /> Disconnect
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={connectFileSystem}
            disabled={!fsSupported || isLoadingFs}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md bg-sky-500 text-white hover:bg-sky-600 disabled:bg-slate-300 disabled:cursor-not-allowed text-sm"
          >
            {isLoadingFs ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plug className="w-4 h-4" />}
            {isLoadingFs ? 'Loading…' : 'Connect Folder'}
          </button>
        )}
      </div>

      <div className="p-2">
        <button
          onClick={() => setCurrentPath(tree.path)}
          className={cn(
            'w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm',
            currentPath === tree.path
              ? 'bg-sky-500 text-white'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
          )}
        >
          <Home className="w-4 h-4" /> All Media
        </button>
        <button
          onClick={() => setShowFavoritesOnly(!showFavoritesOnly)}
          className={cn(
            'mt-1 w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm',
            showFavoritesOnly
              ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300'
              : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
          )}
        >
          <Star className={cn('w-4 h-4', showFavoritesOnly && 'fill-amber-400')} /> Favorites Only
        </button>
      </div>

      <div className="px-2 pb-2 flex-1 overflow-y-auto">
        <div className="text-[10px] uppercase tracking-wider text-slate-400 px-2 py-2 font-semibold flex items-center gap-1">
          {fsMode === 'real' ? <HardDrive className="w-3 h-3" /> : null}
          {fsMode === 'real' ? 'Disk' : 'File System (Demo)'}
        </div>
        <NodeRow node={tree} depth={0} />

        {/* Smart Albums (auto-generated from EXIF) */}
        {smartAlbums.length > 0 && (
          <div className="mt-4">
            <div className="text-[10px] uppercase tracking-wider text-slate-400 px-2 py-2 font-semibold flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-purple-500" /> Smart Albums
            </div>

            {monthAlbums.length > 0 && (
              <div className="mb-1">
                <div className="px-2 py-1 text-[10px] text-slate-400 flex items-center gap-1">
                  <CalendarDays className="w-3 h-3" /> By month
                </div>
                {monthAlbums.map((a) => (
                  <button
                    key={a.path}
                    onClick={() => setCurrentPath(a.path)}
                    className={cn(
                      'w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-xs text-left',
                      currentPath === a.path
                        ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300 font-medium'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                    )}
                    style={{ paddingLeft: 22 }}
                  >
                    <span className="truncate flex-1">{a.label}</span>
                    <span className="text-[10px] text-slate-400 tabular-nums">{a.count}</span>
                  </button>
                ))}
              </div>
            )}

            {cameraAlbums.length > 0 && (
              <div className="mt-2">
                <div className="px-2 py-1 text-[10px] text-slate-400 flex items-center gap-1">
                  <Camera className="w-3 h-3" /> By camera
                </div>
                {cameraAlbums.map((a) => (
                  <button
                    key={a.path}
                    onClick={() => setCurrentPath(a.path)}
                    className={cn(
                      'w-full flex items-center gap-2 px-2 py-1.5 rounded-md text-xs text-left',
                      currentPath === a.path
                        ? 'bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300 font-medium'
                        : 'hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                    )}
                    style={{ paddingLeft: 22 }}
                  >
                    <span className="truncate flex-1">{a.label}</span>
                    <span className="text-[10px] text-slate-400 tabular-nums">{a.count}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {fsMode === 'real' && (
          <div className="mt-4 px-2">
            <button
              onClick={reindexFileSystem}
              disabled={isIndexing}
              className="w-full flex items-center justify-center gap-2 px-2 py-1.5 rounded-md text-xs bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-50"
            >
              {isIndexing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Database className="w-3 h-3" />}
              {isIndexing ? `Indexing… (${indexProgress})` : 'Rebuild search index'}
            </button>
          </div>
        )}
      </div>

      <div className="p-2 border-t border-slate-200 dark:border-slate-800">
        <button
          onClick={onOpenSettings}
          className="w-full flex items-center gap-2 px-3 py-2 rounded-md text-sm hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
        >
          <Settings className="w-4 h-4" /> Settings
        </button>
      </div>
    </aside>
  );
};

export default Sidebar;
