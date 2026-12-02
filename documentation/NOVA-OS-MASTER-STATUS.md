# NOVA OS — Master Project Status Ledger

**Target Hardware:** Original R36 Ultra (provisional board candidate `GR36S-MB V1.4-2025-07-30`).  
**Repository:** `https://github.com/nirmal4school-oss/Nova-`  
**Strict Status Taxonomy:** `NOT STARTED` · `IN PROGRESS` · `BLOCKED` · `IMPLEMENTED` · `TESTED` · `VERIFIED ON HARDWARE`.  
*(No item is marked `VERIFIED ON HARDWARE` without physical R36 Ultra execution.)*

---

## 10-Phase Master Overview

| Phase | Description | Status |
|---|---|---|
| **1** | Hardware identification | **BLOCKED** *(Audit tooling, FDT parser & probe script **TESTED**; binary EmuELEC DTB & live probe output pending)* |
| **2** | Linux foundation | **BLOCKED** *(Session manager, 5 systemd units, settings store & nav controller **TESTED**; ARM64 boot & GPU lock pending)* |
| **3** | Bootable image pipeline | **BLOCKED** *(Build scripts, chroot stage, partition spec, safe flasher & `--smoke-test` **TESTED**; `.img.xz` requires external `x86_64` Linux host)* |
| **4** | Arcade | **TESTED** *(SQLite schema, FS/pure ROM scanner, HTTP metadata client, subprocess emulator runner & host preview; native ARM64 renderer & HW test pending)* |
| **5** | Music | **TESTED** *(Queue/repeat/provider engine, real TCP MPD client, local scanner, `mpd.conf` & streaming matrix; physical ALSA test pending)* |
| **6** | Desktop | **IMPLEMENTED** *(Openbox `rc.xml`, `menu.xml`, `autostart`, `tint2rc`, `controller-desktop.gptk` config-validated; ARM64 X11 test pending)* |
| **7** | Onboarding and system experience | **TESTED** *(Offline onboarding wizard, atomic settings recovery, safe-off LED policy, non-blocking boot splash & power guard; HW test pending)* |
| **8** | Performance and optimisation | **BLOCKED** *(Memory budgets, LRU cache cap, on-demand Openbox & ZRam configs **IMPLEMENTED**; physical FPS/RAM/thermal measurements pending)* |
| **9** | Testing and quality assurance | **TESTED** *(Unified `validate-nova-repo.sh` suite passes all software, subprocess, TCP, FS, bash, XML/JSON & TS checks; physical HW QA pending)* |
| **10** | Release engineering | **IN PROGRESS** *(All release/install/reproducibility/user/known-issues docs **IMPLEMENTED**; binary `.img.xz` & SHA-256 blocked on external host + Phase 1 DTB)* |

---

## Detailed Phase Breakdown

### Phase 1 — Hardware Identification
- **Completed:** Live read-only audit of `southoz/dArkOSRE-R36`; preserved EmuELEC `boot.ini`/`extlinux.conf` separately from ArkOS `boot.ini`; built FDT v17 binary parser (`src/utils/fdtParser.ts`, `hardware/probes/inspect-dtb.ts`), upgraded read-only probe (`hardware/probes/nova-r36ultra-probe.sh`), authored `MASTER-ENGINEERING-AUDIT.md` and `R36-ULTRA-HARDWARE-IDENTIFICATION.md`.
- **Incomplete / Blocking:** Binary `rk3326-evb-lp3-v12-linux.dtb` not uploaded; live `nova-r36ultra-probe.sh` output from physical R36 Ultra pending.
- **Tested:** `evidenceParser.test.ts`, `fdtParser.test.ts` (including live parse of upstream `GR36-MB V1.1` DTB), `bash -n`.
- **Hardware-verified:** Display, controls, and audio confirmed working under EmuELEC by user; ArkOS/Debian compatibility unverified.
- **Exact next action:** Run `nova-r36ultra-probe.sh` over EmuELEC SSH and upload binary `rk3326-evb-lp3-v12-linux.dtb`.

