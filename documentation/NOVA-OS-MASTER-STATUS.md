# NOVA OS — Master Project Status Ledger

**Target Hardware:** Original R36 Ultra (provisional board candidate `GR36S-MB V1.4-2025-07-30`).  
**Repository:** `https://github.com/nirmal4school-oss/Nova-` (latest synced GitHub `main` commit: `5519d63` + pending local CI fix)  
**Strict Status Taxonomy:** `NOT STARTED` · `IN PROGRESS` · `BLOCKED` · `IMPLEMENTED` · `TESTED` · `VERIFIED ON HARDWARE`.  
*(No item is marked `VERIFIED ON HARDWARE` without physical R36 Ultra execution.)*

---

## 10-Phase Master Overview

| Phase | Description | Status |
|---|---|---|
| **1** | Hardware identification | **BLOCKED** *(Audit tooling, FDT parser & probe script **TESTED**; binary EmuELEC DTB & live probe output pending)* |
| **2** | Linux foundation | **BLOCKED** *(Session manager, 5 systemd units, settings store & nav controller **TESTED**; ARM64 boot & GPU lock pending)* |
| **3** | Bootable image pipeline | **BLOCKED** *(Build scripts, chroot stage, partition spec, safe flasher, `--validate-stage`, & repaired `nova-os-ci.yml` **TESTED**; `.img.xz` requires external `x86_64` host or GitHub Actions `workflow_dispatch`)* |
| **4** | Arcade | **TESTED** *(SQLite schema, FS/pure ROM scanner, HTTP metadata client, subprocess emulator runner & host preview; native ARM64 renderer & HW test pending)* |
| **5** | Music | **TESTED** *(Queue/repeat/provider engine, real TCP MPD client, local scanner, `mpd.conf` & streaming matrix; physical ALSA test pending)* |
| **6** | Desktop | **IMPLEMENTED** *(Openbox `rc.xml`, `menu.xml`, `autostart`, `tint2rc`, `controller-desktop.gptk`, `nova-pkg.sh` & Pocket PC apps config-validated; ARM64 X11 test pending)* |
| **7** | Onboarding and system experience | **TESTED** *(Offline onboarding wizard, 5-theme engine, atomic settings recovery, safe-off LED policy, non-blocking boot splash & power guard; HW test pending)* |
| **8** | Performance and optimisation | **BLOCKED** *(Memory budgets, LRU cache cap, on-demand Openbox, `< 45 FPS` theme auto-downgrade & ZRam configs **IMPLEMENTED**; physical FPS/RAM/thermal measurements pending)* |
| **9** | Testing and quality assurance | **TESTED** *(Unified `validate-nova-repo.sh` suite passes 46/46 `node:test` assertions, 7/7 stages, bash/JSON/XML & `tsc --noEmit`; physical HW QA pending)* |
| **10** | Release engineering | **IN PROGRESS** *(All release/install/reproducibility/user/known-issues docs & CI release workflow **IMPLEMENTED**; binary `.img.xz` & SHA-256 await `workflow_dispatch` CI run + Phase 1 hardware lock)* |

---

## Detailed Phase Breakdown

### Phase 1 — Hardware Identification
- **Completed:** Live read-only audit of `southoz/dArkOSRE-R36` and `lcdyk0517/arkos4clone`; preserved EmuELEC `boot.ini`/`extlinux.conf`/`resize.log` in `hardware/evidence/emuelec-evidence-inventory.json`; built FDT v17 binary parser (`src/utils/fdtParser.ts`, `hardware/probes/inspect-dtb.ts`), upgraded read-only probe (`hardware/probes/nova-r36ultra-probe.sh`), authored `MASTER-ENGINEERING-AUDIT.md` and `R36-ULTRA-HARDWARE-IDENTIFICATION.md`.
- **Incomplete / Blocking:** Binary `rk3326-evb-lp3-v12-linux.dtb` not uploaded; live `nova-r36ultra-probe.sh` output from physical R36 Ultra pending.
- **Tested:** `evidenceParser.test.ts`, `fdtParser.test.ts` (including live parse of upstream `GR36-MB V1.1` & `arkos4clone` R36 Ultra vs R36 Ultra X DTBs), `bash -n`.
- **Hardware-verified:** Display, controls, and audio confirmed working under EmuELEC by user; ArkOS/Debian compatibility unverified.
- **Exact next action:** Run `nova-r36ultra-probe.sh` over EmuELEC SSH and upload binary `rk3326-evb-lp3-v12-linux.dtb`.

