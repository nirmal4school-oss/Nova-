#!/usr/bin/env bash
# NOVA OS — Lightweight Battery & Thermal Guard (Phase 2 / Phase 7)
# Reads /sys/class/power_supply/* strictly read-only. Never writes GPIO/PMIC registers.
# Supports `--once` for automated testing or systemd timer execution.

set -u

LOG_TAG="nova-power-monitor"
WARN_PCT="${NOVA_LOW_BAT_WARN:-15}"
CRIT_PCT="${NOVA_CRIT_BAT_SHUTDOWN:-5}"
POWER_SYSFS_ROOT="${NOVA_POWER_SYSFS:-/sys/class/power_supply}"
POLL_SEC="${NOVA_POWER_POLL_SEC:-30}"
MODE="${1:-loop}"

log() {
  logger -t "${LOG_TAG}" "$*" 2>/dev/null || true
  printf '[%s] %s\n' "${LOG_TAG}" "$*"
}

check_battery_once() {
  local bat_dir=""
  for candidate in "${POWER_SYSFS_ROOT}"/*; do
    if [[ -d "${candidate}" ]] && [[ -r "${candidate}/type" ]]; then
      if grep -qi "Battery" "${candidate}/type" 2>/dev/null; then
        bat_dir="${candidate}"
        break
      fi
    fi
  done

  if [[ -z "${bat_dir}" ]]; then
    log "INFO: No battery power_supply sysfs node found under ${POWER_SYSFS_ROOT}."
    return 0
  fi

  local cap status
  cap="$(cat "${bat_dir}/capacity" 2>/dev/null || echo "")"
  status="$(cat "${bat_dir}/status" 2>/dev/null || echo "Unknown")"

  if ! [[ "${cap}" =~ ^[0-9]+$ ]]; then
    log "WARN: Non-numeric battery capacity reading from ${bat_dir}."
    return 0
  fi

  if [[ "${status}" == "Discharging" ]]; then
    if (( cap <= CRIT_PCT )); then
      log "CRITICAL: Battery at ${cap}% (<= ${CRIT_PCT}%) while discharging. Initiating graceful shutdown."
      if [[ "${NOVA_DRY_RUN:-0}" != "1" ]] && command -v systemctl >/dev/null 2>&1; then
        /opt/nova/bin/nova-session-manager.sh shutdown 2>/dev/null || true
        systemctl poweroff
      fi
      return 2
    elif (( cap <= WARN_PCT )); then
      log "WARN: Low battery (${cap}%, status=${status})."
      return 1
    fi
  fi

  return 0
}

if [[ "${MODE}" == "--once" ]]; then
  check_battery_once
  exit $?
fi

while true; do
  check_battery_once || true
  sleep "${POLL_SEC}"
done
