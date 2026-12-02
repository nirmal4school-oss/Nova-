#!/usr/bin/env bash
# NOVA OS — Real Linux Hardware & System Settings Control Bridge
# Provides least-privilege system control for Arcade, Music, Desktop & Quick Menu:
#   volume | brightness | wifi | power | storage | sysinfo
# Supports --dry-run for safe host validation without touching host hardware.

set -euo pipefail

DRY_RUN=0
if [[ "${1:-}" == "--dry-run" ]]; then
  DRY_RUN=1
  shift
fi

CMD="${1:-sysinfo}"
ARG1="${2:-}"

run_or_echo() {
  if [[ "$DRY_RUN" -eq 1 ]]; then
    echo "[dry-run] $*"
  else
    "$@"
  fi
}

clamp_int() {
  local val="$1" min="$2" max="$3"
  if ! [[ "$val" =~ ^[0-9]+$ ]]; then
    echo "ERROR: Expected integer value, got '$val'" >&2
    exit 2
  fi
  if (( val < min )); then val="$min"; fi
  if (( val > max )); then val="$max"; fi
  echo "$val"
}

case "$CMD" in
  volume)
    if [[ -z "$ARG1" ]]; then
      if command -v amixer >/dev/null 2>&1; then
        amixer sget Playback 2>/dev/null || amixer sget Master 2>/dev/null || echo "ALSA mixer unavailable"
      else
        echo "amixer not installed"
      fi
      exit 0
    fi
    PCT="$(clamp_int "$ARG1" 0 100)"
    if command -v amixer >/dev/null 2>&1 || [[ "$DRY_RUN" -eq 1 ]]; then
      run_or_echo amixer -q sset Playback "${PCT}%"
    else
      echo "ERROR: amixer not available on host" >&2
      exit 1
    fi
    ;;

  brightness)
    BL_DIR="$(find /sys/class/backlight -mindepth 1 -maxdepth 1 2>/dev/null | head -n 1 || true)"
    if [[ -z "$ARG1" ]]; then
      if [[ -n "$BL_DIR" && -r "$BL_DIR/brightness" && -r "$BL_DIR/max_brightness" ]]; then
        CUR="$(cat "$BL_DIR/brightness")"
        MAX="$(cat "$BL_DIR/max_brightness")"
        echo "backlight=${BL_DIR} current=${CUR} max=${MAX}"
      else
        echo "backlight=unavailable"
      fi
      exit 0
    fi
    PCT="$(clamp_int "$ARG1" 10 100)"
    if [[ "$DRY_RUN" -eq 1 ]]; then
      echo "[dry-run] set backlight ${PCT}% via /sys/class/backlight/*/brightness"
      exit 0
    fi
    if [[ -z "$BL_DIR" || ! -w "$BL_DIR/brightness" ]]; then
      echo "ERROR: No writable /sys/class/backlight device found" >&2
      exit 1
    fi
    MAX="$(cat "$BL_DIR/max_brightness")"
    RAW=$(( (MAX * PCT) / 100 ))
    (( RAW < 1 )) && RAW=1
    printf '%s\n' "$RAW" > "$BL_DIR/brightness"
    ;;

  wifi)
    SUB="${ARG1:-status}"
    case "$SUB" in
      on)     run_or_echo nmcli radio wifi on ;;
      off)    run_or_echo nmcli radio wifi off ;;
      scan)   run_or_echo nmcli -t -f SSID,SIGNAL,SECURITY dev wifi list ;;
      status)
        if command -v nmcli >/dev/null 2>&1; then
          nmcli -t -f WIFI,STATE general status
        else
          echo "nmcli=unavailable"
        fi
        ;;
      *)
        echo "Usage: nova-sysctl.sh wifi [status|on|off|scan]" >&2
        exit 2
        ;;
    esac
    ;;

  power)
    SUB="${ARG1:-status}"
    case "$SUB" in
      status)
        BAT_DIR="$(find /sys/class/power_supply -maxdepth 1 -iname "*bat*" 2>/dev/null | head -n 1 || true)"
        if [[ -n "$BAT_DIR" ]]; then
          echo "battery_dir=${BAT_DIR}"
          echo "capacity=$(cat "$BAT_DIR/capacity" 2>/dev/null || echo unknown)"
          echo "status=$(cat "$BAT_DIR/status" 2>/dev/null || echo unknown)"
        else
          echo "battery=unavailable"
        fi
        ;;
      reboot)
        run_or_echo sync
        run_or_echo systemctl reboot
        ;;
      shutdown|poweroff)
        run_or_echo sync
        run_or_echo systemctl poweroff
        ;;
      *)
        echo "Usage: nova-sysctl.sh power [status|reboot|shutdown]" >&2
        exit 2
        ;;
    esac
    ;;

  storage)
    df -h / /boot /roms 2>/dev/null || df -h /
    ;;

  gpu)
    echo "=== NOVA OS GPU & Graphics Diagnostics ==="
    if ls /dev/dri/card* >/dev/null 2>&1; then
      echo "drm_devices=$(ls /dev/dri/card* 2>/dev/null | tr '\n' ' ')"
    else
      echo "drm_devices=unavailable"
    fi
    if [[ -d /sys/class/drm ]]; then
      for card in /sys/class/drm/card*/device/uevent; do
        if [[ -r "$card" ]]; then
          echo "drm_uevent=${card}:$(grep -E '^(DRIVER|OF_COMPATIBLE_0)=' "$card" | tr '\n' ' ')"
        fi
      done
    fi
    RENDERER="unavailable"
    if command -v es2_info >/dev/null 2>&1; then
      RENDERER="$(es2_info 2>/dev/null | awk -F': ' '/GL_RENDERER/ {print $2; exit}' || echo unavailable)"
    elif command -v glxinfo >/dev/null 2>&1; then
      RENDERER="$(glxinfo -B 2>/dev/null | awk -F': ' '/OpenGL renderer string/ {print $2; exit}' || echo unavailable)"
    fi
    echo "gl_renderer=${RENDERER}"
    if echo "${RENDERER}" | grep -qiE 'mali|panfrost'; then
      echo "acceleration_mode=hardware"
    elif echo "${RENDERER}" | grep -qiE 'llvmpipe|softpipe|swrast|swiftshader'; then
      echo "acceleration_mode=software-fallback"
    else
      echo "acceleration_mode=unverified"
    fi
    ;;

  diagnostics)
    echo "=== NOVA OS Real System Diagnostics ==="
    echo "kernel=$(uname -sr)"
    echo "arch=$(uname -m)"
    if [[ -r /proc/device-tree/model ]]; then
      echo "dt_model=$(tr '\0' ' ' < /proc/device-tree/model)"
    else
      echo "dt_model=unavailable"
    fi
    if [[ -r /proc/loadavg ]]; then
      echo "cpu_load=$(awk '{print $1, $2, $3}' /proc/loadavg)"
    fi
    if [[ -r /proc/meminfo ]]; then
      grep -E '^(MemTotal|MemAvailable|SwapTotal|SwapFree):' /proc/meminfo || true
    fi
    THERM_FILE="$(find /sys/class/thermal -name temp 2>/dev/null | head -n 1 || true)"
    if [[ -n "$THERM_FILE" && -r "$THERM_FILE" ]]; then
      echo "thermal_millic=$(cat "$THERM_FILE")"
    else
      echo "thermal_millic=unavailable"
    fi
    echo "active_session=$(cat "${NOVA_STATE_DIR:-/run/nova}/active_environment" 2>/dev/null || echo unknown)"
    ;;

  sysinfo)
    echo "kernel=$(uname -sr)"
    echo "arch=$(uname -m)"
    if [[ -r /proc/device-tree/model ]]; then
      echo "dt_model=$(tr '\0' ' ' < /proc/device-tree/model)"
    else
      echo "dt_model=unavailable"
    fi
    if [[ -r /proc/meminfo ]]; then
      grep -E '^(MemTotal|MemAvailable|SwapTotal):' /proc/meminfo || true
    fi
    ;;

  *)
    echo "Usage: nova-sysctl.sh [--dry-run] <volume|brightness|wifi|power|storage|gpu|diagnostics|sysinfo> [arg]" >&2
    exit 2
    ;;
esac
