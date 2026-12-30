import { useRef, useState } from 'react';
import {
  AudioLines,
  ChevronDown,
  CloudOff,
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
  Trash2,
} from 'lucide-react';
import { useArtworkUrl } from '../hooks/useLibraryHooks';
import { useLibraryStore } from '../store/libraryStore';
import { usePlayerStore } from '../store/playerStore';
import { useUIStore } from '../store/uiStore';
import { cn, formatTime } from '../utils';
import { ArtworkImage } from './ArtworkImage';
import { Visualizer } from './Visualizer';

export function NowPlayingSheet() {
  const nowPlayingOpen = useUIStore((s) => s.nowPlayingOpen);
  const setNowPlayingOpen = useUIStore((s) => s.setNowPlayingOpen);
  const openQueueFromNowPlaying = useUIStore((s) => s.openQueueFromNowPlaying);
  const setEqOpen = useUIStore((s) => s.setEqOpen);
  const visualizerOpen = useUIStore((s) => s.visualizerOpen);
  const toggleVisualizer = useUIStore((s) => s.toggleVisualizer);

  const tracks = useLibraryStore((s) => s.tracks);
  const settings = useLibraryStore((s) => s.settings);
  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const deleteTrack = useLibraryStore((s) => s.deleteTrack);
  const updateSettings = useLibraryStore((s) => s.updateSettings);

  const currentTrackId = usePlayerStore((s) => s.currentTrackId);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const currentTime = usePlayerStore((s) => s.currentTime);
  const duration = usePlayerStore((s) => s.duration);
  const shuffle = usePlayerStore((s) => s.shuffle);
  const repeat = usePlayerStore((s) => s.repeat);
  const eqEnabled = usePlayerStore((s) => s.eqEnabled);

  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const next = usePlayerStore((s) => s.next);
  const previous = usePlayerStore((s) => s.previous);
  const seek = usePlayerStore((s) => s.seek);
  const toggleShuffle = usePlayerStore((s) => s.toggleShuffle);
  const cycleRepeat = usePlayerStore((s) => s.cycleRepeat);

  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const axisRef = useRef<'x' | 'y' | null>(null);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);

  const currentTrack = currentTrackId ? tracks.find((t) => t.id === currentTrackId) : null;
  const artUrl = useArtworkUrl(currentTrack?.artworkHash);

  if (!nowPlayingOpen || !currentTrack) return null;

  const progressPct = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  const handleTouchStart = (e: React.TouchEvent) => {
    if ((e.target as HTMLElement).closest('input[type="range"]')) return;
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
    axisRef.current = null;
    setIsDragging(true);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (!touchStartRef.current) return;
    const t = e.touches[0];
    const dx = t.clientX - touchStartRef.current.x;
    const dy = t.clientY - touchStartRef.current.y;

    if (!axisRef.current && (Math.abs(dx) > 8 || Math.abs(dy) > 8)) {
      axisRef.current = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }

    if (axisRef.current === 'x') {
      setDragOffset({ x: dx, y: 0 });
    } else if (axisRef.current === 'y' && dy > 0) {
      setDragOffset({ x: 0, y: dy });
    }
  };

  const handleTouchEnd = () => {
    if (!touchStartRef.current) return;
    const { x, y } = dragOffset;
    const axis = axisRef.current;

    touchStartRef.current = null;
    axisRef.current = null;
    setIsDragging(false);
    setDragOffset({ x: 0, y: 0 });

    if (axis === 'x') {
      if (x < -65) {
        void next(false);
      } else if (x > 65) {
        void previous();
      }
    } else if (axis === 'y' && y > 90) {
      setNowPlayingOpen(false);
    }
  };

  const sheetStyle =
    dragOffset.y > 0
      ? {
          transform: `translateY(${dragOffset.y}px)`,
          transition: isDragging ? 'none' : 'transform 0.25s cubic-bezier(0.22, 1, 0.36, 1)',
        }
      : {
          transition: isDragging ? 'none' : 'transform 0.25s cubic-bezier(0.22, 1, 0.36, 1)',
        };

  const artSwipeStyle = {
    transform: `translateX(${dragOffset.x * 0.65}px) rotate(${dragOffset.x * 0.025}deg) scale(${
      isPlaying ? 1 : 0.92
    })`,
    opacity: Math.max(0.55, 1 - Math.abs(dragOffset.x) / 360),
    transition: isDragging
      ? 'none'
      : 'transform 0.32s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.25s ease',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#090b10] animate-slide-up pt-safe pb-safe px-safe overflow-hidden"
      style={sheetStyle}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      {/* Ambient Blurred Background */}
      {artUrl ? (
        <div
          className="pointer-events-none absolute inset-0 opacity-30 blur-3xl scale-125 bg-center bg-cover transition-all duration-700"
          style={{ backgroundImage: `url(${artUrl})` }}
        />
      ) : (
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-emerald-950/40 via-[#090b10] to-[#090b10]" />
      )}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-[#090b10]/70 to-[#090b10]/95" />

      {/* Header */}
      <div className="relative z-10 flex items-center justify-between px-4 pt-3 pb-2 shrink-0">
        <button
          onClick={() => setNowPlayingOpen(false)}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-zinc-100 backdrop-blur-md active:scale-95 transition cursor-pointer"
          aria-label="Close now playing"
        >
          <ChevronDown className="w-6 h-6" />
        </button>
        <div className="text-center min-w-0 px-2">
          <div className="text-[10px] font-semibold uppercase tracking-widest text-zinc-400">
            Now Playing
          </div>
          <div className="truncate text-xs font-medium text-zinc-200 max-w-[55vw]">
            {currentTrack.album}
          </div>
        </div>
        <button
          onClick={openQueueFromNowPlaying}
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-zinc-100 backdrop-blur-md active:scale-95 transition cursor-pointer"
          aria-label="Open queue"
        >
          <ListMusic className="w-5 h-5" />
        </button>
      </div>

      {/* Swipeable Artwork */}
      <div className="relative z-10 flex flex-1 flex-col items-center justify-center px-6 py-4 min-h-0">
        <div
          style={artSwipeStyle}
          className={cn(
            'w-full max-w-[340px] rounded-2xl overflow-hidden',
            isPlaying ? 'shadow-2xl shadow-black/80' : 'shadow-lg shadow-black/50'
          )}
        >
          <ArtworkImage
            key={currentTrack.id}
            hash={currentTrack.artworkHash}
            alt={currentTrack.album}
            size="xl"
            variant="disc"
            className="rounded-2xl animate-scale-in"
          />
        </div>

        {/* Quality / Offline Badge + Swipe Hint */}
        <div className="mt-4 flex items-center gap-2 text-[11px] font-medium text-zinc-300/90">
          <span className="rounded-full bg-white/10 px-2.5 py-0.5 backdrop-blur-sm">
            {currentTrack.format}
            {currentTrack.bitrate ? ` • ${currentTrack.bitrate} kbps` : ''}
          </span>
          {currentTrack.hasOfflineBlob && (
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2.5 py-0.5 text-emerald-300">
              <CloudOff className="w-3 h-3" /> Offline
            </span>
          )}
        </div>
      </div>

      {/* Visualizer Strip (optional) */}
      {visualizerOpen && settings.webAudioEffects && (
        <div className="relative z-10 px-6 pb-2">
          <Visualizer compact />
        </div>
      )}

      {/* Title, Scrubber, Controls */}
      <div className="relative z-10 px-6 pb-6 pt-2 space-y-5 shrink-0 max-w-md w-full mx-auto">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 animate-fade-in-up" key={currentTrack.id}>
            <h2 className="truncate text-xl font-bold tracking-tight text-white">
              {currentTrack.title}
            </h2>
            <p className="truncate text-sm text-zinc-300 mt-0.5">{currentTrack.artist}</p>
          </div>
          <button
            onClick={() => void toggleFavorite(currentTrack.id)}
            className={cn(
              'flex h-11 w-11 shrink-0 items-center justify-center rounded-full transition active:scale-90 cursor-pointer',
              currentTrack.isFavorite
                ? 'bg-rose-500/20 text-rose-400'
                : 'bg-white/10 text-zinc-300'
            )}
            aria-label={currentTrack.isFavorite ? 'Remove favorite' : 'Add favorite'}
          >
            <Heart className={cn('w-5 h-5', currentTrack.isFavorite && 'fill-current')} />
          </button>
        </div>

        {/* Scrubber */}
        <div>
          <div className="relative flex items-center h-6">
            <div className="absolute inset-x-0 h-1.5 rounded-full bg-white/20 overflow-hidden">
              <div
                className="absolute inset-y-0 left-0 bg-emerald-400 transition-all duration-100"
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
              className="sc-range sc-range-lg relative z-10 w-full"
              aria-label="Seek track"
            />
          </div>
          <div className="flex justify-between text-xs tabular-nums text-zinc-400 mt-1">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Transport Controls */}
        <div className="flex items-center justify-between">
          <button
            onClick={toggleShuffle}
            className={cn(
              'flex h-11 w-11 items-center justify-center rounded-full transition active:scale-90 cursor-pointer',
              shuffle ? 'text-emerald-400 bg-emerald-500/15' : 'text-zinc-400'
            )}
            aria-label="Toggle shuffle"
          >
            <Shuffle className="w-5 h-5" />
          </button>

          <button
            onClick={() => void previous()}
            className="flex h-12 w-12 items-center justify-center rounded-full text-white active:scale-90 transition cursor-pointer"
            aria-label="Previous track"
          >
            <SkipBack className="w-7 h-7 fill-current" />
          </button>

          <button
            onClick={() => void togglePlayPause()}
            className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-zinc-950 shadow-xl active:scale-95 transition cursor-pointer"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? (
              <Pause className="w-7 h-7 fill-current" />
            ) : (
              <Play className="w-7 h-7 fill-current ml-0.5" />
            )}
          </button>

          <button
            onClick={() => void next(false)}
            className="flex h-12 w-12 items-center justify-center rounded-full text-white active:scale-90 transition cursor-pointer"
            aria-label="Next track"
          >
            <SkipForward className="w-7 h-7 fill-current" />
          </button>

          <button
            onClick={cycleRepeat}
            className={cn(
              'flex h-11 w-11 items-center justify-center rounded-full transition active:scale-90 cursor-pointer',
              repeat !== 'off' ? 'text-emerald-400 bg-emerald-500/15' : 'text-zinc-400'
            )}
            aria-label={`Repeat: ${repeat}`}
          >
            {repeat === 'one' ? (
              <Repeat1 className="w-5 h-5" />
            ) : (
              <Repeat className="w-5 h-5" />
            )}
          </button>
        </div>

        {/* Utility Row */}
        <div className="flex items-center justify-center gap-2.5 pt-1">
          <button
            onClick={() => setEqOpen(true)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition active:scale-95 cursor-pointer',
              eqEnabled ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-zinc-300'
            )}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            EQ
          </button>
          {settings.webAudioEffects && (
            <button
              onClick={() => {
                const nextVal = !visualizerOpen;
                toggleVisualizer();
                void updateSettings({ visualizerEnabled: nextVal });
              }}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-xs font-medium transition active:scale-95 cursor-pointer',
                visualizerOpen ? 'bg-emerald-500/20 text-emerald-300' : 'bg-white/10 text-zinc-300'
              )}
            >
              <AudioLines className="w-3.5 h-3.5" />
              Visualizer
            </button>
          )}
          <button
            onClick={() => {
              if (window.confirm(`Delete "${currentTrack.title}" from your library?`)) {
                void deleteTrack(currentTrack.id);
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-2 text-xs font-medium text-rose-300 active:scale-95 transition cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Delete
          </button>
        </div>
      </div>
    </div>
  );
}
