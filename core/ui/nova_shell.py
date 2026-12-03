#!/usr/bin/env python3
"""
NOVA OS — Native 720x720 Hardware-Accelerated SDL2 (Pygame) Handheld Shell
Target Hardware: R36 Ultra (GR36S-MB V1.4-2025-07-30, RK3326 ARM64, 1 GB RAM, 720x720 LCD)

Features:
  - Pure-black (#000000) AMOLED-style 720x720 interface locked at 60 FPS
  - Animated first-boot tutorial persisted via /var/lib/nova/tutorial_complete
    (replayable anytime from Settings)
  - Default Home Screen: Retro iPod-style Music Player with dual backends:
      * Local Library via mpd / mpc scanning /roms/music
      * Streaming via librespot.service (Spotify Connect) & curated Internet Radio
  - Instant L1 / R1 environment switching across MUSIC | ARCADE | DESKTOP | SETTINGS
      * ARCADE suspends SDL2 display, launches ArkOS4Clone EmulationStation on tty1
        as user `ark`, and returns cleanly to MUSIC upon exit
      * DESKTOP suspends SDL2 display, launches on-demand Xorg + Openbox + tint2
        via nova-desktop-launch.sh, and returns cleanly to MUSIC upon exit
  - Hardware-verified R36 Ultra SDL2 gamepad mapping + keyboard fallbacks for CI testing
"""

from __future__ import annotations

import math
import os
import shutil
import subprocess
import sys
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import pygame

# ---------------------------------------------------------------------------
# Constants & Hardware Profile
# ---------------------------------------------------------------------------

SCREEN_W = 720
SCREEN_H = 720
TARGET_FPS = 60

MODES = ("MUSIC", "ARCADE", "DESKTOP", "SETTINGS")
TUTORIAL_FLAG_PATH = Path(os.environ.get("NOVA_TUTORIAL_FLAG", "/var/lib/nova/tutorial_complete"))
SESSION_MANAGER_BIN = Path(os.environ.get("NOVA_SESSION_MANAGER", "/opt/nova/bin/nova-session-manager.sh"))
SYSCTL_BIN = Path(os.environ.get("NOVA_SYSCTL_BIN", "/opt/nova/bin/nova-sysctl.sh"))
NOVA_VERSION_FILE = Path("/etc/nova/version")

# Pure-black AMOLED-first retro iPod + hardware-precision palette
BLACK = (0, 0, 0)
SURFACE = (14, 17, 23)
SURFACE_ALT = (22, 27, 36)
SURFACE_ELEVATED = (30, 36, 48)
BORDER = (46, 55, 72)
BORDER_BRIGHT = (92, 110, 138)
WHEEL_RING = (24, 28, 36)
WHEEL_RING_LIT = (42, 52, 68)
WHEEL_CENTER = (12, 15, 20)
TEXT_PRIMARY = (244, 247, 252)
TEXT_SECONDARY = (156, 168, 188)
TEXT_MUTED = (96, 108, 128)
CYAN = (56, 189, 248)
CYAN_DIM = (20, 76, 108)
EMERALD = (52, 211, 153)
AMBER = (251, 191, 36)
CORAL = (248, 113, 113)
VIOLET = (167, 139, 250)

# Hardware-verified R36 Ultra SDL2 JOYBUTTONDOWN mapping
R36_BUTTON_MAP: Dict[int, str] = {
    0: "B",
    1: "A",
    2: "Y",
    3: "X",
    4: "L1",
    5: "R1",
    6: "L2",
    7: "R2",
    8: "SELECT",
    9: "START",
    13: "UP",
    14: "DOWN",
    15: "LEFT",
    16: "RIGHT",
}

# Keyboard fallbacks for CI / desktop host validation
KEY_MAP: Dict[int, str] = {
    pygame.K_UP: "UP",
    pygame.K_w: "UP",
    pygame.K_DOWN: "DOWN",
    pygame.K_s: "DOWN",
    pygame.K_LEFT: "LEFT",
    pygame.K_a: "LEFT",
    pygame.K_RIGHT: "RIGHT",
    pygame.K_d: "RIGHT",
    pygame.K_RETURN: "A",
    pygame.K_SPACE: "A",
    pygame.K_ESCAPE: "B",
    pygame.K_BACKSPACE: "B",
    pygame.K_q: "L1",
    pygame.K_LEFTBRACKET: "L1",
    pygame.K_e: "R1",
    pygame.K_RIGHTBRACKET: "R1",
    pygame.K_MINUS: "L2",
    pygame.K_PAGEDOWN: "L2",
    pygame.K_EQUALS: "R2",
    pygame.K_PAGEUP: "R2",
    pygame.K_TAB: "SELECT",
    pygame.K_F1: "START",
}

RADIO_STREAMS: List[Tuple[str, str, str]] = [
    ("SomaFM Groove Salad", "Ambient / Chillout", "https://ice1.somafm.com/groovesalad-128-mp3"),
    ("SomaFM DEF CON Radio", "Synth / Hacker Beats", "https://ice1.somafm.com/defcon-128-mp3"),
    ("SomaFM Space Station", "Ambient / Electronic", "https://ice1.somafm.com/spacestation-128-mp3"),
    ("Nightride FM", "Synthwave / Retrowave", "https://stream.nightride.fm/nightride.m4a"),
]


@dataclass
class MusicStatus:
    title: str = "No Track Loaded"
    artist: str = "Add audio files to /roms/music"
    source: str = "MPD LOCAL"
    state: str = "stopped"  # playing | paused | stopped
    elapsed_sec: int = 0
    duration_sec: int = 0
    progress: float = 0.0
    volume: int = 75
    librespot_active: bool = False
    mpd_connected: bool = False


@dataclass
class MenuItem:
    label: str
    kind: str  # track | radio | action | header
    payload: str = ""
    subtitle: str = ""


# ---------------------------------------------------------------------------
# Lightweight Non-Blocking System Helpers
# ---------------------------------------------------------------------------

def run_cmd(cmd: List[str], timeout: float = 0.8) -> Tuple[int, str, str]:
    """Execute a short subprocess safely without crashing the 60 FPS UI loop."""
    try:
        proc = subprocess.run(
            cmd,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            timeout=timeout,
            check=False,
        )
        return proc.returncode, proc.stdout.strip(), proc.stderr.strip()
    except (FileNotFoundError, subprocess.TimeoutExpired, OSError) as exc:
        return 127, "", str(exc)


