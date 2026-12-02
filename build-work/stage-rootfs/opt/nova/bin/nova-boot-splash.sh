#!/usr/bin/env bash
# NOVA OS — Lightweight Non-Blocking Boot Splash (Phase 7)
# Never blocks boot, never modifies DRM/FB mode registers, degrades cleanly if /dev/tty1 unavailable.

set -u

TTY_TARGET="${NOVA_BOOT_TTY:-/dev/tty1}"
VERSION_FILE="${NOVA_VERSION_FILE:-/etc/nova/version}"
NOVA_VER="0.1.0-alpha"

if [[ -r "${VERSION_FILE}" ]]; then
  # shellcheck disable=SC1090
  source "${VERSION_FILE}" 2>/dev/null || true
  NOVA_VER="${NOVA_VERSION:-${NOVA_VER}}"
fi

if [[ -w "${TTY_TARGET}" ]]; then
  {
    printf '\033[2J\033[H\033[?25l'
    printf '\n\n\n\n'
    printf '          N O V A   O S\n'
    printf '          R36 Ultra · %s\n' "${NOVA_VER}"
    printf '          Starting system services...\n'
  } > "${TTY_TARGET}" 2>/dev/null || true
fi

exit 0
