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
      record_env "desktop"
      if [[ "${NOVA_DRY_RUN:-0}" == "1" ]]; then
        log "DRY-RUN: would launch startx /usr/bin/openbox-session"
      elif command -v startx >/dev/null 2>&1; then
        exec startx /usr/bin/openbox-session -- -nocursor
      else
        log "WARN: startx/openbox not installed on this host; falling back to ARCADE."
        record_env "arcade"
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
      ;;
    recover)
      log "Session crash recovery invoked — clearing locks, stopping hung desktop, returning to ARCADE"
      rm -f "${GAMEPLAY_LOCK_FILE}"
      stop_desktop_session
      resume_background_scraping
      record_env "arcade"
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
