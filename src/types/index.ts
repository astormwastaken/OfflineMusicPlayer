export type RepeatMode = 'off' | 'all' | 'one';

export type SortField =
  | 'title'
  | 'artist'
  | 'album'
  | 'duration'
  | 'year'
  | 'dateAdded'
  | 'created'
  | 'custom';
export type SortDirection = 'asc' | 'desc';
export type AlbumViewMode = 'grid' | 'list';

export type NavView =
  | 'tracks'
  | 'albums'
  | 'artists'
  | 'genres'
  | 'folders'
  | 'favorites'
  | 'recent'
  | 'playlist'
  | 'settings';

export interface FolderRecord {
  id: string;
  name: string;
  handle?: FileSystemDirectoryHandle;
  lastScannedAt: number;
  trackCount: number;
  isFallback?: boolean;
}

export interface TrackRecord {
  id: string;
  folderId: string;
  relativePath: string;
  folderPath: string;
  fileName: string;
  title: string;
  artist: string;
  albumArtist: string;
  album: string;
  trackNumber: number | null;
  discNumber: number | null;
  year: number | null;
  genre: string;
  duration: number;
  bitrate: number | null;
  sampleRate: number | null;
  format: string;
  size: number;
  lastModified: number;
  dateAdded: number;
  artworkHash: string | null;
  fileHandle?: FileSystemFileHandle;
  hasOfflineBlob?: boolean;
  isFavorite: boolean;
}

export interface ArtworkRecord {
  hash: string;
  blob: Blob;
  mimeType: string;
  createdAt: number;
}

export interface PlaylistRecord {
  id: string;
  name: string;
  trackIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface AlbumSummary {
  key: string;
  name: string;
  artist: string;
  year: number | null;
  artworkHash: string | null;
  trackCount: number;
  totalDuration: number;
  tracks: TrackRecord[];
}

export interface ArtistSummary {
  name: string;
  albumCount: number;
  trackCount: number;
  totalDuration: number;
  artworkHash: string | null;
  tracks: TrackRecord[];
}

export interface GenreSummary {
  name: string;
  trackCount: number;
  totalDuration: number;
  artworkHash: string | null;
  tracks: TrackRecord[];
}

export interface EqPreset {
  id: string;
  name: string;
  gains: number[];
}

export interface SettingsRecord {
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  eqEnabled: boolean;
  eqPreset: string;
  eqGains: number[];
  sortField: SortField;
  sortDirection: SortDirection;
  customTrackOrder: string[];
  albumViewMode: AlbumViewMode;
  autoRescanOnReconnect: boolean;
  autoRescanOnFocus: boolean;
  visualizerEnabled: boolean;
  persistAudioOffline: boolean;
  webAudioEffects: boolean;
  lastTrackId: string | null;
  lastPosition: number;
}

export type ScanStatus =
  | 'idle'
  | 'discovering'
  | 'indexing'
  | 'paused'
  | 'cancelled'
  | 'done'
  | 'error';

export interface ScanProgress {
  status: ScanStatus;
  folderName: string;
  totalFiles: number;
  scannedCount: number;
  addedCount: number;
  updatedCount: number;
  removedCount: number;
  skippedCount: number;
  unchangedCount: number;
  currentFile: string;
  elapsedMs: number;
  errorCount: number;
  message: string;
}

export interface FolderPermissionState {
  folderId: string;
  name: string;
  state: PermissionState | 'fallback' | 'missing';
}
