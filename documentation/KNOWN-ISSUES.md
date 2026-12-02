# NOVA OS — Known Issues, Blockers & Limitations

Every item below reflects verified observations from repository audits, host checks, and hardware evidence as of `0.1.0-alpha`.

---

## 1. Critical Blockers (Preventing Release & Flashing)

1. **Missing Binary EmuELEC DTB (`rk3326-evb-lp3-v12-linux.dtb`)**: Only the filename in `extlinux.conf` has been supplied; the compiled `.dtb` binary has not yet been uploaded for FDT v17 node inspection.
2. **Missing Physical R36 Ultra Probe Output**: `hardware/probes/nova-r36ultra-probe.sh` has not yet been executed on the physical R36 Ultra, leaving exact RAM total, Wi-Fi chipset VID:PID, GPU driver (`libmali` vs. Panfrost), and `/sys/class/drm` modes unverified.
3. **Upstream Git `main` DTB Discrepancy**: `southoz/dArkOSRE-R36` README/Beta-Testing lists `GR36S-MB V1.4-2025-07-30`, but git `main` only commits `GR36-MB V1.1-20250422`. V1.1 DTBs must not be assumed safe for V1.4.
4. **Display Rotation Discrepancy**: Supplied EmuELEC `extlinux.conf` uses `fbcon=rotate:3` (270°), whereas upstream `dArkOSRE-R36` `boot.ini` uses `fbcon=rotate:0` (0°). Must be resolved via binary DTB inspection before flashing.
5. **Sandboxed Build Host Limitation**: Current AI Studio container (`Linux 4.19.0-gvisor x86_64`) lacks `/dev/loop*`, `kpartx`, `btrfs-progs`, `exfatprogs`, `dtc`, `xz`, and `qemu-aarch64-static`. Raw `.img.xz` image generation must execute on an external `x86_64` Debian/Ubuntu host.

---

## 2. Known Software & Platform Limitations

1. **Joystick RGB LEDs Unsupported**: Upstream `dArkOSRE-R36` explicitly documents **No LED Joystick Support** on R36 Ultra. LED controls are disabled safe-off by default (`core/led/ledPolicy.ts`) until verified sysfs paths exist.
2. **Streaming Music on ARM64 / 1 GB RAM**:
   - **Local Music (`mpd`)**: Fully supported offline.
   - **Spotify**: No official ARM64 Linux desktop app; conditional on Premium account + Spotify Connect receiver compliance.
   - **YouTube Music / YouTube**: No native lightweight client; browser playback on 1 GB RAM requires physical hardware memory benchmarking.
   - **Amazon Music**: **Unsupported natively** on ARM64 Linux due to strict Widevine CDM/DRM restrictions.
3. **Native ARM64 Arcade Renderer Pending GPU Proof**: Pure library, scanner, HTTP metadata scraper, and subprocess emulator launcher are implemented and tested; native SDL2/GLES binary linkage waits for Phase 1 confirmation of `libmali` vs. `Panfrost`.
4. **Upstream Repository Licensing**: `southoz/dArkOSRE-R36` reports `license: null` on GitHub; upstream license attributions must be audited and preserved before distributing any derived binary image.
