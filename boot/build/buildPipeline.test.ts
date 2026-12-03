import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { readFile, stat, lstat, readlink } from 'node:fs/promises';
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
  assert.match(conf, /NOVA_VERSION="0\.2\.0-alpha"/);
  assert.match(conf, /NOVA_OUTPUT_NAME="NOVA-R36Ultra\.img"/);
  assert.match(conf, /NOVA_OUTPUT_ARCHIVE="NOVA-R36Ultra\.img\.xz"/);
  assert.match(conf, /NOVA_OUTPUT_SHA256="NOVA-R36Ultra\.img\.sha256"/);
  assert.match(conf, /PART_BOOT_SIZE_MIB=256/);
  assert.match(conf, /PART_ROOTFS_SIZE_MIB=8192/);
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

  // Refuses install without --yes confirmation
  await assert.rejects(
    () => execFileAsync('bash', [pkgScript, '--dry-run', 'install', 'htop']),
    (err: { code?: number; stderr?: string }) => {
      assert.equal(err.code, 3);
      assert.match(err.stderr ?? '', /CONFIRMATION REQUIRED/);
      return true;
    }
  );

  // Rejects command/flag injection in package name
  await assert.rejects(
    () => execFileAsync('bash', [pkgScript, '--dry-run', '--yes', 'install', ';rm -rf /']),
    (err: { code?: number; stderr?: string }) => {
      assert.equal(err.code, 2);
      assert.match(err.stderr ?? '', /Invalid Debian package name/);
      return true;
    }
  );

  // Succeeds with --dry-run --yes for valid package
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

test('build-nova-image.sh --validate-stage stages complete rootfs overlay and verifies systemd dependencies', async () => {
  const res = await execFileAsync('bash', [BUILD_SCRIPT, '--validate-stage']);
  assert.match(res.stdout, /Staged \d+ files and 5 verified systemd symlinks/);

  const manifestRaw = await readFile(
    path.join(REPO_ROOT, 'build-work/stage-validation-manifest.json'),
    'utf8'
  );
  const manifest = JSON.parse(manifestRaw);
  assert.equal(manifest.mode, 'validate-stage');
  assert.equal(manifest.diskImageAssembled, false);
  assert.equal(manifest.hardwareVerified, false);
  assert.ok(manifest.stagedFiles >= 35);
  assert.equal(manifest.stagedSymlinks, 5);

  // Verify systemd unit boot ordering, tty1 ownership, and ExecStart binaries exist in staged rootfs
  const stageRoot = path.join(REPO_ROOT, 'build-work/stage-rootfs');
  const sessionUnit = await readFile(
    path.join(stageRoot, 'etc/systemd/system/nova-session.service'),
    'utf8'
  );
  assert.match(sessionUnit, /Type=simple/);
  assert.match(sessionUnit, /User=root/);
  assert.match(sessionUnit, /TTYPath=\/dev\/tty1/);
  assert.match(sessionUnit, /StandardInput=tty/);
  assert.match(sessionUnit, /Conflicts=getty@tty1\.service emulationstation\.service/);
  assert.match(sessionUnit, /ExecStart=\/usr\/bin\/python3 \/opt\/nova\/ui\/nova_shell\.py/);
  assert.match(sessionUnit, /ExecStopPost=\/opt\/nova\/bin\/nova-session-manager\.sh shutdown/);
  assert.match(sessionUnit, /After=.*nova-audio\.service/);
  assert.match(sessionUnit, /After=.*nova-boot-splash\.service/);
  assert.doesNotMatch(sessionUnit, /ExecStop=.*gameplay-enter/);

  // Verify every ExecStart script and native Python shell exists and is executable inside staged rootfs
  const expectedBins = [
    'opt/nova/ui/nova_shell.py',
    'opt/nova/bin/nova-session-manager.sh',
    'opt/nova/bin/nova-desktop-launch.sh',
    'opt/nova/bin/nova-sysctl.sh',
    'opt/nova/bin/nova-pkg.sh',
    'opt/nova/bin/nova-audio-init.sh',
    'opt/nova/bin/nova-power-monitor.sh',
    'opt/nova/bin/nova-boot-splash.sh',
    'opt/nova/bin/nova-r36ultra-probe.sh',
    'opt/nova/runtime/core/runtime/nova-ctl.ts',
    'roms/ports/NOVA Desktop.sh',
    'roms/ports/NOVA Hardware Probe.sh',
  ];
  for (const rel of expectedBins) {
    const info = await stat(path.join(stageRoot, rel));
    assert.ok(info.isFile(), `Expected staged file: ${rel}`);
    assert.ok((info.mode & 0o111) !== 0, `Expected executable mode on: ${rel}`);
  }

  // Verify RK3326 hardware-verified Xorg configs & custom Openbox menu for user ark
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

  // Verify least-privilege udev rules, themeEngine, boot profile, evidence inventory & device profile JSON are staged cleanly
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
