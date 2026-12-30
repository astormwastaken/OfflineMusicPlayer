import { parseBlob, selectCover } from 'music-metadata';
import {
  deleteTracksBatch,
  getTracksByFolder,
  pruneUnusedArtwork,
  saveArtwork,
  saveAudioBlob,
  saveFolder,
  saveTracksBatch,
} from '../db';
import { FolderRecord, ScanProgress, TrackRecord } from '../types';
import {
  createTrackId,
  getFileExtension,
  hashBytes,
  parseFallbackMetadata,
  resizeArtworkToThumbnail,
} from '../utils';
import { artworkCache } from './artworkCache';
import {
  crawlDirectoryHandle,
  DiscoveredFileEntry,
  setFallbackFile,
  yieldToMainThread,
} from './fileSystem';

export interface ScanController {
  pause: () => void;
  resume: () => void;
  cancel: () => void;
  isPaused: () => boolean;
  isCancelled: () => boolean;
}

export function createScanController(): {
  controller: ScanController;
  waitIfPaused: () => Promise<void>;
} {
  let paused = false;
  let cancelled = false;
  let resumeResolver: (() => void) | null = null;

  const controller: ScanController = {
    pause() {
      paused = true;
    },
    resume() {
      paused = false;
      if (resumeResolver) {
        resumeResolver();
        resumeResolver = null;
      }
    },
    cancel() {
      cancelled = true;
      paused = false;
      if (resumeResolver) {
        resumeResolver();
        resumeResolver = null;
      }
    },
    isPaused: () => paused,
    isCancelled: () => cancelled,
  };

  const waitIfPaused = async () => {
    while (paused && !cancelled) {
      await new Promise<void>((resolve) => {
        resumeResolver = resolve;
      });
    }
  };

  return { controller, waitIfPaused };
}

export function createIdleProgress(): ScanProgress {
  return {
    status: 'idle',
    folderName: '',
    totalFiles: 0,
    scannedCount: 0,
    addedCount: 0,
    updatedCount: 0,
    removedCount: 0,
    skippedCount: 0,
    unchangedCount: 0,
    currentFile: '',
    elapsedMs: 0,
    errorCount: 0,
    message: '',
  };
}

interface ScanFolderOptions {
  folder: FolderRecord;
  preDiscoveredEntries?: DiscoveredFileEntry[];
  persistAudioOffline?: boolean;
  onProgress: (progress: ScanProgress) => void;
  controller: ScanController;
  waitIfPaused: () => Promise<void>;
}

/**
 * Incrementally scans a music folder:
 * - Compares relativePath + size + lastModified against IndexedDB
 * - Parses only new or modified files using music-metadata
 * - Deduplicates & resizes album artwork to 256x256 WebP/JPEG
 * - Prunes deleted tracks and orphaned artwork
 */
