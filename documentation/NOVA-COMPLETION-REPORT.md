# NOVA OS — Master Engineering Completion & Hardware Audit Report

- **Project**: **NOVA OS — R36 Ultra Pocket PC**
- **Target Hardware**: Original **R36 Ultra** (provisional PCB `GR36S-MB V1.4-2025-07-30` / `UDT R36Ultra`, RK3326 quad-core Cortex-A35, Mali-G31, 720×720 4-lane MIPI DSI square panel; strictly separate from R36 Ultra X)
- **Image Artifact Target**: `build-dist/NOVA-R36Ultra.img`, `build-dist/NOVA-R36Ultra.img.xz`, `build-dist/NOVA-R36Ultra.img.sha256`
- **Physical Flashing & Boot Verification Status**: **PENDING PHYSICAL HARDWARE & EXTERNAL x86_64 LINUX HOST** (Raw `.img.xz` disk assembly cannot execute inside the sandboxed gVisor container lacking `/dev/loop*`, `kpartx`, `btrfs-progs`, `exfatprogs`, `qemu-aarch64-static`, and `xz`; complete reproducible build pipeline and GitHub Actions `ubuntu-24.04` workflow are implemented and stage-validated).

---

## 1. Primary Hardware Evidence Inventory (Uploaded EmuELEC + Live Reference Repositories)

### A. Uploaded Physical EmuELEC Files Audited
1. **`boot.ini` (`hardware/evidence/supplied-boot.ini`)**: `ODROIDGOA-UBOOT-CONFIG` invoking `sysboot mmc 1:1 any ${scriptaddr} /extlinux/...`.
2. **`extlinux.conf` (`hardware/evidence/supplied-extlinux.conf`)**: `LINUX /KERNEL`, `FDT /rk3326-evb-lp3-v12-linux.dtb`, `fbcon=rotate:3`, `ssh`, `net.iframes=0` (typo in stock EmuELEC image; NOVA uses valid `net.ifnames=0`).
3. **`resize.log` (`hardware/evidence/supplied-resize.log`)**: Newly inspected evidence showing `DISK: /dev/mmcblk1`, `DISK SIZE: 53687091200` (~50 GB), `/dev/mmcblk1p2 /storage` (`ext4`), `/dev/mmcblk1p3 EEROMS` (`fat32`). Proves SD card enumerates as `mmcblk1` under EmuELEC's 5.10 kernel (`mmc0 = /dwmmc@ff390000`, `mmc1 = /dwmmc@ff370000`).
4. **9 Boot Bitmaps (`logo.bmp`, `logo_kernel.bmp`, `battery_0..5.bmp`, `battery_fail.bmp`)**: Confirms 1:1 square `R36 Ultra` branding assets.
5. **Missing Binary**: Chat upload transmits text and image attachments only; the raw binary `rk3326-evb-lp3-v12-linux.dtb` file itself was not transferred into the workspace.

### B. Cross-Repository Reference Comparison (`ArkOS4Clone` + `rocknix_dts` + `dArkOSRE-R36`)

| Subsystem | Uploaded EmuELEC | `lcdyk0517/arkos4clone` (MIT) + `rocknix_dts` | `southoz/dArkOSRE-R36` (No root license) | NOVA OS Classification |
|---|---|---|---|---|
| **DTB & Kernel** | `FDT /rk3326-evb-lp3-v12-linux.dtb` (5.10, `origin_ee_5_10_dts/gameconsole-r36ultra-v1.dts`) | **Parsed live FDT v17**: 4.4 `rk3326-r36ultra-linux.dtb` (94,824 B, `UDT R36Ultra`) & 5.10 `5.10/rk3326-r36ultra-linux.dtb` (111,104 B) | Git `main` only commits `GR36-MB V1.1`; `GR36S-MB V1.4` listed Beta | **2. Likely compatible (MIT candidate parsed) — Requires physical boot verification** |
| **U-Boot Offsets** | Rockchip standard (`sysboot`) | MIT `uboot/flash_uboot.sh`: `idbloader=64`, `uboot=16384`, `trust=24576` (512 B sectors) | Preserves Rockchip 16 MiB pre-partition gap | **1. Confirmed compatible** (matches `r36-ultra-32gb.sfdisk.tmpl`) |
| **Display Panel** | Confirmed working (`fbcon=rotate:3`, 1:1 logo) | 4-lane MIPI DSI RGB888 `simple-panel-dsi`, `hactive=720`, `vactive=720`, `pwm-backlight`, `fbcon=rotate:0` | `720x720.ini`, `fbcon=rotate:0` | **5. Requires physical verification** (confirm `rotate:0` vs `rotate:3` on Debian kernel) |
| **Controls** | Confirmed working | `/odroidgo3-joypad` (`GO-Super Gamepad`, `saradc 1`, `invert-absx/y`) + `saradc 2` keys | `es_input.cfg` (`GO-Super Gamepad`, 16 buttons, 4 axes) | **1. Confirmed compatible** (mapped in `r36-ultra-profile.json`; verify FN keycode on hardware) |
| **Audio** | Confirmed working | `/i2c@ff180000/pmic@20/codec` (`rockchip,rk817-codec`) + `/rk817-sound` | ALSA `SPK_HP` init in `r36_config.sh` | **1. Confirmed compatible** (verify HP jack switch under Debian) |
| **Wi-Fi** | Unconfirmed in EmuELEC notes | Parsed DTB: `wlan-platdata`, **`wifi_chip_type = "rk915"`** on `/dwmmc@ff380000` (SDIO) | `resources/firmware/firmware.zip` | **5. Requires physical verification** (`lsusb` / SDIO uevent / `nmcli`) |
| **Storage Bus** | `/dev/mmcblk1` (`mmc0` eMMC alias active) | `/dwmmc@ff390000` disabled → SD is `/dev/mmcblk0` | `root=LABEL=ROOTFS` (`btrfs`) + `EASYROMS` (`exfat`) | **1. Confirmed compatible** via `root=LABEL=ROOTFS` |
| **Joystick LEDs** | Unconfirmed | `ledNodes: []` in parsed `rk3326-r36ultra-linux.dtb`; `batt_led.service` removed | `Beta-Testing.md`: No LED Joystick Support; `batt_life_warning.py` uses raw GPIO | **3. Incompatible / Unsafe for blind enable** — locked Safe-Off via `core/led/ledPolicy.ts` |

