export type VerificationStatus =
  | 'physically-verified'
  | 'source-verified'
  | 'device-tree-verified'
  | 'inferred'
  | 'unknown'
  | 'unsupported';

export type PhaseStatus =
  | 'NOT STARTED'
  | 'IN PROGRESS'
  | 'BLOCKED'
  | 'IMPLEMENTED'
  | 'TESTED'
  | 'VERIFIED ON HARDWARE';

export interface SubsystemAuditRow {
  id: string;
  subsystem: string;
  targetSpec: string;
  status: VerificationStatus;
  upstreamEvidence: string;
  sourceFiles: string[];
  reuseDecision: string;
  missingEvidence: string;
  riskLevel: 'Low' | 'Medium' | 'High';
}

export interface HostCapabilityItem {
  capability: string;
  aiStudioStatus: 'Available' | 'Unavailable';
  observedOutput: string;
  phaseImpact: string;
}

export interface UpstreamFinding {
  id: string;
  title: string;
  severity: 'Critical' | 'Important' | 'Verified';
  fileRef: string;
  summary: string;
  engineeringImpact: string;
}

export interface PhaseTrackerItem {
  number: number;
  title: string;
  status: PhaseStatus;
  hardwareVerified: boolean;
  buildVerified: boolean;
  testSummary: string;
  deliverables: string[];
  blocker: string | null;
}

export interface CrossOsBootDiffRow {
  parameter: string;
  emuelecSupplied: string;
  darkosreUpstream: string;
  riskNote: string;
}

export const UPSTREAM_REPO_META = {
  repo: 'southoz/dArkOSRE-R36',
  url: 'https://github.com/southoz/dArkOSRE-R36',
  branch: 'main',
  pushedAt: '2026-05-01T09:11:45Z',
  repoSizeMB: 891.8,
  license: 'None declared at root (license: null)',
  latestReleaseTag: 'dArkOSRE-R36(03082026)',
  targetBoardCandidate: 'GR36S-MB V1.4-2025-07-30',
  targetDeviceName: 'R36 Ultra (original)',
  gitGr36EntryFound: 'GR36-MB V1.1-20250422',
};

