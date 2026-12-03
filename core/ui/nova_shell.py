#!/usr/bin/env python3
"""
NOVA OS v1.0.0 — RK3326-Optimized Native 720x720 SDL2 (Pygame) Handheld Shell
Target Hardware: R36 Ultra (GR36S-MB V1.4-2025-07-30, RK3326 4xA35, 1 GB RAM, 720x720 LCD)

Architecture Highlights:
  - Bulletproof DRM/KMSDRM -> fbcon -> x11 display probing (never silently falls back to offscreen on HW)
  - Logical 720x720 canvas with clean aspect-preserving scaling if host display differs
  - Dynamic FPS throttling: 60 FPS during motion/scrolling/equalizer -> 12 FPS after 2s idle (<15% CPU)
  - Pre-rendered & cached static UI layers (click-wheel, gradients, cards, fonts) rebuilt only on theme change
  - Single daemon background thread polling MPD, librespot, Wi-Fi SSID/IP, battery, and CPU temp every 1.5s
  - Shared JSON settings synced at /var/lib/nova/settings.json (5 themes + reduced_motion)
  - Unified InputManager: ArkOS4Clone SDL2 GameControllerDB first + raw joystick/hat/axis fallback
    (0.45 deadzone, 180ms delay / 65ms repeat) + keyboard + custom /var/lib/nova/input_map.json overrides
  - 4-step animated first-boot tutorial + live interactive "Test Controls" diagram (Onboarding & Settings)
  - Retro iPod Music Player home screen (Local MPD + librespot/Radio + Click-Wheel highlights)
  - Quick Overlay HUD on FN/SELECT (Battery, Wi-Fi IP, Brightness, Volume, Quick Switch, Power)
"""

from __future__ import annotations

import json
import math
import os
import shutil
import subprocess
import sys
import threading
import time
import traceback
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional, Set, Tuple

import pygame

try:
    from pygame._sdl2 import controller as sdl2_controller  # type: ignore[attr-defined]
except (ImportError, AttributeError, Exception):
    sdl2_controller = None

# ---------------------------------------------------------------------------
# Constants & Shared Config Paths
# ---------------------------------------------------------------------------

SCREEN_W = 720
SCREEN_H = 720
ACTIVE_FPS = 60
IDLE_FPS = 12
IDLE_TIMEOUT_SEC = 2.0

MODES = ("MUSIC", "ARCADE", "DESKTOP", "SETTINGS")

DEFAULT_SETTINGS_PATH = Path(
    os.environ.get("NOVA_DEFAULT_SETTINGS", "/opt/nova/config/default-settings.json")
)
SETTINGS_PATH = Path(os.environ.get("NOVA_SETTINGS_PATH", "/var/lib/nova/settings.json"))
INPUT_MAP_PATH = Path(os.environ.get("NOVA_INPUT_MAP_PATH", "/var/lib/nova/input_map.json"))
TUTORIAL_FLAG_PATH = Path(os.environ.get("NOVA_TUTORIAL_FLAG", "/var/lib/nova/tutorial_complete"))
SESSION_MANAGER_BIN = Path(
    os.environ.get("NOVA_SESSION_MANAGER", "/opt/nova/bin/nova-session-manager.sh")
)
SYSCTL_BIN = Path(os.environ.get("NOVA_SYSCTL_BIN", "/opt/nova/bin/nova-sysctl.sh"))
NOVA_VERSION_FILE = Path("/etc/nova/version")

GAMECONTROLLERDB_CANDIDATES = (
    "/usr/share/sdl2/gamecontrollerdb.txt",
    "/opt/inttools/gamecontrollerdb.txt",
    "/roms/ports/PortMaster/gamecontrollerdb.txt",
    "/roms2/ports/PortMaster/gamecontrollerdb.txt",
)

# Analog & repeat ergonomics
ANALOG_DEADZONE = 0.45
REPEAT_DELAY_SEC = 0.180
REPEAT_RATE_SEC = 0.065

# 5-Theme Engine matching core/theme/themeEngine.ts (pure-black #000000 AMOLED default)
THEME_PALETTES: Dict[str, Dict[str, Any]] = {
    "nova-classic": {
        "name": "NOVA Classic",
        "bg": (0, 0, 0),
        "bar": (10, 13, 19),
        "surface": (14, 18, 25),
        "surface_elev": (22, 28, 39),
        "border": (42, 52, 68),
        "border_strong": (56, 189, 248),
        "wheel_ring": (22, 26, 34),
        "wheel_center": (10, 13, 18),
        "text": (246, 248, 252),
        "text_sec": (162, 174, 194),
        "text_muted": (104, 116, 136),
        "accent": (56, 189, 248),
        "accent_dim": (18, 66, 94),
        "accent_text": (4, 10, 18),
        "secondary": (52, 211, 153),
        "danger": (248, 113, 113),
        "warn": (251, 191, 36),
        "border_w": 1,
        "radius": 14,
    },
    "retro-neon": {
        "name": "Retro Neon",
        "bg": (9, 5, 20),
        "bar": (16, 9, 36),
        "surface": (21, 13, 44),
        "surface_elev": (31, 19, 62),
        "border": (108, 62, 168),
        "border_strong": (34, 211, 238),
        "wheel_ring": (26, 15, 54),
        "wheel_center": (12, 7, 27),
        "text": (250, 245, 255),
        "text_sec": (222, 202, 252),
        "text_muted": (164, 142, 214),
        "accent": (34, 211, 238),
        "accent_dim": (30, 82, 102),
        "accent_text": (9, 5, 20),
        "secondary": (236, 72, 153),
        "danger": (251, 113, 133),
        "warn": (250, 204, 21),
        "border_w": 1,
        "radius": 14,
    },
    "cartoon": {
        "name": "Cartoon",
        "bg": (255, 248, 223),
        "bar": (255, 233, 163),
        "surface": (255, 255, 255),
        "surface_elev": (255, 241, 194),
        "border": (31, 36, 48),
        "border_strong": (255, 107, 74),
        "wheel_ring": (253, 232, 176),
        "wheel_center": (255, 255, 255),
        "text": (31, 36, 48),
        "text_sec": (56, 65, 86),
        "text_muted": (94, 104, 128),
        "accent": (255, 107, 74),
        "accent_dim": (255, 214, 204),
        "accent_text": (255, 255, 255),
        "secondary": (46, 196, 182),
        "danger": (225, 29, 72),
        "warn": (217, 119, 6),
        "border_w": 2,
        "radius": 18,
    },
    "pastel": {
        "name": "Pastel",
        "bg": (246, 245, 251),
        "bar": (236, 234, 248),
        "surface": (255, 255, 255),
        "surface_elev": (241, 239, 252),
        "border": (178, 182, 224),
        "border_strong": (109, 106, 214),
        "wheel_ring": (234, 232, 246),
        "wheel_center": (255, 255, 255),
        "text": (30, 36, 56),
        "text_sec": (64, 72, 98),
        "text_muted": (102, 110, 140),
        "accent": (109, 106, 214),
        "accent_dim": (224, 222, 248),
        "accent_text": (255, 255, 255),
        "secondary": (224, 122, 155),
        "danger": (225, 29, 72),
        "warn": (217, 119, 6),
        "border_w": 1,
        "radius": 16,
    },
    "minimal": {
        "name": "Minimal",
        "bg": (0, 0, 0),
        "bar": (14, 14, 14),
        "surface": (18, 18, 18),
        "surface_elev": (28, 28, 28),
        "border": (56, 56, 56),
        "border_strong": (245, 245, 245),
        "wheel_ring": (22, 22, 22),
        "wheel_center": (10, 10, 10),
        "text": (250, 250, 250),
        "text_sec": (196, 196, 196),
        "text_muted": (132, 132, 132),
        "accent": (245, 245, 245),
        "accent_dim": (54, 54, 54),
        "accent_text": (10, 10, 10),
        "secondary": (180, 180, 180),
        "danger": (239, 68, 68),
        "warn": (245, 158, 11),
        "border_w": 1,
        "radius": 8,
    },
}
THEME_ORDER = ("nova-classic", "retro-neon", "cartoon", "pastel", "minimal")

# Hardware-verified R36 Ultra raw JOYBUTTONDOWN fallback map
DEFAULT_RAW_BUTTON_MAP: Dict[int, str] = {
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
    10: "FN",
    11: "L3",
    12: "R3",
    13: "UP",
    14: "DOWN",
    15: "LEFT",
    16: "RIGHT",
}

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
    pygame.K_x: "X",
    pygame.K_y: "Y",
    pygame.K_q: "L1",
    pygame.K_LEFTBRACKET: "L1",
    pygame.K_e: "R1",
    pygame.K_RIGHTBRACKET: "R1",
    pygame.K_MINUS: "L2",
    pygame.K_PAGEDOWN: "L2",
    pygame.K_EQUALS: "R2",
    pygame.K_PAGEUP: "R2",
    pygame.K_m: "FN",
    pygame.K_TAB: "SELECT",
    pygame.K_F1: "START",
}

RADIO_STREAMS: List[Tuple[str, str, str]] = [
    ("SomaFM Groove Salad", "Ambient / Chillout", "https://ice1.somafm.com/groovesalad-128-mp3"),
    ("SomaFM DEF CON Radio", "Synth / Hacker Beats", "https://ice1.somafm.com/defcon-128-mp3"),
    ("SomaFM Space Station", "Ambient / Electronic", "https://ice1.somafm.com/spacestation-128-mp3"),
    ("Nightride FM", "Synthwave / Retrowave", "https://stream.nightride.fm/nightride.m4a"),
]

TESTABLE_BUTTONS = (
    "UP",
    "DOWN",
    "LEFT",
    "RIGHT",
    "A",
    "B",
    "X",
    "Y",
    "L1",
    "R1",
    "L2",
    "R2",
    "SELECT",
    "START",
    "FN",
)


# ---------------------------------------------------------------------------
# Thread-Safe State Models
# ---------------------------------------------------------------------------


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
    shuffle: bool = False
    librespot_active: bool = False
    mpd_connected: bool = False


@dataclass
class SystemTelemetry:
    battery_percent: Optional[int] = None
    battery_status: str = "Unknown"
    wifi_ssid: str = "Offline"
    wifi_ip: str = "None"
    cpu_temp_c: Optional[float] = None
    brightness_percent: int = 75
    audio_output: str = "ALSA SPK_HP"
    music: MusicStatus = field(default_factory=MusicStatus)


@dataclass
class MenuItem:
    label: str
    kind: str  # track | radio | action
    payload: str = ""
    subtitle: str = ""
    source_group: str = "local"  # local | streaming


# ---------------------------------------------------------------------------
# Subprocess & Settings Persistence Helpers
# ---------------------------------------------------------------------------


def run_cmd(cmd: List[str], timeout: float = 0.8) -> Tuple[int, str, str]:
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


