# NOVA OS — `southoz/dArkOSRE-R36` Deep Integration & Licensing Audit

- **Upstream Repository**: `https://github.com/southoz/dArkOSRE-R36` (branch `main`, audited live via GitHub Contents API & raw source inspection)
- **Target Device**: Original **R36 Ultra** (provisional PCB candidate `GR36S-MB V1.4-2025-07-30`, RK3326-class, 720×720 square display, provisional 1 GB RAM, 32 GB microSD)
- **Root Repository License**: **None declared at root** (`license: null` in GitHub metadata). Upstream mixes GPLv2 Linux/U-Boot components, Debian packages, GPL/MIT frontends, community shell/Python scripts, binary Wi-Fi firmware blobs, and proprietary emulators (e.g. DraStic). **NOVA OS does NOT blindly vendor third-party blobs or unlicensed assets**; every adopted configuration pattern is explicitly documented, re-authored cleanly, or tracked for SBOM license review prior to image distribution.

---

## 1. Five-Tier Classification Matrix

Every audited `dArkOSRE-R36` component is classified strictly into one of five categories:

1. **Directly Reusable** — Safe to reuse on target Debian Trixie ARM64 image with minimal path adjustments (subject to license compliance & hardware verification).
2. **Reusable With Modifications** — Sound architecture or mapping that must be adapted for NOVA OS's unified session manager, safety policies, or 720×720 UI.
3. **Useful Architectural Reference Only** — Inspected to inform NOVA OS design without copying upstream files verbatim.
4. **Hardware-Specific / Not Reusable Without Device Verification** — Tied to specific board revisions, DTBs, GPIO numbers, or panel timings; blocked until binary DTB + physical probe confirm compatibility.
5. **Incompatible or Unnecessary for NOVA OS** — Conflicts with NOVA's architecture, safety policy, 1 GB RAM target, or licensing posture.

