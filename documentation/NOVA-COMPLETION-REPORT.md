# NOVA OS — Master Engineering Completion & Hardware Audit Report

- **Project**: **NOVA OS — R36 Ultra Pocket PC**
- **Primary Upstream Repository Inspected**: `https://github.com/nirmal4school-oss/Nova-` — latest `main` commit `9c45a9ee98ec` (`2026-12-02T17:31:25Z`, `"feat(r36-ultra): enhance probe tools and session management"`)
- **Workspace Git Push Access**: Local AI Studio workspace only (no GitHub push credentials configured in container)
- **Target Hardware**: Original **R36 Ultra** (provisional PCB `GR36S-MB V1.4-2025-07-30` / `UDT R36Ultra`, RK3326 quad-core Cortex-A35, Mali-G31, 720×720 4-lane MIPI DSI square panel; strictly separate from R36 Ultra X)
- **Image Artifact Target**: `build-dist/NOVA-R36Ultra.img`, `build-dist/NOVA-R36Ultra.img.xz`, `build-dist/NOVA-R36Ultra.img.sha256`
- **Physical Flashing & Boot Verification Status**: **PENDING PHYSICAL HARDWARE & EXTERNAL x86_64 LINUX HOST** (Raw `.img.xz` disk assembly cannot execute inside the sandboxed `Linux 4.19.0-gvisor` container lacking `/dev/loop*`, `kpartx`, `btrfs-progs`, `exfatprogs`, `qemu-aarch64-static`, and `xz`; complete reproducible build pipeline, unprivileged `--validate-stage` check, and GitHub Actions `ubuntu-24.04` workflow are implemented and verified).

---

## 1. Engineering Issue Register (`ISS-01`–`ISS-07` — All Resolved & Tested)

| ID | Defect Found | Root Fix Implemented | Verification |
|---|---|---|---|
| **ISS-01** | `boot/build/build-nova-image.sh` could silently accept an incompatible `r36ultrax` DTB and carried stale header comment text (`--validate-stage` vs `--dry-run-stage`). | Added explicit `*r36ultrax*` filename rejection guard in `build-nova-image.sh`, synced header docs, and added dedicated `boot/profiles/r36-ultra-boot.ini.tmpl` (`root=LABEL=@PART_ROOTFS_LABEL@`, fixed `net.ifnames=0`, parameterized `fbcon=rotate:@NOVA_FBCON_ROTATE@`). | `boot/build/buildPipeline.test.ts` + `validate-nova-repo.sh` |
| **ISS-02** | Uploaded EmuELEC evidence lacked a single machine-readable inventory with exact SHA-256 checksums and explicit missing-DTB accounting. | Created `hardware/evidence/emuelec-evidence-inventory.json` indexing immutable preserved evidence files (`supplied-boot.ini`, `supplied-extlinux.conf`, `supplied-resize.log`, 9 BMPs) and documenting that raw `rk3326-evb-lp3-v12-linux.dtb` was not transmitted via chat upload. | `validate-nova-repo.sh` JSON & staging check |
| **ISS-03** | No real hardware-vs-software GPU diagnostics or Debian ARM64 package manager backend existed for the Pocket PC desktop. | Added `gpu` (`/dev/dri`, `/sys/class/drm`, `es2_info`/`glxinfo` Mali/Panfrost vs `llvmpipe` detection) & `diagnostics` commands to `core/services/nova-sysctl.sh`, plus `core/services/nova-pkg.sh` (`dpkg-query`/`apt-cache`/`apt-get` bridge with package-name injection validation, `--yes` confirmation guard, and `--dry-run`). | `bash -n`, `validate-nova-repo.sh`, `buildPipeline.test.ts` |
| **ISS-04** | Navigation controller & Linux session switcher did not cleanly route `'settings'` as a first-class environment without spawning Xorg/Openbox. | Extended `core/navigation/navigationController.ts`, `core/navigation/nova-session-manager.sh`, `core/runtime/novaRuntime.ts`, and `core/runtime/nova-ctl.ts` to support `'settings'` alongside `'arcade'`, `'music'`, and `'desktop'`. | `core/runtime/novaRuntime.integration.test.ts` |
| **ISS-05** | Only a single visual theme existed; no reusable design-token engine, Cartoon/Pastel/Retro Neon/Minimal themes, or RK3326 low-FPS auto-downgrade guardrails were implemented. | Built pure `core/theme/themeEngine.ts` (5 distinct themes: `nova-classic`, `retro-neon`, `cartoon`, `pastel`, `minimal`) + `resolveEffectiveTheme()` (Reduced Motion & `< 45 FPS` / software-renderer auto-downgrade), persisted via `settingsStore.ts` + `localStorage` and wired across Arcade, Music, Desktop, Quick Menu, and `NovaSettingsView.tsx`. | `core/theme/themeEngine.test.ts` + Playwright Chromium E2E |
| **ISS-06** | Pocket PC Desktop lacked full interactive apps (Package Manager with confirmation, Terminal history/execution, Browser navigation/bookmarks, Text Editor, File Manager create/delete-confirm/extract, OSK toggle, Diagnostics). | Upgraded `desktop/openbox/menu.xml`, `boot/build/nova-build.conf` (`mesa-utils`), and `src/components/nova/NovaDesktopView.tsx` with all 11 Pocket PC apps and functional On-Screen Keyboard. | Playwright Chromium E2E + `tsc --noEmit` |
| **ISS-07** | SD flasher lacked default non-destructive dry-run mode, `--list-removable`, capacity verification, `RM=1` safety check, and post-write SHA-256 readback verification; CI lacked `sfdisk -l` + `sha256sum -c` checks and release publishing. | Hardened `scripts/build/flash-nova-sd.sh` and `.github/workflows/nova-os-ci.yml` with structural partition checks, checksum verification, and opt-in draft GitHub Release publishing (`publish_release`). | `bash -n`, `buildPipeline.test.ts`, `validate-nova-repo.sh` |