### Phase 2 — Linux Foundation
- **Completed:** Hybrid Debian ARM64 / `dArkOSRE-R36` overlay architecture (`documentation/architecture.md`), upgraded `nova-session-manager.sh` (with `recover` & `shutdown`), 5 systemd units (`nova-session`, `nova-audio`, `nova-power`, `nova-boot-splash`, `nova-firstboot`), atomic settings store (`core/settings/settingsStore.ts`), unified navigation controller (`core/navigation/navigationController.ts`).
- **Incomplete / Blocking:** ARM64 systemd boot test and `libmali` vs. `Panfrost` GPU driver confirmation.
- **Tested:** `settingsStore.test.ts`, `navigationController.test.ts`, non-root session-manager & power-monitor integration tests, systemd unit validation.
- **Hardware-verified:** None.
- **Exact next action:** Confirm kernel/DTB/GPU stack from Phase 1 probe before assembling minimal bootable base image.

### Phase 3 — Bootable Image Pipeline
- **Completed:** `boot/build/nova-build.conf`, `boot/build/build-nova-image.sh` (with `--smoke-test`, `--dry-run`, `--build`, `--with-apt` `qemu-aarch64-static` chroot), `boot/partitions/r36-ultra-32gb.sfdisk.tmpl`, `scripts/build/flash-nova-sd.sh`.
- **Incomplete / Blocking:** Generating actual `.img` / `.img.xz` / `.sha256` requires an external `x86_64` Debian/Ubuntu host with `/dev/loop*`, `kpartx`, `btrfs-progs`, `exfatprogs`, `dtc`, `xz`, and `qemu-aarch64-static` (unavailable in gVisor container).
- **Tested:** `bash -n`, `build-nova-image.sh --smoke-test`, `build-nova-image.sh --dry-run`.
- **Hardware-verified:** None.
- **Exact next action:** Push repository to GitHub and execute `sudo bash boot/build/build-nova-image.sh --build --with-apt` on an `x86_64` Linux host once Phase 1 DTB & base image SHA-256 are pinned.

### Phase 4 — Arcade
- **Completed:** `arcade/library/schema.sql`, `romScanner.ts`, real Linux filesystem scanner & duplicate detector (`fsRomScanner.ts`), metadata provider rules (`providers.ts`), real HTTP scraper with 429 retry/timeout/dedup/cache fallback (`httpScraper.ts`), launch planner (`launchGame.ts`), real subprocess emulator runner with config backup & crash recovery (`runEmulator.ts`).
- **Incomplete / Blocking:** Compiled native ARM64 SDL2/GLES UI binary (blocked on Phase 1 GPU driver proof) and real RetroArch/DraStic/PPSSPP execution on device.
- **Tested:** `romScanner.test.ts`, `fsRomScanner.test.ts`, `providers.test.ts`, `httpScraper.test.ts`, `launchGame.test.ts` (real temp-dir FS + real subprocess spawn tests).
- **Hardware-verified:** None.
- **Exact next action:** Lock ARM64 renderer once GPU driver is known; verify real emulator launches and save-state preservation on test microSD.

### Phase 5 — Music
- **Completed:** `music/musicEngine.ts`, real MPD TCP protocol client & local audio folder scanner (`music/playback/mpdClient.ts`), `music/playback/mpd.conf`, `music/streaming-compatibility.md`.
- **Incomplete / Blocking:** Live `mpd` playback on physical RK817 `SPK_HP` audio hardware and 1 GB RAM streaming benchmarks.
- **Tested:** `musicEngine.test.ts` and `mpdClient.test.ts` (real local TCP socket MPD server + temp-dir FLAC scan).
- **Hardware-verified:** None.
- **Exact next action:** Verify ALSA speaker & 3.5 mm jack switching on target hardware.

### Phase 6 — Desktop
- **Completed:** `desktop/openbox/rc.xml`, `menu.xml`, `autostart`, `tint2rc`, `desktop/shortcuts/controller-desktop.gptk`.
- **Incomplete / Blocking:** Real Xorg/Openbox 720×720 DPI/font tuning and `gptokeyb` controller-to-pointer testing on ARM64 hardware.
- **Tested:** XML/shell validation and overlay inclusion in `build-nova-image.sh --smoke-test`.
- **Hardware-verified:** None.
- **Exact next action:** Boot Openbox on test image and validate controller-only navigation and RAM reclaim on exit.

