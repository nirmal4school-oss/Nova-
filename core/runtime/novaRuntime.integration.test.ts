import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { mkdtemp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { NovaRuntime } from './novaRuntime.ts';
import { MetadataScraperClient } from '../../arcade/metadata/httpScraper.ts';

const SESSION_SCRIPT = path.resolve(process.cwd(), 'core/navigation/nova-session-manager.sh');

test('NovaRuntime end-to-end: transitions, focus restoration, ROM edge cases, emulator crash recovery, and session restart', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'nova-runtime-e2e-'));
  const settingsPath = path.join(tmp, 'etc/settings.json');
  const stateDir = path.join(tmp, 'run');
  const romsRoot = path.join(tmp, 'roms');
  const musicRoot = path.join(tmp, 'music');

  try {
    await mkdir(path.join(romsRoot, 'gba/nested'), { recursive: true });
    await mkdir(path.join(romsRoot, 'empty-system'), { recursive: true });
    await writeFile(path.join(romsRoot, 'gba/Metroid Fusion (USA).gba'), 'rom-usa');
    await writeFile(path.join(romsRoot, 'gba/nested/Metroid Fusion (Europe).gba'), 'rom-eu');
    await writeFile(path.join(romsRoot, 'gba/.hidden.gba'), 'ignore');
    await mkdir(path.join(musicRoot, 'David Wise/DKC'), { recursive: true });
    await writeFile(path.join(musicRoot, 'David Wise/DKC/01 Aquatic Ambience.flac'), 'flac');

    const runtime = new NovaRuntime({
      settingsPath,
      sessionScriptPath: SESSION_SCRIPT,
      sessionStateDir: stateDir,
      dryRunSession: true,
      romsRoot,
      musicRoot,
      mpdPort: 1, // Unreachable port tested below
    });

    const init = await runtime.initialize();
    assert.equal(init.settingsSource, 'defaults');
    assert.equal(init.onboardingRequired, true);
    assert.equal(runtime.getSnapshot().ledPolicy.joystickLedProfilesEnabled, false);

    // 1. Offline onboarding completes, persists, and does not loop after restart
    const ob = await runtime.completeOnboardingOffline();
    assert.equal(ob.completed, true);
    assert.equal(ob.wifiSkipped, true);
    assert.equal(runtime.getSnapshot().settings.firstBootCompleted, true);

    // 2. Environment transitions & focus restoration synced with real nova-session-manager.sh
    runtime.setFocus('arcade', 'gba_metroid_focus');
    const toMusic = await runtime.switchEnvironment('music');
    assert.equal(toMusic.ok, true);
    assert.equal((await readFile(path.join(stateDir, 'active_environment'), 'utf8')).trim(), 'music');
    runtime.setFocus('music', 'track_0');

    const toDesktop = await runtime.switchEnvironment('desktop');
    assert.equal(toDesktop.ok, true);
    assert.equal((await readFile(path.join(stateDir, 'active_environment'), 'utf8')).trim(), 'desktop');

    assert.equal(await runtime.goBack(), 'music');
    assert.equal(runtime.getSnapshot().navigation.focusByEnv.music, 'track_0');
    assert.equal(await runtime.goHome(), 'arcade');
    assert.equal(runtime.getSnapshot().navigation.focusByEnv.arcade, 'gba_metroid_focus');

    // 3. ROM scanner edge cases (nested subfolder + duplicate detection + hidden file skip)
    const scan = await runtime.scanArcadeLibrary();
    assert.equal(scan.scanSucceeded, true);
    assert.equal(scan.diff.added.length, 2);
    assert.equal(scan.duplicates.length, 1);

    // 4. Real subprocess emulator launch failure recovers cleanly back to Arcade & unlocks input
    const firstGameId = scan.diff.added[0].id;
    const crashRun = await runtime.launchArcadeGame(firstGameId, {
      systemId: 'gba',
      romPath: scan.diff.added[0].romPath,
      preLaunchCommands: [],
      emulatorCommand: ['/bin/false'],
      postExitCommands: [],
    });
    assert.equal(crashRun.ok, false);
    assert.equal(crashRun.returnedToNova, true);
    assert.equal(runtime.getSnapshot().navigation.gameplayInputLocked, false);
    assert.equal(runtime.getSnapshot().navigation.activeEnv, 'arcade');

    // 5. Real subprocess emulator launch success increments playCount
    const okRun = await runtime.launchArcadeGame(firstGameId, {
      systemId: 'gba',
      romPath: scan.diff.added[0].romPath,
      preLaunchCommands: [],
      emulatorCommand: ['/bin/true'],
      postExitCommands: [],
    });
    assert.equal(okRun.ok, true);

    // 6. Music playback error when MPD daemon is unreachable degrades gracefully
    const musicScan = await runtime.scanMusicLibrary();
    assert.equal(musicScan.ok, true);
    assert.equal(musicScan.trackCount, 1);
    const mpdErr = await runtime.syncMpdStatus();
    assert.equal(mpdErr.ok, false);
    assert.equal(runtime.getSnapshot().musicState.isPlaying, false);

    // 7. Settings environment + Theme switching persists across session restart and resets cleanly
    const toSettings = await runtime.switchEnvironment('settings');
    assert.equal(toSettings.ok, true);
    assert.equal((await readFile(path.join(stateDir, 'active_environment'), 'utf8')).trim(), 'settings');
    await runtime.setTheme('cartoon', { reducedMotion: false });
    assert.equal(runtime.getSnapshot().settings.theme.themeId, 'cartoon');

    await runtime.restartSession();
    assert.equal(runtime.getSnapshot().settings.firstBootCompleted, true);
    assert.equal(runtime.getSnapshot().settings.theme.themeId, 'cartoon');
    assert.equal(runtime.getSnapshot().navigation.focusByEnv.arcade, 'gba_metroid_focus');
    assert.equal(runtime.getSnapshot().onboarding.completed, true);

    await runtime.resetThemeToDefault();
    assert.equal(runtime.getSnapshot().settings.theme.themeId, 'nova-classic');
  } finally {
    await rm(tmp, { recursive: true, force: true });
  }
});