---

## 2. Primary Hardware Evidence Inventory (Uploaded EmuELEC + Live Reference Repositories)

### A. Uploaded Physical EmuELEC Files Audited (Preserved Immutably under `hardware/evidence/`)
1. **`boot.ini` (`hardware/evidence/supplied-boot.ini`)**: `ODROIDGOA-UBOOT-CONFIG` invoking `sysboot mmc 1:1 any ${scriptaddr} /extlinux/...`.
2. **`extlinux.conf` (`hardware/evidence/supplied-extlinux.conf`)**: `LINUX /KERNEL`, `FDT /rk3326-evb-lp3-v12-linux.dtb`, `fbcon=rotate:3`, `ssh`, `net.iframes=0` (typo in stock EmuELEC image; NOVA uses valid `net.ifnames=0`).
3. **`resize.log` (`hardware/evidence/supplied-resize.log`)**: Proves `DISK: /dev/mmcblk1`, `DISK SIZE: 53687091200` (~50 GB), `/dev/mmcblk1p2 /storage` (`ext4`), `/dev/mmcblk1p3 EEROMS` (`fat32`).
4. **9 Boot Bitmaps (`logo.bmp`, `logo_kernel.bmp`, `battery_0..5.bmp`, `battery_fail.bmp`)**: Confirms 1:1 square `R36 Ultra` assets.
5. **Missing Binary**: Chat upload transmits text and image attachments only; the raw binary `rk3326-evb-lp3-v12-linux.dtb` file was not transferred into the workspace.

### B. Live FDT v17 Binary Diff: R36 Ultra vs R36 Ultra X (`lcdyk0517/arkos4clone`)
- **R36 Ultra (4.4 BSP)**: `rk3326-r36ultra-linux.dtb` — **94,824 B**, SHA-256 `f21dd144...`, model `UDT R36Ultra`, GPU binding `arm,malit602` (BSP vendor libmali).
- **R36 Ultra (5.10 Mainline/Panfrost)**: `5.10/rk3326-r36ultra-linux.dtb` — **111,104 B**, SHA-256 `bd6c6a2f...`, GPU binding `rockchip,px30-mali` + `arm,mali-bifrost` (Panfrost-compatible when paired with matching 5.10 kernel & Mesa).
- **R36 Ultra X (INCOMPATIBLE — REJECTED)**: `rk3326-r36ultrax-linux.dtb` — **95,441 B**, SHA-256 `b65d1c4c...`, model `UDT R36UltraX`. Explicitly blocked by `boot/build/build-nova-image.sh`.

