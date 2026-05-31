import {
  initialFileSystem,
  flattenItems,
  findFolder,
  addItemToFolder,
  removeItemFromTree,
  renameItemInTree,
  parseYouTubeId,
  MediaItem,
} from '../fileSystem';

describe('fileSystem helpers', () => {
  test('initial tree has root named main', () => {
    expect(initialFileSystem.name).toBe('main');
    expect(initialFileSystem.path).toBe('/main');
    expect(initialFileSystem.children.length).toBeGreaterThan(0);
  });

  test('findFolder returns nested folders', () => {
    expect(findFolder(initialFileSystem, '/main/Photos/Travel')?.name).toBe('Travel');
    expect(findFolder(initialFileSystem, '/does/not/exist')).toBeNull();
  });

  test('flattenItems returns descendants', () => {
    const all = flattenItems(initialFileSystem);
    expect(all.length).toBeGreaterThan(10);
    expect(all.every((i) => typeof i.id === 'string')).toBe(true);
  });

  test('addItemToFolder is immutable and appends', () => {
    const item: MediaItem = {
      id: 'test-1', name: 'x.jpg', type: 'image',
      url: 'u', thumbnail: 't', folderPath: '/main/Photos/Travel',
      dateAdded: new Date().toISOString(),
    };
    const next = addItemToFolder(initialFileSystem, '/main/Photos/Travel', item);
    expect(next).not.toBe(initialFileSystem);
    expect(findFolder(next, '/main/Photos/Travel')?.items.some((i) => i.id === 'test-1')).toBe(true);
    expect(findFolder(initialFileSystem, '/main/Photos/Travel')?.items.some((i) => i.id === 'test-1')).toBe(false);
  });

  test('removeItemFromTree removes by id', () => {
    const target = flattenItems(initialFileSystem)[0];
    const next = removeItemFromTree(initialFileSystem, target.id);
    expect(flattenItems(next).some((i) => i.id === target.id)).toBe(false);
  });

  test('renameItemInTree updates name', () => {
    const target = flattenItems(initialFileSystem)[0];
    const next = renameItemInTree(initialFileSystem, target.id, 'renamed.jpg');
    const updated = flattenItems(next).find((i) => i.id === target.id);
    expect(updated?.name).toBe('renamed.jpg');
  });

  test('parseYouTubeId handles common formats', () => {
    expect(parseYouTubeId('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeId('https://youtu.be/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeId('https://www.youtube.com/embed/dQw4w9WgXcQ')).toBe('dQw4w9WgXcQ');
    expect(parseYouTubeId('https://example.com')).toBeNull();
  });
});
