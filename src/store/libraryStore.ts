import { create } from 'zustand';
import {
  clearAllData,
  DEFAULT_SETTINGS,
  deleteFolder,
  deletePlaylist as dbDeletePlaylist,
  deleteTracksBatch,
  getAllFolders,
  getAllPlaylists,
  getAllTracks,
  getSettings,
  pruneUnusedArtwork,
  saveFolder,
  savePlaylist,
  saveSettings,
  updateTrack,
} from '../db';
import {
  FolderPermissionState,
  FolderRecord,
  PlaylistRecord,
  ScanProgress,
  SettingsRecord,
  TrackRecord,
} from '../types';
import { makeId } from '../utils';
import { artworkCache } from '../services/artworkCache';
import {
  clearFallbackFilesForFolder,
  collectFilesFromFileList,
  pickMusicDirectory,
  queryFolderPermission,
  requestFolderPermission,
} from '../services/fileSystem';
import {
  createIdleProgress,
  createScanController,
  ScanController,
  scanFolderIncremental,
} from '../services/indexer';
import { useUIStore } from './uiStore';

let activeScanController: ScanController | null = null;

interface LibraryState {
  initialized: boolean;
  folders: FolderRecord[];
  folderPermissions: FolderPermissionState[];
  tracks: TrackRecord[];
  playlists: PlaylistRecord[];
  settings: SettingsRecord;
  scanProgress: ScanProgress;
  isScanning: boolean;

  hydrate: () => Promise<void>;
  refreshPermissions: () => Promise<void>;
  addFolderWithPicker: () => Promise<void>;
  addFolderFromInput: (files: FileList) => Promise<void>;
  addFilesFromInput: (files: FileList) => Promise<void>;
  reconnectFolder: (folderId: string) => Promise<boolean>;
  reconnectAllFolders: () => Promise<void>;
  rescanFolder: (folderId: string) => Promise<void>;
  rescanAllFolders: () => Promise<void>;
  removeFolder: (folderId: string) => Promise<void>;
  deleteTrack: (trackId: string) => Promise<void>;
  pauseScan: () => void;
  resumeScan: () => void;
  cancelScan: () => void;
  dismissScanBanner: () => void;

  toggleFavorite: (trackId: string) => Promise<void>;
  createPlaylist: (name: string, initialTrackIds?: string[]) => Promise<PlaylistRecord>;
  renamePlaylist: (id: string, name: string) => Promise<void>;
  deletePlaylist: (id: string) => Promise<void>;
  addTrackToPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  moveTrackInPlaylist: (playlistId: string, fromIdx: number, toIdx: number) => Promise<void>;
  moveTrackInCustomOrder: (visibleIds: string[], fromIdx: number, toIdx: number) => Promise<void>;

  updateSettings: (partial: Partial<SettingsRecord>) => Promise<void>;
  clearEverything: () => Promise<void>;
}

