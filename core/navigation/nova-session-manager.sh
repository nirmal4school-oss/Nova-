#!/usr/bin/env bash
# NOVA OS v1.0.0 — Unified Environment Session Manager (R36 Ultra / RK3326)
# Coordinates foreground switching across MUSIC (nova_shell.py), ARCADE (EmulationStation),
# DESKTOP (on-demand Xorg vt1 + Openbox + tint2), and SETTINGS without rebooting, while
# strictly bounding 1 GB RAM overhead (never auto-starting X11/Openbox at boot).
# Preserves `NOVA_DRY_RUN=1` and `NOVA_STATE_DIR` overrides for automated CI testing.

set -euo pipefail

STATE_DIR="${NOVA_STATE_DIR:-/run/nova}"
ENV_FILE="${STATE_DIR}/active_environment"
PREV_ENV_FILE="${STATE_DIR}/previous_environment"
SCRAPER_PAUSE_FILE="${STATE_DIR}/pause_scraper"
GAMEPLAY_LOCK_FILE="${STATE_DIR}/gameplay_active"
DESKTOP_LAUNCHER="${NOVA_DESKTOP_LAUNCHER:-/opt/nova/bin/nova-desktop-launch.sh}"
ES_SCRIPT="${NOVA_ES_SCRIPT:-/usr/bin/emulationstation.sh}"
ARK_USER="${NOVA_ARK_USER:-ark}"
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
    log "DRY-RUN: would stop Openbox/Xorg/gptokeyb if active."
    return 0
  fi
  if pgrep -x gptokeyb >/dev/null 2>&1; then
    pkill -TERM -x gptokeyb 2>/dev/null || true
  fi
  if pgrep -x openbox >/dev/null 2>&1; then
    log "Stopping Openbox desktop session to reclaim RAM..."
    openbox --exit 2>/dev/null || pkill -TERM -x openbox 2>/dev/null || true
  fi
  if pgrep -x Xorg >/dev/null 2>&1; then
    pkill -TERM -x Xorg 2>/dev/null || true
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

release_audio_for_gameplay() {
  if [[ "${NOVA_DRY_RUN:-0}" == "1" ]]; then
    log "DRY-RUN: would pause MPD (mpc pause) and stop librespot.service to free audio & RAM for RetroArch."
    return 0
  fi
  if command -v mpc >/dev/null 2>&1; then
    mpc pause >/dev/null 2>&1 || true
  fi
  if command -v systemctl >/dev/null 2>&1 && systemctl is-active --quiet librespot.service 2>/dev/null; then
    log "Stopping librespot.service to yield ALSA device and RAM to EmulationStation/RetroArch..."
    systemctl stop librespot.service 2>/dev/null || true
  fi
}

run_arcade_foreground() {
  log "Launching ARCADE foreground session (EmulationStation as user ${ARK_USER} on tty1)..."
  stop_desktop_session
  release_audio_for_gameplay
  touch "${GAMEPLAY_LOCK_FILE}"
  pause_background_scraping
  record_env "arcade"

  if [[ "${NOVA_DRY_RUN:-0}" == "1" ]]; then
    log "DRY-RUN: would run ${ES_SCRIPT} as ${ARK_USER} on /dev/tty1 and return to MUSIC on exit."
    return 0
  fi

  local es_bin="${ES_SCRIPT}"
  if [[ ! -x "${es_bin}" ]]; then
    for cand in /usr/bin/emulationstation.sh /usr/local/bin/emulationstation.sh /usr/bin/emulationstation /usr/local/bin/emulationstation; do
      if [[ -x "${cand}" ]]; then
        es_bin="${cand}"
        break
      fi
    done
  fi

  if [[ ! -x "${es_bin}" ]]; then
    log "ERROR: EmulationStation launcher missing at ${ES_SCRIPT}; returning to MUSIC."
    rm -f "${GAMEPLAY_LOCK_FILE}"
    resume_background_scraping
    record_env "music"
    return 1
  fi

  printf '\033[H\033[2J' >/dev/tty1 2>/dev/null || true
  set +e
  if id -u "${ARK_USER}" >/dev/null 2>&1; then
    if command -v runuser >/dev/null 2>&1; then
      runuser -u "${ARK_USER}" -- env HOME="/home/${ARK_USER}" TERM=linux "${es_bin}" </dev/tty1 >/dev/tty1 2>&1
    else
      su - "${ARK_USER}" -c "${es_bin}" </dev/tty1 >/dev/tty1 2>&1
    fi
  else
    "${es_bin}" </dev/tty1 >/dev/tty1 2>&1
  fi
  local es_rc=$?
  set -e

  log "EmulationStation exited (rc=${es_rc}) — returning cleanly to NOVA MUSIC."
  rm -f "${GAMEPLAY_LOCK_FILE}"
  resume_background_scraping
  ensure_mpd_running
  record_env "music"
  return 0
}

switch_to() {
  local target="$1"
  case "${target}" in
    arcade-foreground)
      run_arcade_foreground
      ;;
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
      log "Switching environment -> DESKTOP (On-demand Xorg vt1 + Openbox + tint2)"
      pause_background_scraping
      record_env "desktop"
      if [[ "${NOVA_DRY_RUN:-0}" == "1" ]]; then
        log "DRY-RUN: would execute ${DESKTOP_LAUNCHER}"
        return 0
      fi
      if [[ -x "${DESKTOP_LAUNCHER}" ]]; then
        set +e
        "${DESKTOP_LAUNCHER}"
        local desk_rc=$?
        set -e
        log "Desktop session exited (rc=${desk_rc}) — reclaiming RAM and returning to MUSIC."
        stop_desktop_session
        resume_background_scraping
        ensure_mpd_running
        record_env "music"
      else
        log "WARN: Desktop launcher not found at ${DESKTOP_LAUNCHER}; falling back to MUSIC."
        record_env "music"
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
      log "Entering emulator gameplay — pausing MPD/librespot, pausing background scrapers, and locking UI input"
      release_audio_for_gameplay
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
        echo "music"
      fi
      ;;
    *)
      echo "Usage: $0 {arcade-foreground|arcade|music|desktop|settings|gameplay-enter|gameplay-exit|recover|shutdown|status}" >&2
      exit 2
      ;;
  esac
}

switch_to "${1:-status}"
