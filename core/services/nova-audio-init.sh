#!/usr/bin/env bash
# NOVA OS — Audio Initialization Service Script (Phase 2)
# Configures ALSA playback path safely (RK817 SPK_HP default when present)
# without failing boot if audio controls differ across kernel revisions.

set -u

LOG_TAG="nova-audio-init"
DEFAULT_VOL="${NOVA_DEFAULT_VOLUME:-70%}"

log() {
  logger -t "${LOG_TAG}" "$*" 2>/dev/null || true
  printf '[%s] %s\n' "${LOG_TAG}" "$*"
}

if ! command -v amixer >/dev/null 2>&1; then
  log "WARN: amixer not found; skipping ALSA initialization."
  exit 0
fi

# Restore saved ALSA state if present (preserves user's last volume/routing)
if command -v alsactl >/dev/null 2>&1 && [[ -f /var/lib/alsa/asound.state ]]; then
  if alsactl restore 2>/dev/null; then
    log "Restored saved ALSA state from /var/lib/alsa/asound.state."
    exit 0
  fi
fi

# Safe fallback for RK817 codec (verified on upstream GR36S-MB V1.4 beta notes)
if amixer scontrols 2>/dev/null | grep -qi "Playback Path"; then
  amixer sset 'Playback Path' 'SPK_HP' 2>/dev/null || true
  log "Set ALSA Playback Path -> SPK_HP."
fi

for ctl in Master Playback PCM; do
  if amixer scontrols 2>/dev/null | grep -qi "'${ctl}'"; then
    amixer sset "${ctl}" "${DEFAULT_VOL}" unmute 2>/dev/null || true
    log "Initialized ALSA control ${ctl} to ${DEFAULT_VOL}."
    break
  fi
done

exit 0
