import { getAudioBlob, isIOSSafari } from '../db';
import { TrackRecord } from '../types';
import { EQ_FREQUENCIES } from '../utils';
import { artworkCache } from './artworkCache';
import { getFallbackFile } from './fileSystem';

export interface AudioEngineCallbacks {
  onTimeUpdate?: (time: number, duration: number, buffered: number) => void;
  onEnded?: () => void;
  onPlayStateChange?: (isPlaying: boolean) => void;
  onError?: (message: string) => void;
  onNext?: () => void;
  onPrevious?: () => void;
}

/**
 * Local-first HTMLAudioElement + Web Audio API (EQ + Analyser) + Media Session engine.
 * Properly revokes object URLs on every track change to prevent memory leaks.
 */
class AudioEngine {
  private audio: HTMLAudioElement;
  private currentObjectUrl: string | null = null;
  private currentTrackId: string | null = null;
  private callbacks: AudioEngineCallbacks = {};

  private audioCtx: AudioContext | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private eqFilters: BiquadFilterNode[] = [];
  private analyser: AnalyserNode | null = null;
  private graphConnected = false;

  private eqEnabled = false;
  private eqGains = [0, 0, 0, 0, 0];
  private webAudioEffectsEnabled = !isIOSSafari();

  constructor() {
    this.audio = document.createElement('audio');
    this.audio.preload = 'metadata';
    this.audio.setAttribute('playsinline', '');
    this.bindEvents();
  }

  public setWebAudioEffectsEnabled(enabled: boolean): void {
    this.webAudioEffectsEnabled = enabled;
  }

  public setCallbacks(callbacks: AudioEngineCallbacks): void {
    this.callbacks = callbacks;
    this.registerMediaSessionHandlers();
  }

  private bindEvents(): void {
    this.audio.addEventListener('timeupdate', () => {
      const duration = Number.isFinite(this.audio.duration) ? this.audio.duration : 0;
      const buffered =
        this.audio.buffered.length > 0
          ? this.audio.buffered.end(this.audio.buffered.length - 1)
          : 0;
      this.callbacks.onTimeUpdate?.(this.audio.currentTime, duration, buffered);
      this.updatePositionState(this.audio.currentTime, duration);
    });

    this.audio.addEventListener('loadedmetadata', () => {
      const duration = Number.isFinite(this.audio.duration) ? this.audio.duration : 0;
      this.callbacks.onTimeUpdate?.(this.audio.currentTime, duration, 0);
      this.updatePositionState(this.audio.currentTime, duration);
    });

    this.audio.addEventListener('play', () => {
      this.callbacks.onPlayStateChange?.(true);
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'playing';
      }
    });

    this.audio.addEventListener('pause', () => {
      this.callbacks.onPlayStateChange?.(false);
      if ('mediaSession' in navigator) {
        navigator.mediaSession.playbackState = 'paused';
      }
    });

    this.audio.addEventListener('ended', () => {
      this.callbacks.onEnded?.();
    });

