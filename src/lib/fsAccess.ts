// File System Access API integration.
// Builds a SkyRiver FolderNode tree from a real user-selected directory and
// exposes CRUD helpers that operate on actual files on disk.
//
// Spec: https://developer.mozilla.org/docs/Web/API/File_System_Access_API
//
// All operations are written defensively because the API is still partially
// implemented across browsers (e.g. `move()` is Chromium-only).

import { FolderNode, MediaItem, MediaType } from './fileSystem';
import { canHaveExif, parseExif, measureImageDimensions } from './exif';

// ---------- Type bridges (the lib.dom typings are still partial) ----------

export type DirHandle = FileSystemDirectoryHandle & {
  // async iterators — present on real handles but not in older lib.dom.d.ts
  values?: () => AsyncIterableIterator<FileSystemHandle>;
  entries?: () => AsyncIterableIterator<[string, FileSystemHandle]>;
  queryPermission?: (d: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (d: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
};

export type FileHandle = FileSystemFileHandle & {
  move?: (newName: string) => Promise<void>;
  queryPermission?: (d: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
  requestPermission?: (d: { mode: 'read' | 'readwrite' }) => Promise<PermissionState>;
};

declare global {
  interface Window {
    showDirectoryPicker?: (opts?: {
      mode?: 'read' | 'readwrite';
      startIn?: string;
      id?: string;
    }) => Promise<FileSystemDirectoryHandle>;
  }
}

// Map every produced MediaItem.id -> the file + parent dir handle so we can
// read/delete/rename later without re-walking the whole tree.
export interface HandleMaps {
  files: Map<string, { file: FileHandle; parent: DirHandle; name: string }>;
  dirs: Map<string, DirHandle>;
  objectUrls: Set<string>; // for revocation on disconnect
}

export const createHandleMaps = (): HandleMaps => ({
  files: new Map(),
  dirs: new Map(),
  objectUrls: new Set(),
});

// ---------- Capability detection ----------

export const isFsAccessSupported = (): boolean =>
  typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';

// ---------- Permission helpers ----------

export const verifyPermission = async (
  handle: DirHandle | FileHandle,
  mode: 'read' | 'readwrite' = 'readwrite'
): Promise<boolean> => {
  try {
    if (typeof handle.queryPermission === 'function') {
      const status = await handle.queryPermission({ mode });
      if (status === 'granted') return true;
    }
    if (typeof handle.requestPermission === 'function') {
      const status = await handle.requestPermission({ mode });
      return status === 'granted';
    }
    // Older browsers without explicit permission APIs — assume granted after pick.
    return true;
  } catch {
    return false;
  }
};

// ---------- File classification ----------

const IMAGE_EXT = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'avif', 'svg'];
const VIDEO_EXT = ['mp4', 'webm', 'mov', 'm4v', 'avi', 'mkv', 'ogv'];

export const classify = (name: string): MediaType | null => {
  const ext = name.split('.').pop()?.toLowerCase() || '';
  if (IMAGE_EXT.includes(ext)) return 'image';
  if (VIDEO_EXT.includes(ext)) return 'video';
  return null;
};

const VIDEO_THUMB =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3" preserveAspectRatio="xMidYMid slice">
       <rect width="4" height="3" fill="%231e293b"/>
       <polygon points="1.6,1 1.6,2 2.6,1.5" fill="%230ea5e9"/>
     </svg>`.replace(/\s+/g, ' ')
  );

// ---------- Pick a directory ----------

export const pickDirectory = async (
  mode: 'read' | 'readwrite' = 'readwrite'
): Promise<DirHandle | null> => {
  if (!isFsAccessSupported()) {
    throw new Error('File System Access API is not supported in this browser.');
  }
  try {
    const handle = (await window.showDirectoryPicker!({ mode, id: 'skyriver-root' })) as DirHandle;
    const ok = await verifyPermission(handle, mode);
    if (!ok) return null;
    return handle;
  } catch (err: any) {
    if (err?.name === 'AbortError') return null;
    throw err;
  }
};

// ---------- Recursive directory walk ----------

const MAX_FILES_PER_DIR = 500; // safety net for huge folders
const MAX_DEPTH = 8;

export const buildTreeFromHandle = async (
  root: DirHandle,
  maps: HandleMaps
): Promise<FolderNode> => {
  maps.files.clear();
  maps.dirs.clear();
  // Revoke any previous object URLs.
  maps.objectUrls.forEach((u) => URL.revokeObjectURL(u));
  maps.objectUrls.clear();

  const walk = async (dir: DirHandle, path: string, depth: number): Promise<FolderNode> => {
    maps.dirs.set(path, dir);
    const node: FolderNode = {
      name: dir.name,
      path,
      items: [],
      children: [],
    };

    if (depth > MAX_DEPTH || typeof dir.values !== 'function') return node;

    let count = 0;
    try {
      for await (const entry of dir.values()) {
        if (count++ > MAX_FILES_PER_DIR) break;

        if (entry.kind === 'directory') {
          const subPath = `${path}/${entry.name}`;
          node.children.push(await walk(entry as DirHandle, subPath, depth + 1));
        } else if (entry.kind === 'file') {
          const type = classify(entry.name);
          if (!type) continue;
          const fileHandle = entry as FileHandle;
          const id = `${path}/${entry.name}`;
          let url = '';
          let size = 0;
          let dateAdded = new Date().toISOString();
          let exif: MediaItem['exif'] | undefined;

          try {
            const file = await fileHandle.getFile();
            size = file.size;
            dateAdded = new Date(file.lastModified).toISOString();
            if (type === 'image' || type === 'video') {
              url = URL.createObjectURL(file);
              maps.objectUrls.add(url);
            }
            // Parse EXIF for supported image formats.
            if (type === 'image' && canHaveExif(entry.name)) {
              try {
                const parsed = await parseExif(file);
                if (Object.keys(parsed).length) exif = parsed;
              } catch {
                /* ignore per-file EXIF failures */
              }
            }
            // Fallback: measure natural dimensions if EXIF didn't supply them.
            if (type === 'image' && url && (!exif?.width || !exif?.height)) {
              const dims = await measureImageDimensions(url);
              if (dims) {
                exif = { ...(exif || {}), width: dims.width, height: dims.height };
              }
            }
          } catch {
            // permission revoked or transient error — skip
            continue;
          }

          const item: MediaItem = {
            id,
            name: entry.name,
            type,
            url,
            thumbnail: type === 'video' ? VIDEO_THUMB : url,
            folderPath: path,
            dateAdded,
            size,
            exif,
          };
          node.items.push(item);
          maps.files.set(id, { file: fileHandle, parent: dir, name: entry.name });
        }
      }
    } catch (e) {
      console.warn('Failed to enumerate directory', path, e);
    }

    // Sort: folders first by name, items by name
    node.children.sort((a, b) => a.name.localeCompare(b.name));
    node.items.sort((a, b) => a.name.localeCompare(b.name));
    return node;
  };

  const rootPath = `/${root.name}`;
  return walk(root, rootPath, 0);
};

// ---------- CRUD on real disk ----------

export const writeFileToDir = async (
  parent: DirHandle,
  filename: string,
  data: Blob | ArrayBuffer | Uint8Array
): Promise<FileHandle> => {
  const handle = (await parent.getFileHandle(filename, { create: true })) as FileHandle;
  const ok = await verifyPermission(parent, 'readwrite');
  if (!ok) throw new Error('Write permission denied.');
  const writable = await handle.createWritable();
  // @ts-ignore — write accepts Blob/BufferSource
  await writable.write(data);
  await writable.close();
  return handle;
};

export const deleteFileFromDir = async (parent: DirHandle, filename: string): Promise<void> => {
  const ok = await verifyPermission(parent, 'readwrite');
  if (!ok) throw new Error('Delete permission denied.');
  // @ts-ignore — removeEntry is available on FileSystemDirectoryHandle
  await parent.removeEntry(filename);
};

export const renameFileInDir = async (
  parent: DirHandle,
  fileHandle: FileHandle,
  oldName: string,
  newName: string
): Promise<FileHandle> => {
  if (oldName === newName) return fileHandle;
  const ok = await verifyPermission(parent, 'readwrite');
  if (!ok) throw new Error('Rename permission denied.');

  // Preferred: native move() (Chromium 110+)
  if (typeof fileHandle.move === 'function') {
    try {
      await fileHandle.move(newName);
      return fileHandle;
    } catch {
      // fall through to copy+delete
    }
  }

  // Fallback: copy file with new name, delete old.
  const file = await fileHandle.getFile();
  const newHandle = await writeFileToDir(parent, newName, file);
  // @ts-ignore
  await parent.removeEntry(oldName);
  return newHandle as FileHandle;
};

// Revoke and clear all created object URLs (call on disconnect / refresh).
export const revokeAllUrls = (maps: HandleMaps): void => {
  maps.objectUrls.forEach((u) => URL.revokeObjectURL(u));
  maps.objectUrls.clear();
};
