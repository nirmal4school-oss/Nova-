/**
 * NOVA OS — Metadata Provider Adapters (ScreenScraper & TheGamesDB) (Phase 4)
 *
 * Enforces:
 * - Independent adapters with explicit rate limits and attribution.
 * - Never scrapes during active gameplay (isGameplayActive guard).
 * - Never logs credentials, API keys, or dev secrets (redacted request diagnostics).
 * - Bounded cache eviction (LRU) under configurable MiB budget for 32 GB microSD.
 */

export type MetadataProviderId = 'screenscraper' | 'thegamesdb';

export interface ProviderCredentials {
  screenscraper?: {
    devId: string;
    devPassword: string;
    softName: string;
    userId?: string;
    userPassword?: string;
  };
  thegamesdb?: {
    apiKey: string;
  };
}

export interface ScrapeJob {
  gameId: string;
  systemId: string;
  romFilename: string;
  title: string;
  provider: MetadataProviderId;
  attempts: number;
  maxAttempts: number;
}

export interface ScrapeDispatchDecision {
  allowed: boolean;
  reason: string;
  sanitizedEndpoint?: string;
  retryDelayMs?: number;
}

const SCREENSCRAPER_SYSTEM_MAP: Record<string, number> = {
  gba: 12,
  psx: 57,
  psp: 61,
  snes: 4,
  nes: 3,
  nds: 15,
  arcade: 75,
  gb: 9,
  gbc: 10,
  genesis: 1,
  n64: 14,
  dreamcast: 23,
};

const THEGAMESDB_PLATFORM_MAP: Record<string, number> = {
  gba: 5,
  psx: 10,
  psp: 13,
  snes: 6,
  nes: 7,
  nds: 8,
  arcade: 23,
  gb: 4,
  gbc: 41,
  genesis: 18,
  n64: 3,
  dreamcast: 16,
};

export function evaluateScrapeDispatch(
  job: ScrapeJob,
  context: {
    isOnline: boolean;
    isGameplayActive: boolean;
    credentials: ProviderCredentials;
    activeJobsRunning: number;
    maxConcurrentJobs?: number;
  }
): ScrapeDispatchDecision {
  const maxConcurrent = context.maxConcurrentJobs ?? 2;

  if (context.isGameplayActive) {
    return { allowed: false, reason: 'Paused: background scraping is prohibited during gameplay.' };
  }

  if (!context.isOnline) {
    return { allowed: false, reason: 'Deferred: device is offline (using local artwork cache).' };
  }

  if (context.activeJobsRunning >= maxConcurrent) {
    return { allowed: false, reason: `Bounded queue full (${context.activeJobsRunning}/${maxConcurrent} workers active).` };
  }

  if (job.attempts >= job.maxAttempts) {
    return { allowed: false, reason: `Retry limit reached (${job.attempts}/${job.maxAttempts}); awaiting manual retry.` };
  }

  if (job.provider === 'screenscraper') {
    const creds = context.credentials.screenscraper;
    if (!creds?.devId || !creds?.devPassword) {
      return { allowed: false, reason: 'ScreenScraper credentials not configured in local secure config.' };
    }
    const sysId = SCREENSCRAPER_SYSTEM_MAP[job.systemId];
    if (!sysId) {
      return { allowed: false, reason: `System "${job.systemId}" has no mapped ScreenScraper system ID.` };
    }
    const q = encodeURIComponent(job.romFilename);
    return {
      allowed: true,
      reason: 'Ready for ScreenScraper lookup (credentials redacted from logs).',
      sanitizedEndpoint: `https://api.screenscraper.fr/api2/jeuInfos.php?devid=REDACTED&devpassword=REDACTED&softname=${encodeURIComponent(creds.softName)}&output=json&systemeid=${sysId}&romnom=${q}`,
      retryDelayMs: Math.min(60_000, 1500 * Math.pow(2, job.attempts)),
    };
  }

  const tgdb = context.credentials.thegamesdb;
  if (!tgdb?.apiKey) {
    return { allowed: false, reason: 'TheGamesDB API key not configured in local secure config.' };
  }
  const platId = THEGAMESDB_PLATFORM_MAP[job.systemId];
  if (!platId) {
    return { allowed: false, reason: `System "${job.systemId}" has no mapped TheGamesDB platform ID.` };
  }
  return {
    allowed: true,
    reason: 'Ready for TheGamesDB lookup (API key redacted from logs).',
    sanitizedEndpoint: `https://api.thegamesdb.net/v1/Games/ByGameName?apikey=REDACTED&name=${encodeURIComponent(job.title)}&filter[platform]=${platId}`,
    retryDelayMs: Math.min(60_000, 1500 * Math.pow(2, job.attempts)),
  };
}

export interface CacheEntry {
  cacheKey: string;
  sizeBytes: number;
  lastAccessedAt: string;
  customLocked?: boolean;
}

export function planArtworkCacheEviction(entries: CacheEntry[], maxBytes: number): string[] {
  const totalBytes = entries.reduce((acc, e) => acc + e.sizeBytes, 0);
  if (totalBytes <= maxBytes) return [];

  const evictable = entries
    .filter((e) => !e.customLocked)
    .sort((a, b) => a.lastAccessedAt.localeCompare(b.lastAccessedAt));

  let remaining = totalBytes;
  const toEvict: string[] = [];
  for (const item of evictable) {
    if (remaining <= maxBytes) break;
    toEvict.push(item.cacheKey);
    remaining -= item.sizeBytes;
  }
  return toEvict;
}
