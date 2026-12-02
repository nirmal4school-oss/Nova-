# NOVA OS — R36 Ultra Hardware Compatibility Matrix

**Target Device**: Original R36 Ultra (provisional PCB candidate `GR36S-MB V1.4-2025-07-30`; distinct from R36 Ultra X).
**Mandated Status Taxonomy**: `Physically verified` · `Source verified` · `Device-tree verified` · `Inferred` · `Unknown` · `Unsupported`.

| Subsystem | Status | Evidence Summary | Safe Reuse vs. Required Independent Verification |
|---|---|---|---|
| **PCB Revision & SoC** | **Inferred** | Physical device boots EmuELEC (`rk3326-evb-lp3-v12-linux.dtb`). `dArkOSRE-R36` README/Beta lists `GR36S-MB V1.4-2025-07-30` (`clone`). Exact PCB silkscreen not yet inspected. | Confirm physical silkscreen & `/proc/cpuinfo` `Hardware:` string before locking V1.4 DTB. |
| **Bootloader & Boot Config** | **Source verified** | User supplied EmuELEC `ODROIDGOA-UBOOT-CONFIG` (`sysboot` -> `/extlinux/*.conf` -> `FDT /rk3326-evb-lp3-v12-linux.dtb`) and upstream `dArkOSRE-R36` uses direct `booti` (`Image` + `uInitrd` + `rk3326-r36s-linux.dtb`). | Do NOT mix EmuELEC `extlinux.conf` and ArkOS `boot.ini` blindly; preserve upstream `boot.ini` on Debian/dArkOS base. |
| **Display Panel & Rotation** | **Physically verified** (EmuELEC) / **Unknown** (DTB & Debian) | Display works on physical R36 Ultra under EmuELEC with `fbcon=rotate:3`. `dArkOSRE-R36` uses `fbcon=rotate:0` + `720x720.ini`. Binary `rk3326-evb-lp3-v12-linux.dtb` not yet uploaded. | Upload binary `rk3326-evb-lp3-v12-linux.dtb` and verify `/sys/class/drm/*/modes` & rotation under Debian kernel. |
| **GPU & Graphics Driver** | **Inferred** | RK3326 Mali-G31; upstream V1.1 DTB binds `gpu@ff400000` (`arm,malit602` / `arm,mali-midgard`). Target kernel EGL/GLES (`libmali` vs `Panfrost`) unverified. | Run `nova-r36ultra-probe.sh` to verify kernel version & userspace GLES libs before locking renderer. |
| **RAM Capacity** | **Unknown** | Provisional spec is 1 GB RAM, but clone boards vary (512 MB or truncated DTB `memory@0` nodes exist). | Verify via `/proc/meminfo` (`MemTotal`) on the physical device. |
| **Audio Codec & Routing** | **Physically verified** (EmuELEC) / **Source verified** (Beta) | Audio works on physical R36 Ultra under EmuELEC. Upstream `Beta-Testing.md` marks `GPIO Spk/Hp` verified for `GR36S-MB V1.4-2025-07-30` (`rockchip,rk817-codec`, `SPK_HP`). | Verify `aplay -l`, `amixer scontrols`, and 3.5 mm headphone jack switching on Debian base. |
| **Controls & Analog Sticks** | **Physically verified** (EmuELEC) / **Source verified** (Upstream) | Physical buttons/sticks work under EmuELEC. Upstream `es_input.cfg` binds `"GO-Super Gamepad"` (`odroidgo3-joypad`) + `ogage`. | Capture `/proc/bus/input/devices` and verify FN/Menu key code and analog axis polarity. |
| **Wi-Fi Chipset & Drivers** | **Unknown** | Upstream bundles `resources/firmware/firmware.zip` (3.48 MB) and `Wifi Toggle.sh`, but exact R36 Ultra chipset (RTL8188FTV / RTL8188EU / RTL8723DS / AIC8800) is unverified. | Capture `lsusb`, `/sys/bus/sdio/devices/*/uevent`, `lsmod`, and `dmesg` Wi-Fi output. |
| **Bluetooth** | **Unknown** | Not established on R36 Ultra hardware. | Keep Bluetooth desktop/system UI hidden or marked unavailable unless `hciconfig` / `rfkill` detects BT hardware. |
| **Battery, Charging & OTG** | **Source verified** (Beta) / **Unknown** (Physical OCV) | Upstream `Beta-Testing.md` marks `otg_switch-supply` verified for V1.4 (`rk817,charger` / `rk817,battery-5.10`). | Verify `/sys/class/power_supply/*` readings idle + charging on physical unit. |
| **Storage (32 GB microSD & eMMC)** | **Source verified** (Upstream) / **Unknown** (eMMC presence) | Upstream `fstab.exfat` uses `vfat` BOOT, `btrfs` ROOTFS, `exfat` EASYROMS. EmuELEC uses `boot=UUID=0503-1725` + `disk=UUID=ebc53d1d-...`. | Run `lsblk -f` on device to confirm single/dual SD slots and verify whether internal eMMC exists (never touch eMMC). |
| **Joystick RGB & Status LEDs** | **Unsupported** (Joystick RGB) / **Unknown** (Status GPIO) | Upstream `Beta-Testing.md` explicitly states **No LED Joystick Support** on R36 Ultra. | Keep joystick LED profiles disabled (`core/led/ledPolicy.ts`) until sysfs LEDs are physically verified. |
| **Suspend & Resume** | **Unknown** | Not validated on R36 Ultra; RK3326 DSI panels frequently fail wake sync. | Keep suspend disabled or gated behind physical wake testing. |

---

## Phase 2 Readiness Decision

- **Physical Hardware Gate**: **BLOCKED** — Do NOT flash or claim hardware bootability yet. Missing binary `rk3326-evb-lp3-v12-linux.dtb`, missing `/proc/cpuinfo` & `/proc/meminfo` & `lsusb` probe output, and missing confirmed V1.4 ArkOS/Debian DTB.
- **Independent Software & Build Pipeline Work**: **PROCEEDING SAFELY** — All hardware-independent architecture, build scripts, Arcade SQLite/scanner/metadata engine, Music engine, Openbox configs, onboarding state machine, tests, and Workbench upgrades can be implemented and unit-tested without risking any SD card.
