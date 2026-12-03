import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, stat, lstat, readlink, access } from 'node:fs/promises';
import path from 'node:path';

const execFileAsync = promisify(execFile);
const REPO_ROOT = process.cwd();
const BUILD_SCRIPT = path.join(REPO_ROOT, 'boot/build/build-nova-image.sh');

test('build-nova-image.sh argument validation accepts --help and rejects unknown flags with exit code 2', async () => {
  const helpRes = await execFileAsync('bash', [BUILD_SCRIPT, '--help']);
  assert.match(helpRes.stdout, /--validate-stage/);

  await assert.rejects(
    () => execFileAsync('bash', [BUILD_SCRIPT, '--nonexistent-flag']),
    (err: { code?: number; stderr?: string }) => {
      assert.equal(err.code, 2);
      assert.match(err.stderr ?? '', /Unknown argument/);
      return true;
    }
  );
});

test('build-nova-image.sh --fetch-base blocks unpinned URL or SHA-256 checksums', async () => {
  await assert.rejects(
    () => execFileAsync('bash', [BUILD_SCRIPT, '--fetch-base']),
    (err: { code?: number; stderr?: string }) => {
      assert.equal(err.code, 15);
      assert.match(err.stderr ?? '', /UPSTREAM_BASE_URL and UPSTREAM_BASE_SHA256 must be pinned/);
      return true;
    }
  );
});

test('nova-build.conf and 32 GB partition template preserve Rockchip 16 MiB U-Boot offset and valid budgets', async () => {
  const conf = await readFile(path.join(REPO_ROOT, 'boot/build/nova-build.conf'), 'utf8');
  assert.match(conf, /NOVA_VERSION="1\.0\.0"/);
  assert.match(conf, /NOVA_OUTPUT_NAME="NOVA-R36Ultra\.img"/);
  assert.match(conf, /NOVA_OUTPUT_ARCHIVE="NOVA-R36Ultra\.img\.xz"/);
  assert.match(conf, /NOVA_OUTPUT_SHA256="NOVA-R36Ultra\.img\.sha256"/);
  assert.match(conf, /NOVA_SETTINGS_PATH="\/var\/lib\/nova\/settings\.json"/);
  assert.match(conf, /PART_BOOT_SIZE_MIB=256/);
  assert.match(conf, /PART_ROOTFS_SIZE_MIB=8192/);
  assert.match(conf, /"python3-pygame"/);
  assert.match(conf, /"tint2"/);
  assert.match(conf, /"netsurf-gtk"/);
  assert.match(conf, /"matchbox-keyboard"/);

  const sfdisk = await readFile(path.join(REPO_ROOT, 'boot/partitions/r36-ultra-32gb.sfdisk.tmpl'), 'utf8');
  assert.match(sfdisk, /start=32768,\s*size=524288,\s*type=c,\s*bootable/);
  assert.match(sfdisk, /start=557056,\s*size=16777216,\s*type=83/);
  assert.match(sfdisk, /start=17334272,\s*type=7/);
});

test('nova-sysctl.sh hardware control bridge passes syntax check, --dry-run, gpu, and diagnostics commands safely', async () => {
  const sysctl = path.join(REPO_ROOT, 'core/services/nova-sysctl.sh');
  await execFileAsync('bash', ['-n', sysctl]);
  const volRes = await execFileAsync('bash', [sysctl, '--dry-run', 'volume', '150']);
  assert.match(volRes.stdout, /amixer -q sset Playback 100%/);
  const blRes = await execFileAsync('bash', [sysctl, '--dry-run', 'brightness', '5']);
  assert.match(blRes.stdout, /set backlight 10%/);
  const pwrRes = await execFileAsync('bash', [sysctl, '--dry-run', 'power', 'shutdown']);
  assert.match(pwrRes.stdout, /systemctl poweroff/);
  const gpuRes = await execFileAsync('bash', [sysctl, 'gpu']);
  assert.match(gpuRes.stdout, /acceleration_mode=(hardware|software-fallback|unverified)/);
  const diagRes = await execFileAsync('bash', [sysctl, 'diagnostics']);
  assert.match(diagRes.stdout, /kernel=/);
});

test('nova-pkg.sh enforces confirmation guards, rejects malformed package names, and supports --dry-run', async () => {
  const pkgScript = path.join(REPO_ROOT, 'core/services/nova-pkg.sh');
  await execFileAsync('bash', ['-n', pkgScript]);

  await assert.rejects(
    () => execFileAsync('bash', [pkgScript, '--dry-run', 'install', 'htop']),
    (err: { code?: number; stderr?: string }) => {
      assert.equal(err.code, 3);
      assert.match(err.stderr ?? '', /CONFIRMATION REQUIRED/);
      return true;
    }
  );

  await assert.rejects(
    () => execFileAsync('bash', [pkgScript, '--dry-run', '--yes', 'install', ';rm -rf /']),
    (err: { code?: number; stderr?: string }) => {
      assert.equal(err.code, 2);
      assert.match(err.stderr ?? '', /Invalid Debian package name/);
      return true;
    }
  );

  const okInstall = await execFileAsync('bash', [pkgScript, '--dry-run', '--yes', 'install', 'netsurf-gtk']);
  assert.match(okInstall.stdout, /apt-get install -y --no-install-recommends netsurf-gtk/);
});

