# NOVA OS — ARM64 Linux Music & Streaming Compatibility Matrix (Phase 5)

**Hardware Constraint**: Rockchip RK3326 (ARM64 Cortex-A35), provisional **1 GB RAM** + ZRam, ALSA RK817 (`SPK_HP`), 720×720 display.

| Service | ARM64 Linux Native Client | DRM / Widevine Requirement | Auth Mechanism | Honest NOVA OS Status | Working Alternative |
|---|---|---|---|---|---|
| **Local Music (`/roms/music`)** | **Yes** (`mpd` + `mpc`, ~15–25 MB RAM) | None (FLAC, MP3, OGG, OPUS, M4A) | None | **Supported Offline (Primary)** | Built-in NOVA Music player over `mpd` |
| **Spotify** | No official ARM64 Linux desktop app | Encrypted stream (Widevine for web) | Spotify Premium + OAuth / Connect | **Conditional (Connect only)** | Evaluate `librespot` Spotify Connect receiver (Premium required, no plaintext credential logging); web player too heavy on 1 GB |
| **YouTube** | No official ARM64 app (Kodi 21.3 exists in upstream) | Standard HTTPS streams (EME for DRM movies) | Optional Google sign-in | **Separate Experience (Benchmark Required)** | On-demand lightweight browser or upstream Kodi 21.3 YouTube workflow — never auto-started at boot |
| **YouTube Music** | No official ARM64 Linux client | Web EME / Widevine | Google OAuth in browser | **Browser-Only (Unverified on 1 GB RAM)** | Launch on-demand browser session; benchmark RAM/swap on physical R36 Ultra before promising smooth playback |
| **Amazon Music** | **None** | Strict Widevine DRM CDM | Amazon web auth | **UNSUPPORTED Natively** | Clearly labeled unsupported in UI; recommend Local Library (`mpd`) |

### Audio Routing & Background Playback Policy
- A single shared `mpd` daemon handles local music playback over ALSA (`SPK_HP`) so audio can continue across Arcade and Desktop transitions **only when RAM headroom and emulator ALSA exclusive-lock behavior permit it**.
- Entering an emulator automatically pauses or yields ALSA cleanly if hardware mixing (`dmix`/PipeWire) is not verified on the target RK817 codec.
- No authentication tokens, cookies, or API secrets are ever written to `/boot` logs or `journald`.