### Phase 2 — Linux Foundation
- **Completed:** Hybrid Debian ARM64 / `dArkOSRE-R36` overlay architecture (`documentation/architecture.md`), upgraded `nova-session-manager.sh` (with `'settings'`, `recover` & `shutdown`), 5 systemd units (`nova-session`, `nova-audio`, `nova-power`, `nova-boot-splash`, `nova-firstboot`), atomic settings store (`core/settings/settingsStore.ts`), unified navigation controller (`core/navigation/navigationController.ts`), GPU diagnostics (`nova-sysctl.sh gpu`), and APT package bridge (`nova-pkg.sh`).
- **Incomplete / Blocking:** ARM64 systemd boot test and `libmali` vs. `Panfrost` GPU driver confirmation.
- **Tested:** `settingsStore.test.ts`, `navigationController.test.ts`, `novaRuntime.integration.test.ts`, non-root session-manager & power-monitor integration tests, systemd unit validation.
- **Hardware-verified:** None.
- **Exact next action:** Confirm kernel/DTB/GPU stack from Phase 1 probe before flashing any test card.

### Phase 3 — Bootable Image Pipeline & GitHub Actions CI
- **Completed:** `boot/build/nova-build.conf`, `boot/build/build-nova-image.sh` (with `--smoke-test`, `--validate-stage`, `--fetch-base`, `--dry-run`, `--build`, `--with-apt` `qemu-aarch64-static` chroot, and `*r36ultrax*` DTB rejection), `boot/profiles/r36-ultra-boot.ini.tmpl`, `boot/partitions/r36-ultra-32gb.sfdisk.tmpl`, `scripts/build/flash-nova-sd.sh`, and `.github/workflows/nova-os-ci.yml`.
- **CI Fix Applied (Post-`5519d63`):** Replaced `npm ci` with `npm install --no-audit --no-fund` (no `cache: 'npm'`, compatible with `bun.lock` / absent `package-lock.json`), pre-populated MIT R36 Ultra DTB defaults (`target_dtb_url` + SHA-256 `f21dd144...`), and added CI-level `*r36ultrax*` URL/SHA-256 refusal and clear missing-input guidance.
- **Incomplete / Blocking:** Generating actual `.img` / `.img.xz` / `.sha256` requires triggering GitHub Actions `workflow_dispatch` (or running on an external `x86_64` Debian/Ubuntu host with `/dev/loop*`, `kpartx`, `btrfs-progs`, `exfatprogs`, `dtc`, `xz`, and `qemu-aarch64-static`).
- **Tested:** `bash -n`, `build-nova-image.sh --smoke-test`, `build-nova-image.sh --validate-stage`, `boot/build/buildPipeline.test.ts`.
- **Hardware-verified:** None.
- **Exact next action:** Push updated workspace to `nirmal4school-oss/Nova-` `main`, confirm Job 1 passes, then run **Actions → `NOVA OS x86_64 CI & Controlled Image Pipeline` → Run workflow** with `build_disk_image=true`, `upstream_base_url`, and `upstream_base_sha256` (keeping the pre-populated MIT R36 Ultra DTB defaults).

### Phase 4 — Arcade
- **Completed:** `arcade/library/schema.sql`, `romScanner.ts`, real Linux filesystem scanner & duplicate detector (`fsRomScanner.ts`), metadata provider rules (`providers.ts`), real HTTP scraper with 429 retry/timeout/dedup/cache fallback (`httpScraper.ts`), launch planner (`launchGame.ts`), real subprocess emulator runner with config backup & crash recovery (`runEmulator.ts`).
- **Incomplete / Blocking:** Compiled native ARM64 SDL2/GLES UI binary (blocked on Phase 1 GPU driver proof) and real RetroArch/DraStic/PPSSPP execution on device.
- **Tested:** `romScanner.test.ts`, `fsRomScanner.test.ts`, `providers.test.ts`, `httpScraper.test.ts`, `launchGame.test.ts` (real temp-dir FS + real subprocess spawn tests).
- **Hardware-verified:** None.
- **Exact next action:** Lock ARM64 renderer once GPU driver is known; verify real emulator launches and save-state preservation on a separate test microSD.

