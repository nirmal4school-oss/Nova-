#!/usr/bin/env bash
# NOVA OS — Unified Environment Session Manager (Phase 2 / Phase 6 / Phase 7)
# Switches cleanly between ARCADE, MUSIC, and DESKTOP without rebooting,
# keeping 1 GB RAM overhead strictly bounded (never auto-starting X11/Openbox/browser at boot).
# Supports crash recovery (`recover`), graceful teardown (`shutdown`), and `NOVA_STATE_DIR`
# override for non-root automated integration testing.

set -euo pipefail

STATE_DIR="${NOVA_STATE_DIR:-/run/nova}"
ENV_FILE="${STATE_DIR}/active_environment"
PREV_ENV_FILE="${STATE_DIR}/previous_environment"
SCRAPER_PAUSE_FILE="${STATE_DIR}/pause_scraper"
GAMEPLAY_LOCK_FILE="${STATE_DIR}/gameplay_active"
LOG_TAG="nova-session-manager"

mkdir -p "${STATE_DIR}"

log() {
  logger -t "${LOG_TAG}" "$*" 2>/dev/null || true
  printf '[%s] %s\n' "${LOG_TAG}" "$*"
}

record_env() {
  local next_env="$1"
  if [[ -f "${ENV_FILE}" ]]; then
    cp -f "${ENV_FILE}" "${PREV_ENV_FILE}" 2>/dev/null || true
  fi
  printf '%s\n' "${next_env}" > "${ENV_FILE}.tmp"
  mv -f "${ENV_FILE}.tmp" "${ENV_FILE}"
}

start_arcade_frontend() {
  if [[ "${NOVA_DRY_RUN:-0}" == "1" ]]; then
    log "DRY-RUN: would start EmulationStation frontend on tty1."
    return 0
  fi

  # 1. Prefer ArkOS4Clone's native systemd unit if present
  if command -v systemctl >/dev/null 2>&1 && systemctl list-unit-files emulationstation.service >/dev/null 2>&1; then
    systemctl is-active --quiet emulationstation.service || systemctl start emulationstation.service 2>/dev/null || true
    return 0
  fi

  # 2. Otherwise launch ArkOS wrapper or EmulationStation binary directly on tty1
  if ! pgrep -f "emulationstation" >/dev/null 2>&1; then
    local es_bin=""
    for candidate in /usr/bin/emulationstation.sh /usr/local/bin/emulationstation.sh /usr/bin/emulationstation /usr/local/bin/emulationstation /opt/emulationstation/emulationstation; do
      if [[ -x "${candidate}" ]]; then
        es_bin="${candidate}"
        break
      fi
    done

    if [[ -n "${es_bin}" ]]; then
      log "Starting EmulationStation (${es_bin}) on tty1..."
      if id -u ark >/dev/null 2>&1 && command -v openvt >/dev/null 2>&1; then
        openvt -c 1 -f -s -- su - ark -c "HOME=/home/ark ${es_bin}" >/var/log/nova-es.log 2>&1 &
      elif command -v openvt >/dev/null 2>&1; then
        openvt -c 1 -f -s -- "${es_bin}" >/var/log/nova-es.log 2>&1 &
      else
        "${es_bin}" >/var/log/nova-es.log 2>&1 &
      fi
    else
      log "WARN: EmulationStation binary not found on system."
    fi
  fi
}

stop_arcade_frontend() {
  if [[ "${NOVA_DRY_RUN:-0}" == "1" ]]; then
    log "DRY-RUN: would stop EmulationStation frontend if active."
    return 0
  fi
  if command -v systemctl >/dev/null 2>&1 && systemctl is-active --quiet emulationstation.service 2>/dev/null; then
    systemctl stop emulationstation.service 2>/dev/null || true
  fi
  if pgrep -f "emulationstation" >/dev/null 2>&1; then
    pkill -TERM -f "emulationstation" 2>/dev/null || true
  fi
}

