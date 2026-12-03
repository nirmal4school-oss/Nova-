#!/usr/bin/env bash
# NOVA OS v1.0.0 — On-Demand RK3326 Desktop Launcher (Xorg vt1 + gptokeyb + tint2 + Openbox)
# Verified on physical R36 Ultra (GR36S-MB V1.4-2025-07-30):
#   - Requires /etc/X11/Xwrapper.config (allowed_users=anybody, needs_root_rights=yes)
#   - Requires /etc/X11/xorg.conf.d/20-modesetting.conf (Driver "modesetting", AccelMethod "none")
#   - Launches xinit /tmp/nova-xinitrc -- :0 vt1 WITHOUT -nocursor (visible pointer)
#   - gptokeyb mapping:
#       Left Stick  -> Mouse pointer (mouse_scale=512, mouse_delay=16)
#       A           -> Left Click (mouse_left)
#       B           -> Right Click (mouse_right — opens NOVA Openbox menu)
#       X           -> Enter
#       Y           -> Backspace
#       L2 / R2     -> Mouse scroll wheel down / up
#       Select+Start-> Clean exit back to NOVA Shell

set -euo pipefail

ARK_USER="${NOVA_ARK_USER:-ark}"
ARK_HOME="/home/${ARK_USER}"
GPTK_CFG="/tmp/nova-desktop.gptk"
XINITRC_TMP="/tmp/nova-xinitrc"
GPTOKEYB_PID=""
LOG_TAG="nova-desktop-launch"

log() {
  logger -t "${LOG_TAG}" "$*" 2>/dev/null || true
  printf '[%s] %s\n' "${LOG_TAG}" "$*"
}

