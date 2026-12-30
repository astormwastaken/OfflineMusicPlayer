import { create } from 'zustand';
import { RepeatMode } from '../types';
import { EQ_PRESETS } from '../utils';
import { audioEngine } from '../services/audioEngine';
import { useLibraryStore } from './libraryStore';
import { useUIStore } from './uiStore';

function shuffleArray<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

let lastSavedPositionAt = 0;

interface PlayerState {
  currentTrackId: string | null;
  queue: string[];
  originalQueue: string[];
  queueIndex: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  buffered: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  eqEnabled: boolean;
  eqPreset: string;
  eqGains: number[];
  playbackError: string | null;

  initEngine: () => void;
  restoreSession: () => Promise<void>;
  playTrackById: (trackId: string, contextQueue?: string[]) => Promise<void>;
  playQueue: (trackIds: string[], startIndex?: number, forceShuffle?: boolean) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  next: (fromEnded?: boolean) => Promise<void>;
  previous: () => Promise<void>;
  seek: (time: number) => void;
  seekBy: (delta: number) => void;
  setVolume: (vol: number) => void;
  adjustVolume: (delta: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;

  addToQueueNext: (trackId: string) => void;
  addToQueueEnd: (trackId: string) => void;
  removeFromQueue: (index: number) => void;
  reorderQueue: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;
  handleTrackDeleted: (trackId: string) => Promise<void>;

  setEqEnabled: (enabled: boolean) => void;
  setEqPreset: (presetId: string) => void;
  setEqBand: (index: number, gain: number) => void;
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  currentTrackId: null,
  queue: [],
  originalQueue: [],
  queueIndex: -1,
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  buffered: 0,
  volume: 0.8,
  muted: false,
  shuffle: false,
  repeat: 'off',
  eqEnabled: false,
  eqPreset: 'flat',
  eqGains: [0, 0, 0, 0, 0],
  playbackError: null,

  initEngine: () => {
    audioEngine.setCallbacks({
      onTimeUpdate: (time, duration, buffered) => {
        set({ currentTime: time, duration, buffered });
        const now = Date.now();
        if (now - lastSavedPositionAt > 4000 && get().currentTrackId) {
          lastSavedPositionAt = now;
          void useLibraryStore.getState().updateSettings({
            lastTrackId: get().currentTrackId,
            lastPosition: time,
          });
        }
      },
      onPlayStateChange: (isPlaying) => {
        set({ isPlaying });
        if (!isPlaying && get().currentTrackId) {
          void useLibraryStore.getState().updateSettings({
            lastTrackId: get().currentTrackId,
            lastPosition: audioEngine.getCurrentTime(),
          });
        }
      },
      onEnded: () => {
        void get().next(true);
      },
      onError: (msg) => {
        set({ playbackError: msg, isPlaying: false });
        useUIStore.getState().pushToast(msg, 'error');
      },
      onNext: () => void get().next(false),
      onPrevious: () => void get().previous(),
    });
  },

  restoreSession: async () => {
    const lib = useLibraryStore.getState();
    const s = lib.settings;
    audioEngine.setWebAudioEffectsEnabled(s.webAudioEffects);
    audioEngine.setVolume(s.volume, s.muted);
    audioEngine.setEq(s.eqEnabled, s.eqGains);

    set({
      volume: s.volume,
      muted: s.muted,
      shuffle: s.shuffle,
      repeat: s.repeat,
      eqEnabled: s.eqEnabled,
      eqPreset: s.eqPreset,
      eqGains: s.eqGains,
    });

    if (s.lastTrackId) {
      const track = lib.tracks.find((t) => t.id === s.lastTrackId);
      if (track) {
        set({
          currentTrackId: track.id,
          queue: [track.id],
          originalQueue: [track.id],
          queueIndex: 0,
          currentTime: s.lastPosition || 0,
          duration: track.duration || 0,
        });
        // Preload paused only if permission is granted so we don't trigger unexpected errors
        const perm = lib.folderPermissions.find((p) => p.folderId === track.folderId);
        if (perm?.state === 'granted') {
          await audioEngine.loadTrack(track, {
            autoplay: false,
            startPosition: s.lastPosition || 0,
          });
        }
      }
    }
  },

  playTrackById: async (trackId, contextQueue) => {
    const lib = useLibraryStore.getState();
    const track = lib.tracks.find((t) => t.id === trackId);
    if (!track) return;

    const baseQueue =
      contextQueue && contextQueue.length > 0
        ? contextQueue
        : get().queue.includes(trackId)
        ? get().queue
        : [trackId];

    let finalQueue = baseQueue;
    let finalOriginal = baseQueue;

    if (contextQueue && contextQueue.length > 0 && get().shuffle) {
      const others = baseQueue.filter((id) => id !== trackId);
      finalQueue = [trackId, ...shuffleArray(others)];
      finalOriginal = baseQueue;
    }

    const idx = finalQueue.indexOf(trackId);
    set({
      currentTrackId: trackId,
      queue: finalQueue,
      originalQueue: finalOriginal,
      queueIndex: idx >= 0 ? idx : 0,
      currentTime: 0,
      duration: track.duration || 0,
      playbackError: null,
    });

    const ok = await audioEngine.loadTrack(track, { autoplay: true, startPosition: 0 });
    if (ok) {
      void lib.updateSettings({ lastTrackId: trackId, lastPosition: 0 });
    }
  },

  playQueue: async (trackIds, startIndex = 0, forceShuffle) => {
    if (trackIds.length === 0) return;
    const useShuffle = forceShuffle ?? get().shuffle;
    let queue = [...trackIds];
    let idx = Math.max(0, Math.min(startIndex, queue.length - 1));

    if (forceShuffle !== undefined) {
      set({ shuffle: forceShuffle });
      void useLibraryStore.getState().updateSettings({ shuffle: forceShuffle });
    }

    if (useShuffle) {
      const startId = trackIds[idx];
      const rest = trackIds.filter((_, i) => i !== idx);
      queue = [startId, ...shuffleArray(rest)];
      idx = 0;
    }

    const targetId = queue[idx];
    const track = useLibraryStore.getState().tracks.find((t) => t.id === targetId);
    if (!track) return;

    set({
      currentTrackId: targetId,
      queue,
      originalQueue: [...trackIds],
      queueIndex: idx,
      currentTime: 0,
      duration: track.duration || 0,
      playbackError: null,
    });

    const ok = await audioEngine.loadTrack(track, { autoplay: true, startPosition: 0 });
    if (ok) {
      void useLibraryStore.getState().updateSettings({ lastTrackId: targetId, lastPosition: 0 });
    }
  },

  togglePlayPause: async () => {
    const { isPlaying, currentTrackId, currentTime } = get();
    if (!currentTrackId) {
      const allTracks = useLibraryStore.getState().tracks;
      if (allTracks.length > 0) {
        await get().playQueue(allTracks.map((t) => t.id), 0);
      }
      return;
    }

    if (isPlaying) {
      audioEngine.pause();
      return;
    }

    // If track wasn't loaded into HTMLAudioElement yet (e.g., after reload), load it now
    if (audioEngine.getCurrentTrackId() !== currentTrackId) {
      const track = useLibraryStore.getState().tracks.find((t) => t.id === currentTrackId);
      if (track) {
        await audioEngine.loadTrack(track, { autoplay: true, startPosition: currentTime });
        return;
      }
    }

    await audioEngine.play();
  },

  next: async (fromEnded = false) => {
    const { queue, queueIndex, repeat } = get();
    if (queue.length === 0) return;

    if (fromEnded && repeat === 'one') {
      audioEngine.seek(0);
      await audioEngine.play();
      return;
    }

    let nextIdx = queueIndex + 1;
    if (nextIdx >= queue.length) {
      if (repeat === 'all' || !fromEnded) {
        nextIdx = 0;
      } else {
        set({ isPlaying: false });
        return;
      }
    }

    const nextId = queue[nextIdx];
    const track = useLibraryStore.getState().tracks.find((t) => t.id === nextId);
    if (!track) return;

    set({
      currentTrackId: nextId,
      queueIndex: nextIdx,
      currentTime: 0,
      duration: track.duration || 0,
      playbackError: null,
    });
    const ok = await audioEngine.loadTrack(track, { autoplay: true, startPosition: 0 });
    if (ok) {
      void useLibraryStore.getState().updateSettings({ lastTrackId: nextId, lastPosition: 0 });
    }
  },

  previous: async () => {
    const { queue, queueIndex, currentTime } = get();
    if (queue.length === 0) return;

    if (currentTime > 3) {
      audioEngine.seek(0);
      return;
    }

    let prevIdx = queueIndex - 1;
    if (prevIdx < 0) prevIdx = queue.length - 1;

    const prevId = queue[prevIdx];
    const track = useLibraryStore.getState().tracks.find((t) => t.id === prevId);
    if (!track) return;

    set({
      currentTrackId: prevId,
      queueIndex: prevIdx,
      currentTime: 0,
      duration: track.duration || 0,
      playbackError: null,
    });
    const ok = await audioEngine.loadTrack(track, { autoplay: true, startPosition: 0 });
    if (ok) {
      void useLibraryStore.getState().updateSettings({ lastTrackId: prevId, lastPosition: 0 });
    }
  },

  seek: (time) => {
    audioEngine.seek(time);
    set({ currentTime: time });
  },

  seekBy: (delta) => {
    const { currentTime, duration } = get();
    const target = Math.max(0, Math.min(duration || currentTime + delta, currentTime + delta));
    audioEngine.seek(target);
    set({ currentTime: target });
  },

  setVolume: (vol) => {
    const clamped = Math.max(0, Math.min(1, vol));
    const muted = clamped === 0;
    audioEngine.setVolume(clamped, muted);
    set({ volume: clamped, muted });
    void useLibraryStore.getState().updateSettings({ volume: clamped, muted });
  },

  adjustVolume: (delta) => {
    get().setVolume(get().volume + delta);
  },

  toggleMute: () => {
    const nextMuted = !get().muted;
    audioEngine.setVolume(get().volume, nextMuted);
    set({ muted: nextMuted });
    void useLibraryStore.getState().updateSettings({ muted: nextMuted });
  },

  toggleShuffle: () => {
    const { shuffle, queue, originalQueue, currentTrackId } = get();
    const nextShuffle = !shuffle;

    let nextQueue = queue;
    let nextIdx = get().queueIndex;

    if (queue.length > 1 && currentTrackId) {
      if (nextShuffle) {
        const rest = queue.filter((id) => id !== currentTrackId);
        nextQueue = [currentTrackId, ...shuffleArray(rest)];
        nextIdx = 0;
      } else {
        nextQueue = originalQueue.length > 0 ? [...originalQueue] : [...queue];
        nextIdx = Math.max(0, nextQueue.indexOf(currentTrackId));
      }
    }

    set({ shuffle: nextShuffle, queue: nextQueue, queueIndex: nextIdx });
    void useLibraryStore.getState().updateSettings({ shuffle: nextShuffle });
  },

  cycleRepeat: () => {
    const order: RepeatMode[] = ['off', 'all', 'one'];
    const idx = order.indexOf(get().repeat);
    const nextRepeat = order[(idx + 1) % order.length];
    set({ repeat: nextRepeat });
    void useLibraryStore.getState().updateSettings({ repeat: nextRepeat });
  },

  addToQueueNext: (trackId) => {
    const { queue, queueIndex, originalQueue } = get();
    if (queue.length === 0) {
      void get().playQueue([trackId], 0);
      return;
    }
    const insertAt = Math.max(0, queueIndex + 1);
    const nextQueue = [...queue];
    nextQueue.splice(insertAt, 0, trackId);
    set({ queue: nextQueue, originalQueue: [...originalQueue, trackId] });
    useUIStore.getState().pushToast('Added to play next.', 'info');
  },

  addToQueueEnd: (trackId) => {
    const { queue, originalQueue } = get();
    if (queue.length === 0) {
      void get().playQueue([trackId], 0);
      return;
    }
    set({ queue: [...queue, trackId], originalQueue: [...originalQueue, trackId] });
    useUIStore.getState().pushToast('Added to end of queue.', 'info');
  },

  removeFromQueue: (index) => {
    const { queue, queueIndex } = get();
    if (index < 0 || index >= queue.length) return;
    const nextQueue = [...queue];
    nextQueue.splice(index, 1);

    let nextIdx = queueIndex;
    if (index < queueIndex) {
      nextIdx -= 1;
    } else if (index === queueIndex) {
      nextIdx = Math.min(queueIndex, nextQueue.length - 1);
    }

    set({
      queue: nextQueue,
      queueIndex: nextQueue.length === 0 ? -1 : nextIdx,
    });
  },

  reorderQueue: (fromIndex, toIndex) => {
    const { queue, queueIndex } = get();
    if (
      fromIndex === toIndex ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= queue.length ||
      toIndex >= queue.length
    ) {
      return;
    }
    const nextQueue = [...queue];
    const [moved] = nextQueue.splice(fromIndex, 1);
    nextQueue.splice(toIndex, 0, moved);

    let nextIdx = queueIndex;
    if (fromIndex === queueIndex) {
      nextIdx = toIndex;
    } else if (fromIndex < queueIndex && toIndex >= queueIndex) {
      nextIdx -= 1;
    } else if (fromIndex > queueIndex && toIndex <= queueIndex) {
      nextIdx += 1;
    }

    set({ queue: nextQueue, queueIndex: nextIdx });
  },

  clearQueue: () => {
    const { currentTrackId } = get();
    if (currentTrackId) {
      set({ queue: [currentTrackId], originalQueue: [currentTrackId], queueIndex: 0 });
    } else {
      set({ queue: [], originalQueue: [], queueIndex: -1 });
    }
  },

  handleTrackDeleted: async (trackId) => {
    const { queue, originalQueue, currentTrackId, isPlaying } = get();
    const nextQueue = queue.filter((id) => id !== trackId);
    const nextOriginal = originalQueue.filter((id) => id !== trackId);

    if (currentTrackId !== trackId) {
      const nextIdx = currentTrackId ? nextQueue.indexOf(currentTrackId) : -1;
      set({ queue: nextQueue, originalQueue: nextOriginal, queueIndex: nextIdx });
      return;
    }

    if (nextQueue.length === 0) {
      audioEngine.clear();
      set({
        currentTrackId: null,
        queue: [],
        originalQueue: [],
        queueIndex: -1,
        isPlaying: false,
        currentTime: 0,
        duration: 0,
      });
      void useLibraryStore.getState().updateSettings({ lastTrackId: null, lastPosition: 0 });
      return;
    }

    const nextIdx = Math.min(Math.max(0, get().queueIndex), nextQueue.length - 1);
    const nextId = nextQueue[nextIdx];
    const nextTrack = useLibraryStore.getState().tracks.find((t) => t.id === nextId);
    set({
      currentTrackId: nextId,
      queue: nextQueue,
      originalQueue: nextOriginal,
      queueIndex: nextIdx,
      currentTime: 0,
      duration: nextTrack?.duration ?? 0,
    });
    if (nextTrack) {
      await audioEngine.loadTrack(nextTrack, { autoplay: isPlaying, startPosition: 0 });
    }
  },

  setEqEnabled: (enabled) => {
    const gains = get().eqGains;
    audioEngine.setEq(enabled, gains);
    set({ eqEnabled: enabled });
    void useLibraryStore.getState().updateSettings({ eqEnabled: enabled });
  },

  setEqPreset: (presetId) => {
    const preset = EQ_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const gains = [...preset.gains];
    audioEngine.setEq(get().eqEnabled, gains);
    set({ eqPreset: presetId, eqGains: gains });
    void useLibraryStore.getState().updateSettings({ eqPreset: presetId, eqGains: gains });
  },

  setEqBand: (index, gain) => {
    const gains = [...get().eqGains];
    gains[index] = Math.max(-12, Math.min(12, gain));
    audioEngine.setEq(get().eqEnabled, gains);
    set({ eqPreset: 'custom', eqGains: gains });
    void useLibraryStore.getState().updateSettings({ eqPreset: 'custom', eqGains: gains });
  },
}));