export const MASTER_PHASES: PhaseTrackerItem[] = [
  {
    number: 1,
    title: 'Hardware & Upstream Audit',
    status: 'BLOCKED',
    hardwareVerified: false,
    buildVerified: true,
    testSummary: 'FDT binary parser (3/3) + Evidence parser (6/6) + probe bash -n passed',
    deliverables: [
      'documentation/phase1-upstream-audit.md',
      'documentation/phase1-dtb-comparison.md',
      'documentation/hardware-compatibility.md',
      'hardware/probes/nova-r36ultra-probe.sh',
      'hardware/probes/inspect-dtb.ts',
    ],
    blocker: 'Binary rk3326-evb-lp3-v12-linux.dtb not attached; live nova-r36ultra-probe.sh output pending.',
  },
  {
    number: 2,
    title: 'NOVA OS Architecture & Bootable Base',
    status: 'BLOCKED',
    hardwareVerified: false,
    buildVerified: false,
    testSummary: 'nova-session-manager.sh bash -n passed; systemd unit authored',
    deliverables: [
      'documentation/architecture.md',
      'core/navigation/nova-session-manager.sh',
      'core/navigation/systemd/nova-session.service',
    ],
    blocker: 'Depends on Phase 1 DTB + GPU stack (libmali vs Panfrost) and external x86_64 Linux host.',
  },
  {
    number: 3,
    title: 'Reproducible Build System',
    status: 'BLOCKED',
    hardwareVerified: false,
    buildVerified: false,
    testSummary: 'build-nova-image.sh bash -n & --dry-run executed (honestly flags gVisor host limit)',
    deliverables: [
      'boot/build/nova-build.conf',
      'boot/build/build-nova-image.sh',
      'documentation/build-guide.md',
      'documentation/recovery.md',
    ],
    blocker: 'Requires external x86_64 Linux host with /dev/loop*, kpartx, btrfs-progs, exfatprogs, qemu-aarch64-static.',
  },
  {
    number: 4,
    title: 'Arcade Environment',
    status: 'TESTED',
    hardwareVerified: false,
    buildVerified: true,
    testSummary: 'ROM scanner (4/4) + Metadata/Cache adapters (3/3) + 720x720 Simulator verified',
    deliverables: [
      'arcade/library/schema.sql',
      'arcade/library/romScanner.ts',
      'arcade/metadata/providers.ts',
      'arcade/launcher/launchGame.ts',
    ],
    blocker: 'Native ARM64 renderer lock awaits Phase 1 GPU driver proof.',
  },
  {
    number: 5,
    title: 'Music Environment',
    status: 'TESTED',
    hardwareVerified: false,
    buildVerified: true,
    testSummary: 'Music queue/repeat/provider engine (3/3) + ARM64 streaming matrix authored',
    deliverables: [
      'music/musicEngine.ts',
      'music/streaming-compatibility.md',
    ],
    blocker: 'Physical ALSA SPK_HP routing & 1 GB RAM streaming benchmarks require hardware.',
  },
  {
    number: 6,
    title: 'Desktop Environment (Openbox)',
    status: 'IMPLEMENTED',
    hardwareVerified: false,
    buildVerified: true,
    testSummary: 'Openbox rc.xml, menu.xml, autostart authored; on-demand switcher wired',
    deliverables: [
      'desktop/openbox/rc.xml',
      'desktop/openbox/menu.xml',
      'desktop/openbox/autostart',
    ],
    blocker: 'ARM64 X11/Openbox 720x720 scaling & browser RAM footprint unverified on hardware.',
  },
  {
    number: 7,
    title: 'System Experience & Hardware Integration',
    status: 'TESTED',
    hardwareVerified: false,
    buildVerified: true,
    testSummary: 'Onboarding offline flow & LED safety policy (2/2) passed',
    deliverables: [
      'onboarding/onboardingFlow.ts',
      'core/led/ledPolicy.ts',
    ],
    blocker: 'Physical brightness sysfs, controller keycodes, and LED sysfs unverified.',
  },
  {
    number: 8,
    title: 'Testing, Optimisation & Release',
    status: 'IN PROGRESS',
    hardwareVerified: false,
    buildVerified: false,
    testSummary: 'All software unit tests, shell syntax, TypeScript & headless browser checks executed',
    deliverables: [
      'documentation/NOVA-OS-MASTER-STATUS.md',
      'documentation/testing.md',
      'documentation/release-notes.md',
    ],
    blocker: 'Physical cold boot, FPS, RAM, battery, thermal & SHA256 image release tests pending.',
  },
];

export const CROSS_OS_BOOT_DIFF: CrossOsBootDiffRow[] = [
  {
    parameter: 'Bootloader Script',
    emuelecSupplied: 'ODROIDGOA-UBOOT-CONFIG → sysboot mmc 1:1 /extlinux/*.conf',
    darkosreUpstream: 'odroidgoa-uboot-config → direct load mmc 1:1 + booti',
    riskNote: 'Different U-Boot handoff models; never mix extlinux.conf and booti scripts without testing.',
  },
  {
    parameter: 'Kernel & Initrd',
    emuelecSupplied: 'LINUX /KERNEL (monolithic EmuELEC kernel)',
    darkosreUpstream: 'Image (0x02000000) + uInitrd (0x01100000)',
    riskNote: 'Kernel branches differ; EmuELEC DTB bindings may fail on Debian/dArkOS kernel.',
  },
  {
    parameter: 'Device Tree (DTB)',
    emuelecSupplied: 'FDT /rk3326-evb-lp3-v12-linux.dtb (binary not yet uploaded)',
    darkosreUpstream: 'rk3326-r36s-linux.dtb + rg351v-uboot.dtb (git main has V1.1 only)',
    riskNote: 'Requires binary DTB inspection before reusing any display, audio, or PMIC nodes.',
  },
  {
    parameter: 'Console Rotation',
    emuelecSupplied: 'fbcon=rotate:3 (270° clockwise)',
    darkosreUpstream: 'fbcon=rotate:0 (0° upright)',
    riskNote: 'Critical display orientation discrepancy — verify native panel scan direction in DTB.',
  },
  {
    parameter: 'Root / Storage Args',
    emuelecSupplied: 'boot=UUID=0503-1725 disk=UUID=ebc53d1d-451d-4b72-8681-1adb08788161',
    darkosreUpstream: 'root=LABEL=ROOTFS (btrfs in fstab.exfat) + LABEL=EASYROMS (exfat)',
    riskNote: 'NOVA OS targets LABEL=ROOTFS + separate exFAT EASYROMS to keep ROMs isolated.',
  },
  {
    parameter: 'Network & Remote',
    emuelecSupplied: 'net.iframes=0 (clone typo for net.ifnames=0) + ssh enabled',
    darkosreUpstream: 'net.ifnames=0 (valid kernel parameter)',
    riskNote: 'Use EmuELEC ssh to run nova-r36ultra-probe.sh read-only; keep valid net.ifnames=0 in NOVA OS.',
  },
];

