/**
 * @jest-environment jsdom
 *
 * Unit tests for the File System Access API integration layer.
 * Browser globals are unavailable in jsdom, so we mock FileSystemHandle objects.
 */

import {
  classify,
  isFsAccessSupported,
  verifyPermission,
  buildTreeFromHandle,
  createHandleMaps,
  writeFileToDir,
  deleteFileFromDir,
  renameFileInDir,
  revokeAllUrls,
  DirHandle,
  FileHandle,
} from '../fsAccess';

// ---- Mock handle factory ----

const makeFileHandle = (name: string, content = 'hello'): FileHandle => {
  const blob = new Blob([content], { type: 'image/png' });
  const file = new File([blob], name, { type: 'image/png', lastModified: 1700000000000 });
  const handle = {
    kind: 'file' as const,
    name,
    getFile: jest.fn().mockResolvedValue(file),
    createWritable: jest.fn().mockResolvedValue({
      write: jest.fn().mockResolvedValue(undefined),
      close: jest.fn().mockResolvedValue(undefined),
    }),
    queryPermission: jest.fn().mockResolvedValue('granted'),
    requestPermission: jest.fn().mockResolvedValue('granted'),
  };
  return handle as unknown as FileHandle;
};

const makeDirHandle = (name: string, entries: Array<FileHandle | DirHandle> = []): DirHandle => {
  const handle: any = {
    kind: 'directory',
    name,
    queryPermission: jest.fn().mockResolvedValue('granted'),
    requestPermission: jest.fn().mockResolvedValue('granted'),
    getFileHandle: jest.fn().mockImplementation(async (n: string) => makeFileHandle(n)),
    removeEntry: jest.fn().mockResolvedValue(undefined),
    values: async function* () {
      for (const e of entries) yield e as any;
    },
  };
  return handle as DirHandle;
};

beforeAll(() => {
  // Provide URL.createObjectURL / revokeObjectURL for jsdom
  (global as any).URL.createObjectURL = jest.fn(() => 'blob:mock-url');
  (global as any).URL.revokeObjectURL = jest.fn();
});

describe('classify()', () => {
  test('detects images and videos', () => {
    expect(classify('photo.jpg')).toBe('image');
    expect(classify('clip.MP4')).toBe('video');
    expect(classify('document.pdf')).toBeNull();
    expect(classify('noext')).toBeNull();
  });
});

describe('isFsAccessSupported()', () => {
  test('returns false in jsdom (no window.showDirectoryPicker)', () => {
    expect(isFsAccessSupported()).toBe(false);
  });

  test('returns true when window.showDirectoryPicker is defined', () => {
    (window as any).showDirectoryPicker = jest.fn();
    expect(isFsAccessSupported()).toBe(true);
    delete (window as any).showDirectoryPicker;
  });
});

describe('verifyPermission()', () => {
  test('returns true when already granted', async () => {
    const h = makeFileHandle('a.png');
    expect(await verifyPermission(h, 'readwrite')).toBe(true);
  });

  test('falls back to requestPermission when query returns prompt', async () => {
    const h = makeFileHandle('a.png');
    (h.queryPermission as jest.Mock).mockResolvedValueOnce('prompt');
    expect(await verifyPermission(h, 'readwrite')).toBe(true);
    expect(h.requestPermission).toHaveBeenCalled();
  });

  test('returns false when permission denied', async () => {
    const h = makeFileHandle('a.png');
    (h.queryPermission as jest.Mock).mockResolvedValueOnce('prompt');
    (h.requestPermission as jest.Mock).mockResolvedValueOnce('denied');
    expect(await verifyPermission(h, 'readwrite')).toBe(false);
  });

  test('returns true when permission API is missing', async () => {
    const bare = { name: 'x' } as any;
    expect(await verifyPermission(bare, 'readwrite')).toBe(true);
  });
});

