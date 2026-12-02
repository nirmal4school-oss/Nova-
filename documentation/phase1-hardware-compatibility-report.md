# NOVA OS — Phase 1 Hardware Compatibility Report (R36 Ultra)

- **Target Device**: Original R36 Ultra (distinct from R36 Ultra X, R36S genuine, R36S Plus, R36 Max, and SoySauce Y3506).
- **Motherboard Candidate**: `GR36S-MB V1.4-2025-07-30` (provisional until confirmed via `/proc/cpuinfo` & PCB silkscreen).
- **Status**: **Phase 1 Read-Only Audit — NOT READY TO BUILD OR FLASH** until minimum physical hardware evidence is supplied.

---

## Subsystem Compatibility Matrix

| Subsystem | Status | Observed / Upstream Evidence | Unresolved Risk & Required Proof |
|---|---|---|---|
| **Board Identity & SoC** | **Needs Hardware Proof** | Upstream `README.md` & `Beta-Testing.md` list `GR36S-MB V1.4-2025-07-30 R36 Ultra` (`clone`, Beta Testing). `GR36-MB V1.1` DTB uses `rockchip,rk3326-r36s-linux`. | Confirm PCB silkscreen, `/proc/cpuinfo` `Hardware:` string, and `/proc/device-tree/model` to guarantee this is not R36 Ultra X or a different clone. |
| **RAM Capacity** | **Needs Hardware Proof** | Provisional constraint: 1 GB RAM. Clones occasionally ship with 512 MB or misconfigured DTB `memory@0` nodes (hence upstream `resources/troubleshooting/check_memory.sh`). | Capture `/proc/meminfo` (`MemTotal`) and `dmesg` memory map. |
| **Display Panel (720×720)** | **Needs Hardware Proof** | Upstream `r36_devices.ini` (`GR36-MB V1.1`) and `720x720.ini` confirm 720×720 DSI panels exist in the GR36 line (`simple-panel-dsi`), and Beta notes 720×720 DraStic scaling. | Exact `GR36S-MB V1.4-2025-07-30` DTBs (`rk3326-r36s-linux.dtb` + `rg351v-uboot.dtb`) are NOT in git `main`. Must extract from stock SD card or verified beta image. |
| **GPU & Graphics Driver** | **Needs Hardware Proof** | `GR36-MB V1.1` DTB declares `gpu@ff400000` (`arm,malit602`/`arm,mali-midgard` vendor BSP node). | Verify `uname -a`, `lsmod`, `/sys/class/drm`, and userspace GLES/EGL libs (`libmali` vs `Panfrost` / DRM/KMS / GBM) BEFORE choosing NOVA UI renderer (SDL2/GLES vs ES theme). |
| **Boot Chain & Storage** | **Verified Upstream** | `boot.ini` (`odroidgoa-uboot-config`) loads `Image`, `uInitrd`, `rk3326-r36s-linux.dtb` from `mmc 1:1`. `fstab.exfat` uses `BOOT` (vfat), `ROOTFS` (btrfs), `EASYROMS` (exfat). | Confirm whether stock R36 Ultra has internal eMMC (never touch!) and confirm single- vs dual-SD slot mapping (`mmcblk0` vs `mmcblk1`). |
| **Wi-Fi & Bluetooth** | **Needs Hardware Proof** | Upstream bundles `resources/firmware/firmware.zip` (3.48 MB) and `Wifi Toggle.sh` (USB OTG/Host toggle). No Wi-Fi chip ID is documented specifically for `GR36S-MB V1.4-2025-07-30`. | Capture `lsusb`, `/sys/bus/sdio/devices`, `lsmod`, `rfkill list`, and `dmesg` Wi-Fi lines to identify exact chipset (e.g., RTL8188FTV / RTL8188EU / RTL8723DS / AIC8800). |
| **Audio & Headphone Jack** | **Provisional (Beta)** | Upstream `Beta-Testing.md` marks `GPIO Spk/Hp` verified for `GR36S-MB V1.4-2025-07-30`. RK817 codec (`rockchip,rk817-codec`, `SPK_HP`) used with `r36_config.sh` + `ogage`. | Capture `aplay -l`, `amixer controls`, and headphone-plug `dmesg` / GPIO behavior on target board. |
| **Battery, Charger & OTG** | **Provisional (Beta)** | Upstream `Beta-Testing.md` marks `OTG Switching` (`otg_switch-supply`) verified for `GR36S-MB V1.4-2025-07-30`. RK817 PMIC handles fuel gauge & charging. | Capture `/sys/class/power_supply/*` readings (idle + charging) and confirm safe low-battery shutdown thresholds. |
| **Physical Controls & Hotkeys** | **Provisional (Beta)** | Upstream `es_input.cfg` binds `"GO-Super Gamepad"` (`odroidgo3-joypad`, `amux_adc`) with 16 buttons + 4 analog axes, plus `ogage` daemon and `control_scheme = default`. | Capture `/proc/bus/input/devices` and verify FN/Menu button code, L3/R3 clicks, and joystick axis polarity/deadzones on target board. |
| **Status & Joystick LEDs** | **Not Established** | Upstream `Beta-Testing.md` explicitly states: **`R36 ultra Support (No LED Joystick Support)`**. Status LEDs on clones vary across GPIO 0/11/12/17 or PMIC control. | Capture `/sys/class/leds/` and decompiled stock DTB `gpio-leds` nodes. **Do NOT invent GPIO mappings or expose joystick LED controls until proven.** |
| **Suspend / Resume** | **Needs Hardware Proof** | Not validated in upstream audit for `GR36S-MB V1.4-2025-07-30`. RK3326 clones frequently suffer panel wake failures, Wi-Fi drops, or battery drain in sleep. | Must be explicitly tested on target hardware (`systemctl suspend` / power button) before enabling in NOVA OS UI. |

---

## Minimum Missing Hardware Evidence Required Before Phase 2

To safely advance from Phase 1 (Audit) to Phase 2 (Architecture & Base Selection), please provide **either**:
1. The output archive from running `/hardware/probes/nova-r36ultra-probe.sh` (strictly read-only) on your R36 Ultra (under stock firmware or dArkOSRE-R36 Beta), **OR**
2. The following minimum evidence items:
   - **Stock SD Card Boot Files**: Your original microSD card's `.dtb` files and `boot.ini` (or `extlinux.conf`) zipped, plus a photo or exact reading of the motherboard silkscreen (`GR36S-MB V1.4-2025-07-30` check).
   - **Core Linux Identity**: Outputs of `uname -a`, `cat /proc/cpuinfo`, `cat /proc/meminfo`, and `lsblk -f`.
   - **Hardware Interfaces**: Outputs of `lsusb`, `lsmod`, `aplay -l`, `cat /proc/bus/input/devices`, `ls -la /sys/class/leds/`, and `ls -la /sys/class/drm/`.
   - **Build Host Confirmation**: Confirmation of your separate x86_64 Linux build machine (or VM) environment for Phase 3 image assembly.