def load_shared_settings() -> Dict[str, Any]:
    """Load shared NOVA OS settings from /var/lib/nova/settings.json seeded by default-settings.json."""
    defaults: Dict[str, Any] = {
        "schemaVersion": 1,
        "theme": {"themeId": "nova-classic", "reducedMotion": False},
        "display": {"brightnessPercent": 75},
        "audio": {"volumePercent": 75},
        "music": {"activeProvider": "local-only"},
    }
    if DEFAULT_SETTINGS_PATH.is_file():
        try:
            defaults = json.loads(DEFAULT_SETTINGS_PATH.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            pass

    if SETTINGS_PATH.is_file():
        try:
            loaded = json.loads(SETTINGS_PATH.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                for key, val in loaded.items():
                    if isinstance(val, dict) and isinstance(defaults.get(key), dict):
                        defaults[key].update(val)
                    else:
                        defaults[key] = val
        except (OSError, json.JSONDecodeError):
            pass
    return defaults


def save_shared_settings(settings: Dict[str, Any]) -> None:
    """Persist shared settings atomically to /var/lib/nova/settings.json."""
    try:
        SETTINGS_PATH.parent.mkdir(parents=True, exist_ok=True)
        tmp = SETTINGS_PATH.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(settings, indent=2) + "\n", encoding="utf-8")
        os.replace(tmp, SETTINGS_PATH)
    except OSError:
        pass


def get_hardware_volume() -> int:
    for control in ("Playback", "Master", "PCM"):
        rc, out, _ = run_cmd(["amixer", "get", control], timeout=0.45)
        if rc == 0 and "%" in out:
            for token in out.replace("[", " ").replace("]", " ").split():
                if token.endswith("%"):
                    try:
                        return max(0, min(100, int(token[:-1])))
                    except ValueError:
                        continue
    return 75


def adjust_hardware_volume(delta: int, current_hint: int = 75) -> int:
    current = current_hint if os.environ.get("NOVA_DRY_RUN") == "1" else get_hardware_volume()
    target = max(0, min(100, current + delta))
    if os.environ.get("NOVA_DRY_RUN") == "1":
        return target
    if SYSCTL_BIN.is_file():
        rc, _, _ = run_cmd([str(SYSCTL_BIN), "volume", str(target)], timeout=0.5)
        if rc == 0:
            return target
    for control in ("Playback", "Master", "PCM"):
        rc, _, _ = run_cmd(["amixer", "-q", "sset", control, f"{target}%"], timeout=0.5)
        if rc == 0:
            return target
    run_cmd(["mpc", "volume", str(target)], timeout=0.4)
    return target


def adjust_brightness(delta: int, current: int) -> int:
    target = max(10, min(100, current + delta))
    if os.environ.get("NOVA_DRY_RUN") == "1":
        return target
    if SYSCTL_BIN.is_file():
        run_cmd([str(SYSCTL_BIN), "brightness", str(target)], timeout=0.5)
    else:
        for bl_dir in sorted(Path("/sys/class/backlight").glob("*")):
            max_p = bl_dir / "max_brightness"
            cur_p = bl_dir / "brightness"
            if max_p.is_file() and cur_p.is_file():
                try:
                    max_val = max(1, int(max_p.read_text().strip()))
                    raw_val = max(1, int(round(max_val * target / 100.0)))
                    cur_p.write_text(str(raw_val), encoding="utf-8")
                    break
                except (OSError, ValueError):
                    continue
    return target


def read_battery_sysfs() -> Tuple[Optional[int], str]:
    root = Path("/sys/class/power_supply")
    if not root.is_dir():
        return None, "Unavailable"
    for ps in sorted(root.iterdir()):
        type_f = ps / "type"
        cap_f = ps / "capacity"
        if type_f.is_file() and cap_f.is_file():
            try:
                if type_f.read_text(encoding="utf-8").strip().lower() == "battery":
                    cap = max(0, min(100, int(cap_f.read_text(encoding="utf-8").strip())))
                    stat_f = ps / "status"
                    status = stat_f.read_text(encoding="utf-8").strip() if stat_f.is_file() else "Battery"
                    return cap, status
            except (OSError, ValueError):
                continue
    return None, "Unavailable"


def read_cpu_temp_c() -> Optional[float]:
    for tz in (
        Path("/sys/class/thermal/thermal_zone0/temp"),
        Path("/sys/class/thermal/thermal_zone1/temp"),
    ):
        if tz.is_file():
            try:
                raw = int(tz.read_text(encoding="utf-8").strip())
                return raw / 1000.0 if raw > 200 else float(raw)
            except (OSError, ValueError):
                continue
    return None


def query_mpd_and_librespot(prev_volume: int) -> MusicStatus:
    st = MusicStatus(volume=prev_volume)
    rc_ls, out_ls, _ = run_cmd(["systemctl", "is-active", "librespot.service"], timeout=0.45)
    st.librespot_active = rc_ls == 0 and out_ls == "active"

    rc, out, _ = run_cmd(["mpc", "status"], timeout=0.5)
    if rc != 0:
        if st.librespot_active:
            st.title = "Spotify Connect Ready"
            st.artist = "Cast to 'NOVA-R36Ultra'"
            st.source = "SPOTIFY CONNECT"
            st.state = "playing"
        return st

    st.mpd_connected = True
    lines = [ln.strip() for ln in out.splitlines() if ln.strip()]
    for ln in lines:
        if "random: on" in ln:
            st.shuffle = True

    if len(lines) >= 2 and lines[1].startswith("["):
        header = lines[0]
        if " - " in header:
            artist, title = header.split(" - ", 1)
            st.artist = artist.strip()
            st.title = title.strip()
        else:
            st.title = header
            st.artist = "Local /roms/music"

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

        rc_f, cur_file, _ = run_cmd(["mpc", "current", "-f", "%file%"], timeout=0.35)
        if rc_f == 0 and (cur_file.startswith("http://") or cur_file.startswith("https://")):
            st.source = "WEB RADIO"
            if st.duration_sec == 0:
                st.progress = 1.0
        else:
            st.source = "MPD LOCAL"
    elif st.librespot_active:
        st.title = "Spotify Connect Ready"
        st.artist = "Select 'NOVA-R36Ultra' in Spotify"
        st.source = "SPOTIFY CONNECT"
        st.state = "paused"
    else:
        st.title = "MPD Ready"
        st.artist = "Select a track or press X for Streaming"
        st.source = "MPD LOCAL"
        st.state = "stopped"
    return st


def load_music_items() -> List[MenuItem]:
    items: List[MenuItem] = []
    rc, out, _ = run_cmd(["mpc", "listall"], timeout=0.8)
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
                    source_group="local",
                )
            )
    else:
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
                                source_group="local",
                            )
                        )
                if items:
                    break

    items.append(
        MenuItem("Rescan /roms/music (MPD)", "action", "mpd_rescan", "Update local library", "local")
    )
    items.append(
        MenuItem(
            "Spotify Connect (librespot)",
            "action",
            "toggle_librespot",
            "Start / stop receiver",
            "streaming",
        )
    )
    for title, genre, url in RADIO_STREAMS:
        items.append(MenuItem(title, "radio", url, f"Radio · {genre}", "streaming"))
    return items


def collect_system_info(telemetry: SystemTelemetry, driver: str) -> List[str]:
    version = "NOVA OS 1.0.0"
    if NOVA_VERSION_FILE.is_file():
        for ln in NOVA_VERSION_FILE.read_text(encoding="utf-8", errors="ignore").splitlines():
            if ln.startswith("NOVA_VERSION="):
                version = f"NOVA OS {ln.split('=', 1)[1].strip()}"
                break

    _, kern, _ = run_cmd(["uname", "-r"], timeout=0.4)
    _, mem_out, _ = run_cmd(["free", "-m"], timeout=0.4)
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
            roms_summary = (
                f"{rom_dir}: {usage.free / (1024 ** 3):.1f} GiB free / {usage.total / (1024 ** 3):.1f} GiB"
            )
            break

    temp_str = f"{telemetry.cpu_temp_c:.1f} C" if telemetry.cpu_temp_c is not None else "Unavailable"
    batt_str = (
        f"{telemetry.battery_percent}% ({telemetry.battery_status})"
        if telemetry.battery_percent is not None
        else "Unavailable"
    )
    return [
        f"Firmware : {version}",
        "Hardware : R36 Ultra (GR36S-MB V1.4-2025-07-30 · RK3326)",
        f"Display  : 720x720 SDL2 ({driver}) · Dynamic 60/12 FPS",
        f"Kernel   : {kern or 'Linux ARM64'}",
        f"Memory   : {mem_summary}",
        f"Storage  : {roms_summary}",
        f"Battery  : {batt_str}  ·  CPU: {temp_str}",
        f"Network  : {telemetry.wifi_ssid} ({telemetry.wifi_ip})",
    ]


# ---------------------------------------------------------------------------
# Single Background Telemetry Daemon Thread (Zero Main-Thread Blocking)
# ---------------------------------------------------------------------------


class TelemetryWorker(threading.Thread):
    def __init__(self, initial_brightness: int = 75, initial_volume: int = 75) -> None:
        super().__init__(name="nova-telemetry-worker", daemon=True)
        self._lock = threading.Lock()
        self._stop_evt = threading.Event()
        self._wake_evt = threading.Event()
        self._snapshot = SystemTelemetry(
            brightness_percent=initial_brightness,
            music=MusicStatus(volume=initial_volume),
        )
        self._poll_counter = 0

    def trigger_refresh(self) -> None:
        self._wake_evt.set()

    def stop(self) -> None:
        self._stop_evt.set()
        self._wake_evt.set()

    def get_snapshot(self) -> SystemTelemetry:
        with self._lock:
            m = self._snapshot.music
            return SystemTelemetry(
                battery_percent=self._snapshot.battery_percent,
                battery_status=self._snapshot.battery_status,
                wifi_ssid=self._snapshot.wifi_ssid,
                wifi_ip=self._snapshot.wifi_ip,
                cpu_temp_c=self._snapshot.cpu_temp_c,
                brightness_percent=self._snapshot.brightness_percent,
                audio_output=self._snapshot.audio_output,
                music=MusicStatus(
                    title=m.title,
                    artist=m.artist,
                    source=m.source,
                    state=m.state,
                    elapsed_sec=m.elapsed_sec,
                    duration_sec=m.duration_sec,
                    progress=m.progress,
                    volume=m.volume,
                    shuffle=m.shuffle,
                    librespot_active=m.librespot_active,
                    mpd_connected=m.mpd_connected,
                ),
            )

    def update_local_volume(self, volume: int) -> None:
        with self._lock:
            self._snapshot.music.volume = volume

    def update_local_brightness(self, brightness: int) -> None:
        with self._lock:
            self._snapshot.brightness_percent = brightness

    def _poll_once(self) -> None:
        if os.environ.get("NOVA_DRY_RUN") == "1":
            return

        with self._lock:
            cur_vol = self._snapshot.music.volume

        music_st = query_mpd_and_librespot(cur_vol)
        batt_pct, batt_stat = read_battery_sysfs()
        cpu_temp = read_cpu_temp_c()

        # Poll Wi-Fi SSID/IP every other cycle (~3s) to minimize nmcli overhead on RK3326
        wifi_ssid: Optional[str] = None
        wifi_ip: Optional[str] = None
        if self._poll_counter % 2 == 0:
            rc_w, out_w, _ = run_cmd(["nmcli", "-t", "-f", "ACTIVE,SSID", "dev", "wifi"], timeout=0.6)
            if rc_w == 0 and out_w:
                active = [ln for ln in out_w.splitlines() if ln.startswith("yes:")]
                wifi_ssid = active[0].split(":", 1)[1] if active else "Not connected"
            else:
                wifi_ssid = "Offline"
            rc_ip, out_ip, _ = run_cmd(["hostname", "-I"], timeout=0.4)
            wifi_ip = out_ip.split()[0] if (rc_ip == 0 and out_ip) else "None"

            # Sync hardware volume lazily
            music_st.volume = get_hardware_volume()

        self._poll_counter += 1
        with self._lock:
            self._snapshot.music = music_st
            self._snapshot.battery_percent = batt_pct
            self._snapshot.battery_status = batt_stat
            self._snapshot.cpu_temp_c = cpu_temp
            if wifi_ssid is not None:
                self._snapshot.wifi_ssid = wifi_ssid
            if wifi_ip is not None:
                self._snapshot.wifi_ip = wifi_ip

    def run(self) -> None:
        while not self._stop_evt.is_set():
            try:
                self._poll_once()
            except Exception:
                pass
            self._wake_evt.wait(timeout=1.5)
            self._wake_evt.clear()


# ---------------------------------------------------------------------------
# Unified R36 Ultra InputManager (SDL2 GameControllerDB + Raw Fallback + Repeat)
# ---------------------------------------------------------------------------


