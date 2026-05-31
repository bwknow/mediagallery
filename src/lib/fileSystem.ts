// Simulated PC file-system tree. In a real desktop integration this would be
// populated from the File System Access API or an Electron bridge.
// Each folder becomes a top-level menu item; subfolders become sub-menu items.

export type MediaType = 'image' | 'video' | 'youtube';

export interface ExifData {
  camera?: string;       // e.g. "Apple iPhone 15"
  make?: string;
  model?: string;
  lens?: string;
  iso?: number;
  fNumber?: number;
  exposureTime?: number; // seconds
  focalLength?: number;
  capturedAt?: string;   // ISO string
  width?: number;
  height?: number;
  gps?: { lat: number; lon: number };
}

export interface MediaItem {
  id: string;
  name: string;
  type: MediaType;
  url: string;
  thumbnail: string;
  folderPath: string;
  dateAdded: string;
  size?: number;
  exif?: ExifData;
}

export interface FolderNode {
  name: string;
  path: string;
  children: FolderNode[];
  items: MediaItem[];
}

const img = (i: number, set: 'land' | 'city' | 'fam') => {
  const land = [
    'https://d64gsuwffb70l.cloudfront.net/6a120b434c4409dabb5c0c0e_1779567560086_17f77798.png',
    'https://d64gsuwffb70l.cloudfront.net/6a120b434c4409dabb5c0c0e_1779567557424_b74f04f0.png',
    'https://d64gsuwffb70l.cloudfront.net/6a120b434c4409dabb5c0c0e_1779567559628_d40fb4e3.png',
    'https://d64gsuwffb70l.cloudfront.net/6a120b434c4409dabb5c0c0e_1779567560497_66253141.png',
    'https://d64gsuwffb70l.cloudfront.net/6a120b434c4409dabb5c0c0e_1779567564273_80fb578c.png',
    'https://d64gsuwffb70l.cloudfront.net/6a120b434c4409dabb5c0c0e_1779567563049_ef080f90.png',
  ];
  const city = [
    'https://d64gsuwffb70l.cloudfront.net/6a120b434c4409dabb5c0c0e_1779567579807_4777f8b0.jpg',
    'https://d64gsuwffb70l.cloudfront.net/6a120b434c4409dabb5c0c0e_1779567580809_695051aa.jpg',
    'https://d64gsuwffb70l.cloudfront.net/6a120b434c4409dabb5c0c0e_1779567585282_c4ed837a.png',
    'https://d64gsuwffb70l.cloudfront.net/6a120b434c4409dabb5c0c0e_1779567584180_30976841.jpg',
    'https://d64gsuwffb70l.cloudfront.net/6a120b434c4409dabb5c0c0e_1779567583482_58f3f9ed.jpg',
    'https://d64gsuwffb70l.cloudfront.net/6a120b434c4409dabb5c0c0e_1779567584268_55f53fd1.jpg',
  ];
  const fam = [
    'https://d64gsuwffb70l.cloudfront.net/6a120b434c4409dabb5c0c0e_1779567621762_b850cdec.png',
    'https://d64gsuwffb70l.cloudfront.net/6a120b434c4409dabb5c0c0e_1779567603560_354f5b11.jpg',
    'https://d64gsuwffb70l.cloudfront.net/6a120b434c4409dabb5c0c0e_1779567606180_9205d236.png',
    'https://d64gsuwffb70l.cloudfront.net/6a120b434c4409dabb5c0c0e_1779567609035_15cf41a2.png',
  ];
  const pool = set === 'land' ? land : set === 'city' ? city : fam;
  return pool[i % pool.length];
};

const DEMO_CAMERAS = [
  { camera: 'Apple iPhone 15 Pro', make: 'Apple', model: 'iPhone 15 Pro', lens: 'iPhone 15 Pro back triple camera' },
  { camera: 'Canon EOS R5', make: 'Canon', model: 'EOS R5', lens: 'RF24-70mm F2.8 L IS USM' },
  { camera: 'Sony Alpha 7 IV', make: 'Sony', model: 'ILCE-7M4', lens: 'FE 24-105mm F4 G OSS' },
  { camera: 'Google Pixel 8 Pro', make: 'Google', model: 'Pixel 8 Pro', lens: 'Pixel 8 Pro main camera' },
  { camera: 'Fujifilm X-T5', make: 'Fujifilm', model: 'X-T5', lens: 'XF16-55mmF2.8 R LM WR' },
];
const ISO_OPTIONS = [100, 200, 400, 800, 1600, 3200, 6400];

