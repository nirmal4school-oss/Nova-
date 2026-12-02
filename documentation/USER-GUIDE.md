# NOVA OS — User Guide (R36 Ultra)

NOVA OS unifies three handheld environments — **ARCADE**, **MUSIC**, and **DESKTOP** — in one lightweight Linux installation with shared settings, storage, audio, Wi-Fi, and controller navigation.

---

## 1. Switching Environments (No Reboot Required)

All three environments are coordinated by `nova-session-manager.sh`:
- **ARCADE** (default at boot): Stops Openbox/Xorg to keep maximum RAM free for emulators.
- **MUSIC**: Starts lightweight Linux `mpd` over ALSA (`SPK_HP`) for offline playback of local audio files in `/roms/music/`.
- **DESKTOP**: Starts Openbox + `tint2` panel + `gptokeyb` controller-to-pointer mapping strictly on demand (never loaded at boot).

Keyboard/controller shortcuts in Desktop:
- **Ctrl+Alt+A**: Return immediately to NOVA Arcade.
- **Ctrl+Alt+M**: Switch to NOVA Music.
- **Ctrl+Alt+T**: Open LXTerminal.
- **Left Analog Stick / A / B / Start**: Move pointer, left-click, right-click, and open NOVA Desktop application menu (via `controller-desktop.gptk`).

---

## 2. Managing ROMs, Saves & Local Music

Insert your NOVA OS microSD card into a computer and open the **EASYROMS** (`exFAT`) partition:
- Place game ROMs in their standard system folders (`/roms/gba/`, `/roms/psx/`, `/roms/psp/`, `/roms/snes/`, `/roms/nes/`, `/roms/nds/`, `/roms/arcade/`, etc.).
- NOVA OS **never renames or modifies** your ROM filenames or save files.
- Place local audio files (`.flac`, `.mp3`, `.ogg`, `.opus`, `.m4a`, `.wav`) inside `/roms/music/<Artist>/<Album>/`.

---

## 3. Offline Operation & Metadata Caching

- **First-Boot Setup** works 100% offline; Wi-Fi setup is optional and skippable.
- Cover artwork and descriptions from ScreenScraper or TheGamesDB are fetched only when online and **automatically paused during gameplay**.
- Cached artwork is bounded (default `512 MiB` LRU cap) and preserved even if a ROM scan fails temporarily.

---

## 4. Recovery & Troubleshooting

- If an application or Openbox session freezes, run `nova-session-manager.sh recover` (or reboot) to return cleanly to Arcade.
- If `/etc/nova/settings.json` is corrupted after sudden power loss, NOVA OS automatically restores `/etc/nova/settings.json.bak` or safe defaults.
- For boot recovery, see `documentation/recovery.md`.
