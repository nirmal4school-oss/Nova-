import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluateScrapeDispatch, planArtworkCacheEviction } from './providers';

test('evaluateScrapeDispatch blocks scraping during active gameplay and when offline', () => {
  const job = {
    gameId: 'gba_1',
    systemId: 'gba',
    romFilename: 'Metroid Fusion (USA).gba',
    title: 'Metroid Fusion',
    provider: 'screenscraper' as const,
    attempts: 0,
    maxAttempts: 3,
  };

  const duringGame = evaluateScrapeDispatch(job, {
    isOnline: true,
    isGameplayActive: true,
    credentials: { screenscraper: { devId: 'dev', devPassword: 'secret', softName: 'nova-os' } },
    activeJobsRunning: 0,
  });
  assert.equal(duringGame.allowed, false);
  assert.match(duringGame.reason, /gameplay/i);

  const offline = evaluateScrapeDispatch(job, {
    isOnline: false,
    isGameplayActive: false,
    credentials: { screenscraper: { devId: 'dev', devPassword: 'secret', softName: 'nova-os' } },
    activeJobsRunning: 0,
  });
  assert.equal(offline.allowed, false);
  assert.match(offline.reason, /offline/i);
});

test('evaluateScrapeDispatch redacts secrets from sanitized endpoints', () => {
  const res = evaluateScrapeDispatch(
    {
      gameId: 'psx_1',
      systemId: 'psx',
      romFilename: 'WipEout 3 (Europe).chd',
      title: 'WipEout 3',
      provider: 'thegamesdb',
      attempts: 1,
      maxAttempts: 3,
    },
    {
      isOnline: true,
      isGameplayActive: false,
      credentials: { thegamesdb: { apiKey: 'SUPER_SECRET_KEY_123' } },
      activeJobsRunning: 0,
    }
  );
  assert.equal(res.allowed, true);
  assert.ok(!res.sanitizedEndpoint?.includes('SUPER_SECRET_KEY_123'));
  assert.match(res.sanitizedEndpoint ?? '', /apikey=REDACTED/);
});

test('planArtworkCacheEviction evicts oldest non-locked entries to stay under byte budget', () => {
  const evict = planArtworkCacheEviction(
    [
      { cacheKey: 'custom1', sizeBytes: 400, lastAccessedAt: '2026-01-01T00:00:00Z', customLocked: true },
      { cacheKey: 'old1', sizeBytes: 400, lastAccessedAt: '2026-01-02T00:00:00Z' },
      { cacheKey: 'new1', sizeBytes: 400, lastAccessedAt: '2026-01-05T00:00:00Z' },
    ],
    800
  );
  assert.deepEqual(evict, ['old1']);
});