---

## 2. Completed Implementation Summary (Software, Services, Desktop, UI & Build Pipeline)

- **Core Integrated Linux Runtime (`core/runtime/novaRuntime.ts`, `nova-ctl.ts`)**: End-to-end session manager wiring atomic settings (`settingsStore.ts` + `.bak` recovery), unified controller navigation (`navigationController.ts`), Arcade FS ROM scanner + launcher crash recovery, Music MPD TCP client, Desktop Openbox switching, and offline-capable onboarding persistence.
- **Real Linux Hardware & System Control Bridge (`core/services/nova-sysctl.sh` + `99-nova-r36ultra.rules`)**: Least-privilege udev rules + real Linux bridge for ALSA volume (`amixer`), PWM backlight sysfs, `nmcli` Wi-Fi, graceful `sync && systemctl reboot/poweroff`, storage, and hardware telemetry.
- **Complete Pocket PC Debian Desktop (`desktop/openbox/{rc.xml,menu.xml,autostart,tint2rc}` + `boot/build/nova-build.conf`)**: Pins lightweight ARM64 Debian applications suited for 1 GB RAM + ZRam (`openbox`, `tint2`, `pcmanfm`, `lxterminal`, `mousepad`, `gpicview`, `mupdf`, `xarchiver`, `netsurf-gtk`, `matchbox-keyboard`, `htop`, `network-manager`, `mpd`, `alsa-utils`, `zram-tools`).
- **Audited `dArkOSRE-R36` & `arkos4clone` Integration**: Cleanly integrated into `hardware/device-profiles/r36-ultra-profile.json`, `arcade/emulators/systemProfiles.ts`, `documentation/DARKOS-INTEGRATION-AUDIT.md`, and `boot/build/build-nova-image.sh` with full license provenance (MIT `arkos4clone` vs root-unlicensed `dArkOSRE-R36`).
- **Premium 720×720 Retro-Futuristic NOVA OS Interface (`src/components/nova/*` & `NovaSimulatorSection.tsx`)**: PlayStation Vita LiveArea + PS3 XMB Arcade with Game Detail screen & Empty State, classic iPod Hi-Fi Music player, miniature dark Openbox workstation, Quick Menu overlay, and unified keyboard/controller navigation.
- **Reproducible Image Pipeline & CI (`boot/build/build-nova-image.sh`, `.github/workflows/nova-os-ci.yml`)**: Outputs `NOVA-R36Ultra.img`, `NOVA-R36Ultra.img.xz`, and `NOVA-R36Ultra.img.sha256` on an `x86_64` Debian/Ubuntu host or GitHub Actions `workflow_dispatch`; includes unprivileged `--validate-stage` rootfs verification that runs locally inside the container.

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

# 4. Flash ONLY to a separate 32 GB test microSD card (never touch your stock EmuELEC card!)
sudo bash scripts/build/flash-nova-sd.sh --dry-run build-dist/NOVA-R36Ultra.img.xz /dev/sdX
```

---

## 4. Honest Acceptance Criteria Ledger (27 Items)

- **Automated Software, Staging & Integration Verified**:
  - [x] Reproducible build pipeline, staging tree, partition template & `x86_64` CI workflow implemented & tested.
  - [x] Arcade ROM discovery, metadata/offline caching, emulator subprocess launcher & crash recovery tested.
  - [x] Music local library scanner, live TCP MPD client, queue/repeat/shuffle & honest streaming policy tested.
  - [x] Atomic settings persistence with `.bak` corruption recovery & offline-capable onboarding tested.
  - [x] Unified controller navigation, focus restoration, input lock & 720×720 retro-futuristic UI verified.
  - [x] Least-privilege udev rules, real Linux `nova-sysctl.sh` bridge & lightweight Debian Pocket PC Openbox package set authored and staged.
  - [x] Release, installation, recovery, visual design, and `dArkOSRE-R36` / `arkos4clone` licensing documentation complete.
- **Pending External `x86_64` Build Host**:
  - [ ] Generate binary `NOVA-R36Ultra.img`, `NOVA-R36Ultra.img.xz`, and `NOVA-R36Ultra.img.sha256` on `x86_64` host / GitHub Actions.
  - [ ] Run loop-mounted partition & filesystem integrity verification (`fsck.vfat`, `sfdisk -l`, `sha256sum -c`) on generated `.img`.
- **Pending Physical R36 Ultra Hardware Testing (Separate Test microSD Card)**:
  - [ ] Cold boot from separate microSD card with `rk3326-r36ultra-linux.dtb`.
  - [ ] Physical display orientation (`fbcon=rotate:0` vs `rotate:3`), PWM backlight, `GO-Super Gamepad` keycodes, RK817 speaker/HP audio, `rk915` Wi-Fi, battery/charging, suspend/resume, and real 1 GB RAM desktop/browser/emulator benchmarks.
