# NOVA OS — Release Notes (`0.1.0-alpha` — Pre-Hardware Engineering Milestone)

**Release Status**: **NOT RELEASE-READY / NOT VERIFIED ON PHYSICAL HARDWARE**
**Image Checksum (`NOVA-OS-R36-ULTRA.img.xz`)**: **NOT YET GENERATED** (requires external x86_64 Linux build host + verified R36 Ultra V1.4 DTB).

## Included in `0.1.0-alpha` Engineering Source
- **Phase 1**: Read-only `southoz/dArkOSRE-R36` audit, EmuELEC (`supplied-boot.ini` + `supplied-extlinux.conf`) vs. ArkOS comparison, zero-dependency FDT v17 binary `.dtb` parser + CLI inspector, read-only `nova-r36ultra-probe.sh`, and interactive Audit Workbench.
- **Phase 2**: System architecture spec, 32 GB microSD partition budget, `nova-session-manager.sh` (non-reboot Arcade/Music/Desktop switching), and `nova-session.service`.
- **Phase 3**: Reproducible x86_64 Linux builder (`boot/build/build-nova-image.sh` + `nova-build.conf`) with strict host-tool and SHA256 safety gates.
- **Phase 4**: Arcade SQLite schema (`arcade/library/schema.sql`), incremental ROM scanner preserving original ROM filenames, ScreenScraper/TheGamesDB adapters with gameplay-pause & secret redaction, LRU artwork cache planner, and upstream emulator launcher coordinator.
- **Phase 5**: iPod-inspired Music state engine (`music/musicEngine.ts`) and honest ARM64 streaming compatibility matrix (`music/streaming-compatibility.md`).
- **Phase 6**: Lightweight 720×720 Openbox configuration (`desktop/openbox/{rc.xml,menu.xml,autostart}`).
- **Phase 7**: Offline-capable replayable onboarding state machine (`onboarding/onboardingFlow.ts`) and safe-by-default LED capability guard (`core/led/ledPolicy.ts`).

## Known Blockers Before First Hardware Alpha Flash
1. Binary `rk3326-evb-lp3-v12-linux.dtb` and physical R36 Ultra `nova-r36ultra-probe.sh` output have not yet been supplied.
2. `GR36S-MB V1.4-2025-07-30` DTBs are not committed to `southoz/dArkOSRE-R36` `main` branch.
3. No physical R36 Ultra boot, GPU driver (`libmali` vs. `Panfrost`), Wi-Fi chipset, or FPS benchmarks have been measured yet.
