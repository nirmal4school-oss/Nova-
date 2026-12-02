# NOVA OS — Reproducible Build Guide (Phase 3)

## 1. Host Requirements

Raw ARM64 disk image assembly (`NOVA-OS-R36-ULTRA.img.xz`) **cannot** run inside Google AI Studio's gVisor container (no `/dev/loop*`, `kpartx`, `btrfs-progs`, `exfatprogs`, `dtc`, `xz`, or `qemu-aarch64-static`).

Run the build on a supported **x86_64 Debian 12 / Ubuntu 24.04 Linux machine or VM** with at least 25 GB free disk space:

```bash
sudo apt-get update
sudo apt-get install -y \
  kpartx parted dosfstools exfatprogs btrfs-progs \
  xz-utils rsync device-tree-compiler qemu-user-static curl git
```

## 2. Step-by-Step Reproducible Build

1. **Check host prerequisites (read-only)**:
   ```bash
   bash boot/build/build-nova-image.sh --check-env
   ```
2. **Stage verified upstream inputs** (never overwrite your original microSD):
   - Place the verified `dArkOSRE-R36` base `.img` at `build-inputs/dArkOSRE-R36-base.img`.
   - Compute its SHA256 (`sha256sum build-inputs/dArkOSRE-R36-base.img`) and pin `UPSTREAM_BASE_SHA256` in `boot/build/nova-build.conf`.
   - Place your verified R36 Ultra (`GR36S-MB V1.4-2025-07-30`) DTBs at:
     - `build-inputs/dtb/rk3326-r36s-linux.dtb`
     - `build-inputs/dtb/rg351v-uboot.dtb`
3. **Run dry-run validation**:
   ```bash
   bash boot/build/build-nova-image.sh --dry-run
   ```
4. **Build `NOVA-OS-R36-ULTRA.img.xz`**:
   ```bash
   sudo bash boot/build/build-nova-image.sh --build
   ```
5. **Verify generated artifacts** in `build-dist/`:
   - `NOVA-OS-R36-ULTRA.img.xz`
   - `NOVA-OS-R36-ULTRA.img.xz.sha256`
   - `build-manifest.json`
   - `build-0.1.0-alpha.log`

## 3. Safe Flashing to a Separate Test microSD Card

- **NEVER** flash over your original stock EmuELEC or ArkOS card. Use a dedicated 32 GB test microSD card.
- Verify the checksum first:
  ```bash
  cd build-dist && sha256sum -c NOVA-OS-R36-ULTRA.img.xz.sha256
  ```
- Flash using **Raspberry Pi Imager** or **Rufus** (upstream wiki advises avoiding Balena Etcher), or on Linux:
  ```bash
  xz -dc build-dist/NOVA-OS-R36-ULTRA.img.xz | sudo dd of=/dev/sdX bs=4M status=progress conv=fsync
  sync
  ```
  *(Double-check `/dev/sdX` with `lsblk` before writing!)*