class InputManager:
    """
    Unified controller & keyboard abstraction for R36 Ultra / ArkOS4Clone:
      1. Loads SDL_GAMECONTROLLERCONFIG & ArkOS4Clone/PortMaster gamecontrollerdb.txt
      2. Prefers pygame._sdl2.controller.Controller (normalized SDL2 mappings)
      3. Falls back cleanly to raw JOYBUTTONDOWN + JOYHATMOTION + JOYAXISMOTION
      4. Supports custom overrides persisted in /var/lib/nova/input_map.json
      5. Smooth 180ms initial delay / 65ms repeat rate for directional navigation
    """

    def __init__(self) -> None:
        self.raw_button_map: Dict[int, str] = dict(DEFAULT_RAW_BUTTON_MAP)
        self.controllers: List[Any] = []
        self.joysticks: List[pygame.joystick.Joystick] = []
        self.controller_instance_ids: Set[int] = set()
        self.held_actions: Set[str] = set()
        self.repeat_dir: Optional[str] = None
        self.repeat_next_ts: float = 0.0
        self.last_raw_button_index: Optional[int] = None
        self._load_overrides()

    def _load_overrides(self) -> None:
        if not INPUT_MAP_PATH.is_file():
            return
        try:
            data = json.loads(INPUT_MAP_PATH.read_text(encoding="utf-8"))
            if isinstance(data, dict) and isinstance(data.get("raw_buttons"), dict):
                for k, v in data["raw_buttons"].items():
                    self.raw_button_map[int(k)] = str(v)
        except (OSError, ValueError, json.JSONDecodeError):
            pass

    def save_overrides(self) -> bool:
        try:
            INPUT_MAP_PATH.parent.mkdir(parents=True, exist_ok=True)
            payload = {
                "device": "R36-ULTRA",
                "raw_buttons": {str(k): v for k, v in sorted(self.raw_button_map.items())},
                "saved_at": int(time.time()),
            }
            tmp = INPUT_MAP_PATH.with_suffix(".json.tmp")
            tmp.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
            os.replace(tmp, INPUT_MAP_PATH)
            return True
        except OSError:
            return False

    def init_devices(self) -> None:
        self.quit_devices()
        if not pygame.joystick.get_init():
            pygame.joystick.init()

        # Load ArkOS4Clone / PortMaster gamecontrollerdb.txt into SDL2 GameController subsystem
        if sdl2_controller is not None:
            try:
                sdl2_controller.init()
                env_cfg = os.environ.get("SDL_GAMECONTROLLERCONFIG", "")
                if env_cfg:
                    for line in env_cfg.splitlines():
                        line = line.strip()
                        if line and not line.startswith("#"):
                            try:
                                sdl2_controller.add_mapping(line)
                            except Exception:
                                pass
                for db_path in GAMECONTROLLERDB_CANDIDATES:
                    if os.path.isfile(db_path):
                        try:
                            sdl2_controller.add_mappings_from_file(db_path)
                        except Exception:
                            pass
            except Exception:
                pass

        for idx in range(pygame.joystick.get_count()):
            used_gc = False
            if sdl2_controller is not None:
                try:
                    if sdl2_controller.is_controller(idx):
                        ctrl = sdl2_controller.Controller(idx)
                        ctrl.init()
                        self.controllers.append(ctrl)
                        try:
                            self.controller_instance_ids.add(ctrl.id)
                        except Exception:
                            pass
                        used_gc = True
                except Exception:
                    used_gc = False

            if not used_gc:
                try:
                    js = pygame.joystick.Joystick(idx)
                    js.init()
                    self.joysticks.append(js)
                except pygame.error:
                    continue

    def quit_devices(self) -> None:
        for ctrl in self.controllers:
            try:
                ctrl.quit()
            except Exception:
                pass
        self.controllers.clear()
        self.joysticks.clear()
        self.controller_instance_ids.clear()
        self.held_actions.clear()
        self.repeat_dir = None
        if sdl2_controller is not None:
            try:
                if sdl2_controller.get_init():
                    sdl2_controller.quit()
            except Exception:
                pass
        if pygame.joystick.get_init():
            pygame.joystick.quit()

    def _map_sdl2_controller_button(self, btn: int) -> Optional[str]:
        # Standard SDL2 GameController button enum values
        sdl_map = {
            0: "B",  # SDL_CONTROLLER_BUTTON_A (Nintendo/R36 South vs East normalized below)
            1: "A",  # SDL_CONTROLLER_BUTTON_B
            2: "Y",  # SDL_CONTROLLER_BUTTON_X
            3: "X",  # SDL_CONTROLLER_BUTTON_Y
            4: "SELECT",
            5: "FN",
            6: "START",
            7: "L3",
            8: "R3",
            9: "L1",
            10: "R1",
            11: "UP",
            12: "DOWN",
            13: "LEFT",
            14: "RIGHT",
        }
        return sdl_map.get(btn)

    def _set_directional_hold(self, direction: Optional[str], now: float) -> Optional[str]:
        if direction is None:
            self.repeat_dir = None
            return None
        if direction != self.repeat_dir:
            self.repeat_dir = direction
            self.repeat_next_ts = now + REPEAT_DELAY_SEC
            return direction
        return None

    def process_events(self, events: List[pygame.event.Event], now: float) -> Tuple[List[str], bool]:
        """Returns (dispatched_actions, should_quit)."""
        actions: List[str] = []
        should_quit = False

        for ev in events:
            if ev.type == pygame.QUIT:
                should_quit = True
                continue

            # Keyboard bindings (CI & desktop testing)
            if ev.type == pygame.KEYDOWN:
                act = KEY_MAP.get(ev.key)
                if act:
                    self.held_actions.add(act)
                    if act in ("UP", "DOWN", "LEFT", "RIGHT"):
                        self.repeat_dir = act
                        self.repeat_next_ts = now + REPEAT_DELAY_SEC
                    actions.append(act)
            elif ev.type == pygame.KEYUP:
                act = KEY_MAP.get(ev.key)
                if act:
                    self.held_actions.discard(act)
                    if self.repeat_dir == act:
                        self.repeat_dir = None

            # SDL2 GameController events (preferred when mapped via gamecontrollerdb.txt)
            elif ev.type == getattr(pygame, "CONTROLLERBUTTONDOWN", -1):
                act = self._map_sdl2_controller_button(ev.button)
                if act:
                    self.held_actions.add(act)
                    if act in ("UP", "DOWN", "LEFT", "RIGHT"):
                        self.repeat_dir = act
                        self.repeat_next_ts = now + REPEAT_DELAY_SEC
                    actions.append(act)
            elif ev.type == getattr(pygame, "CONTROLLERBUTTONUP", -1):
                act = self._map_sdl2_controller_button(ev.button)
                if act:
                    self.held_actions.discard(act)
                    if self.repeat_dir == act:
                        self.repeat_dir = None
            elif ev.type == getattr(pygame, "CONTROLLERAXISMOTION", -1):
                val = ev.value / 32767.0
                if ev.axis == 1:  # Left stick Y
                    if val < -ANALOG_DEADZONE:
                        fired = self._set_directional_hold("UP", now)
                        if fired:
                            actions.append(fired)
                    elif val > ANALOG_DEADZONE:
                        fired = self._set_directional_hold("DOWN", now)
                        if fired:
                            actions.append(fired)
                    elif self.repeat_dir in ("UP", "DOWN"):
                        self.repeat_dir = None
                elif ev.axis == 0:  # Left stick X
                    if val < -ANALOG_DEADZONE:
                        fired = self._set_directional_hold("LEFT", now)
                        if fired:
                            actions.append(fired)
                    elif val > ANALOG_DEADZONE:
                        fired = self._set_directional_hold("RIGHT", now)
                        if fired:
                            actions.append(fired)
                    elif self.repeat_dir in ("LEFT", "RIGHT"):
                        self.repeat_dir = None
                elif ev.axis == 4 and val > 0.65:  # Left trigger
                    if "L2" not in self.held_actions:
                        self.held_actions.add("L2")
                        actions.append("L2")
                elif ev.axis == 4 and val <= 0.3:
                    self.held_actions.discard("L2")
                elif ev.axis == 5 and val > 0.65:  # Right trigger
                    if "R2" not in self.held_actions:
                        self.held_actions.add("R2")
                        actions.append("R2")
                elif ev.axis == 5 and val <= 0.3:
                    self.held_actions.discard("R2")

            # Raw joystick fallback (only when device not handled by GameController)
            elif ev.type == pygame.JOYBUTTONDOWN:
                inst = getattr(ev, "instance_id", -1)
                if inst in self.controller_instance_ids:
                    continue
                self.last_raw_button_index = ev.button
                act = self.raw_button_map.get(ev.button)
                if act:
                    self.held_actions.add(act)
                    if act in ("UP", "DOWN", "LEFT", "RIGHT"):
                        self.repeat_dir = act
                        self.repeat_next_ts = now + REPEAT_DELAY_SEC
                    actions.append(act)
            elif ev.type == pygame.JOYBUTTONUP:
                inst = getattr(ev, "instance_id", -1)
                if inst in self.controller_instance_ids:
                    continue
                act = self.raw_button_map.get(ev.button)
                if act:
                    self.held_actions.discard(act)
                    if self.repeat_dir == act:
                        self.repeat_dir = None
            elif ev.type == pygame.JOYHATMOTION:
                inst = getattr(ev, "instance_id", -1)
                if inst in self.controller_instance_ids:
                    continue
                hx, hy = ev.value
                direction: Optional[str] = None
                if hy > 0:
                    direction = "UP"
                elif hy < 0:
                    direction = "DOWN"
                elif hx < 0:
                    direction = "LEFT"
                elif hx > 0:
                    direction = "RIGHT"
                fired = self._set_directional_hold(direction, now)
                if fired:
                    actions.append(fired)
            elif ev.type == pygame.JOYAXISMOTION:
                inst = getattr(ev, "instance_id", -1)
                if inst in self.controller_instance_ids:
                    continue
                if ev.axis == 1:
                    if ev.value < -ANALOG_DEADZONE:
                        fired = self._set_directional_hold("UP", now)
                        if fired:
                            actions.append(fired)
                    elif ev.value > ANALOG_DEADZONE:
                        fired = self._set_directional_hold("DOWN", now)
                        if fired:
                            actions.append(fired)
                    elif self.repeat_dir in ("UP", "DOWN"):
                        self.repeat_dir = None
                elif ev.axis == 0:
                    if ev.value < -ANALOG_DEADZONE:
                        fired = self._set_directional_hold("LEFT", now)
                        if fired:
                            actions.append(fired)
                    elif ev.value > ANALOG_DEADZONE:
                        fired = self._set_directional_hold("RIGHT", now)
                        if fired:
                            actions.append(fired)
                    elif self.repeat_dir in ("LEFT", "RIGHT"):
                        self.repeat_dir = None

            elif ev.type in (
                getattr(pygame, "JOYDEVICEADDED", -1),
                getattr(pygame, "JOYDEVICEREMOVED", -1),
            ):
                self.init_devices()

        # Directional auto-repeat (180ms delay, 65ms rate)
        if self.repeat_dir is not None and now >= self.repeat_next_ts:
            actions.append(self.repeat_dir)
            self.repeat_next_ts = now + REPEAT_RATE_SEC

        # Emergency SELECT + START chord
        if "SELECT" in self.held_actions and "START" in self.held_actions:
            actions.append("COMBO_HOME")

        return actions, should_quit


# ---------------------------------------------------------------------------
# Bulletproof RK3326 Console Display Probe
# ---------------------------------------------------------------------------


def probe_drm_device_indices() -> List[int]:
    indices: List[int] = []
    for idx in (0, 1):
        if os.path.exists(f"/dev/dri/card{idx}"):
            indices.append(idx)
    return indices


def is_pygame2() -> bool:
    """Return True on Pygame 2.x (SDL2) and False on Pygame 1.9.x (SDL 1.2, e.g. Ubuntu Eoan)."""
    ver = getattr(pygame, "vernum", None)
    if isinstance(ver, tuple) and len(ver) >= 1:
        try:
            return int(ver[0]) >= 2
        except (TypeError, ValueError):
            pass
    ver_str = str(getattr(pygame, "__version__", "1.9.4"))
    return ver_str.startswith("2.") or ver_str.startswith("3.")


