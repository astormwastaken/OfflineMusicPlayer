import { useRef, useState } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  ArrowDown,
  ArrowUp,
  Heart,
  ListEnd,
  ListPlus,
  MoreHorizontal,
  Play,
  Trash2,
} from 'lucide-react';
import { useLibraryStore } from '../store/libraryStore';
import { usePlayerStore } from '../store/playerStore';
import { SortField, TrackRecord } from '../types';
import { cn, formatTime } from '../utils';
import { ArtworkImage } from './ArtworkImage';

interface TrackListProps {
  tracks: TrackRecord[];
  sortField?: SortField;
  sortDirection?: 'asc' | 'desc';
  onSort?: (field: SortField) => void;
  playlistId?: string;
  customReorderEnabled?: boolean;
  emptyLabel?: string;
}

export function TrackList({
  tracks,
  sortField,
  sortDirection,
  onSort,
  playlistId,
  customReorderEnabled = false,
  emptyLabel = 'No tracks match your filter.',
}: TrackListProps) {
  const parentRef = useRef<HTMLDivElement | null>(null);
  const [menuTrack, setMenuTrack] = useState<TrackRecord | null>(null);

  const currentTrackId = usePlayerStore((s) => s.currentTrackId);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const playTrackById = usePlayerStore((s) => s.playTrackById);
  const togglePlayPause = usePlayerStore((s) => s.togglePlayPause);
  const addToQueueNext = usePlayerStore((s) => s.addToQueueNext);
  const addToQueueEnd = usePlayerStore((s) => s.addToQueueEnd);

  const toggleFavorite = useLibraryStore((s) => s.toggleFavorite);
  const deleteTrack = useLibraryStore((s) => s.deleteTrack);
  const playlists = useLibraryStore((s) => s.playlists);
  const addTrackToPlaylist = useLibraryStore((s) => s.addTrackToPlaylist);
  const removeTrackFromPlaylist = useLibraryStore((s) => s.removeTrackFromPlaylist);
  const moveTrackInPlaylist = useLibraryStore((s) => s.moveTrackInPlaylist);
  const moveTrackInCustomOrder = useLibraryStore((s) => s.moveTrackInCustomOrder);

  const showReorderButtons = customReorderEnabled || Boolean(playlistId);

  const rowVirtualizer = useVirtualizer({
    count: tracks.length,
    getScrollElement: () => parentRef.current,
    estimateSize: () => 56,
    overscan: 12,
  });

  const contextQueueIds = tracks.map((t) => t.id);

  const renderSortIcon = (field: SortField) => {
    if (sortField !== field) return null;
    return sortDirection === 'asc' ? (
      <ArrowUp className="w-3 h-3 inline ml-1 text-emerald-400" />
    ) : (
      <ArrowDown className="w-3 h-3 inline ml-1 text-emerald-400" />
    );
  };

  if (tracks.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-12 text-sm text-zinc-500">
        {emptyLabel}
      </div>
    );
  }

  return (
    <div className="flex flex-1 flex-col min-h-0">
      {/* Header Row (Desktop) */}
      <div className="hidden md:grid grid-cols-[44px_minmax(0,2.2fr)_minmax(0,1.4fr)_minmax(0,1.3fr)_76px_72px] items-center gap-3 border-b border-zinc-800/70 px-6 py-2 text-[11px] font-medium uppercase tracking-wider text-zinc-500 shrink-0">
        <span className="text-center">#</span>
        <button
          onClick={() => onSort?.('title')}
          className={cn(
            'text-left hover:text-zinc-200 transition truncate',
            onSort ? 'cursor-pointer' : 'cursor-default'
          )}
        >
          Title {renderSortIcon('title')}
        </button>
        <button
          onClick={() => onSort?.('artist')}
          className={cn(
            'hidden sm:block text-left hover:text-zinc-200 transition truncate',
            onSort ? 'cursor-pointer' : 'cursor-default'
          )}
        >
          Artist {renderSortIcon('artist')}
        </button>
        <button
          onClick={() => onSort?.('album')}
          className={cn(
            'hidden lg:block text-left hover:text-zinc-200 transition truncate',
            onSort ? 'cursor-pointer' : 'cursor-default'
          )}
        >
          Album {renderSortIcon('album')}
        </button>
        <button
          onClick={() => onSort?.('duration')}
          className={cn(
            'text-right hover:text-zinc-200 transition',
            onSort ? 'cursor-pointer' : 'cursor-default'
          )}
        >
          Time {renderSortIcon('duration')}
        </button>
        <span className="text-right pr-1">Actions</span>
      </div>

      {/* Virtualized Rows */}
      <div
        ref={parentRef}
        className="flex-1 overflow-y-auto scroll-touch px-2 md:px-4"
        onScroll={() => {
          if (menuTrack) setMenuTrack(null);
        }}
      >
        <div
          style={{
            height: `${rowVirtualizer.getTotalSize()}px`,
            width: '100%',
            position: 'relative',
          }}
        >
          {rowVirtualizer.getVirtualItems().map((virtualRow) => {
            const track = tracks[virtualRow.index];
            const isActive = track.id === currentTrackId;

            return (
              <div
                key={`${track.id}_${virtualRow.index}`}
                style={{
                  position: 'absolute',
                  top: 0,
                  left: 0,
                  width: '100%',
                  height: `${virtualRow.size}px`,
                  transform: `translateY(${virtualRow.start}px)`,
                }}
                onClick={(e) => {
                  // Single-tap plays immediately on mobile/touch viewports
                  if (
                    window.innerWidth < 768 &&
                    !(e.target as HTMLElement).closest('button')
                  ) {
                    if (isActive) {
                      void togglePlayPause();
                    } else {
                      void playTrackById(track.id, contextQueueIds);
                    }
                  }
                }}
                onDoubleClick={() => void playTrackById(track.id, contextQueueIds)}
                className={cn(
                  'group grid grid-cols-[minmax(0,1fr)_auto] md:grid-cols-[44px_minmax(0,2.2fr)_minmax(0,1.4fr)_minmax(0,1.3fr)_76px_72px] items-center gap-2.5 md:gap-3 rounded-xl md:rounded-lg px-2.5 md:px-2 transition',
                  isActive
                    ? 'bg-emerald-500/12 text-emerald-100'
                    : 'hover:bg-zinc-800/60 active:bg-zinc-800/80 text-zinc-200'
                )}
              >
                {/* Index / Play button (desktop) */}
                <button
                  onClick={() => {
                    if (isActive) {
                      void togglePlayPause();
                    } else {
                      void playTrackById(track.id, contextQueueIds);
                    }
                  }}
                  className="hidden md:flex h-8 w-8 mx-auto items-center justify-center rounded-md text-xs text-zinc-500 hover:text-zinc-100 cursor-pointer"
                  aria-label={isActive && isPlaying ? 'Pause' : `Play ${track.title}`}
                >
                  {isActive && isPlaying ? (
                    <span className="flex items-end gap-[2px] h-3.5" aria-hidden="true">
                      <span className="eq-bar w-[2.5px] rounded-full bg-emerald-400" />
                      <span className="eq-bar eq-bar-2 w-[2.5px] rounded-full bg-emerald-400" />
                      <span className="eq-bar eq-bar-3 w-[2.5px] rounded-full bg-emerald-400" />
                    </span>
                  ) : isActive ? (
                    <Play className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
                  ) : (
                    <>
                      <span className="tabular-nums group-hover:hidden">
                        {virtualRow.index + 1}
                      </span>
                      <Play className="hidden w-3.5 h-3.5 fill-current group-hover:block text-zinc-100" />
                    </>
                  )}
                </button>

                {/* Title + Cover */}
                <div className="flex items-center gap-3 min-w-0">
                  <ArtworkImage hash={track.artworkHash} alt={track.album} size="xs" />
                  <div className="min-w-0">
                    <div
                      className={cn(
                        'truncate text-sm font-medium',
                        isActive ? 'text-emerald-300' : 'text-zinc-100'
                      )}
                    >
                      {track.title}
                    </div>
                    <div className="flex items-center gap-1.5 text-[11px] text-zinc-500 truncate">
                      <span className="sm:hidden truncate">{track.artist}</span>
                      <span className="hidden sm:inline rounded bg-zinc-800/80 px-1 py-px text-[9px] font-semibold uppercase tracking-wide text-zinc-400">
                        {track.format}
                      </span>
                      {track.bitrate && (
                        <span className="hidden sm:inline tabular-nums">{track.bitrate}k</span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Artist */}
                <div className="hidden sm:block truncate text-xs text-zinc-400">
                  {track.artist}
                </div>

                {/* Album */}
                <div className="hidden lg:block truncate text-xs text-zinc-400">
                  {track.album}
                </div>

                {/* Duration (desktop) */}
                <div className="hidden md:block text-right text-xs tabular-nums text-zinc-400">
                  {track.duration > 0 ? formatTime(track.duration) : '--:--'}
                </div>

                {/* Actions */}
                <div className="relative flex items-center justify-end gap-0.5">
                  {showReorderButtons && (
                    <div className="flex items-center gap-0.5 mr-0.5">
                      <button
                        onClick={() => {
                          if (playlistId) {
                            void moveTrackInPlaylist(
                              playlistId,
                              virtualRow.index,
                              virtualRow.index - 1
                            );
                          } else {
                            void moveTrackInCustomOrder(
                              contextQueueIds,
                              virtualRow.index,
                              virtualRow.index - 1
                            );
                          }
                        }}
                        disabled={virtualRow.index === 0}
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-700/70 hover:text-zinc-100 disabled:opacity-25 cursor-pointer"
                        aria-label="Move up"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        onClick={() => {
                          if (playlistId) {
                            void moveTrackInPlaylist(
                              playlistId,
                              virtualRow.index,
                              virtualRow.index + 1
                            );
                          } else {
                            void moveTrackInCustomOrder(
                              contextQueueIds,
                              virtualRow.index,
                              virtualRow.index + 1
                            );
                          }
                        }}
                        disabled={virtualRow.index === tracks.length - 1}
                        className="rounded-lg p-1.5 text-zinc-400 hover:bg-zinc-700/70 hover:text-zinc-100 disabled:opacity-25 cursor-pointer"
                        aria-label="Move down"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}

                  <button
                    onClick={() => void toggleFavorite(track.id)}
                    className={cn(
                      'rounded p-1.5 transition cursor-pointer',
                      track.isFavorite
                        ? 'text-rose-400'
                        : 'text-zinc-500 opacity-0 group-hover:opacity-100 hover:text-zinc-200',
                      showReorderButtons && 'hidden sm:inline-flex'
                    )}
                    title={track.isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                  >
                    <Heart className={cn('w-3.5 h-3.5', track.isFavorite && 'fill-current')} />
                  </button>

                  <button
                    onClick={() => setMenuTrack(menuTrack?.id === track.id ? null : track)}
                    className="rounded-lg p-2 text-zinc-400 hover:bg-zinc-700/70 hover:text-zinc-100 active:scale-95 transition cursor-pointer"
                    title="More actions"
                    aria-label={`More actions for ${track.title}`}
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Track Actions Sheet / Menu (rendered outside virtualized rows to avoid stacking issues) */}
      {menuTrack && (
        <div
          className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-black/65 backdrop-blur-xs p-0 md:p-4"
          onClick={() => setMenuTrack(null)}
        >
          <div
            className="w-full md:max-w-xs rounded-t-3xl md:rounded-2xl border border-zinc-700/80 bg-[#141822] shadow-2xl overflow-hidden animate-slide-up md:animate-scale-in pb-[calc(env(safe-area-inset-bottom,0px)+8px)] md:pb-2"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Track Header */}
            <div className="flex items-center gap-3 border-b border-zinc-800 px-4 py-3.5">
              <ArtworkImage hash={menuTrack.artworkHash} alt={menuTrack.album} size="sm" />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold text-zinc-100">
                  {menuTrack.title}
                </div>
                <div className="truncate text-xs text-zinc-400">
                  {menuTrack.artist} • {menuTrack.album}
                </div>
              </div>
            </div>

            <div className="p-2 space-y-0.5 text-sm md:text-xs">
              <button
                onClick={() => {
                  addToQueueNext(menuTrack.id);
                  setMenuTrack(null);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 md:py-2.5 text-zinc-100 hover:bg-zinc-800 active:bg-zinc-800 transition cursor-pointer"
              >
                <ListPlus className="w-4 h-4 text-emerald-400 shrink-0" />
                Play Next
              </button>

              <button
                onClick={() => {
                  addToQueueEnd(menuTrack.id);
                  setMenuTrack(null);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 md:py-2.5 text-zinc-100 hover:bg-zinc-800 active:bg-zinc-800 transition cursor-pointer"
              >
                <ListEnd className="w-4 h-4 text-zinc-400 shrink-0" />
                Add to Queue
              </button>

              <button
                onClick={() => {
                  void toggleFavorite(menuTrack.id);
                  setMenuTrack(null);
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 md:py-2.5 text-zinc-100 hover:bg-zinc-800 active:bg-zinc-800 transition cursor-pointer"
              >
                <Heart
                  className={cn(
                    'w-4 h-4 shrink-0',
                    menuTrack.isFavorite ? 'text-rose-400 fill-rose-400' : 'text-zinc-400'
                  )}
                />
                {menuTrack.isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
              </button>

              {playlists.length > 0 && (
                <>
                  <div className="my-1.5 border-t border-zinc-800" />
                  <div className="px-3 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                    Add to Playlist
                  </div>
                  <div className="max-h-36 overflow-y-auto scroll-touch space-y-0.5">
                    {playlists.map((pl) => (
                      <button
                        key={pl.id}
                        onClick={() => {
                          void addTrackToPlaylist(pl.id, menuTrack.id);
                          setMenuTrack(null);
                        }}
                        className="flex w-full items-center gap-3 rounded-xl px-3 py-2.5 md:py-2 text-zinc-200 hover:bg-zinc-800 active:bg-zinc-800 truncate cursor-pointer"
                      >
                        <span className="truncate">{pl.name}</span>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {playlistId && (
                <>
                  <div className="my-1.5 border-t border-zinc-800" />
                  <button
                    onClick={() => {
                      void removeTrackFromPlaylist(playlistId, menuTrack.id);
                      setMenuTrack(null);
                    }}
                    className="flex w-full items-center gap-3 rounded-xl px-3 py-3 md:py-2.5 text-amber-300 hover:bg-amber-500/10 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4 shrink-0" />
                    Remove from Playlist
                  </button>
                </>
              )}

              <div className="my-1.5 border-t border-zinc-800" />
              <button
                onClick={() => {
                  const target = menuTrack;
                  setMenuTrack(null);
                  if (window.confirm(`Delete "${target.title}" from your library?`)) {
                    void deleteTrack(target.id);
                  }
                }}
                className="flex w-full items-center gap-3 rounded-xl px-3 py-3 md:py-2.5 text-rose-300 hover:bg-rose-500/15 active:bg-rose-500/20 cursor-pointer"
              >
                <Trash2 className="w-4 h-4 shrink-0" />
                Delete Track
              </button>

              <button
                onClick={() => setMenuTrack(null)}
                className="md:hidden mt-1 w-full rounded-xl bg-zinc-800/90 py-3 text-center text-sm font-semibold text-zinc-200 active:bg-zinc-700 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