### Phase 7 — Onboarding & System Experience
- **Completed:** Offline-capable `onboarding/onboardingFlow.ts`, safe-off `core/led/ledPolicy.ts`, atomic `core/settings/settingsStore.ts` + `default-settings.json`, `nova-boot-splash.sh`/`.service`, `nova-firstboot.service`, `nova-power-monitor.sh`/`.service`, `nova-audio-init.sh`/`.service`.
- **Incomplete / Blocking:** Physical controller keycode mapping, brightness sysfs control, and cold first-boot verification.
- **Tested:** `onboardingFlow.test.ts`, `settingsStore.test.ts`, `navigationController.test.ts`, power-monitor & session-manager integration tests.
- **Hardware-verified:** None.
- **Exact next action:** Verify `/sys/class/backlight/*` and `/dev/input/event*` mappings from Phase 1 probe.

### Phase 8 — Performance & Optimisation
- **Completed:** On-demand X11/Openbox teardown policy, bounded 512 MiB LRU artwork cache, low-memory MPD buffer (`2048 KB`), `zram-tools` pinned in `nova-build.conf`, gameplay scraper-pause guard.
- **Incomplete / Blocking:** Actual physical RAM, cold-boot time, sustained FPS, thermal, and battery measurements cannot be collected without physical R36 Ultra hardware.
- **Tested:** Cache eviction unit tests and session teardown integration tests.
- **Hardware-verified:** None.
- **Exact next action:** Collect real `free -m`, `systemd-analyze`, FPS, and thermal metrics on physical R36 Ultra.

### Phase 9 — Testing & Quality Assurance
- **Completed:** Unified `scripts/validation/validate-nova-repo.sh` runner executing 12 `node:test` suites, 9 `bash -n` checks, build `--smoke-test`, non-root session/power integration tests, JSON/XML validation, and `tsc --noEmit`.
- **Incomplete / Blocking:** Hardware integration test suite (boot, display, Wi-Fi, audio, emulators, suspend).
- **Tested:** All host-executable software & integration suites executed and verified.
- **Hardware-verified:** None.
- **Exact next action:** Run hardware QA checklist in `documentation/RELEASE-TEST-REPORT.md` on test microSD.

### Phase 10 — Release Engineering
- **Completed:** `INSTALLATION.md`, `RELEASE-TEST-REPORT.md`, `KNOWN-ISSUES.md`, `BUILD-REPRODUCIBILITY.md`, `USER-GUIDE.md`, `recovery.md`, `release-notes.md`.
- **Incomplete / Blocking:** Final `.img`, `.img.xz`, SHA-256 checksum, and build log artifacts depend on executing Phase 3 on an external `x86_64` Linux host after Phase 1 hardware lock.
- **Hardware-verified:** None — release remains **NOT STABLE / UNVERIFIED ON HARDWARE**.

---

## Master Acceptance Criteria Checklist (§20)

- [ ] Reproducible image build executed on `x86_64` Linux host (`build-nova-image.sh` **IMPLEMENTED & SMOKE-TESTED**; binary artifact **BLOCKED** on external host)
- [ ] Valid bootable disk image (`.img` + `.img.xz` + `.sha256`)
- [ ] Verified boot configuration & correct DTB/kernel pairing on physical R36 Ultra
- [ ] Successful startup, reliable shutdown/restart on physical hardware
- [x] Persistent user configuration with atomic write & corruption recovery (`settingsStore.ts` — **TESTED**, not yet hardware-verified)
- [x] Arcade ROM scanning, duplicate detection, metadata/cache, launch planning & subprocess recovery (**TESTED**, native ARM64 renderer & HW emulator launch pending)
- [x] Music local library scanner, queue/repeat/provider engine & MPD TCP client (**TESTED**, physical ALSA playback pending)
- [ ] Real Openbox session verified on physical R36 Ultra (`rc.xml`, `menu.xml`, `tint2rc`, `controller-desktop.gptk` **IMPLEMENTED**)
- [x] Offline first-boot wizard, unified navigation, safe-off LED policy & automated validation suite (**TESTED**, HW pending)
- [ ] Memory & performance measured on physical R36 Ultra
- [ ] Release image and checksum produced and hardware-tested
