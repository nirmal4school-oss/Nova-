# NOVA OS — Master Engineering Audit

**Repository Audited:** `https://github.com/nirmal4school-oss/Nova-` (`main`, 73 tracked blobs) + local AI Studio workspace  
**Audit Date:** 2026-12-02  
**Execution Environment:** `Linux 4.19.0-gvisor x86_64` (Node.js / `tsx` / Vite / Bash available; **no** `/dev/loop*`, `kpartx`, `parted`, `mkfs.vfat`, `mkfs.exfat`, `btrfs-progs`, `dtc`, `xz`, `qemu-aarch64-static`, or physical R36 Ultra hardware).

---

## Classification Taxonomy

- **IMPLEMENTED** — Code or configuration exists in the repository.
- **TESTED** — Automated unit, integration, syntax, or host verification tests pass.
- **VERIFIED ON HARDWARE** — Executed and verified on the physical R36 Ultra.
- **PARTIALLY IMPLEMENTED** — Core logic or config exists, but target Linux runtime glue or edge cases are incomplete.
- **INCOMPLETE** — Scaffolding or partial spec exists; key deliverables missing.
- **MISSING** — Referenced in docs or required by specification, absent from repository.
- **BLOCKED** — Cannot be completed or verified until missing hardware evidence, binary DTB, or an external `x86_64` Linux build host is supplied.

---

## Component-by-Component Engineering Audit

### 1. Phase 1 — Hardware Diagnostics, Probe & DTB Inspection
- **Current implementation:** Read-only diagnostic script (`hardware/probes/nova-r36ultra-probe.sh`), FDT v17 binary parser (`src/utils/fdtParser.ts` + CLI `hardware/probes/inspect-dtb.ts`), hardware evidence parser (`src/utils/evidenceParser.ts`), and verbatim boot config evidence (`hardware/evidence/supplied-boot.ini`, `supplied-extlinux.conf`).
- **Relevant file paths:** `hardware/probes/nova-r36ultra-probe.sh`, `hardware/probes/inspect-dtb.ts`, `hardware/evidence/*`, `src/utils/fdtParser.ts`, `src/utils/evidenceParser.ts`, `documentation/phase1-upstream-audit.md`, `documentation/phase1-dtb-comparison.md`, `documentation/R36-ULTRA-HARDWARE-IDENTIFICATION.md`.
- **Missing functionality:** Binary `rk3326-evb-lp3-v12-linux.dtb` (EmuELEC) and live R36 Ultra probe output have not yet been supplied. ArkOS `boot.ini` (`rk3326-odroidgo2-linux.dtb`) was previously supplied in chat context and needs dedicated separation in hardware identification docs.
- **Existing defects found & remediated:** Original `nova-r36ultra-probe.sh` ran `dmesg` without distinguishing root vs. non-root permissions and omitted `/proc/cmdline` and `/sys/class/backlight` inventory. Upgraded in this cycle.
- **Dependencies:** Physical R36 Ultra running EmuELEC (SSH already enabled in `extlinux.conf`) or ArkOS.
- **Required work:** User runs `nova-r36ultra-probe.sh` read-only on device and supplies binary `rk3326-evb-lp3-v12-linux.dtb`.
- **Validation method:** `bash -n`, `npx tsx --test src/utils/evidenceParser.test.ts src/utils/fdtParser.test.ts`, live FDT parse against real upstream `GR36-MB V1.1` DTB.
- **Actual verification status:** **TESTED** (software & parser) / **BLOCKED** (physical hardware identification).