def draw_rounded_rect(
    surface: pygame.Surface,
    color: Tuple[int, ...],
    rect: Any,
    radius: int = 0,
    width: int = 0,
) -> None:
    """
    Pygame 1.9.4 (SDL 1.2) + Pygame 2.x (SDL2) compatible rounded rectangle primitive.
    Strictly uses positional arguments on pygame.draw.* so it never raises TypeError
    on python3-pygame 1.9.4.post1+dfsg-3 (Ubuntu 19.10 ARM64).
    """
    r = rect if isinstance(rect, pygame.Rect) else pygame.Rect(rect)
    if r.width <= 0 or r.height <= 0:
        return
    rad = max(0, min(int(radius), r.width // 2, r.height // 2))
    w = max(0, int(width))

    if rad <= 1:
        pygame.draw.rect(surface, color, r, w)
        return

    if w == 0:
        # Filled rounded rectangle: two overlapping inner rects + four corner circles
        inner_h = r.height - rad * 2
        inner_w = r.width - rad * 2
        if inner_h > 0:
            pygame.draw.rect(surface, color, pygame.Rect(r.left, r.top + rad, r.width, inner_h), 0)
        if inner_w > 0:
            pygame.draw.rect(surface, color, pygame.Rect(r.left + rad, r.top, inner_w, r.height), 0)
        cx_l = r.left + rad
        cx_r = r.right - rad - 1
        cy_t = r.top + rad
        cy_b = r.bottom - rad - 1
        pygame.draw.circle(surface, color, (cx_l, cy_t), rad, 0)
        pygame.draw.circle(surface, color, (cx_r, cy_t), rad, 0)
        pygame.draw.circle(surface, color, (cx_l, cy_b), rad, 0)
        pygame.draw.circle(surface, color, (cx_r, cy_b), rad, 0)
        return

    # Outlined rounded rectangle: 4 straight segments + 4 quarter-circle arcs (positional args only)
    d = rad * 2
    pygame.draw.line(surface, color, (r.left + rad, r.top), (r.right - rad - 1, r.top), w)
    pygame.draw.line(surface, color, (r.left + rad, r.bottom - 1), (r.right - rad - 1, r.bottom - 1), w)
    pygame.draw.line(surface, color, (r.left, r.top + rad), (r.left, r.bottom - rad - 1), w)
    pygame.draw.line(surface, color, (r.right - 1, r.top + rad), (r.right - 1, r.bottom - rad - 1), w)

    pygame.draw.arc(surface, color, pygame.Rect(r.left, r.top, d, d), math.pi * 0.5, math.pi, w)
    pygame.draw.arc(surface, color, pygame.Rect(r.right - d, r.top, d, d), 0.0, math.pi * 0.5, w)
    pygame.draw.arc(surface, color, pygame.Rect(r.left, r.bottom - d, d, d), math.pi, math.pi * 1.5, w)
    pygame.draw.arc(surface, color, pygame.Rect(r.right - d, r.bottom - d, d, d), math.pi * 1.5, math.pi * 2.0, w)


def get_video_driver_candidates(
    pygame2: Optional[bool] = None,
    explicit_driver: Optional[str] = None,
    has_display_env: Optional[bool] = None,
    allow_dummy: bool = False,
    drm_nodes: Optional[List[int]] = None,
) -> List[Tuple[str, Optional[int]]]:
    """
    Build ordered SDL video driver probe list:
      - Headless CI: dummy/offscreen directly when explicitly set with allow_dummy
      - Pygame 1.9.4 (SDL 1.2): fbcon (SDL_FBDEV=/dev/fb0) -> directfb -> x11
      - Pygame 2.x (SDL2): kmsdrm (/dev/dri/card0, card1) -> fbcon -> x11
    """
    use_pg2 = is_pygame2() if pygame2 is None else pygame2
    exp = os.environ.get("SDL_VIDEODRIVER") if explicit_driver is None else explicit_driver
    has_x11 = bool(os.environ.get("DISPLAY")) if has_display_env is None else has_display_env

    candidates: List[Tuple[str, Optional[int]]] = []
    if exp in ("dummy", "offscreen") and allow_dummy:
        candidates.append((exp, None))
        return candidates

    if exp and exp not in ("dummy", "offscreen"):
        candidates.append((exp, None))

    if use_pg2:
        nodes = probe_drm_device_indices() if drm_nodes is None else drm_nodes
        for drm_idx in nodes:
            candidates.append(("kmsdrm", drm_idx))
        if not nodes:
            candidates.append(("kmsdrm", 0))
        candidates.append(("fbcon", None))
    else:
        # SDL 1.2 (python3-pygame 1.9.4 on Ubuntu Eoan ARM64)
        candidates.append(("fbcon", None))
        candidates.append(("directfb", None))

    if has_x11:
        candidates.append(("x11", None))
    if allow_dummy:
        candidates.append(("dummy", None))

    # Deduplicate preserving order
    seen: Set[Tuple[str, Optional[int]]] = set()
    ordered: List[Tuple[str, Optional[int]]] = []
    for item in candidates:
        if item not in seen:
            seen.add(item)
            ordered.append(item)
    return ordered


def init_bulletproof_display() -> Tuple[pygame.Surface, str]:
    """
    Probe display drivers cleanly for BOTH SDL 1.2 (Pygame 1.9.4) and SDL2 (Pygame 2.x):
      - Pygame 1.9.4 (SDL 1.2): fbcon (SDL_FBDEV=/dev/fb0) -> directfb -> x11
      - Pygame 2.x (SDL2): kmsdrm (/dev/dri/card0, card1) -> fbcon -> x11
    Never silently runs on 'offscreen' or 'dummy' on real hardware unless explicitly opted in.
    """
    os.environ.setdefault("SDL_VIDEO_ALLOW_SCREENSAVER", "0")
    use_pg2 = is_pygame2()
    if not use_pg2:
        os.environ.setdefault("SDL_FBDEV", "/dev/fb0")
        os.environ.setdefault("SDL_NOMOUSE", "1")

    allow_dummy = os.environ.get("NOVA_ALLOW_DUMMY") == "1" or os.environ.get("SDL_VIDEODRIVER") in (
        "dummy",
        "offscreen",
    )
    candidates = get_video_driver_candidates(pygame2=use_pg2, allow_dummy=allow_dummy)

    last_err: Optional[Exception] = None
    for driver, drm_idx in candidates:
        try:
            if pygame.display.get_init():
                pygame.display.quit()
            os.environ["SDL_VIDEODRIVER"] = driver
            if driver == "fbcon":
                os.environ.setdefault("SDL_FBDEV", "/dev/fb0")
                os.environ.setdefault("SDL_NOMOUSE", "1")
            if drm_idx is not None:
                os.environ["SDL_HINT_KMSDRM_DEVICE_INDEX"] = str(drm_idx)
            else:
                os.environ.pop("SDL_HINT_KMSDRM_DEVICE_INDEX", None)

            pygame.display.init()
            active_driver = pygame.display.get_driver()
            if active_driver in ("offscreen", "dummy") and not allow_dummy:
                pygame.display.quit()
                continue

            flags = 0 if (os.environ.get("NOVA_WINDOWED") == "1" or driver in ("x11", "dummy")) else pygame.FULLSCREEN
            try:
                surf = pygame.display.set_mode((SCREEN_W, SCREEN_H), flags)
            except pygame.error:
                surf = pygame.display.set_mode((SCREEN_W, SCREEN_H))
            pygame.display.set_caption("NOVA OS v1.0.0 — R36 Ultra")
            try:
                pygame.mouse.set_visible(False)
            except Exception:
                pass
            return surf, active_driver
        except Exception as exc:
            last_err = exc
            continue

    tried = "/".join(d for d, _ in candidates)
    raise RuntimeError(
        f"NOVA OS failed to initialize a real hardware display (pygame={'2.x' if use_pg2 else '1.9.x'}; tried {tried}; last error: {last_err})"
    )


# ---------------------------------------------------------------------------
# Main NOVA OS v1.0.0 Shell Application
# ---------------------------------------------------------------------------


class NovaShell:
    def __init__(self) -> None:
        self.running = True
        self.display_surface: Optional[pygame.Surface] = None
        self.canvas: Optional[pygame.Surface] = None
        self.active_driver = "uninitialized"
        self.clock = pygame.time.Clock()

        # Shared settings (synced with /var/lib/nova/settings.json)
        self.settings = load_shared_settings()
        theme_cfg = self.settings.get("theme", {}) if isinstance(self.settings.get("theme"), dict) else {}
        saved_theme = str(theme_cfg.get("themeId", "nova-classic"))
        self.theme_id = saved_theme if saved_theme in THEME_PALETTES else "nova-classic"
        self.reduced_motion = bool(theme_cfg.get("reducedMotion", False))

        display_cfg = self.settings.get("display", {}) if isinstance(self.settings.get("display"), dict) else {}
        audio_cfg = self.settings.get("audio", {}) if isinstance(self.settings.get("audio"), dict) else {}
        init_bright = int(display_cfg.get("brightnessPercent", 75))
        init_vol = int(audio_cfg.get("volumePercent", 75))

        # Input & background telemetry
        self.input_mgr = InputManager()
        self.telemetry = TelemetryWorker(initial_brightness=init_bright, initial_volume=init_vol)

        # Static layer & font caches (rebuilt only when theme changes)
        self.fonts: Dict[str, pygame.font.Font] = {}
        self.layer_cache: Dict[str, pygame.Surface] = {}
        self._cached_theme_id: str = ""

        # Navigation & mode transitions
        self.mode_index = 0  # Default Home Screen: MUSIC
        self.slide_offset_x = 0.0
        self.last_interaction_ts = time.monotonic()

        # 4-step animated first-boot tutorial (Step 4 = live Test Controls)
        self.show_tutorial = not TUTORIAL_FLAG_PATH.is_file()
        self.tutorial_step = 0
        self.tutorial_total_steps = 4
        self.tested_buttons: Set[str] = set()
        self.last_button_press_ts: Dict[str, float] = {}

        # Music Player state
        self.all_music_items: List[MenuItem] = load_music_items()
        self.music_source_filter = "all"  # all | local | streaming
        self.music_full_now_playing = False
        self.music_cursor = 0
        self.music_scroll = 0
        self.vinyl_angle = 0.0
        self.wheel_flash: Dict[str, float] = {}

        # Quick Overlay HUD (FN / SELECT)
        self.quick_hud_open = False
        self.quick_hud_cursor = 0

        # Settings screen state
        self.settings_items: List[Tuple[str, str, str]] = [
            ("Visual Theme", "theme", "Cycle 5 themes (persisted to settings.json)"),
            ("Reduced Motion", "motion", "Toggle 0ms instant transitions & low-GPU mode"),
            ("Test Controls", "controls", "Live R36 Ultra gamepad button verifier & save map"),
            ("Replay First-Boot Tutorial", "tutorial", "Launch the 4-step 60 FPS onboarding walkthrough"),
            ("System & Network Info", "sysinfo", "Hardware, DRM driver, battery, Wi-Fi IP & storage"),
            ("Reboot R36 Ultra", "reboot", "Sync filesystems and cleanly restart hardware"),
            ("Power Off Safely", "poweroff", "Sync filesystems and power down R36 Ultra"),
        ]
        self.settings_cursor = 0
        self.settings_modal_title: Optional[str] = None
        self.settings_modal_lines: List[str] = []
        self.controls_tester_open = False
        self.pending_power_action: Optional[str] = None

        # Toast / Volume HUD
        self.toast_text: str = ""
        self.toast_until: float = 0.0

    @property
    def pal(self) -> Dict[str, Any]:
        return THEME_PALETTES[self.theme_id]

    def _filtered_music_items(self) -> List[MenuItem]:
        if self.music_source_filter == "all":
            return self.all_music_items
        return [it for it in self.all_music_items if it.source_group == self.music_source_filter]

    # -- Display, Font & Static Layer Cache Lifecycle -----------------------

    def init_display(self) -> None:
        if not pygame.get_init():
            pygame.init()
        self.display_surface, self.active_driver = init_bulletproof_display()
        self.canvas = pygame.Surface((SCREEN_W, SCREEN_H)).convert()
        if not pygame.font.get_init():
            pygame.font.init()
        self._init_fonts()
        self._rebuild_static_layers()
        self.input_mgr.init_devices()

    def suspend_display(self) -> None:
        """Cleanly release DRM/KMSDRM/fbcon & input devices before launching Arcade or Desktop."""
        self.input_mgr.quit_devices()
        self.layer_cache.clear()
        self._cached_theme_id = ""
        if pygame.display.get_init():
            pygame.display.quit()
        self.display_surface = None
        self.canvas = None

    def _init_fonts(self) -> None:
        def load_font(size: int, bold: bool = False, mono: bool = False) -> pygame.font.Font:
            candidates = (
                ["DejaVu Sans Mono", "Liberation Mono", "monospace"]
                if mono
                else ["DejaVu Sans", "Liberation Sans", "sans-serif"]
            )
            for name in candidates:
                try:
                    matched = pygame.font.match_font(name, bold=bold)
                    if matched:
                        return pygame.font.Font(matched, size)
                except Exception:
                    continue
            return pygame.font.Font(None, size + 2)

        self.fonts = {
            "xl": load_font(34, bold=True),
            "lg": load_font(23, bold=True),
            "md": load_font(18, bold=True),
            "body": load_font(16, bold=False),
            "sm": load_font(14, bold=False),
            "xs": load_font(12, bold=True, mono=True),
            "mono": load_font(14, bold=False, mono=True),
            "mono_bold": load_font(14, bold=True, mono=True),
        }

    def _rebuild_static_layers(self) -> None:
        """Pre-render static theme geometry into offscreen surfaces (.convert/.convert_alpha)."""
        p = self.pal
        self.layer_cache.clear()
        self._cached_theme_id = self.theme_id

        # 1. Pre-rendered Top Bar background
        bar_s = pygame.Surface((SCREEN_W, 54)).convert()
        bar_s.fill(p["bar"])
        pygame.draw.line(bar_s, p["border"], (0, 53), (SCREEN_W, 53), p["border_w"])
        self.layer_cache["top_bar"] = bar_s

        # 2. Pre-rendered Music Upper Display Card
        card_s = pygame.Surface((SCREEN_W - 48, 294), pygame.SRCALPHA).convert_alpha()
        draw_rounded_rect(card_s, p["surface"], (0, 0, SCREEN_W - 48, 294), p["radius"], 0)
        draw_rounded_rect(card_s, p["border_strong"], (0, 0, SCREEN_W - 48, 294), p["radius"], max(1, p["border_w"]))
        self.layer_cache["music_card"] = card_s

        # 3. Pre-rendered Authentic iPod Click-Wheel Base (outer ring + subtle radial bevel)
        wheel_d = 284
        wheel_s = pygame.Surface((wheel_d, wheel_d), pygame.SRCALPHA).convert_alpha()
        c = wheel_d // 2
        pygame.draw.circle(wheel_s, p["wheel_ring"], (c, c), 138)
        pygame.draw.circle(wheel_s, p["border"], (c, c), 138, max(2, p["border_w"]))
        pygame.draw.circle(wheel_s, p["border"], (c, c), 126, 1)
        pygame.draw.circle(wheel_s, p["wheel_center"], (c, c), 52)
        pygame.draw.circle(wheel_s, p["border"], (c, c), 52, max(2, p["border_w"]))
        self.layer_cache["click_wheel"] = wheel_s

        # 4. Pre-rendered Modal Scrim
        scrim = pygame.Surface((SCREEN_W, SCREEN_H), pygame.SRCALPHA).convert_alpha()
        scrim.fill((0, 0, 0, 205))
        self.layer_cache["scrim"] = scrim

    def _persist_theme_and_prefs(self) -> None:
        self.settings.setdefault("theme", {})
        self.settings["theme"]["themeId"] = self.theme_id
        self.settings["theme"]["reducedMotion"] = self.reduced_motion
        snap = self.telemetry.get_snapshot()
        self.settings.setdefault("display", {})["brightnessPercent"] = snap.brightness_percent
        self.settings.setdefault("audio", {})["volumePercent"] = snap.music.volume
        save_shared_settings(self.settings)

    def show_toast(self, message: str, duration: float = 1.8) -> None:
        self.toast_text = message
        self.toast_until = time.monotonic() + duration

    def flash_wheel(self, key: str, duration: float = 0.22) -> None:
        self.wheel_flash[key] = time.monotonic() + duration

    # -- Environment Switching (L1 / R1) ------------------------------------

    def launch_external_environment(self, env_name: str) -> None:
        handoff_target = "arcade-foreground" if env_name == "ARCADE" else "desktop"
        # When launched inside bare Xorg fallback wrapper, exit cleanly so Xorg releases vt1/DRM first
        if os.environ.get("NOVA_X11_FALLBACK") == "1" and os.environ.get("NOVA_DRY_RUN") != "1":
            state_dir = Path(os.environ.get("NOVA_STATE_DIR", "/run/nova"))
            try:
                state_dir.mkdir(parents=True, exist_ok=True)
                (state_dir / "pending_handoff").write_text(handoff_target + "\n", encoding="utf-8")
            except OSError:
                pass
            self.running = False
            return

        self.suspend_display()
        if env_name == "ARCADE":
            cmd = (
                [str(SESSION_MANAGER_BIN), "arcade-foreground"]
                if SESSION_MANAGER_BIN.is_file()
                else ["su", "-", "ark", "-c", "/usr/bin/emulationstation.sh"]
            )
        else:
            cmd = (
                [str(SESSION_MANAGER_BIN), "desktop"]
                if SESSION_MANAGER_BIN.is_file()
                else ["/opt/nova/bin/nova-desktop-launch.sh"]
            )

        if os.environ.get("NOVA_DRY_RUN") != "1":
            try:
                subprocess.run(cmd, check=False)
            except OSError:
                pass

        time.sleep(0.2)
        self.init_display()
        self.mode_index = 0
        self.all_music_items = load_music_items()
        self.telemetry.trigger_refresh()
        self.show_toast(f"Returned from {env_name} -> MUSIC")

    def cycle_mode(self, delta: int) -> None:
        self.settings_modal_title = None
        self.controls_tester_open = False
        self.pending_power_action = None
        self.quick_hud_open = False
        self.mode_index = (self.mode_index + delta) % len(MODES)
        if not self.reduced_motion:
            self.slide_offset_x = 84.0 * (1 if delta > 0 else -1)
        target = MODES[self.mode_index]
        if target in ("ARCADE", "DESKTOP"):
            self.launch_external_environment(target)
        elif target == "MUSIC":
            if SESSION_MANAGER_BIN.is_file() and os.environ.get("NOVA_DRY_RUN") != "1":
                run_cmd([str(SESSION_MANAGER_BIN), "music"], timeout=0.5)
            self.all_music_items = load_music_items()
            self.telemetry.trigger_refresh()
        elif target == "SETTINGS":
            if SESSION_MANAGER_BIN.is_file() and os.environ.get("NOVA_DRY_RUN") != "1":
                run_cmd([str(SESSION_MANAGER_BIN), "settings"], timeout=0.5)

    # -- Unified Action Dispatch --------------------------------------------

    def handle_action(self, action: str, now: float) -> None:
        self.last_interaction_ts = now
        if action in TESTABLE_BUTTONS:
            self.last_button_press_ts[action] = now

        # Emergency SELECT + START chord: return cleanly to Music Home
        if action == "COMBO_HOME":
            self.quick_hud_open = False
            self.controls_tester_open = False
            self.settings_modal_title = None
            self.pending_power_action = None
            self.mode_index = 0
            self.show_toast("NOVA Home -> MUSIC")
            return

        # Live Control Tester captures all buttons cleanly
        if self.controls_tester_open or (self.show_tutorial and self.tutorial_step == 3):
            if action in TESTABLE_BUTTONS:
                self.tested_buttons.add(action)
            if self.controls_tester_open:
                if action == "START":
                    saved = self.input_mgr.save_overrides()
                    self.show_toast(
                        "Saved /var/lib/nova/input_map.json" if saved else "Could not write input_map.json",
                        2.0,
                    )
                    self.controls_tester_open = False
                    return
                if action == "FN":
                    self.controls_tester_open = False
                    return
                return

        # Global Hardware ALSA Volume (L2 / R2)
        if action == "L2":
            snap = self.telemetry.get_snapshot()
            vol = adjust_hardware_volume(-5, snap.music.volume)
            self.telemetry.update_local_volume(vol)
            self.show_toast(f"Volume: {vol}%", 1.3)
            return
        if action == "R2":
            snap = self.telemetry.get_snapshot()
            vol = adjust_hardware_volume(5, snap.music.volume)
            self.telemetry.update_local_volume(vol)
            self.show_toast(f"Volume: {vol}%", 1.3)
            return

        if self.show_tutorial:
            self._handle_tutorial_action(action)
            return

        # FN or SELECT toggles Quick Overlay HUD
        if action in ("FN", "SELECT"):
            self.quick_hud_open = not self.quick_hud_open
            self.quick_hud_cursor = 0
            return

        if self.quick_hud_open:
            self._handle_quick_hud_action(action)
            return

        # Instant L1 / R1 Environment Switching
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
        self.show_toast("NOVA OS Ready — Music Home")

    def _handle_tutorial_action(self, action: str) -> None:
        if self.tutorial_step == 3:
            # Step 4 is interactive "Test Controls": START finishes, SELECT saves map, L1 goes back
            if action == "START":
                self._complete_tutorial()
            elif action == "L1":
                self.tutorial_step = 2
            elif action == "SELECT":
                self.input_mgr.save_overrides()
                self.show_toast("Input map saved to /var/lib/nova/input_map.json", 1.8)
            return

        if action in ("A", "RIGHT", "R1", "START"):
            self.tutorial_step = min(self.tutorial_total_steps - 1, self.tutorial_step + 1)
        elif action in ("LEFT", "L1"):
            self.tutorial_step = max(0, self.tutorial_step - 1)
        elif action == "B":
            if self.tutorial_step > 0:
                self.tutorial_step -= 1
            else:
                self._complete_tutorial()

    def _handle_quick_hud_action(self, action: str) -> None:
        hud_rows = 6
        if action == "B":
            self.quick_hud_open = False
            return
        if action == "UP":
            self.quick_hud_cursor = (self.quick_hud_cursor - 1) % hud_rows
            return
        if action == "DOWN":
            self.quick_hud_cursor = (self.quick_hud_cursor + 1) % hud_rows
            return

        snap = self.telemetry.get_snapshot()
        if self.quick_hud_cursor == 0 and action in ("LEFT", "RIGHT"):
            delta = 5 if action == "RIGHT" else -5
            new_bl = adjust_brightness(delta, snap.brightness_percent)
            self.telemetry.update_local_brightness(new_bl)
            self._persist_theme_and_prefs()
            self.show_toast(f"Brightness: {new_bl}%", 1.2)
        elif self.quick_hud_cursor == 1 and action in ("LEFT", "RIGHT"):
            delta = 5 if action == "RIGHT" else -5
            new_vol = adjust_hardware_volume(delta, snap.music.volume)
            self.telemetry.update_local_volume(new_vol)
            self._persist_theme_and_prefs()
            self.show_toast(f"Volume: {new_vol}%", 1.2)
        elif action == "A":
            if self.quick_hud_cursor == 2:
                self.quick_hud_open = False
                self.launch_external_environment("ARCADE")
            elif self.quick_hud_cursor == 3:
                self.quick_hud_open = False
                self.launch_external_environment("DESKTOP")
            elif self.quick_hud_cursor == 4:
                self.quick_hud_open = False
                self.mode_index = 3
            elif self.quick_hud_cursor == 5:
                self.show_toast("Syncing & shutting down...", 2.0)
                if os.environ.get("NOVA_DRY_RUN") != "1":
                    run_cmd(["sync"], timeout=2.0)
                    run_cmd(["systemctl", "poweroff"], timeout=2.0)
                self.running = False

    def _handle_music_action(self, action: str) -> None:
        if action == "X":
            order = ("all", "local", "streaming")
            self.music_source_filter = order[(order.index(self.music_source_filter) + 1) % len(order)]
            self.music_cursor = 0
            self.music_scroll = 0
            self.show_toast(f"Music Source: {self.music_source_filter.upper()}", 1.4)
            return

        if action == "Y":
            self.music_full_now_playing = not self.music_full_now_playing
            if os.environ.get("NOVA_DRY_RUN") != "1":
                run_cmd(["mpc", "random"], timeout=0.45)
                self.telemetry.trigger_refresh()
            self.show_toast(
                "Now Playing Focus + Shuffle toggled" if self.music_full_now_playing else "Split iPod Browser",
                1.4,
            )
            return

        items = self._filtered_music_items()
        if not items:
            return
        visible_rows = 7
        self.music_cursor = min(self.music_cursor, len(items) - 1)

        if action == "UP":
            self.music_cursor = (self.music_cursor - 1) % len(items)
            self.flash_wheel("MENU")
        elif action == "DOWN":
            self.music_cursor = (self.music_cursor + 1) % len(items)
            self.flash_wheel("PLAY")
        elif action == "LEFT":
            self.flash_wheel("PREV")
            run_cmd(["mpc", "prev"], timeout=0.5)
            self.telemetry.trigger_refresh()
            self.show_toast("Previous Track", 1.1)
        elif action == "RIGHT":
            self.flash_wheel("NEXT")
            run_cmd(["mpc", "next"], timeout=0.5)
            self.telemetry.trigger_refresh()
            self.show_toast("Next Track", 1.1)
        elif action == "B":
            self.flash_wheel("PLAY")
            run_cmd(["mpc", "toggle"], timeout=0.5)
            self.telemetry.trigger_refresh()
            self.show_toast("Play / Pause", 1.1)
        elif action == "A":
            self.flash_wheel("SELECT")
            item = items[self.music_cursor]
            if item.kind in ("track", "radio"):
                run_cmd(["mpc", "clear"], timeout=0.5)
                run_cmd(["mpc", "add", item.payload], timeout=0.5)
                run_cmd(["mpc", "play"], timeout=0.5)
                self.telemetry.trigger_refresh()
                prefix = "Radio" if item.kind == "radio" else "Playing"
                self.show_toast(f"{prefix}: {item.label}", 1.5)
            elif item.kind == "action":
                if item.payload == "mpd_rescan":
                    run_cmd(["mpc", "update"], timeout=0.7)
                    self.all_music_items = load_music_items()
                    self.show_toast("Rescanning /roms/music...", 1.6)
                elif item.payload == "toggle_librespot":
                    snap = self.telemetry.get_snapshot()
                    verb = "stop" if snap.music.librespot_active else "start"
                    run_cmd(["systemctl", verb, "librespot.service"], timeout=0.9)
                    self.telemetry.trigger_refresh()
                    self.show_toast(f"Spotify Connect {verb}ped", 1.6)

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
        elif action in ("A", "LEFT", "RIGHT"):
            _, key, _ = self.settings_items[self.settings_cursor]
            if key == "theme":
                delta = -1 if action == "LEFT" else 1
                idx = (THEME_ORDER.index(self.theme_id) + delta) % len(THEME_ORDER)
                self.theme_id = THEME_ORDER[idx]
                self._rebuild_static_layers()
                self._persist_theme_and_prefs()
                self.show_toast(f"Theme: {self.pal['name']}", 1.5)
            elif key == "motion":
                self.reduced_motion = not self.reduced_motion
                self._persist_theme_and_prefs()
                self.show_toast(
                    "Reduced Motion: ON" if self.reduced_motion else "Reduced Motion: OFF", 1.5
                )
            elif action == "A":
                if key == "controls":
                    self.controls_tester_open = True
                elif key == "tutorial":
                    self.tutorial_step = 0
                    self.show_tutorial = True
                elif key == "sysinfo":
                    snap = self.telemetry.get_snapshot()
                    self.settings_modal_title = "R36 Ultra System & Network Info"
                    self.settings_modal_lines = collect_system_info(snap, self.active_driver)
                elif key in ("reboot", "poweroff"):
                    if self.pending_power_action == key:
                        self.show_toast("Syncing filesystems...", 2.0)
                        if os.environ.get("NOVA_DRY_RUN") != "1":
                            run_cmd(["sync"], timeout=2.0)
                            run_cmd(["systemctl", key], timeout=2.0)
                        self.running = False
                    else:
                        self.pending_power_action = key
                        verb = "Reboot" if key == "reboot" else "Power Off"
                        self.show_toast(f"Press A again to confirm {verb}", 3.0)

    # -- Dynamic FPS Budget Calculation (60 FPS active / 12 FPS idle) -------

    def compute_target_fps(self, now: float, snap: SystemTelemetry) -> int:
        if self.reduced_motion:
            return 30 if (now - self.last_interaction_ts) < IDLE_TIMEOUT_SEC else IDLE_FPS
        animating = (
            self.show_tutorial
            or abs(self.slide_offset_x) > 0.5
            or now < self.toast_until
            or snap.music.state == "playing"
            or any(ts > now for ts in self.wheel_flash.values())
            or (now - self.last_interaction_ts) < IDLE_TIMEOUT_SEC
        )
        return ACTIVE_FPS if animating else IDLE_FPS

    # -- Drawing Primitives (Logical 720x720 Canvas) ------------------------

    def draw_text(
        self,
        text: str,
        pos: Tuple[int, int],
        font_key: str = "body",
        color: Optional[Tuple[int, int, int]] = None,
        center: bool = False,
        max_width: Optional[int] = None,
    ) -> None:
        assert self.canvas is not None
        font = self.fonts[font_key]
        col = color if color is not None else self.pal["text"]
        rendered = text
        if max_width is not None and font.size(rendered)[0] > max_width:
            while len(rendered) > 1 and font.size(rendered + "...")[0] > max_width:
                rendered = rendered[:-1]
            rendered += "..."
        surf = font.render(rendered, True, col)
        rect = surf.get_rect(center=pos) if center else surf.get_rect(topleft=pos)
        self.canvas.blit(surf, rect)

    def draw_top_nav_bar(self, snap: SystemTelemetry) -> None:
        assert self.canvas is not None
        p = self.pal
        self.canvas.blit(self.layer_cache["top_bar"], (0, 0))

        # [L1] & [R1] shoulder markers
        for rect, label in (
            (pygame.Rect(14, 13, 44, 28), "L1"),
            (pygame.Rect(SCREEN_W - 58, 13, 44, 28), "R1"),
        ):
            draw_rounded_rect(self.canvas, p["surface_elev"], rect, 7, 0)
            draw_rounded_rect(self.canvas, p["border"], rect, 7, p["border_w"])
            self.draw_text(label, rect.center, "xs", p["accent"], center=True)

        tab_area_x = 68
        tab_area_w = SCREEN_W - 196
        tab_w = tab_area_w // len(MODES)
        for idx, mode in enumerate(MODES):
            tx = tab_area_x + idx * tab_w
            rect = pygame.Rect(tx + 3, 10, tab_w - 6, 34)
            active = idx == self.mode_index
            if active:
                draw_rounded_rect(self.canvas, p["accent_dim"], rect, 8, 0)
                draw_rounded_rect(self.canvas, p["accent"], rect, 8, p["border_w"])
                self.draw_text(mode, rect.center, "xs", p["text"], center=True)
            else:
                self.draw_text(mode, rect.center, "xs", p["text_muted"], center=True)

        # Compact Battery % readout on right
        batt = f"{snap.battery_percent}%" if snap.battery_percent is not None else "AC"
        self.draw_text(batt, (SCREEN_W - 118, 19), "xs", p["text_sec"])

    def draw_control_tester_grid(self, top_y: int, now: float) -> None:
        """Interactive live R36 Ultra button diagram lighting up every button as pressed."""
        assert self.canvas is not None
        p = self.pal
        layout = [
            ("L1", 86, top_y),
            ("L2", 186, top_y),
            ("R2", 534, top_y),
            ("R1", 634, top_y),
            ("UP", 156, top_y + 66),
            ("LEFT", 92, top_y + 114),
            ("RIGHT", 220, top_y + 114),
            ("DOWN", 156, top_y + 162),
            ("X", 564, top_y + 66),
            ("Y", 500, top_y + 114),
            ("A", 628, top_y + 114),
            ("B", 564, top_y + 162),
            ("SELECT", 290, top_y + 128),
            ("FN", 360, top_y + 128),
            ("START", 430, top_y + 128),
        ]
        for label, cx, cy in layout:
            is_live = (now - self.last_button_press_ts.get(label, 0.0)) < 0.35
            was_tested = label in self.tested_buttons
            w, h = (72, 34) if label in ("SELECT", "START") else (56, 36)
            rect = pygame.Rect(cx - w // 2, cy - h // 2, w, h)
            bg = p["accent"] if is_live else (p["accent_dim"] if was_tested else p["surface_elev"])
            fg = p["accent_text"] if is_live else (p["text"] if was_tested else p["text_muted"])
            border_c = p["accent"] if (is_live or was_tested) else p["border"]
            draw_rounded_rect(self.canvas, bg, rect, 9, 0)
            draw_rounded_rect(self.canvas, border_c, rect, 9, max(1, p["border_w"]))
            self.draw_text(label, rect.center, "xs", fg, center=True)

    def draw_tutorial(self, now: float) -> None:
        assert self.canvas is not None
        p = self.pal
        self.canvas.fill(p["bg"])

        if self.tutorial_step == 3:
            # Step 4: Interactive "Test Controls" Verification
            self.draw_text("STEP 4 OF 4 · TEST R36 ULTRA CONTROLS", (SCREEN_W // 2, 46), "xs", p["accent"], center=True)
            self.draw_text("Verify Gamepad Mapping", (SCREEN_W // 2, 82), "lg", p["text"], center=True)
            self.draw_text(
                f"Tested {len(self.tested_buttons)} / {len(TESTABLE_BUTTONS)} buttons — press physical buttons to light up",
                (SCREEN_W // 2, 118),
                "sm",
                p["text_sec"],
                center=True,
            )
            self.draw_control_tester_grid(184, now)

            card = pygame.Rect(42, 424, SCREEN_W - 84, 152)
            draw_rounded_rect(self.canvas, p["surface"], card, p["radius"], 0)
            draw_rounded_rect(self.canvas, p["border"], card, p["radius"], p["border_w"])
            self.draw_text("Unified SDL2 GameControllerDB + Raw Fallback Active", (SCREEN_W // 2, 458), "md", p["text"], center=True)
            self.draw_text("L1/R1: Switch Modes  •  L2/R2: ALSA Volume  •  FN/SELECT: Quick HUD", (SCREEN_W // 2, 496), "sm", p["text_sec"], center=True)
            self.draw_text("Press [SELECT] to save /var/lib/nova/input_map.json", (SCREEN_W // 2, 534), "xs", p["secondary"], center=True)

            self.draw_text(
                "Press [START] to Finish & Enter NOVA Music   •   [L1]: Previous Step",
                (SCREEN_W // 2, 650),
                "mono_bold",
                p["accent"],
                center=True,
            )
            return

        # Steps 1..3: Smooth 60 FPS Animated Orbital Hero
        cx, cy = SCREEN_W // 2, 232
        pulse = 0.0 if self.reduced_motion else (0.5 + 0.5 * math.sin(now * 2.6))
        for ring_idx, (radius, speed, color) in enumerate(
            ((134, 0.7, p["accent_dim"]), (100, -1.1, p["accent"]), (66, 1.6, p["secondary"]))
        ):
            r = int(radius + pulse * (4 if ring_idx == 1 else 2))
            pygame.draw.circle(self.canvas, p["surface_elev"], (cx, cy), r, 1)
            start_a = (0.0 if self.reduced_motion else now * speed) + ring_idx * 1.4
            arc_rect = pygame.Rect(cx - r, cy - r, r * 2, r * 2)
            pygame.draw.arc(self.canvas, color, arc_rect, start_a, start_a + math.pi * 0.72, 3)
            orb_x = int(cx + math.cos(-start_a) * r)
            orb_y = int(cy + math.sin(-start_a) * r)
            pygame.draw.circle(self.canvas, color, (orb_x, orb_y), 5)

        if self.tutorial_step == 0:
            self.draw_text("NOVA OS", (cx, cy - 10), "xl", p["text"], center=True)
            self.draw_text("v1.0.0 · R36 ULTRA", (cx, cy + 22), "xs", p["accent"], center=True)
        elif self.tutorial_step == 1:
            glow_l = p["accent"] if int(now * 2) % 2 == 0 else p["border"]
            glow_r = p["accent"] if int(now * 2) % 2 == 1 else p["border"]
            for dx, lbl, col in ((-74, "L1", glow_l), (74, "R1", glow_r)):
                rect = pygame.Rect(cx + dx - 34, cy - 22, 68, 44)
                draw_rounded_rect(self.canvas, p["surface_elev"], rect, 12, 0)
                draw_rounded_rect(self.canvas, col, rect, 12, 2)
                self.draw_text(lbl, rect.center, "md", col, center=True)
            self.draw_text("<->", (cx, cy), "md", p["text"], center=True)
        else:
            pygame.draw.circle(self.canvas, p["wheel_ring"], (cx, cy), 46)
            pygame.draw.circle(self.canvas, p["accent"], (cx, cy), 46, 2)
            pygame.draw.circle(self.canvas, p["wheel_center"], (cx, cy), 18)
            self.draw_text("iPod", (cx, cy), "xs", p["text"], center=True)

        steps_copy = [
            (
                "Welcome to NOVA OS",
                "Pure-black 720x720 AMOLED handheld shell for R36 Ultra.",
                "Dynamic 60/12 FPS engine built for RK3326 1 GB RAM efficiency.",
            ),
            (
                "Instant L1 / R1 Switching",
                "Cycle environments cleanly without rebooting:",
                "MUSIC  •  ARCADE (EmulationStation)  •  DESKTOP (Openbox)  •  SETTINGS",
            ),
            (
                "Retro iPod Music Hub",
                "Local MPD (/roms/music) + Spotify Connect (librespot) + Web Radio.",
                "Press [X] to switch Local/Streaming · [Y] Shuffle/Focus · [B] Play/Pause",
            ),
        ]
        title, line1, line2 = steps_copy[self.tutorial_step]

        card = pygame.Rect(42, 412, SCREEN_W - 84, 186)
        draw_rounded_rect(self.canvas, p["surface"], card, p["radius"], 0)
        draw_rounded_rect(self.canvas, p["border"], card, p["radius"], p["border_w"])
        self.draw_text(title, (SCREEN_W // 2, 452), "lg", p["text"], center=True)
        self.draw_text(line1, (SCREEN_W // 2, 496), "body", p["text_sec"], center=True, max_width=600)
        self.draw_text(line2, (SCREEN_W // 2, 526), "sm", p["accent"], center=True, max_width=600)

        for i in range(self.tutorial_total_steps):
            dx = SCREEN_W // 2 + (i - 1.5) * 26
            col = p["accent"] if i == self.tutorial_step else p["border"]
            pygame.draw.circle(self.canvas, col, (int(dx), 568), 6 if i == self.tutorial_step else 4)

        self.draw_text(
            "D-Pad / [A] / [R1]: Next   •   [B]: Back",
            (SCREEN_W // 2, 650),
            "mono_bold",
            p["text_sec"],
            center=True,
        )

    def draw_music_mode(self, now: float, snap: SystemTelemetry, ox: int = 0) -> None:
        assert self.canvas is not None
        p = self.pal
        st = snap.music

        card_x, card_y = 24 + ox, 68
        self.canvas.blit(self.layer_cache["music_card"], (card_x, card_y))
        card = pygame.Rect(card_x, card_y, SCREEN_W - 48, 294)

        split_x = card.left + 348
        if not self.music_full_now_playing:
            pygame.draw.line(self.canvas, p["border"], (split_x, card.top + 12), (split_x, card.bottom - 12), 1)
            filter_lbl = f"MUSIC · {self.music_source_filter.upper()}"
            self.draw_text(filter_lbl, (card.left + 14, card.top + 12), "xs", p["accent"])
            self.draw_text(f"{snap.audio_output}", (split_x - 108, card.top + 12), "xs", p["text_muted"])
            pygame.draw.line(self.canvas, p["border"], (card.left + 12, card.top + 34), (split_x - 10, card.top + 34), 1)

            items = self._filtered_music_items()
            visible_rows = 7
            row_y = card.top + 42
            row_h = 34
            for i in range(visible_rows):
                idx = self.music_scroll + i
                if idx >= len(items):
                    break
                item = items[idx]
                row_rect = pygame.Rect(card.left + 10, row_y + i * row_h, split_x - card.left - 22, row_h - 4)
                selected = idx == self.music_cursor
                if selected:
                    draw_rounded_rect(self.canvas, p["accent"], row_rect, 7, 0)
                    self.draw_text(item.label, (row_rect.left + 10, row_rect.top + 6), "sm", p["accent_text"], max_width=row_rect.width - 28)
                    self.draw_text(">", (row_rect.right - 16, row_rect.top + 6), "sm", p["accent_text"])
                else:
                    self.draw_text(item.label, (row_rect.left + 10, row_rect.top + 6), "sm", p["text"], max_width=row_rect.width - 18)

        # Right Pane (or Centered Full Now Playing): Album Vinyl + Equalizer + Metadata
        pane_left = card.left + 16 if self.music_full_now_playing else split_x
        pane_w = card.right - pane_left - 18
        right_cx = pane_left + (card.right - pane_left) // 2
        vinyl_cy = card.top + 96

        is_playing = st.state == "playing"
        if is_playing and not self.reduced_motion:
            self.vinyl_angle = (self.vinyl_angle + 1.8) % 360.0

        # Vinyl disc
        pygame.draw.circle(self.canvas, p["bg"], (right_cx, vinyl_cy), 54)
        pygame.draw.circle(self.canvas, p["border_strong"], (right_cx, vinyl_cy), 54, 2)
        for groove in (42, 32, 24):
            pygame.draw.circle(self.canvas, p["surface_elev"], (right_cx, vinyl_cy), groove, 1)
        rad = math.radians(self.vinyl_angle)
        pygame.draw.arc(
            self.canvas,
            p["accent"] if is_playing else p["text_muted"],
            pygame.Rect(right_cx - 42, vinyl_cy - 42, 84, 84),
            rad,
            rad + 0.9,
            3,
        )
        label_col = p["secondary"] if st.source == "SPOTIFY CONNECT" else p["accent"]
        pygame.draw.circle(self.canvas, label_col, (right_cx, vinyl_cy), 16)
        pygame.draw.circle(self.canvas, p["bg"], (right_cx, vinyl_cy), 5)

        # Animated 8-bar equalizer next to vinyl
        eq_x0 = right_cx + 68
        eq_base_y = vinyl_cy + 30
        if eq_x0 + 52 < card.right:
            for b in range(6):
                amp = (
                    (0.28 + 0.72 * abs(math.sin(now * (4.2 + b * 0.7) + b)))
                    if (is_playing and not self.reduced_motion)
                    else 0.16
                )
                bh = max(4, int(44 * amp))
                draw_rounded_rect(
                    self.canvas,
                    label_col if is_playing else p["border"],
                    (eq_x0 + b * 8, eq_base_y - bh, 5, bh),
                    2,
                    0,
                )

        # Source + Shuffle indicator
        shuf_tag = " · SHUF" if st.shuffle else ""
        self.draw_text(f"{st.source}{shuf_tag}", (right_cx, card.top + 166), "xs", label_col, center=True)
        self.draw_text(st.title, (right_cx, card.top + 194), "md", p["text"], center=True, max_width=pane_w)
        self.draw_text(st.artist, (right_cx, card.top + 218), "sm", p["text_sec"], center=True, max_width=pane_w)

        # Progress Scrubber + Volume Bar
        bar_x = pane_left + 14
        bar_w = max(120, card.right - pane_left - 28)
        prog_y = card.bottom - 44
        draw_rounded_rect(self.canvas, p["surface_elev"], (bar_x, prog_y, bar_w, 7), 3, 0)
        fill_w = max(0, min(bar_w, int(bar_w * st.progress)))
        if fill_w > 0:
            draw_rounded_rect(self.canvas, label_col, (bar_x, prog_y, fill_w, 7), 3, 0)
        self.draw_text(format_mmss(st.elapsed_sec), (bar_x, prog_y - 15), "xs", p["text_muted"])
        dur_str = "LIVE" if st.source == "WEB RADIO" else format_mmss(st.duration_sec)
        self.draw_text(dur_str, (bar_x + bar_w - 38, prog_y - 15), "xs", p["text_muted"])

        vol_y = card.bottom - 20
        self.draw_text(f"VOL {st.volume}%", (bar_x, vol_y - 3), "xs", p["text_muted"])
        vbar_x = bar_x + 70
        vbar_w = max(60, bar_w - 70)
        draw_rounded_rect(self.canvas, p["surface_elev"], (vbar_x, vol_y, vbar_w, 6), 3, 0)
        vol_fill = int(vbar_w * st.volume / 100.0)
        if vol_fill > 0:
            draw_rounded_rect(self.canvas, p["accent"], (vbar_x, vol_y, vol_fill, 6), 3, 0)

        # Lower Half: Pre-rendered Classic iPod Click-Wheel + Real-time Press Highlights
        wheel_cx = SCREEN_W // 2 + ox
        wheel_cy = 528
        self.canvas.blit(self.layer_cache["click_wheel"], (wheel_cx - 142, wheel_cy - 142))

        def wheel_lit(key: str) -> bool:
            return self.wheel_flash.get(key, 0.0) > now

        if wheel_lit("SELECT"):
            pygame.draw.circle(self.canvas, p["accent_dim"], (wheel_cx, wheel_cy), 51)
            pygame.draw.circle(self.canvas, p["accent"], (wheel_cx, wheel_cy), 52, 2)
        self.draw_text(
            "SELECT",
            (wheel_cx, wheel_cy),
            "xs",
            p["text"] if wheel_lit("SELECT") else p["text_sec"],
            center=True,
        )

        for key, label, pos in (
            ("MENU", "MENU", (wheel_cx, wheel_cy - 96)),
            ("PLAY", "PLAY / PAUSE", (wheel_cx, wheel_cy + 96)),
            ("PREV", "<<", (wheel_cx - 96, wheel_cy)),
            ("NEXT", ">>", (wheel_cx + 96, wheel_cy)),
        ):
            lit = wheel_lit(key)
            if lit:
                pygame.draw.circle(self.canvas, p["accent_dim"], pos, 22)
            self.draw_text(label, pos, "xs", p["accent"] if lit else p["text_sec"], center=True)

        self.draw_text(
            "D-Pad: Browse/Skip  •  A: Play  •  B: Pause  •  X: Source  •  Y: Shuffle  •  FN: HUD",
            (SCREEN_W // 2, SCREEN_H - 20),
            "xs",
            p["text_muted"],
            center=True,
        )

    def draw_settings_mode(self, now: float, ox: int = 0) -> None:
        assert self.canvas is not None
        p = self.pal
        self.draw_text("NOVA OS SETTINGS", (30 + ox, 72), "lg", p["text"])
        self.draw_text(
            f"Theme: {p['name']}  ·  Motion: {'Reduced' if self.reduced_motion else '60/12 FPS'}",
            (30 + ox, 102),
            "xs",
            p["accent"],
        )

        start_y = 132
        row_h = 74
        for idx, (title, key, desc) in enumerate(self.settings_items):
            rect = pygame.Rect(28 + ox, start_y + idx * row_h, SCREEN_W - 56, 62)
            selected = idx == self.settings_cursor
            is_danger = key in ("reboot", "poweroff")
            accent = p["danger"] if is_danger else p["accent"]
            bg = p["surface_elev"] if selected else p["surface"]
            border_c = accent if selected else p["border"]
            draw_rounded_rect(self.canvas, bg, rect, 12, 0)
            draw_rounded_rect(self.canvas, border_c, rect, 12, 2 if selected else p["border_w"])

            label_display = title
            if key == "theme":
                label_display = f"Visual Theme: < {p['name']} >"
            elif key == "motion":
                label_display = f"Reduced Motion: {'ON' if self.reduced_motion else 'OFF'}"
            elif self.pending_power_action == key:
                label_display = f"CONFIRM: Press [A] again to {title}"

            self.draw_text(label_display, (rect.left + 16, rect.top + 10), "md", accent if selected else p["text"])
            self.draw_text(desc, (rect.left + 16, rect.top + 36), "sm", p["text_sec"], max_width=rect.width - 32)

        self.draw_text(
            "D-Pad: Navigate  •  A / Left / Right: Adjust  •  B: Music  •  L1/R1: Switch",
            (SCREEN_W // 2, SCREEN_H - 20),
            "xs",
            p["text_muted"],
            center=True,
        )

        # Live Control Tester Modal inside Settings
        if self.controls_tester_open:
            self.canvas.blit(self.layer_cache["scrim"], (0, 0))
            box = pygame.Rect(30, 108, SCREEN_W - 60, 488)
            draw_rounded_rect(self.canvas, p["surface"], box, 16, 0)
            draw_rounded_rect(self.canvas, p["accent"], box, 16, 2)
            self.draw_text("TEST R36 ULTRA CONTROLS", (SCREEN_W // 2, 140), "lg", p["accent"], center=True)
            self.draw_text(
                f"Verified {len(self.tested_buttons)} / {len(TESTABLE_BUTTONS)} controls (live highlight)",
                (SCREEN_W // 2, 172),
                "sm",
                p["text_sec"],
                center=True,
            )
            self.draw_control_tester_grid(236, now)
            self.draw_text(
                "Press [START] to Save /var/lib/nova/input_map.json & Close  •  [FN]: Cancel",
                (SCREEN_W // 2, 558),
                "xs",
                p["secondary"],
                center=True,
            )
            return

        if self.settings_modal_title is not None:
            self.canvas.blit(self.layer_cache["scrim"], (0, 0))
            box = pygame.Rect(38, 138, SCREEN_W - 76, 420)
            draw_rounded_rect(self.canvas, p["surface"], box, 16, 0)
            draw_rounded_rect(self.canvas, p["accent"], box, 16, 2)
            self.draw_text(self.settings_modal_title, (box.left + 22, box.top + 20), "lg", p["accent"])
            pygame.draw.line(self.canvas, p["border"], (box.left + 18, box.top + 56), (box.right - 18, box.top + 56), 1)
            y = box.top + 74
            for ln in self.settings_modal_lines:
                self.draw_text(ln, (box.left + 22, y), "mono", p["text"], max_width=box.width - 44)
                y += 36
            self.draw_text("Press [A] or [B] to close", (box.centerx, box.bottom - 26), "xs", p["text_sec"], center=True)

    def draw_quick_hud(self, snap: SystemTelemetry) -> None:
        assert self.canvas is not None
        p = self.pal
        self.canvas.blit(self.layer_cache["scrim"], (0, 0))
        box = pygame.Rect(76, 118, SCREEN_W - 152, 468)
        draw_rounded_rect(self.canvas, p["surface"], box, 16, 0)
        draw_rounded_rect(self.canvas, p["accent"], box, 16, 2)

        self.draw_text("NOVA QUICK OVERLAY", (box.left + 22, box.top + 20), "lg", p["accent"])
        batt_txt = f"{snap.battery_percent}% ({snap.battery_status})" if snap.battery_percent is not None else "AC / Unverified"
        self.draw_text(f"Battery: {batt_txt}  ·  Wi-Fi: {snap.wifi_ssid} ({snap.wifi_ip})", (box.left + 22, box.top + 52), "xs", p["text_sec"], max_width=box.width - 44)
        pygame.draw.line(self.canvas, p["border"], (box.left + 18, box.top + 76), (box.right - 18, box.top + 76), 1)

        rows = [
            f"Brightness      : < {snap.brightness_percent}% >",
            f"ALSA Volume     : < {snap.music.volume}% >",
            "Quick Switch    -> ARCADE (EmulationStation)",
            "Quick Switch    -> DESKTOP (Xorg + Openbox)",
            "Open Settings   -> Themes, Controls & Info",
            "Safe Power Off  -> Sync & Shutdown R36 Ultra",
        ]
        for idx, text in enumerate(rows):
            r = pygame.Rect(box.left + 18, box.top + 92 + idx * 54, box.width - 36, 44)
            sel = idx == self.quick_hud_cursor
            draw_rounded_rect(self.canvas, p["accent_dim"] if sel else p["surface_elev"], r, 10, 0)
            draw_rounded_rect(self.canvas, p["accent"] if sel else p["border"], r, 10, 2 if sel else 1)
            self.draw_text(text, (r.left + 14, r.top + 13), "mono_bold" if sel else "mono", p["text"])

        self.draw_text(
            "Left/Right: Adjust  •  A: Select  •  B/FN: Close  •  SELECT+START: Home",
            (box.centerx, box.bottom - 22),
            "xs",
            p["text_muted"],
            center=True,
        )

    def draw_toast(self, now: float) -> None:
        assert self.canvas is not None
        if not self.toast_text or now >= self.toast_until:
            return
        p = self.pal
        surf = self.fonts["mono_bold"].render(self.toast_text, True, p["text"])
        pad_x, pad_y = 18, 9
        box = pygame.Rect(0, 0, surf.get_width() + pad_x * 2, surf.get_height() + pad_y * 2)
        box.center = (SCREEN_W // 2, 82)
        draw_rounded_rect(self.canvas, p["surface_elev"], box, 10, 0)
        draw_rounded_rect(self.canvas, p["accent"], box, 10, 2)
        self.canvas.blit(surf, (box.left + pad_x, box.top + pad_y))

    def present_frame(self) -> None:
        """Blit 720x720 logical canvas directly or cleanly scaled to display_surface."""
        assert self.display_surface is not None and self.canvas is not None
        dw, dh = self.display_surface.get_size()
        if dw == SCREEN_W and dh == SCREEN_H:
            self.display_surface.blit(self.canvas, (0, 0))
        else:
            side = min(dw, dh)
            scaled = pygame.transform.smoothscale(self.canvas, (side, side))
            self.display_surface.fill(self.pal["bg"])
            self.display_surface.blit(scaled, ((dw - side) // 2, (dh - side) // 2))
        pygame.display.flip()

    # -- Main Loop ----------------------------------------------------------

    def run(self) -> int:
        self.init_display()
        self.telemetry.start()
        self.telemetry.trigger_refresh()

        max_frames_env = os.environ.get("NOVA_MAX_FRAMES")
        max_frames = int(max_frames_env) if (max_frames_env and max_frames_env.isdigit()) else None
        frame_count = 0

        try:
            while self.running:
                now = time.monotonic()
                events = pygame.event.get()
                actions, should_quit = self.input_mgr.process_events(events, now)
                if should_quit:
                    self.running = False
                    break

                for act in actions:
                    self.handle_action(act, now)
                    if not self.running:
                        break

                if not self.running or self.canvas is None:
                    break

                # Smooth slide decay
                if abs(self.slide_offset_x) > 0.5:
                    self.slide_offset_x *= 0.72
                else:
                    self.slide_offset_x = 0.0

                snap = self.telemetry.get_snapshot()
                if self.show_tutorial:
                    self.draw_tutorial(now)
                else:
                    self.canvas.fill(self.pal["bg"])
                    self.draw_top_nav_bar(snap)
                    active_mode = MODES[self.mode_index]
                    ox = int(self.slide_offset_x)
                    if active_mode == "MUSIC":
                        self.draw_music_mode(now, snap, ox=ox)
                    elif active_mode == "SETTINGS":
                        self.draw_settings_mode(now, ox=ox)
                    if self.quick_hud_open:
                        self.draw_quick_hud(snap)

                self.draw_toast(now)
                self.present_frame()

                frame_count += 1
                if max_frames is not None and frame_count >= max_frames:
                    break

                target_fps = self.compute_target_fps(now, snap)
                self.clock.tick(target_fps)
        finally:
            self.telemetry.stop()
            self.suspend_display()
            pygame.quit()
        return 0


def write_crash_log_and_display(exc: BaseException) -> Optional[Path]:
    """
    Write full traceback + SDL/DRM environment diagnostics to /roms/ports/nova-shell.log
    (falling back to /roms2/ports/nova-shell.log or /tmp/nova-shell.log) and display the
    last 10 lines on /dev/tty1 for 8 seconds to prevent opaque real-hardware boot loops.
    """
    ts = time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime())
    tb_text = "".join(traceback.format_exception(type(exc), exc, exc.__traceback__))
    drm_nodes = [f"/dev/dri/card{i}" for i in probe_drm_device_indices()]
    sdl_ver = getattr(pygame, "__version__", "unknown")
    try:
        active_drv = pygame.display.get_driver() if pygame.display.get_init() else "uninitialized"
    except Exception:
        active_drv = "error"

    report = (
        f"=== NOVA OS Shell Crash Report ({ts}) ===\n"
        f"Exception           : {type(exc).__name__}: {exc}\n"
        f"Pygame Version      : {sdl_ver}\n"
        f"SDL_VIDEODRIVER env : {os.environ.get('SDL_VIDEODRIVER', '<unset>')}\n"
        f"SDL_AUDIODRIVER env : {os.environ.get('SDL_AUDIODRIVER', '<unset>')}\n"
        f"Active SDL Driver   : {active_drv}\n"
        f"DRM Nodes Detected  : {', '.join(drm_nodes) if drm_nodes else 'none'}\n"
        f"Traceback:\n{tb_text}\n"
    )

    candidates: List[Path] = []
    override = os.environ.get("NOVA_CRASH_LOG_PATH")
    if override:
        candidates.append(Path(override))
    candidates.extend(
        [
            Path("/roms/ports/nova-shell.log"),
            Path("/roms2/ports/nova-shell.log"),
            Path("/tmp/nova-shell.log"),
        ]
    )

    written_path: Optional[Path] = None
    for path in candidates:
        try:
            if path.parent.exists() or path == Path("/tmp/nova-shell.log") or (override and path == Path(override)):
                path.parent.mkdir(parents=True, exist_ok=True)
                with path.open("a", encoding="utf-8") as fh:
                    fh.write(report)
                written_path = path
                break
        except OSError:
            continue

    tail_lines = [ln for ln in report.splitlines() if ln.strip()][-10:]
    banner = (
        "\n============================================================\n"
        "NOVA OS SHELL ERROR — Diagnostic Log Saved:\n"
        f"  {written_path or 'stderr only'}\n"
        "------------------------------------------------------------\n"
        + "\n".join(tail_lines)
        + "\n============================================================\n"
    )
    try:
        sys.stderr.write(banner)
        sys.stderr.flush()
    except Exception:
        pass

    if os.environ.get("NOVA_DRY_RUN") != "1":
        try:
            with open("/dev/tty1", "w", encoding="utf-8") as tty:
                tty.write("\033[H\033[2J" + banner)
                tty.flush()
        except OSError:
            pass
        if os.environ.get("NOVA_NO_CRASH_SLEEP") != "1":
            time.sleep(8)

    return written_path


def main() -> int:
    try:
        shell = NovaShell()
        return shell.run()
    except KeyboardInterrupt:
        return 0
    except Exception as exc:
        try:
            pygame.quit()
        except Exception:
            pass
        write_crash_log_and_display(exc)
        return 1


if __name__ == "__main__":
    sys.exit(main())