export const HOST_CAPABILITIES: HostCapabilityItem[] = [
  {
    capability: 'GitHub Read-Only Source Inspection',
    aiStudioStatus: 'Available',
    observedOutput: 'HTTP/2 200 to api.github.com and raw.githubusercontent.com; wiki cloned',
    phaseImpact: 'Phase 1 upstream audit completed from live repository files.',
  },
  {
    capability: 'FDT v17 Binary DTB Parsing & Unit Tests',
    aiStudioStatus: 'Available',
    observedOutput: 'Parsed real 92,791 B GR36-MB V1.1 DTB in 19 ms; node:test suites pass',
    phaseImpact: 'Can inspect uploaded EmuELEC & ArkOS .dtb binaries immediately.',
  },
  {
    capability: 'Loop Devices & Raw Disk Mounting (/dev/loop*)',
    aiStudioStatus: 'Unavailable',
    observedOutput: 'Linux 4.19.0-gvisor: /dev/loop* not present; kpartx/parted/sfdisk absent',
    phaseImpact: 'Phase 3 raw .img.xz assembly must execute on an external x86_64 Linux host.',
  },
  {
    capability: 'ARM64 Chroot & Physical R36 Ultra Hardware',
    aiStudioStatus: 'Unavailable',
    observedOutput: 'No qemu-aarch64-static, btrfs-progs, exfatprogs, dtc, xz, or physical unit',
    phaseImpact: 'Bootability, FPS, Wi-Fi, audio & suspend require real R36 Ultra testing.',
  },
];