export async function scanFolderIncremental({
  folder,
  preDiscoveredEntries,
  persistAudioOffline = false,
  onProgress,
  controller,
  waitIfPaused,
}: ScanFolderOptions): Promise<{
  tracks: TrackRecord[];
  added: number;
  updated: number;
  removed: number;
  errors: number;
  cancelled: boolean;
}> {
  const startTime = performance.now();
  const progress: ScanProgress = {
    ...createIdleProgress(),
    status: 'discovering',
    folderName: folder.name,
    message: `Discovering audio files in ${folder.name}...`,
  };
  onProgress({ ...progress });

  let entries: DiscoveredFileEntry[] = [];
  if (preDiscoveredEntries) {
    entries = preDiscoveredEntries;
  } else if (folder.handle) {
    entries = await crawlDirectoryHandle(
      folder.handle,
      (count, currentPath) => {
        progress.totalFiles = count;
        progress.currentFile = currentPath;
        progress.elapsedMs = performance.now() - startTime;
        progress.message = `Found ${count} audio files...`;
        onProgress({ ...progress });
      },
      controller.isCancelled
    );
  }

  if (controller.isCancelled()) {
    progress.status = 'cancelled';
    progress.elapsedMs = performance.now() - startTime;
    progress.message = 'Scan cancelled.';
    onProgress({ ...progress });
    return { tracks: [], added: 0, updated: 0, removed: 0, errors: 0, cancelled: true };
  }

  const existingTracks = await getTracksByFolder(folder.id);
  const existingMap = new Map<string, TrackRecord>();
  for (const t of existingTracks) {
    existingMap.set(t.relativePath, t);
  }

  const seenPaths = new Set<string>();
  const toSaveBatch: TrackRecord[] = [];
  const allResultTracks: TrackRecord[] = [];
  const knownArtworkHashes = new Set<string>();

  progress.status = 'indexing';
  progress.totalFiles = entries.length;
  progress.message = `Indexing ${entries.length} files...`;
  onProgress({ ...progress });

  const BATCH_SIZE = 16;

  for (let i = 0; i < entries.length; i++) {
    if (controller.isPaused()) {
      progress.status = 'paused';
      progress.message = `Paused at ${progress.scannedCount} / ${progress.totalFiles}`;
      onProgress({ ...progress });
      await waitIfPaused();
      if (!controller.isCancelled()) {
        progress.status = 'indexing';
      }
    }

    if (controller.isCancelled()) {
      break;
    }

    const entry = entries[i];
    seenPaths.add(entry.relativePath);
    progress.currentFile = entry.relativePath;
    progress.scannedCount = i + 1;
    progress.elapsedMs = performance.now() - startTime;

    const trackId = createTrackId(folder.id, entry.relativePath);

    let file: File;
    try {
      if (entry.file) {
        file = entry.file;
        setFallbackFile(trackId, file);
      } else if (entry.handle) {
        file = await entry.handle.getFile();
      } else {
        progress.errorCount += 1;
        progress.skippedCount += 1;
        continue;
      }
    } catch (err) {
      console.warn(`Unable to read file: ${entry.relativePath}`, err);
      progress.errorCount += 1;
      progress.skippedCount += 1;
      continue;
    }

    const existing = existingMap.get(entry.relativePath);
    const isUnchanged =
      existing &&
      existing.size === file.size &&
      existing.lastModified === file.lastModified &&
      !folder.isFallback;

    if (isUnchanged && existing) {
      // Refresh fileHandle if needed
      if (entry.handle && !existing.fileHandle) {
        const refreshed = { ...existing, fileHandle: entry.handle };
        toSaveBatch.push(refreshed);
        allResultTracks.push(refreshed);
      } else {
        allResultTracks.push(existing);
      }
      progress.unchangedCount += 1;
    } else {
      const parsed = await parseAudioTrack(
        trackId,
        folder.id,
        entry,
        file,
        existing,
        knownArtworkHashes,
        persistAudioOffline && Boolean(entry.file)
      );
      if (parsed) {
        toSaveBatch.push(parsed);
        allResultTracks.push(parsed);
        if (existing) {
          progress.updatedCount += 1;
        } else {
          progress.addedCount += 1;
        }
      } else {
        progress.errorCount += 1;
        progress.skippedCount += 1;
      }
    }

    if (toSaveBatch.length >= BATCH_SIZE) {
      await saveTracksBatch(toSaveBatch.splice(0, toSaveBatch.length));
    }

    if (i % 4 === 0 || i === entries.length - 1) {
      progress.message = `Indexing ${progress.scannedCount} / ${progress.totalFiles}`;
      onProgress({ ...progress });
      await yieldToMainThread();
    }
  }

  if (toSaveBatch.length > 0) {
    await saveTracksBatch(toSaveBatch);
  }

  // Prune deleted tracks only if scan completed (not cancelled)
  let removedCount = 0;
  if (!controller.isCancelled()) {
    const deletedIds: string[] = [];
    for (const existing of existingTracks) {
      if (!seenPaths.has(existing.relativePath)) {
        deletedIds.push(existing.id);
      }
    }
    if (deletedIds.length > 0) {
      await deleteTracksBatch(deletedIds);
      removedCount = deletedIds.length;
      progress.removedCount = removedCount;
      await pruneUnusedArtwork();
    }

    const updatedFolder: FolderRecord = {
      ...folder,
      lastScannedAt: Date.now(),
      trackCount: allResultTracks.length,
    };
    await saveFolder(updatedFolder);
  }

  progress.elapsedMs = performance.now() - startTime;
  if (controller.isCancelled()) {
    progress.status = 'cancelled';
    progress.message = `Scan cancelled (${progress.addedCount} added, ${progress.updatedCount} updated).`;
  } else {
    progress.status = 'done';
    progress.currentFile = '';
    progress.message = `Done — ${progress.addedCount} added, ${progress.updatedCount} updated, ${progress.removedCount} removed${
      progress.errorCount > 0 ? `, ${progress.errorCount} skipped` : ''
    }.`;
  }
  onProgress({ ...progress });

  return {
    tracks: allResultTracks,
    added: progress.addedCount,
    updated: progress.updatedCount,
    removed: removedCount,
    errors: progress.errorCount,
    cancelled: controller.isCancelled(),
  };
}

