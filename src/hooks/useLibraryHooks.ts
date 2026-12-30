import { useEffect, useState, RefObject } from 'react';
import { artworkCache } from '../services/artworkCache';
import { usePlayerStore } from '../store/playerStore';

export function useArtworkUrl(hash: string | null | undefined): string | null {
  const [url, setUrl] = useState<string | null>(() => artworkCache.getCached(hash));

  useEffect(() => {
    let active = true;
    if (!hash) {
      setUrl(null);
      return;
    }

    const cached = artworkCache.getCached(hash);
    if (cached) {
      setUrl(cached);
      return;
    }

    void artworkCache.resolve(hash).then((resolved) => {
      if (active) setUrl(resolved);
    });

    return () => {
      active = false;
    };
  }, [hash]);

  return url;
}

export function useDebouncedValue<T>(value: T, delayMs = 150): T {
  const [debounced, setDebounced] = useState<T>(value);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

export function useKeyboardShortcuts(searchInputRef: RefObject<HTMLInputElement | null>): void {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      // Ctrl/Cmd + K focuses search even when typing elsewhere
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        searchInputRef.current?.select();
        return;
      }

      if (isTyping) return;

      const player = usePlayerStore.getState();

      switch (e.code) {
        case 'Space':
          e.preventDefault();
          void player.togglePlayPause();
          break;
        case 'ArrowLeft':
          e.preventDefault();
          player.seekBy(-5);
          break;
        case 'ArrowRight':
          e.preventDefault();
          player.seekBy(5);
          break;
        case 'ArrowUp':
          e.preventDefault();
          player.adjustVolume(0.05);
          break;
        case 'ArrowDown':
          e.preventDefault();
          player.adjustVolume(-0.05);
          break;
        case 'KeyM':
          player.toggleMute();
          break;
        case 'KeyS':
          player.toggleShuffle();
          break;
        case 'KeyR':
          player.cycleRepeat();
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchInputRef]);
}
