#!/usr/bin/env bash
# NOVA OS — Debian ARM64 Package Manager Bridge (`nova-pkg.sh`)
# Backed by dpkg-query, apt-cache, and apt-get for the Pocket PC Desktop environment.
#
# Safety guarantees:
# - Strict Debian package name validation (prevents command/flag injection).
# - Privileged/destructive operations (install, remove, update) require explicit `--yes`
#   confirmation (and root privileges unless --dry-run is active).
# - Supports `--dry-run` for non-destructive automated host validation.

set -euo pipefail

DRY_RUN=0
CONFIRMED=0
ARGS=()

for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY_RUN=1 ;;
    --yes|-y)  CONFIRMED=1 ;;
    *)         ARGS+=("$arg") ;;
  esac
done

CMD="${ARGS[0]:-help}"
PKG="${ARGS[1]:-}"

validate_pkg_name() {
  local name="$1"
  if [[ -z "$name" ]] || ! [[ "$name" =~ ^[a-z0-9][a-z0-9+.-]+$ ]]; then
    echo "ERROR: Invalid Debian package name '${name}'." >&2
    exit 2
  fi
}

require_confirmation() {
  local action="$1"
  if [[ "$CONFIRMED" -ne 1 ]]; then
    echo "CONFIRMATION REQUIRED: Refusing to execute '${action}' without explicit --yes confirmation." >&2
    exit 3
  fi
  if [[ "$DRY_RUN" -ne 1 && "${EUID:-$(id -u)}" -ne 0 ]]; then
    echo "ERROR: '${action}' requires root privileges (use sudo or polkit)." >&2
    exit 4
  fi
}

run_or_echo() {
  if [[ "$DRY_RUN" -eq 1 ]]; then
    echo "[dry-run] $*"
  else
    "$@"
  fi
}

case "$CMD" in
  installed)
    if command -v dpkg-query >/dev/null 2>&1; then
      dpkg-query -W -f='${Package}\t${Version}\t${Installed-Size}\n' | head -n 100
    else
      echo "dpkg-query=unavailable"
    fi
    ;;

  search)
    if [[ -z "$PKG" ]]; then
      echo "Usage: nova-pkg.sh search <keyword>" >&2
      exit 2
    fi
    if [[ "$DRY_RUN" -eq 1 ]]; then
      echo "[dry-run] apt-cache search -- ${PKG}"
    elif command -v apt-cache >/dev/null 2>&1; then
      apt-cache search -- "$PKG" | head -n 50
    else
      echo "apt-cache=unavailable"
    fi
    ;;

  info)
    validate_pkg_name "$PKG"
    if [[ "$DRY_RUN" -eq 1 ]]; then
      echo "[dry-run] apt-cache show -- ${PKG}"
    elif command -v apt-cache >/dev/null 2>&1; then
      apt-cache show -- "$PKG"
    else
      echo "apt-cache=unavailable"
    fi
    ;;

  update)
    require_confirmation "apt-get update"
    run_or_echo apt-get update
    ;;

  install)
    validate_pkg_name "$PKG"
    require_confirmation "install ${PKG}"
    run_or_echo env DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends "$PKG"
    ;;

  remove)
    validate_pkg_name "$PKG"
    require_confirmation "remove ${PKG}"
    run_or_echo env DEBIAN_FRONTEND=noninteractive apt-get remove -y "$PKG"
    ;;

  help|-h|--help)
    cat <<EOF
Usage: nova-pkg.sh [--dry-run] [--yes] <command> [package]
Commands:
  installed               List installed Debian packages via dpkg-query
  search <keyword>        Search available ARM64 Debian packages via apt-cache
  info <package>          Show package metadata and dependencies
  update --yes            Refresh APT package index (requires confirmation)
  install <pkg> --yes     Install package with --no-install-recommends (requires confirmation)
  remove <pkg> --yes      Uninstall package safely (requires confirmation)
EOF
    ;;

  *)
    echo "ERROR: Unknown nova-pkg command '${CMD}'." >&2
    exit 2
    ;;
esac