| Upstream Path | Observed Contents / Role | Classification | License / Provenance Note | NOVA OS Action |
|---|---|---|---|---|
| `files/ROOTFS/etc/emulationstation/es_input.cfg` | SDL2/ES gamepad profile for `GO-Super Gamepad` (`GUID 190000004b4800000011000000010000`, 16 buttons + 4 analog axes, L1/R1 = pageup/pagedown) | **2. Reusable With Modifications** | Community EmulationStation XML config | Mapped into `hardware/device-profiles/r36-ultra-profile.json`; verify FN/Menu keycode & axis polarity on physical unit via `evtest`. |
| `files/ROOTFS/etc/emulationstation/es_systems.cfg` | 85 KB system registry defining ROM paths (`/roms/<sys>/`), supported extensions, and `sudo perfmax ...; nice -n -19 ...; sudo perfnorm` launch chains | **2. Reusable With Modifications** | EmulationStation XML config (ArkOS/dArkOS) | Extracted core system extensions, paths, and launch contracts into `arcade/emulators/systemProfiles.ts` & `arcade/launcher/launchGame.ts`. |
| `files/ROOTFS/etc/systemd/system/r36-config.service` | Early-boot oneshot (`After=local-fs.target`, `Before=batt_led.service emulationstation.service multi-user.target`) | **1. Directly Reusable** | Systemd unit file | Preserved on base image; `core/navigation/systemd/nova-session.service` explicitly orders `After=r36-config.service`. |
| `files/ROOTFS/usr/local/bin/r36_config.sh` | Hardware detection via `/proc/cpuinfo` `Hardware`, ALSA `SPK_HP` default, gamma to `/dev/shm/CURRENT_GAMMA`, `/usr/local/bin/r36_config/video/<res>.ini`, speaker/HP GPIO | **2. Reusable With Modifications** | Community shell script (`southoz`) | Keep early-boot ALSA/gamma isolation, but override LED script auto-selection with NOVA's safe-off `core/led/ledPolicy.ts` on unverified V1.4 boards. |
| `files/ROOTFS/usr/local/bin/perfmax` & `perfnorm` | CPU/GPU governor boost (`performance`) before emulator launch and return to normal governor on exit; optional `ffplay` splash | **2. Reusable With Modifications** | ArkOS/dArkOS shell scripts | Preserved as emulator pre/post hooks in `launchGame.ts`, minus `ffplay` 1280×720 video splash bloat on 720×720 / 1 GB RAM. |
| `files/ROOTFS/usr/local/bin/ogage` | Hotkey daemon (395 KB ARM64 binary) for brightness, volume, and system combos | **3. Architectural Reference / Conditional** | Compiled binary (upstream source not bundled in repo) | Keep upstream binary on base image only if verified on target hardware; document source provenance before release. |
| `files/ROOTFS/usr/local/bin/drastic.sh`, `dreamcast.sh`, `saturn.sh`, `atomiswave.sh`, `naomi.sh`, `pico8.sh` | Standalone emulator wrapper scripts handling controller maps & per-emulator config | **1. Directly Reusable** (wrappers); **5. License-Restricted** (proprietary binaries like DraStic) | Shell wrappers vs proprietary emulator binaries | NOVA calls upstream wrappers from `launchGame.ts` without bundling proprietary binaries in the NOVA repository. |
| `files/BOOT/boot.ini` | `odroidgoa-uboot-config` loading `Image` (`0x02000000`), `uInitrd` (`0x01100000`), `rk3326-r36s-linux.dtb` (`0x01f00000`) with `root=LABEL=ROOTFS net.ifnames=0 fbcon=rotate:0` | **4. Hardware-Specific (Verification Required)** | U-Boot boot script | Do NOT mix with EmuELEC `extlinux.conf` (`fbcon=rotate:3`). Verify rotation and target DTB on physical R36 Ultra before Phase 2 lock. |
| `files/BOOT/Image` (12 MB) & `files/BOOT/dtb/*` | Compiled ARM64 kernel and board DTBs (`git main` contains `GR36-MB V1.1-20250422`, NOT `GR36S-MB V1.4-2025-07-30`) | **4. Hardware-Specific (Blocked)** | Linux Kernel (GPLv2) | Phase 2 DTB selection remains **BLOCKED** until physical `rk3326-evb-lp3-v12-linux.dtb` and/or verified V1.4 Debian DTB are inspected. |
| `files/BOOT/fstab.exfat` & `expandtoexfat.sh` | Mounts `LABEL=ROOTFS` as `btrfs` (`compress=zlib:1,ssd_spread`) and `LABEL=EASYROMS` as `exfat` | **2. Reusable With Modifications** | Shell / fstab | Partition layout mirrored in `boot/partitions/r36-ultra-32gb.sfdisk.tmpl` (256 MiB BOOT + 8 GiB ROOTFS + ~21.4 GiB EASYROMS). |
| `files/ROOTFS/usr/local/bin/batt_life_warning.py` | Directly exports raw `/sys/class/gpio/gpio{0,11,12,17}` to drive clone battery LEDs | **5. Incompatible / Unsafe for Unverified R36 Ultra** | Python script (`southoz`) | **REJECTED for R36 Ultra V1.4.** Raw unverified GPIO export risks hardware conflict. Replaced by read-only `core/services/nova-power-monitor.sh` + `core/led/ledPolicy.ts` safe-off guard. |
| `resources/firmware/firmware.zip` (3.48 MB) | Binary Wi-Fi chipset firmware blobs | **4. Hardware-Specific (Conditional)** | Redistributable vendor firmware blobs | Retain from upstream base image only after identifying exact R36 Ultra Wi-Fi USB/SDIO ID via `nova-r36ultra-probe.sh`. |
| `resources/theme/{battery,logo,system}.xcf` & `files/BOOT/battery_*.bmp` | GIMP artwork templates and 919 KB boot bitmaps | **5. Unnecessary for NOVA OS** | Custom upstream branding assets | Replaced completely by NOVA OS's original industrial design system (`documentation/NOVA-VISUAL-DESIGN-SYSTEM.md`) and clean splash service. |
| `files/BOOT/SELECT MODEL.bat` | Windows batch DTB selector | **5. Unnecessary for NOVA OS** | Community batch file | Superseded by reproducible Linux build targeting verified R36 Ultra hardware profiles (`boot/build/build-nova-image.sh`). |

---

## 2. Clean Integration Summary Implemented in NOVA OS

To integrate proven `dArkOSRE-R36` foundations cleanly **without** compromising NOVA OS architecture or hardware safety:

1. **Controller & Display Device Profile (`hardware/device-profiles/r36-ultra-profile.json`)**:
   - Encodes the verified `GO-Super Gamepad` (`es_input.cfg`) button/axis table as the provisional default mapping for NOVA's controller-first navigation (`L1`/`R1` environment switching, `A`/`B` confirm/back, `Start`/`Select` quick menu).
   - Encodes the `720×720` square viewport geometry, ALSA `SPK_HP` audio default, and explicit hardware safety gates (`joystickLedProfilesEnabled: false`, `dtbVerificationStatus: "BLOCKED"`).
2. **Unified Emulator System Registry (`arcade/emulators/systemProfiles.ts`)**:
   - Mirrors the audited `es_systems.cfg` folder conventions (`/roms/gba`, `/roms/psx`, `/roms/psp`, `/roms/snes`, `/roms/nes`, `/roms/nds`, `/roms/arcade`, `/roms/gb`, `/roms/gbc`, `/roms/megadrive`, `/roms/n64`, `/roms/dreamcast`) and launch command contracts (`perfmax` → emulator → `perfnorm`).
   - Preserves compatibility with existing user ROM folders on `EASYROMS` so users do not have to reorganize their collections.
3. **Early-Boot Ordering (`core/navigation/systemd/nova-session.service`)**:
   - Orders NOVA's session manager `After=r36-config.service` so board-specific ALSA and gamma setup completes cleanly before NOVA Arcade starts, while refusing to invoke unverified raw GPIO LED scripts (`batt_life_warning.py`).
