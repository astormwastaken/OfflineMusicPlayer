import { Folder, Play } from 'lucide-react';
import { AlbumSummary, ArtistSummary, AlbumViewMode, GenreSummary } from '../types';
import { formatTime } from '../utils';
import { ArtworkImage } from './ArtworkImage';

interface AlbumGridProps {
  albums: AlbumSummary[];
  mode: AlbumViewMode;
  onSelect: (album: AlbumSummary) => void;
  onPlayAlbum: (album: AlbumSummary) => void;
}

export function AlbumGrid({ albums, mode, onSelect, onPlayAlbum }: AlbumGridProps) {
  if (albums.length === 0) {
    return (
      <div className="flex flex-1 items-center justify-center p-12 text-sm text-zinc-500">
        No albums found.
      </div>
    );
  }

  if (mode === 'list') {
    return (
      <div className="flex-1 overflow-y-auto px-4 md:px-6 py-3 space-y-1">
        {albums.map((album) => (
          <div
            key={album.key}
            onClick={() => onSelect(album)}
            className="group flex items-center gap-3.5 rounded-xl px-3 py-2 hover:bg-zinc-800/70 transition cursor-pointer"
          >
            <ArtworkImage hash={album.artworkHash} alt={album.name} size="md" variant="disc" />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium text-zinc-100">{album.name}</div>
              <div className="truncate text-xs text-zinc-400">
                {album.artist}
                {album.year ? ` • ${album.year}` : ''}
              </div>
            </div>
            <div className="hidden sm:block text-xs text-zinc-500 tabular-nums">
              {album.trackCount} {album.trackCount === 1 ? 'track' : 'tracks'} •{' '}
              {formatTime(album.totalDuration)}
            </div>
            <button
              onClick={(e) => {
                e.stopPropagation();
                onPlayAlbum(album);
              }}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-emerald-500 text-zinc-950 opacity-0 group-hover:opacity-100 hover:bg-emerald-400 transition cursor-pointer"
              title={`Play ${album.name}`}
            >
              <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
            </button>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 md:px-6 py-4">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6 gap-4">
        {albums.map((album) => (
          <div
            key={album.key}
            onClick={() => onSelect(album)}
            className="group flex flex-col rounded-xl bg-zinc-900/60 border border-zinc-800/70 p-3 hover:bg-zinc-800/70 hover:border-zinc-700/80 transition cursor-pointer"
          >
            <div className="relative mb-3">
              <ArtworkImage hash={album.artworkHash} alt={album.name} size="xl" variant="disc" />
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onPlayAlbum(album);
                }}
                className="absolute bottom-2 right-2 flex h-10 w-10 items-center justify-center rounded-full bg-emerald-500 text-zinc-950 shadow-xl opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 hover:bg-emerald-400 transition cursor-pointer"
                title={`Play ${album.name}`}
              >
                <Play className="w-4 h-4 fill-current ml-0.5" />
              </button>
            </div>
            <div className="truncate text-sm font-semibold text-zinc-100">{album.name}</div>
            <div className="truncate text-xs text-zinc-400 mt-0.5">{album.artist}</div>
            <div className="text-[11px] text-zinc-500 mt-1 tabular-nums">
              {album.year ? `${album.year} • ` : ''}
              {album.trackCount} {album.trackCount === 1 ? 'track' : 'tracks'}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

interface CollectionListProps {
  artists?: ArtistSummary[];
  genres?: GenreSummary[];
  folders?: Array<{ path: string; trackCount: number; totalDuration: number }>;
  onSelectArtist?: (name: string) => void;
  onSelectGenre?: (name: string) => void;
  onSelectFolder?: (path: string) => void;
}

export function CollectionGrid({
  artists,
  genres,
  folders,
  onSelectArtist,
  onSelectGenre,
  onSelectFolder,
}: CollectionListProps) {
  if (artists) {
    return (
      <div className="flex-1 overflow-y-auto px-4 md:px-6 py-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {artists.map((a) => (
            <button
              key={a.name}
              onClick={() => onSelectArtist?.(a.name)}
              className="flex items-center gap-3.5 rounded-xl border border-zinc-800/70 bg-zinc-900/60 p-3 text-left hover:bg-zinc-800/70 hover:border-zinc-700 transition cursor-pointer"
            >
              <ArtworkImage hash={a.artworkHash} alt={a.name} size="md" />
              <div className="min-w-0">
                <div className="truncate text-sm font-semibold text-zinc-100">{a.name}</div>
                <div className="text-xs text-zinc-400 mt-0.5 tabular-nums">
                  {a.albumCount} {a.albumCount === 1 ? 'album' : 'albums'} • {a.trackCount}{' '}
                  {a.trackCount === 1 ? 'track' : 'tracks'}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (genres) {
    return (
      <div className="flex-1 overflow-y-auto px-4 md:px-6 py-4">
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 gap-3">
          {genres.map((g) => (
            <button
              key={g.name}
              onClick={() => onSelectGenre?.(g.name)}
              className="flex flex-col rounded-xl border border-zinc-800/70 bg-gradient-to-br from-zinc-900 to-zinc-900/60 p-4 text-left hover:border-emerald-500/40 hover:bg-zinc-800/70 transition cursor-pointer"
            >
              <div className="truncate text-sm font-semibold text-zinc-100">{g.name}</div>
              <div className="text-xs text-zinc-400 mt-1 tabular-nums">
                {g.trackCount} {g.trackCount === 1 ? 'track' : 'tracks'} •{' '}
                {formatTime(g.totalDuration)}
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  if (folders) {
    return (
      <div className="flex-1 overflow-y-auto px-4 md:px-6 py-4">
        <div className="space-y-1.5">
          {folders.map((f) => (
            <button
              key={f.path}
              onClick={() => onSelectFolder?.(f.path)}
              className="w-full flex items-center justify-between gap-3 rounded-xl border border-zinc-800/60 bg-zinc-900/50 px-4 py-3 text-left hover:bg-zinc-800/70 transition cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <Folder className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="truncate text-sm font-medium text-zinc-100 font-mono">
                  {f.path}
                </span>
              </div>
              <div className="text-xs text-zinc-400 shrink-0 tabular-nums">
                {f.trackCount} {f.trackCount === 1 ? 'track' : 'tracks'} •{' '}
                {formatTime(f.totalDuration)}
              </div>
            </button>
          ))}
        </div>
      </div>
    );
  }

  return null;
}
