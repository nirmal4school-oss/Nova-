#!/usr/bin/env bash
# NOVA OS — On-Demand RK3326 Desktop Launcher (Xorg vt1 + gptokeyb + tint2 + Openbox)
# Verified on physical R36 Ultra (GR36S-MB V1.4-2025-07-30):
#   - Requires /etc/X11/Xwrapper.config (allowed_users=anybody, needs_root_rights=yes)
#   - Requires /etc/X11/xorg.conf.d/20-modesetting.conf (Driver "modesetting", AccelMethod "none")
#   - Launches xinit WITHOUT -nocursor so the mouse pointer stays visible
#   - Maps Left Analog -> Mouse, A -> Left Click, B -> Right Click (Openbox menu),
#     Select + Start -> clean exit back to NOVA Shell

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

write_gptk_config() {
  cat > "${GPTK_CFG}" <<'EOF'
# NOVA OS — R36 Ultra Controller-to-Mouse Desktop Profile
# Select + Start exits Openbox cleanly and returns to NOVA Shell
back = esc
start = enter
a = mouse_left
b = mouse_right
x = mouse_middle
y = space
l1 = pageup
r1 = pagedown
l2 = leftctrl
r2 = leftalt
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
  log "DRY-RUN: would prepare ${GPTK_CFG}, ${XINITRC_TMP}, start gptokeyb, and run: xinit ${XINITRC_TMP} -- :0 vt1"
  exit 0
fi

if ! command -v xinit >/dev/null 2>&1 || ! command -v openbox-session >/dev/null 2>&1; then
  log "ERROR: xinit or openbox-session is not installed; cannot launch NOVA Desktop." >&2
  exit 1
fi

ensure_ark_openbox_config
write_gptk_config
write_xinitrc

# Allow controller virtual uinput injection for gptokeyb
if [[ -e /dev/uinput ]]; then
  chmod 666 /dev/uinput 2>/dev/null || true
fi

if GPTOKEYB_BIN="$(find_gptokeyb)"; then
  log "Starting controller-to-mouse bridge via ${GPTOKEYB_BIN}..."
  if [[ -f "/opt/inttools/gamecontrollerdb.txt" ]]; then
    export SDL_GAMECONTROLLERCONFIG_FILE="/opt/inttools/gamecontrollerdb.txt"
  elif [[ -f "/roms/ports/PortMaster/gamecontrollerdb.txt" ]]; then
    export SDL_GAMECONTROLLERCONFIG_FILE="/roms/ports/PortMaster/gamecontrollerdb.txt"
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
