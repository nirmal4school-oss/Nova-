import test from 'node:test';
import assert from 'node:assert/strict';
import { MetadataScraperClient } from './httpScraper.ts';

test('MetadataScraperClient handles 429 rate-limit retry and caches result', async () => {
  let calls = 0;
  const client = new MetadataScraperClient({
    baseRetryDelayMs: 5,
    fetchImpl: async () => {
      calls++;
      if (calls === 1) {
        return { ok: false, status: 429, headers: { get: () => null }, json: async () => ({}) };
      }
      return {
        ok: true,
        status: 200,
        json: async () => ({
          title: 'Metroid Fusion',
          releaseYear: '2002',
          developer: 'Nintendo R&D1',
          genre: 'Action-Adventure',
        }),
      };
    },
  });

  const res = await client.fetchMetadata(
    {
      gameId: 'gba_metroid',
      systemId: 'gba',
      romFilename: 'Metroid Fusion (USA).gba',
      title: 'Metroid Fusion',
      provider: 'thegamesdb',
      attempts: 0,
      maxAttempts: 3,
    },
    {
      isOnline: true,
      isGameplayActive: false,
      credentials: { thegamesdb: { apiKey: 'test-key' } },
    }
  );

  assert.equal(calls, 2);
  assert.equal(res.fromCache, false);
  assert.equal(res.metadata?.developer, 'Nintendo R&D1');

  // Offline fallback serves previously cached metadata
  const offline = await client.fetchMetadata(
    {
      gameId: 'gba_metroid',
      systemId: 'gba',
      romFilename: 'Metroid Fusion (USA).gba',
      title: 'Metroid Fusion',
      provider: 'thegamesdb',
      attempts: 0,
      maxAttempts: 3,
    },
    {
      isOnline: false,
      isGameplayActive: false,
      credentials: { thegamesdb: { apiKey: 'test-key' } },
    }
  );
  assert.equal(offline.fromCache, true);
  assert.equal(offline.metadata?.title, 'Metroid Fusion');
});

test('MetadataScraperClient deduplicates concurrent requests for the same game', async () => {
  let calls = 0;
  const client = new MetadataScraperClient({
    baseRetryDelayMs: 5,
    fetchImpl: async () => {
      calls++;
      await new Promise((r) => setTimeout(r, 25));
      return { ok: true, status: 200, json: async () => ({ title: 'Chrono Trigger' }) };
    },
  });

  const job = {
    gameId: 'snes_ct',
    systemId: 'snes',
    romFilename: 'Chrono Trigger (USA).sfc',
    title: 'Chrono Trigger',
    provider: 'thegamesdb' as const,
    attempts: 0,
    maxAttempts: 2,
  };
  const ctx = {
    isOnline: true,
    isGameplayActive: false,
    credentials: { thegamesdb: { apiKey: 'test-key' } },
  };

  const [a, b] = await Promise.all([
    client.fetchMetadata(job, ctx),
    client.fetchMetadata(job, ctx),
  ]);

  assert.equal(calls, 1);
  assert.equal(a.metadata?.title, 'Chrono Trigger');
  assert.equal(b.metadata?.title, 'Chrono Trigger');
});