export const useLibraryStore = create<LibraryState>((set, get) => ({
  initialized: false,
  folders: [],
  folderPermissions: [],
  tracks: [],
  playlists: [],
  settings: { ...DEFAULT_SETTINGS },
  scanProgress: createIdleProgress(),
  isScanning: false,

  hydrate: async () => {
    const [folders, tracks, playlists, settings] = await Promise.all([
      getAllFolders(),
      getAllTracks(),
      getAllPlaylists(),
      getSettings(),
    ]);

    const ui = useUIStore.getState();
    ui.setSort(settings.sortField, settings.sortDirection);
    ui.setAlbumViewMode(settings.albumViewMode);
    ui.setVisualizerOpen(settings.visualizerEnabled);

    set({
      initialized: true,
      folders,
      tracks,
      playlists: playlists.sort((a, b) => b.updatedAt - a.updatedAt),
      settings,
    });

    await get().refreshPermissions();
  },

  refreshPermissions: async () => {
    const { folders } = get();
    const states: FolderPermissionState[] = [];
    for (const folder of folders) {
      if (folder.isFallback) {
        states.push({ folderId: folder.id, name: folder.name, state: 'fallback' });
      } else {
        const perm = await queryFolderPermission(folder.handle);
        states.push({ folderId: folder.id, name: folder.name, state: perm });
      }
    }
    set({ folderPermissions: states });
  },

  addFolderWithPicker: async () => {
    const ui = useUIStore.getState();
    try {
      const handle = await pickMusicDirectory();
      if (!handle) return;

      // Avoid duplicates if same entry already saved
      const existingFolders = get().folders;
      for (const f of existingFolders) {
        if (f.handle) {
          try {
            if (await f.handle.isSameEntry(handle)) {
              ui.pushToast(`"${handle.name}" is already in your library. Rescanning...`, 'info');
              await get().rescanFolder(f.id);
              return;
            }
          } catch {
            // Continue check
          }
        }
      }

      const folder: FolderRecord = {
        id: makeId('folder'),
        name: handle.name,
        handle,
        lastScannedAt: 0,
        trackCount: 0,
        isFallback: false,
      };
      await saveFolder(folder);
      set((s) => ({ folders: [...s.folders, folder] }));
      await get().refreshPermissions();
      await get().rescanFolder(folder.id);
    } catch (err) {
      ui.pushToast(
        err instanceof Error ? err.message : 'Unable to open folder picker.',
        'error'
      );
    }
  },

  addFolderFromInput: async (files: FileList) => {
    if (!files || files.length === 0) return;
    const ui = useUIStore.getState();
    const { folderName, entries } = collectFilesFromFileList(files);
    if (entries.length === 0) {
      ui.pushToast('No supported audio files found in the selected folder.', 'error');
      return;
    }

    const folder: FolderRecord = {
      id: makeId('fallback'),
      name: folderName,
      lastScannedAt: 0,
      trackCount: 0,
      isFallback: true,
    };
    await saveFolder(folder);
    set((s) => ({ folders: [...s.folders, folder] }));
    await get().refreshPermissions();

    const { controller, waitIfPaused } = createScanController();
    activeScanController = controller;
    set({ isScanning: true });

    try {
      const result = await scanFolderIncremental({
        folder,
        preDiscoveredEntries: entries,
        persistAudioOffline: get().settings.persistAudioOffline,
        controller,
        waitIfPaused,
        onProgress: (progress) => set({ scanProgress: progress }),
      });

      const [updatedFolders, updatedTracks] = await Promise.all([
        getAllFolders(),
        getAllTracks(),
      ]);
      set({ folders: updatedFolders, tracks: updatedTracks });
      if (!result.cancelled) {
        ui.pushToast(
          `Indexed ${result.added + result.updated} tracks from "${folder.name}"${
            get().settings.persistAudioOffline ? ' (saved offline)' : ''
          }.`,
          'success'
        );
      }
    } finally {
      activeScanController = null;
      set({ isScanning: false });
    }
  },

  addFilesFromInput: async (files: FileList) => {
    if (!files || files.length === 0) return;
    const ui = useUIStore.getState();
    const { entries } = collectFilesFromFileList(files);
    if (entries.length === 0) {
      ui.pushToast('No supported audio files selected.', 'error');
      return;
    }

    const folderLabel =
      entries.length === 1
        ? entries[0].fileName
        : `Imported (${entries.length} tracks)`;

    const folder: FolderRecord = {
      id: makeId('import'),
      name: folderLabel,
      lastScannedAt: 0,
      trackCount: 0,
      isFallback: true,
    };
    await saveFolder(folder);
    set((s) => ({ folders: [...s.folders, folder] }));
    await get().refreshPermissions();

    const { controller, waitIfPaused } = createScanController();
    activeScanController = controller;
    set({ isScanning: true });

    try {
      const result = await scanFolderIncremental({
        folder,
        preDiscoveredEntries: entries,
        persistAudioOffline: get().settings.persistAudioOffline,
        controller,
        waitIfPaused,
        onProgress: (progress) => set({ scanProgress: progress }),
      });

      const [updatedFolders, updatedTracks] = await Promise.all([
        getAllFolders(),
        getAllTracks(),
      ]);
      set({ folders: updatedFolders, tracks: updatedTracks });
      if (!result.cancelled) {
        ui.pushToast(
          `Added ${result.added + result.updated} tracks${
            get().settings.persistAudioOffline ? ' for offline playback' : ''
          }.`,
          'success'
        );
      }
    } finally {
      activeScanController = null;
      set({ isScanning: false });
    }
  },

  reconnectFolder: async (folderId: string) => {
    const folder = get().folders.find((f) => f.id === folderId);
    if (!folder || !folder.handle) return false;

    const perm = await requestFolderPermission(folder.handle);
    await get().refreshPermissions();

    if (perm === 'granted') {
      useUIStore.getState().pushToast(`Reconnected "${folder.name}".`, 'success');
      if (get().settings.autoRescanOnReconnect) {
        await get().rescanFolder(folder.id);
      }
      return true;
    }
    useUIStore.getState().pushToast(`Permission denied for "${folder.name}".`, 'error');
    return false;
  },

  reconnectAllFolders: async () => {
    const { folders, folderPermissions } = get();
    let reconnectedCount = 0;
    for (const p of folderPermissions) {
      if (p.state === 'prompt') {
        const folder = folders.find((f) => f.id === p.folderId);
        if (folder?.handle) {
          const res = await requestFolderPermission(folder.handle);
          if (res === 'granted') {
            reconnectedCount++;
            if (get().settings.autoRescanOnReconnect) {
              await get().rescanFolder(folder.id);
            }
          }
        }
      }
    }
    await get().refreshPermissions();
    if (reconnectedCount > 0) {
      useUIStore
        .getState()
        .pushToast(`Reconnected ${reconnectedCount} folder${reconnectedCount > 1 ? 's' : ''}.`, 'success');
    }
  },

  rescanFolder: async (folderId: string) => {
    if (get().isScanning) return;
    const ui = useUIStore.getState();
    const folder = get().folders.find((f) => f.id === folderId);
    if (!folder) return;

    if (folder.isFallback) {
      ui.pushToast(
        'Folders added via fallback mode cannot be re-scanned automatically. Re-import the folder.',
        'info'
      );
      return;
    }

    if (!folder.handle) {
      ui.pushToast(`Folder handle missing for "${folder.name}".`, 'error');
      return;
    }

    let perm = await queryFolderPermission(folder.handle);
    if (perm !== 'granted') {
      perm = await requestFolderPermission(folder.handle);
      await get().refreshPermissions();
      if (perm !== 'granted') {
        ui.pushToast(`Permission required to scan "${folder.name}".`, 'error');
        return;
      }
    }

    const { controller, waitIfPaused } = createScanController();
    activeScanController = controller;
    set({ isScanning: true });

    try {
      const result = await scanFolderIncremental({
        folder,
        controller,
        waitIfPaused,
        onProgress: (progress) => set({ scanProgress: progress }),
      });

      const [updatedFolders, updatedTracks] = await Promise.all([
        getAllFolders(),
        getAllTracks(),
      ]);
      set({ folders: updatedFolders, tracks: updatedTracks });

      if (!result.cancelled) {
        ui.pushToast(
          `Rescan complete: +${result.added} new, ${result.updated} updated, -${result.removed} removed${
            result.errors > 0 ? `, ${result.errors} skipped` : ''
          }.`,
          'success'
        );
      }
    } catch (err) {
      set({
        scanProgress: {
          ...get().scanProgress,
          status: 'error',
          message: err instanceof Error ? err.message : 'Scan failed.',
        },
      });
      ui.pushToast('Failed to scan folder.', 'error');
    } finally {
      activeScanController = null;
      set({ isScanning: false });
    }
  },

  rescanAllFolders: async () => {
    const folders = get().folders.filter((f) => !f.isFallback && f.handle);
    for (const folder of folders) {
      if (activeScanController?.isCancelled()) break;
      await get().rescanFolder(folder.id);
    }
  },

  removeFolder: async (folderId: string) => {
    const folder = get().folders.find((f) => f.id === folderId);
    if (!folder) return;
    if (folder.isFallback) {
      clearFallbackFilesForFolder(folderId);
    }
    await deleteFolder(folderId);
    const [folders, tracks] = await Promise.all([getAllFolders(), getAllTracks()]);
    set({ folders, tracks });
    await get().refreshPermissions();
    useUIStore.getState().pushToast(`Removed folder "${folder.name}".`, 'info');
  },

  deleteTrack: async (trackId: string) => {
    const target = get().tracks.find((t) => t.id === trackId);
    if (!target) return;

    await deleteTracksBatch([trackId]);
    await pruneUnusedArtwork();

    // Update playlists that referenced this track
    const updatedPlaylists: PlaylistRecord[] = [];
    for (const pl of get().playlists) {
      if (pl.trackIds.includes(trackId)) {
        const nextPl = {
          ...pl,
          trackIds: pl.trackIds.filter((id) => id !== trackId),
          updatedAt: Date.now(),
        };
        await savePlaylist(nextPl);
        updatedPlaylists.push(nextPl);
      } else {
        updatedPlaylists.push(pl);
      }
    }

    // Update parent folder track count
    const folder = get().folders.find((f) => f.id === target.folderId);
    if (folder) {
      const nextCount = Math.max(0, folder.trackCount - 1);
      await saveFolder({ ...folder, trackCount: nextCount });
    }

    const [folders, tracks] = await Promise.all([getAllFolders(), getAllTracks()]);
    set({ folders, tracks, playlists: updatedPlaylists });

    // Notify playerStore lazily to avoid circular import
    const { usePlayerStore } = await import('./playerStore');
    await usePlayerStore.getState().handleTrackDeleted(trackId);

    useUIStore.getState().pushToast(`Deleted "${target.title}".`, 'info');
  },

  pauseScan: () => activeScanController?.pause(),
  resumeScan: () => activeScanController?.resume(),
  cancelScan: () => activeScanController?.cancel(),
  dismissScanBanner: () => set({ scanProgress: createIdleProgress() }),

  toggleFavorite: async (trackId: string) => {
    const target = get().tracks.find((t) => t.id === trackId);
    if (!target) return;
    const updated = { ...target, isFavorite: !target.isFavorite };
    await updateTrack(updated);
    set((s) => ({
      tracks: s.tracks.map((t) => (t.id === trackId ? updated : t)),
    }));
  },

  createPlaylist: async (name: string, initialTrackIds: string[] = []) => {
    const now = Date.now();
    const playlist: PlaylistRecord = {
      id: makeId('pl'),
      name: name.trim() || 'Untitled Playlist',
      trackIds: initialTrackIds,
      createdAt: now,
      updatedAt: now,
    };
    await savePlaylist(playlist);
    set((s) => ({ playlists: [playlist, ...s.playlists] }));
    useUIStore.getState().pushToast(`Created playlist "${playlist.name}".`, 'success');
    return playlist;
  },

  renamePlaylist: async (id: string, name: string) => {
    const pl = get().playlists.find((p) => p.id === id);
    if (!pl) return;
    const updated = { ...pl, name: name.trim() || pl.name, updatedAt: Date.now() };
    await savePlaylist(updated);
    set((s) => ({
      playlists: s.playlists.map((p) => (p.id === id ? updated : p)),
    }));
  },

  deletePlaylist: async (id: string) => {
    await dbDeletePlaylist(id);
    set((s) => ({ playlists: s.playlists.filter((p) => p.id !== id) }));
    const ui = useUIStore.getState();
    if (ui.activeView === 'playlist' && ui.selectedPlaylistId === id) {
      ui.setView('tracks');
    }
    ui.pushToast('Playlist deleted.', 'info');
  },

  addTrackToPlaylist: async (playlistId: string, trackId: string) => {
    const pl = get().playlists.find((p) => p.id === playlistId);
    if (!pl) return;
    const updated = {
      ...pl,
      trackIds: [...pl.trackIds, trackId],
      updatedAt: Date.now(),
    };
    await savePlaylist(updated);
    set((s) => ({
      playlists: s.playlists.map((p) => (p.id === playlistId ? updated : p)),
    }));
    useUIStore.getState().pushToast(`Added to "${pl.name}".`, 'success');
  },

  removeTrackFromPlaylist: async (playlistId: string, trackId: string) => {
    const pl = get().playlists.find((p) => p.id === playlistId);
    if (!pl) return;
    const idx = pl.trackIds.indexOf(trackId);
    if (idx === -1) return;
    const nextIds = [...pl.trackIds];
    nextIds.splice(idx, 1);
    const updated = { ...pl, trackIds: nextIds, updatedAt: Date.now() };
    await savePlaylist(updated);
    set((s) => ({
      playlists: s.playlists.map((p) => (p.id === playlistId ? updated : p)),
    }));
  },

  moveTrackInPlaylist: async (playlistId: string, fromIdx: number, toIdx: number) => {
    const pl = get().playlists.find((p) => p.id === playlistId);
    if (!pl || fromIdx === toIdx) return;
    if (fromIdx < 0 || toIdx < 0 || fromIdx >= pl.trackIds.length || toIdx >= pl.trackIds.length) {
      return;
    }
    const nextIds = [...pl.trackIds];
    const [item] = nextIds.splice(fromIdx, 1);
    nextIds.splice(toIdx, 0, item);
    const updated = { ...pl, trackIds: nextIds, updatedAt: Date.now() };
    await savePlaylist(updated);
    set((s) => ({
      playlists: s.playlists.map((p) => (p.id === playlistId ? updated : p)),
    }));
  },

  moveTrackInCustomOrder: async (visibleIds: string[], fromIdx: number, toIdx: number) => {
    if (
      fromIdx === toIdx ||
      fromIdx < 0 ||
      toIdx < 0 ||
      fromIdx >= visibleIds.length ||
      toIdx >= visibleIds.length
    ) {
      return;
    }

    const nextOrder = [...visibleIds];
    const [moved] = nextOrder.splice(fromIdx, 1);
    nextOrder.splice(toIdx, 0, moved);

    // Keep any tracks not currently visible (e.g., filtered out) at the end
    const existing = get().settings.customTrackOrder ?? [];
    const allIds = get().tracks.map((t) => t.id);
    const seen = new Set(nextOrder);
    for (const id of existing) {
      if (!seen.has(id)) {
        nextOrder.push(id);
        seen.add(id);
      }
    }
    for (const id of allIds) {
      if (!seen.has(id)) {
        nextOrder.push(id);
        seen.add(id);
      }
    }

    await get().updateSettings({ customTrackOrder: nextOrder });
  },

  updateSettings: async (partial) => {
    const next = { ...get().settings, ...partial };
    set({ settings: next });
    await saveSettings(next);
  },

  clearEverything: async () => {
    if (activeScanController) {
      activeScanController.cancel();
    }
    await clearAllData();
    artworkCache.clear();
    set({
      folders: [],
      folderPermissions: [],
      tracks: [],
      playlists: [],
      scanProgress: createIdleProgress(),
      isScanning: false,
    });
    useUIStore.getState().setView('tracks');
    useUIStore.getState().pushToast('Cleared all local library data.', 'info');
  },
}));
