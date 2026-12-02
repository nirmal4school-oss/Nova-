# NOVA OS — Build Reproducibility & External Linux Host Procedure

NOVA OS uses a **hybrid reproducible overlay architecture**: a verified, SHA-256-pinned upstream RK3326 ARM64 Debian/dArkOSRE base image is copied into an isolated working directory, optionally augmented with pinned ARM64 Debian packages inside a `qemu-aarch64-static` chroot, overlaid with version-controlled NOVA OS runtime files and systemd units, validated with `fsck.vfat` and `sfdisk`, and compressed into `.img`, `.img.xz`, `.sha256`, and `build-manifest.json`.

---

## 1. Why Hybrid Overlay Over Building a Custom Kernel From Scratch

- Upstream `dArkOSRE-R36` / ArkOS already maintains Rockchip RK3326 U-Boot sectors, kernel modules, ALSA quirks, and pre-tuned RetroArch/PPSSPP/DraStic binaries.
- Rebuilding an RK3326 kernel and DTB from scratch without confirmed panel DSI init tables risks bricking display output, audio routing, or battery charging.
- Every NOVA OS customization lives cleanly in git-tracked files under `boot/`, `core/`, `arcade/`, `music/`, `desktop/`, `onboarding/`, and `hardware/`.

---

## 2. Exact Commands for an `x86_64` Debian/Ubuntu Build Machine

### Step 1 — Install Required Host Dependencies

```bash
sudo apt-get update
sudo apt-get install -y \
  kpartx parted dosfstools exfatprogs btrfs-progs \
  xz-utils rsync device-tree-compiler qemu-user-static
```

### Step 2 — Run Non-Root Validation & Host Check

```bash
bash scripts/validation/validate-nova-repo.sh
bash boot/build/build-nova-image.sh --check-env
```

### Step 3 — Place Pinned Inputs (Never Overwriting Original SD Cards)

```bash
mkdir -p build-inputs/dtb
# Copy verified upstream base image & compute its SHA-256
cp /path/to/verified-dArkOSRE-R36-base.img build-inputs/dArkOSRE-R36-base.img
sha256sum build-inputs/dArkOSRE-R36-base.img

# Copy verified R36 Ultra (GR36S-MB V1.4-2025-07-30) DTBs
cp /path/to/verified-rk3326-r36s-linux.dtb build-inputs/dtb/rk3326-r36s-linux.dtb
cp /path/to/verified-rg351v-uboot.dtb build-inputs/dtb/rg351v-uboot.dtb
```

Pin the computed checksum in `boot/build/nova-build.conf` (`UPSTREAM_BASE_SHA256="..."`).

### Step 4 — Execute Reproducible Build

```bash
# Minimal overlay build (fast, offline-capable once base image is local)
sudo bash boot/build/build-nova-image.sh --build

# Full build including ARM64 apt-get chroot install of NOVA_APT_PACKAGES
sudo bash boot/build/build-nova-image.sh --build --with-apt
```

### Step 5 — Verify Generated Release Artifacts

The build outputs all required deliverables into `build-dist/`:
- `build-dist/NOVA-OS-R36-ULTRA.img`
- `build-dist/NOVA-OS-R36-ULTRA.img.xz`
- `build-dist/NOVA-OS-R36-ULTRA.img.xz.sha256`
- `build-dist/build-manifest.json`
- `build-dist/build-0.1.0-alpha.log`

Verify checksums immediately:
```bash
(cd build-dist && sha256sum -c NOVA-OS-R36-ULTRA.img.xz.sha256)
```
