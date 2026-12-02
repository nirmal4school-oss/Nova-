# NOVA OS — Backup, Recovery & Rollback Procedure

## 1. Golden Safety Rules
1. Keep your original stock EmuELEC / ArkOS microSD card intact and write-protected / stored separately.
2. Perform all NOVA OS testing exclusively on a separate 32 GB microSD card.
3. Never write to internal eMMC (`mmcblk*boot0`/`boot1`) if present on the board.

## 2. Full Card Backup Before Testing (x86_64 Linux)
```bash
lsblk -o NAME,SIZE,MODEL,LABEL
sudo dd if=/dev/sdX bs=4M status=progress | xz -T0 -6 > r36-ultra-stock-backup.img.xz
sha256sum r36-ultra-stock-backup.img.xz > r36-ultra-stock-backup.img.xz.sha256
```

## 3. Boot-Failure Rollback (Black Screen / Wrong Panel / No Input)
If a test card fails to boot or displays a garbled/blank screen:
1. Power off the R36 Ultra and remove the test microSD card.
2. Mount the `BOOT` (FAT32) partition on a PC.
3. Inspect `/boot/darkosre_device.log` (if kernel booted far enough to run `r36_config.sh`).
4. Restore the known-good `rk3326-r36s-linux.dtb`, `rg351v-uboot.dtb`, and `boot.ini` from `/boot/backup-known-good/` (or insert your untouched stock card to verify hardware is unaffected).

## 4. Non-Destructive User Data Backup & Restore
- User ROMs and saves reside on `EASYROMS` (`/roms`).
- NOVA OS metadata DB (`/var/lib/nova/arcade.db`) and config (`/etc/nova/nova.conf`) can be backed up to `/roms/nova-backup/` and restored onto a fresh image without re-scraping artwork.
