import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm, readdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { scanRomDirectory } from './fsRomScanner.ts';

test('scanRomDirectory scans real folders, detects duplicates, and never renames ROM files', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'nova-roms-test-'));
  try {
    await mkdir(path.join(root, 'gba'), { recursive: true });
    await mkdir(path.join(root, 'psx'), { recursive: true });
    await writeFile(path.join(root, 'gba', 'Metroid Fusion (USA).gba'), 'fake-rom-bytes');
    await writeFile(path.join(root, 'gba', 'Metroid Fusion (Europe).gba'), 'fake-rom-bytes-eu');
    await writeFile(path.join(root, 'gba', '.DS_Store'), 'ignore-me');
    await writeFile(path.join(root, 'gba', 'readme.txt'), 'ignore-txt');
    await writeFile(path.join(root, 'psx', 'WipEout 3 (Europe).chd'), 'fake-chd');

    const res = await scanRomDirectory(root, [], { nowIso: '2026-12-02T00:00:00Z' });
    assert.equal(res.scanSucceeded, true);
    assert.equal(res.diff.added.length, 3);
    assert.equal(res.duplicates.length, 1);
    assert.equal(res.duplicates[0].systemId, 'gba');
    assert.equal(res.duplicates[0].normalizedTitle, 'metroid fusion');
    assert.equal(res.duplicates[0].romPaths.length, 2);

    // Verify original ROM filenames were never modified
    const gbaFiles = await readdir(path.join(root, 'gba'));
    assert.ok(gbaFiles.includes('Metroid Fusion (USA).gba'));
    assert.ok(gbaFiles.includes('Metroid Fusion (Europe).gba'));
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});

test('scanRomDirectory returns scanSucceeded=false and preserves library when storage path is missing', async () => {
  const res = await scanRomDirectory('/nonexistent/nova/roms/path/12345', [
    {
      id: 'gba_1',
      systemId: 'gba',
      romPath: '/roms/gba/Test.gba',
      romFilename: 'Test.gba',
      title: 'Test',
      normalizedTitle: 'test',
      region: null,
      coverPath: '/cache/gba_1.jpg',
      isFavourite: true,
      playCount: 3,
      playtimeSeconds: 1200,
      lastPlayedAt: null,
      addedAt: '2026-12-01T00:00:00Z',
      isPresent: true,
    },
  ]);

  assert.equal(res.scanSucceeded, false);
  assert.equal(res.diff.markedMissing.length, 0);
  assert.equal(res.diff.artworkDeletedCount, 0);
});
