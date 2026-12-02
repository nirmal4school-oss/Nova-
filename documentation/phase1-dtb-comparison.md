# NOVA OS — Phase 1 Cross-OS Boot & DTB Comparison (EmuELEC vs. ArkOS / dArkOSRE-R36)

- **Target Hardware**: Original R36 Ultra (provisional PCB candidate `GR36S-MB V1.4-2025-07-30`).
- **Evidence Files Inspected Verbatim**:
  - `hardware/evidence/supplied-boot.ini` (user-supplied `ODROIDGOA-UBOOT-CONFIG` `sysboot` script)
  - `hardware/evidence/supplied-extlinux.conf` (user-supplied EmuELEC `extlinux.conf`)
  - `southoz/dArkOSRE-R36` `files/BOOT/boot.ini`, `files/BOOT/fstab.exfat`, `files/BOOT/dtb/r36_devices.ini`, and `files/BOOT/dtb/clone/GR36-MB V1.1-20250422/rk3326-r36s-linux.dtb` (92,791 bytes, parsed via `src/utils/fdtParser.ts`).
- **CRITICAL MISSING BINARY**: The compiled binary **`rk3326-evb-lp3-v12-linux.dtb`** referenced in `supplied-extlinux.conf` was **not attached/uploaded** to this workspace. Its internal Device Tree nodes are therefore classified **Unknown** until the `.dtb` binary (or `dtc -I dtb -O dts` text dump) is supplied. No register addresses, panel init commands, or GPIO numbers have been invented.

---

## 1. Side-by-Side Boot Configuration Comparison

| Boot Parameter | Supplied EmuELEC Configuration | Upstream `dArkOSRE-R36` (`files/BOOT/boot.ini`) | Engineering Implication for NOVA OS |
|---|---|---|---|
| **Boot Mechanism** | `ODROIDGOA-UBOOT-CONFIG` -> `sysboot mmc 1:1 any 0x00500000 /extlinux/*.conf` | Direct U-Boot `load mmc 1:1` + `booti` | Incompatible boot scripts; never mix `sysboot` `extlinux.conf` directly into a `booti` `boot.ini` without validating U-Boot env variables. |
| **Kernel Image** | `LINUX /KERNEL` (monolithic EmuELEC kernel + embedded initramfs) | `Image` (`0x02000000`, 12.0 MB) + separate `uInitrd` (`0x01100000`) | Different kernel builds & initrd packaging; DTB bindings for one kernel branch may not match the other. |
| **Load Addresses** | `fdt_addr_r=0x01f00000`, `kernel_addr_r=0x02008000`, `scriptaddr=0x00500000` | `loadaddr=0x02000000`, `initrd_loadaddr=0x01100000`, `dtb_loadaddr=0x01f00000` | `fdt_addr_r` (`0x01f00000`) matches, while kernel entry offset differs (`0x02008000` vs `0x02000000`). |
| **Selected DTB** | `FDT /rk3326-evb-lp3-v12-linux.dtb` (explicit override in `extlinux.conf`) | `rk3326-r36s-linux.dtb` (+ `rg351v-uboot.dtb` for clones) | **DO NOT assume `rk3326-evb-lp3-v12-linux.dtb` works unchanged on ArkOS/Debian.** Requires binary inspection & kernel binding match. |
| **Console Rotation** | `fbcon=rotate:3` (270° clockwise) | `fbcon=rotate:0` (0° upright) | **CRITICAL DISPLAY FINDING**: EmuELEC rotates framebuffer console 270°, whereas `dArkOSRE-R36` uses `rotate:0`. Panel native orientation must be verified from the binary DTB. |
| **Root / Storage Args** | `boot=UUID=0503-1725 disk=UUID=ebc53d1d-451d-4b72-8681-1adb08788161` | `root=LABEL=ROOTFS rootwait rw fsck.repair=yes` (`btrfs` in `fstab.exfat`) | EmuELEC uses squashfs+overlay UUIDs; NOVA OS/Debian uses `LABEL=ROOTFS` + separate `EASYROMS` exFAT. |
| **Network Naming** | `net.iframes=0` (known clone typo for `net.ifnames=0`) | `net.ifnames=0` | NOVA OS must use the valid Linux kernel parameter `net.ifnames=0`. |
| **Remote Access** | `ssh` enabled in kernel `APPEND` | Managed via systemd/tools | Handy for running `hardware/probes/nova-r36ultra-probe.sh` over Wi-Fi/USB-tethering while booted in EmuELEC! |