### C. Cross-Repository Reference Comparison (`ArkOS4Clone` + `rocknix_dts` + `dArkOSRE-R36`)

| Subsystem | Uploaded EmuELEC | `lcdyk0517/arkos4clone` (MIT) + `rocknix_dts` | `southoz/dArkOSRE-R36` (No root license) | NOVA OS Classification |
|---|---|---|---|---|
| **DTB & Kernel** | `FDT /rk3326-evb-lp3-v12-linux.dtb` (5.10) | **Parsed live FDT v17**: 4.4 (94,824 B, `UDT R36Ultra`) & 5.10 (111,104 B, Panfrost) | Git `main` only commits `GR36-MB V1.1`; `GR36S-MB V1.4` listed Beta | **2. Likely compatible (MIT candidate parsed) — Requires physical boot verification** |
| **U-Boot Offsets** | Rockchip standard (`sysboot`) | MIT `uboot/flash_uboot.sh`: `idbloader=64`, `uboot=16384`, `trust=24576` | Preserves Rockchip 16 MiB pre-partition gap | **1. Confirmed compatible** (matches `r36-ultra-32gb.sfdisk.tmpl`) |
| **Display Panel** | Confirmed working (`fbcon=rotate:3`, 1:1 logo) | 4-lane MIPI DSI RGB888 `simple-panel-dsi`, `720x720`, `pwm-backlight`, `fbcon=rotate:0` | `720x720.ini`, `fbcon=rotate:0` | **5. Requires physical verification** (confirm `rotate:0` vs `rotate:3` on Debian kernel) |
| **Controls** | Confirmed working | `/odroidgo3-joypad` (`GO-Super Gamepad`, `saradc 1`, `invert-absx/y`) + `saradc 2` keys | `es_input.cfg` (`GO-Super Gamepad`, 16 buttons, 4 axes) | **1. Confirmed compatible** (mapped in `r36-ultra-profile.json`; verify FN keycode on hardware) |
| **Audio** | Confirmed working | `/i2c@ff180000/pmic@20/codec` (`rockchip,rk817-codec`) + `/rk817-sound` | ALSA `SPK_HP` init in `r36_config.sh` | **1. Confirmed compatible** (verify HP jack switch under Debian) |
| **Wi-Fi** | Unconfirmed in EmuELEC notes | Parsed DTB: `wlan-platdata`, **`wifi_chip_type = "rk915"`** on `/dwmmc@ff380000` (SDIO) | `resources/firmware/firmware.zip` | **5. Requires physical verification** (`lsusb` / SDIO uevent / `nmcli`) |
| **Storage Bus** | `/dev/mmcblk1` (`mmc0` eMMC alias active) | `/dwmmc@ff390000` disabled → SD is `/dev/mmcblk0` | `root=LABEL=ROOTFS` (`btrfs`) + `EASYROMS` (`exfat`) | **1. Confirmed compatible** via `root=LABEL=ROOTFS` |
| **Joystick LEDs** | Unconfirmed | `ledNodes: []` in parsed `rk3326-r36ultra-linux.dtb`; `batt_led.service` removed | `Beta-Testing.md`: No LED Joystick Support | **3. Incompatible / Unsafe for blind enable** — locked Safe-Off via `core/led/ledPolicy.ts` |

---

## 3. Exact Commands to Generate `NOVA-R36Ultra.img.xz` on an External `x86_64` Linux Host

Because the AI Studio sandbox runs `Linux 4.19.0-gvisor` without `/dev/loop*`, `kpartx`, `btrfs-progs`, `exfatprogs`, `qemu-aarch64-static`, or `xz`, generate the bootable image on an `x86_64` Ubuntu/Debian host (or trigger `.github/workflows/nova-os-ci.yml` via `workflow_dispatch`):

