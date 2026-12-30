import { openDB, DBSchema, IDBPDatabase } from 'idb';
import {
  ArtworkRecord,
  FolderRecord,
  PlaylistRecord,
  SettingsRecord,
  TrackRecord,
} from '../types';

export function isIOSSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  return isIOS;
}

export function isSafari(): boolean {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  return /Safari/.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox/.test(ua);
}

export const DEFAULT_SETTINGS: SettingsRecord = {
  volume: 0.85,
  muted: false,
  shuffle: false,
  repeat: 'off',
  eqEnabled: false,
  eqPreset: 'flat',
  eqGains: [0, 0, 0, 0, 0],
  sortField: 'title',
  sortDirection: 'asc',
  customTrackOrder: [],
  albumViewMode: 'grid',
  autoRescanOnReconnect: false,
  autoRescanOnFocus: false,
  visualizerEnabled: false,
  // Default true on Safari / non-FileSystemAccess browsers so tracks persist offline!
  persistAudioOffline: typeof window !== 'undefined' && typeof window.showDirectoryPicker !== 'function',
  // Keep direct HTMLAudioElement playback on iOS Safari for reliable background / lock-screen audio
  webAudioEffects: !isIOSSafari(),
  lastTrackId: null,
  lastPosition: 0,
};

interface AudioBlobRecord {
  trackId: string;
  blob: Blob;
  mimeType: string;
  size: number;
  createdAt: number;
}

interface SoundcrateDB extends DBSchema {
  folders: {
    key: string;
    value: FolderRecord;
  };
  tracks: {
    key: string;
    value: TrackRecord;
    indexes: {
      'by-folder': string;
      'by-album': string;
      'by-artist': string;
      'by-artwork': string;
    };
  };
  artwork: {
    key: string;
    value: ArtworkRecord;
  };
  audioBlobs: {
    key: string;
    value: AudioBlobRecord;
  };
  playlists: {
    key: string;
    value: PlaylistRecord;
  };
  settings: {
    key: string;
    value: SettingsRecord;
  };
}

let dbPromise: Promise<IDBPDatabase<SoundcrateDB>> | null = null;

