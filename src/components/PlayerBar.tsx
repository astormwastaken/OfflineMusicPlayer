import { useRef } from 'react';
import {
  AudioLines,
  Heart,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useLibraryStore } from '../store/libraryStore';
import { usePlayerStore } from '../store/playerStore';
import { useUIStore } from '../store/uiStore';
import { cn, formatTime } from '../utils';
import { ArtworkImage } from './ArtworkImage';

export function PlayerBar() {
  const tracks = useLibraryStore((s) => s.tracks);
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const updateSettings = useLibraryStore((s) => s.updateSettings);

  const currentTrackId = usePlayerStore((s) => s.currentTrackId);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const buffered = usePlayerStore((s) => s.buffered);
  const volume = usePlayerStore((s) => s.volume);
  const muted = usePlayerStore((s) => s.muted);
  const shuffle = usePlayerStore((s) => s.shuffle);
  const repeat = usePlayerStore((s) => s.repeat);
  const eqEnabled = usePlayerStore((s) => s.eqEnabled);

  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const next = usePlayerStore((s) => s.next);
  const previous = usePlayerStore((s) => s.previous);
  const seek = usePlayerStore((s) => s.seek);
  const setVolume = usePlayerStore((s) => s.setVolume);
  const toggleMute = usePlayerStore((s) => s.toggleMute);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);

  const queueOpen = useUIStore((s) => s.queueOpen);
  const visualizerOpen = useUIStore((s) => s.visualizerOpen);
  const toggleQueue = useUIStore((s) => s.toggleQueue);
  const toggleVisualizer = useUIStore((s) => s.toggleVisualizer);
  const setEqOpen = useUIStore((s) => s.setEqOpen);
  const setNowPlayingOpen = useUIStore((s) => s.setNowPlayingOpen);
  const settings = useLibraryStore((s) => s.settings);

  const currentTrack = currentTrackId ? tracks.find((t) => t.id === currentTrackId) : null;
  const swipeStartX = useRef<number | null>(null);
  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const bufferedPct = duration > 0 ? Math.min(100, (buffered / duration) * 100) : 0;
  const displayVol = muted ? 0 : volume;

  const handleToggleVisualizer = () => {
    const nextVal = !visualizerOpen;
    toggleVisualizer();
    void updateSettings({ visualizerEnabled: nextVal });
  };

  return (
    <footer
      onTouchStart={(e) => {
        if ((e.target as HTMLElement).closest('input[type="range"]')) return;
        swipeStartX.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (swipeStartX.current === null || window.innerWidth >= 768) return;
        const dx = e.changedTouches[0].clientX - swipeStartX.current;
        swipeStartX.current = null;
        if (dx < -55) {
          void next(false);
        } else if (dx > 55) {
          void previous();
        }
      }}
      className="relative z-20 border-t border-zinc-800/80 bg-[#0d1016]/95 backdrop-blur-xl px-3 md:px-5 py-2 md:py-2.5 shrink-0"
    >
      {/* Slim Top Progress Indicator on Mobile */}
      <div className="md:hidden absolute top-0 left-0 right-0 h-[2px] bg-zinc-800/80">
        <div
          className="h-full bg-emerald-400 transition-all duration-150"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.6fr)_minmax(0,1fr)] items-center gap-3 md:gap-4">
        {/* Track Info — tap on mobile to open Full-Screen Now Playing Sheet */}
        <div
          onClick={() => {
            if (currentTrack && window.innerWidth < 768) {
              setNowPlayingOpen(true);
            }
          }}
          className={cn(
            'flex items-center gap-3 min-w-0',
            currentTrack && 'cursor-pointer md:cursor-default active:opacity-80 md:active:opacity-100'
          )}
        >
          <ArtworkImage
            hash={currentTrack?.artworkHash}
            alt={currentTrack?.album ?? 'No track'}
            size="md"
          />
          <div className="min-w-0 flex-1">
            {currentTrack ? (
              <>
                <div className="truncate text-sm font-medium text-zinc-100 leading-tight">
                  {currentTrack.title}
                </div>
                <div className="truncate text-xs text-zinc-400 mt-0.5">
                  {currentTrack.artist}
                </div>
              </>
            ) : (
              <>
                <div className="truncate text-sm font-medium text-zinc-400 leading-tight">
                  No track playing
                </div>
                <div className="truncate text-xs text-zinc-600 mt-0.5">
                  Select a track to listen locally
                </div>
              </>
            )}
          </div>

          {currentTrack && (
            <button
              onClick={() => void toggleFavorite(currentTrack.id)}
              className={cn(
                'hidden sm:flex rounded-lg p-2 transition cursor-pointer',
                currentTrack.isFavorite
                  ? 'text-rose-400 hover:bg-rose-500/10'
                  : 'text-zinc-500 hover:bg-zinc-800 hover:text-zinc-200'
              )}
              title={currentTrack.isFavorite ? 'Remove favorite' : 'Favorite track'}
            >
              <Heart className={cn('w-4 h-4', currentTrack.isFavorite && 'fill-current')} />
            </button>
          )}
        </div>

        {/* Center Transport & Seek */}
        <div className="flex flex-col items-center gap-1">
          <div className="flex items-center gap-1.5 sm:gap-2.5">
            <button
              onClick={toggleShuffle}
              className={cn(
                'hidden sm:flex rounded-lg p-1.5 transition cursor-pointer',
                shuffle
                  ? 'text-emerald-400 bg-emerald-500/10'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
              )}
              title="Shuffle (S)"
            >
              <Shuffle className="w-4 h-4" />
            </button>

            <button
              onClick={() => void previous()}
              className="rounded-lg p-1.5 text-zinc-300 hover:bg-zinc-800 hover:text-white transition cursor-pointer"
              title="Previous"
            >
              <SkipBack className="w-4 h-4 fill-current" />
            </button>

            <button
              onClick={() => void togglePlayPause()}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-zinc-100 text-zinc-950 hover:bg-emerald-300 hover:scale-105 active:scale-95 transition shadow-md cursor-pointer"
              title="Play / Pause (Space)"
            >
              {isPlaying ? (
                <Pause className="w-4 h-4 fill-current" />
              ) : (
                <Play className="w-4 h-4 fill-current ml-0.5" />
              )}
            </button>

            <button
              onClick={() => void next(false)}
              className="rounded-lg p-1.5 text-zinc-300 hover:bg-zinc-800 hover:text-white transition cursor-pointer"
              title="Next"
            >
              <SkipForward className="w-4 h-4 fill-current" />
            </button>

            <button
              onClick={cycleRepeat}
              className={cn(
                'hidden sm:flex rounded-lg p-1.5 transition cursor-pointer',
                repeat !== 'off'
                  ? 'text-emerald-400 bg-emerald-500/10'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
              )}
              title={`Repeat: ${repeat} (R)`}
            >
              {repeat === 'one' ? (
                <Repeat1 className="w-4 h-4" />
              ) : (
                <Repeat className="w-4 h-4" />
              )}
            </button>
          </div>

          {/* Seek Bar */}
          <div className="hidden md:flex w-full max-w-lg items-center gap-2.5">
            <span className="w-9 text-right text-[11px] tabular-nums text-zinc-400">
              {formatTime(currentTime)}
            </span>
            <div className="relative flex-1 h-4 flex items-center">
              <div className="absolute inset-x-0 h-1 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-zinc-600/60"
                  style={{ width: `${bufferedPct}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-emerald-400"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={duration || 100}
                step={0.1}
                value={Math.min(currentTime, duration || 100)}
                onChange={(e) => seek(parseFloat(e.target.value))}
                className="sc-range relative z-10 w-full"
                aria-label="Seek position"
              />
            </div>
            <span className="w-9 text-[11px] tabular-nums text-zinc-400">
              {formatTime(duration)}
            </span>
          </div>
        </div>

        {/* Right Controls */}
        <div className="hidden md:flex items-center justify-end gap-1.5">
          {settings.webAudioEffects && (
            <button
              onClick={handleToggleVisualizer}
              className={cn(
                'rounded-lg p-1.5 transition cursor-pointer',
                visualizerOpen
                  ? 'text-emerald-400 bg-emerald-500/10'
                  : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
              )}
              title="Toggle visualizer"
            >
              <AudioLines className="w-4 h-4" />
            </button>
          )}

          <button
            onClick={() => setEqOpen(true)}
            className={cn(
              'rounded-lg p-1.5 transition cursor-pointer',
              eqEnabled
                ? 'text-emerald-400 bg-emerald-500/10'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
            )}
            title="Equalizer"
          >
            <SlidersHorizontal className="w-4 h-4" />
          </button>

          <button
            onClick={toggleQueue}
            className={cn(
              'rounded-lg p-1.5 transition cursor-pointer',
              queueOpen
                ? 'text-emerald-400 bg-emerald-500/10'
                : 'text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70'
            )}
            title="Toggle queue"
          >
            <ListMusic className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-1.5 ml-1 pl-2 border-l border-zinc-800">
            <button
              onClick={toggleMute}
              className="rounded-lg p-1.5 text-zinc-400 hover:text-zinc-100 hover:bg-zinc-800/70 transition cursor-pointer"
              title="Mute (M)"
            >
              {muted || volume === 0 ? (
                <VolumeX className="w-4 h-4 text-rose-400" />
              ) : (
                <Volume2 className="w-4 h-4" />
              )}
            </button>
            <div className="relative w-20 h-4 flex items-center">
              <div className="absolute inset-x-0 h-1 rounded-full bg-zinc-800 overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-zinc-200"
                  style={{ width: `${displayVol * 100}%` }}
                />
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={displayVol}
                onChange={(e) => setVolume(parseFloat(e.target.value))}
                className="sc-range relative z-10 w-full"
                aria-label="Volume"
              />
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
