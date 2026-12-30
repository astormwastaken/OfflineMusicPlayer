import { getArtwork } from '../db';

/**
 * Manages object URLs for album artwork thumbnails so they are reused
 * across renders and cleanly revoked when evicted.
 */
class ArtworkCache {
  private urls = new Map<string, string>();
  private inflight = new Map<string, Promise<string | null>>();

  getCached(hash: string | null | undefined): string | null {
    if (!hash) return null;
    return this.urls.get(hash) ?? null;
  }

  setUrl(hash: string, blob: Blob): string {
    const existing = this.urls.get(hash);
    if (existing) return existing;
    const url = URL.createObjectURL(blob);
    this.urls.set(hash, url);
    return url;
  }

  async resolve(hash: string | null | undefined): Promise<string | null> {
    if (!hash) return null;
    const cached = this.urls.get(hash);
    if (cached) return cached;

    const pending = this.inflight.get(hash);
    if (pending) return pending;

    const promise = (async () => {
      try {
        const record = await getArtwork(hash);
        if (!record) return null;
        const url = URL.createObjectURL(record.blob);
        this.urls.set(hash, url);
        return url;
      } catch {
        return null;
      } finally {
        this.inflight.delete(hash);
      }
    })();

    this.inflight.set(hash, promise);
    return promise;
  }

  clear(): void {
    for (const url of this.urls.values()) {
      URL.revokeObjectURL(url);
    }
    this.urls.clear();
    this.inflight.clear();
  }
}

export const artworkCache = new ArtworkCache();
