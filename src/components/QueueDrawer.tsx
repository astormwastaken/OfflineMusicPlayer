import { ArrowDown, ArrowLeft, ArrowUp, Play, Trash2, X } from 'lucide-react';
import { useMemo } from 'react';
import { useLibraryStore } from '../store/libraryStore';
import { usePlayerStore } from '../store/playerStore';
import { useUIStore } from '../store/uiStore';
import { cn, formatTime } from '../utils';
import { ArtworkImage } from './ArtworkImage';

export function QueueDrawer() {
  const queueOpen = useUIStore((s) => s.queueOpen);
  const closeQueue = useUIStore((s) => s.closeQueue);
  const queueReturnToNowPlaying = useUIStore((s) => s.queueReturnToNowPlaying);

  const tracks = useLibraryStore((s) => s.tracks);
  const queue = usePlayerStore((s) => s.queue);
  const queueIndex = usePlayerStore((s) => s.queueIndex);
  const playQueue = usePlayerStore((s) => s.playQueue);
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue);
  const reorderQueue = usePlayerStore((s) => s.reorderQueue);
  const clearQueue = usePlayerStore((s) => s.clearQueue);

  const trackMap = useMemo(() => new Map(tracks.map((t) => [t.id, t])), [tracks]);

  if (!queueOpen) return null;

  const validItems = queue
    .map((trackId, idx) => ({ trackId, idx, track: trackMap.get(trackId) }))
    .filter((item): item is { trackId: string; idx: number; track: NonNullable<typeof item.track> } =>
      Boolean(item.track)
    );

  return (
    <aside
      aria-label="Up Next Queue"
      className="fixed inset-0 z-50 flex flex-col bg-[#0b0d12] animate-slide-in-right md:static md:inset-auto md:z-auto md:w-80 md:border-l md:border-zinc-800/80 md:bg-[#0e1117]"
    >
      {/* Header with Safe-Area & Prominent Mobile Back Button */}
      <div className="flex items-center justify-between gap-2 border-b border-zinc-800/70 px-3 md:px-4 pt-[calc(env(safe-area-inset-top,0px)+12px)] pb-3 md:py-3.5 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <button
            onClick={closeQueue}
            className="md:hidden flex h-10 w-10 items-center justify-center rounded-full bg-zinc-800/80 text-zinc-100 active:scale-95 transition cursor-pointer shrink-0"
            aria-label={queueReturnToNowPlaying ? 'Back to now playing' : 'Back'}
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h3 className="text-base md:text-sm font-semibold text-zinc-100 truncate">
              Up Next Queue
            </h3>
            <p className="text-[11px] text-zinc-500">
              {validItems.length} {validItems.length === 1 ? 'track' : 'tracks'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {validItems.length > 1 && (
            <button
              onClick={clearQueue}
              className="rounded-xl px-2.5 py-1.5 text-xs font-medium text-zinc-400 hover:bg-zinc-800 hover:text-rose-300 active:scale-95 transition cursor-pointer"
            >
              Clear
            </button>
          )}
          <button
            onClick={closeQueue}
            className="hidden md:flex rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 transition cursor-pointer"
            aria-label="Close queue"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Queue List */}
      <div className="flex-1 overflow-y-auto scroll-touch p-2.5 md:p-2 pb-[calc(env(safe-area-inset-bottom,0px)+16px)] space-y-1">
        {validItems.length === 0 ? (
          <div className="flex h-48 items-center justify-center text-xs text-zinc-500">
            Your queue is empty.
          </div>
        ) : (
          validItems.map(({ trackId, idx, track }) => {
            const isCurrent = idx === queueIndex;

            return (
              <div
                key={`${trackId}_${idx}`}
                className={cn(
                  'group flex items-center gap-2.5 rounded-xl p-2 transition',
                  isCurrent ? 'bg-emerald-500/15 ring-1 ring-emerald-500/20' : 'hover:bg-zinc-800/70'
                )}
              >
                <button
                  onClick={() => void playQueue(queue, idx, false)}
                  className="relative shrink-0 cursor-pointer active:scale-95 transition"
                  aria-label={`Play ${track.title}`}
                >
                  <ArtworkImage hash={track.artworkHash} alt={track.album} size="sm" />
                  {!isCurrent && (
                    <div className="absolute inset-0 hidden items-center justify-center rounded-md bg-black/60 group-hover:flex">
                      <Play className="w-3.5 h-3.5 text-white fill-white" />
                    </div>
                  )}
                </button>

                <button
                  onClick={() => void playQueue(queue, idx, false)}
                  className="min-w-0 flex-1 text-left cursor-pointer"
                >
                  <div
                    className={cn(
                      'truncate text-sm md:text-xs font-medium',
                      isCurrent ? 'text-emerald-300' : 'text-zinc-100'
                    )}
                  >
                    {track.title}
                  </div>
                  <div className="truncate text-xs md:text-[11px] text-zinc-500">
                    {track.artist} • {formatTime(track.duration)}
                  </div>
                </button>

                {/* Always visible on touch/mobile, hover-reveal on desktop */}
                <div className="flex md:hidden md:group-hover:flex items-center gap-0.5 shrink-0">
                  <button
                    onClick={() => reorderQueue(idx, idx - 1)}
                    disabled={idx === 0}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-100 disabled:opacity-25 cursor-pointer"
                    aria-label="Move up"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => reorderQueue(idx, idx + 1)}
                    disabled={idx === queue.length - 1}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-100 disabled:opacity-25 cursor-pointer"
                    aria-label="Move down"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => removeFromQueue(idx)}
                    className="rounded-lg p-1.5 text-zinc-400 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
                    aria-label="Remove from queue"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}
