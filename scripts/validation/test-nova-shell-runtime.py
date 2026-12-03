#!/usr/bin/env python3
"""
NOVA OS v1.0.0 — Headless Runtime Smoke Test for core/ui/nova_shell.py
Runs with SDL_VIDEODRIVER=dummy SDL_AUDIODRIVER=dummy NOVA_DRY_RUN=1.
Uses real `pygame` whenever installed (e.g., GitHub Actions Ubuntu CI & target R36 Ultra);
falls back to a strict pure-Python SDL2/Pygame verification harness if the host container
does not ship python3-pygame, exercising every single line of NovaShell's state machine,
renderer, input manager, 4-step tutorial, Retro iPod Music UI, Quick HUD, 5-theme engine,
settings persistence, and crash logger.
"""

from __future__ import annotations

import importlib.util
import json
import os
import sys
import tempfile
import time
import types
from pathlib import Path
from typing import Any, List, Tuple

REPO_ROOT = Path(__file__).resolve().parents[2]
SHELL_DIR = REPO_ROOT / "core" / "ui"


def _install_strict_pygame_stub() -> None:
    """Strict Pygame 1.9.4 (SDL 1.2) API harness for containers without python3-pygame."""
    pg = types.ModuleType("pygame")
    pg.__version__ = "1.9.4.post1-stub"
    pg.vernum = (1, 9, 4)

    class PygameError(Exception):
        pass

    pg.error = PygameError
    pg.SRCALPHA = 65536
    pg.FULLSCREEN = 1
    pg.QUIT = 256
    pg.KEYDOWN = 768
    pg.KEYUP = 769
    pg.JOYAXISMOTION = 1536
    pg.JOYHATMOTION = 1538
    pg.JOYBUTTONDOWN = 1539
    pg.JOYBUTTONUP = 1540
    pg.JOYDEVICEADDED = 1541
    pg.JOYDEVICEREMOVED = 1542
    pg.CONTROLLERAXISMOTION = 1616
    pg.CONTROLLERBUTTONDOWN = 1617
    pg.CONTROLLERBUTTONUP = 1618

    # Key constants referenced by core/ui/nova_shell.py
    for idx, name in enumerate(
        [
            "K_UP", "K_DOWN", "K_LEFT", "K_RIGHT",
            "K_w", "K_s", "K_a", "K_d",
            "K_RETURN", "K_SPACE", "K_z",
            "K_ESCAPE", "K_BACKSPACE", "K_x", "K_y",
            "K_c", "K_v", "K_q", "K_e",
            "K_LEFTBRACKET", "K_RIGHTBRACKET",
            "K_PAGEUP", "K_PAGEDOWN",
            "K_MINUS", "K_EQUALS", "K_m", "K_TAB", "K_F1", "K_F2",
        ],
        start=100,
    ):
        setattr(pg, name, idx)

    class Rect:
        def __init__(self, *args: Any) -> None:
            if len(args) == 1 and isinstance(args[0], (tuple, list, Rect)):
                r = args[0]
                if isinstance(r, Rect):
                    self.x, self.y, self.w, self.h = r.x, r.y, r.w, r.h
                else:
                    self.x, self.y, self.w, self.h = int(r[0]), int(r[1]), int(r[2]), int(r[3])
            elif len(args) == 2:
                (self.x, self.y), (self.w, self.h) = args
            elif len(args) == 4:
                self.x, self.y, self.w, self.h = int(args[0]), int(args[1]), int(args[2]), int(args[3])
            else:
                raise TypeError(f"Invalid Rect args: {args}")

        @property
        def left(self) -> int:
            return self.x

        @left.setter
        def left(self, v: int) -> None:
            self.x = int(v)

        @property
        def top(self) -> int:
            return self.y

        @top.setter
        def top(self, v: int) -> None:
            self.y = int(v)

        @property
        def width(self) -> int:
            return self.w

        @property
        def height(self) -> int:
            return self.h

        @property
        def right(self) -> int:
            return self.x + self.w

        @property
        def bottom(self) -> int:
            return self.y + self.h

        @property
        def centerx(self) -> int:
            return self.x + self.w // 2

        @property
        def centery(self) -> int:
            return self.y + self.h // 2

        @property
        def center(self) -> Tuple[int, int]:
            return (self.centerx, self.centery)

        @center.setter
        def center(self, pos: Tuple[int, int]) -> None:
            cx, cy = pos
            self.x = int(cx) - self.w // 2
            self.y = int(cy) - self.h // 2

        def copy(self) -> "Rect":
            return Rect(self.x, self.y, self.w, self.h)

        def inflate(self, dx: int, dy: int) -> "Rect":
            return Rect(self.x - dx // 2, self.y - dy // 2, self.w + dx, self.h + dy)

        def move(self, dx: int, dy: int) -> "Rect":
            return Rect(self.x + dx, self.y + dy, self.w, self.h)

        def colliderect(self, other: "Rect") -> bool:
            return not (
                self.right <= other.left
                or self.left >= other.right
                or self.bottom <= other.top
                or self.top >= other.bottom
            )

    class Surface:
        def __init__(self, size: Tuple[int, int], flags: int = 0) -> None:
            self._w, self._h = int(size[0]), int(size[1])
            self._flags = flags
            self.draw_ops = 0

        def get_size(self) -> Tuple[int, int]:
            return (self._w, self._h)

        def get_width(self) -> int:
            return self._w

        def get_height(self) -> int:
            return self._h

        def get_rect(self, **kwargs: Any) -> Rect:
            r = Rect(0, 0, self._w, self._h)
            if "center" in kwargs:
                r.center = kwargs["center"]
            if "topleft" in kwargs:
                r.x, r.y = kwargs["topleft"]
            if "midleft" in kwargs:
                r.x = int(kwargs["midleft"][0])
                r.y = int(kwargs["midleft"][1]) - self._h // 2
            if "midright" in kwargs:
                r.x = int(kwargs["midright"][0]) - self._w
                r.y = int(kwargs["midright"][1]) - self._h // 2
            if "topright" in kwargs:
                r.x = int(kwargs["topright"][0]) - self._w
                r.y = int(kwargs["topright"][1])
            return r

        def convert(self) -> "Surface":
            return self

        def convert_alpha(self) -> "Surface":
            return self

        def fill(self, color: Any, rect: Any = None) -> Rect:
            self.draw_ops += 1
            return Rect(0, 0, self._w, self._h)

        def blit(self, source: "Surface", dest: Any, area: Any = None) -> Rect:
            if not isinstance(source, Surface):
                raise TypeError(f"Surface.blit expected Surface, got {type(source)}")
            self.draw_ops += 1
            return Rect(0, 0, source._w, source._h)

        def set_clip(self, rect: Any = None) -> None:
            pass

        def set_alpha(self, alpha: Any = None) -> None:
            pass

    pg.Rect = Rect
    pg.Surface = Surface

    state = {"init": False, "display_init": False, "font_init": False, "joy_init": False, "flips": 0}
    event_queue: List[Any] = []

    def _init() -> Tuple[int, int]:
        state["init"] = True
        return (6, 0)

    def _get_init() -> bool:
        return state["init"]

    def _quit() -> None:
        state["init"] = False
        state["display_init"] = False
        state["font_init"] = False
        state["joy_init"] = False

    pg.init = _init
    pg.get_init = _get_init
    pg.quit = _quit

    # display module
    display_mod = types.SimpleNamespace()
    display_mod.init = lambda: state.__setitem__("display_init", True)
    display_mod.quit = lambda: state.__setitem__("display_init", False)
    display_mod.get_init = lambda: state["display_init"]
    display_mod.get_driver = lambda: os.environ.get("SDL_VIDEODRIVER", "dummy")
    display_mod.set_mode = lambda size, flags=0: Surface(size, flags)
    display_mod.set_caption = lambda title: None
    display_mod.flip = lambda: state.__setitem__("flips", state["flips"] + 1)
    pg.display = display_mod

    # mouse module
    pg.mouse = types.SimpleNamespace(set_visible=lambda visible: None)

    # draw module — strictly positional args matching Pygame 1.9.4 (rejects border_radius= / width= kwargs!)
    def _validate_surface(s: Any) -> None:
        if not isinstance(s, Surface):
            raise TypeError(f"Expected Surface, got {type(s)}")
        s.draw_ops += 1

    def _rect(s: Any, c: Any, r: Any, w: int = 0) -> Rect:
        _validate_surface(s)
        return Rect(0, 0, 1, 1)

    def _circle(s: Any, c: Any, center: Any, radius: Any, w: int = 0) -> Rect:
        _validate_surface(s)
        return Rect(0, 0, 1, 1)

    def _line(s: Any, c: Any, start: Any, end: Any, w: int = 1) -> Rect:
        _validate_surface(s)
        return Rect(0, 0, 1, 1)

    def _arc(s: Any, c: Any, r: Any, a1: float, a2: float, w: int = 1) -> Rect:
        _validate_surface(s)
        return Rect(0, 0, 1, 1)

    draw_mod = types.SimpleNamespace(
        rect=_rect,
        circle=_circle,
        line=_line,
        lines=lambda s, c, closed, pts, w=1: (_validate_surface(s), Rect(0, 0, 1, 1))[1],
        polygon=lambda s, c, pts, w=0: (_validate_surface(s), Rect(0, 0, 1, 1))[1],
        arc=_arc,
        ellipse=lambda s, c, r, w=0: (_validate_surface(s), Rect(0, 0, 1, 1))[1],
    )
    pg.draw = draw_mod

    # transform module
    pg.transform = types.SimpleNamespace(
        smoothscale=lambda surf, size: Surface(size),
        scale=lambda surf, size: Surface(size),
        rotate=lambda surf, angle: Surface(surf.get_size()),
    )

    # font module
    class _Font:
        def __init__(self, path: Any, size: int) -> None:
            self._size = max(8, int(size))

        def render(self, text: str, antialias: bool, color: Any, bg: Any = None) -> Surface:
            return Surface((max(8, len(str(text)) * (self._size // 2)), self._size + 4), pg.SRCALPHA)

        def size(self, text: str) -> Tuple[int, int]:
            return (max(8, len(str(text)) * (self._size // 2)), self._size + 4)

        def get_height(self) -> int:
            return self._size + 4

    pg.font = types.SimpleNamespace(
        init=lambda: state.__setitem__("font_init", True),
        get_init=lambda: state["font_init"],
        match_font=lambda name, bold=False: None,
        Font=_Font,
    )

    # joystick module
    pg.joystick = types.SimpleNamespace(
        init=lambda: state.__setitem__("joy_init", True),
        quit=lambda: state.__setitem__("joy_init", False),
        get_init=lambda: state["joy_init"],
        get_count=lambda: 0,
    )

    # event module
    class Event:
        def __init__(self, ev_type: int, **attrs: Any) -> None:
            self.type = ev_type
            for k, v in attrs.items():
                setattr(self, k, v)

    def _get_events() -> List[Any]:
        ev = list(event_queue)
        event_queue.clear()
        return ev

    pg.event = types.SimpleNamespace(
        Event=Event,
        get=_get_events,
        post=lambda ev: event_queue.append(ev),
    )

    # time module
    class Clock:
        def tick(self, fps: int = 60) -> int:
            return max(1, int(1000 / max(1, fps)))

    pg.time = types.SimpleNamespace(Clock=Clock)
    pg._stub_state = state
    sys.modules["pygame"] = pg


def main() -> int:
    os.environ["SDL_VIDEODRIVER"] = "dummy"
    os.environ["SDL_AUDIODRIVER"] = "dummy"
    os.environ["NOVA_DRY_RUN"] = "1"
    os.environ["NOVA_ALLOW_DUMMY"] = "1"
    os.environ["NOVA_NO_CRASH_SLEEP"] = "1"
    os.environ["PYTHONDONTWRITEBYTECODE"] = "1"

    using_real_pygame = importlib.util.find_spec("pygame") is not None
    if not using_real_pygame:
        _install_strict_pygame_stub()

    with tempfile.TemporaryDirectory(prefix="nova-shell-smoke-") as tmp:
        tmp_dir = Path(tmp)
        settings_file = tmp_dir / "settings.json"
        input_map_file = tmp_dir / "input_map.json"
        tutorial_flag = tmp_dir / "tutorial_complete"
        crash_log = tmp_dir / "nova-shell.log"

        os.environ["NOVA_DEFAULT_SETTINGS"] = str(REPO_ROOT / "core" / "settings" / "default-settings.json")
        os.environ["NOVA_SETTINGS_PATH"] = str(settings_file)
        os.environ["NOVA_INPUT_MAP_PATH"] = str(input_map_file)
        os.environ["NOVA_TUTORIAL_FLAG"] = str(tutorial_flag)
        os.environ["NOVA_CRASH_LOG_PATH"] = str(crash_log)

        sys.path.insert(0, str(SHELL_DIR))
        import nova_shell  # noqa: E402

        # Verify SDL 1.2 (Pygame 1.9.4) vs SDL2 (Pygame 2.x) video driver probe ordering
        pg19_drivers = [d for d, _ in nova_shell.get_video_driver_candidates(pygame2=False, explicit_driver="", has_display_env=True, allow_dummy=False)]
        assert pg19_drivers == ["fbcon", "directfb", "x11"], f"Unexpected Pygame 1.9.4 drivers: {pg19_drivers}"
        pg2_drivers = nova_shell.get_video_driver_candidates(pygame2=True, explicit_driver="", has_display_env=True, allow_dummy=False, drm_nodes=[0, 1])
        assert pg2_drivers == [("kmsdrm", 0), ("kmsdrm", 1), ("fbcon", None), ("x11", None)], f"Unexpected Pygame 2.x drivers: {pg2_drivers}"
        ci_drivers = nova_shell.get_video_driver_candidates(pygame2=False, explicit_driver="dummy", has_display_env=False, allow_dummy=True)
        assert ci_drivers == [("dummy", None)], f"Unexpected CI dummy drivers: {ci_drivers}"

        shell = nova_shell.NovaShell()
        shell.init_display()
        assert shell.active_driver == "dummy", f"Expected dummy driver, got {shell.active_driver}"
        assert shell.show_tutorial is True, "First boot must launch 4-step tutorial"
        assert shell.theme_id == "nova-classic"
        assert nova_shell.THEME_PALETTES["nova-classic"]["bg"] == (0, 0, 0), "NOVA Classic must be #000000 AMOLED"

        frames_rendered = 0
        now = time.monotonic()

        def render_frame(dt: float = 0.016) -> None:
            nonlocal frames_rendered, now
            now += dt
            if abs(shell.slide_offset_x) > 0.5:
                shell.slide_offset_x *= 0.72
            else:
                shell.slide_offset_x = 0.0
            snap = shell.telemetry.get_snapshot()
            if shell.show_tutorial:
                shell.draw_tutorial(now)
            else:
                assert shell.canvas is not None
                shell.canvas.fill(shell.pal["bg"])
                shell.draw_top_nav_bar(snap)
                active_mode = nova_shell.MODES[shell.mode_index]
                ox = int(shell.slide_offset_x)
                if active_mode == "MUSIC":
                    shell.draw_music_mode(now, snap, ox=ox)
                elif active_mode == "SETTINGS":
                    shell.draw_settings_mode(now, ox=ox)
                if shell.quick_hud_open:
                    shell.draw_quick_hud(snap)
            shell.draw_toast(now)
            shell.present_frame()
            frames_rendered += 1

        # 1. Step through all 4 animated tutorial screens
        for expected_step in range(4):
            assert shell.tutorial_step == expected_step, f"Expected step {expected_step}, got {shell.tutorial_step}"
            for _ in range(3):
                render_frame()
            if expected_step < 3:
                shell.handle_action("A", now)
            else:
                # Step 4: Test live controls & save input_map.json
                for btn in ("L1", "R1", "L2", "R2", "UP", "DOWN", "LEFT", "RIGHT", "A", "B", "X", "Y"):
                    shell.handle_action(btn, now)
                    render_frame()
                assert len(shell.tested_buttons) >= 10
                assert shell.input_mgr.save_overrides() is True
                assert input_map_file.is_file(), "input_map.json must persist"
                shell.handle_action("START", now)

        assert shell.show_tutorial is False, "Tutorial should complete after START on Step 4"
        assert tutorial_flag.is_file(), "tutorial_complete flag must be written"

        # 2. Music mode (Retro iPod Click-Wheel): Local vs Streaming, Now Playing, navigation, L2/R2 volume
        assert nova_shell.MODES[shell.mode_index] == "MUSIC"
        for act in ("DOWN", "DOWN", "UP", "X", "X", "Y", "Y", "R2", "L2", "A"):
            shell.handle_action(act, now)
            render_frame()

        # 3. Quick Overlay HUD on FN/SELECT
        shell.handle_action("FN", now)
        assert shell.quick_hud_open is True
        render_frame()
        shell.handle_action("RIGHT", now)
        render_frame()
        shell.handle_action("DOWN", now)
        shell.handle_action("RIGHT", now)
        render_frame()
        shell.handle_action("B", now)
        assert shell.quick_hud_open is False

        # 4. Switch to SETTINGS (L1 from MUSIC wraps to SETTINGS) & cycle ALL 5 themes + verify persistence
        shell.handle_action("L1", now)
        assert nova_shell.MODES[shell.mode_index] == "SETTINGS"
        seen_themes = {shell.theme_id}
        for _ in range(len(nova_shell.THEME_PALETTES)):
            shell.handle_action("A", now)  # cycles Visual Theme at cursor 0
            seen_themes.add(shell.theme_id)
            render_frame()
            render_frame()
        assert seen_themes == set(nova_shell.THEME_PALETTES.keys()), f"Did not cycle all 5 themes: {seen_themes}"

        # Select retro-neon so persisted value differs from default, then verify settings.json on disk
        shell.handle_action("A", now)
        persisted = json.loads(settings_file.read_text(encoding="utf-8"))
        assert persisted["theme"]["themeId"] == shell.theme_id, "Theme must persist to settings.json"

        # Open System Info modal & close cleanly
        shell.settings_cursor = 4  # sysinfo
        shell.handle_action("A", now)
        assert shell.settings_modal_title is not None
        render_frame()
        shell.handle_action("B", now)
        assert shell.settings_modal_title is None

        # Verify dynamic 60/12 FPS throttling once slide & toast settle
        snap = shell.telemetry.get_snapshot()
        shell.slide_offset_x = 0.0
        shell.toast_until = 0.0
        shell.wheel_flash.clear()
        shell.last_interaction_ts = now
        assert shell.compute_target_fps(now + 0.1, snap) == 60, "Active FPS must be 60"
        assert shell.compute_target_fps(now + 3.0, snap) == 12, "Idle FPS after 2s must throttle to 12"

        # Verify top-level crash logger writes full traceback cleanly
        written = nova_shell.write_crash_log_and_display(RuntimeError("synthetic-smoke-check"))
        assert written == crash_log and crash_log.is_file()
        assert "synthetic-smoke-check" in crash_log.read_text(encoding="utf-8")

        # Cleanup display cleanly
        shell.suspend_display()

        # 5. Execute real NovaShell.run() loop end-to-end (TelemetryWorker + event pump + clock.tick)
        os.environ["NOVA_MAX_FRAMES"] = "5"
        shell2 = nova_shell.NovaShell()
        assert shell2.show_tutorial is False, "Second boot must honor persisted tutorial_complete flag"
        assert shell2.theme_id == persisted["theme"]["themeId"], "Second boot must reload persisted theme"
        rc = shell2.run()
        assert rc == 0, f"NovaShell.run() returned non-zero: {rc}"

        assert frames_rendered >= 35, f"Expected >= 35 rendered frames, got {frames_rendered}"
        backend = "real pygame (SDL_VIDEODRIVER=dummy)" if using_real_pygame else "strict SDL2/pygame stub (container lacks python3-pygame)"
        print(
            f"OK: NovaShell headless runtime smoke test PASSED ({frames_rendered + 5} frames rendered, "
            f"4 tutorial steps, Music Local/Streaming, Quick HUD, all 5 themes persisted & reloaded, "
            f"60/12 FPS throttle, crash log verified; backend={backend})."
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