    this.audio.addEventListener('error', () => {
      const mediaErr = this.audio.error;
      const msg = mediaErr
        ? `Playback error (${mediaErr.code}): unable to decode audio file.`
        : 'Playback error occurred.';
      this.callbacks.onError?.(msg);
    });
  }

  private ensureWebAudioGraph(): void {
    if (!this.webAudioEffectsEnabled) return;
    if (this.graphConnected) {
      if (this.audioCtx?.state === 'suspended') {
        void this.audioCtx.resume();
      }
      return;
    }

    try {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      const ctx = new AudioCtx();
      const source = ctx.createMediaElementSource(this.audio);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.82;

      const filters: BiquadFilterNode[] = EQ_FREQUENCIES.map((freq, idx) => {
        const filter = ctx.createBiquadFilter();
        filter.type =
          idx === 0 ? 'lowshelf' : idx === EQ_FREQUENCIES.length - 1 ? 'highshelf' : 'peaking';
        filter.frequency.value = freq;
        filter.Q.value = 1.0;
        filter.gain.value = this.eqEnabled ? this.eqGains[idx] ?? 0 : 0;
        return filter;
      });

      let node: AudioNode = source;
      for (const filter of filters) {
        node.connect(filter);
        node = filter;
      }
      node.connect(analyser);
      analyser.connect(ctx.destination);

      this.audioCtx = ctx;
      this.sourceNode = source;
      this.eqFilters = filters;
      this.analyser = analyser;
      this.graphConnected = true;
    } catch {
      // Fallback silently to direct HTMLAudioElement playback
    }
  }

  public getAnalyser(): AnalyserNode | null {
    return this.analyser;
  }

  public isGraphConnected(): boolean {
    return this.graphConnected;
  }

  public async loadTrack(
    track: TrackRecord,
    options?: { autoplay?: boolean; startPosition?: number }
  ): Promise<boolean> {
    const autoplay = options?.autoplay ?? true;
    const startPosition = options?.startPosition ?? 0;

    let file: Blob | undefined;
    try {
      if (track.fileHandle) {
        file = await track.fileHandle.getFile();
      } else {
        file = getFallbackFile(track.id);
      }
    } catch {
      file = undefined;
    }

    // Safari / iOS offline fallback: load audio blob persisted in IndexedDB
    if (!file && track.hasOfflineBlob) {
      const stored = await getAudioBlob(track.id);
      if (stored) {
        file = stored;
      }
    }

    if (!file) {
      this.callbacks.onError?.(
        track.fileHandle
          ? `Permission needed for "${track.title}". Reconnect your library folder.`
          : `Audio unavailable for "${track.title}". Re-import this file with Offline Storage enabled.`
      );
      return false;
    }

    // Revoke previous object URL before creating a new one
    this.revokeCurrentUrl();

    const url = URL.createObjectURL(file);
    this.currentObjectUrl = url;
    this.currentTrackId = track.id;

    this.audio.src = url;
    this.audio.load();

    if (startPosition > 0) {
      const seekOnce = () => {
        if (Number.isFinite(this.audio.duration) && startPosition < this.audio.duration) {
          this.audio.currentTime = startPosition;
        }
        this.audio.removeEventListener('loadedmetadata', seekOnce);
      };
      this.audio.addEventListener('loadedmetadata', seekOnce);
    }

    void this.updateMediaSessionMetadata(track);

    if (autoplay) {
      this.ensureWebAudioGraph();
      try {
        await this.audio.play();
      } catch (err) {
        console.warn('Autoplay blocked or failed:', err);
        this.callbacks.onPlayStateChange?.(false);
      }
    }

    return true;
  }

  public async play(): Promise<void> {
    if (!this.audio.src) return;
    this.ensureWebAudioGraph();
    try {
      await this.audio.play();
    } catch (err) {
      console.warn('Playback failed:', err);
      this.callbacks.onPlayStateChange?.(false);
    }
  }

  public pause(): void {
    this.audio.pause();
  }

  public seek(time: number): void {
    if (!Number.isFinite(time)) return;
    const duration = Number.isFinite(this.audio.duration) ? this.audio.duration : 0;
    const clamped = Math.max(0, Math.min(time, duration || time));
    try {
      this.audio.currentTime = clamped;
    } catch {
      // Ignore seek before metadata ready
    }
  }

  public setVolume(volume: number, muted = false): void {
    this.audio.volume = Math.max(0, Math.min(1, volume));
    this.audio.muted = muted;
  }

  public setEq(enabled: boolean, gains: number[]): void {
    this.eqEnabled = enabled;
    this.eqGains = [...gains];
    this.eqFilters.forEach((filter, idx) => {
      filter.gain.value = enabled ? gains[idx] ?? 0 : 0;
    });
  }

  public getCurrentTrackId(): string | null {
    return this.currentTrackId;
  }

  public getCurrentTime(): number {
    return this.audio.currentTime || 0;
  }

  public revokeCurrentUrl(): void {
    if (this.currentObjectUrl) {
      URL.revokeObjectURL(this.currentObjectUrl);
      this.currentObjectUrl = null;
    }
  }

  public clear(): void {
    this.audio.pause();
    this.audio.removeAttribute('src');
    this.audio.load();
    this.revokeCurrentUrl();
    this.currentTrackId = null;
  }

  public destroy(): void {
    this.clear();
    if (this.sourceNode) {
      this.sourceNode.disconnect();
      this.sourceNode = null;
    }
    this.eqFilters.forEach((f) => f.disconnect());
    this.eqFilters = [];
    if (this.analyser) {
      this.analyser.disconnect();
      this.analyser = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
    this.graphConnected = false;
  }

  private async updateMediaSessionMetadata(track: TrackRecord): Promise<void> {
    if (!('mediaSession' in navigator)) return;
    const artUrl = await artworkCache.resolve(track.artworkHash);
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      album: track.album,
      artwork: artUrl ? [{ src: artUrl, sizes: '256x256', type: 'image/webp' }] : [],
    });
  }

  private updatePositionState(position: number, duration: number): void {
    if (!('mediaSession' in navigator) || !('setPositionState' in navigator.mediaSession)) return;
    if (!Number.isFinite(duration) || duration <= 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: this.audio.playbackRate || 1,
        position: Math.max(0, Math.min(position, duration)),
      });
    } catch {
      // Some browsers throw if values are transiently out of bounds
    }
  }

  private registerMediaSessionHandlers(): void {
    if (!('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const safeSet = (action: MediaSessionAction, handler: MediaSessionActionHandler) => {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        // Unsupported action
      }
    };

    safeSet('play', () => void this.play());
    safeSet('pause', () => this.pause());
    safeSet('previoustrack', () => this.callbacks.onPrevious?.());
    safeSet('nexttrack', () => this.callbacks.onNext?.());
    safeSet('stop', () => this.pause());
    safeSet('seekbackward', (details) => {
      this.seek(this.audio.currentTime - (details.seekOffset ?? 10));
    });
    safeSet('seekforward', (details) => {
      this.seek(this.audio.currentTime + (details.seekOffset ?? 10));
    });
    safeSet('seekto', (details) => {
      if (typeof details.seekTime === 'number') {
        this.seek(details.seekTime);
      }
    });
  }
}

export const audioEngine = new AudioEngine();
