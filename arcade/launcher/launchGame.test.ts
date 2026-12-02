import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { buildEmulatorLaunchPlan } from './launchGame.ts';
import { backupEmulatorConfigIfPresent, executeLaunchPlan } from './runEmulator.ts';

test('buildEmulatorLaunchPlan maps verified systems and returns null for unknown systems', () => {
  const gba = buildEmulatorLaunchPlan('gba', '/roms/gba/Metroid Fusion (USA).gba');
  assert.ok(gba);
  assert.equal(gba.emulatorCommand[0], '/usr/local/bin/retroarch');
  assert.equal(gba.emulatorCommand[3], '/roms/gba/Metroid Fusion (USA).gba');
  assert.equal(buildEmulatorLaunchPlan('unknown-console', '/roms/x.rom'), null);
});

test('executeLaunchPlan fails cleanly when ROM path does not exist', async () => {
  const result = await executeLaunchPlan({
    systemId: 'gba',
    romPath: '/nonexistent/missing-game.gba',
    preLaunchCommands: [],
    emulatorCommand: ['/bin/true'],
    postExitCommands: [],
  });

  assert.equal(result.ok, false);
  assert.equal(result.returnedToNova, true);
  assert.match(result.error ?? '', /not accessible/);
});

test('executeLaunchPlan runs real subprocess and always executes post-exit recovery hooks on failure', async () => {
  const tmpDir = await mkdtemp(path.join(os.tmpdir(), 'nova-emu-test-'));
  const romFile = path.join(tmpDir, 'test.gba');
  const cfgFile = path.join(tmpDir, 'retroarch.cfg');
  try {
    await writeFile(romFile, 'dummy-rom');
    await writeFile(cfgFile, 'input_driver = "udev"\n');

    // Verify original emulator config backup preserves first copy
    const bak = await backupEmulatorConfigIfPresent(cfgFile);
    assert.equal(bak, `${cfgFile}.nova-backup`);
    assert.equal(await readFile(bak!, 'utf8'), 'input_driver = "udev"\n');

    // Simulate emulator crashing with exit code 1 -> post-exit hook MUST still run
    const crashed = await executeLaunchPlan({
      systemId: 'gba',
      romPath: romFile,
      preLaunchCommands: ['/bin/true'],
      emulatorCommand: ['/bin/false'],
      postExitCommands: ['/bin/true'],
    });

    assert.equal(crashed.ok, false);
    assert.equal(crashed.exitCode, 1);
    assert.equal(crashed.returnedToNova, true);
    assert.equal(crashed.preHookResults.length, 1);
    assert.equal(crashed.postHookResults.length, 1);
    assert.equal(crashed.postHookResults[0].exitCode, 0);

    // Simulate clean exit 0
    const clean = await executeLaunchPlan({
      systemId: 'gba',
      romPath: romFile,
      preLaunchCommands: ['/bin/true'],
      emulatorCommand: ['/bin/true'],
      postExitCommands: ['/bin/true'],
    });
    assert.equal(clean.ok, true);
    assert.equal(clean.exitCode, 0);
  } finally {
    await rm(tmpDir, { recursive: true, force: true });
  }
});