### Phase 5 — Music
- **Completed:** `music/musicEngine.ts`, real MPD TCP protocol client & local audio folder scanner (`music/playback/mpdClient.ts`), `music/playback/mpd.conf`, `music/streaming-compatibility.md`.
- **Incomplete / Blocking:** Live `mpd` playback on physical RK817 `SPK_HP` audio hardware and 1 GB RAM streaming benchmarks.
- **Tested:** `musicEngine.test.ts` and `mpdClient.test.ts` (real local TCP socket MPD server + temp-dir FLAC scan).
- **Hardware-verified:** None.
- **Exact next action:** Verify ALSA speaker & 3.5 mm jack switching on target hardware.

### Phase 6 — Desktop
- **Completed:** `desktop/openbox/rc.xml`, `menu.xml`, `autostart`, `tint2rc`, `desktop/shortcuts/controller-desktop.gptk`, `core/services/nova-pkg.sh`, and 11 interactive Pocket PC workstation tools in `NovaDesktopView.tsx`.
- **Incomplete / Blocking:** Real Xorg/Openbox 720×720 DPI/font tuning and `gptokeyb` controller-to-pointer testing on ARM64 hardware.
- **Tested:** XML/shell validation and overlay inclusion in `build-nova-image.sh --validate-stage`.
- **Hardware-verified:** None.
- **Exact next action:** Boot Openbox on test image and validate controller-only navigation and RAM reclaim on exit.

### Phase 7 — Onboarding & System Experience
- **Completed:** Offline-capable `onboarding/onboardingFlow.ts`, 5-theme engine (`core/theme/themeEngine.ts`), safe-off `core/led/ledPolicy.ts`, atomic `core/settings/settingsStore.ts` + `default-settings.json`, `nova-boot-splash.sh`/`.service`, `nova-firstboot.service`, `nova-power-monitor.sh`/`.service`, `nova-audio-init.sh`/`.service`.
- **Incomplete / Blocking:** Physical controller keycode mapping, brightness sysfs control, and cold first-boot verification.
- **Tested:** `onboardingFlow.test.ts`, `themeEngine.test.ts`, `settingsStore.test.ts`, `navigationController.test.ts`, power-monitor & session-manager integration tests.
- **Hardware-verified:** None.
- **Exact next action:** Verify `/sys/class/backlight/*` and `/dev/input/event*` mappings from Phase 1 probe.

### Phase 8 — Performance & Optimisation
- **Completed:** On-demand X11/Openbox teardown policy, bounded 512 MiB LRU artwork cache, low-memory MPD buffer (`2048 KB`), `zram-tools` pinned in `nova-build.conf`, `< 45 FPS` / software-renderer theme auto-downgrade guard, gameplay scraper-pause guard.
- **Incomplete / Blocking:** Actual physical RAM, cold-boot time, sustained FPS, thermal, and battery measurements cannot be collected without physical R36 Ultra hardware.
- **Tested:** Cache eviction, theme performance fallback, and session teardown integration tests.
- **Hardware-verified:** None.
- **Exact next action:** Collect real `free -m`, `systemd-analyze`, FPS, and thermal metrics on physical R36 Ultra.

### Phase 9 — Testing & Quality Assurance
- **Completed:** Unified `scripts/validation/validate-nova-repo.sh` runner executing 46/46 `node:test` assertions across 14 test files, bash syntax checks, `--validate-stage` rootfs overlay & systemd verification, JSON/XML validation, and `tsc --noEmit`.
- **Incomplete / Blocking:** Hardware integration test suite (boot, display, Wi-Fi, audio, emulators, suspend).
- **Tested:** All host-executable software & integration suites executed and verified.
- **Hardware-verified:** None.
- **Exact next action:** Run hardware QA checklist in `documentation/RELEASE-TEST-REPORT.md` on a separate test microSD.

### Phase 10 — Release Engineering
- **Completed:** `INSTALLATION.md`, `RELEASE-TEST-REPORT.md`, `KNOWN-ISSUES.md`, `BUILD-REPRODUCIBILITY.md`, `USER-GUIDE.md`, `recovery.md`, `release-notes.md`, and `.github/workflows/nova-os-ci.yml` (uploads `NOVA-R36Ultra.img.xz` & `NOVA-R36Ultra.img.sha256` as artifacts and optionally attaches them to a draft GitHub Release when `publish_release=true`).
- **Incomplete / Blocking:** Final `.img`, `.img.xz`, SHA-256 checksum, and build log artifacts depend on triggering `workflow_dispatch` on GitHub Actions (or running on an external `x86_64` Linux host).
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