const makeItems = (folderPath: string, count: number, set: 'land' | 'city' | 'fam', prefix: string): MediaItem[] => {
  return Array.from({ length: count }, (_, i) => {
    const url = img(i, set);
    const cam = DEMO_CAMERAS[(i + prefix.length) % DEMO_CAMERAS.length];
    // Spread captures across the past ~12 months so smart-album buckets vary.
    const captured = new Date(Date.now() - (i + 1) * 18 * 86400000 - prefix.length * 86400000);
    return {
      id: `${folderPath}/${prefix}-${i + 1}`,
      name: `${prefix}-${String(i + 1).padStart(3, '0')}.jpg`,
      type: 'image' as MediaType,
      url,
      thumbnail: url,
      folderPath,
      dateAdded: new Date(Date.now() - i * 86400000).toISOString(),
      size: 1024 * (200 + i * 30),
      exif: {
        camera: cam.camera,
        make: cam.make,
        model: cam.model,
        lens: cam.lens,
        iso: ISO_OPTIONS[(i + prefix.length) % ISO_OPTIONS.length],
        fNumber: [1.8, 2.8, 4, 5.6, 8][i % 5],
        exposureTime: [1 / 60, 1 / 125, 1 / 250, 1 / 500, 1 / 1000][i % 5],
        focalLength: [24, 35, 50, 85, 105][i % 5],
        capturedAt: captured.toISOString(),
        width: 4032,
        height: 3024,
      },
    };
  });
};

export const initialFileSystem: FolderNode = {
  name: 'main',
  path: '/main',
  items: makeItems('/main', 4, 'land', 'main'),
  children: [
    {
      name: 'Photos',
      path: '/main/Photos',
      items: [],
      children: [
        {
          name: 'Nature',
          path: '/main/Photos/Nature',
          items: makeItems('/main/Photos/Nature', 8, 'land', 'nature'),
          children: [
            {
              name: 'Mountains',
              path: '/main/Photos/Nature/Mountains',
              items: makeItems('/main/Photos/Nature/Mountains', 6, 'land', 'mountain'),
              children: [],
            },
          ],
        },
        {
          name: 'Travel',
          path: '/main/Photos/Travel',
          items: makeItems('/main/Photos/Travel', 8, 'city', 'travel'),
          children: [],
        },
        {
          name: 'Family',
          path: '/main/Photos/Family',
          items: makeItems('/main/Photos/Family', 4, 'fam', 'family'),
          children: [],
        },
      ],
    },
    {
      name: 'Videos',
      path: '/main/Videos',
      items: [
        {
          id: '/main/Videos/yt-1',
          name: 'Big Buck Bunny',
          type: 'youtube',
          url: 'https://www.youtube.com/embed/YE7VzlLtp-4',
          thumbnail: 'https://img.youtube.com/vi/YE7VzlLtp-4/hqdefault.jpg',
          folderPath: '/main/Videos',
          dateAdded: new Date().toISOString(),
        },
      ],
      children: [],
    },
    {
      name: 'Favorites',
      path: '/main/Favorites',
      items: makeItems('/main/Favorites', 4, 'land', 'fav'),
      children: [],
    },
  ],
};

// Walk the tree and return a flat list of all items.
export const flattenItems = (node: FolderNode): MediaItem[] => {
  const out: MediaItem[] = [...node.items];
  for (const c of node.children) out.push(...flattenItems(c));
  return out;
};

export const findFolder = (node: FolderNode, path: string): FolderNode | null => {
  if (node.path === path) return node;
  for (const c of node.children) {
    const f = findFolder(c, path);
    if (f) return f;
  }
  return null;
};

export const addItemToFolder = (root: FolderNode, path: string, item: MediaItem): FolderNode => {
  const clone: FolderNode = {
    ...root,
    items: root.path === path ? [...root.items, item] : root.items,
    children: root.children.map((c) => addItemToFolder(c, path, item)),
  };
  return clone;
};

export const removeItemFromTree = (root: FolderNode, itemId: string): FolderNode => {
  return {
    ...root,
    items: root.items.filter((i) => i.id !== itemId),
    children: root.children.map((c) => removeItemFromTree(c, itemId)),
  };
};

export const renameItemInTree = (root: FolderNode, itemId: string, newName: string): FolderNode => {
  return {
    ...root,
    items: root.items.map((i) => (i.id === itemId ? { ...i, name: newName } : i)),
    children: root.children.map((c) => renameItemInTree(c, itemId, newName)),
  };
};

// Extract YouTube video id from any common URL form
export const parseYouTubeId = (url: string): string | null => {
  const patterns = [
    /youtube\.com\/watch\?v=([\w-]{11})/,
    /youtu\.be\/([\w-]{11})/,
    /youtube\.com\/embed\/([\w-]{11})/,
  ];
  for (const p of patterns) {
    const m = url.match(p);
    if (m) return m[1];
  }
  return null;
};
