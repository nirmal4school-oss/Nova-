/**
 * NOVA OS — Resilient Metadata HTTP Client (Phase 4)
 *
 * Wraps ScreenScraper & TheGamesDB provider rules with:
 * - Timeout handling via AbortController.
 * - Rate-limit (HTTP 429) & transient 5xx retry with exponential backoff.
 * - In-flight request deduplication (prevents duplicate API hits for same game).
 * - Automatic offline fallback to local cached metadata.
 */

import {
  evaluateScrapeDispatch,
  type ProviderCredentials,
  type ScrapeJob,
} from './providers.ts';

export interface ScrapedMetadata {
  gameId: string;
  provider: 'screenscraper' | 'thegamesdb' | 'local-cache';
  title: string;
  description: string | null;
  releaseYear: string | null;
  developer: string | null;
  publisher: string | null;
  genre: string | null;
  coverUrl: string | null;
}

export interface HttpFetchLike {
  (url: string, init?: { signal?: AbortSignal }): Promise<{
    ok: boolean;
    status: number;
    headers?: { get(name: string): string | null };
    json(): Promise<unknown>;
  }>;
}

export class MetadataScraperClient {
  private readonly inFlight = new Map<string, Promise<ScrapedMetadata | null>>();
  private readonly localCache = new Map<string, ScrapedMetadata>();
  private readonly fetchImpl: HttpFetchLike;
  private readonly timeoutMs: number;
  private readonly baseRetryDelayMs: number;

  constructor(options: {
    fetchImpl?: HttpFetchLike;
    timeoutMs?: number;
    baseRetryDelayMs?: number;
    seedCache?: ScrapedMetadata[];
  } = {}) {
    this.fetchImpl = options.fetchImpl ?? (globalThis.fetch as unknown as HttpFetchLike);
    this.timeoutMs = options.timeoutMs ?? 8000;
    this.baseRetryDelayMs = options.baseRetryDelayMs ?? 100;
    for (const item of options.seedCache ?? []) {
      this.localCache.set(item.gameId, item);
    }
  }

  getCached(gameId: string): ScrapedMetadata | null {
    return this.localCache.get(gameId) ?? null;
  }

  async fetchMetadata(
    job: ScrapeJob,
    context: {
      isOnline: boolean;
      isGameplayActive: boolean;
      credentials: ProviderCredentials;
    }
  ): Promise<{ metadata: ScrapedMetadata | null; fromCache: boolean; reason: string }> {
    const decision = evaluateScrapeDispatch(job, {
      ...context,
      activeJobsRunning: this.inFlight.size,
      maxConcurrentJobs: 2,
    });

    if (!decision.allowed) {
      const cached = this.getCached(job.gameId);
      return {
        metadata: cached,
        fromCache: Boolean(cached),
        reason: decision.reason,
      };
    }

    const dedupKey = `${job.provider}::${job.gameId}`;
    const existingPromise = this.inFlight.get(dedupKey);
    if (existingPromise) {
      const result = await existingPromise;
      return {
        metadata: result,
        fromCache: false,
        reason: 'Deduplicated onto in-flight provider request.',
      };
    }

    const reqPromise = this.executeWithRetry(job, context.credentials);
    this.inFlight.set(dedupKey, reqPromise);
    try {
      const metadata = await reqPromise;
      if (metadata) {
        this.localCache.set(job.gameId, metadata);
        return { metadata, fromCache: false, reason: 'Fetched from provider and cached locally.' };
      }
      const fallback = this.getCached(job.gameId);
      return {
        metadata: fallback,
        fromCache: Boolean(fallback),
        reason: fallback
          ? 'Provider failed; served cached offline metadata.'
          : 'Provider unavailable and no cached metadata exists.',
      };
    } finally {
      this.inFlight.delete(dedupKey);
    }
  }

  private buildAuthenticatedUrl(job: ScrapeJob, creds: ProviderCredentials): string {
    if (job.provider === 'screenscraper' && creds.screenscraper) {
      const c = creds.screenscraper;
      const params = new URLSearchParams({
        devid: c.devId,
        devpassword: c.devPassword,
        softname: c.softName,
        output: 'json',
        romnom: job.romFilename,
      });
      return `https://api.screenscraper.fr/api2/jeuInfos.php?${params.toString()}`;
    }
    const apiKey = creds.thegamesdb?.apiKey ?? '';
    const params = new URLSearchParams({
      apikey: apiKey,
      name: job.title,
    });
    return `https://api.thegamesdb.net/v1/Games/ByGameName?${params.toString()}`;
  }

  private async executeWithRetry(
    job: ScrapeJob,
    creds: ProviderCredentials
  ): Promise<ScrapedMetadata | null> {
    const url = this.buildAuthenticatedUrl(job, creds);
    const maxTries = Math.max(1, job.maxAttempts);

    for (let attempt = 0; attempt < maxTries; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), this.timeoutMs);

      try {
        const res = await this.fetchImpl(url, { signal: controller.signal });
        clearTimeout(timer);

        if (res.status === 429 || res.status >= 500) {
          if (attempt + 1 < maxTries) {
            const retryAfterSec = Number(res.headers?.get('retry-after') ?? '0');
            const delayMs =
              retryAfterSec > 0
                ? Math.min(2000, retryAfterSec * 1000)
                : this.baseRetryDelayMs * Math.pow(2, attempt);
            await new Promise((r) => setTimeout(r, delayMs));
            continue;
          }
          return null;
        }

        if (!res.ok) return null;

        const body = (await res.json()) as Record<string, unknown>;
        return {
          gameId: job.gameId,
          provider: job.provider,
          title: typeof body.title === 'string' ? body.title : job.title,
          description: typeof body.description === 'string' ? body.description : null,
          releaseYear: typeof body.releaseYear === 'string' ? body.releaseYear : null,
          developer: typeof body.developer === 'string' ? body.developer : null,
          publisher: typeof body.publisher === 'string' ? body.publisher : null,
          genre: typeof body.genre === 'string' ? body.genre : null,
          coverUrl: typeof body.coverUrl === 'string' ? body.coverUrl : null,
        };
      } catch {
        clearTimeout(timer);
        if (attempt + 1 < maxTries) {
          await new Promise((r) => setTimeout(r, this.baseRetryDelayMs * Math.pow(2, attempt)));
          continue;
        }
        return null;
      }
    }
    return null;
  }
}