### 2. Phase 2 — Linux Foundation, Session Manager & System Services
- **Current implementation:** Unified session coordinator (`core/navigation/nova-session-manager.sh`), systemd unit (`core/navigation/systemd/nova-session.service`), safe LED policy (`core/led/ledPolicy.ts`), persistent settings store (`core/settings/settingsStore.ts`), unified navigation controller (`core/navigation/navigationController.ts`), and core service suite (`core/services/*`: audio, power, firstboot, boot-splash).
- **Relevant file paths:** `core/navigation/nova-session-manager.sh`, `core/navigation/navigationController.ts`, `core/navigation/systemd/nova-session.service`, `core/settings/settingsStore.ts`, `core/services/*`, `core/led/ledPolicy.ts`, `documentation/architecture.md`.
- **Missing functionality:** Physical systemd boot ordering on ARM64 Debian / `dArkOSRE-R36` base and GPU driver lock (`libmali` vs. `Panfrost`).
- **Existing defects found & remediated:**
  1. `core/navigation/systemd/nova-session.service` previously invoked `gameplay-enter` on `ExecStop` instead of a clean `shutdown` handler. Fixed to `ExecStop=/opt/nova/bin/nova-session-manager.sh shutdown` with `Restart=on-failure` recovery policy.
  2. `core/navigation/nova-session-manager.sh` lacked a configurable `NOVA_STATE_DIR` (preventing non-root integration tests), lacked crash-recovery (`recover`) and clean `shutdown` actions. Fixed and integration-tested.
  3. Shared persistent settings store (`core/settings/settingsStore.ts`) and core systemd services (`nova-audio`, `nova-power`, `nova-firstboot`, `nova-boot-splash`) were previously **MISSING**; implemented and unit-tested in this cycle.
- **Dependencies:** Confirmed Phase 1 DTB + kernel pairing and external `x86_64` Linux host.
- **Required work:** Validate systemd service startup and `journalctl` output on real ARM64 rootfs.
- **Validation method:** `bash -n`, systemd unit linter in `scripts/validation/validate-nova-repo.sh`, `core/settings/settingsStore.test.ts`, `core/navigation/navigationController.test.ts`, session-manager integration test.
- **Actual verification status:** **TESTED** (logic, scripts, settings, integration) / **BLOCKED** (ARM64 hardware verification).

### 3. Phase 3 — Reproducible Bootable Image Pipeline
- **Current implementation:** Pinned configuration (`boot/build/nova-build.conf`), image assembler (`boot/build/build-nova-image.sh`), partition spec (`boot/partitions/r36-ultra-32gb.sfdisk.tmpl`), safe interactive SD flashing script (`scripts/build/flash-nova-sd.sh`), and repository validation runner (`scripts/validation/validate-nova-repo.sh`).
- **Relevant file paths:** `boot/build/nova-build.conf`, `boot/build/build-nova-image.sh`, `boot/partitions/r36-ultra-32gb.sfdisk.tmpl`, `scripts/build/flash-nova-sd.sh`, `scripts/validation/validate-nova-repo.sh`, `documentation/build-guide.md`, `documentation/BUILD-REPRODUCIBILITY.md`.
- **Missing functionality:** Actual `.img` / `.img.xz` binary artifact cannot be generated inside the gVisor AI Studio container (missing `/dev/loop*`, `kpartx`, `btrfs-progs`, `exfatprogs`, `dtc`, `xz`, `qemu-aarch64-static`). Note also that `boot/` was absent from the remote `nirmal4school-oss/Nova-` GitHub tree and must be committed/pushed from this workspace.
- **Existing defects found & remediated:**
  1. `nova-build.conf` declared `NOVA_APT_PACKAGES`, but `build-nova-image.sh` never executed an ARM64 `qemu-aarch64-static` chroot install stage or installed `/etc/mpd.conf`, `tint2rc`, or the core `nova-*.service` units. Fixed in `build-nova-image.sh` (with `--with-apt` chroot stage, `resolv.conf` backup/restore, and full overlay installation).
  2. Added `--smoke-test` mode to validate config syntax, all overlay files, systemd units, XML configs, and dry-run manifest generation inside CI/sandboxed hosts without root.
