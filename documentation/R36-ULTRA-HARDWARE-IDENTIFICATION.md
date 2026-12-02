# R36 Ultra Hardware Identification & Cross-OS Verification Report

**Target Device:** Original R36 Ultra handheld gaming console (provisional motherboard candidate `GR36S-MB V1.4-2025-07-30`).  
**Important Hardware Safety Rule:** Never confuse the original **R36 Ultra** with the **R36 Ultra X** or unrelated RK3326 clones. Never interchange Device Tree Blobs (`.dtb`) across unrelated Linux kernels without inspecting and validating compatible strings, panel DSI init sequences, PMIC nodes, and GPIO bindings.

---

## 1. Confirmed Separate Operating-System Boot Configurations

Two distinct operating systems have been observed in user-supplied configuration evidence. They use **different kernels, boot handoffs, and DTB filenames** and must never be conflated:

| Attribute | Configuration A — EmuELEC (Confirmed Booting on User's R36 Ultra) | Configuration B — ArkOS / `dArkOSRE-R36` |
|---|---|---|
| **Bootloader Handoff** | `ODROIDGOA-UBOOT-CONFIG` (`hardware/evidence/supplied-boot.ini`) → `sysboot mmc 1:1 any 0x00500000 /extlinux/*.conf` | ArkOS `boot.ini` (`setenv dtb_name "rk3326-odroidgo2-linux.dtb"`) / `dArkOSRE-R36` `files/BOOT/boot.ini` (`load` + `booti`) |
| **Kernel** | `LINUX /KERNEL` (monolithic EmuELEC kernel) | `Image` (`0x02000000`) + `uInitrd` (`0x01100000`) |
| **Selected DTB** | `FDT /rk3326-evb-lp3-v12-linux.dtb` *(binary not yet uploaded)* | `rk3326-odroidgo2-linux.dtb` (user's ArkOS `boot.ini`) / `rk3326-r36s-linux.dtb` (`dArkOSRE-R36`) |
| **Display Rotation Arg** | `fbcon=rotate:3` (270° clockwise) | `fbcon=rotate:0` (0° upright in `dArkOSRE-R36`) |
| **Physical Hardware Confirmed** | **Display, controls, and audio confirmed working** on physical device | Upstream `dArkOSRE-R36` `Beta-Testing.md` lists `GR36S-MB V1.4-2025-07-30` as Beta (GPIO Spk/Hp & OTG verified, **No LED Joystick Support**); git `main` only commits `GR36-MB V1.1` |
| **Cross-OS Compatibility** | **NOT proven** to work with ArkOS or Debian kernels | **NOT proven** identical to EmuELEC's `rk3326-evb-lp3-v12-linux.dtb` |

---

## 2. Complete 23-Item Hardware Identification Ledger

| # | Hardware Attribute | Current Status | Evidence / Observed Data | Independent Verification Required |
|---|---|---|---|---|
| 1 | **Exact PCB Revision** | **Inferred** | Provisional `GR36S-MB V1.4-2025-07-30` from `dArkOSRE-R36` README/Beta table. | Visual PCB silkscreen check + `/proc/device-tree/model`. |
| 2 | **SoC Identification** | **Inferred** | RK3326-class (`rockchip,rk3326` in upstream V1.1 DTB; `rk3326-evb-lp3-v12-linux.dtb` name). | `/proc/cpuinfo`, `/proc/device-tree/compatible`, `dmesg`. |
| 3 | **CPU Architecture** | **Inferred** | Quad-core ARMv8-A Cortex-A35 (`aarch64`) in RK3326 spec & V1.1 DTB. | `uname -m` + `/proc/cpuinfo` from physical device. |
| 4 | **RAM Capacity** | **Unknown** | Provisionally 1 GB LPDDR3/DDR3L (dynamic U-Boot `/memory` node in V1.1 DTB). | `/proc/meminfo` (`MemTotal`) & `free -m` from probe. |
| 5 | **GPU** | **Inferred** | Mali-G31 MP2 (`arm,malit602`/`arm,mali-midgard` compatible in V1.1 DTB). | `find /usr/lib -name "*mali*" -o -name "*panfrost*"`, `dmesg \| grep -iE 'mali\|panfrost\|gpu'`. |
| 6 | **Display Controller** | **Physically verified (EmuELEC)** | Rockchip MIPI DSI (`/dsi@ff450000` in V1.1 DTB); works under EmuELEC. | Binary inspection of `rk3326-evb-lp3-v12-linux.dtb` + `/sys/class/drm`. |
| 7 | **Display Resolution** | **Physically verified (EmuELEC)** | Target square `720x720` panel (works under EmuELEC). | `/sys/class/drm/*/modes` & `fbset -i`. |
| 8 | **Display Orientation** | **Physically verified (EmuELEC)** | EmuELEC passes `fbcon=rotate:3`; `dArkOSRE-R36` passes `fbcon=rotate:0`. | Binary DTB `rotation` / DSI init sequence + Debian/ArkOS boot test. |
| 9 | **Display Init Sequence** | **Unknown (Binary DTB missing)** | V1.1 DTB uses `elida,kd35t133`, `simple-panel-dsi` — **do not assume identical on V1.4**. | Upload binary `rk3326-evb-lp3-v12-linux.dtb` to `inspect-dtb.ts`. |
| 10 | **Touchscreen Status** | **Unknown (Assumed Absent)** | Physical controls first; no touchscreen assumed. | `/proc/bus/input/devices` check. |
| 11 | **Audio Codec** | **Physically verified (EmuELEC)** | Audio works under EmuELEC; V1.1 DTB uses `rockchip,rk817-codec` (`/rk817-sound`). | `aplay -l`, `amixer scontrols`, binary DTB audio node. |
| 12 | **Speaker Configuration** | **Physically verified (EmuELEC)** | Works under EmuELEC; `dArkOSRE-R36` `Beta-Testing.md` confirms GPIO `Spk/Hp`. | `amixer contents` playback path (`SPK_HP` / `SPK`). |
| 13 | **Headphone Output** | **Source verified** | 3.5 mm jack switching reported working in upstream V1.4 beta notes. | Physical jack plug/unplug test under NOVA/Debian. |
| 14 | **Wi-Fi Chipset** | **Unknown** | `extlinux.conf` enables `ssh`, suggesting network support, but USB/SDIO VID:PID unknown. | `lsusb`, `/sys/bus/sdio/devices/*/uevent`, `lsmod`, `ip link`. |
| 15 | **Bluetooth Availability** | **Unknown** | Not confirmed on physical device. | `rfkill list`, `hciconfig`, `lsusb`. |
| 16 | **Battery Controller** | **Source verified (V1.1 ref)** | RK817 PMIC fuel gauge in V1.1 DTB; V1.4 OCV table unverified. | `/sys/class/power_supply/*/{status,capacity,voltage_now,current_now}`. |
| 17 | **Charging Controller** | **Unknown** | Dependent on PMIC & USB-C charging path. | Plug/unplug test monitoring `/sys/class/power_supply/*`. |
| 18 | **Power-Management IC** | **Inferred** | Rockchip RK817 at I2C `0x20` (confirmed in V1.1 DTB, unconfirmed in EmuELEC binary). | Binary DTB `/i2c@ff180000/pmic@20` + `dmesg \| grep -i rk817`. |
| 19 | **Physical Button Mapping** | **Physically verified (EmuELEC)** | D-Pad, ABXY, Start/Select, L1/L2/R1/R2, FN work under EmuELEC. | `/proc/bus/input/devices` + `evtest` keycode capture. |
| 20 | **Analog Stick Mapping** | **Physically verified (EmuELEC)** | Dual sticks work under EmuELEC (SARADC channels in RK3326). | Binary DTB `/odroidgo*-joypad` ADC channel & inversion flags. |
| 21 | **LED Hardware** | **Unsupported / Unverified** | `dArkOSRE-R36` explicitly states **No LED Joystick Support** on R36 Ultra. | `/sys/class/leds` read-only listing from probe (never blindly export GPIOs). |
| 22 | **Storage & SD Layout** | **Unknown** | Provisional 32 GB microSD; EmuELEC uses `boot=UUID=0503-1725` + `disk=UUID=ebc53d1d-...`. | `lsblk -o NAME,SIZE,TYPE,FSTYPE,LABEL,MOUNTPOINT` (verify whether eMMC exists). |
| 23 | **Available Kernel Drivers** | **Unknown** | Depends on running kernel modules and built-in drivers. | `lsmod` + `/proc/config.gz` (if enabled) from probe. |

---

## 3. Exact Non-Destructive Hardware Verification Procedure

Because your EmuELEC `extlinux.conf` already includes `ssh`, you can gather the complete missing evidence **read-only** without modifying your SD card:

1. Copy `hardware/probes/nova-r36ultra-probe.sh` onto the running R36 Ultra (or run via SSH):
   ```bash
   ssh root@<R36-ULTRA-IP> 'bash -s' < hardware/probes/nova-r36ultra-probe.sh
   ```
2. Copy the generated archive off the device (read-only):
   ```bash
   scp root@<R36-ULTRA-IP>:/tmp/nova-r36ultra-evidence.tar.gz ./
   ```
3. Inspect the binary DTB directly on your workstation or in the NOVA OS DTB Inspector:
   ```bash
   npx tsx hardware/probes/inspect-dtb.ts /path/to/rk3326-evb-lp3-v12-linux.dtb
   ```

**Phase 1 Exit Status:** **BLOCKED** until the binary `rk3326-evb-lp3-v12-linux.dtb` and `probe-summary.txt` from the physical R36 Ultra are reviewed.
