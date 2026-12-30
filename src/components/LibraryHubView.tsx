import { useState } from 'react';
import {
  ChevronRight,
  Clock,
  FolderHeart,
  Heart,
  ListMusic,
  Plus,
  Tag,
  Trash2,
} from 'lucide-react';
import { useLibraryStore } from '../store/libraryStore';
import { useUIStore } from '../store/uiStore';
import { NavView } from '../types';

interface LibraryHubViewProps {
  onNavigate: (view: NavView) => void;
}

export function LibraryHubView({ onNavigate }: LibraryHubViewProps) {
  const tracks = useLibraryStore((s) => s.tracks);
  const playlists = useLibraryStore((s) => s.playlists);
  const folders = useLibraryStore((s) => s.folders);
  const createPlaylist = useLibraryStore((s) => s.createPlaylist);
  const deletePlaylist = useLibraryStore((s) => s.deletePlaylist);
  const openPlaylist = useUIStore((s) => s.openPlaylist);

  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');

  const favCount = tracks.filter((t) => t.isFavorite).length;

  const quickLinks: Array<{
    id: NavView;
    label: string;
    subtitle: string;
    icon: typeof Heart;
    accent: string;
  }> = [
    {
      id: 'favorites',
      label: 'Favorites',
      subtitle: `${favCount} tracks`,
      icon: Heart,
      accent: 'text-rose-400 bg-rose-500/15',
    },
    {
      id: 'recent',
      label: 'Recently Added',
      subtitle: 'Latest imports',
      icon: Clock,
      accent: 'text-sky-400 bg-sky-500/15',
    },
    {
      id: 'genres',
      label: 'Genres',
      subtitle: 'Browse by style',
      icon: Tag,
      accent: 'text-amber-400 bg-amber-500/15',
    },
    {
      id: 'folders',
      label: 'Folders',
      subtitle: `${folders.length} sources`,
      icon: FolderHeart,
      accent: 'text-emerald-400 bg-emerald-500/15',
    },
  ];

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    const pl = await createPlaylist(name.trim());
    setName('');
    setCreating(false);
    openPlaylist(pl.id);
  };

  return (
    <div className="flex-1 overflow-y-auto scroll-touch px-4 py-4 space-y-6">
      {/* Quick Collections */}
      <div className="space-y-2">
        {quickLinks.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              onClick={() => onNavigate(item.id)}
              className="w-full flex items-center justify-between gap-3 rounded-2xl border border-zinc-800/70 bg-zinc-900/60 px-4 py-3.5 text-left active:scale-[0.99] transition cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-xl shrink-0 ${item.accent}`}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-zinc-100">{item.label}</div>
                  <div className="text-xs text-zinc-500">{item.subtitle}</div>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-zinc-600 shrink-0" />
            </button>
          );
        })}
      </div>

      {/* Playlists */}
      <section className="space-y-3">
        <div className="flex items-center justify-between px-1">
          <h2 className="text-sm font-semibold text-zinc-100">Playlists</h2>
          <button
            onClick={() => setCreating((v) => !v)}
            className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-300 active:scale-95 transition cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            New
          </button>
        </div>

        {creating && (
          <form onSubmit={handleCreate} className="flex gap-2">
            <input
              autoFocus
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Playlist name..."
              className="flex-1 rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 text-base text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-zinc-950 cursor-pointer"
            >
              Add
            </button>
          </form>
        )}

        <div className="space-y-2">
          {playlists.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-zinc-800 p-6 text-center text-xs text-zinc-500">
              No playlists yet. Tap <strong>New</strong> to create one.
            </div>
          ) : (
            playlists.map((pl) => (
              <div
                key={pl.id}
                className="flex items-center justify-between rounded-2xl border border-zinc-800/70 bg-zinc-900/60 px-4 py-3"
              >
                <button
                  onClick={() => openPlaylist(pl.id)}
                  className="flex flex-1 items-center gap-3 min-w-0 text-left cursor-pointer"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-zinc-800 text-zinc-300 shrink-0">
                    <ListMusic className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-zinc-100">{pl.name}</div>
                    <div className="text-xs text-zinc-500">
                      {pl.trackIds.length} {pl.trackIds.length === 1 ? 'track' : 'tracks'}
                    </div>
                  </div>
                </button>
                <button
                  onClick={() => void deletePlaylist(pl.id)}
                  className="rounded-lg p-2 text-zinc-500 hover:text-rose-400 cursor-pointer"
                  aria-label="Delete playlist"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