- **Dependencies:** External `x86_64` Debian/Ubuntu Linux host + verified upstream base image SHA-256 + verified R36 Ultra DTB.
- **Required work:** Execute `sudo bash boot/build/build-nova-image.sh --build` on an `x86_64` Linux host after Phase 1 DTB lock.
- **Validation method:** `bash -n`, `bash boot/build/build-nova-image.sh --smoke-test`, `bash boot/build/build-nova-image.sh --dry-run`.
- **Actual verification status:** **TESTED** (scripts, smoke test, dry-run) / **BLOCKED** (image artifact build requires external Linux host).

### 4. Phase 4 — Arcade Environment
- **Current implementation:** SQLite schema (`arcade/library/schema.sql`), pure ROM indexer & filter/sort engine (`arcade/library/romScanner.ts`), real Linux filesystem recursive ROM scanner & duplicate detector (`arcade/library/fsRomScanner.ts`), metadata dispatch & LRU cache policy (`arcade/metadata/providers.ts`), real HTTP metadata scraper with timeout/retry/429 backoff/dedup (`arcade/metadata/httpScraper.ts`), emulator launch planner (`arcade/launcher/launchGame.ts`), and real subprocess emulator runner with pre/post hooks and crash recovery (`arcade/launcher/runEmulator.ts`).
- **Relevant file paths:** `arcade/library/*`, `arcade/metadata/*`, `arcade/launcher/*`, `src/components/NovaSimulatorSection.tsx`.
- **Missing functionality:** Compiled ARM64 native SDL2/GLES binary frontend (awaiting Phase 1 GPU driver proof between `libmali` and `Panfrost` before locking native renderer linkage).
- **Existing defects found & remediated:** Previously, `romScanner.ts`, `providers.ts`, and `launchGame.ts` contained pure logic only without actual filesystem traversal, real HTTP retry/timeout execution, or real subprocess spawning (`child_process.spawn`). Added real Node/Linux runtime modules (`fsRomScanner.ts`, `httpScraper.ts`, `runEmulator.ts`) with real automated integration tests.
- **Dependencies:** Upstream RetroArch / PPSSPP / DraStic / Mupen64Plus binaries on target ARM64 image + GPU stack proof.
- **Required work:** Bind native ARM64 frontend binary and test real emulator launches + save preservation on physical R36 Ultra.
- **Validation method:** `romScanner.test.ts`, `fsRomScanner.test.ts`, `providers.test.ts`, `httpScraper.test.ts`, `launchGame.test.ts`.
- **Actual verification status:** **TESTED** (library, scanner, HTTP metadata client, subprocess launcher) / **NOT VERIFIED ON HARDWARE**.

### 5. Phase 5 — Music Environment
- **Current implementation:** Pure queue/shuffle/repeat/seek/volume/favourites/search & single-provider engine (`music/musicEngine.ts`), real Linux MPD TCP protocol client & local audio folder scanner (`music/playback/mpdClient.ts`), MPD daemon config (`music/playback/mpd.conf`), and honest ARM64 streaming compatibility matrix (`music/streaming-compatibility.md`).
- **Relevant file paths:** `music/musicEngine.ts`, `music/musicEngine.test.ts`, `music/playback/mpdClient.ts`, `music/playback/mpdClient.test.ts`, `music/playback/mpd.conf`, `music/streaming-compatibility.md`.
- **Missing functionality:** Physical ALSA `SPK_HP` jack-switch audio verification and 1 GB RAM streaming/browser benchmarking on hardware.
- **Existing defects found & remediated:** Previously lacked a real MPD wire-protocol client, local filesystem audio scanner, and `/etc/mpd.conf` template. Implemented and tested against a real local TCP socket MPD server.
- **Dependencies:** `mpd`, `mpc`, `alsa-utils` on ARM64 target.
- **Required work:** Test `mpd` playback over RK817 speaker and 3.5 mm jack on R36 Ultra.
- **Validation method:** `music/musicEngine.test.ts` + `music/playback/mpdClient.test.ts` (real TCP socket protocol test + temp-dir audio scan).
- **Actual verification status:** **TESTED** (engine + MPD TCP client + local scanner) / **NOT VERIFIED ON HARDWARE**.

