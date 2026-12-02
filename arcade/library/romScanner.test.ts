import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectSystemFromPath,
  extractTitleAndRegion,
  filterAndSortGames,
  reconcileRomScan,
  type ArcadeGameRecord,
} from './romScanner';

test('detectSystemFromPath identifies GBA, PS1, and NDS ROMs and rejects unsupported extensions', () => {
  assert.equal(detectSystemFromPath('/roms/gba/Metroid Fusion (USA).gba')?.id, 'gba');
  assert.equal(detectSystemFromPath('/roms/psx/Ridge Racer Type 4 (USA).chd')?.id, 'psx');
  assert.equal(detectSystemFromPath('/roms/nds/Chrono Trigger (USA).nds')?.id, 'nds');
  assert.equal(detectSystemFromPath('/roms/gba/readme.txt'), null);
});

test('extractTitleAndRegion normalizes display title while preserving original ROM filename separately', () => {
  const res = extractTitleAndRegion('Castlevania - Aria of Sorrow (USA) [!].gba');
  assert.equal(res.title, 'Castlevania - Aria of Sorrow');
  assert.equal(res.region, 'USA');
  assert.equal(res.normalizedTitle, 'castlevania aria of sorrow');
});

test('reconcileRomScan preserves cached artwork on failed scan and detects additions/removals safely', () => {
  const existing: ArcadeGameRecord[] = [
    {
      id: 'gba_1',
      systemId: 'gba',
      romPath: '/roms/gba/Metroid Fusion (USA).gba',
      romFilename: 'Metroid Fusion (USA).gba',
      title: 'Metroid Fusion',
      normalizedTitle: 'metroid fusion',
      region: 'USA',
      coverPath: '/var/cache/nova/covers/gba_1.webp',
      isFavourite: true,
      playCount: 5,
      playtimeSeconds: 3600,
      lastPlayedAt: '2026-12-01T10:00:00Z',
      addedAt: '2026-11-20T10:00:00Z',
      isPresent: true,
    },
  ];

  // Transient scan failure must not remove games or artwork
  const failed = reconcileRomScan(existing, [], { scanSucceeded: false });
  assert.equal(failed.markedMissing.length, 0);
  assert.equal(failed.artworkDeletedCount, 0);

  // Valid incremental scan adds new ROM and marks removed ROM missing without deleting artwork
  const ok = reconcileRomScan(
    existing,
    [{ romPath: '/roms/psx/WipEout 3 (Europe).chd', filename: 'WipEout 3 (Europe).chd', sizeBytes: 420_000_000, mtimeMs: 1000 }],
    { scanSucceeded: true, nowIso: '2026-12-02T00:00:00Z' }
  );
  assert.equal(ok.added.length, 1);
  assert.equal(ok.added[0].romFilename, 'WipEout 3 (Europe).chd');
  assert.equal(ok.added[0].title, 'WipEout 3');
  assert.deepEqual(ok.markedMissing, ['gba_1']);
  assert.equal(ok.artworkDeletedCount, 0);
});

test('filterAndSortGames filters by console, favourites, query, and sorts by most-played', () => {
  const games: ArcadeGameRecord[] = [
    {
      id: '1', systemId: 'gba', romPath: '/roms/gba/a.gba', romFilename: 'a.gba',
      title: 'Advance Wars', normalizedTitle: 'advance wars', region: 'USA', coverPath: null,
      isFavourite: true, playCount: 12, playtimeSeconds: 7200, lastPlayedAt: '2026-12-01T12:00:00Z',
      addedAt: '2026-11-01T00:00:00Z', isPresent: true,
    },
    {
      id: '2', systemId: 'psx', romPath: '/roms/psx/b.chd', romFilename: 'b.chd',
      title: 'Gran Turismo 2', normalizedTitle: 'gran turismo 2', region: 'USA', coverPath: null,
      isFavourite: false, playCount: 25, playtimeSeconds: 18000, lastPlayedAt: '2026-12-02T09:00:00Z',
      addedAt: '2026-11-02T00:00:00Z', isPresent: true,
    },
  ];

  const byPlayed = filterAndSortGames(games, { sortBy: 'most-played' });
  assert.equal(byPlayed[0].id, '2');

  const favGba = filterAndSortGames(games, { systemId: 'gba', favouritesOnly: true, query: 'wars' });
  assert.equal(favGba.length, 1);
  assert.equal(favGba[0].title, 'Advance Wars');
});
