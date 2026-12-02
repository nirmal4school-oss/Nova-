#!/usr/bin/env bash
# NOVA OS — Unified Environment Session Manager (Phase 2 / Phase 6 / Phase 7)
# Switches cleanly between ARCADE, MUSIC, and DESKTOP without rebooting,
# keeping 1 GB RAM overhead strictly bounded (never auto-starting X11/Openbox/browser at boot).

set -euo pipefail

STATE_DIR="/run/nova"
ENV_FILE="${STATE_DIR}/active_environment"
SCRAPER_PAUSE_FILE="${STATE_DIR}/pause_scraper"
LOG_TAG="nova-session-manager"

mkdir -p "${STATE_DIR}"

log() {
  logger -t "${LOG_TAG}" "$*" 2>/dev/null || true
  printf '[%s] %s\n' "${LOG_TAG}" "$*"
}

stop_desktop_session() {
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
  systemctl stop nova-scraper.service 2>/dev/null || true
}

resume_background_scraping() {
  rm -f "${SCRAPER_PAUSE_FILE}"
}

ensure_mpd_running() {
  if command -v systemctl >/dev/null 2>&1; then
    systemctl is-active --quiet mpd.service || systemctl start mpd.service 2>/dev/null || true
  fi
}

switch_to() {
  local target="$1"
  case "${target}" in
    arcade)
      log "Switching environment -> ARCADE"
      stop_desktop_session
      resume_background_scraping
      printf 'arcade\n' > "${ENV_FILE}"
      ;;
    music)
      log "Switching environment -> MUSIC"
      stop_desktop_session
      ensure_mpd_running
      printf 'music\n' > "${ENV_FILE}"
      ;;
    desktop)
      log "Switching environment -> DESKTOP (Debian / Openbox on-demand)"
      pause_background_scraping
      printf 'desktop\n' > "${ENV_FILE}"
      if command -v startx >/dev/null 2>&1; then
        exec startx /usr/bin/openbox-session -- -nocursor
      else
        log "WARN: startx/openbox not installed on this host."
      fi
      ;;
    gameplay-enter)
      log "Entering emulator gameplay — pausing background scrapers and releasing UI caches"
      pause_background_scraping
      ;;
    gameplay-exit)
      log "Returned from emulator gameplay — resuming ARCADE"
      resume_background_scraping
      printf 'arcade\n' > "${ENV_FILE}"
      ;;
    status)
      if [[ -f "${ENV_FILE}" ]]; then
        cat "${ENV_FILE}"
      else
        echo "arcade"
      fi
      ;;
    *)
      echo "Usage: $0 {arcade|music|desktop|gameplay-enter|gameplay-exit|status}" >&2
      exit 2
      ;;
  esac
}

switch_to "${1:-status}"
