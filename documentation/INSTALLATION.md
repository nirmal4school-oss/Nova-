# NOVA OS — Installation Guide (R36 Ultra)

**Status:** Pre-release (`0.1.0-alpha`) — **NOT VERIFIED ON PHYSICAL HARDWARE.**  
**Target Hardware:** Original **R36 Ultra** (`GR36S-MB V1.4-2025-07-30`). Do **not** flash to R36 Ultra X or unrelated RK3326 clones.

---

## 1. Mandatory Pre-Installation Safety Rules

1. **NEVER overwrite your original stock R36 Ultra microSD card.** Keep it archived as your known-good recovery card.
2. **Use a separate 32 GB (or larger) test microSD card.**
3. **Verify SHA-256 checksums** of `NOVA-OS-R36-ULTRA.img.xz` before writing a single byte.
4. **Confirm your Device Tree Blob (DTB)** from Phase 1 (`hardware/probes/nova-r36ultra-probe.sh`) before building or booting the image.

---

## 2. Manual Flashing Procedure (Linux `x86_64` Host)

Once `NOVA-OS-R36-ULTRA.img.xz` and `NOVA-OS-R36-ULTRA.img.xz.sha256` have been produced on your Linux build machine (see `documentation/BUILD-REPRODUCIBILITY.md`):

### Option A — Using the Safe Interactive Helper (`scripts/build/flash-nova-sd.sh`)

```bash
lsblk -o NAME,SIZE,MODEL,TRAN,RM
sudo bash scripts/build/flash-nova-sd.sh \
  --image build-dist/NOVA-OS-R36-ULTRA.img.xz \
  --sha256 build-dist/NOVA-OS-R36-ULTRA.img.xz.sha256 \
  --device /dev/sdX
```

The script automatically:
- Blocks writing to the active host OS root disk.
- Verifies the SHA-256 checksum.
- Displays `lsblk` for the target device.
- Requires typing `YES-FLASH-/dev/sdX` before unmounting partitions and streaming with `dd conv=fsync`.

### Option B — Manual Command Line

```bash
cd build-dist
sha256sum -c NOVA-OS-R36-ULTRA.img.xz.sha256
# Identify the test microSD card carefully with lsblk
sudo umount /dev/sdX?* 2>/dev/null || true
xz -dc NOVA-OS-R36-ULTRA.img.xz | sudo dd of=/dev/sdX bs=4M conv=fsync status=progress
sync
```

---

## 3. First Boot & Post-Flash Verification

1. Insert the test microSD card into the R36 Ultra and power on.
2. Confirm the `NOVA OS` lightweight boot splash appears without hanging, followed by First-Boot Setup.
3. First-Boot Setup works **100% offline** (Wi-Fi can be skipped).
4. Copy your ROMs and local music onto the `EASYROMS` (`exFAT`) partition (`/roms/<system>/` and `/roms/music/`). NOVA OS never renames or modifies user ROM files or saves.

If the device fails to display video or fails to boot, power off immediately, reinsert your original microSD card, and follow `documentation/recovery.md`.