stop_desktop_session() {
  if [[ "${NOVA_DRY_RUN:-0}" == "1" ]]; then
    log "DRY-RUN: would stop Openbox/Xorg if active."
    return 0
  fi
  if pgrep -x openbox >/dev/null 2>&1; then
    log "Stopping Openbox desktop session to reclaim RAM..."
    openbox --exit 2>/dev/null || pkill -TERM openbox 2>/dev/null || true
  fi
  if pgrep -x Xorg >/dev/null 2>&1; then
    pkill -TERM Xorg 2>/dev/null || true
  fi
}

pause_background_scraping() {
  touch "${SCRAPER_PAUSE_FILE}"
  if [[ "${NOVA_DRY_RUN:-0}" != "1" ]] && command -v systemctl >/dev/null 2>&1; then
    systemctl stop nova-scraper.service 2>/dev/null || true
  fi
}

resume_background_scraping() {
  rm -f "${SCRAPER_PAUSE_FILE}"
}

ensure_mpd_running() {
  if [[ "${NOVA_DRY_RUN:-0}" == "1" ]]; then
    log "DRY-RUN: would ensure mpd.service is running."
    return 0
  fi
  if command -v systemctl >/dev/null 2>&1; then
    systemctl is-active --quiet mpd.service || systemctl start mpd.service 2>/dev/null || true
  fi
}

switch_to() {
  local target="$1"
  case "${target}" in
    arcade)
      log "Switching environment -> ARCADE"
      rm -f "${GAMEPLAY_LOCK_FILE}"
      stop_desktop_session
      resume_background_scraping
      record_env "arcade"
      start_arcade_frontend
      ;;
    music)
      log "Switching environment -> MUSIC"
      rm -f "${GAMEPLAY_LOCK_FILE}"
      stop_desktop_session
      ensure_mpd_running
      record_env "music"
      ;;
    desktop)
      log "Switching environment -> DESKTOP (Debian / Openbox on-demand)"
      pause_background_scraping
      stop_arcade_frontend
      record_env "desktop"
      if [[ "${NOVA_DRY_RUN:-0}" == "1" ]]; then
        log "DRY-RUN: would launch startx /usr/bin/openbox-session"
      elif command -v startx >/dev/null 2>&1; then
        exec startx /usr/bin/openbox-session -- -nocursor
      else
        log "WARN: startx/openbox not installed on this host; falling back to ARCADE."
        record_env "arcade"
        start_arcade_frontend
        return 1
      fi
      ;;
    settings)
      log "Switching environment -> SETTINGS (lightweight NOVA shell)"
      rm -f "${GAMEPLAY_LOCK_FILE}"
      stop_desktop_session
      record_env "settings"
      ;;
    gameplay-enter)
      log "Entering emulator gameplay — pausing background scrapers and locking UI input"
      touch "${GAMEPLAY_LOCK_FILE}"
      pause_background_scraping
      ;;
    gameplay-exit)
      log "Returned from emulator gameplay — resuming ARCADE"
      rm -f "${GAMEPLAY_LOCK_FILE}"
      resume_background_scraping
      record_env "arcade"
      start_arcade_frontend
      ;;
    recover)
      log "Session crash recovery invoked — clearing locks, stopping hung desktop, returning to ARCADE"
      rm -f "${GAMEPLAY_LOCK_FILE}"
      stop_desktop_session
      resume_background_scraping
      record_env "arcade"
      start_arcade_frontend
      ;;
    shutdown)
      log "Graceful NOVA OS session teardown — pausing scrapers and stopping desktop"
      pause_background_scraping
      stop_desktop_session
      rm -f "${GAMEPLAY_LOCK_FILE}"
      ;;
    status)
      if [[ -f "${ENV_FILE}" ]]; then
        cat "${ENV_FILE}"
      else
        echo "arcade"
      fi
      ;;
    *)
      echo "Usage: $0 {arcade|music|desktop|settings|gameplay-enter|gameplay-exit|recover|shutdown|status}" >&2
      exit 2
      ;;
  esac
}

switch_to "${1:-status}"