def parse_mmss(token: str) -> int:
    try:
        parts = token.strip().split(":")
        if len(parts) == 2:
            return int(parts[0]) * 60 + int(parts[1])
        if len(parts) == 3:
            return int(parts[0]) * 3600 + int(parts[1]) * 60 + int(parts[2])
    except ValueError:
        pass
    return 0


def format_mmss(seconds: int) -> str:
    sec = max(0, int(seconds))
    return f"{sec // 60:02d}:{sec % 60:02d}"


def get_hardware_volume() -> int:
    """Query ALSA Playback/Master volume via amixer, returning 0..100."""
    for control in ("Playback", "Master", "PCM"):
        rc, out, _ = run_cmd(["amixer", "get", control], timeout=0.5)
        if rc == 0 and "%" in out:
            for token in out.replace("[", " ").replace("]", " ").split():
                if token.endswith("%"):
                    try:
                        return max(0, min(100, int(token[:-1])))
                    except ValueError:
                        continue
    return 75


def adjust_hardware_volume(delta: int) -> int:
    """Adjust RK817 ALSA volume via amixer (L2/R2 controls)."""
    current = get_hardware_volume()
    target = max(0, min(100, current + delta))
    if os.environ.get("NOVA_DRY_RUN") == "1":
        return target
    if SYSCTL_BIN.is_file():
        rc, _, _ = run_cmd([str(SYSCTL_BIN), "volume", str(target)], timeout=0.6)
        if rc == 0:
            return target
    for control in ("Playback", "Master", "PCM"):
        rc, _, _ = run_cmd(["amixer", "-q", "sset", control, f"{target}%"], timeout=0.6)
        if rc == 0:
            return target
    run_cmd(["mpc", "volume", str(target)], timeout=0.5)
    return target


def query_librespot_active() -> bool:
    rc, out, _ = run_cmd(["systemctl", "is-active", "librespot.service"], timeout=0.5)
    return rc == 0 and out == "active"


def query_mpd_status(prev_volume: int) -> MusicStatus:
    """Poll mpc status + librespot.service cleanly."""
    st = MusicStatus(volume=prev_volume)
    st.librespot_active = query_librespot_active()

    rc, out, _ = run_cmd(["mpc", "status"], timeout=0.6)
    if rc != 0:
        if st.librespot_active:
            st.title = "Spotify Connect Ready"
            st.artist = "Select 'NOVA-R36Ultra' in Spotify"
            st.source = "SPOTIFY CONNECT"
            st.state = "playing"
        return st

    st.mpd_connected = True
    lines = [ln.strip() for ln in out.splitlines() if ln.strip()]
    if len(lines) >= 2 and lines[1].startswith("["):
        header = lines[0]
        if " - " in header:
            artist, title = header.split(" - ", 1)
            st.artist = artist.strip()
            st.title = title.strip()
        else:
            st.title = header
            st.artist = "Local Library"

        status_line = lines[1]
        if "[playing]" in status_line:
            st.state = "playing"
        elif "[paused]" in status_line:
            st.state = "paused"
        else:
            st.state = "stopped"

        for tok in status_line.split():
            if "/" in tok and ":" in tok:
                el, dur = tok.split("/", 1)
                st.elapsed_sec = parse_mmss(el)
                st.duration_sec = parse_mmss(dur)
            elif tok.startswith("(") and tok.endswith("%)"):
                try:
                    st.progress = max(0.0, min(1.0, int(tok[1:-2]) / 100.0))
                except ValueError:
                    pass

        rc_f, cur_file, _ = run_cmd(["mpc", "current", "-f", "%file%"], timeout=0.4)
        if rc_f == 0 and (cur_file.startswith("http://") or cur_file.startswith("https://")):
            st.source = "WEB RADIO"
            if st.duration_sec == 0:
                st.progress = 1.0
        else:
            st.source = "MPD LOCAL"
    elif st.librespot_active:
        st.title = "Spotify Connect Ready"
        st.artist = "Cast from Spotify app to R36 Ultra"
        st.source = "SPOTIFY CONNECT"
        st.state = "paused"
    else:
        st.title = "MPD Ready"
        st.artist = "Select a track or radio stream"
        st.source = "MPD LOCAL"
        st.state = "stopped"

    return st


def load_mpd_tracks() -> List[MenuItem]:
    """Scan local MPD library (/roms/music) and combine with Spotify & Internet Radio entries."""
    items: List[MenuItem] = []

    rc, out, _ = run_cmd(["mpc", "listall"], timeout=0.9)
    if rc == 0 and out:
        for rel in out.splitlines():
            rel = rel.strip()
            if not rel:
                continue
            name = Path(rel).stem.replace("_", " ")
            parent = Path(rel).parent.name
            items.append(
                MenuItem(
                    label=name,
                    kind="track",
                    payload=rel,
                    subtitle=parent if parent and parent != "." else "Local /roms/music",
                )
            )
    else:
        # Direct filesystem fallback if MPD database has not indexed /roms/music yet
        for root_cand in ("/roms/music", "/roms2/music"):
            root_path = Path(root_cand)
            if root_path.is_dir():
                exts = {".mp3", ".flac", ".ogg", ".wav", ".m4a", ".opus"}
                for fpath in sorted(root_path.rglob("*")):
                    if fpath.is_file() and fpath.suffix.lower() in exts:
                        rel = str(fpath.relative_to(root_path))
                        items.append(
                            MenuItem(
                                label=fpath.stem.replace("_", " "),
                                kind="track",
                                payload=rel,
                                subtitle=fpath.parent.name,
                            )
                        )
                if items:
                    break

    items.append(MenuItem("Rescan /roms/music (MPD)", "action", "mpd_rescan", "Update local library"))
    items.append(
        MenuItem("Spotify Connect (librespot)", "action", "toggle_librespot", "Start / stop receiver")
    )
    for title, genre, url in RADIO_STREAMS:
        items.append(MenuItem(title, "radio", url, f"Radio · {genre}"))

    return items