export const SUBSYSTEM_MATRIX: SubsystemAuditRow[] = [
  {
    id: 'board-soc',
    subsystem: 'PCB Revision & SoC',
    targetSpec: 'GR36S-MB V1.4-2025-07-30 · RK3326-class',
    status: 'inferred',
    upstreamEvidence:
      'Physical R36 Ultra boots EmuELEC (rk3326-evb-lp3-v12-linux.dtb). dArkOSRE-R36 README/Beta lists GR36S-MB V1.4-2025-07-30 (clone), while git main only commits GR36-MB V1.1-20250422.',
    sourceFiles: [
      'hardware/evidence/supplied-extlinux.conf',
      'README.md',
      'wiki/Beta-Testing.md',
      'files/BOOT/dtb/clone/GR36-MB V1.1-20250422/',
    ],
    reuseDecision:
      'Do NOT reuse GR36-MB V1.1 or EmuELEC DTBs blindly on Debian/ArkOS without binary diffing.',
    missingEvidence:
      'PCB silkscreen confirmation + /proc/cpuinfo Hardware line + uploaded rk3326-evb-lp3-v12-linux.dtb.',
    riskLevel: 'High',
  },
  {
    id: 'boot-chain',
    subsystem: 'Bootloader & Boot Config',
    targetSpec: 'EmuELEC sysboot/extlinux vs ArkOS booti/boot.ini',
    status: 'source-verified',
    upstreamEvidence:
      'Supplied boot.ini uses ODROIDGOA-UBOOT-CONFIG + sysboot to /extlinux/*.conf (FDT /rk3326-evb-lp3-v12-linux.dtb). Upstream dArkOSRE-R36 boot.ini loads Image + uInitrd + rk3326-r36s-linux.dtb via booti.',
    sourceFiles: [
      'hardware/evidence/supplied-boot.ini',
      'hardware/evidence/supplied-extlinux.conf',
      'files/BOOT/boot.ini',
    ],
    reuseDecision:
      'Preserve upstream dArkOSRE-R36 boot.ini verbatim on Debian base; keep untouched backup of stock boot partition.',
    missingEvidence:
      'Actual ArkOS-installed BOOT partition listing and lsblk output confirming eMMC absence/presence.',
    riskLevel: 'Medium',
  },
  {
    id: 'display-panel',
    subsystem: 'Display Panel & Rotation',
    targetSpec: '720x720 MIPI DSI · EmuELEC rotate:3 vs ArkOS rotate:0',
    status: 'physically-verified',
    upstreamEvidence:
      'Display confirmed working on physical R36 Ultra under EmuELEC (fbcon=rotate:3). Upstream V1.1 DTB uses /dsi@ff450000/panel@0 (elida,kd35t133, simple-panel-dsi).',
    sourceFiles: [
      'hardware/evidence/supplied-extlinux.conf',
      'files/ROOTFS/usr/local/bin/r36_config/video/720x720.ini',
      'files/BOOT/dtb/clone/GR36-MB V1.1-20250422/rk3326-r36s-linux.dtb',
    ],
    reuseDecision:
      'Panel works physically under EmuELEC, but exact DSI init timings & rotation for Debian kernel remain unverified.',
    missingEvidence:
      'Binary rk3326-evb-lp3-v12-linux.dtb + /sys/class/drm/*/modes output on target device.',
    riskLevel: 'High',
  },
  {
    id: 'controls-input',
    subsystem: 'Physical Controls & Analog Sticks',
    targetSpec: 'D-Pad, ABXY, dual sticks, shoulders, FN/Menu',
    status: 'physically-verified',
    upstreamEvidence:
      'Controls confirmed working on physical R36 Ultra under EmuELEC. Upstream V1.1 DTB & es_input.cfg bind odroidgo3-joypad ("GO-Super Gamepad", 16 buttons + 4 axes) + ogage.',
    sourceFiles: [
      'files/ROOTFS/etc/emulationstation/es_input.cfg',
      'files/ROOTFS/usr/local/bin/ogage',
      'files/BOOT/dtb/clone/GR36-MB V1.1-20250422/rk3326-r36s-linux.dtb',
    ],
    reuseDecision:
      'High confidence for odroidgo3-joypad reuse; verify FN/Menu keycode and axis polarity before locking hotkeys.',
    missingEvidence:
      '/proc/bus/input/devices and evtest/jstest capture on physical R36 Ultra.',
    riskLevel: 'Low',
  },
  {
    id: 'audio-codec',
    subsystem: 'Audio Codec & Routing',
    targetSpec: 'Speaker + 3.5 mm headphone jack (RK817)',
    status: 'physically-verified',
    upstreamEvidence:
      'Audio confirmed working on physical R36 Ultra under EmuELEC. Upstream Beta-Testing.md marks GPIO Spk/Hp verified for GR36S-MB V1.4 (rockchip,rk817-codec, SPK_HP).',
    sourceFiles: [
      'wiki/Beta-Testing.md',
      'files/ROOTFS/usr/local/bin/r36_config.sh',
      'files/BOOT/dtb/clone/GR36-MB V1.1-20250422/rk3326-r36s-linux.dtb',
    ],
    reuseDecision:
      'Reuse r36-config.service ALSA SPK_HP init after verifying headphone jack detect GPIO under Debian.',
    missingEvidence:
      'aplay -l, amixer scontrols, and speaker/headphone switch test under target kernel.',
    riskLevel: 'Medium',
  },
  {
    id: 'gpu-renderer',
    subsystem: 'GPU & Graphics Driver Stack',
    targetSpec: 'Mali-G31 (RK3326) · libmali vs Panfrost',
    status: 'inferred',
    upstreamEvidence:
      'Parsed upstream V1.1 DTB binds /gpu@ff400000 (arm,malit602 / arm,mali-midgard). Actual EGL/GLES userspace driver on target kernel is not yet verified.',
    sourceFiles: [
      'files/BOOT/dtb/clone/GR36-MB V1.1-20250422/rk3326-r36s-linux.dtb',
      'files/ROOTFS/etc/emulationstation/es_systems.cfg',
    ],
    reuseDecision:
      'Keep native renderer choice open (SDL2/GLES2/DRM vs EmulationStation adaptation) until GLES stack is probed.',
    missingEvidence:
      'uname -a, lsmod, /sys/class/drm, and libmali/Panfrost library paths from nova-r36ultra-probe.sh.',
    riskLevel: 'High',
  },
  {
    id: 'ram-storage',
    subsystem: 'RAM Capacity & 32 GB microSD Layout',
    targetSpec: 'Provisional 1 GB RAM + ZRam · 32 GB microSD',
    status: 'unknown',
    upstreamEvidence:
      'Parsed V1.1 kernel DTB omits static /memory (U-Boot injects it dynamically). Upstream fstab.exfat mounts BOOT (vfat), ROOTFS (btrfs), EASYROMS (exfat).',
    sourceFiles: [
      'files/BOOT/fstab.exfat',
      'files/BOOT/expandtoexfat.sh',
      'files/ROOTFS/opt/system/ZRam Manager.sh',
    ],
    reuseDecision:
      'Budget 256 MiB BOOT + 8 GiB btrfs ROOTFS + ~21.4 GiB exFAT EASYROMS; verify actual RAM first.',
    missingEvidence:
      '/proc/meminfo MemTotal (rule out 512 MB clone) and lsblk -f (check internal eMMC).',
    riskLevel: 'Medium',
  },
  {
    id: 'wifi-bt',
    subsystem: 'Wi-Fi & Bluetooth Hardware',
    targetSpec: 'Built-in Wi-Fi chipset · Bluetooth unestablished',
    status: 'unknown',
    upstreamEvidence:
      'Upstream bundles resources/firmware/firmware.zip (3.48 MB) and Wifi Toggle.sh. EmuELEC report did not confirm Wi-Fi or Bluetooth.',
    sourceFiles: [
      'resources/firmware/firmware.zip',
      'files/ROOTFS/opt/system/Wifi Toggle.sh',
    ],
    reuseDecision:
      'Retain upstream firmware pack; keep Bluetooth UI hidden unless hardware presence is verified.',
    missingEvidence:
      'lsusb, /sys/bus/sdio/devices/*/uevent, lsmod, rfkill list, and Wi-Fi dmesg lines.',
    riskLevel: 'High',
  },
  {
    id: 'battery-otg',
    subsystem: 'Battery, Charging & OTG Power',
    targetSpec: 'RK817 PMIC fuel gauge & 5 V OTG boost',
    status: 'source-verified',
    upstreamEvidence:
      'Upstream Beta-Testing.md marks otg_switch-supply verified for GR36S-MB V1.4; parsed V1.1 DTB binds rk817,battery-5.10 and rk817,charger.',
    sourceFiles: [
      'wiki/Beta-Testing.md',
      'wiki/DTB-Elements.md',
      'files/ROOTFS/usr/local/bin/r36_config/r36_battery_ocv_test.py',
    ],
    reuseDecision:
      'Preserve RK817 charger/OTG phandles from verified V1.4 DTB; verify safe low-battery shutdown.',
    missingEvidence:
      '/sys/class/power_supply/* readings while discharging and charging.',
    riskLevel: 'Medium',
  },
  {
    id: 'leds',
    subsystem: 'Joystick RGB & Status LEDs',
    targetSpec: 'Joystick RGB unsupported in Beta · Status LED unknown',
    status: 'unsupported',
    upstreamEvidence:
      'Upstream Beta-Testing.md explicitly states "R36 ultra Support (No LED Joystick Support)". Parsed V1.1 DTB has green:joy/red:joy/blue:joy, which cannot be assumed on V1.4.',
    sourceFiles: [
      'wiki/Beta-Testing.md',
      'core/led/ledPolicy.ts',
      'files/ROOTFS/usr/local/bin/batt_life_warning.py',
    ],
    reuseDecision:
      'Enforce safe-by-default LED disable via core/led/ledPolicy.ts; never export unverified GPIOs.',
    missingEvidence:
      'ls -la /sys/class/leds/ and binary DTB gpio-leds nodes from target device.',
    riskLevel: 'High',
  },
  {
    id: 'suspend-resume',
    subsystem: 'Suspend & Resume',
    targetSpec: 'Sleep / wake stability',
    status: 'unknown',
    upstreamEvidence:
      'Not validated in EmuELEC or upstream dArkOSRE-R36 docs for R36 Ultra.',
    sourceFiles: ['files/ROOTFS/etc/systemd/system/r36-config.service'],
    reuseDecision:
      'Disable deep sleep by default until physical panel-wake and Wi-Fi-recovery testing passes.',
    missingEvidence:
      'Live suspend/wake dmesg test on physical R36 Ultra.',
    riskLevel: 'Medium',
  },
];