cleanup() {
  set +e
  if [[ -n "${GPTOKEYB_PID}" ]]; then
    kill -TERM "${GPTOKEYB_PID}" 2>/dev/null || true
    wait "${GPTOKEYB_PID}" 2>/dev/null || true
  fi
  pkill -TERM -x gptokeyb 2>/dev/null || true
  rm -f "${XINITRC_TMP}" "${GPTK_CFG}" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

find_gptokeyb() {
  local cand
  for cand in \
    "/opt/inttools/gptokeyb" \
    "/roms/ports/PortMaster/gptokeyb" \
    "/roms2/ports/PortMaster/gptokeyb"; do
    if [[ -x "${cand}" ]]; then
      echo "${cand}"
      return 0
    fi
  done
  if command -v gptokeyb >/dev/null 2>&1; then
    command -v gptokeyb
    return 0
  fi
  return 1
}

find_gamecontrollerdb() {
  local cand
  for cand in \
    "/usr/share/sdl2/gamecontrollerdb.txt" \
    "/opt/inttools/gamecontrollerdb.txt" \
    "/roms/ports/PortMaster/gamecontrollerdb.txt" \
    "/roms2/ports/PortMaster/gamecontrollerdb.txt"; do
    if [[ -f "${cand}" ]]; then
      echo "${cand}"
      return 0
    fi
  done
  return 1
}

write_gptk_config() {
  if [[ -f "/etc/nova/controller-desktop.gptk" ]]; then
    cp -f "/etc/nova/controller-desktop.gptk" "${GPTK_CFG}"
    chmod 0644 "${GPTK_CFG}"
    return 0
  fi
  cat > "${GPTK_CFG}" <<'EOF'
# NOVA OS v1.0.0 — Canonical R36 Ultra Controller-to-Desktop Profile (gptokeyb)
# Select + Start sends SIGTERM to openbox and returns cleanly to NOVA Shell
back = esc
start = enter
a = mouse_left
b = mouse_right
x = enter
y = backspace
l1 = leftctrl
r1 = tab
l2 = mouse_wheel_down
r2 = mouse_wheel_up
up = up
down = down
left = left
right = right
left_analog_up = mouse_movement_up
left_analog_down = mouse_movement_down
left_analog_left = mouse_movement_left
left_analog_right = mouse_movement_right
mouse_scale = 512
mouse_delay = 16
deadzone_triggers = 3000
deadzone_mode = axial
deadzone = 2000
EOF
  chmod 0644 "${GPTK_CFG}"
}

ensure_ark_openbox_config() {
  local ob_dir="${ARK_HOME}/.config/openbox"
  local tint_dir="${ARK_HOME}/.config/tint2"
  mkdir -p "${ob_dir}" "${tint_dir}"

  if [[ -f "/etc/xdg/openbox/menu.xml" ]]; then
    cp -f "/etc/xdg/openbox/menu.xml" "${ob_dir}/menu.xml"
  fi
  if [[ -f "/etc/xdg/openbox/rc.xml" && ! -f "${ob_dir}/rc.xml" ]]; then
    cp -f "/etc/xdg/openbox/rc.xml" "${ob_dir}/rc.xml"
  fi
  if [[ -f "/etc/xdg/openbox/tint2rc" && ! -f "${tint_dir}/tint2rc" ]]; then
    cp -f "/etc/xdg/openbox/tint2rc" "${tint_dir}/tint2rc"
  fi
  if id -u "${ARK_USER}" >/dev/null 2>&1; then
    chown -R "${ARK_USER}:${ARK_USER}" "${ARK_HOME}/.config" 2>/dev/null || true
  fi
}

write_xinitrc() {
  cat > "${XINITRC_TMP}" <<EOF
#!/usr/bin/env bash
export HOME="${ARK_HOME}"
export XDG_CONFIG_HOME="${ARK_HOME}/.config"
export DISPLAY=:0

xsetroot -solid "#000000" 2>/dev/null || true
if command -v tint2 >/dev/null 2>&1; then
  tint2 &
fi
exec openbox-session
EOF
  chmod 0755 "${XINITRC_TMP}"
}

if [[ "${NOVA_DRY_RUN:-0}" == "1" ]]; then
  log "DRY-RUN: would prepare ${GPTK_CFG}, ${XINITRC_TMP}, chmod 666 /dev/uinput, start gptokeyb (A=left click, B=right click, X=enter, Y=backspace, L2/R2=scroll), and run: xinit ${XINITRC_TMP} -- :0 vt1"
  exit 0
fi

if ! command -v xinit >/dev/null 2>&1 || ! command -v openbox-session >/dev/null 2>&1; then
  log "ERROR: xinit or openbox-session is not installed; cannot launch NOVA Desktop." >&2
  exit 1
fi

ensure_ark_openbox_config
write_gptk_config
write_xinitrc

# Allow virtual uinput pointer injection for gptokeyb
if [[ -e /dev/uinput ]]; then
  chmod 666 /dev/uinput 2>/dev/null || true
fi

if GPTOKEYB_BIN="$(find_gptokeyb)"; then
  log "Starting R36 Ultra controller-to-mouse bridge via ${GPTOKEYB_BIN}..."
  if GCDB="$(find_gamecontrollerdb)"; then
    export SDL_GAMECONTROLLERCONFIG_FILE="${GCDB}"
  fi
  "${GPTOKEYB_BIN}" "openbox" -c "${GPTK_CFG}" >/dev/null 2>&1 &
  GPTOKEYB_PID=$!
else
  log "WARN: gptokeyb not found in /opt/inttools or PortMaster; launching Desktop without virtual pointer."
fi

log "Launching Xorg (:0 vt1) + Openbox + tint2 (cursor enabled)..."
set +e
if id -u "${ARK_USER}" >/dev/null 2>&1 && [[ "${EUID}" -eq 0 ]]; then
  su - "${ARK_USER}" -c "xinit ${XINITRC_TMP} -- :0 vt1"
  XINIT_RC=$?
else
  xinit "${XINITRC_TMP}" -- :0 vt1
  XINIT_RC=$?
fi
set -e

log "Xorg / Openbox exited (rc=${XINIT_RC}); handing tty1 back to NOVA Shell."
exit 0
