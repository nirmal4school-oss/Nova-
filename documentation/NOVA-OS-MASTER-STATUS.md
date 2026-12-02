# NOVA OS — Master Project Status Ledger

**Target Hardware**: Original R36 Ultra (provisional board candidate `GR36S-MB V1.4-2025-07-30`).
**Strict Status Taxonomy**: `NOT STARTED` · `IN PROGRESS` · `BLOCKED` · `IMPLEMENTED` · `TESTED` · `VERIFIED ON HARDWARE`.
*(No phase is ever marked `VERIFIED ON HARDWARE` without physical R36 Ultra testing.)*

---

## Executive Phase Overview

| Phase | Name | Status | Hardware Verified? | Primary Blocker / Next Action |
|---|---|---|---|---|
| **Phase 1** | Hardware & Upstream Audit | **BLOCKED** (Software & Docs **TESTED**) | No | Upload binary `rk3326-evb-lp3-v12-linux.dtb` + run `nova-r36ultra-probe.sh` on R36 Ultra |
| **Phase 2** | Architecture & Bootable Base | **BLOCKED** (Specs & Services **IMPLEMENTED**) | No | Requires Phase 1 DTB + GPU stack (`libmali` vs `Panfrost`) & x86_64 host for base image validation |
| **Phase 3** | Reproducible Build System | **BLOCKED** (Scripts **TESTED** via `--dry-run` / `bash -n`) | No | Run `boot/build/build-nova-image.sh --build` on external x86_64 Linux host (gVisor lacks `/dev/loop*`) |
| **Phase 4** | Arcade Environment | **TESTED** (Core Engine & Host Simulator) | No | Bind native ARM64 renderer once GPU driver is confirmed in Phase 1 |
| **Phase 5** | Music Environment | **TESTED** (Core Engine & Provider Policy) | No | Test `mpd` over physical RK817 ALSA `SPK_HP` & benchmark browser/Connect options on 1 GB RAM |
| **Phase 6** | Desktop Environment (Openbox) | **IMPLEMENTED** | No | Validate Openbox 720×720 session & memory footprint on ARM64 target image |
| **Phase 7** | System Experience & Hardware Integration | **TESTED** (Onboarding & LED Policy) | No | Verify controller/analog input codes, brightness sysfs, and LED sysfs on target hardware |
| **Phase 8** | Testing, Optimisation & Release | **IN PROGRESS** (Software Suites **TESTED**; HW **BLOCKED**) | No | Execute physical boot, hardware, sustained memory & FPS benchmarks on test microSD |

---

## Detailed Phase Records

### Phase 1 — Hardware & Upstream Audit
- **Status**: **BLOCKED** on missing physical binary DTB & live probe output (audit tooling & docs **TESTED**).
- **Completed Tasks**:
  - Live read-only audit of `southoz/dArkOSRE-R36` (`main` + wiki + releases + real binary parse of `GR36-MB V1.1-20250422/rk3326-r36s-linux.dtb`).
  - Preserved user-supplied `ODROIDGOA-UBOOT-CONFIG` `boot.ini` and EmuELEC `extlinux.conf` (`FDT /rk3326-evb-lp3-v12-linux.dtb`, `fbcon=rotate:3`).
  - Implemented zero-dependency FDT v17 binary parser (`src/utils/fdtParser.ts` + CLI `hardware/probes/inspect-dtb.ts`) and cross-OS evidence parser (`src/utils/evidenceParser.ts`).
  - Documented EmuELEC vs. ArkOS comparison (`documentation/phase1-dtb-comparison.md`) and 6-status compatibility matrix (`documentation/hardware-compatibility.md`).
- **Remaining Blockers**: Binary `rk3326-evb-lp3-v12-linux.dtb` not yet uploaded; live `nova-r36ultra-probe.sh` output not yet provided; V1.4 DTBs absent in upstream git `main`.

### Phase 2 — Architecture & Bootable Base
- **Status**: **BLOCKED** on Phase 1 hardware exit gate (`architecture.md`, `nova-session-manager.sh`, `nova-session.service` **IMPLEMENTED**).
- **Remaining Blockers**: Kernel/GPU driver confirmation (`libmali` vs `Panfrost`) and external x86_64 Linux build host.

### Phase 3 — Reproducible Build System
- **Status**: **BLOCKED** on external x86_64 Linux host (`boot/build/nova-build.conf` + `build-nova-image.sh` **TESTED** for syntax & `--dry-run`).
- **Remaining Blockers**: Container runs `4.19.0-gvisor` with no `/dev/loop*`, `kpartx`, `btrfs-progs`, `exfatprogs`, `dtc`, `xz`, or `qemu-aarch64-static`. No `.img.xz` image has been built yet.

### Phase 4 — Arcade Environment
- **Status**: **TESTED** (pure library engine, SQLite schema, metadata adapters, cache LRU, launcher plan, and 720×720 host simulator).
- **Files**: `arcade/library/{schema.sql,romScanner.ts,romScanner.test.ts}`, `arcade/metadata/{providers.ts,providers.test.ts}`, `arcade/launcher/launchGame.ts`.
- **Remaining Work**: Compile/bind native ARM64 renderer once GPU driver is confirmed; test real RetroArch/DraStic/PPSSPP launches on target hardware.

### Phase 5 — Music Environment
- **Status**: **TESTED** (queue/repeat/search/provider engine & honest ARM64 streaming matrix).
- **Files**: `music/{musicEngine.ts,musicEngine.test.ts,streaming-compatibility.md}`.
- **Remaining Work**: Bind to live `mpd` socket on ARM64 target and test speaker/headphone jack switching.

### Phase 6 — Desktop Environment
- **Status**: **IMPLEMENTED** (Openbox configs + on-demand session switcher).
- **Files**: `desktop/openbox/{rc.xml,menu.xml,autostart}`, `core/navigation/nova-session-manager.sh`.
- **Remaining Work**: Verify X11/Openbox 720×720 scaling, controller-to-pointer mapping, and browser RAM usage on physical 1 GB board.

### Phase 7 — System Experience & Hardware Integration
- **Status**: **TESTED** (offline onboarding state machine + safe-by-default LED policy).
- **Files**: `onboarding/{onboardingFlow.ts,onboardingFlow.test.ts}`, `core/led/ledPolicy.ts`.
- **Remaining Work**: Custom Plymouth/DRM boot animation, real brightness/battery sysfs hooks, physical controller & joystick calibration test.

### Phase 8 — Testing, Optimisation & Release
- **Status**: **IN PROGRESS** (automated software & syntax suites **TESTED**; physical boot/hardware/performance verification **BLOCKED**).
- **Files**: `documentation/{testing.md,recovery.md,release-notes.md,NOVA-OS-MASTER-STATUS.md}`.
