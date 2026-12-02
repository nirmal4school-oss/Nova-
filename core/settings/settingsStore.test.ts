import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  DEFAULT_NOVA_SETTINGS,
  loadSettings,
  saveSettingsAtomically,
  validateAndMergeSettings,
} from './settingsStore.ts';

test('validateAndMergeSettings clamps out-of-range values and preserves safe defaults', () => {
  const merged = validateAndMergeSettings({
    display: { brightnessPercent: 999, sleepTimeoutSec: -50 },
    audio: { volumePercent: 140 },
    storage: { romsRoot: 'relative/path/invalid', artworkCacheMaxMiB: 10 },
    power: { ledPolicy: 'invalid-mode' },
  });

  assert.equal(merged.display.brightnessPercent, 100);
  assert.equal(merged.display.sleepTimeoutSec, 0);
  assert.equal(merged.audio.volumePercent, 100);
  assert.equal(merged.storage.romsRoot, DEFAULT_NOVA_SETTINGS.storage.romsRoot);
  assert.equal(merged.storage.artworkCacheMaxMiB, 64);
  assert.equal(merged.power.ledPolicy, 'safe-off');
  assert.equal(merged.metadata.pauseDuringGameplay, true);
});

test('saveSettingsAtomically persists and recovers from corrupted primary file via .bak', async () => {
  const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'nova-settings-test-'));
  const settingsFile = path.join(tmpDir, 'settings.json');
  try {
    // 1. Save initial valid state
    await saveSettingsAtomically(settingsFile, {
      ...DEFAULT_NOVA_SETTINGS,
      firstBootCompleted: true,
      language: 'en_GB',
      audio: { ...DEFAULT_NOVA_SETTINGS.audio, volumePercent: 55 },
    });

    // 2. Save second update (creates .bak of step 1)
    await saveSettingsAtomically(settingsFile, {
      ...DEFAULT_NOVA_SETTINGS,
      firstBootCompleted: true,
      language: 'fr_FR',
      audio: { ...DEFAULT_NOVA_SETTINGS.audio, volumePercent: 60 },
    });

    const loaded = await loadSettings(settingsFile);
    assert.equal(loaded.source, 'primary');
    assert.equal(loaded.settings.language, 'fr_FR');
    assert.equal(loaded.settings.audio.volumePercent, 60);

    // 3. Simulate power loss corrupting primary file -> must recover from .bak
    await writeFile(settingsFile, '{corrupted json!!!', 'utf8');
    const recovered = await loadSettings(settingsFile);
    assert.equal(recovered.source, 'backup-recovered');
    assert.equal(recovered.settings.language, 'en_GB');
    assert.equal(recovered.settings.audio.volumePercent, 55);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});