async function parseAudioTrack(
  trackId: string,
  folderId: string,
  entry: DiscoveredFileEntry,
  file: File,
  existing: TrackRecord | undefined,
  knownArtworkHashes: Set<string>,
  persistOfflineBlob = false
): Promise<TrackRecord | null> {
  const fallback = parseFallbackMetadata(entry.relativePath, entry.fileName);

  try {
    let common: Partial<Awaited<ReturnType<typeof parseBlob>>['common']> = {};
    let formatInfo: Partial<Awaited<ReturnType<typeof parseBlob>>['format']> = {};

    try {
      const metadata = await parseBlob(file, {
        duration: true,
        skipCovers: false,
      });
      common = metadata.common;
      formatInfo = metadata.format;
    } catch (metaErr) {
      // Fallback gracefully when tags are corrupt or unsupported container
      console.warn(`Metadata parse failed for ${entry.relativePath}, using filename fallback`, metaErr);
    }

    let artworkHash: string | null = existing?.artworkHash ?? null;
    const cover = common.picture ? selectCover(common.picture) : null;

    if (cover && cover.data && cover.data.length > 0) {
      const hash = await hashBytes(cover.data);
      artworkHash = hash;
      if (!knownArtworkHashes.has(hash)) {
        knownArtworkHashes.add(hash);
        const thumbnail = await resizeArtworkToThumbnail(cover.data, cover.format, 256);
        if (thumbnail) {
          await saveArtwork({
            hash,
            blob: thumbnail,
            mimeType: thumbnail.type || 'image/webp',
            createdAt: Date.now(),
          });
          artworkCache.setUrl(hash, thumbnail);
        }
      }
    }

    const title = (common.title || fallback.title).trim();
    const artist = (common.artist || common.artists?.[0] || fallback.artist).trim();
    const albumArtist = (common.albumartist || artist).trim();
    const album = (common.album || fallback.album).trim();
    const genre = (common.genre?.[0] || 'Unknown').trim();
    const formatLabel = getFileExtension(entry.fileName);

    let hasOfflineBlob = existing?.hasOfflineBlob ?? false;
    if (persistOfflineBlob) {
      hasOfflineBlob = await saveAudioBlob(trackId, file);
    }

    return {
      id: trackId,
      folderId,
      relativePath: entry.relativePath,
      folderPath: entry.folderPath,
      fileName: entry.fileName,
      title: title || 'Untitled Track',
      artist: artist || 'Unknown Artist',
      albumArtist: albumArtist || artist || 'Unknown Artist',
      album: album || 'Unknown Album',
      trackNumber: common.track?.no ?? fallback.trackNumber ?? null,
      discNumber: common.disk?.no ?? null,
      year: common.year ?? null,
      genre,
      duration: Number.isFinite(formatInfo.duration) ? (formatInfo.duration ?? 0) : 0,
      bitrate: formatInfo.bitrate ? Math.round(formatInfo.bitrate / 1000) : null,
      sampleRate: formatInfo.sampleRate ?? null,
      format: formatLabel,
      size: file.size,
      lastModified: file.lastModified,
      dateAdded: existing?.dateAdded ?? Date.now(),
      artworkHash,
      fileHandle: entry.handle,
      hasOfflineBlob,
      isFavorite: existing?.isFavorite ?? false,
    };
  } catch (err) {
    console.warn(`Failed to index file ${entry.relativePath}`, err);
    return null;
  }
}