### 6. Phase 6 — Desktop Environment (Openbox)
- **Current implementation:** Real Openbox window manager config (`desktop/openbox/rc.xml`), application menu (`desktop/openbox/menu.xml`), minimal autostart (`desktop/openbox/autostart`), lightweight `tint2` panel config (`desktop/openbox/tint2rc`), and handheld controller-to-desktop mapping (`desktop/shortcuts/controller-desktop.gptk`).
- **Relevant file paths:** `desktop/openbox/*`, `desktop/shortcuts/controller-desktop.gptk`.
- **Missing functionality:** Physical 720×720 DPI/font tuning and controller-to-pointer verification on Xorg ARM64.
- **Existing defects found & remediated:** Previously lacked `tint2rc` taskbar configuration (referenced by `autostart`) and lacked a controller mapping profile so Desktop could be navigated without keyboard/mouse. Both created and validated in this cycle.
- **Dependencies:** `openbox`, `tint2`, `pcmanfm`, `lxterminal`, `mousepad`, `xorg`, `gptokeyb` on ARM64 target.
- **Required work:** Launch Openbox on physical R36 Ultra, verify 720×720 readability, controller navigation, and RAM reclaim on return to Arcade.
- **Validation method:** XML well-formedness check (`rc.xml`, `menu.xml`), `bash -n desktop/openbox/autostart`, build overlay validation.
- **Actual verification status:** **IMPLEMENTED & CONFIG-VALIDATED** / **NOT VERIFIED ON HARDWARE**.

### 7. Phase 7 — System Experience, Onboarding, Boot Splash & Unified Settings
- **Current implementation:** Offline-capable first-boot wizard state machine (`onboarding/onboardingFlow.ts`), safe-off LED policy (`core/led/ledPolicy.ts`), unified atomic settings store with `.bak` corruption recovery (`core/settings/settingsStore.ts`), default system config (`core/settings/default-nova.conf`), cross-environment navigation controller (`core/navigation/navigationController.ts`), and lightweight framebuffer/systemd boot splash script (`core/services/nova-boot-splash.sh` + `nova-boot-splash.service`).
- **Relevant file paths:** `onboarding/*`, `core/settings/*`, `core/navigation/navigationController.ts`, `core/services/*`, `core/led/ledPolicy.ts`.
- **Missing functionality:** Physical controller button code verification, brightness sysfs path verification, and real first-boot cold-start test on R36 Ultra.
- **Validation method:** `onboardingFlow.test.ts`, `settingsStore.test.ts`, `navigationController.test.ts`, `bash -n`.
- **Actual verification status:** **TESTED** (state machines, atomic persistence, crash recovery) / **NOT VERIFIED ON HARDWARE**.

### 8. Phases 8, 9 & 10 — Performance, QA & Release Engineering
- **Current implementation:** Unified validation runner (`scripts/validation/validate-nova-repo.sh`), Engineering Workbench (`src/`), and release documentation suite (`INSTALLATION.md`, `RELEASE-TEST-REPORT.md`, `KNOWN-ISSUES.md`, `BUILD-REPRODUCIBILITY.md`, `USER-GUIDE.md`, `testing.md`, `recovery.md`, `release-notes.md`, `NOVA-OS-MASTER-STATUS.md`).
- **Missing functionality:** Real `.img.xz` release artifact, SHA-256 checksum of built image, and physical hardware benchmarks (cold boot time, sustained FPS, RAM footprint, battery drain, thermal behavior).
- **Actual verification status:** **IN PROGRESS** (automated software & config QA **TESTED**; hardware benchmarks and binary image release **BLOCKED** on external Linux host & physical R36 Ultra).
