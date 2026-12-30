import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  LayoutGrid,
  List,
  Play,
  Plus,
  Search,
  Shuffle,
  X,
} from 'lucide-react';
import { AlbumGrid, CollectionGrid } from './components/AlbumGrid';
import { EmptyState } from './components/EmptyState';
import { EqModal } from './components/EqModal';
import { LibraryHubView } from './components/LibraryHubView';
import { MobileTabBar } from './components/MobileTabBar';
import { NowPlayingSheet } from './components/NowPlayingSheet';
import { PermissionBanner } from './components/PermissionBanner';
import { PlayerBar } from './components/PlayerBar';
import { QueueDrawer } from './components/QueueDrawer';
import { SettingsView } from './components/SettingsView';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/ToastContainer';
import { TrackList } from './components/TrackList';
import { Visualizer } from './components/Visualizer';
import { useDebouncedValue, useKeyboardShortcuts } from './hooks/useLibraryHooks';
import { useLibraryStore } from './store/libraryStore';
import { usePlayerStore } from './store/playerStore';
import { useUIStore } from './store/uiStore';
import { AlbumSummary, ArtistSummary, GenreSummary, SortField, TrackRecord } from './types';
import { cn, formatTime } from './utils';

function sortTracks(tracks: TrackRecord[], field: SortField, dir: 'asc' | 'desc'): TrackRecord[] {
  const mult = dir === 'asc' ? 1 : -1;
  return [...tracks].sort((a, b) => {
    switch (field) {
      case 'title':
        return a.title.localeCompare(b.title) * mult;
      case 'artist':
        return a.artist.localeCompare(b.artist) * mult;
      case 'album':
        return a.album.localeCompare(b.album) * mult;
      case 'duration':
        return (a.duration - b.duration) * mult;
      case 'year':
        return ((a.year ?? 0) - (b.year ?? 0)) * mult;
      case 'dateAdded':
        return (a.dateAdded - b.dateAdded) * mult;
      default:
        return 0;
    }
  });
}