export const UPSTREAM_FINDINGS: UpstreamFinding[] = [
  {
    id: 'emuelec-dtb-missing',
    title: 'EmuELEC binary rk3326-evb-lp3-v12-linux.dtb not yet attached',
    severity: 'Critical',
    fileRef: 'hardware/evidence/supplied-extlinux.conf (FDT /rk3326-evb-lp3-v12-linux.dtb)',
    summary:
      'Supplied boot.ini and extlinux.conf prove EmuELEC boots /KERNEL with FDT /rk3326-evb-lp3-v12-linux.dtb and fbcon=rotate:3, but the binary .dtb file itself was not uploaded.',
    engineeringImpact:
      'Use the built-in DTB Binary Inspector (or hardware/probes/inspect-dtb.ts) as soon as the binary is copied read-only from the EmuELEC card.',
  },
  {
    id: 'gr36s-dtb-gap',
    title: 'GR36S-MB V1.4-2025-07-30 DTBs are absent from dArkOSRE-R36 git main',
    severity: 'Critical',
    fileRef: 'files/BOOT/dtb/clone/ & files/BOOT/dtb/r36_devices.ini',
    summary:
      'README.md and Beta-Testing.md mark GR36S-MB V1.4-2025-07-30 as Beta Testing, yet the only GR36 board committed in git main is GR36-MB V1.1-20250422 (parsed: 4× Cortex-A35, elida,kd35t133 panel, GO-Super Gamepad, RK817).',
    engineeringImpact:
      'Phase 2 cannot lock DTB selection from git main alone; require either the stock/EmuELEC binary DTB or unpacked V1.4 beta DTBs.',
  },
  {
    id: 'binary-overlay-workflow',
    title: 'Upstream is a binary overlay over dArkOS, not a from-scratch source builder',
    severity: 'Important',
    fileRef: 'wiki/Setting-up-a-Virtual-Linux-to-mod-existing-images.md',
    summary:
      'dArkOSRE-R36 distributes compiled kernel Image (12 MB), roms.tar (62 MB), and rootfs overlays applied to a prebuilt Debian Trixie ARM64 image using kpartx on x86_64 Linux.',
    engineeringImpact:
      'NOVA OS wraps a pinned, SHA256-verified upstream base image via boot/build/build-nova-image.sh on an x86_64 Linux host.',
  },
  {
    id: 'rootfs-fs-mismatch',
    title: 'Root filesystem uses btrfs in fstab.exfat vs ext4 in older wiki docs',
    severity: 'Important',
    fileRef: 'files/BOOT/fstab.exfat & files/BOOT/expandtoexfat.sh',
    summary:
      'fstab.exfat mounts LABEL=ROOTFS as btrfs (compress=zlib:1,ssd_spread) and EASYROMS as exfat, while expandtoexfat.sh auto-detects ext4/xfs/btrfs.',
    engineeringImpact:
      'External x86_64 build host requires btrfs-progs + exfatprogs; NOVA OS targets 8 GiB ROOTFS + ~21.4 GiB EASYROMS on 32 GB cards.',
  },
  {
    id: 'license-audit',
    title: 'No top-level LICENSE file in southoz/dArkOSRE-R36',
    severity: 'Important',
    fileRef: 'GitHub API metadata (license: null)',
    summary:
      'Repository mixes GPLv2 kernel/U-Boot, Debian packages, GPL/MIT frontends, community scripts, binary Wi-Fi firmware blobs, and proprietary DraStic.',
    engineeringImpact:
      'Maintain a component SBOM and license manifest in NOVA OS packaging before distributing any derived image.',
  },
  {
    id: 'early-boot-abstraction',
    title: 'r36-config.service cleanly isolates board quirks before UI launch',
    severity: 'Verified',
    fileRef: 'files/ROOTFS/etc/systemd/system/r36-config.service',
    summary:
      'Runs After=local-fs.target and Before=batt_led.service emulationstation.service, matching /proc/cpuinfo Hardware string against /boot/dtb/r36_devices.ini.',
    engineeringImpact:
      'nova-session.service orders After=r36-config.service so hardware quirks stay decoupled from NOVA Arcade, Music, and Desktop.',
  },
];

