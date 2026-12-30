import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  FileAudio2,
  FolderPlus,
  FolderSync,
  HardDrive,
  Keyboard,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { getStorageEstimate, isIOSSafari } from '../db';
import { audioEngine } from '../services/audioEngine';
import { isFileSystemAccessSupported } from '../services/fileSystem';
import { useLibraryStore } from '../store/libraryStore';
import { cn, formatBytes } from '../utils';

const AUDIO_ACCEPT =
  'audio/*,.mp3,.m4a,.flac,.wav,.aac,.ogg,.opus,.webm,.alac';

export function SettingsView() {
  const folders = useLibraryStore((s) => s.folders);
  const folderPermissions = useLibraryStore((s) => s.folderPermissions);
  const tracks = useLibraryStore((s) => s.tracks);
  const settings = useLibraryStore((s) => s.settings);
  const isScanning = useLibraryStore((s) => s.isScanning);

  const addFolderWithPicker = useLibraryStore((s) => s.addFolderWithPicker);
  const addFolderFromInput = useLibraryStore((s) => s.addFolderFromInput);
  const addFilesFromInput = useLibraryStore((s) => s.addFilesFromInput);
  const reconnectFolder = useLibraryStore((s) => s.reconnectFolder);
  const rescanFolder = useLibraryStore((s) => s.rescanFolder);
  const rescanAllFolders = useLibraryStore((s) => s.rescanAllFolders);
  const removeFolder = useLibraryStore((s) => s.removeFolder);
  const updateSettings = useLibraryStore((s) => s.updateSettings);
  const clearEverything = useLibraryStore((s) => s.clearEverything);

  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [storage, setStorage] = useState<{ usage: number; quota: number } | null>(null);

  const supportsFSA = isFileSystemAccessSupported();
  const isIOS = isIOSSafari();

  useEffect(() => {
    void getStorageEstimate().then(setStorage);
  }, [tracks.length]);

  const totalSize = tracks.reduce((sum, t) => sum + (t.size || 0), 0);
  const offlineCount = tracks.filter((t) => t.hasOfflineBlob).length;

  const shortcuts = [
    { key: 'Space', desc: 'Play / Pause' },
    { key: '← / →', desc: 'Seek ±5 seconds' },
    { key: '↑ / ↓', desc: 'Volume ±5%' },
    { key: 'Ctrl / ⌘ + K', desc: 'Focus search' },
    { key: 'M', desc: 'Mute / Unmute' },
    { key: 'S', desc: 'Toggle Shuffle' },
    { key: 'R', desc: 'Cycle Repeat mode' },
  ];

  return (
    <div className="flex-1 overflow-y-auto scroll-touch px-4 md:px-6 py-4 md:py-5 space-y-5 max-w-4xl">
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={AUDIO_ACCEPT}
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void addFilesFromInput(e.target.files);
          e.target.value = '';
        }}
      />
      <input
        ref={folderInputRef}
        type="file"
        multiple
        accept={AUDIO_ACCEPT}
        webkitdirectory=""
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void addFolderFromInput(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Library Summary */}
      <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3.5 sm:p-4">
          <div className="text-[11px] text-zinc-500">Tracks</div>
          <div className="text-xl sm:text-2xl font-semibold tabular-nums text-zinc-100 mt-1">
            {tracks.length}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3.5 sm:p-4">
          <div className="text-[11px] text-zinc-500">Offline Saved</div>
          <div className="text-xl sm:text-2xl font-semibold tabular-nums text-emerald-400 mt-1">
            {offlineCount}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3.5 sm:p-4">
          <div className="text-[11px] text-zinc-500">Library Size</div>
          <div className="text-lg sm:text-2xl font-semibold tabular-nums text-zinc-100 mt-1">
            {formatBytes(totalSize)}
          </div>
        </div>
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-3.5 sm:p-4">
          <div className="text-[11px] text-zinc-500">Browser Mode</div>
          <div className="text-xs sm:text-sm font-semibold text-emerald-400 mt-2">
            {isIOS ? 'iOS Safari PWA' : supportsFSA ? 'File System Access' : 'Offline Blob Mode'}
          </div>
        </div>
      </section>

      {/* Storage Usage Bar */}
      {storage && storage.quota > 0 && (
        <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="inline-flex items-center gap-1.5 font-medium text-zinc-200">
              <HardDrive className="w-3.5 h-3.5 text-emerald-400" />
              Safari / Browser Storage
            </span>
            <span className="tabular-nums text-zinc-400">
              {formatBytes(storage.usage)} / {formatBytes(storage.quota)}
            </span>
          </div>
          <div className="h-1.5 w-full rounded-full bg-zinc-800 overflow-hidden">
            <div
              className="h-full bg-emerald-400"
              style={{ width: `${Math.min(100, Math.max(1, (storage.usage / storage.quota) * 100))}%` }}
            />
          </div>
        </section>
      )}

      {/* Import & Connected Sources */}
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-zinc-100">Music Sources</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Everything stays locally on your device inside IndexedDB.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 cursor-pointer"
            >
              <FileAudio2 className="w-3.5 h-3.5" />
              Import Files
            </button>
            <button
              onClick={() => (supportsFSA ? void addFolderWithPicker() : folderInputRef.current?.click())}
              className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-700 cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5 text-emerald-400" />
              Add Folder
            </button>
            {folders.some((f) => !f.isFallback) && supportsFSA && (
              <button
                onClick={() => void rescanAllFolders()}
                disabled={isScanning}
                className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-800 px-3 py-2 text-xs font-medium text-zinc-200 hover:bg-zinc-700 disabled:opacity-40 cursor-pointer"
              >
                <RefreshCw className={cn('w-3.5 h-3.5', isScanning && 'animate-spin')} />
                Rescan
              </button>
            )}
          </div>
        </div>

        {!supportsFSA && (
          <div className="flex items-start gap-2.5 rounded-xl border border-sky-500/20 bg-sky-500/10 p-3 text-xs text-sky-200">
            <AlertTriangle className="w-4 h-4 shrink-0 text-sky-400 mt-0.5" />
            <span>
              Safari does not support persistent folder handles, so imported audio files can be
              saved directly in IndexedDB below for instant offline playback after reloading.
            </span>
          </div>
        )}

        <div className="space-y-2">
          {folders.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-500">
              No music sources imported yet.
            </div>
          ) : (
            folders.map((folder) => {
              const perm = folderPermissions.find((p) => p.folderId === folder.id)?.state;
              return (
                <div
                  key={folder.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-zinc-950/60 px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate text-sm font-medium text-zinc-100">
                        {folder.name}
                      </span>
                      {perm === 'granted' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium text-emerald-300">
                          <CheckCircle2 className="w-3 h-3" /> Connected
                        </span>
                      )}
                      {perm === 'prompt' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                          <ShieldCheck className="w-3 h-3" /> Reconnect
                        </span>
                      )}
                      {perm === 'fallback' && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-zinc-800 px-2 py-0.5 text-[10px] font-medium text-zinc-300">
                          Imported
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-zinc-500 mt-0.5">
                      {folder.trackCount} tracks
                      {folder.lastScannedAt
                        ? ` • ${new Date(folder.lastScannedAt).toLocaleDateString()}`
                        : ''}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {perm === 'prompt' && (
                      <button
                        onClick={() => void reconnectFolder(folder.id)}
                        className="inline-flex items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1.5 text-xs font-semibold text-zinc-950 cursor-pointer"
                      >
                        <FolderSync className="w-3.5 h-3.5" /> Reconnect
                      </button>
                    )}
                    {!folder.isFallback && (
                      <button
                        onClick={() => void rescanFolder(folder.id)}
                        disabled={isScanning}
                        className="inline-flex items-center gap-1 rounded-lg bg-zinc-800 px-2.5 py-1.5 text-xs text-zinc-200 hover:bg-zinc-700 disabled:opacity-40 cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" /> Rescan
                      </button>
                    )}
                    <button
                      onClick={() => void removeFolder(folder.id)}
                      className="rounded-lg p-2 text-zinc-400 hover:bg-rose-500/15 hover:text-rose-300 transition cursor-pointer"
                      title="Remove source"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      {/* Safari & Offline Preferences */}
      <section className="rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4 sm:p-5 space-y-3.5">
        <h2 className="text-sm font-semibold text-zinc-100">Safari & Offline Playback</h2>

        <label className="flex items-center justify-between gap-4 py-1 cursor-pointer">
          <div>
            <div className="text-sm text-zinc-200">Save imported audio offline</div>
            <div className="text-xs text-zinc-500">
              Stores audio blobs in IndexedDB so tracks keep playing after closing Safari.
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.persistAudioOffline}
            onChange={(e) => void updateSettings({ persistAudioOffline: e.target.checked })}
            className="h-5 w-5 accent-emerald-500 cursor-pointer shrink-0"
          />
        </label>

        <label className="flex items-center justify-between gap-4 py-1 cursor-pointer border-t border-zinc-800/70 pt-3">
          <div>
            <div className="text-sm text-zinc-200">Web Audio EQ & Visualizer</div>
            <div className="text-xs text-zinc-500">
              Keep OFF on iPhone Safari for the most reliable lock-screen & background audio.
            </div>
          </div>
          <input
            type="checkbox"
            checked={settings.webAudioEffects}
            onChange={(e) => {
              const enabled = e.target.checked;
              audioEngine.setWebAudioEffectsEnabled(enabled);
              void updateSettings({ webAudioEffects: enabled });
            }}
            className="h-5 w-5 accent-emerald-500 cursor-pointer shrink-0"
          />
        </label>

        {supportsFSA && (
          <label className="flex items-center justify-between gap-4 py-1 cursor-pointer border-t border-zinc-800/70 pt-3">
            <div>
              <div className="text-sm text-zinc-200">Auto-rescan after reconnect</div>
              <div className="text-xs text-zinc-500">
                Runs an incremental scan right after granting read permission.
              </div>
            </div>
            <input
              type="checkbox"
              checked={settings.autoRescanOnReconnect}
              onChange={(e) => void updateSettings({ autoRescanOnReconnect: e.target.checked })}
              className="h-5 w-5 accent-emerald-500 cursor-pointer shrink-0"
            />
          </label>
        )}
      </section>

      {/* Keyboard Shortcuts (Desktop) */}
      <section className="hidden md:block rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
        <div className="flex items-center gap-2 mb-3">
          <Keyboard className="w-4 h-4 text-emerald-400" />
          <h2 className="text-sm font-semibold text-zinc-100">Keyboard Shortcuts</h2>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {shortcuts.map((s) => (
            <div
              key={s.key}
              className="flex items-center justify-between rounded-lg bg-zinc-950/60 border border-zinc-800/70 px-3 py-2 text-xs"
            >
              <span className="text-zinc-400">{s.desc}</span>
              <kbd className="rounded bg-zinc-800 px-2 py-0.5 font-mono text-[11px] text-zinc-200">
                {s.key}
              </kbd>
            </div>
          ))}
        </div>
      </section>

      {/* Clear Library */}
      <section className="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-rose-200">Clear Offline Library</h2>
          <p className="text-xs text-rose-300/70 mt-0.5">
            Frees browser storage by removing indexed tracks, cover art, playlists, and cached
            audio blobs. Your original files are untouched.
          </p>
        </div>
        <button
          onClick={() => {
            if (window.confirm('Clear all offline library data from this browser?')) {
              void clearEverything();
            }
          }}
          className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/40 bg-rose-500/15 px-3.5 py-2 text-xs font-medium text-rose-200 hover:bg-rose-500/25 transition cursor-pointer"
        >
          <Trash2 className="w-3.5 h-3.5" />
          Clear Data
        </button>
      </section>
    </div>
  );
}
