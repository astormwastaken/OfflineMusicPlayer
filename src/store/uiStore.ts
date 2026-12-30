import { create } from 'zustand';
import { AlbumViewMode, NavView, SortDirection, SortField } from '../types';
import { DEFAULT_SETTINGS } from '../db';

export interface ToastMessage {
  id: string;
  text: string;
  type: 'info' | 'success' | 'error';
}

interface UIState {
  activeView: NavView;
  selectedPlaylistId: string | null;
  selectedAlbumKey: string | null;
  selectedArtistName: string | null;
  selectedGenreName: string | null;
  selectedFolderPath: string | null;
  searchQuery: string;
  sortField: SortField;
  sortDirection: SortDirection;
  albumViewMode: AlbumViewMode;
  queueOpen: boolean;
  queueReturnToNowPlaying: boolean;
  visualizerOpen: boolean;
  eqOpen: boolean;
  nowPlayingOpen: boolean;
  sidebarOpen: boolean;
  toasts: ToastMessage[];

  setView: (view: NavView) => void;
  openPlaylist: (id: string) => void;
  openAlbum: (key: string | null) => void;
  openArtist: (name: string | null) => void;
  openGenre: (name: string | null) => void;
  openFolderPath: (path: string | null) => void;
  setSearchQuery: (q: string) => void;
  setSort: (field: SortField, direction?: SortDirection) => void;
  setAlbumViewMode: (mode: AlbumViewMode) => void;
  setQueueOpen: (open: boolean) => void;
  openQueueFromNowPlaying: () => void;
  closeQueue: () => void;
  toggleQueue: () => void;
  setVisualizerOpen: (open: boolean) => void;
  toggleVisualizer: () => void;
  setEqOpen: (open: boolean) => void;
  setNowPlayingOpen: (open: boolean) => void;
  setSidebarOpen: (open: boolean) => void;
  pushToast: (text: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
}

export const useUIStore = create<UIState>((set, get) => ({
  activeView: 'tracks',
  selectedPlaylistId: null,
  selectedAlbumKey: null,
  selectedArtistName: null,
  selectedGenreName: null,
  selectedFolderPath: null,
  searchQuery: '',
  sortField: DEFAULT_SETTINGS.sortField,
  sortDirection: DEFAULT_SETTINGS.sortDirection,
  albumViewMode: DEFAULT_SETTINGS.albumViewMode,
  queueOpen: false,
  queueReturnToNowPlaying: false,
  visualizerOpen: DEFAULT_SETTINGS.visualizerEnabled,
  eqOpen: false,
  nowPlayingOpen: false,
  sidebarOpen: false,
  toasts: [],

  setView: (view) =>
    set({
      activeView: view,
      selectedAlbumKey: null,
      selectedArtistName: null,
      selectedGenreName: null,
      selectedFolderPath: null,
      sidebarOpen: false,
    }),

  openPlaylist: (id) =>
    set({
      activeView: 'playlist',
      selectedPlaylistId: id,
      selectedAlbumKey: null,
      selectedArtistName: null,
      selectedGenreName: null,
      selectedFolderPath: null,
      sidebarOpen: false,
    }),

  openAlbum: (key) => set({ selectedAlbumKey: key }),
  openArtist: (name) => set({ selectedArtistName: name }),
  openGenre: (name) => set({ selectedGenreName: name }),
  openFolderPath: (path) => set({ selectedFolderPath: path }),
  setSearchQuery: (q) => set({ searchQuery: q }),

  setSort: (field, direction) => {
    const prevField = get().sortField;
    const prevDir = get().sortDirection;
    const nextDir: SortDirection =
      direction ?? (prevField === field ? (prevDir === 'asc' ? 'desc' : 'asc') : 'asc');
    set({ sortField: field, sortDirection: nextDir });
  },

  setAlbumViewMode: (mode) => set({ albumViewMode: mode }),
  setQueueOpen: (open) => set({ queueOpen: open, queueReturnToNowPlaying: false }),
  openQueueFromNowPlaying: () =>
    set({ nowPlayingOpen: false, queueOpen: true, queueReturnToNowPlaying: true }),
  closeQueue: () => {
    const returnToNP = get().queueReturnToNowPlaying;
    set({
      queueOpen: false,
      queueReturnToNowPlaying: false,
      ...(returnToNP ? { nowPlayingOpen: true } : {}),
    });
  },
  toggleQueue: () => set((s) => ({ queueOpen: !s.queueOpen, queueReturnToNowPlaying: false })),
  setVisualizerOpen: (open) => set({ visualizerOpen: open }),
  toggleVisualizer: () => set((s) => ({ visualizerOpen: !s.visualizerOpen })),
  setEqOpen: (open) => set({ eqOpen: open }),
  setNowPlayingOpen: (open) => set({ nowPlayingOpen: open }),
  setSidebarOpen: (open) => set({ sidebarOpen: open }),

  pushToast: (text, type = 'info') => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    set((s) => ({ toasts: [...s.toasts.slice(-3), { id, text, type }] }));
    setTimeout(() => {
      get().dismissToast(id);
    }, 4200);
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
