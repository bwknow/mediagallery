// IndexedDB-backed global search index. Walks every connected directory
// handle recursively and indexes file names, extensions, dimensions, and
// EXIF capture dates. Falls back to an in-memory store when IndexedDB
// is unavailable (older browsers, tests, private mode).

import { DirHandle } from './fsAccess';

export interface IndexedEntry {
  id: string;          // unique key: "<rootName>::<path>"
  rootName: string;    // top-level connected folder name
  path: string;        // e.g. "/Pictures/2024/IMG_001.jpg"
  folderPath: string;  // containing folder path (for "jump to folder")
  name: string;        // file name
  nameLower: string;
  ext: string;
  width?: number;
  height?: number;
  capturedAt?: string; // ISO date string from EXIF
  size?: number;
  lastModified?: number;
}

const DB_NAME = 'skyriver-search';
const STORE = 'entries';
const VERSION = 1;

const openDB = (): Promise<IDBDatabase | null> => {
  return new Promise((resolve) => {
    if (typeof indexedDB === 'undefined') return resolve(null);
    try {
      const req = indexedDB.open(DB_NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE)) {
          const store = db.createObjectStore(STORE, { keyPath: 'id' });
          store.createIndex('nameLower', 'nameLower', { unique: false });
          store.createIndex('rootName', 'rootName', { unique: false });
          store.createIndex('capturedAt', 'capturedAt', { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
};

// In-memory fallback (also used as a fast read cache).
const memoryStore = new Map<string, IndexedEntry>();

const tx = async (mode: IDBTransactionMode): Promise<IDBObjectStore | null> => {
  const db = await openDB();
  if (!db) return null;
  const t = db.transaction(STORE, mode);
  return t.objectStore(STORE);
};

export const putEntry = async (entry: IndexedEntry): Promise<void> => {
  memoryStore.set(entry.id, entry);
  const store = await tx('readwrite');
  if (!store) return;
  await new Promise<void>((resolve) => {
    const req = store.put(entry);
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();
  });
};

export const bulkPutEntries = async (entries: IndexedEntry[]): Promise<void> => {
  entries.forEach((e) => memoryStore.set(e.id, e));
  const store = await tx('readwrite');
  if (!store) return;
  await Promise.all(
    entries.map(
      (e) =>
        new Promise<void>((resolve) => {
          const req = store.put(e);
          req.onsuccess = () => resolve();
          req.onerror = () => resolve();
        })
    )
  );
};

export const clearRoot = async (rootName: string): Promise<void> => {
  // Drop in-memory rows for this root.
  Array.from(memoryStore.keys()).forEach((k) => {
    if (k.startsWith(`${rootName}::`)) memoryStore.delete(k);
  });
  const store = await tx('readwrite');
  if (!store) return;
  await new Promise<void>((resolve) => {
    const req = store.openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (!cursor) return resolve();
      if (cursor.value?.rootName === rootName) cursor.delete();
      cursor.continue();
    };
    req.onerror = () => resolve();
  });
};

export const clearAll = async (): Promise<void> => {
  memoryStore.clear();
  const store = await tx('readwrite');
  if (!store) return;
  await new Promise<void>((resolve) => {
    const req = store.clear();
    req.onsuccess = () => resolve();
    req.onerror = () => resolve();
  });
};

// Load every entry once into memory (used for fast prefix search).
export const loadAll = async (): Promise<IndexedEntry[]> => {
  // Prefer the memory snapshot if populated, but always try IDB at least once.
  const store = await tx('readonly');
  if (!store) return Array.from(memoryStore.values());
  return new Promise((resolve) => {
    const req = store.getAll();
    req.onsuccess = () => {
      const rows = (req.result as IndexedEntry[]) || [];
      rows.forEach((r) => memoryStore.set(r.id, r));
      resolve(Array.from(memoryStore.values()));
    };
    req.onerror = () => resolve(Array.from(memoryStore.values()));
  });
};

// Synchronous in-memory query for snappy UI dropdown.
export const querySync = (q: string, limit = 20): IndexedEntry[] => {
  const query = q.trim().toLowerCase();
  if (!query) return [];
  const out: IndexedEntry[] = [];
  for (const e of memoryStore.values()) {
    if (e.nameLower.includes(query) || e.ext.includes(query)) {
      out.push(e);
      if (out.length >= limit) break;
    }
  }
  return out;
};

// Recursively walk a connected directory handle and write index entries.
// Returns the number of entries indexed.
const INDEX_EXT_IMAGE = ['jpg', 'jpeg', 'png', 'gif', 'webp', 'bmp', 'avif', 'tif', 'tiff', 'heic', 'heif', 'svg'];
const INDEX_EXT_VIDEO = ['mp4', 'webm', 'mov', 'm4v', 'avi', 'mkv', 'ogv'];
const SHOULD_INDEX = (ext: string) =>
  INDEX_EXT_IMAGE.includes(ext) || INDEX_EXT_VIDEO.includes(ext);

const MAX_DEPTH = 10;
const MAX_ENTRIES = 5000;

export const indexDirectory = async (
  root: DirHandle,
  opts?: {
    parseExifFor?: (handle: FileSystemFileHandle, name: string) => Promise<{ capturedAt?: string; width?: number; height?: number }>;
    onProgress?: (count: number) => void;
  }
): Promise<number> => {
  await clearRoot(root.name);
  let count = 0;
  const buffer: IndexedEntry[] = [];

  const walk = async (dir: DirHandle, folderPath: string, depth: number): Promise<void> => {
    if (depth > MAX_DEPTH || count >= MAX_ENTRIES) return;
    if (typeof dir.values !== 'function') return;
    try {
      for await (const entry of dir.values()) {
        if (count >= MAX_ENTRIES) break;
        if (entry.kind === 'directory') {
          await walk(entry as DirHandle, `${folderPath}/${entry.name}`, depth + 1);
        } else if (entry.kind === 'file') {
          const ext = entry.name.split('.').pop()?.toLowerCase() || '';
          if (!SHOULD_INDEX(ext)) continue;

          let capturedAt: string | undefined;
          let width: number | undefined;
          let height: number | undefined;
          let size: number | undefined;
          let lastModified: number | undefined;

          try {
            const fh = entry as FileSystemFileHandle;
            const file = await fh.getFile();
            size = file.size;
            lastModified = file.lastModified;
            if (opts?.parseExifFor && INDEX_EXT_IMAGE.includes(ext)) {
              const meta = await opts.parseExifFor(fh, entry.name);
              capturedAt = meta.capturedAt;
              width = meta.width;
              height = meta.height;
            }
          } catch {
            // ignore single-file errors and keep indexing
          }

          const path = `${folderPath}/${entry.name}`;
          const rec: IndexedEntry = {
            id: `${root.name}::${path}`,
            rootName: root.name,
            path,
            folderPath,
            name: entry.name,
            nameLower: entry.name.toLowerCase(),
            ext,
            width,
            height,
            capturedAt,
            size,
            lastModified,
          };
          buffer.push(rec);
          count++;
          if (buffer.length >= 50) {
            await bulkPutEntries(buffer.splice(0, buffer.length));
            opts?.onProgress?.(count);
          }
        }
      }
    } catch (e) {
      console.warn('Index walk failed', folderPath, e);
    }
  };

  await walk(root, `/${root.name}`, 0);
  if (buffer.length) await bulkPutEntries(buffer);
  opts?.onProgress?.(count);
  return count;
};
