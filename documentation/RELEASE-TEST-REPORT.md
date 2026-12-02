# NOVA OS — Release Test Report

**Release Version:** `0.1.0-alpha` (Pre-Hardware Verification)  
**Target Device:** Original R36 Ultra (`GR36S-MB V1.4-2025-07-30`)  
**Release Classification:** **NOT STABLE — NOT HARDWARE VERIFIED** (Binary `.img.xz` not yet assembled; pending external `x86_64` Linux host and Phase 1 binary DTB).

---

## 1. Executed Automated Software & Integration Tests

Run via `bash scripts/validation/validate-nova-repo.sh` on `Linux 4.19.0-gvisor x86_64`:

| Test Suite | Target Component | Scope Verified | Status |
|---|---|---|---|
| **Shell Syntax (`bash -n`)** | All 9 OS, probe, service, build, and flash scripts | Zero syntax errors across all shell scripts | **Executed via `validate-nova-repo.sh`** |
| **Build Pipeline Smoke Test** | `boot/build/build-nova-image.sh --smoke-test` | Verifies all 19 overlay assets, `nova-build.conf`, 5 systemd units, JSON config | **Executed via `validate-nova-repo.sh`** |
| **Session Manager Integration** | `core/navigation/nova-session-manager.sh` | Non-root `arcade` → `music` → `gameplay-enter` → `recover` → `status` transitions | **Executed via `validate-nova-repo.sh`** |
| **Power Monitor Integration** | `core/services/nova-power-monitor.sh --once` | Mock sysfs battery low warning (`12%` → rc `1`) & critical guard (`4%` → rc `2`) | **Executed via `validate-nova-repo.sh`** |
| **Hardware Evidence Parser** | `src/utils/evidenceParser.test.ts` | Board ID guards (GR36S V1.4 vs Ultra X vs V1.1), RAM/eMMC warnings, LED colons | **Executed via `node:test`** |
| **FDT v17 Binary DTB Parser** | `src/utils/fdtParser.test.ts` | Invalid header rejection, synthetic FDT v17 parse/diff, live `GR36-MB V1.1` DTB parse | **Executed via `node:test`** |
| **Unified Settings Store** | `core/settings/settingsStore.test.ts` | Schema clamping, atomic temp-write/rename, automatic `.bak` corruption recovery | **Executed via `node:test`** |
| **Navigation Controller** | `core/navigation/navigationController.test.ts` | Cross-env switching, per-env focus restoration, Back/Home, gameplay input lock | **Executed via `node:test`** |
| **ROM Scanner (Pure + FS)** | `arcade/library/{romScanner,fsRomScanner}.test.ts` | Real folder traversal, duplicate detection, ROM filename preservation, scan-failure safety | **Executed via `node:test`** |
| **Metadata Scraper & Cache** | `arcade/metadata/{providers,httpScraper}.test.ts` | Gameplay-pause guard, secret redaction, 429 retry, dedup, offline cache fallback, LRU eviction | **Executed via `node:test`** |
| **Emulator Launcher Runner** | `arcade/launcher/launchGame.test.ts` | Real `spawn` subprocess, missing-ROM rejection, config backup, guaranteed post-exit recovery | **Executed via `node:test`** |
| **Music Engine & MPD Client** | `music/{musicEngine,playback/mpdClient}.test.ts` | Queue/repeat/provider policy, real local TCP socket MPD protocol, local audio scan | **Executed via `node:test`** |
| **First-Boot & LED Policy** | `onboarding/onboardingFlow.test.ts` | 100% offline Wi-Fi skip, automatic LED test omission when hardware unverified | **Executed via `node:test`** |
| **TypeScript & Workbench UI** | `tsc --noEmit` + Vite + `playwright-cli` | 0 TS errors, 0 browser console errors/warnings | **Executed & Verified** |

---

## 2. Pending External Build Host & Physical Hardware Tests (NOT EXECUTED)

The following tests **have not been executed** and remain strictly **NOT VERIFIED ON HARDWARE**:

- [ ] `sudo bash boot/build/build-nova-image.sh --build --with-apt` on `x86_64` Debian/Ubuntu host.
- [ ] Cold boot, reboot, and shutdown on physical R36 Ultra (`GR36S-MB V1.4-2025-07-30`).
- [ ] Physical 720×720 DSI display orientation (`fbcon=rotate:0` vs `rotate:3`) and backlight brightness.
- [ ] Physical D-Pad, ABXY, shoulders, Function button, and dual analog stick mapping.
- [ ] RK817 speaker and 3.5 mm headphone jack switching (`SPK_HP`) with live `mpd` playback.
- [ ] Real RetroArch / PPSSPP / DraStic launch, gameplay, save-state preservation, and return to NOVA.
- [ ] Wi-Fi chipset driver binding, reconnection, and offline fallback.
- [ ] Measured idle, Arcade, Music, Openbox, and emulator RAM consumption on 1 GB RAM + ZRam.
- [ ] Measured cold-boot seconds, sustained UI FPS, thermal profile, and battery drain.