---

## 2. Device Tree Extraction Status (`rk3326-evb-lp3-v12-linux.dtb` vs. Upstream `GR36-MB V1.1`)

| Hardware Subsystem | EmuELEC (`rk3326-evb-lp3-v12-linux.dtb`) | Upstream Git `GR36-MB V1.1` (Parsed Binary) | Classification & Reuse Verdict |
|---|---|---|---|
| **CPU & RAM** | Binary `.dtb` not yet uploaded (**Unknown** in DTB; boots on R36 Ultra -> **Physically verified** SoC boots) | 4× `arm,cortex-a35`; `/memory` injected dynamically by U-Boot (**Device-tree verified** for V1.1 only) | **Require V1.4/EmuELEC binary + `/proc/meminfo`**. |
| **Display Panel** | Works on physical R36 Ultra (**Physically verified** under EmuELEC; `fbcon=rotate:3` **Source verified**); DSI init sequence **Unknown** without binary DTB | `/dsi@ff450000/panel@0` (`elida,kd35t133`, `simple-panel-dsi`) (**Device-tree verified** for V1.1 only) | **Cannot reuse V1.1 panel blindly.** Upload `rk3326-evb-lp3-v12-linux.dtb` to extract exact panel init & rotation. |
| **GPU & Graphics** | EmuELEC renders display (**Physically verified**); Mali driver/compatible string in EmuELEC DTB **Unknown** | `/gpu@ff400000` (`arm,malit602` / `arm,mali-midgard`) (**Device-tree verified** for V1.1) | **Must verify `libmali` vs `Panfrost` & EGL/GLES stack** on target kernel before locking renderer. |
| **GPIO & Controls** | Controls work under EmuELEC (**Physically verified**); button/ADC pinout in DTB **Unknown** | `/odroidgo3-joypad` (`GO-Super Gamepad`) (**Device-tree verified** for V1.1) | **Requires `/proc/bus/input/devices` + EmuELEC DTB diff.** |
| **Audio** | Audio works under EmuELEC (**Physically verified**); speaker/HP GPIOs **Unknown** | `rockchip,rk817-codec` + `/rk817-sound` (**Device-tree verified** for V1.1); V1.4 Spk/Hp marked Beta in `Beta-Testing.md` | **Verify `aplay -l`, `amixer`, and HP detect GPIO.** |
| **Wi-Fi & Bluetooth** | **Unknown** (not confirmed working in EmuELEC report; chipset unverified) | `dwmmc@ff370000..ff390000`, `usb@ff300000..ff350000` (**Device-tree verified** for V1.1) | **Requires `lsusb`, SDIO `uevent`, `lsmod`, and `dmesg`.** |
| **Power / Battery / OTG** | Boots on battery/power (**Physically verified**); OCV table & `otg_switch-supply` **Unknown** | `rk817,battery-5.10`, `rk817,charger` (**Device-tree verified** for V1.1); V1.4 OTG marked Beta in `Beta-Testing.md` | **Verify `/sys/class/power_supply/*` & `otg_switch-supply`.** |
| **LEDs & Joystick RGB** | **Unknown** (not established) | V1.1 DTB has `green:joy`/`red:joy`/`blue:joy`, but `Beta-Testing.md` states **No LED Joystick Support on R36 Ultra** (**Unsupported / Unknown**) | **Keep disabled until verified in target DTB & `/sys/class/leds`.** |

---

## 3. How to Complete the Binary DTB Extraction Immediately

Because `supplied-extlinux.conf` already includes `ssh`, or by reading the EmuELEC FAT32 boot partition read-only on your PC:
1. Copy `rk3326-evb-lp3-v12-linux.dtb` (and your ArkOS `rk3326-r36s-linux.dtb` if flashed on a separate card) read-only.
2. Upload both `.dtb` binaries directly into the **DTB Binary Inspector** tab in the NOVA OS Workbench (or run `npx tsx hardware/probes/inspect-dtb.ts rk3326-evb-lp3-v12-linux.dtb rk3326-r36s-linux.dtb`).
3. Run `hardware/probes/nova-r36ultra-probe.sh` over SSH on EmuELEC to capture live `/proc/cpuinfo`, `/proc/meminfo`, `lsusb`, `lsmod`, `aplay -l`, `/proc/bus/input/devices`, `/sys/class/drm/*/modes`, and `/sys/class/leds`.
