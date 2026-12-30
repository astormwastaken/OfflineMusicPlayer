import { EqPreset } from '../types';

export const SUPPORTED_AUDIO_EXTENSIONS = [
  '.mp3',
  '.flac',
  '.wav',
  '.m4a',
  '.aac',
  '.ogg',
  '.opus',
  '.webm',
  '.alac',
] as const;

export const EQ_FREQUENCIES = [60, 230, 910, 3600, 14000] as const;
export const EQ_LABELS = ['60Hz', '230Hz', '910Hz', '3.6kHz', '14kHz'] as const;

export const EQ_PRESETS: EqPreset[] = [
  { id: 'flat', name: 'Flat', gains: [0, 0, 0, 0, 0] },
  { id: 'bass', name: 'Bass Boost', gains: [6, 4, 0, 0, 1] },
  { id: 'vocal', name: 'Vocal', gains: [-2, 0, 4, 3, -1] },
  { id: 'electronic', name: 'Electronic', gains: [5, 2, -1, 3, 5] },
  { id: 'acoustic', name: 'Acoustic', gains: [2, 1, 2, 3, 2] },
  { id: 'late-night', name: 'Late Night', gains: [3, 1, -2, -1, 2] },
];

export function isSupportedAudioFile(fileName: string): boolean {
  const lower = fileName.toLowerCase();
  return SUPPORTED_AUDIO_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function getFileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return idx >= 0 ? fileName.slice(idx + 1).toUpperCase() : 'AUDIO';
}

export function stripExtension(fileName: string): string {
  const idx = fileName.lastIndexOf('.');
  return idx >= 0 ? fileName.slice(0, idx) : fileName;
}

/**
 * Smart filename & folder fallback parser when ID3/Vorbis/MP4 tags are missing.
 */
export function parseFallbackMetadata(relativePath: string, fileName: string): {
  title: string;
  artist: string;
  album: string;
  trackNumber: number | null;
} {
  const baseName = stripExtension(fileName).trim();
  const segments = relativePath.split('/').filter(Boolean);
  // parent folder as album, grandparent folder as artist hint if available
  const parentFolder = segments.length >= 2 ? segments[segments.length - 2] : '';
  const grandParentFolder = segments.length >= 3 ? segments[segments.length - 3] : '';

  let trackNumber: number | null = null;
  let cleaned = baseName;

  // Match leading track numbers: "01 - Title", "01. Title", "01_Title", "1 Title"
  const trackNumMatch = cleaned.match(/^(\d{1,3})\s*[-._)\]]+\s*(.+)$/);
  if (trackNumMatch) {
    trackNumber = parseInt(trackNumMatch[1], 10);
    cleaned = trackNumMatch[2].trim();
  }

  let artist = grandParentFolder || 'Unknown Artist';
  let title = cleaned || baseName;

  // Match "Artist - Title" pattern
  const dashParts = cleaned.split(/\s+[-–—]\s+/);
  if (dashParts.length >= 2) {
    artist = dashParts[0].trim();
    title = dashParts.slice(1).join(' - ').trim();
  }

  const album = parentFolder || 'Unknown Album';

  return {
    title: title || 'Untitled Track',
    artist: artist || 'Unknown Artist',
    album: album || 'Unknown Album',
    trackNumber,
  };
}

export function formatTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const hrs = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hrs > 0) {
    return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatBytes(bytes: number): string {
  if (bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const exp = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / Math.pow(1024, exp)).toFixed(exp === 0 ? 0 : 1)} ${units[exp]}`;
}

export function formatElapsed(ms: number): string {
  const sec = Math.floor(ms / 1000);
  if (sec < 60) return `${sec}s`;
  const mins = Math.floor(sec / 60);
  return `${mins}m ${sec % 60}s`;
}

/**
 * Resize embedded album art to a compressed 256x256 WebP/JPEG thumbnail.
 */
export async function resizeArtworkToThumbnail(
  data: Uint8Array,
  mimeType: string,
  maxSize = 256
): Promise<Blob | null> {
  try {
    const safeBytes = new Uint8Array(data.byteLength);
    safeBytes.set(data);
    const sourceBlob = new Blob([safeBytes], { type: mimeType || 'image/jpeg' });
    const bitmap = await createImageBitmap(sourceBlob);

    const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));

    if (typeof OffscreenCanvas !== 'undefined') {
      const canvas = new OffscreenCanvas(width, height);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        bitmap.close();
        return sourceBlob;
      }
      ctx.drawImage(bitmap, 0, 0, width, height);
      bitmap.close();
      try {
        return await canvas.convertToBlob({ type: 'image/webp', quality: 0.82 });
      } catch {
        return await canvas.convertToBlob({ type: 'image/jpeg', quality: 0.84 });
      }
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      bitmap.close();
      return sourceBlob;
    }
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    return await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(
        (blob) => resolve(blob),
        'image/jpeg',
        0.84
      );
    });
  } catch {
    return null;
  }
}

/**
 * Fast SHA-256 hex hash (with simple fallback) for deduplicating artwork & track IDs.
 */
export async function hashString(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(digest))
      .slice(0, 16)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export async function hashBytes(data: Uint8Array): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const safeBytes = new Uint8Array(data.byteLength);
    safeBytes.set(data);
    const digest = await crypto.subtle.digest('SHA-256', safeBytes);
    return Array.from(new Uint8Array(digest))
      .slice(0, 12)
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let h = 2166136261;
  const step = Math.max(1, Math.floor(data.length / 512));
  for (let i = 0; i < data.length; i += step) {
    h ^= data[i];
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}

export function createTrackId(folderId: string, relativePath: string): string {
  return `${folderId}::${relativePath}`;
}

export function makeId(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(' ');
}
