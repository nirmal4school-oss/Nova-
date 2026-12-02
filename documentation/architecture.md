# NOVA OS — System Architecture Specification (Phase 2)

## 1. Base Operating System Decision

- **Selected Foundation**: **Debian Trixie ARM64 (`aarch64`) adapted from a verified `southoz/dArkOSRE-R36` R36 Ultra base image** rather than building an unverified kernel/U-Boot from scratch or attempting Android.
- **Why Adapt Upstream Base First**:
  1. Preserves Rockchip RK3326 U-Boot, `Image` (12 MB ARM64 kernel), `uInitrd`, RK817 PMIC/charger/codec support, `r36-config.service`, `ZRam Manager`, and pre-tuned emulators (`RetroArch`, `Drastic`/`Advanced Drastic`, `PPSSPP`, `Mupen64Plus`, `YabaSanshiro`, `Pico-8`).
  2. Isolates board-specific quirks (`hardware/`, `r36_config.sh`, DTBs) cleanly underneath NOVA OS userland services (`/opt/nova/`, `/etc/nova/`, `/var/lib/nova/`).
  3. **Pending Hardware Gate**: Final selection between adapting EmulationStation vs. a native SDL2/OpenGL ES2 C++/Rust/TypeScript-native-wrapper frontend depends on verifying `libmali` vs. `Panfrost` in Phase 1 probe output.

## 2. 32 GB microSD Partition & Storage Budget

Actual usable capacity on a nominal 32 GB microSD card is ~29.7 GiB (~30,400 MiB):

| Partition | Label | Filesystem | Target Size | Purpose |
|---|---|---|---|---|
| `p1` | `BOOT` | `vfat` (FAT32) | 256 MiB | U-Boot `boot.ini`, `Image`, `uInitrd`, verified V1.4 `rk3326-r36s-linux.dtb`, `rg351v-uboot.dtb`, recovery backups |
| `p2` | `ROOTFS` | `btrfs` (`compress=zlib:1,ssd_spread`) | 8,192 MiB (8 GiB) | Debian Trixie ARM64 OS, emulators, Openbox desktop, MPD, NOVA OS services & `/var/lib/nova/arcade.db` |
| `p3` | `EASYROMS` | `exfat` (`-c 16K`) | ~21,950 MiB (~21.4 GiB) | User ROMs (`/roms/<system>`), saves, `/roms/music`, and bounded artwork cache (default cap 512 MiB) |

- **Safety Guarantees**: User ROMs and saves live exclusively on `EASYROMS`; NOVA OS never renames, moves, or overwrites ROM files. Never touch internal eMMC if present.

## 3. Unified Three-Environment Architecture (No Reboot Switching)

All three environments share one Debian installation, shared config (`/etc/nova/nova.conf`), NetworkManager Wi-Fi state, ALSA (`SPK_HP`) audio routing, `ogage`/input mapping, battery readings (`/sys/class/power_supply/battery`), and ZRam swap:

1. **ARCADE (Default Boot Environment)**:
   - Launched after `r36-config.service` via `nova-session.service`.
   - Backed by SQLite (`/var/lib/nova/arcade.db`, WAL mode) + incremental ROM scanner (`arcade/library/romScanner.ts`) + bounded background scraper (`arcade/metadata/providers.ts`, paused automatically during gameplay).
   - Launches existing upstream emulators via `arcade/launcher/launchGame.ts` (`perfmax` -> emulator -> `perfnorm` -> return to Arcade).
2. **MUSIC (iPod-Inspired Dedicated Player)**:
   - Backed by lightweight Linux `mpd` (~15–25 MB RAM) scanning `/roms/music` offline.
   - Single active streaming provider policy (`local-only` | `spotify` | `youtube-music` | `amazon-music`), with unsupported services clearly labeled.
3. **DESKTOP (On-Demand Debian + Openbox)**:
   - **Never started at boot** to protect 1 GB RAM.
   - Launched on-demand via `/opt/nova/bin/nova-session-manager.sh desktop` (`startx /usr/bin/openbox-session`).
   - Exiting Desktop (`Ctrl+Alt+A` or menu "Return to NOVA Arcade") cleanly terminates `openbox` and `Xorg` so 100% of X11 RAM returns to Arcade/emulators.

## 4. Recovery & Rollback Architecture

- Maintain an untouched copy of the original stock microSD card AND a separate 32 GB test card.
- Store verified `.dtb` and `boot.ini` backups under `/boot/backup-known-good/` before any boot tweak.
- `nova-firstboot` writes completion markers only under `/var/lib/nova/onboarding.done` and can be replayed non-destructively from Settings.
