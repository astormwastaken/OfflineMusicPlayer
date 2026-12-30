import { useRef } from 'react';
import {
  FileAudio2,
  FolderPlus,
  HardDrive,
  Lock,
  Share,
  Sparkles,
} from 'lucide-react';
import { isIOSSafari } from '../db';
import { isFileSystemAccessSupported } from '../services/fileSystem';
import { useLibraryStore } from '../store/libraryStore';

const AUDIO_ACCEPT =
  'audio/*,.mp3,.m4a,.flac,.wav,.aac,.ogg,.opus,.webm,.alac';

export function EmptyState() {
  const addFolderWithPicker = useLibraryStore((s) => s.addFolderWithPicker);
  const addFolderFromInput = useLibraryStore((s) => s.addFolderFromInput);
  const addFilesFromInput = useLibraryStore((s) => s.addFilesFromInput);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const supportsFSA = isFileSystemAccessSupported();
  const isIOS = isIOSSafari();

  return (
    <div className="flex flex-1 flex-col items-center justify-center p-5 text-center overflow-y-auto scroll-touch">
      {/* Multi-file picker (best on iPhone / iPad Safari!) */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept={AUDIO_ACCEPT}
        className="hidden"
        onChange={(e) => {
          if (e.target.files) {
            void addFilesFromInput(e.target.files);
          }
          e.target.value = '';
        }}
      />

      {/* Folder fallback picker */}
      <input
        ref={folderInputRef}
        type="file"
        multiple
        accept={AUDIO_ACCEPT}
        webkitdirectory=""
        className="hidden"
        onChange={(e) => {
          if (e.target.files) {
            void addFolderFromInput(e.target.files);
          }
          e.target.value = '';
        }}
      />

      <div className="max-w-sm w-full rounded-3xl border border-zinc-800/80 bg-zinc-900/60 p-6 sm:p-8 shadow-2xl">
        <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-emerald-400/20 to-teal-500/20 ring-1 ring-emerald-500/30">
          <HardDrive className="h-7 w-7 text-emerald-400" />
        </div>

        <h1 className="text-xl font-bold tracking-tight text-zinc-100">
          Your music, right on your device
        </h1>
        <p className="mt-2 text-sm text-zinc-400 leading-relaxed">
          Import songs directly from Files or iCloud Drive. Cover art and tags are indexed
          locally — zero uploads, zero servers, works offline.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          {supportsFSA ? (
            <>
              <button
                onClick={() => void addFolderWithPicker()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-5 py-3.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 active:scale-[0.98] transition shadow-lg shadow-emerald-950/50 cursor-pointer"
              >
                <FolderPlus className="w-4 h-4" />
                Select Music Folder
              </button>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-zinc-800 px-5 py-3 text-sm font-medium text-zinc-200 hover:bg-zinc-700 active:scale-[0.98] transition cursor-pointer"
              >
                <FileAudio2 className="w-4 h-4 text-emerald-400" />
                Import Audio Files
              </button>
            </>
          ) : (
            <>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-emerald-500 px-5 py-3.5 text-sm font-semibold text-zinc-950 hover:bg-emerald-400 active:scale-[0.98] transition shadow-lg shadow-emerald-950/50 cursor-pointer"
              >
                <FileAudio2 className="w-4 h-4" />
                Import Audio Files
              </button>
              <button
                onClick={() => folderInputRef.current?.click()}
                className="w-full inline-flex items-center justify-center gap-2 rounded-2xl bg-zinc-800 px-5 py-3 text-sm font-medium text-zinc-200 hover:bg-zinc-700 active:scale-[0.98] transition cursor-pointer"
              >
                <FolderPlus className="w-4 h-4 text-emerald-400" />
                Import Folder
              </button>
            </>
          )}
        </div>

        {isIOS && (
          <div className="mt-5 flex items-start gap-2.5 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-3 text-left text-xs text-emerald-200/90">
            <Share className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <span>
              Tip: Tap Safari&apos;s <strong>Share</strong> button and choose{' '}
              <strong>Add to Home Screen</strong> for a full-screen offline player.
            </span>
          </div>
        )}

        <div className="mt-5 grid grid-cols-2 gap-3 border-t border-zinc-800/80 pt-4 text-left text-[11px] text-zinc-400">
          <div className="flex items-start gap-1.5">
            <Lock className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" />
            <span>Saved offline in Safari IndexedDB</span>
          </div>
          <div className="flex items-start gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-emerald-400 mt-0.5 shrink-0" />
            <span>MP3, M4A, FLAC, WAV, AAC, OGG</span>
          </div>
        </div>
      </div>
    </div>
  );
}
