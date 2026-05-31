// EXIF metadata extraction using the `exifr` library.
// Loaded dynamically so SSR / unit-test environments never pull it in.

import { ExifData } from './fileSystem';

const IMAGE_EXIF_EXT = ['jpg', 'jpeg', 'tif', 'tiff', 'heic', 'heif', 'webp', 'avif'];

export const canHaveExif = (filename: string): boolean => {
  const ext = filename.split('.').pop()?.toLowerCase() || '';
  return IMAGE_EXIF_EXT.includes(ext);
};

const cameraLabel = (make?: string, model?: string): string | undefined => {
  if (!model && !make) return undefined;
  if (!make) return model;
  if (!model) return make;
  return model.toLowerCase().startsWith(make.toLowerCase()) ? model : `${make} ${model}`;
};

/**
 * Parse EXIF from a File or Blob. Returns an empty object if parsing fails
 * (corrupt EXIF, missing library, unsupported format, etc.).
 */
export const parseExif = async (file: Blob): Promise<ExifData> => {
  try {
    const mod = await import('exifr');
    const exifr: any = (mod as any).default ?? mod;
    const raw = await exifr.parse(file, {
      tiff: true,
      exif: true,
      gps: true,
      ifd0: true,
      pick: [
        'Make', 'Model', 'LensModel', 'LensMake',
        'ISO', 'ISOSpeedRatings',
        'FNumber', 'ExposureTime', 'FocalLength',
        'DateTimeOriginal', 'CreateDate', 'ModifyDate',
        'ExifImageWidth', 'ExifImageHeight', 'PixelXDimension', 'PixelYDimension',
        'latitude', 'longitude',
      ],
    });
    if (!raw) return {};

    const make: string | undefined = raw.Make?.toString().trim();
    const model: string | undefined = raw.Model?.toString().trim();
    const lens: string | undefined = (raw.LensModel || raw.LensMake)?.toString().trim();
    const iso: number | undefined =
      typeof raw.ISO === 'number'
        ? raw.ISO
        : Array.isArray(raw.ISOSpeedRatings)
        ? Number(raw.ISOSpeedRatings[0])
        : typeof raw.ISOSpeedRatings === 'number'
        ? raw.ISOSpeedRatings
        : undefined;
    const capturedDate = raw.DateTimeOriginal || raw.CreateDate || raw.ModifyDate;
    const capturedAt =
      capturedDate instanceof Date
        ? capturedDate.toISOString()
        : typeof capturedDate === 'string'
        ? new Date(capturedDate).toISOString()
        : undefined;

    const width = raw.ExifImageWidth || raw.PixelXDimension;
    const height = raw.ExifImageHeight || raw.PixelYDimension;
    const gps =
      typeof raw.latitude === 'number' && typeof raw.longitude === 'number'
        ? { lat: raw.latitude, lon: raw.longitude }
        : undefined;

    return {
      camera: cameraLabel(make, model),
      make,
      model,
      lens,
      iso: typeof iso === 'number' && !Number.isNaN(iso) ? iso : undefined,
      fNumber: typeof raw.FNumber === 'number' ? raw.FNumber : undefined,
      exposureTime: typeof raw.ExposureTime === 'number' ? raw.ExposureTime : undefined,
      focalLength: typeof raw.FocalLength === 'number' ? raw.FocalLength : undefined,
      capturedAt,
      width: typeof width === 'number' ? width : undefined,
      height: typeof height === 'number' ? height : undefined,
      gps,
    };
  } catch {
    return {};
  }
};

// Fall back to image natural dimensions when EXIF lacks them. Bounded by a
// short timeout so the directory walk never hangs in environments where
// Image#onload never fires (jsdom, revoked URLs, offline).
export const measureImageDimensions = (
  url: string,
  timeoutMs = 300
): Promise<{ width: number; height: number } | null> => {
  return new Promise((resolve) => {
    if (typeof Image === 'undefined') return resolve(null);
    let settled = false;
    const finish = (val: { width: number; height: number } | null) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    try {
      const img = new Image();
      img.onload = () => {
        clearTimeout(timer);
        finish({ width: img.naturalWidth, height: img.naturalHeight });
      };
      img.onerror = () => {
        clearTimeout(timer);
        finish(null);
      };
      img.src = url;
    } catch {
      clearTimeout(timer);
      finish(null);
    }
  });
};