export const BOOT_CHAIN_STEPS = [
  {
    step: '01',
    stage: 'Rockchip BootROM & U-Boot',
    artifact: 'SD sectors + rg351v-uboot.dtb (clone)',
    detail: 'Initializes RK3326 DRAM, MMC1, and parses odroidgoa-uboot-config from BOOT (vfat) partition.',
  },
  {
    step: '02',
    stage: 'boot.ini Kernel Load',
    artifact: 'Image (0x02000000) · uInitrd (0x01100000) · rk3326-r36s-linux.dtb (0x01f00000)',
    detail: 'Boots ARM64 kernel via booti with root=LABEL=ROOTFS, net.ifnames=0, fbcon=rotate:0, console=/dev/ttyFIQ0.',
  },
  {
    step: '03',
    stage: 'Early Hardware Config',
    artifact: 'r36-config.service → /usr/local/bin/r36_config.sh',
    detail: 'Reads /proc/cpuinfo Hardware string, applies ALSA SPK_HP path, gamma, 720x720 video profile, and control scheme.',
  },
  {
    step: '04',
    stage: 'NOVA Session Handoff',
    artifact: 'nova-session.service → /opt/nova/bin/nova-session-manager.sh arcade',
    detail: 'Starts NOVA Arcade by default; switches to Music (MPD) or on-demand Openbox Desktop without rebooting.',
  },
];

