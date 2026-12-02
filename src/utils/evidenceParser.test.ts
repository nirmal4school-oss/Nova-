import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyBoardString, parseHardwareProbe } from './evidenceParser';

test('classifyBoardString identifies exact GR36S-MB V1.4 target', () => {
  const res = classifyBoardString('GR36S-MB V1.4-2025-07-30');
  assert.equal(res.classification, 'exact-target');
});

test('classifyBoardString rejects R36 Ultra X to prevent hardware confusion', () => {
  const res = classifyBoardString('R36 Ultra X V1.0');
  assert.equal(res.classification, 'mismatch-r36-ultra-x');
});

test('classifyBoardString distinguishes GR36-MB V1.1 from target V1.4', () => {
  const res = classifyBoardString('GR36-MB V1.1-20250422');
  assert.equal(res.classification, 'mismatch-older-gr36');
});

test('parseHardwareProbe returns not-ready state on empty input', () => {
  const parsed = parseHardwareProbe('');
  assert.equal(parsed.boardClassification, 'unverified');
  assert.equal(parsed.verifiedCount, 0);
  assert.equal(parsed.readyForPhase2, false);
});

test('parseHardwareProbe extracts complete probe evidence and passes Phase 1 gate when artifacts confirmed', () => {
  const sample = `
Linux darkos 4.4.189 #1 SMP PREEMPT aarch64 GNU/Linux
Hardware        : GR36S-MB V1.4-2025-07-30
MemTotal:        994320 kB
--- /sys/class/drm/card0-DSI-1/modes ---
720x720
/usr/lib/aarch64-linux-gnu/libmali-bifrost-g31-g2p0-gbm.so
Bus 001 Device 002: ID 0bda:f179 Realtek Semiconductor Corp. RTL8188FTV 802.11b/g/n
card 0: rk817sound [rk817_sound], device 0: ff320000.i2s-rk817-hifi
N: Name="GO-Super Gamepad"
LED status:blue: brightness=1 max=255 trigger=[none]
mmcblk0p2   10.2G part btrfs  ROOTFS /
`;

  const parsed = parseHardwareProbe(sample, {
    hasStockDtbArchive: true,
    hasSilkscreenCheck: true,
    hasSeparateTestSdCard: true,
    hasLinuxBuildHost: true,
  });

  assert.equal(parsed.boardClassification, 'exact-target');
  assert.equal(parsed.kernelRelease, '4.4.189');
  assert.equal(parsed.architecture, 'aarch64');
  assert.equal(parsed.ramMiB, 971);
  assert.equal(parsed.ramWarning, null);
  assert.equal(parsed.displayMode, '720x720');
  assert.match(parsed.gpuDriver ?? '', /libmali/i);
  assert.match(parsed.wifiDetected ?? '', /RTL8188FTV/i);
  assert.match(parsed.audioCodec ?? '', /RK817/i);
  assert.equal(parsed.inputDevice, 'GO-Super Gamepad');
  assert.equal(parsed.rootFsType, 'btrfs');
  assert.deepEqual(parsed.ledNodes, ['status:blue']);
  assert.equal(parsed.joystickLedSupported, false);
  assert.equal(parsed.readyForPhase2, true);
  assert.equal(parsed.verifiedCount, parsed.totalRequiredCount);
});

test('parseHardwareProbe flags low RAM clones and internal eMMC safety warning', () => {
  const lowRamProbe = `
Hardware: GR36S-MB V1.4-2025-07-30
MemTotal: 491520 kB
720x720
mmcblk1boot0 4M disk
`;
  const parsed = parseHardwareProbe(lowRamProbe);
  assert.equal(parsed.ramMiB, 480);
  assert.ok(parsed.ramWarning !== null);
  assert.equal(parsed.emmcDetected, true);
  const memGate = parsed.gateChecks.find((g) => g.id === 'memory-display');
  assert.equal(memGate?.status, 'warning');
});
