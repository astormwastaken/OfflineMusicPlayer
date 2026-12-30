import { ArrowDown, ArrowUp, Play, Trash2, X } from 'lucide-react';
import { useLibraryStore } from '../store/libraryStore';
import { usePlayerStore } from '../store/playerStore';
import { useUIStore } from '../store/uiStore';
import { cn, formatTime } from '../utils';
import { ArtworkImage } from './ArtworkImage';

export function QueueDrawer() {
  const queueOpen = useUIStore((s) => s.queueOpen);
  const setQueueOpen = useUIStore((s) => s.setQueueOpen);

  const tracks = useLibraryStore((s) => s.tracks);
  const queue = usePlayerStore((s) => s.queue);
  const queueIndex = usePlayerStore((s) => s.queueIndex);
  const playQueue = usePlayerStore((s) => s.playQueue);
  const removeFromQueue = usePlayerStore((s) => s.removeFromQueue);
  const reorderQueue = usePlayerStore((s) => s.reorderQueue);
  const clearQueue = usePlayerStore((s) => s.clearQueue);

  if (!queueOpen) return null;

  const trackMap = new Map(tracks.map((t) => [t.id, t]));

  return (
    <aside className="fixed inset-y-0 right-0 z-40 flex w-80 max-w-[90vw] flex-col border-l border-zinc-800/80 bg-[#0e1117] shadow-2xl md:static md:shadow-none">
      <div className="flex items-center justify-between border-b border-zinc-800/70 px-4 py-3.5">
        <div>
          <h3 className="text-sm font-semibold text-zinc-100">Up Next Queue</h3>
          <p className="text-[11px] text-zinc-500">
            {queue.length} {queue.length === 1 ? 'track' : 'tracks'}
          </p>
        </div>
        <div className="flex items-center gap-1">
          {queue.length > 1 && (
            <button
              onClick={clearQueue}
              className="rounded-lg px-2 py-1 text-[11px] text-zinc-400 hover:bg-zinc-800 hover:text-rose-300 transition cursor-pointer"
            >
              Clear
            </button>
          )}
          <button
            onClick={() => setQueueOpen(false)}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 transition cursor-pointer"
            aria-label="Close queue"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {queue.length === 0 ? (
          <div className="flex h-48 items-center justify-center text-xs text-zinc-500">
            Your queue is empty.
          </div>
        ) : (
          queue.map((trackId, idx) => {
            const track = trackMap.get(trackId);
            if (!track) return null;
            const isCurrent = idx === queueIndex;

            return (
              <div
                key={`${trackId}_${idx}`}
                className={cn(
                  'group flex items-center gap-2.5 rounded-lg p-2 transition',
                  isCurrent ? 'bg-emerald-500/15' : 'hover:bg-zinc-800/70'
                )}
              >
                <button
                  onClick={() => void playQueue(queue, idx, false)}
                  className="relative shrink-0 cursor-pointer"
                  aria-label={`Play ${track.title}`}
                >
                  <ArtworkImage hash={track.artworkHash} alt={track.album} size="xs" />
                  {!isCurrent && (
                    <div className="absolute inset-0 hidden items-center justify-center rounded bg-black/60 group-hover:flex">
                      <Play className="w-3.5 h-3.5 text-white fill-white" />
                    </div>
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <div
                    className={cn(
                      'truncate text-xs font-medium',
                      isCurrent ? 'text-emerald-300' : 'text-zinc-100'
                    )}
                  >
                    {track.title}
                  </div>
                  <div className="truncate text-[11px] text-zinc-500">
                    {track.artist} • {formatTime(track.duration)}
                  </div>
                </div>

                <div className="hidden items-center gap-0.5 group-hover:flex shrink-0">
                  <button
                    onClick={() => reorderQueue(idx, idx - 1)}
                    disabled={idx === 0}
                    className="rounded p-1 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-100 disabled:opacity-25 cursor-pointer"
                    title="Move up"
                  >
                    <ArrowUp className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => reorderQueue(idx, idx + 1)}
                    disabled={idx === queue.length - 1}
                    className="rounded p-1 text-zinc-400 hover:bg-zinc-700 hover:text-zinc-100 disabled:opacity-25 cursor-pointer"
                    title="Move down"
                  >
                    <ArrowDown className="w-3 h-3" />
                  </button>
                  <button
                    onClick={() => removeFromQueue(idx)}
                    className="rounded p-1 text-zinc-400 hover:bg-rose-500/20 hover:text-rose-300 cursor-pointer"
                    title="Remove from queue"
                  >
                    <Trash2 className="w-3 h-3" />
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