def collect_network_summary() -> List[str]:
    lines: List[str] = []
    rc, out, _ = run_cmd(["nmcli", "-t", "-f", "ACTIVE,SSID,SIGNAL", "dev", "wifi"], timeout=1.0)
    if rc == 0 and out:
        active = [ln for ln in out.splitlines() if ln.startswith("yes:")]
        if active:
            parts = active[0].split(":")
            ssid = parts[1] if len(parts) > 1 else "Connected"
            sig = parts[2] if len(parts) > 2 else "?"
            lines.append(f"Wi-Fi SSID : {ssid} ({sig}%)")
        else:
            lines.append("Wi-Fi SSID : Not connected")
    else:
        lines.append("Wi-Fi      : nmcli unavailable / offline")

    rc_ip, out_ip, _ = run_cmd(["hostname", "-I"], timeout=0.6)
    lines.append(f"IP Address : {out_ip if (rc_ip == 0 and out_ip) else 'None'}")
    lines.append("Tip        : Open DESKTOP -> Terminal -> nmtui to configure Wi-Fi")
    return lines


def collect_system_info() -> List[str]:
    version = "NOVA OS 0.2.0-alpha"
    if NOVA_VERSION_FILE.is_file():
        for ln in NOVA_VERSION_FILE.read_text(encoding="utf-8", errors="ignore").splitlines():
            if ln.startswith("NOVA_VERSION="):
                version = f"NOVA OS {ln.split('=', 1)[1].strip()}"
                break

    _, kern, _ = run_cmd(["uname", "-r"], timeout=0.5)
    _, mem_out, _ = run_cmd(["free", "-m"], timeout=0.5)
    mem_summary = "1024 MiB target"
    for ln in mem_out.splitlines():
        if ln.startswith("Mem:"):
            cols = ln.split()
            if len(cols) >= 3:
                mem_summary = f"{cols[2]} MiB used / {cols[1]} MiB total"

    roms_summary = "Not mounted"
    for rom_dir in ("/roms", "/roms2"):
        if os.path.isdir(rom_dir):
            usage = shutil.disk_usage(rom_dir)
            free_gb = usage.free / (1024 ** 3)
            tot_gb = usage.total / (1024 ** 3)
            roms_summary = f"{rom_dir}: {free_gb:.1f} GiB free / {tot_gb:.1f} GiB"
            break

    return [
        f"Firmware : {version}",
        "Hardware : R36 Ultra (GR36S-MB V1.4-2025-07-30 · RK3326)",
        f"Kernel   : {kern or 'Linux ARM64'}",
        f"Memory   : {mem_summary}",
        f"Storage  : {roms_summary}",
        "Display  : 720x720 Square LCD (SDL2 60 FPS)",
    ]


# ---------------------------------------------------------------------------
# Main NOVA OS Shell Application
# ---------------------------------------------------------------------------

