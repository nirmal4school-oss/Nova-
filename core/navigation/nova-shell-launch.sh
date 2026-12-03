#!/usr/bin/env bash
# NOVA OS v1.0.0 — Lightweight Console / X11 Fallback Launcher for nova_shell.py
# Executed by nova-session.service on /dev/tty1 (R36 Ultra / RK3326):
#   1. Probes direct console video (kmsdrm on Pygame 2.x, fbcon on Pygame 1.9.4 / SDL 1.2).
#   2. If direct console video works, runs /usr/bin/python3 /opt/nova/ui/nova_shell.py directly
#      with zero X11 overhead.
#   3. If fbcon cannot open /dev/fb0 (e.g., DRM-only RK3326 kernel under Ubuntu Eoan SDL 1.2),
#      automatically falls back to bare `xinit /tmp/nova-shell-xinitrc -- :0 vt1 -nocursor`
#      using our hardware-verified /etc/X11/xorg.conf.d/20-modesetting.conf (AccelMethod "none").
#   4. Coordinates clean DRM/vt1 handoff to EmulationStation (arcade-foreground) or Openbox
#      (desktop) whenever NOVA_X11_FALLBACK=1 exits with a pending handoff file.

set -euo pipefail

SHELL_SCRIPT="${NOVA_SHELL_SCRIPT:-/opt/nova/ui/nova_shell.py}"
SESSION_MGR="${NOVA_SESSION_MANAGER:-/opt/nova/bin/nova-session-manager.sh}"
STATE_DIR="${NOVA_STATE_DIR:-/run/nova}"
HANDOFF_FILE="${STATE_DIR}/pending_handoff"
XINITRC_SHELL="/tmp/nova-shell-xinitrc"
LOG_TAG="nova-shell-launch"

mkdir -p "${STATE_DIR}"

log() {
  logger -t "${LOG_TAG}" "$*" 2>/dev/null || true
  printf '[%s] %s\n' "${LOG_TAG}" "$*"
}

cleanup() {
  rm -f "${XINITRC_SHELL}" 2>/dev/null || true
}
trap cleanup EXIT

if [[ "${NOVA_DRY_RUN:-0}" == "1" ]]; then
  log "DRY-RUN: would probe direct console SDL (kmsdrm/fbcon) for ${SHELL_SCRIPT}, falling back to bare xinit (:0 vt1 -nocursor) with SDL_VIDEODRIVER=x11 if /dev/fb0 is unavailable."
  exit 0
fi

# If already running inside an X11 session, launch directly
if [[ -n "${DISPLAY:-}" ]]; then
  exec /usr/bin/python3 "${SHELL_SCRIPT}"
fi

probe_console_sdl() {
  /usr/bin/python3 - <<'PY' >/dev/null 2>&1
import os, sys, pygame
ver = tuple(getattr(pygame, "vernum", (1, 9, 4)))
drivers = [("kmsdrm", "0"), ("kmsdrm", "1"), ("fbcon", None)] if ver >= (2, 0, 0) else [("fbcon", None), ("directfb", None)]
os.environ.setdefault("SDL_FBDEV", "/dev/fb0")
os.environ.setdefault("SDL_NOMOUSE", "1")
for drv, drm_idx in drivers:
    try:
        if pygame.display.get_init():
            pygame.display.quit()
        os.environ["SDL_VIDEODRIVER"] = drv
        if drm_idx is not None:
            os.environ["SDL_HINT_KMSDRM_DEVICE_INDEX"] = drm_idx
        else:
            os.environ.pop("SDL_HINT_KMSDRM_DEVICE_INDEX", None)
        pygame.display.init()
        active = pygame.display.get_driver()
        if active in ("dummy", "offscreen"):
            pygame.display.quit()
            continue
        pygame.display.set_mode((720, 720))
        pygame.display.quit()
        sys.exit(0)
    except Exception:
        continue
sys.exit(1)
PY
}

if probe_console_sdl; then
  log "Direct console SDL driver verified — launching ${SHELL_SCRIPT} directly on /dev/tty1."
  export SDL_FBDEV="${SDL_FBDEV:-/dev/fb0}"
  export SDL_NOMOUSE="${SDL_NOMOUSE:-1}"
  exec /usr/bin/python3 "${SHELL_SCRIPT}"
fi

if ! command -v xinit >/dev/null 2>&1; then
  log "WARN: Direct console SDL probe failed and xinit is unavailable; attempting direct launch anyway."
  exec /usr/bin/python3 "${SHELL_SCRIPT}"
fi

log "Direct console SDL (fbcon/kmsdrm) unavailable — using bare Xorg fallback (:0 vt1 -nocursor) with 20-modesetting.conf."

cat > "${XINITRC_SHELL}" <<EOF
#!/usr/bin/env bash
export DISPLAY=:0
export SDL_VIDEODRIVER=x11
export NOVA_X11_FALLBACK=1
export NOVA_STATE_DIR="${STATE_DIR}"
export PYTHONUNBUFFERED=1
xsetroot -solid "#000000" 2>/dev/null || true
exec /usr/bin/python3 "${SHELL_SCRIPT}"
EOF
chmod 0755 "${XINITRC_SHELL}"

while true; do
  rm -f "${HANDOFF_FILE}"
  set +e
  xinit "${XINITRC_SHELL}" -- :0 vt1 -nocursor
  XRC=$?
  set -e

  if [[ -f "${HANDOFF_FILE}" ]]; then
    TARGET_ENV="$(tr -d '\r\n' < "${HANDOFF_FILE}")"
    rm -f "${HANDOFF_FILE}"
    log "Handling X11-fallback transition -> ${TARGET_ENV}"
    if [[ -x "${SESSION_MGR}" ]]; then
      set +e
      "${SESSION_MGR}" "${TARGET_ENV}"
      set -e
    fi
    sleep 0.2
    continue
  fi

  exit "${XRC}"
done