export const REAL_PARSED_GR36_V11_REFERENCE = {
  file: 'files/BOOT/dtb/clone/GR36-MB V1.1-20250422/rk3326-r36s-linux.dtb',
  sizeBytes: 92791,
  fdtVersion: 17,
  model: 'GR36-MB V1.1-20250422',
  compatible: 'rockchip,rk3326-r36s-linux, rockchip,rk3326',
  cpus: '4× arm,cortex-a35 (cpu@0..cpu@3)',
  memory: 'Dynamic (injected by U-Boot / rg351v-uboot.dtb)',
  panel: '/dsi@ff450000/panel@0 (elida,kd35t133, simple-panel-dsi)',
  gpu: '/gpu@ff400000 (arm,malit602, arm,mali-midgard)',
  input: '/odroidgo3-joypad ("GO-Super Gamepad")',
  audio: '/i2c@ff180000/pmic@20/codec (rockchip,rk817-codec) + /rk817-sound',
  leds: 'gpio-leds: green:joy, red:joy, blue:joy (V1.1 only — NOT proven for V1.4)',
};

export const PROBE_SCRIPT_CONTENT = `#!/usr/bin/env bash
# NOVA OS — Phase 1 Read-Only Hardware Evidence Collector for R36 Ultra
# Target candidate: GR36S-MB V1.4-2025-07-30
# Strictly READ-ONLY: writes diagnostics ONLY to /tmp/nova-r36ultra-evidence.tar.gz

set -u
TS="$(date +%Y%m%d-%H%M%S 2>/dev/null || echo unknown)"
OUT_DIR="/tmp/nova-r36ultra-probe-\${TS}"
REPORT="\${OUT_DIR}/probe-summary.txt"
BOOT_COPY="\${OUT_DIR}/boot-readonly-copy"
mkdir -p "\${OUT_DIR}" "\${BOOT_COPY}"

{
  echo "=== 1. BOARD IDENTITY & KERNEL ==="
  uname -a
  cat /etc/os-release 2>/dev/null
  cat /proc/cpuinfo
  [ -r /proc/device-tree/model ] && echo "--- /proc/device-tree/model ---" && tr '\\0' '\\n' < /proc/device-tree/model
  [ -r /proc/device-tree/compatible ] && echo "--- /proc/device-tree/compatible ---" && tr '\\0' '\\n' < /proc/device-tree/compatible

  echo "=== 2. MEMORY & ZRAM ==="
  head -n 20 /proc/meminfo
  free -m
  swapon --show 2>/dev/null

  echo "=== 3. DISPLAY & GPU STACK ==="
  ls -la /sys/class/drm 2>/dev/null
  for m in /sys/class/drm/*/modes; do [ -r "$m" ] && echo "--- $m ---" && cat "$m"; done
  find /usr/lib /lib -maxdepth 3 \\( -name "*mali*" -o -name "*panfrost*" -o -name "libEGL*" -o -name "libGLES*" -o -name "libSDL2*" \\) 2>/dev/null | sort

  echo "=== 4. WI-FI, BLUETOOTH, USB & SDIO ==="
  lsusb 2>/dev/null
  for d in /sys/bus/sdio/devices/*; do [ -e "$d" ] && echo "=== $d ===" && cat "$d/uevent" 2>/dev/null; done
  lsmod 2>/dev/null
  ip link 2>/dev/null
  rfkill list 2>/dev/null

  echo "=== 5. AUDIO & PMIC / BATTERY ==="
  aplay -l 2>/dev/null
  amixer scontrols 2>/dev/null
  for ps in /sys/class/power_supply/*; do [ -d "$ps" ] && echo "=== $ps ===" && grep -H . "$ps"/{type,status,capacity,voltage_now,online} 2>/dev/null; done

  echo "=== 6. INPUT DEVICES & LEDS (READ-ONLY) ==="
  cat /proc/bus/input/devices 2>/dev/null
  ls -la /sys/class/leds 2>/dev/null
  for l in /sys/class/leds/*; do [ -d "$l" ] && echo "LED $(basename "$l"): brightness=$(cat "$l/brightness" 2>/dev/null) max=$(cat "$l/max_brightness" 2>/dev/null)"; done

  echo "=== 7. STORAGE & PARTITIONS (READ-ONLY) ==="
  lsblk -o NAME,SIZE,TYPE,FSTYPE,LABEL,MOUNTPOINT 2>/dev/null
  df -Th 2>/dev/null
  cat /etc/fstab 2>/dev/null
} > "\${REPORT}" 2>&1

for b in /boot /flash; do
  [ -d "$b" ] && cp -p "$b"/*.dtb "$b"/boot.ini "$b"/r36_devices.ini "\${BOOT_COPY}/" 2>/dev/null || true
done
dmesg > "\${OUT_DIR}/dmesg-full.log" 2>&1 || true
tar -czf /tmp/nova-r36ultra-evidence.tar.gz -C /tmp "$(basename "\${OUT_DIR}")"
echo "Saved /tmp/nova-r36ultra-evidence.tar.gz (read-only; no system files modified)."`;

export const EXAMPLE_SYNTHETIC_PROBE = `# SYNTHETIC TEST INPUT ONLY — NOT REAL HARDWARE OUTPUT
# Use this only to test the Phase 1 parser; replace with real output from your R36 Ultra.
Linux darkos 4.4.189 #1 SMP PREEMPT aarch64 GNU/Linux
Hardware        : GR36S-MB V1.4-2025-07-30
MemTotal:        994320 kB
--- /sys/class/drm/card0-DSI-1/modes ---
720x720
/usr/lib/aarch64-linux-gnu/libmali-bifrost-g31-g2p0-gbm.so
Bus 001 Device 002: ID 0bda:f179 Realtek Semiconductor Corp. RTL8188FTV 802.11b/g/n
card 0: rk817sound [rk817_sound], device 0: ff320000.i2s-rk817-hifi
N: Name="GO-Super Gamepad"
LED status:blue: brightness=1 max=255
mmcblk0p1   128M part vfat   BOOT /boot
mmcblk0p2  10.2G part btrfs  ROOTFS /
mmcblk0p3  19.1G part exfat  EASYROMS /roms`;
