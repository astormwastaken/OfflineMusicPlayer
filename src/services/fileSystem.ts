import { isSupportedAudioFile } from '../utils';

export interface DiscoveredFileEntry {
  relativePath: string;
  folderPath: string;
  fileName: string;
  handle?: FileSystemFileHandle;
  file?: File;
}

// In-memory store for fallback (<input webkitdirectory>) files during the current session
const fallbackFileMap = new Map<string, File>();

export function setFallbackFile(trackId: string, file: File): void {
  fallbackFileMap.set(trackId, file);
}

export function getFallbackFile(trackId: string): File | undefined {
  return fallbackFileMap.get(trackId);
}

export function clearFallbackFilesForFolder(folderId: string): void {
  const prefix = `${folderId}::`;
  for (const key of fallbackFileMap.keys()) {
    if (key.startsWith(prefix)) {
      fallbackFileMap.delete(key);
    }
  }
}

export function isFileSystemAccessSupported(): boolean {
  return typeof window !== 'undefined' && typeof window.showDirectoryPicker === 'function';
}

export async function pickMusicDirectory(): Promise<FileSystemDirectoryHandle | null> {
  if (!window.showDirectoryPicker) return null;
  try {
    return await window.showDirectoryPicker({
      id: 'soundcrate-music-library',
      mode: 'read',
      startIn: 'music',
    });
  } catch (err) {
    // User cancelled picker
    if (err instanceof DOMException && err.name === 'AbortError') {
      return null;
    }
    throw err;
  }
}

export async function queryFolderPermission(
  handle?: FileSystemDirectoryHandle
): Promise<PermissionState | 'missing'> {
  if (!handle) return 'missing';
  try {
    return await handle.queryPermission({ mode: 'read' });
  } catch {
    return 'prompt';
  }
}

export async function requestFolderPermission(
  handle?: FileSystemDirectoryHandle
): Promise<PermissionState | 'missing'> {
  if (!handle) return 'missing';
  try {
    return await handle.requestPermission({ mode: 'read' });
  } catch {
    return 'denied';
  }
}

/**
 * Recursively traverses a directory handle and collects all supported audio files.
 */
export async function crawlDirectoryHandle(
  rootHandle: FileSystemDirectoryHandle,
  onProgress?: (count: number, currentPath: string) => void,
  shouldCancel?: () => boolean
): Promise<DiscoveredFileEntry[]> {
  const results: DiscoveredFileEntry[] = [];

  async function walk(dir: FileSystemDirectoryHandle, prefix: string): Promise<void> {
    if (shouldCancel?.()) return;

    for await (const entry of dir.values()) {
      if (shouldCancel?.()) return;
      const entryPath = prefix ? `${prefix}/${entry.name}` : entry.name;

      if (entry.kind === 'directory') {
        try {
          await walk(entry, entryPath);
        } catch {
          // Skip unreadable subdirectories
        }
      } else if (entry.kind === 'file' && isSupportedAudioFile(entry.name)) {
        results.push({
          relativePath: entryPath,
          folderPath: prefix || rootHandle.name,
          fileName: entry.name,
          handle: entry,
        });
        if (results.length % 25 === 0) {
          onProgress?.(results.length, entryPath);
          await yieldToMainThread();
        }
      }
    }
  }

  await walk(rootHandle, '');
  onProgress?.(results.length, '');
  return results;
}

/**
 * Collects supported audio files from a <input type="file" webkitdirectory> FileList.
 */
export function collectFilesFromFileList(fileList: FileList): {
  folderName: string;
  entries: DiscoveredFileEntry[];
} {
  const entries: DiscoveredFileEntry[] = [];
  let folderName = 'Imported Folder';

  for (let i = 0; i < fileList.length; i++) {
    const file = fileList[i];
    if (!isSupportedAudioFile(file.name)) continue;

    const fullPath = file.webkitRelativePath || file.name;
    const parts = fullPath.split('/').filter(Boolean);
    if (parts.length > 1 && i === 0) {
      folderName = parts[0];
    } else if (parts.length > 1 && folderName === 'Imported Folder') {
      folderName = parts[0];
    }

    const relativePath = parts.length > 1 ? parts.slice(1).join('/') : fullPath;
    const folderPath = parts.length > 2 ? parts.slice(1, -1).join('/') : folderName;

    entries.push({
      relativePath,
      folderPath,
      fileName: file.name,
      file,
    });
  }

  return { folderName, entries };
}

export function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}