export function App() {
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const quickImportRef = useRef<HTMLInputElement | null>(null);
  const [libraryHubOpen, setLibraryHubOpen] = useState(false);
  useKeyboardShortcuts(searchInputRef);

  const initialized = useLibraryStore((s) => s.initialized);
  const tracks = useLibraryStore((s) => s.tracks);
  const playlists = useLibraryStore((s) => s.playlists);
  const hydrate = useLibraryStore((s) => s.hydrate);
  const updateSettings = useLibraryStore((s) => s.updateSettings);
  const rescanAllFolders = useLibraryStore((s) => s.rescanAllFolders);
  const addFilesFromInput = useLibraryStore((s) => s.addFilesFromInput);
  const settings = useLibraryStore((s) => s.settings);

  const initEngine = usePlayerStore((s) => s.initEngine);
  const restoreSession = usePlayerStore((s) => s.restoreSession);
  const playQueue = usePlayerStore((s) => s.playQueue);

  const activeView = useUIStore((s) => s.activeView);
  const selectedPlaylistId = useUIStore((s) => s.selectedPlaylistId);
  const selectedAlbumKey = useUIStore((s) => s.selectedAlbumKey);
  const selectedArtistName = useUIStore((s) => s.selectedArtistName);
  const selectedGenreName = useUIStore((s) => s.selectedGenreName);
  const selectedFolderPath = useUIStore((s) => s.selectedFolderPath);
  const searchQuery = useUIStore((s) => s.searchQuery);
  const sortField = useUIStore((s) => s.sortField);
  const sortDirection = useUIStore((s) => s.sortDirection);
  const albumViewMode = useUIStore((s) => s.albumViewMode);
  const visualizerOpen = useUIStore((s) => s.visualizerOpen);

  const openAlbum = useUIStore((s) => s.openAlbum);
  const openArtist = useUIStore((s) => s.openArtist);
  const openGenre = useUIStore((s) => s.openGenre);
  const openFolderPath = useUIStore((s) => s.openFolderPath);
  const setSearchQuery = useUIStore((s) => s.setSearchQuery);
  const setSort = useUIStore((s) => s.setSort);
  const setAlbumViewMode = useUIStore((s) => s.setAlbumViewMode);
  const setView = useUIStore((s) => s.setView);

  // Close mobile Library Hub whenever active view changes via tab or playlist
  useEffect(() => {
    setLibraryHubOpen(false);
  }, [activeView, selectedPlaylistId]);

  const debouncedSearch = useDebouncedValue(searchQuery.trim().toLowerCase(), 150);

  // Hydrate IndexedDB + audio engine on mount
  useEffect(() => {
    initEngine();
    void (async () => {
      await hydrate();
      await restoreSession();
    })();
  }, [initEngine, hydrate, restoreSession]);

  // Optional auto-rescan on app focus
  useEffect(() => {
    const onFocus = () => {
      const lib = useLibraryStore.getState();
      if (lib.settings.autoRescanOnFocus && !lib.isScanning) {
        const hasGranted = lib.folderPermissions.some((p) => p.state === 'granted');
        if (hasGranted) {
          void rescanAllFolders();
        }
      }
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [rescanAllFolders]);

  // Instant debounced search across title, artist, album, filename
  const searchedTracks = useMemo(() => {
    if (!debouncedSearch) return tracks;
    return tracks.filter(
      (t) =>
        t.title.toLowerCase().includes(debouncedSearch) ||
        t.artist.toLowerCase().includes(debouncedSearch) ||
        t.album.toLowerCase().includes(debouncedSearch) ||
        t.fileName.toLowerCase().includes(debouncedSearch) ||
        t.genre.toLowerCase().includes(debouncedSearch)
    );
  }, [tracks, debouncedSearch]);

  const sortedTracks = useMemo(
    () => sortTracks(searchedTracks, sortField, sortDirection),
    [searchedTracks, sortField, sortDirection]
  );

  // Group Albums
  const albums = useMemo<AlbumSummary[]>(() => {
    const map = new Map<string, AlbumSummary>();
    for (const t of searchedTracks) {
      const key = `${t.albumArtist.toLowerCase()}__${t.album.toLowerCase()}`;
      let entry = map.get(key);
      if (!entry) {
        entry = {
          key,
          name: t.album,
          artist: t.albumArtist || t.artist,
          year: t.year,
          artworkHash: t.artworkHash,
          trackCount: 0,
          totalDuration: 0,
          tracks: [],
        };
        map.set(key, entry);
      }
      entry.tracks.push(t);
      entry.trackCount += 1;
      entry.totalDuration += t.duration;
      if (!entry.artworkHash && t.artworkHash) entry.artworkHash = t.artworkHash;
      if (!entry.year && t.year) entry.year = t.year;
    }
    return Array.from(map.values())
      .map((a) => ({
        ...a,
        tracks: [...a.tracks].sort((x, y) => {
          const discDiff = (x.discNumber ?? 1) - (y.discNumber ?? 1);
          if (discDiff !== 0) return discDiff;
          return (x.trackNumber ?? 999) - (y.trackNumber ?? 999);
        }),
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [searchedTracks]);

  // Group Artists
  const artists = useMemo<ArtistSummary[]>(() => {
    const map = new Map<string, ArtistSummary & { albumSet: Set<string> }>();
    for (const t of searchedTracks) {
      const key = t.artist;
      let entry = map.get(key);
      if (!entry) {
        entry = {
          name: key,
          albumCount: 0,
          trackCount: 0,
          totalDuration: 0,
          artworkHash: t.artworkHash,
          tracks: [],
          albumSet: new Set(),
        };
        map.set(key, entry);
      }
      entry.tracks.push(t);
      entry.trackCount += 1;
      entry.totalDuration += t.duration;
      entry.albumSet.add(t.album);
      if (!entry.artworkHash && t.artworkHash) entry.artworkHash = t.artworkHash;
    }
    return Array.from(map.values())
      .map(({ albumSet, ...rest }) => ({ ...rest, albumCount: albumSet.size }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [searchedTracks]);

  // Group Genres
  const genres = useMemo<GenreSummary[]>(() => {
    const map = new Map<string, GenreSummary>();
    for (const t of searchedTracks) {
      const key = t.genre || 'Unknown';
      let entry = map.get(key);
      if (!entry) {
        entry = {
          name: key,
          trackCount: 0,
          totalDuration: 0,
          artworkHash: t.artworkHash,
          tracks: [],
        };
        map.set(key, entry);
      }
      entry.tracks.push(t);
      entry.trackCount += 1;
      entry.totalDuration += t.duration;
    }
    return Array.from(map.values()).sort((a, b) => a.name.localeCompare(b.name));
  }, [searchedTracks]);

  // Group Folders
  const folderGroups = useMemo(() => {
    const map = new Map<string, { path: string; tracks: TrackRecord[]; totalDuration: number }>();
    for (const t of searchedTracks) {
      const key = t.folderPath || 'Root';
      let entry = map.get(key);
      if (!entry) {
        entry = { path: key, tracks: [], totalDuration: 0 };
        map.set(key, entry);
      }
      entry.tracks.push(t);
      entry.totalDuration += t.duration;
    }
    return Array.from(map.values())
      .map((g) => ({ path: g.path, trackCount: g.tracks.length, totalDuration: g.totalDuration, tracks: g.tracks }))
      .sort((a, b) => a.path.localeCompare(b.path));
  }, [searchedTracks]);

  const handleSort = (field: SortField) => {
    setSort(field);
    const next = useUIStore.getState();
    void updateSettings({ sortField: next.sortField, sortDirection: next.sortDirection });
  };

  const handleAlbumMode = (mode: 'grid' | 'list') => {
    setAlbumViewMode(mode);
    void updateSettings({ albumViewMode: mode });
  };

  // Compute current active tracks & header
  const activePlaylist =
    activeView === 'playlist' ? playlists.find((p) => p.id === selectedPlaylistId) : null;
  const activeAlbum =
    activeView === 'albums' && selectedAlbumKey
      ? albums.find((a) => a.key === selectedAlbumKey) ?? null
      : null;
  const activeArtist =
    activeView === 'artists' && selectedArtistName
      ? artists.find((a) => a.name === selectedArtistName) ?? null
      : null;
  const activeGenre =
    activeView === 'genres' && selectedGenreName
      ? genres.find((g) => g.name === selectedGenreName) ?? null
      : null;
  const activeFolderGroup =
    activeView === 'folders' && selectedFolderPath
      ? folderGroups.find((f) => f.path === selectedFolderPath) ?? null
      : null;

  let headerTitle = 'All Tracks';
  let headerSubtitle = `${sortedTracks.length} tracks`;
  let displayedTracks: TrackRecord[] | null = null;
  let onBack: (() => void) | null = null;

  if (activeView === 'tracks') {
    headerTitle = 'All Tracks';
    displayedTracks = sortedTracks;
    const totalDur = displayedTracks.reduce((s, t) => s + t.duration, 0);
    headerSubtitle = `${displayedTracks.length} tracks • ${formatTime(totalDur)}`;
  } else if (activeView === 'favorites') {
    headerTitle = 'Favorites';
    displayedTracks = sortedTracks.filter((t) => t.isFavorite);
    headerSubtitle = `${displayedTracks.length} favorited tracks`;
  } else if (activeView === 'recent') {
    headerTitle = 'Recently Added';
    displayedTracks = [...searchedTracks].sort((a, b) => b.dateAdded - a.dateAdded).slice(0, 150);
    headerSubtitle = `Latest ${displayedTracks.length} tracks`;
  } else if (activeView === 'playlist' && activePlaylist) {
    headerTitle = activePlaylist.name;
    const map = new Map(tracks.map((t) => [t.id, t]));
    displayedTracks = activePlaylist.trackIds
      .map((id) => map.get(id))
      .filter((t): t is TrackRecord => Boolean(t));
    if (debouncedSearch) {
      displayedTracks = displayedTracks.filter(
        (t) =>
          t.title.toLowerCase().includes(debouncedSearch) ||
          t.artist.toLowerCase().includes(debouncedSearch) ||
          t.album.toLowerCase().includes(debouncedSearch)
      );
    }
    headerSubtitle = `${displayedTracks.length} tracks`;
  } else if (activeView === 'albums') {
    if (activeAlbum) {
      headerTitle = activeAlbum.name;
      headerSubtitle = `${activeAlbum.artist}${activeAlbum.year ? ` • ${activeAlbum.year}` : ''} • ${activeAlbum.trackCount} tracks`;
      displayedTracks = activeAlbum.tracks;
      onBack = () => openAlbum(null);
    } else {
      headerTitle = 'Albums';
      headerSubtitle = `${albums.length} albums`;
    }
  } else if (activeView === 'artists') {
    if (activeArtist) {
      headerTitle = activeArtist.name;
      headerSubtitle = `${activeArtist.albumCount} albums • ${activeArtist.trackCount} tracks`;
      displayedTracks = sortTracks(activeArtist.tracks, sortField, sortDirection);
      onBack = () => openArtist(null);
    } else {
      headerTitle = 'Artists';
      headerSubtitle = `${artists.length} artists`;
    }
  } else if (activeView === 'genres') {
    if (activeGenre) {
      headerTitle = activeGenre.name;
      headerSubtitle = `${activeGenre.trackCount} tracks`;
      displayedTracks = sortTracks(activeGenre.tracks, sortField, sortDirection);
      onBack = () => openGenre(null);
    } else {
      headerTitle = 'Genres';
      headerSubtitle = `${genres.length} genres`;
    }
  } else if (activeView === 'folders') {
    if (activeFolderGroup) {
      headerTitle = activeFolderGroup.path;
      headerSubtitle = `${activeFolderGroup.trackCount} tracks`;
      displayedTracks = sortTracks(activeFolderGroup.tracks, sortField, sortDirection);
      onBack = () => openFolderPath(null);
    } else {
      headerTitle = 'Folders';
      headerSubtitle = `${folderGroups.length} folders`;
    }
  } else if (activeView === 'settings') {
    headerTitle = 'Settings & Folders';
    headerSubtitle = 'Local library storage, permissions & shortcuts';
  }

  return (
    <div className="flex h-[100dvh] w-full flex-col overflow-hidden bg-[#0b0d12] text-zinc-100">
      {/* Hidden quick multi-file picker for mobile "+" button */}
      <input
        ref={quickImportRef}
        type="file"
        multiple
        accept="audio/*,.mp3,.m4a,.flac,.wav,.aac,.ogg,.opus,.webm,.alac"
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void addFilesFromInput(e.target.files);
          e.target.value = '';
        }}
      />

      <div className="flex flex-1 min-h-0 overflow-hidden">
        <Sidebar />

        {/* Main Content Column */}
        <main className="flex flex-1 flex-col min-w-0 min-h-0 overflow-hidden bg-gradient-to-b from-[#10141d] via-[#0b0d12] to-[#0b0d12]">
          {/* Top Bar */}
          <header className="flex items-center justify-between gap-2.5 border-b border-zinc-800/70 px-4 md:px-6 pt-[calc(env(safe-area-inset-top,0px)+10px)] pb-2.5 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              {onBack && !libraryHubOpen && (
                <button
                  onClick={onBack}
                  className="rounded-xl p-2 text-zinc-300 hover:bg-zinc-800 hover:text-zinc-100 transition cursor-pointer"
                  aria-label="Go back"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
              )}

              <div className="min-w-0">
                <h1 className="truncate text-lg font-bold tracking-tight text-zinc-100 leading-tight">
                  {libraryHubOpen ? 'Library' : headerTitle}
                </h1>
                <p className="truncate text-[11px] text-zinc-500 mt-0.5">
                  {libraryHubOpen ? 'Playlists, favorites & folders' : headerSubtitle}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Instant Search (16px font on mobile prevents iOS Safari auto-zoom!) */}
              {activeView !== 'settings' && !libraryHubOpen && tracks.length > 0 && (
                <div className="relative w-36 sm:w-64">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-zinc-500" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search"
                    className="w-full rounded-xl border border-zinc-800 bg-zinc-900/90 pl-8 pr-7 py-1.5 text-base sm:text-xs text-zinc-100 placeholder-zinc-500 focus:border-emerald-500/60 focus:outline-none transition"
                  />
                  {searchQuery && (
                    <button
                      onClick={() => setSearchQuery('')}
                      className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-200 cursor-pointer"
                      aria-label="Clear search"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              )}

              {/* Quick Import Button on Mobile */}
              {!libraryHubOpen && activeView !== 'settings' && (
                <button
                  onClick={() => quickImportRef.current?.click()}
                  className="md:hidden flex h-9 w-9 items-center justify-center rounded-xl bg-zinc-800/90 text-emerald-400 active:scale-95 transition cursor-pointer"
                  aria-label="Import audio files"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}

              {/* Grid / List toggle for Albums */}
              {activeView === 'albums' && !activeAlbum && tracks.length > 0 && (
                <div className="flex rounded-lg border border-zinc-800 bg-zinc-900 p-0.5">
                  <button
                    onClick={() => handleAlbumMode('grid')}
                    className={cn(
                      'rounded-md p-1.5 transition cursor-pointer',
                      albumViewMode === 'grid'
                        ? 'bg-zinc-800 text-emerald-400'
                        : 'text-zinc-500 hover:text-zinc-200'
                    )}
                    title="Grid view"
                  >
                    <LayoutGrid className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleAlbumMode('list')}
                    className={cn(
                      'rounded-md p-1.5 transition cursor-pointer',
                      albumViewMode === 'list'
                        ? 'bg-zinc-800 text-emerald-400'
                        : 'text-zinc-500 hover:text-zinc-200'
                    )}
                    title="List view"
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              {/* Quick Play / Shuffle for Track Lists */}
              {displayedTracks && displayedTracks.length > 0 && (
                <div className="hidden sm:flex items-center gap-1.5">
                  <button
                    onClick={() => void playQueue(displayedTracks!.map((t) => t.id), 0, false)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-emerald-400 transition cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Play
                  </button>
                  <button
                    onClick={() => void playQueue(displayedTracks!.map((t) => t.id), 0, true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-800 px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-700 transition cursor-pointer"
                    title="Shuffle play"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </header>

          {/* Reconnect / Indexing Progress Banners */}
          <PermissionBanner />

          {/* Main Body */}
          {!initialized ? (
            <div className="flex flex-1 items-center justify-center text-sm text-zinc-500">
              Loading local library...
            </div>
          ) : libraryHubOpen ? (
            <LibraryHubView
              onNavigate={(view) => {
                setLibraryHubOpen(false);
                setView(view);
              }}
            />
          ) : activeView === 'settings' ? (
            <SettingsView />
          ) : tracks.length === 0 ? (
            <EmptyState />
          ) : displayedTracks !== null ? (
            <TrackList
              tracks={displayedTracks}
              sortField={sortField}
              sortDirection={sortDirection}
              onSort={activeView === 'playlist' || activeView === 'recent' ? undefined : handleSort}
              playlistId={activeView === 'playlist' ? selectedPlaylistId ?? undefined : undefined}
              emptyLabel={
                activeView === 'favorites'
                  ? 'No favorite tracks yet. Click the heart icon on any track.'
                  : activeView === 'playlist'
                  ? 'This playlist is empty. Use the ••• menu on any track to add songs.'
                  : 'No tracks match your search.'
              }
            />
          ) : activeView === 'albums' ? (
            <AlbumGrid
              albums={albums}
              mode={albumViewMode}
              onSelect={(album) => openAlbum(album.key)}
              onPlayAlbum={(album) => void playQueue(album.tracks.map((t) => t.id), 0, false)}
            />
          ) : activeView === 'artists' ? (
            <CollectionGrid artists={artists} onSelectArtist={(name) => openArtist(name)} />
          ) : activeView === 'genres' ? (
            <CollectionGrid genres={genres} onSelectGenre={(name) => openGenre(name)} />
          ) : activeView === 'folders' ? (
            <CollectionGrid
              folders={folderGroups}
              onSelectFolder={(path) => openFolderPath(path)}
            />
          ) : null}

          {/* Subtle Real-Time Visualizer (Desktop, when Web Audio enabled) */}
          {visualizerOpen && settings.webAudioEffects && (
            <div className="hidden md:block">
              <Visualizer compact />
            </div>
          )}
        </main>

        {/* Up Next Queue Drawer */}
        <QueueDrawer />
      </div>

      {/* Persistent Player Bar (Mini-player on mobile, full bar on desktop) */}
      <PlayerBar />

      {/* Mobile Bottom Tab Bar */}
      <MobileTabBar
        libraryHubActive={libraryHubOpen}
        onOpenLibraryHub={() => setLibraryHubOpen(true)}
      />

      {/* Full-Screen Now Playing Sheet (Mobile) */}
      <NowPlayingSheet />

      {/* Equalizer Modal */}
      <EqModal />

      {/* Toast Notifications */}
      <ToastContainer />
    </div>
  );
}

export default App;