export function getDB(): Promise<IDBPDatabase<SoundcrateDB>> {
  if (!dbPromise) {
    dbPromise = openDB<SoundcrateDB>('soundcrate-local-music', 2, {
      upgrade(db) {
        if (!db.objectStoreNames.contains('folders')) {
          db.createObjectStore('folders', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('tracks')) {
          const trackStore = db.createObjectStore('tracks', { keyPath: 'id' });
          trackStore.createIndex('by-folder', 'folderId');
          trackStore.createIndex('by-album', 'album');
          trackStore.createIndex('by-artist', 'artist');
          trackStore.createIndex('by-artwork', 'artworkHash');
        }
        if (!db.objectStoreNames.contains('artwork')) {
          db.createObjectStore('artwork', { keyPath: 'hash' });
        }
        if (!db.objectStoreNames.contains('audioBlobs')) {
          db.createObjectStore('audioBlobs', { keyPath: 'trackId' });
        }
        if (!db.objectStoreNames.contains('playlists')) {
          db.createObjectStore('playlists', { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains('settings')) {
          db.createObjectStore('settings');
        }
      },
    });
  }
  return dbPromise;
}

// --- Folders ---
export async function getAllFolders(): Promise<FolderRecord[]> {
  const db = await getDB();
  return db.getAll('folders');
}

export async function saveFolder(folder: FolderRecord): Promise<void> {
  const db = await getDB();
  await db.put('folders', folder);
}

export async function deleteFolder(folderId: string): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(['folders', 'tracks', 'audioBlobs'], 'readwrite');
  await tx.objectStore('folders').delete(folderId);
  const index = tx.objectStore('tracks').index('by-folder');
  const blobStore = tx.objectStore('audioBlobs');
  let cursor = await index.openCursor(folderId);
  while (cursor) {
    await blobStore.delete(cursor.value.id);
    await cursor.delete();
    cursor = await cursor.continue();
  }
  await tx.done;
  await pruneUnusedArtwork();
}

// --- Tracks ---
export async function getAllTracks(): Promise<TrackRecord[]> {
  const db = await getDB();
  return db.getAll('tracks');
}

export async function getTracksByFolder(folderId: string): Promise<TrackRecord[]> {
  const db = await getDB();
  return db.getAllFromIndex('tracks', 'by-folder', folderId);
}

export async function saveTracksBatch(tracks: TrackRecord[]): Promise<void> {
  if (tracks.length === 0) return;
  const db = await getDB();
  const tx = db.transaction('tracks', 'readwrite');
  for (const track of tracks) {
    await tx.store.put(track);
  }
  await tx.done;
}

export async function updateTrack(track: TrackRecord): Promise<void> {
  const db = await getDB();
  await db.put('tracks', track);
}

export async function deleteTracksBatch(trackIds: string[]): Promise<void> {
  if (trackIds.length === 0) return;
  const db = await getDB();
  const tx = db.transaction(['tracks', 'audioBlobs'], 'readwrite');
  for (const id of trackIds) {
    await tx.objectStore('tracks').delete(id);
    await tx.objectStore('audioBlobs').delete(id);
  }
  await tx.done;
}

// --- Offline Audio Blobs (Safari / iOS Persistence) ---
export async function saveAudioBlob(trackId: string, file: File): Promise<boolean> {
  try {
    const db = await getDB();
    await db.put('audioBlobs', {
      trackId,
      blob: file,
      mimeType: file.type || 'audio/mpeg',
      size: file.size,
      createdAt: Date.now(),
    });
    return true;
  } catch (err) {
    // Handle QuotaExceededError gracefully on Safari
    console.warn('Could not persist audio blob offline:', err);
    return false;
  }
}

export async function getAudioBlob(trackId: string): Promise<Blob | null> {
  try {
    const db = await getDB();
    const record = await db.get('audioBlobs', trackId);
    return record?.blob ?? null;
  } catch {
    return null;
  }
}

export async function getStorageEstimate(): Promise<{ usage: number; quota: number } | null> {
  if (typeof navigator !== 'undefined' && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      return {
        usage: est.usage ?? 0,
        quota: est.quota ?? 0,
      };
    } catch {
      return null;
    }
  }
  return null;
}

// --- Artwork ---
export async function getArtwork(hash: string): Promise<ArtworkRecord | undefined> {
  const db = await getDB();
  return db.get('artwork', hash);
}

export async function getAllArtwork(): Promise<ArtworkRecord[]> {
  const db = await getDB();
  return db.getAll('artwork');
}

export async function saveArtwork(record: ArtworkRecord): Promise<void> {
  const db = await getDB();
  const existing = await db.getKey('artwork', record.hash);
  if (!existing) {
    await db.put('artwork', record);
  }
}

export async function pruneUnusedArtwork(): Promise<number> {
  const db = await getDB();
  const tracks = await db.getAll('tracks');
  const usedHashes = new Set<string>();
  for (const t of tracks) {
    if (t.artworkHash) usedHashes.add(t.artworkHash);
  }
  const allArtworkKeys = await db.getAllKeys('artwork');
  const toDelete = allArtworkKeys.filter((k) => !usedHashes.has(k));
  if (toDelete.length === 0) return 0;
  const tx = db.transaction('artwork', 'readwrite');
  for (const k of toDelete) {
    await tx.store.delete(k);
  }
  await tx.done;
  return toDelete.length;
}

// --- Playlists ---
export async function getAllPlaylists(): Promise<PlaylistRecord[]> {
  const db = await getDB();
  return db.getAll('playlists');
}

export async function savePlaylist(playlist: PlaylistRecord): Promise<void> {
  const db = await getDB();
  await db.put('playlists', playlist);
}

export async function deletePlaylist(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('playlists', id);
}

// --- Settings ---
export async function getSettings(): Promise<SettingsRecord> {
  const db = await getDB();
  const saved = await db.get('settings', 'app');
  return saved ? { ...DEFAULT_SETTINGS, ...saved } : { ...DEFAULT_SETTINGS };
}

export async function saveSettings(settings: SettingsRecord): Promise<void> {
  const db = await getDB();
  await db.put('settings', settings, 'app');
}

export async function clearAllData(): Promise<void> {
  const db = await getDB();
  const tx = db.transaction(
    ['folders', 'tracks', 'artwork', 'audioBlobs', 'playlists', 'settings'],
    'readwrite'
  );
  await Promise.all([
    tx.objectStore('folders').clear(),
    tx.objectStore('tracks').clear(),
    tx.objectStore('artwork').clear(),
    tx.objectStore('audioBlobs').clear(),
    tx.objectStore('playlists').clear(),
    tx.objectStore('settings').clear(),
  ]);
  await tx.done;
}