test('build-nova-image.sh rejects R36 Ultra X DTB and flash-nova-sd.sh defaults to safe non-destructive mode', async () => {
  await assert.rejects(
    () =>
      execFileAsync('bash', [BUILD_SCRIPT, '--smoke-test'], {
        env: { ...process.env, TARGET_DTB_INSTALL_NAME: 'rk3326-r36ultrax-linux.dtb' },
      }),
    (err: { stderr?: string }) => {
      assert.match(err.stderr ?? '', /Refusing R36 Ultra X DTB/);
      return true;
    }
  );

  const flashScript = path.join(REPO_ROOT, 'scripts/build/flash-nova-sd.sh');
  const helpRes = await execFileAsync('bash', [flashScript, '--help']);
  assert.match(helpRes.stdout, /NOVA-R36Ultra\.img\.xz/);
  assert.match(helpRes.stdout, /--list-removable/);
  const listRes = await execFileAsync('bash', [flashScript, '--list-removable']);
  assert.match(listRes.stdout, /Removable Storage Drives Detected/);
});

test('build-nova-image.sh --validate-stage stages lean rootfs overlay (zero .ts bloat) and verifies systemd dependencies', async () => {
  const res = await execFileAsync('bash', [BUILD_SCRIPT, '--validate-stage']);
  assert.match(res.stdout, /Staged \d+ files and 5 verified systemd symlinks/);

  const manifestRaw = await readFile(
    path.join(REPO_ROOT, 'build-work/stage-validation-manifest.json'),
    'utf8'
  );
  const manifest = JSON.parse(manifestRaw);
  assert.equal(manifest.mode, 'validate-stage');
  assert.equal(manifest.version, '1.0.0');
  assert.equal(manifest.diskImageAssembled, false);
  assert.equal(manifest.hardwareVerified, false);
  assert.ok(manifest.stagedFiles >= 30);
  assert.equal(manifest.stagedSymlinks, 5);

  const stageRoot = path.join(REPO_ROOT, 'build-work/stage-rootfs');

  // Verify NO uncompiled TypeScript .ts files were staged into /opt/nova/runtime/
  await assert.rejects(() => access(path.join(stageRoot, 'opt/nova/runtime')));

  // Verify shared JSON config exists in both default & active /var/lib/nova/settings.json paths
  const defaultCfg = JSON.parse(await readFile(path.join(stageRoot, 'opt/nova/config/default-settings.json'), 'utf8'));
  const varCfg = JSON.parse(await readFile(path.join(stageRoot, 'var/lib/nova/settings.json'), 'utf8'));
  assert.equal(defaultCfg.theme.themeId, 'nova-classic');
  assert.equal(varCfg.theme.themeId, 'nova-classic');

  // Verify systemd unit boot ordering, tty1 ownership, RestartSec=1, and ExecStart binaries exist in staged rootfs
  const sessionUnit = await readFile(
    path.join(stageRoot, 'etc/systemd/system/nova-session.service'),
    'utf8'
  );
  assert.match(sessionUnit, /Type=simple/);
  assert.match(sessionUnit, /User=root/);
  assert.match(sessionUnit, /TTYPath=\/dev\/tty1/);
  assert.match(sessionUnit, /StandardInput=tty/);
  assert.match(sessionUnit, /Conflicts=getty@tty1\.service emulationstation\.service/);
  assert.match(sessionUnit, /ExecStart=\/opt\/nova\/bin\/nova-shell-launch\.sh/);
  assert.match(sessionUnit, /ExecStopPost=\/opt\/nova\/bin\/nova-session-manager\.sh shutdown/);
  assert.match(sessionUnit, /RestartSec=1/);
  assert.match(sessionUnit, /After=.*nova-audio\.service/);
  assert.match(sessionUnit, /After=.*nova-boot-splash\.service/);
  assert.doesNotMatch(sessionUnit, /ExecStop=.*gameplay-enter/);

  // Verify build-nova-image.sh passes non-interactive dpkg conffile preservation options
  const buildScriptSrc = await readFile(BUILD_SCRIPT, 'utf8');
  assert.match(buildScriptSrc, /--force-confdef/);
  assert.match(buildScriptSrc, /--force-confold/);

  // Verify every ExecStart script, native Python shell, and EASYROMS recovery launcher exists & is executable
  const expectedBins = [
    'opt/nova/ui/nova_shell.py',
    'opt/nova/bin/nova-shell-launch.sh',
    'opt/nova/bin/nova-session-manager.sh',
    'opt/nova/bin/nova-desktop-launch.sh',
    'opt/nova/bin/nova-sysctl.sh',
    'opt/nova/bin/nova-pkg.sh',
    'opt/nova/bin/nova-audio-init.sh',
    'opt/nova/bin/nova-power-monitor.sh',
    'opt/nova/bin/nova-boot-splash.sh',
    'opt/nova/bin/nova-r36ultra-probe.sh',
    'roms/ports/NOVA Desktop.sh',
    'roms/ports/NOVA Hardware Probe.sh',
  ];
  for (const rel of expectedBins) {
    const info = await stat(path.join(stageRoot, rel));
    assert.ok(info.isFile(), `Expected staged file: ${rel}`);
    assert.ok((info.mode & 0o111) !== 0, `Expected executable mode on: ${rel}`);
  }

  // Verify RK3326 hardware-verified Xorg configs & canonical Openbox menu for user ark
  const xwrapper = await readFile(path.join(stageRoot, 'etc/X11/Xwrapper.config'), 'utf8');
  assert.match(xwrapper, /allowed_users=anybody/);
  assert.match(xwrapper, /needs_root_rights=yes/);
  const modesetting = await readFile(
    path.join(stageRoot, 'etc/X11/xorg.conf.d/20-modesetting.conf'),
    'utf8'
  );
  assert.match(modesetting, /Driver "modesetting"/);
  assert.match(modesetting, /Option "AccelMethod" "none"/);

  const arkMenu = await readFile(path.join(stageRoot, 'home/ark/.config/openbox/menu.xml'), 'utf8');
  assert.match(arkMenu, /lxterminal -e ncmpcpp/);
  assert.match(arkMenu, /pcmanfm/);
  assert.match(arkMenu, /Return to Arcade\/NOVA Shell/);

  // Verify 1:1 file size parity between canonical repo sources and fresh staged rootfs
  const parityPairs: Array<[string, string]> = [
    ['core/ui/nova_shell.py', 'opt/nova/ui/nova_shell.py'],
    ['core/desktop/openbox/menu.xml', 'etc/xdg/openbox/menu.xml'],
    ['core/desktop/openbox/rc.xml', 'etc/xdg/openbox/rc.xml'],
    ['core/desktop/openbox/tint2rc', 'etc/xdg/openbox/tint2rc'],
    ['core/desktop/openbox/controller-desktop.gptk', 'etc/nova/controller-desktop.gptk'],
    ['music/playback/mpd.conf', 'etc/mpd.conf'],
  ];
  for (const [srcRel, dstRel] of parityPairs) {
    const srcStat = await stat(path.join(REPO_ROOT, srcRel));
    const dstStat = await stat(path.join(stageRoot, dstRel));
    assert.equal(dstStat.size, srcStat.size, `Staged file size mismatch for ${srcRel} -> ${dstRel}`);
  }

  // Verify unified controller-desktop.gptk matches nova-desktop-launch.sh mapping exactly
  const gptk = await readFile(path.join(stageRoot, 'etc/nova/controller-desktop.gptk'), 'utf8');
  assert.match(gptk, /a = mouse_left/);
  assert.match(gptk, /b = mouse_right/);
  assert.match(gptk, /x = enter/);
  assert.match(gptk, /y = backspace/);
  assert.match(gptk, /l2 = mouse_wheel_down/);
  assert.match(gptk, /r2 = mouse_wheel_up/);

  // Verify MPD uses /roms/music + shared non-exclusive ALSA default + software mixer
  const mpdConf = await readFile(path.join(stageRoot, 'etc/mpd.conf'), 'utf8');
  assert.match(mpdConf, /music_directory\s+"\/roms\/music"/);
  assert.match(mpdConf, /device\s+"default"/);
  assert.match(mpdConf, /mixer_type\s+"software"/);
  assert.doesNotMatch(mpdConf, /device\s+"hw:/);

  // Verify udev rules, boot profile template & device profile JSON are staged cleanly
  const udevInfo = await stat(path.join(stageRoot, 'etc/udev/rules.d/99-nova-r36ultra.rules'));
  assert.ok(udevInfo.isFile());
  const bootTmpl = await readFile(path.join(stageRoot, 'etc/nova/r36-ultra-boot.ini.tmpl'), 'utf8');
  assert.match(bootTmpl, /root=LABEL=@PART_ROOTFS_LABEL@/);
  assert.match(bootTmpl, /net\.ifnames=0/);
  const profileRaw = await readFile(path.join(stageRoot, 'etc/nova/device-profile.json'), 'utf8');
  const profile = JSON.parse(profileRaw);
  assert.equal(profile.safetyPolicies.joystickLedProfilesEnabled, false);

  // Verify relative systemd symlink resolves cleanly
  const symlinkPath = path.join(
    stageRoot,
    'etc/systemd/system/multi-user.target.wants/nova-session.service'
  );
  const linkInfo = await lstat(symlinkPath);
  assert.ok(linkInfo.isSymbolicLink());
  assert.equal(await readlink(symlinkPath), '../nova-session.service');
});
