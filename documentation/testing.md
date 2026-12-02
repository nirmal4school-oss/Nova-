# NOVA OS — Verification & Testing Ledger (Phase 8)

Only tests actually executed are marked **PASSED**. Any check requiring a separate x86_64 Linux build host or physical R36 Ultra hardware is explicitly marked **PENDING HARDWARE / HOST**.

## 1. Executed Automated Software & Script Tests (Current Container)

| Suite | Command | Scope | Result |
|---|---|---|---|
| **Hardware Probe Parser** | `npx --yes tsx --test src/utils/evidenceParser.test.ts` | Board ID guard (GR36S V1.4 vs Ultra X vs V1.1), RAM warning, eMMC guard, LED sysfs colons, Phase 1→2 gates | **Executed — Verified in test run** |
| **FDT v17 Binary DTB Parser** | `npx --yes tsx --test src/utils/fdtParser.test.ts` | Invalid magic rejection, synthetic FDT v17 parsing + diffing, real 92,791 B Rockchip `GR36-MB V1.1` DTB extraction | **Executed — Verified in test run** |
| **Arcade ROM Scanner** | `npx --yes tsx --test arcade/library/romScanner.test.ts` | System detection, title normalization without renaming ROMs, scan-failure artwork protection, filtering & sorting | **Executed — Verified in test run** |
| **Arcade Metadata & Cache** | `npx --yes tsx --test arcade/metadata/providers.test.ts` | Gameplay-pause guard, offline deferral, secret redaction, LRU artwork cache eviction | **Executed — Verified in test run** |
| **Music Engine & Providers** | `npx --yes tsx --test music/musicEngine.test.ts` | Queue, repeat off/all/one, search, single active provider enforcement, Amazon Music unsupported flag | **Executed — Verified in test run** |
| **Onboarding & LED Policy** | `npx --yes tsx --test onboarding/onboardingFlow.test.ts` | Offline completion (Wi-Fi skip), hardware-gated LED step omission | **Executed — Verified in test run** |
| **Shell Script Syntax** | `bash -n hardware/probes/nova-r36ultra-probe.sh boot/build/build-nova-image.sh core/navigation/nova-session-manager.sh` | Bash syntax validation across all Phase 1–6 shell scripts | **Executed — Verified in test run** |
| **Build Host Env Check** | `bash boot/build/build-nova-image.sh --dry-run` | Verifies overlay integrity and honestly reports missing loop/kpartx on gVisor | **Executed — Verified in test run** |
| **TypeScript & Vite Build** | `compile_applet` + `lint_applet` (`tsc --noEmit`) | Type safety and production bundle compilation of Engineering Workbench & Simulator | **Executed — Verified in test run** |
| **Headless Browser UI Check** | `playwright-cli` (`1440x900` Chromium) | Master Dashboard, Cross-OS Comparison, Hardware Matrix, DTB Inspector, Evidence Intake, 720×720 Simulator | **Executed — Verified in test run** |

## 2. Pending Physical Hardware & External Build Host Tests (NOT EXECUTED)

- **Boot**: Cold boot, reboot, shutdown, recovery rollback, `btrfs`/`vfat`/`exfat` `fsck` on `NOVA-OS-R36-ULTRA.img.xz` — **PENDING HOST & HARDWARE**
- **Hardware**: Physical 720×720 DSI display orientation (`rotate:0` vs `rotate:3`), RK817 speaker + headphone jack switch, Wi-Fi reconnect, analog sticks/FN button, battery charging curve, OTG 5V boost, suspend/resume — **PENDING HARDWARE**
- **Performance (Never Fabricated)**: Cold boot time, sustained UI FPS (target 60 FPS / 30 FPS floor), idle/Arcade/Music/Openbox RAM usage on 1 GB RAM + ZRam, thermal & battery drain — **PENDING HARDWARE**