describe('buildTreeFromHandle()', () => {
  test('produces a SkyRiver FolderNode mirroring directory contents', async () => {
    const sub = makeDirHandle('Nature', [makeFileHandle('leaf.png')]);
    const root = makeDirHandle('Pictures', [makeFileHandle('a.jpg'), makeFileHandle('b.png'), sub]);
    const maps = createHandleMaps();

    const tree = await buildTreeFromHandle(root, maps);

    expect(tree.name).toBe('Pictures');
    expect(tree.path).toBe('/Pictures');
    expect(tree.items.map((i) => i.name).sort()).toEqual(['a.jpg', 'b.png']);
    expect(tree.children).toHaveLength(1);
    expect(tree.children[0].name).toBe('Nature');
    expect(tree.children[0].items[0].name).toBe('leaf.png');

    // maps are populated
    expect(maps.dirs.get('/Pictures')).toBe(root);
    expect(maps.dirs.get('/Pictures/Nature')).toBe(sub);
    expect(maps.files.has('/Pictures/a.jpg')).toBe(true);
    expect(maps.files.has('/Pictures/Nature/leaf.png')).toBe(true);
  });

  test('skips files with unsupported extensions', async () => {
    const root = makeDirHandle('Mix', [makeFileHandle('a.jpg'), makeFileHandle('readme.txt')]);
    const maps = createHandleMaps();
    const tree = await buildTreeFromHandle(root, maps);
    expect(tree.items.map((i) => i.name)).toEqual(['a.jpg']);
  });
});

describe('writeFileToDir()', () => {
  test('creates a writable, writes data, and closes it', async () => {
    const dir = makeDirHandle('out');
    const blob = new Blob(['data']);
    await writeFileToDir(dir, 'new.png', blob);
    expect(dir.getFileHandle).toHaveBeenCalledWith('new.png', { create: true });
  });

  test('throws when permission is denied', async () => {
    const dir = makeDirHandle('out');
    (dir.queryPermission as jest.Mock).mockResolvedValueOnce('prompt');
    (dir.requestPermission as jest.Mock).mockResolvedValueOnce('denied');
    await expect(writeFileToDir(dir, 'x.png', new Blob(['z']))).rejects.toThrow(/permission/i);
  });
});

describe('deleteFileFromDir()', () => {
  test('calls removeEntry on the parent', async () => {
    const dir = makeDirHandle('out');
    await deleteFileFromDir(dir, 'a.png');
    expect((dir as any).removeEntry).toHaveBeenCalledWith('a.png');
  });
});

describe('renameFileInDir()', () => {
  test('uses native move() when available', async () => {
    const dir = makeDirHandle('out');
    const file = makeFileHandle('old.png');
    (file as any).move = jest.fn().mockResolvedValue(undefined);
    await renameFileInDir(dir, file, 'old.png', 'new.png');
    expect((file as any).move).toHaveBeenCalledWith('new.png');
  });

  test('falls back to copy + delete when move() is missing', async () => {
    const dir = makeDirHandle('out');
    const file = makeFileHandle('old.png');
    await renameFileInDir(dir, file, 'old.png', 'new.png');
    expect(dir.getFileHandle).toHaveBeenCalledWith('new.png', { create: true });
    expect((dir as any).removeEntry).toHaveBeenCalledWith('old.png');
  });

  test('is a no-op when names match', async () => {
    const dir = makeDirHandle('out');
    const file = makeFileHandle('same.png');
    const result = await renameFileInDir(dir, file, 'same.png', 'same.png');
    expect(result).toBe(file);
    expect((dir as any).removeEntry).not.toHaveBeenCalled();
  });
});

describe('revokeAllUrls()', () => {
  test('revokes and clears all tracked object URLs', () => {
    const maps = createHandleMaps();
    maps.objectUrls.add('blob:1');
    maps.objectUrls.add('blob:2');
    revokeAllUrls(maps);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:1');
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:2');
    expect(maps.objectUrls.size).toBe(0);
  });
});