class NovaShell:
    def __init__(self) -> None:
        self.running = True
        self.screen: Optional[pygame.Surface] = None
        self.clock = pygame.time.Clock()
        self.joysticks: List[pygame.joystick.Joystick] = []

        self.fonts: Dict[str, pygame.font.Font] = {}
        self.mode_index = 0  # 0 = MUSIC (default home screen)
        self.show_tutorial = not TUTORIAL_FLAG_PATH.is_file()
        self.tutorial_step = 0
        self.tutorial_total_steps = 4

        self.music_items: List[MenuItem] = load_mpd_tracks()
        self.music_cursor = 0
        self.music_scroll = 0
        self.music_status = MusicStatus(volume=get_hardware_volume())
        self.last_poll_ts = 0.0
        self.vinyl_angle = 0.0

        # Click-wheel active highlight feedback (action -> expiry timestamp)
        self.wheel_flash: Dict[str, float] = {}

        # Settings screen state
        self.settings_items: List[Tuple[str, str, str]] = [
            ("Replay Animated Tutorial", "tutorial", "Launch the 60 FPS first-boot walkthrough"),
            ("Wi-Fi & Network Status", "network", "Inspect active SSID & IP address"),
            ("Audio & Streaming Services", "audio", "Toggle Spotify Connect (librespot) & MPD"),
            ("System Information", "sysinfo", "Board revision, kernel, RAM & /roms storage"),
            ("Reboot R36 Ultra", "reboot", "Sync disks and cleanly restart hardware"),
            ("Power Off Safely", "poweroff", "Sync disks and power down R36 Ultra"),
        ]
        self.settings_cursor = 0
        self.settings_modal_title: Optional[str] = None
        self.settings_modal_lines: List[str] = []
        self.pending_power_action: Optional[str] = None

        # Transient toast / volume OSD
        self.toast_text: str = ""
        self.toast_until: float = 0.0

        # Analog stick repeat throttle
        self.last_axis_move: float = 0.0

    # -- Display & Input Lifecycle ------------------------------------------

    def init_display(self) -> None:
        os.environ.setdefault("SDL_VIDEO_ALLOW_SCREENSAVER", "0")
        if not pygame.get_init():
            pygame.init()
        else:
            if not pygame.display.get_init():
                pygame.display.init()
            if not pygame.font.get_init():
                pygame.font.init()

        pygame.mouse.set_visible(False)
        flags = pygame.FULLSCREEN
        if os.environ.get("NOVA_WINDOWED") == "1" or os.environ.get("SDL_VIDEODRIVER") == "dummy":
            flags = 0

        try:
            self.screen = pygame.display.set_mode((SCREEN_W, SCREEN_H), flags)
        except pygame.error:
            self.screen = pygame.display.set_mode((SCREEN_W, SCREEN_H))
        pygame.display.set_caption("NOVA OS — R36 Ultra")

        self._init_fonts()
        self._init_joysticks()

    def suspend_display(self) -> None:
        """Release tty1 framebuffer / KMSDRM and joystick handles before launching ES or Xorg."""
        self.joysticks.clear()
        if pygame.joystick.get_init():
            pygame.joystick.quit()
        if pygame.display.get_init():
            pygame.display.quit()
        self.screen = None

    def _init_fonts(self) -> None:
        def load_font(size: int, bold: bool = False, mono: bool = False) -> pygame.font.Font:
            candidates = (
                ["DejaVu Sans Mono", "Liberation Mono", "monospace"]
                if mono
                else ["DejaVu Sans", "Liberation Sans", "sans-serif"]
            )
            for name in candidates:
                matched = pygame.font.match_font(name, bold=bold)
                if matched:
                    return pygame.font.Font(matched, size)
            return pygame.font.Font(None, size + 2)

        self.fonts = {
            "xl": load_font(34, bold=True),
            "lg": load_font(24, bold=True),
            "md": load_font(19, bold=True),
            "body": load_font(17, bold=False),
            "sm": load_font(14, bold=False),
            "xs": load_font(12, bold=True, mono=True),
            "mono": load_font(15, bold=False, mono=True),
            "mono_bold": load_font(15, bold=True, mono=True),
        }

    def _init_joysticks(self) -> None:
        if not pygame.joystick.get_init():
            pygame.joystick.init()
        self.joysticks = []
        for idx in range(pygame.joystick.get_count()):
            try:
                js = pygame.joystick.Joystick(idx)
                js.init()
                self.joysticks.append(js)
            except pygame.error:
                continue

    def show_toast(self, message: str, duration: float = 2.0) -> None:
        self.toast_text = message
        self.toast_until = time.monotonic() + duration

    def flash_wheel(self, key: str, duration: float = 0.22) -> None:
        self.wheel_flash[key] = time.monotonic() + duration

    # -- Environment Switching (L1 / R1) ------------------------------------

    def launch_external_environment(self, env_name: str) -> None:
        """Suspend SDL2 shell, hand tty1 to EmulationStation or Openbox, then resume MUSIC."""
        self.suspend_display()
        cmd: List[str]
        if env_name == "ARCADE":
            if SESSION_MANAGER_BIN.is_file():
                cmd = [str(SESSION_MANAGER_BIN), "arcade-foreground"]
            else:
                cmd = ["su", "-", "ark", "-c", "/usr/bin/emulationstation.sh"]
        else:
            if SESSION_MANAGER_BIN.is_file():
                cmd = [str(SESSION_MANAGER_BIN), "desktop"]
            else:
                cmd = ["/opt/nova/bin/nova-desktop-launch.sh"]

        try:
            subprocess.run(cmd, check=False)
        except OSError:
            pass

        # Restore NOVA OS SDL2 display on tty1 and return automatically to MUSIC
        time.sleep(0.25)
        self.init_display()
        self.mode_index = 0
        self.music_items = load_mpd_tracks()
        self.music_status = query_mpd_status(get_hardware_volume())
        self.show_toast(f"Returned from {env_name} -> MUSIC")

    def cycle_mode(self, delta: int) -> None:
        self.settings_modal_title = None
        self.pending_power_action = None
        self.mode_index = (self.mode_index + delta) % len(MODES)
        target = MODES[self.mode_index]
        if target in ("ARCADE", "DESKTOP"):
            self.launch_external_environment(target)
        elif target == "MUSIC":
            if SESSION_MANAGER_BIN.is_file():
                run_cmd([str(SESSION_MANAGER_BIN), "music"], timeout=0.6)
            self.music_items = load_mpd_tracks()
            self.show_toast("NOVA MUSIC")
        elif target == "SETTINGS":
            if SESSION_MANAGER_BIN.is_file():
                run_cmd([str(SESSION_MANAGER_BIN), "settings"], timeout=0.6)

    # -- Input Dispatch -----------------------------------------------------

    def handle_action(self, action: str) -> None:
        # Global hardware volume controls (L2 / R2)
        if action == "L2":
            vol = adjust_hardware_volume(-5)
            self.music_status.volume = vol
            self.show_toast(f"Volume: {vol}%", 1.4)
            return
        if action == "R2":
            vol = adjust_hardware_volume(5)
            self.music_status.volume = vol
            self.show_toast(f"Volume: {vol}%", 1.4)
            return

        if self.show_tutorial:
            self._handle_tutorial_action(action)
            return

        # Instant shoulder-button environment switching
        if action == "L1":
            self.cycle_mode(-1)
            return
        if action == "R1":
            self.cycle_mode(1)
            return

        active_mode = MODES[self.mode_index]
        if active_mode == "MUSIC":
            self._handle_music_action(action)
        elif active_mode == "SETTINGS":
            self._handle_settings_action(action)

    def _complete_tutorial(self) -> None:
        self.show_tutorial = False
        self.tutorial_step = 0
        self.mode_index = 0
        try:
            TUTORIAL_FLAG_PATH.parent.mkdir(parents=True, exist_ok=True)
            TUTORIAL_FLAG_PATH.write_text(f"completed_at={int(time.time())}\n", encoding="utf-8")
        except OSError:
            pass
        self.show_toast("Welcome to NOVA OS — Music Ready")

    def _handle_tutorial_action(self, action: str) -> None:
        if action in ("A", "RIGHT", "R1", "START"):
            if self.tutorial_step + 1 >= self.tutorial_total_steps:
                self._complete_tutorial()
            else:
                self.tutorial_step += 1
        elif action in ("LEFT", "L1"):
            self.tutorial_step = max(0, self.tutorial_step - 1)
        elif action == "B":
            if self.tutorial_step > 0:
                self.tutorial_step -= 1
            else:
                self._complete_tutorial()

    def _handle_music_action(self, action: str) -> None:
        if not self.music_items:
            return
        visible_rows = 7
        if action == "UP":
            self.music_cursor = (self.music_cursor - 1) % len(self.music_items)
            self.flash_wheel("MENU")
        elif action == "DOWN":
            self.music_cursor = (self.music_cursor + 1) % len(self.music_items)
            self.flash_wheel("PLAY")
        elif action == "LEFT":
            self.flash_wheel("PREV")
            run_cmd(["mpc", "prev"], timeout=0.6)
            self.last_poll_ts = 0.0
            self.show_toast("Previous Track", 1.1)
        elif action == "RIGHT":
            self.flash_wheel("NEXT")
            run_cmd(["mpc", "next"], timeout=0.6)
            self.last_poll_ts = 0.0
            self.show_toast("Next Track", 1.1)
        elif action == "B":
            self.flash_wheel("PLAY")
            run_cmd(["mpc", "toggle"], timeout=0.6)
            self.last_poll_ts = 0.0
            self.show_toast("Play / Pause", 1.1)
        elif action == "A":
            self.flash_wheel("SELECT")
            item = self.music_items[self.music_cursor]
            if item.kind == "track":
                run_cmd(["mpc", "clear"], timeout=0.6)
                run_cmd(["mpc", "add", item.payload], timeout=0.6)
                run_cmd(["mpc", "play"], timeout=0.6)
                self.last_poll_ts = 0.0
                self.show_toast(f"Playing: {item.label}", 1.6)
            elif item.kind == "radio":
                run_cmd(["mpc", "clear"], timeout=0.6)
                run_cmd(["mpc", "add", item.payload], timeout=0.6)
                run_cmd(["mpc", "play"], timeout=0.6)
                self.last_poll_ts = 0.0
                self.show_toast(f"Radio: {item.label}", 1.8)
            elif item.kind == "action":
                if item.payload == "mpd_rescan":
                    run_cmd(["mpc", "update"], timeout=0.8)
                    self.music_items = load_mpd_tracks()
                    self.show_toast("Rescanning /roms/music...", 1.8)
                elif item.payload == "toggle_librespot":
                    if query_librespot_active():
                        run_cmd(["systemctl", "stop", "librespot.service"], timeout=1.0)
                        self.show_toast("Spotify Connect stopped", 1.6)
                    else:
                        run_cmd(["systemctl", "start", "librespot.service"], timeout=1.0)
                        self.show_toast("Spotify Connect started", 1.6)
                    self.last_poll_ts = 0.0

        # Keep scroll window centered around cursor
        if self.music_cursor < self.music_scroll:
            self.music_scroll = self.music_cursor
        elif self.music_cursor >= self.music_scroll + visible_rows:
            self.music_scroll = self.music_cursor - visible_rows + 1

    def _handle_settings_action(self, action: str) -> None:
        if self.settings_modal_title is not None:
            if action in ("B", "A", "START"):
                self.settings_modal_title = None
                self.settings_modal_lines = []
            return

        if action == "UP":
            self.settings_cursor = (self.settings_cursor - 1) % len(self.settings_items)
            self.pending_power_action = None
        elif action == "DOWN":
            self.settings_cursor = (self.settings_cursor + 1) % len(self.settings_items)
            self.pending_power_action = None
        elif action == "B":
            self.pending_power_action = None
            self.mode_index = 0
        elif action == "A":
            _, key, _ = self.settings_items[self.settings_cursor]
            if key == "tutorial":
                self.tutorial_step = 0
                self.show_tutorial = True
            elif key == "network":
                self.settings_modal_title = "Wi-Fi & Network Status"
                self.settings_modal_lines = collect_network_summary()
            elif key == "audio":
                mpd_state = "Active" if self.music_status.mpd_connected else "Stopped / Offline"
                spot_state = "Active" if self.music_status.librespot_active else "Inactive"
                self.settings_modal_title = "Audio & Streaming Services"
                self.settings_modal_lines = [
                    f"Local MPD Daemon    : {mpd_state}",
                    f"Spotify (librespot) : {spot_state}",
                    f"Hardware ALSA Vol   : {self.music_status.volume}%",
                    "Local Library Path  : /roms/music",
                    "Use L2 / R2 anytime to adjust volume in 5% steps.",
                ]
            elif key == "sysinfo":
                self.settings_modal_title = "R36 Ultra System Information"
                self.settings_modal_lines = collect_system_info()
            elif key in ("reboot", "poweroff"):
                if self.pending_power_action == key:
                    self.show_toast("Syncing disks...", 2.0)
                    if os.environ.get("NOVA_DRY_RUN") != "1":
                        run_cmd(["sync"], timeout=2.0)
                        run_cmd(["systemctl", key], timeout=2.0)
                    self.running = False
                else:
                    self.pending_power_action = key
                    verb = "Reboot" if key == "reboot" else "Power Off"
                    self.show_toast(f"Press A again to confirm {verb}", 3.0)

    # -- Drawing Primitives -------------------------------------------------

    def draw_text(
        self,
        text: str,
        pos: Tuple[int, int],
        font_key: str = "body",
        color: Tuple[int, int, int] = TEXT_PRIMARY,
        center: bool = False,
        max_width: Optional[int] = None,
    ) -> None:
        assert self.screen is not None
        font = self.fonts[font_key]
        rendered = text
        if max_width is not None and font.size(rendered)[0] > max_width:
            while len(rendered) > 1 and font.size(rendered + "…")[0] > max_width:
                rendered = rendered[:-1]
            rendered += "…"
        surf = font.render(rendered, True, color)
        rect = surf.get_rect(center=pos) if center else surf.get_rect(topleft=pos)
        self.screen.blit(surf, rect)

    def draw_top_nav_bar(self) -> None:
        assert self.screen is not None
        pygame.draw.rect(self.screen, SURFACE, (0, 0, SCREEN_W, 54))
        pygame.draw.line(self.screen, BORDER, (0, 54), (SCREEN_W, 54), 1)

        # [L1] and [R1] shoulder pills
        l1_rect = pygame.Rect(16, 13, 46, 28)
        r1_rect = pygame.Rect(SCREEN_W - 62, 13, 46, 28)
        for rect, label in ((l1_rect, "L1"), (r1_rect, "R1")):
            pygame.draw.rect(self.screen, SURFACE_ELEVATED, rect, border_radius=8)
            pygame.draw.rect(self.screen, BORDER_BRIGHT, rect, 1, border_radius=8)
            self.draw_text(label, rect.center, "xs", CYAN, center=True)

        # Centered mode tabs: MUSIC | ARCADE | DESKTOP | SETTINGS
        tab_area_x = 76
        tab_area_w = SCREEN_W - 152
        tab_w = tab_area_w // len(MODES)
        for idx, mode in enumerate(MODES):
            tx = tab_area_x + idx * tab_w
            rect = pygame.Rect(tx + 4, 10, tab_w - 8, 34)
            active = idx == self.mode_index
            if active:
                pygame.draw.rect(self.screen, CYAN_DIM, rect, border_radius=9)
                pygame.draw.rect(self.screen, CYAN, rect, 1, border_radius=9)
                self.draw_text(mode, rect.center, "xs", TEXT_PRIMARY, center=True)
            else:
                self.draw_text(mode, rect.center, "xs", TEXT_MUTED, center=True)

    def draw_tutorial(self, now: float) -> None:
        assert self.screen is not None
        self.screen.fill(BLACK)

        # Smooth 60 FPS animated orbital rings in upper half
        cx, cy = SCREEN_W // 2, 235
        pulse = 0.5 + 0.5 * math.sin(now * 2.6)
        for ring_idx, (radius, speed, color) in enumerate(
            ((138, 0.7, CYAN_DIM), (104, -1.1, CYAN), (68, 1.6, VIOLET))
        ):
            r = int(radius + pulse * (4 if ring_idx == 1 else 2))
            pygame.draw.circle(self.screen, (18, 24, 34), (cx, cy), r, 1)
            start_a = now * speed + ring_idx * 1.4
            end_a = start_a + math.pi * 0.72
            arc_rect = pygame.Rect(cx - r, cy - r, r * 2, r * 2)
            pygame.draw.arc(self.screen, color, arc_rect, start_a, end_a, 3)

            orb_x = int(cx + math.cos(-start_a) * r)
            orb_y = int(cy + math.sin(-start_a) * r)
            pygame.draw.circle(self.screen, color, (orb_x, orb_y), 5)

        # Center icon / shoulder badge depending on step
        if self.tutorial_step == 0:
            self.draw_text("NOVA", (cx, cy - 10), "xl", TEXT_PRIMARY, center=True)
            self.draw_text("R36 ULTRA", (cx, cy + 22), "xs", CYAN, center=True)
        elif self.tutorial_step == 1:
            glow_l = CYAN if int(now * 2) % 2 == 0 else BORDER_BRIGHT
            glow_r = CYAN if int(now * 2) % 2 == 1 else BORDER_BRIGHT
            for dx, lbl, col in ((-74, "L1", glow_l), (74, "R1", glow_r)):
                rect = pygame.Rect(cx + dx - 34, cy - 22, 68, 44)
                pygame.draw.rect(self.screen, SURFACE_ELEVATED, rect, border_radius=12)
                pygame.draw.rect(self.screen, col, rect, 2, border_radius=12)
                self.draw_text(lbl, rect.center, "md", col, center=True)
            self.draw_text("⇄", (cx, cy), "lg", TEXT_PRIMARY, center=True)
        elif self.tutorial_step == 2:
            pygame.draw.circle(self.screen, WHEEL_RING, (cx, cy), 46)
            pygame.draw.circle(self.screen, CYAN, (cx, cy), 46, 2)
            pygame.draw.circle(self.screen, BLACK, (cx, cy), 18)
            self.draw_text("iPod", (cx, cy), "xs", TEXT_PRIMARY, center=True)
        else:
            bar_w = int(60 + 50 * pulse)
            pygame.draw.rect(self.screen, SURFACE_ELEVATED, (cx - 65, cy - 12, 130, 24), border_radius=8)
            pygame.draw.rect(self.screen, EMERALD, (cx - 65, cy - 12, bar_w, 24), border_radius=8)
            self.draw_text("L2  VOL  R2", (cx, cy - 34), "xs", EMERALD, center=True)

        steps_copy = [
            (
                "Welcome to NOVA OS",
                "Pure-black 720x720 handheld interface for R36 Ultra.",
                "One unified OS for Music, Arcade, and on-demand Linux Desktop.",
            ),
            (
                "Instant L1 / R1 Switching",
                "Press L1 or R1 anytime to cycle across environments:",
                "MUSIC  •  ARCADE (EmulationStation)  •  DESKTOP (Openbox)  •  SETTINGS",
            ),
            (
                "Retro iPod Music Hub",
                "Play local tracks from /roms/music via MPD, cast via Spotify Connect,",
                "or stream Internet Radio using D-Pad, A (Select), and B (Play/Pause).",
            ),
            (
                "Hardware Volume & Controls",
                "Press L2 / R2 anytime for instant ALSA hardware volume control.",
                "Replay this tutorial anytime from SETTINGS. Press A to begin!",
            ),
        ]
        title, line1, line2 = steps_copy[self.tutorial_step]

        card = pygame.Rect(42, 412, SCREEN_W - 84, 186)
        pygame.draw.rect(self.screen, SURFACE, card, border_radius=18)
        pygame.draw.rect(self.screen, BORDER, card, 1, border_radius=18)

        self.draw_text(title, (SCREEN_W // 2, 452), "lg", TEXT_PRIMARY, center=True)
        self.draw_text(line1, (SCREEN_W // 2, 496), "body", TEXT_SECONDARY, center=True, max_width=600)
        self.draw_text(line2, (SCREEN_W // 2, 526), "sm", CYAN, center=True, max_width=600)

        # Step indicator dots
        dot_y = 568
        for i in range(self.tutorial_total_steps):
            dx = SCREEN_W // 2 + (i - 1.5) * 26
            col = CYAN if i == self.tutorial_step else BORDER_BRIGHT
            rad = 6 if i == self.tutorial_step else 4
            pygame.draw.circle(self.screen, col, (int(dx), dot_y), rad)

        # Bottom prompt
        cta = "Press [A] or [R1] to Enter NOVA OS" if self.tutorial_step == self.tutorial_total_steps - 1 else "D-Pad / [A] / [R1]: Next   •   [B]: Back"
        self.draw_text(cta, (SCREEN_W // 2, 650), "mono_bold", TEXT_SECONDARY, center=True)

    def draw_music_mode(self, now: float) -> None:
        assert self.screen is not None
        # Upper Split Display Card (iPod Screen)
        card = pygame.Rect(24, 70, SCREEN_W - 48, 294)
        pygame.draw.rect(self.screen, SURFACE, card, border_radius=16)
        pygame.draw.rect(self.screen, BORDER_BRIGHT, card, 2, border_radius=16)

        # Split vertical divider
        split_x = 372
        pygame.draw.line(self.screen, BORDER, (split_x, card.top + 12), (split_x, card.bottom - 12), 1)

        # LEFT PANE: Scrollable iPod Menu
        self.draw_text("NOVA MUSIC", (card.left + 16, card.top + 12), "xs", CYAN)
        self.draw_text(f"VOL {self.music_status.volume}%", (split_x - 80, card.top + 12), "xs", TEXT_MUTED)
        pygame.draw.line(self.screen, BORDER, (card.left + 12, card.top + 34), (split_x - 12, card.top + 34), 1)

        visible_rows = 7
        row_y = card.top + 42
        row_h = 34
        for i in range(visible_rows):
            idx = self.music_scroll + i
            if idx >= len(self.music_items):
                break
            item = self.music_items[idx]
            row_rect = pygame.Rect(card.left + 10, row_y + i * row_h, split_x - card.left - 22, row_h - 4)
            selected = idx == self.music_cursor
            if selected:
                pygame.draw.rect(self.screen, CYAN, row_rect, border_radius=7)
                self.draw_text(item.label, (row_rect.left + 10, row_rect.top + 6), "sm", BLACK, max_width=row_rect.width - 30)
                self.draw_text("›", (row_rect.right - 16, row_rect.top + 5), "md", BLACK)
            else:
                self.draw_text(item.label, (row_rect.left + 10, row_rect.top + 6), "sm", TEXT_PRIMARY, max_width=row_rect.width - 20)

        # RIGHT PANE: Animated Vinyl / Album-Art Pulse & Now Playing
        right_cx = split_x + (card.right - split_x) // 2
        vinyl_cy = card.top + 108

        is_playing = self.music_status.state == "playing"
        if is_playing:
            self.vinyl_angle = (self.vinyl_angle + 1.8) % 360.0
            pulse_r = 68 + int(5 * math.sin(now * 4.5))
            pygame.draw.circle(self.screen, CYAN_DIM, (right_cx, vinyl_cy), pulse_r, 2)

        # Vinyl disc graphic
        pygame.draw.circle(self.screen, (10, 12, 16), (right_cx, vinyl_cy), 60)
        pygame.draw.circle(self.screen, BORDER_BRIGHT, (right_cx, vinyl_cy), 60, 2)
        for groove in (46, 36, 26):
            pygame.draw.circle(self.screen, (28, 34, 44), (right_cx, vinyl_cy), groove, 1)

        # Rotating reflection arc on vinyl
        rad = math.radians(self.vinyl_angle)
        arc_box = pygame.Rect(right_cx - 48, vinyl_cy - 48, 96, 96)
        pygame.draw.arc(self.screen, CYAN if is_playing else TEXT_MUTED, arc_box, rad, rad + 0.9, 3)

        # Vinyl center label
        label_col = EMERALD if self.music_status.source == "SPOTIFY CONNECT" else CYAN
        pygame.draw.circle(self.screen, label_col, (right_cx, vinyl_cy), 18)
        pygame.draw.circle(self.screen, BLACK, (right_cx, vinyl_cy), 5)

        # Source badge
        badge_rect = pygame.Rect(right_cx - 72, card.top + 178, 144, 22)
        pygame.draw.rect(self.screen, SURFACE_ELEVATED, badge_rect, border_radius=11)
        pygame.draw.rect(self.screen, label_col, badge_rect, 1, border_radius=11)
        self.draw_text(self.music_status.source, badge_rect.center, "xs", label_col, center=True)

        # Track Title & Artist
        pane_w = card.right - split_x - 24
        self.draw_text(self.music_status.title, (right_cx, card.top + 216), "md", TEXT_PRIMARY, center=True, max_width=pane_w)
        self.draw_text(self.music_status.artist, (right_cx, card.top + 240), "sm", TEXT_SECONDARY, center=True, max_width=pane_w)

        # Progress Scrubber Bar
        bar_x = split_x + 18
        bar_y = card.bottom - 30
        bar_w = card.right - split_x - 36
        pygame.draw.rect(self.screen, SURFACE_ELEVATED, (bar_x, bar_y, bar_w, 8), border_radius=4)
        fill_w = max(0, min(bar_w, int(bar_w * self.music_status.progress)))
        if fill_w > 0:
            pygame.draw.rect(self.screen, label_col, (bar_x, bar_y, fill_w, 8), border_radius=4)
        self.draw_text(format_mmss(self.music_status.elapsed_sec), (bar_x, bar_y - 16), "xs", TEXT_MUTED)
        dur_str = "LIVE" if self.music_status.source == "WEB RADIO" else format_mmss(self.music_status.duration_sec)
        self.draw_text(dur_str, (bar_x + bar_w - 38, bar_y - 16), "xs", TEXT_MUTED)

        # LOWER HALF: Classic iPod Click-Wheel Graphic
        wheel_cx = SCREEN_W // 2
        wheel_cy = 528
        outer_r = 138
        inner_r = 52

        pygame.draw.circle(self.screen, WHEEL_RING, (wheel_cx, wheel_cy), outer_r)
        pygame.draw.circle(self.screen, BORDER_BRIGHT, (wheel_cx, wheel_cy), outer_r, 2)

        def label_color(key: str) -> Tuple[int, int, int]:
            return CYAN if self.wheel_flash.get(key, 0.0) > now else TEXT_SECONDARY

        # Center SELECT button
        sel_lit = self.wheel_flash.get("SELECT", 0.0) > now
        pygame.draw.circle(self.screen, CYAN_DIM if sel_lit else WHEEL_CENTER, (wheel_cx, wheel_cy), inner_r)
        pygame.draw.circle(self.screen, CYAN if sel_lit else BORDER_BRIGHT, (wheel_cx, wheel_cy), inner_r, 2)
        self.draw_text("SELECT", (wheel_cx, wheel_cy), "xs", TEXT_PRIMARY if sel_lit else TEXT_SECONDARY, center=True)

        # Cardinal Click-Wheel labels: MENU, ▶ / ❚❚, ◀◀, ▶▶
        self.draw_text("MENU", (wheel_cx, wheel_cy - 96), "xs", label_color("MENU"), center=True)
        self.draw_text("▶ / ❚❚", (wheel_cx, wheel_cy + 96), "sm", label_color("PLAY"), center=True)
        self.draw_text("◀◀", (wheel_cx - 96, wheel_cy), "sm", label_color("PREV"), center=True)
        self.draw_text("▶▶", (wheel_cx + 96, wheel_cy), "sm", label_color("NEXT"), center=True)

        # Bottom hardware control legend
        self.draw_text(
            "D-Pad: Browse/Skip   •   A: Select   •   B: Play/Pause   •   L2/R2: Vol",
            (SCREEN_W // 2, SCREEN_H - 22),
            "xs",
            TEXT_MUTED,
            center=True,
        )

    def draw_settings_mode(self) -> None:
        assert self.screen is not None
        self.draw_text("NOVA OS SETTINGS", (32, 76), "lg", TEXT_PRIMARY)
        self.draw_text("R36 Ultra · GR36S-MB V1.4-2025-07-30 · RK3326 ARM64", (32, 108), "xs", CYAN)

        start_y = 144
        row_h = 74
        for idx, (title, key, desc) in enumerate(self.settings_items):
            rect = pygame.Rect(32, start_y + idx * row_h, SCREEN_W - 64, 62)
            selected = idx == self.settings_cursor
            is_danger = key in ("reboot", "poweroff")
            accent = CORAL if is_danger else CYAN

            bg = SURFACE_ELEVATED if selected else SURFACE
            border_c = accent if selected else BORDER
            pygame.draw.rect(self.screen, bg, rect, border_radius=12)
            pygame.draw.rect(self.screen, border_c, rect, 2 if selected else 1, border_radius=12)

            label_display = title
            if self.pending_power_action == key:
                label_display = f"CONFIRM: Press [A] again to {title}"
            self.draw_text(label_display, (rect.left + 18, rect.top + 11), "md", accent if selected else TEXT_PRIMARY)
            self.draw_text(desc, (rect.left + 18, rect.top + 37), "sm", TEXT_SECONDARY)

        self.draw_text(
            "D-Pad: Navigate   •   A: Confirm   •   B: Back to Music   •   L1/R1: Switch Mode",
            (SCREEN_W // 2, SCREEN_H - 22),
            "xs",
            TEXT_MUTED,
            center=True,
        )

        # Info modal overlay (Wi-Fi, Audio, System Info)
        if self.settings_modal_title is not None:
            overlay = pygame.Surface((SCREEN_W, SCREEN_H), pygame.SRCALPHA)
            overlay.fill((0, 0, 0, 210))
            self.screen.blit(overlay, (0, 0))

            box = pygame.Rect(48, 170, SCREEN_W - 96, 360)
            pygame.draw.rect(self.screen, SURFACE, box, border_radius=18)
            pygame.draw.rect(self.screen, CYAN, box, 2, border_radius=18)

            self.draw_text(self.settings_modal_title, (box.left + 24, box.top + 24), "lg", CYAN)
            pygame.draw.line(self.screen, BORDER, (box.left + 20, box.top + 64), (box.right - 20, box.top + 64), 1)

            y = box.top + 84
            for ln in self.settings_modal_lines:
                self.draw_text(ln, (box.left + 24, y), "mono", TEXT_PRIMARY, max_width=box.width - 48)
                y += 34

            self.draw_text("Press [A] or [B] to close", (box.centerx, box.bottom - 28), "xs", TEXT_SECONDARY, center=True)

    def draw_toast(self, now: float) -> None:
        assert self.screen is not None
        if not self.toast_text or now >= self.toast_until:
            return
        w = min(SCREEN_W - 64, max(200, self.fonts["mono_bold"].size(self.toast_text)[0] + 36))
        rect = pygame.Rect((SCREEN_W - w) // 2, 62, w, 34)
        pygame.draw.rect(self.screen, SURFACE_ELEVATED, rect, border_radius=17)
        pygame.draw.rect(self.screen, CYAN, rect, 1, border_radius=17)
        self.draw_text(self.toast_text, rect.center, "mono_bold", TEXT_PRIMARY, center=True)

    # -- Main Event & Render Loop -------------------------------------------

    def run(self) -> int:
        self.init_display()
        self.music_status = query_mpd_status(get_hardware_volume())
        self.last_poll_ts = time.monotonic()

        while self.running:
            now = time.monotonic()

            # Poll MPD & librespot once per second while in MUSIC or SETTINGS
            if not self.show_tutorial and (now - self.last_poll_ts) >= 1.0:
                self.music_status = query_mpd_status(self.music_status.volume)
                self.last_poll_ts = now

            for event in pygame.event.get():
                if event.type == pygame.QUIT:
                    self.running = False
                elif event.type == pygame.JOYDEVICEADDED or event.type == pygame.JOYDEVICEREMOVED:
                    self._init_joysticks()
                elif event.type == pygame.JOYHATMOTION:
                    hx, hy = event.value
                    if hy == 1:
                        self.handle_action("UP")
                    elif hy == -1:
                        self.handle_action("DOWN")
                    elif hx == -1:
                        self.handle_action("LEFT")
                    elif hx == 1:
                        self.handle_action("RIGHT")
                elif event.type == pygame.JOYBUTTONDOWN:
                    mapped = R36_BUTTON_MAP.get(event.button)
                    if mapped:
                        self.handle_action(mapped)
                elif event.type == pygame.JOYAXISMOTION:
                    if event.axis in (0, 1) and abs(event.value) > 0.65 and (now - self.last_axis_move) > 0.22:
                        self.last_axis_move = now
                        if event.axis == 1:
                            self.handle_action("UP" if event.value < 0 else "DOWN")
                        else:
                            self.handle_action("LEFT" if event.value < 0 else "RIGHT")
                elif event.type == pygame.KEYDOWN:
                    mapped = KEY_MAP.get(event.key)
                    if mapped:
                        self.handle_action(mapped)

            if not self.running or self.screen is None:
                break

            self.screen.fill(BLACK)
            if self.show_tutorial:
                self.draw_tutorial(now)
            else:
                self.draw_top_nav_bar()
                active_mode = MODES[self.mode_index]
                if active_mode == "MUSIC":
                    self.draw_music_mode(now)
                elif active_mode == "SETTINGS":
                    self.draw_settings_mode()
            self.draw_toast(now)

            pygame.display.flip()
            self.clock.tick(TARGET_FPS)

        self.suspend_display()
        pygame.quit()
        return 0


def main() -> int:
    if "--check-syntax" in sys.argv:
        print("NOVA_SHELL_OK")
        return 0
    return NovaShell().run()


if __name__ == "__main__":
    raise SystemExit(main())
