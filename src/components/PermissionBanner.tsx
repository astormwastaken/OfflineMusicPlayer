import {
  AlertCircle,
  CheckCircle2,
  FolderSync,
  Pause,
  Play,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useLibraryStore } from '../store/libraryStore';
import { formatElapsed } from '../utils';

export function PermissionBanner() {
  const folderPermissions = useLibraryStore((s) => s.folderPermissions);
  const scanProgress = useLibraryStore((s) => s.scanProgress);
  const isScanning = useLibraryStore((s) => s.isScanning);
  const reconnectAllFolders = useLibraryStore((s) => s.reconnectAllFolders);
  const rescanAllFolders = useLibraryStore((s) => s.rescanAllFolders);
  const pauseScan = useLibraryStore((s) => s.pauseScan);
  const resumeScan = useLibraryStore((s) => s.resumeScan);
  const cancelScan = useLibraryStore((s) => s.cancelScan);
  const dismissScanBanner = useLibraryStore((s) => s.dismissScanBanner);

  const promptFolders = folderPermissions.filter((p) => p.state === 'prompt');
  const showScanBar = scanProgress.status !== 'idle';

  const percent =
    scanProgress.totalFiles > 0
      ? Math.min(100, Math.round((scanProgress.scannedCount / scanProgress.totalFiles) * 100))
      : 0;

  return (
    <div className="flex flex-col gap-2 px-4 md:px-6 pt-3 shrink-0 empty:hidden">
      {/* Reconnect Library Banner */}
      {promptFolders.length > 0 && !isScanning && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 py-2.5 text-sm">
          <div className="flex items-center gap-2.5 text-amber-200 min-w-0">
            <ShieldCheck className="w-4 h-4 shrink-0 text-amber-400" />
            <span className="truncate">
              <strong>{promptFolders.length}</strong> saved{' '}
              {promptFolders.length === 1 ? 'folder needs' : 'folders need'} read permission to
              play tracks ({promptFolders.map((f) => f.name).join(', ')}).
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => void reconnectAllFolders()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-amber-300 transition cursor-pointer"
            >
              <FolderSync className="w-3.5 h-3.5" />
              Reconnect Library
            </button>
          </div>
        </div>
      )}

      {/* Indexing Progress / Status Banner */}
      {showScanBar && (
        <div className="rounded-xl border border-zinc-800 bg-zinc-900/90 px-4 py-3 text-sm shadow-lg">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2 min-w-0">
              {scanProgress.status === 'done' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : scanProgress.status === 'error' ? (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              ) : (
                <RefreshCw
                  className={`w-4 h-4 text-emerald-400 shrink-0 ${
                    scanProgress.status === 'indexing' || scanProgress.status === 'discovering'
                      ? 'animate-spin'
                      : ''
                  }`}
                />
              )}
              <span className="font-medium text-zinc-100 truncate">{scanProgress.message}</span>
              <span className="text-xs text-zinc-400 shrink-0 tabular-nums">
                {formatElapsed(scanProgress.elapsedMs)}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {scanProgress.status === 'indexing' && (
                <button
                  onClick={pauseScan}
                  className="inline-flex items-center gap-1 rounded-md bg-zinc-800 px-2.5 py-1 text-xs text-zinc-200 hover:bg-zinc-700 transition cursor-pointer"
                  title="Pause scan"
                >
                  <Pause className="w-3 h-3" /> Pause
                </button>
              )}
              {scanProgress.status === 'paused' && (
                <button
                  onClick={resumeScan}
                  className="inline-flex items-center gap-1 rounded-md bg-emerald-500 px-2.5 py-1 text-xs font-medium text-zinc-950 hover:bg-emerald-400 transition cursor-pointer"
                  title="Resume scan"
                >
                  <Play className="w-3 h-3" /> Resume
                </button>
              )}
              {(scanProgress.status === 'discovering' ||
                scanProgress.status === 'indexing' ||
                scanProgress.status === 'paused') && (
                <button
                  onClick={cancelScan}
                  className="inline-flex items-center gap-1 rounded-md bg-zinc-800 px-2.5 py-1 text-xs text-rose-300 hover:bg-rose-500/20 transition cursor-pointer"
                  title="Cancel scan"
                >
                  <X className="w-3 h-3" /> Cancel
                </button>
              )}
              {(scanProgress.status === 'done' ||
                scanProgress.status === 'cancelled' ||
                scanProgress.status === 'error') && (
                <>
                  <button
                    onClick={() => void rescanAllFolders()}
                    className="inline-flex items-center gap-1 rounded-md bg-zinc-800 px-2.5 py-1 text-xs text-zinc-300 hover:bg-zinc-700 transition cursor-pointer"
                  >
                    <RefreshCw className="w-3 h-3" /> Rescan
                  </button>
                  <button
                    onClick={dismissScanBanner}
                    className="rounded-md p-1 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800 transition cursor-pointer"
                    aria-label="Dismiss scan banner"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </div>
          </div>

          {(scanProgress.status === 'discovering' ||
            scanProgress.status === 'indexing' ||
            scanProgress.status === 'paused') && (
            <>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-800">
                <div
                  className="h-full bg-emerald-400 transition-all duration-150 ease-out"
                  style={{
                    width:
                      scanProgress.status === 'discovering' ? '15%' : `${Math.max(2, percent)}%`,
                  }}
                />
              </div>
              <div className="mt-1.5 flex items-center justify-between gap-2 text-xs text-zinc-400">
                <span className="truncate font-mono">{scanProgress.currentFile || 'Preparing...'}</span>
                <span className="shrink-0 tabular-nums">
                  {scanProgress.scannedCount} / {scanProgress.totalFiles}
                  {scanProgress.skippedCount > 0 ? ` • ${scanProgress.skippedCount} skipped` : ''}
                </span>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