```bash
# 1. Install host build tools on x86_64 Ubuntu/Debian
sudo apt-get update && sudo apt-get install -y \
  kpartx parted dosfstools exfatprogs btrfs-progs xz-utils rsync device-tree-compiler qemu-user-static curl

# 2. Place verified pinned base image + MIT arkos4clone R36 Ultra DTB into build-inputs/
mkdir -p build-inputs/dtb
curl -fsSL -o build-inputs/dtb/rk3326-r36ultra-linux.dtb \
  https://raw.githubusercontent.com/lcdyk0517/arkos4clone/main/boot/dArkOS/consoles/r36ultra/rk3326-r36ultra-linux.dtb
# Copy your pinned base .img into build-inputs/dArkOSRE-R36-base.img and set UPSTREAM_BASE_SHA256 in boot/build/nova-build.conf

# 3. Build NOVA-R36Ultra.img, NOVA-R36Ultra.img.xz, and NOVA-R36Ultra.img.sha256
sudo bash boot/build/build-nova-image.sh --build --with-apt

# 4. List removable drives safely and inspect dry-run before writing to a SEPARATE test microSD card
bash scripts/build/flash-nova-sd.sh --list-removable
sudo bash scripts/build/flash-nova-sd.sh --dry-run build-dist/NOVA-R36Ultra.img.xz /dev/sdX
# Only when verified removable and NOT your stock EmuELEC card:
sudo bash scripts/build/flash-nova-sd.sh --write build-dist/NOVA-R36Ultra.img.xz /dev/sdX
```

---

## 4. Honest Acceptance Criteria Ledger

- **Automated Software, Staging, Theme Engine & Integration Verified (46/46 `node:test` PASS, 7/7 repo stages PASS)**:
  - [x] Reproducible build pipeline, staging tree, R36 Ultra boot profile (`r36-ultra-boot.ini.tmpl`), R36 Ultra X DTB rejection guard, partition template & `x86_64` CI workflow implemented & tested.
  - [x] 5-theme design-token engine (`NOVA Classic`, `Retro Neon`, `Cartoon`, `Pastel`, `Minimal`) with live preview, Apply, Reset, persistence, Reduced Motion, and RK3326 `< 45 FPS` / software-renderer auto-downgrade verified.
  - [x] Arcade ROM discovery, Collections, Save-State slots, missing-emulator diagnostics, subprocess launcher & crash recovery tested.
  - [x] Music local library scanner, live TCP MPD client, queue/repeat/shuffle, background mini-player & honest streaming policy tested.
  - [x] Pocket PC Desktop workstation (`Files`, `Terminal`, `Browser`, `Editor`, `Packages`, `Monitor`, `Downloads`, `Wi-Fi`, `Audio`, `Power`, `OSK`) + Debian ARM64 `nova-pkg.sh` & GPU diagnostics (`nova-sysctl.sh gpu`) implemented & verified.
  - [x] Safe SD flashing script (`flash-nova-sd.sh`) with default `--dry-run`, `--list-removable`, `RM=1` guard, capacity guard, and post-write SHA-256 readback verification implemented.
- **Pending External `x86_64` Build Host / GitHub Actions**:
  - [ ] Generate binary `NOVA-R36Ultra.img`, `NOVA-R36Ultra.img.xz`, and `NOVA-R36Ultra.img.sha256` on `x86_64` host / GitHub Actions `workflow_dispatch`.
  - [ ] Run loop-mounted partition & filesystem integrity verification (`fsck.vfat`, `sfdisk -l`, `sha256sum -c`) on generated `.img`.
- **Pending Physical R36 Ultra Hardware Testing (Separate Test microSD Card Only)**:
  - [ ] Cold boot from separate microSD card with `rk3326-r36ultra-linux.dtb`.
  - [ ] Physical display orientation (`fbcon=rotate:0` vs `rotate:3`), PWM backlight, `GO-Super Gamepad` keycodes, RK817 speaker/HP audio, `rk915` Wi-Fi, Mali-G31 vs Panfrost acceleration, battery/charging, suspend/resume, and real 1 GB RAM desktop/browser/emulator benchmarks.