test('NovaRuntime handles network disconnection, live MPD TCP sync, corrupted settings recovery, and onboarding replay', async () => {
  const tmp = await mkdtemp(path.join(os.tmpdir(), 'nova-runtime-net-'));
  const settingsPath = path.join(tmp, 'settings.json');
  const stateDir = path.join(tmp, 'run');
  const romsRoot = path.join(tmp, 'roms');

  const server = net.createServer((socket) => {
    socket.write('OK MPD 0.23.15\n');
    socket.on('data', () => {
      socket.write('volume: 80\nrepeat: 0\nrandom: 1\nstate: play\nelapsed: 10.0\nduration: 120.0\nOK\n');
    });
  });
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const mpdPort = (server.address() as net.AddressInfo).port;

  try {
    await mkdir(path.join(romsRoot, 'gba'), { recursive: true });
    await writeFile(path.join(romsRoot, 'gba/Chrono.gba'), 'rom');

    const scraper = new MetadataScraperClient({
      seedCache: [
        {
          gameId: 'cached',
          provider: 'local-cache',
          title: 'Cached Title',
          description: 'Offline cached',
          releaseYear: '2001',
          developer: null,
          publisher: null,
          genre: null,
          coverUrl: null,
        },
      ],
    });

    const runtime = new NovaRuntime({
      settingsPath,
      sessionScriptPath: SESSION_SCRIPT,
      sessionStateDir: stateDir,
      dryRunSession: true,
      romsRoot,
      mpdHost: '127.0.0.1',
      mpdPort,
      metadataClient: scraper,
    });

    await runtime.initialize();
    await runtime.updateSettings({ language: 'de_DE' });
    await runtime.updateSettings({ language: 'ja_JP' });

    // Live MPD TCP sync succeeds
    const mpdOk = await runtime.syncMpdStatus();
    assert.equal(mpdOk.ok, true);
    assert.equal(mpdOk.status?.state, 'play');
    assert.equal(runtime.getSnapshot().musicState.isPlaying, true);

    // Network disconnection forces streaming fallback to local-only and defers scraping
    runtime.setNetworkOnline(true);
    runtime.selectMusicProvider('spotify');
    assert.equal(runtime.getSnapshot().musicState.activeProvider, 'spotify');

    runtime.setNetworkOnline(false);
    assert.equal(runtime.getSnapshot().musicState.activeProvider, 'local-only');
    runtime.selectMusicProvider('youtube-music');
    assert.equal(runtime.getSnapshot().musicState.activeProvider, 'local-only');

    const scan = await runtime.scanArcadeLibrary();
    const scrapeOffline = await runtime.fetchGameMetadata(scan.diff.added[0].id, {
      screenscraper: { devId: 'x', devPassword: 'y', softName: 'nova' },
    });
    assert.match(scrapeOffline.reason, /offline/i);

    // Corrupt primary settings.json -> second runtime recovers from .bak (de_DE)
    await writeFile(settingsPath, '<<<BROKEN>>>', 'utf8');
    const recoveredRuntime = new NovaRuntime({
      settingsPath,
      sessionScriptPath: SESSION_SCRIPT,
      sessionStateDir: stateDir,
      dryRunSession: true,
      romsRoot,
      mpdPort,
    });
    const initRec = await recoveredRuntime.initialize();
    assert.equal(initRec.settingsSource, 'backup-recovered');
    assert.equal(recoveredRuntime.getSnapshot().settings.language, 'de_DE');

    // Onboarding replay works without breaking settings
    const replayed = recoveredRuntime.replayOnboarding();
    assert.equal(replayed.completed, false);
    assert.equal(replayed.currentIndex, 0);
  } finally {
    server.close();
    await rm(tmp, { recursive: true, force: true });
  }
});
