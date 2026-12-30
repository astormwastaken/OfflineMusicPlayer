import { useRef, useState } from 'react';
import {
  Clock,
  Disc3,
  FolderHeart,
  FolderPlus,
  Heart,
  ListMusic,
  Mic2,
  Music,
  Plus,
  RefreshCw,
  Settings,
  Tag,
  Trash2,
  X,
} from 'lucide-react';
import { isFileSystemAccessSupported } from '../services/fileSystem';
import { useLibraryStore } from '../store/libraryStore';
import { useUIStore } from '../store/uiStore';
import { NavView } from '../types';
import { cn } from '../utils';

interface SidebarProps {
  onOpenSettings?: () => void;
}

export function Sidebar({ onOpenSettings }: SidebarProps) {
  const activeView = useUIStore((s) => s.activeView);
  const selectedPlaylistId = useUIStore((s) => s.selectedPlaylistId);
  const sidebarOpen = useUIStore((s) => s.sidebarOpen);
  const setView = useUIStore((s) => s.setView);
  const openPlaylist = useUIStore((s) => s.openPlaylist);
  const setSidebarOpen = useUIStore((s) => s.setSidebarOpen);

  const tracks = useLibraryStore((s) => s.tracks);
  const folders = useLibraryStore((s) => s.folders);
  const playlists = useLibraryStore((s) => s.playlists);
  const isScanning = useLibraryStore((s) => s.isScanning);
  const addFolderWithPicker = useLibraryStore((s) => s.addFolderWithPicker);
  const addFolderFromInput = useLibraryStore((s) => s.addFolderFromInput);
  const rescanAllFolders = useLibraryStore((s) => s.rescanAllFolders);
  const createPlaylist = useLibraryStore((s) => s.createPlaylist);
  const deletePlaylist = useLibraryStore((s) => s.deletePlaylist);

  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const fallbackInputRef = useRef<HTMLInputElement | null>(null);

  const supportsFSA = isFileSystemAccessSupported();
  const favoriteCount = tracks.filter((t) => t.isFavorite).length;

  const navItems: Array<{ id: NavView; label: string; icon: typeof Music; badge?: number }> = [
    { id: 'tracks', label: 'Tracks', icon: Music, badge: tracks.length || undefined },
    { id: 'albums', label: 'Albums', icon: Disc3 },
    { id: 'artists', label: 'Artists', icon: Mic2 },
    { id: 'genres', label: 'Genres', icon: Tag },
    { id: 'folders', label: 'Folders', icon: FolderHeart, badge: folders.length || undefined },
  ];

  const handleAddFolder = () => {
    if (supportsFSA) {
      void addFolderWithPicker();
    } else {
      fallbackInputRef.current?.click();
    }
  };

  const handleCreatePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;
    const pl = await createPlaylist(newPlaylistName.trim());
    setNewPlaylistName('');
    setCreatingPlaylist(false);
    openPlaylist(pl.id);
  };

  return (
    <>
      {/* Hidden fallback input for browsers without showDirectoryPicker */}
      <input
        ref={fallbackInputRef}
        type="file"
        multiple
        accept="audio/*"
        webkitdirectory=""
        className="hidden"
        onChange={(e) => {
          if (e.target.files) {
            void addFolderFromInput(e.target.files);
          }
          e.target.value = '';
        }}
      />

      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/60 backdrop-blur-xs md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={cn(
          'fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-zinc-800/80 bg-[#0e1117] transition-transform duration-200 md:static md:translate-x-0',
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        )}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between px-4 py-4 border-b border-zinc-800/60">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-emerald-400 to-teal-600 text-zinc-950 shadow-sm">
              <Music className="h-4 w-4 stroke-[2.5]" />
            </div>
            <div>
              <div className="text-sm font-semibold tracking-tight text-zinc-100 leading-none">
                Soundcrate
              </div>
              <div className="text-[10px] text-emerald-400/90 mt-1 font-medium tracking-wide uppercase">
                Local-First Audio
              </div>
            </div>
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1 text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 md:hidden cursor-pointer"
            aria-label="Close sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Navigation */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
          {/* Library Section */}
          <div>
            <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Library
            </div>
            <nav className="space-y-0.5">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeView === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setView(item.id)}
                    className={cn(
                      'w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium transition cursor-pointer',
                      active
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-100'
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    {item.badge !== undefined && (
                      <span className="text-[11px] tabular-nums text-zinc-500">{item.badge}</span>
                    )}
                  </button>
                );
              })}
            </nav>
          </div>

          {/* Collections Section */}
          <div>
            <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
              Collections
            </div>
            <nav className="space-y-0.5">
              <button
                onClick={() => setView('favorites')}
                className={cn(
                  'w-full flex items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium transition cursor-pointer',
                  activeView === 'favorites'
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-100'
                )}
              >
                <span className="flex items-center gap-2.5">
                  <Heart className="w-4 h-4" />
                  Favorites
                </span>
                {favoriteCount > 0 && (
                  <span className="text-[11px] tabular-nums text-zinc-500">{favoriteCount}</span>
                )}
              </button>
              <button
                onClick={() => setView('recent')}
                className={cn(
                  'w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition cursor-pointer',
                  activeView === 'recent'
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-100'
                )}
              >
                <Clock className="w-4 h-4" />
                Recently Added
              </button>
            </nav>
          </div>

          {/* Playlists Section */}
          <div>
            <div className="flex items-center justify-between px-2.5 mb-1.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500">
                Playlists
              </span>
              <button
                onClick={() => setCreatingPlaylist((v) => !v)}
                className="rounded p-0.5 text-zinc-500 hover:bg-zinc-800 hover:text-zinc-100 transition cursor-pointer"
                title="New Playlist"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>

            {creatingPlaylist && (
              <form onSubmit={handleCreatePlaylist} className="mb-2 px-1">
                <input
                  autoFocus
                  type="text"
                  value={newPlaylistName}
                  onChange={(e) => setNewPlaylistName(e.target.value)}
                  placeholder="Playlist name..."
                  onKeyDown={(e) => {
                    if (e.key === 'Escape') {
                      setCreatingPlaylist(false);
                      setNewPlaylistName('');
                    }
                  }}
                  className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs text-zinc-100 placeholder-zinc-500 focus:border-emerald-500 focus:outline-none"
                />
              </form>
            )}

            <nav className="space-y-0.5">
              {playlists.length === 0 ? (
                <div className="px-2.5 py-1.5 text-xs text-zinc-600">No playlists yet</div>
              ) : (
                playlists.map((pl) => {
                  const active = activeView === 'playlist' && selectedPlaylistId === pl.id;
                  return (
                    <div
                      key={pl.id}
                      className={cn(
                        'group flex items-center justify-between rounded-lg px-2.5 py-1.5 text-sm transition',
                        active
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-100'
                      )}
                    >
                      <button
                        onClick={() => openPlaylist(pl.id)}
                        className="flex flex-1 items-center gap-2.5 min-w-0 text-left cursor-pointer"
                      >
                        <ListMusic className="w-4 h-4 shrink-0" />
                        <span className="truncate">{pl.name}</span>
                      </button>
                      <div className="flex items-center gap-1 shrink-0">
                        <span className="text-[11px] tabular-nums text-zinc-600 group-hover:hidden">
                          {pl.trackIds.length}
                        </span>
                        <button
                          onClick={() => void deletePlaylist(pl.id)}
                          className="hidden group-hover:flex rounded p-0.5 text-zinc-500 hover:text-rose-400 cursor-pointer"
                          title="Delete playlist"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </nav>
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="border-t border-zinc-800/70 p-3 space-y-1.5">
          <div className="flex gap-1.5">
            <button
              onClick={handleAddFolder}
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-zinc-800 px-2.5 py-2 text-xs font-medium text-zinc-100 hover:bg-zinc-700 transition cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5 text-emerald-400" />
              Add Folder
            </button>
            <button
              onClick={() => void rescanAllFolders()}
              disabled={isScanning || folders.length === 0}
              className="inline-flex items-center justify-center rounded-lg bg-zinc-800 px-2.5 py-2 text-xs text-zinc-300 hover:bg-zinc-700 disabled:opacity-40 disabled:cursor-not-allowed transition cursor-pointer"
              title="Rescan all folders"
            >
              <RefreshCw className={cn('w-3.5 h-3.5', isScanning && 'animate-spin')} />
            </button>
          </div>

          <button
            onClick={() => {
              setView('settings');
              onOpenSettings?.();
            }}
            className={cn(
              'w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-medium transition cursor-pointer',
              activeView === 'settings'
                ? 'bg-emerald-500/15 text-emerald-300'
                : 'text-zinc-400 hover:bg-zinc-800/70 hover:text-zinc-100'
            )}
          >
            <Settings className="w-3.5 h-3.5" />
            Settings & Folders
          </button>
        </div>
      </aside>
    </>
  );
}
