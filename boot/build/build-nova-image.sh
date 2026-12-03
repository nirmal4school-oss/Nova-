#!/usr/bin/env bash
# NOVA OS v1.0.0 — Turnkey Reproducible Firmware Image Builder (R36 Ultra / RK3326)
# Produces: build-dist/NOVA-R36Ultra.img, NOVA-R36Ultra.img.xz, NOVA-R36Ultra.img.sha256, build-manifest.json, build log
#
# Modes:
#   --check-env               Verify host kernel, loop devices, and required Linux packages (read-only)
#   --smoke-test              Non-root validation of config, all NOVA overlay files, systemd units, Python & JSON
#   --validate-stage          Non-root end-to-end lean rootfs overlay staging + X11 configs + EASYROMS ports + symlinks
#   --fetch-base              Download & SHA-256 verify pinned UPSTREAM_BASE_URL into build-inputs/
#   --dry-run                 Validate config, overlay paths, and report host readiness without mounting
#   --build                   Execute full reproducible image build on an x86_64 Linux host (requires root)
#   --with-apt                During --build, install NOVA_APT_PACKAGES inside qemu-aarch64-static chroot
#   --allow-experimental-dtb  Explicit opt-in if V1.4 DTB is still under beta testing
#
# SAFETY RULES:
# - Never writes to /dev/sd*, /dev/mmcblk*, or physical SD cards.
# - Operates strictly on a working copy inside ./build-work/ and outputs to ./build-dist/.
# - Rejects any *r36ultrax* DTB to prevent mixing R36 Ultra with R36 Ultra X.
# - Keeps rootfs lean (no uncompiled TypeScript .ts files copied into /opt/nova/runtime/).
# - Bakes RK3326 hardware-verified Xorg modesetting (AccelMethod none), Xwrapper.config,
#   disables emulationstation.service, enables nova-session.service on tty1, and stages
#   EASYROMS/ports emergency recovery launchers.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
CONFIG_FILE="${SCRIPT_DIR}/nova-build.conf"

# shellcheck source=nova-build.conf
source "${CONFIG_FILE}"

MODE="check-env"
ALLOW_EXPERIMENTAL_DTB="0"
WITH_APT="0"

for arg in "$@"; do
  case "${arg}" in
    --check-env) MODE="check-env" ;;
    --smoke-test) MODE="smoke-test" ;;
    --validate-stage) MODE="validate-stage" ;;
    --fetch-base) MODE="fetch-base" ;;
    --dry-run) MODE="dry-run" ;;
    --build) MODE="build" ;;
    --with-apt) WITH_APT="1" ;;
    --allow-experimental-dtb) ALLOW_EXPERIMENTAL_DTB="1" ;;
    -h|--help)
      echo "Usage: $0 [--check-env | --smoke-test | --validate-stage | --fetch-base | --dry-run | --build] [--with-apt] [--allow-experimental-dtb]"
      exit 0
      ;;
    *)
      echo "ERROR: Unknown argument: ${arg}" >&2
      exit 2
      ;;
  esac
done

REQUIRED_TOOLS=(
  losetup
  kpartx
  sfdisk
  parted
  mkfs.vfat
  mkfs.exfat
  btrfs
  fsck.vfat
  fsck.exfat
  xz
  sha256sum
  rsync
  dtc
  qemu-aarch64-static
)

# Lean R36 Ultra target overlay — native Python/SDL2 shell, Bash services, shared JSON config, Openbox & systemd units
OVERLAY_FILES=(
  "core/ui/nova_shell.py"
  "core/navigation/nova-session-manager.sh"
  "core/navigation/nova-desktop-launch.sh"
  "core/navigation/systemd/nova-session.service"
  "core/desktop/openbox/menu.xml"
  "core/desktop/openbox/rc.xml"
  "core/desktop/openbox/autostart"
  "core/desktop/openbox/tint2rc"
  "core/desktop/openbox/controller-desktop.gptk"
  "core/services/nova-sysctl.sh"
  "core/services/nova-pkg.sh"
  "core/services/99-nova-r36ultra.rules"
  "core/services/nova-audio-init.sh"
  "core/services/nova-audio.service"
  "core/services/nova-power-monitor.sh"
  "core/services/nova-power.service"
  "core/services/nova-boot-splash.sh"
  "core/services/nova-boot-splash.service"
  "core/services/nova-firstboot.service"
  "core/settings/default-settings.json"
  "arcade/library/schema.sql"
  "music/playback/mpd.conf"
  "hardware/device-profiles/r36-ultra-profile.json"
  "hardware/evidence/emuelec-evidence-inventory.json"
  "hardware/probes/nova-r36ultra-probe.sh"
  "boot/partitions/r36-ultra-32gb.sfdisk.tmpl"
  "boot/profiles/r36-ultra-boot.ini.tmpl"
)

check_host_environment() {
  local missing=()
  local loop_ok="yes"

  echo "=== NOVA OS Build Host Capability Check ==="
  echo "Kernel : $(uname -a)"
  echo "Arch   : $(uname -m)"

  if [[ "$(uname -m)" != "x86_64" ]]; then
    echo "WARN: Build pipeline is validated for x86_64 Linux hosts (detected $(uname -m))."
  fi

  if ! ls /dev/loop* >/dev/null 2>&1; then
    loop_ok="no"
    echo "BLOCKER: /dev/loop* devices are unavailable (sandbox/container restriction such as gVisor)."
  else
    echo "OK: Loop devices present."
  fi

  for tool in "${REQUIRED_TOOLS[@]}"; do
    if ! command -v "${tool}" >/dev/null 2>&1; then
      missing+=("${tool}")
    fi
  done

  if (( ${#missing[@]} > 0 )); then
    echo "BLOCKER: Missing required host packages/binaries: ${missing[*]}"
    echo "Install on Ubuntu/Debian x86_64:"
    echo "  sudo apt-get update && sudo apt-get install -y kpartx parted dosfstools exfatprogs btrfs-progs xz-utils p7zip-full rsync device-tree-compiler qemu-user-static"
  else
    echo "OK: All required host tools installed."
  fi

  if [[ "${loop_ok}" != "yes" ]] || (( ${#missing[@]} > 0 )); then
    return 1
  fi
  return 0
}

validate_overlays() {
  local missing_count=0
  for rel in "${OVERLAY_FILES[@]}"; do
    if [[ ! -f "${REPO_ROOT}/${rel}" ]]; then
      echo "ERROR: Required NOVA OS overlay asset missing: ${rel}" >&2
      missing_count=$((missing_count + 1))
    fi
  done
  if (( missing_count > 0 )); then
    return 1
  fi
  echo "OK: All ${#OVERLAY_FILES[@]} lean NOVA OS overlay source files verified."
}

validate_config_and_units() {
  if [[ -z "${NOVA_VERSION}" || -z "${NOVA_OUTPUT_NAME}" || -z "${NOVA_OUTPUT_ARCHIVE}" ]]; then
    echo "ERROR: Required NOVA build variables missing in nova-build.conf" >&2
    return 1
  fi
  if (( PART_BOOT_SIZE_MIB < 128 || PART_ROOTFS_SIZE_MIB < 4096 )); then
    echo "ERROR: Partition sizes in nova-build.conf are below safe minimum thresholds." >&2
    return 1
  fi
  if echo "${TARGET_KERNEL_DTB} ${TARGET_DTB_INSTALL_NAME}" | grep -qi 'r36ultrax'; then
    echo "ERROR: Refusing R36 Ultra X DTB for standard R36 Ultra build! Never mix R36 Ultra and R36 Ultra X." >&2
    return 1
  fi

  for unit in \
    "${REPO_ROOT}/core/navigation/systemd/nova-session.service" \
    "${REPO_ROOT}/core/services/nova-audio.service" \
    "${REPO_ROOT}/core/services/nova-power.service" \
    "${REPO_ROOT}/core/services/nova-boot-splash.service" \
    "${REPO_ROOT}/core/services/nova-firstboot.service"; do
    if ! grep -q '^\[Unit\]' "${unit}" || ! grep -q '^\[Service\]' "${unit}" || ! grep -q '^\[Install\]' "${unit}"; then
      echo "ERROR: Malformed systemd unit file: ${unit}" >&2
      return 1
    fi
  done
  echo "OK: Build configuration and all 5 systemd service units validated."
}

# Install emergency recovery launchers onto EASYROMS/ports (and staged preview rootfs)
install_easyroms_recovery_launchers() {
  local ports_dir="$1"
  install -d "${ports_dir}"

  cat > "${ports_dir}/NOVA Desktop.sh" <<'EOF'
#!/usr/bin/env bash
# NOVA OS Recovery Launcher — On-demand Xorg vt1 + Openbox + tint2 Desktop
set -euo pipefail
exec /opt/nova/bin/nova-desktop-launch.sh
EOF
  chmod 0755 "${ports_dir}/NOVA Desktop.sh"

  cat > "${ports_dir}/NOVA Hardware Probe.sh" <<'EOF'
#!/usr/bin/env bash
# NOVA OS Recovery Launcher — Read-Only R36 Ultra Hardware Evidence Probe
set -euo pipefail
OUT_DIR="/roms/nova-probe"
mkdir -p "${OUT_DIR}"
LOG_FILE="${OUT_DIR}/r36ultra-probe-$(date +%Y%m%d-%H%M%S).txt"
/opt/nova/bin/nova-r36ultra-probe.sh | tee "${LOG_FILE}"
echo ""
echo "Saved read-only hardware probe log to: ${LOG_FILE}"
sleep 3
EOF
  chmod 0755 "${ports_dir}/NOVA Hardware Probe.sh"
}

# Shared lean rootfs overlay installer used by BOTH --validate-stage (non-root) and --build (root)
install_nova_rootfs_overlay() {
  local target_root="$1"

  install -d \
    "${target_root}/opt/nova/bin" \
    "${target_root}/opt/nova/ui" \
    "${target_root}/opt/nova/config" \
    "${target_root}/opt/nova/arcade" \
    "${target_root}/etc/nova" \
    "${target_root}/etc/X11/xorg.conf.d" \
    "${target_root}/etc/udev/rules.d" \
    "${target_root}/etc/xdg/openbox" \
    "${target_root}/home/ark/.config/openbox" \
    "${target_root}/home/ark/.config/tint2" \
    "${target_root}/var/lib/nova/mpd/playlists" \
    "${target_root}/etc/systemd/system/multi-user.target.wants" \
    "${target_root}/etc/systemd/system/sysinit.target.wants"

  # Native 720x720 SDL2 (Pygame) NOVA Shell
  install -m 0755 "${REPO_ROOT}/core/ui/nova_shell.py" "${target_root}/opt/nova/ui/nova_shell.py"

  # Executable system scripts
  install -m 0755 "${REPO_ROOT}/core/navigation/nova-session-manager.sh" "${target_root}/opt/nova/bin/nova-session-manager.sh"
  install -m 0755 "${REPO_ROOT}/core/navigation/nova-desktop-launch.sh" "${target_root}/opt/nova/bin/nova-desktop-launch.sh"
  install -m 0755 "${REPO_ROOT}/core/services/nova-sysctl.sh" "${target_root}/opt/nova/bin/nova-sysctl.sh"
  install -m 0755 "${REPO_ROOT}/core/services/nova-pkg.sh" "${target_root}/opt/nova/bin/nova-pkg.sh"
  install -m 0755 "${REPO_ROOT}/core/services/nova-audio-init.sh" "${target_root}/opt/nova/bin/nova-audio-init.sh"
  install -m 0755 "${REPO_ROOT}/core/services/nova-power-monitor.sh" "${target_root}/opt/nova/bin/nova-power-monitor.sh"
  install -m 0755 "${REPO_ROOT}/core/services/nova-boot-splash.sh" "${target_root}/opt/nova/bin/nova-boot-splash.sh"
  install -m 0755 "${REPO_ROOT}/hardware/probes/nova-r36ultra-probe.sh" "${target_root}/opt/nova/bin/nova-r36ultra-probe.sh"

  # Hardware-verified RK3326 Xorg fixes (prevents AIGLX / Glamor pixmap crash; never use fbdev)
  cat > "${target_root}/etc/X11/Xwrapper.config" <<'EOF'
allowed_users=anybody
needs_root_rights=yes
EOF
  chmod 0644 "${target_root}/etc/X11/Xwrapper.config"

  cat > "${target_root}/etc/X11/xorg.conf.d/20-modesetting.conf" <<'EOF'
Section "Device"
    Identifier "Rockchip"
    Driver "modesetting"
    Option "AccelMethod" "none"
EndSection
EOF
  chmod 0644 "${target_root}/etc/X11/xorg.conf.d/20-modesetting.conf"

  # Single shared JSON config synced to /var/lib/nova/settings.json (no uncompiled .ts bloat)
  install -m 0644 "${REPO_ROOT}/core/settings/default-settings.json" "${target_root}/opt/nova/config/default-settings.json"
  install -m 0644 "${REPO_ROOT}/core/settings/default-settings.json" "${target_root}/var/lib/nova/settings.json"

  # Device profile, boot template, udev rules, Arcade DB schema, MPD & canonical Openbox menu
  install -m 0644 "${REPO_ROOT}/hardware/device-profiles/r36-ultra-profile.json" "${target_root}/etc/nova/device-profile.json"
  install -m 0644 "${REPO_ROOT}/hardware/evidence/emuelec-evidence-inventory.json" "${target_root}/etc/nova/emuelec-evidence-inventory.json"
  install -m 0644 "${REPO_ROOT}/boot/profiles/r36-ultra-boot.ini.tmpl" "${target_root}/etc/nova/r36-ultra-boot.ini.tmpl"
  install -m 0644 "${REPO_ROOT}/core/services/99-nova-r36ultra.rules" "${target_root}/etc/udev/rules.d/99-nova-r36ultra.rules"
  install -m 0644 "${REPO_ROOT}/arcade/library/schema.sql" "${target_root}/opt/nova/arcade/schema.sql"
  install -m 0644 "${REPO_ROOT}/music/playback/mpd.conf" "${target_root}/etc/mpd.conf"

  # Never ship uncompiled TypeScript runtime bloat on R36 Ultra rootfs
  rm -rf "${target_root}/opt/nova/runtime"

  # Canonical Openbox + tint2 + unified R36 Ultra controller-desktop.gptk
  install -m 0644 "${REPO_ROOT}/core/desktop/openbox/rc.xml" "${target_root}/etc/xdg/openbox/rc.xml"
  install -m 0644 "${REPO_ROOT}/core/desktop/openbox/menu.xml" "${target_root}/etc/xdg/openbox/menu.xml"
  install -m 0644 "${REPO_ROOT}/core/desktop/openbox/tint2rc" "${target_root}/etc/xdg/openbox/tint2rc"
  install -m 0755 "${REPO_ROOT}/core/desktop/openbox/autostart" "${target_root}/etc/xdg/openbox/autostart"

  install -m 0644 "${REPO_ROOT}/core/desktop/openbox/menu.xml" "${target_root}/home/ark/.config/openbox/menu.xml"
  install -m 0644 "${REPO_ROOT}/core/desktop/openbox/rc.xml" "${target_root}/home/ark/.config/openbox/rc.xml"
  install -m 0644 "${REPO_ROOT}/core/desktop/openbox/tint2rc" "${target_root}/home/ark/.config/tint2/tint2rc"
  install -m 0644 "${REPO_ROOT}/core/desktop/openbox/controller-desktop.gptk" "${target_root}/etc/nova/controller-desktop.gptk"

  # Systemd service units + relative enablement symlinks
  for unit_src in \
    "${REPO_ROOT}/core/navigation/systemd/nova-session.service" \
    "${REPO_ROOT}/core/services/nova-audio.service" \
    "${REPO_ROOT}/core/services/nova-power.service" \
    "${REPO_ROOT}/core/services/nova-boot-splash.service" \
    "${REPO_ROOT}/core/services/nova-firstboot.service"; do
    unit_name="$(basename "${unit_src}")"
    install -m 0644 "${unit_src}" "${target_root}/etc/systemd/system/${unit_name}"
  done

  # Prevent tty1 blinking cursor / stock EmulationStation service conflict
  rm -f \
    "${target_root}/etc/systemd/system/multi-user.target.wants/emulationstation.service" \
    "${target_root}/etc/systemd/system/graphical.target.wants/emulationstation.service" \
    "${target_root}/etc/systemd/system/getty.target.wants/getty@tty1.service"

  ln -sf "../nova-boot-splash.service" "${target_root}/etc/systemd/system/sysinit.target.wants/nova-boot-splash.service"
  for svc in nova-audio.service nova-power.service nova-firstboot.service nova-session.service; do
    ln -sf "../${svc}" "${target_root}/etc/systemd/system/multi-user.target.wants/${svc}"
  done

  cat > "${target_root}/etc/nova/version" <<EOF
NOVA_VERSION=${NOVA_VERSION}
NOVA_TARGET_DEVICE=${NOVA_TARGET_DEVICE}
NOVA_BOARD_CANDIDATE=${NOVA_BOARD_CANDIDATE}
BUILT_AT_UTC=$(date -u '+%Y-%m-%dT%H:%M:%SZ')
EOF
}

if [[ "${MODE}" == "check-env" ]]; then
  validate_overlays
  validate_config_and_units
  check_host_environment
  exit $?
fi

if [[ "${MODE}" == "smoke-test" ]]; then
  echo "=== NOVA OS Build Pipeline Smoke Test (Non-Root) ==="
  validate_overlays
  validate_config_and_units
  for sh_file in \
    "${REPO_ROOT}/boot/build/build-nova-image.sh" \
    "${REPO_ROOT}/core/navigation/nova-session-manager.sh" \
    "${REPO_ROOT}/core/navigation/nova-desktop-launch.sh" \
    "${REPO_ROOT}/core/services/nova-sysctl.sh" \
    "${REPO_ROOT}/core/services/nova-pkg.sh" \
    "${REPO_ROOT}/core/services/nova-audio-init.sh" \
    "${REPO_ROOT}/core/services/nova-power-monitor.sh" \
    "${REPO_ROOT}/core/services/nova-boot-splash.sh" \
    "${REPO_ROOT}/scripts/build/flash-nova-sd.sh" \
    "${REPO_ROOT}/hardware/probes/nova-r36ultra-probe.sh"; do
    bash -n "${sh_file}"
  done
  echo "OK: All build and runtime shell scripts passed bash -n."
  if command -v python3 >/dev/null 2>&1; then
    python3 -m py_compile "${REPO_ROOT}/core/ui/nova_shell.py"
    echo "OK: core/ui/nova_shell.py passed python3 -m py_compile."
  fi
  if command -v node >/dev/null 2>&1; then
    node -e "JSON.parse(require('fs').readFileSync('${REPO_ROOT}/core/settings/default-settings.json','utf8')); console.log('OK: default-settings.json parsed cleanly.');"
  fi
  echo "SMOKE TEST PASSED (Note: binary .img/.img.xz build requires an x86_64 Linux host with /dev/loop*)."
  exit 0
fi

if [[ "${MODE}" == "validate-stage" ]]; then
  echo "=== NOVA OS Unprivileged RootFS Overlay Staging Validation ==="
  validate_overlays
  validate_config_and_units
  STAGE_DIR="${REPO_ROOT}/build-work/stage-rootfs"
  rm -rf "${STAGE_DIR}"
  trap 'rm -rf "${STAGE_DIR}"' ERR
  install_nova_rootfs_overlay "${STAGE_DIR}"
  install_easyroms_recovery_launchers "${STAGE_DIR}/roms/ports"

  # Verify every systemd symlink resolves inside the staged rootfs
  for link in "${STAGE_DIR}"/etc/systemd/system/*.wants/*.service; do
    if [[ ! -f "${link}" ]]; then
      echo "ERROR: Broken systemd enablement symlink in staged rootfs: ${link}" >&2
      exit 20
    fi
  done

  FILE_COUNT="$(find "${STAGE_DIR}" -type f | wc -l)"
  LINK_COUNT="$(find "${STAGE_DIR}" -type l | wc -l)"
  mkdir -p "${REPO_ROOT}/build-work"
  cat > "${REPO_ROOT}/build-work/stage-validation-manifest.json" <<EOF
{
  "mode": "validate-stage",
  "version": "${NOVA_VERSION}",
  "target": "${NOVA_TARGET_DEVICE}",
  "boardCandidate": "${NOVA_BOARD_CANDIDATE}",
  "stagedFiles": ${FILE_COUNT},
  "stagedSymlinks": ${LINK_COUNT},
  "diskImageAssembled": false,
  "hardwareVerified": false,
  "validatedAtUtc": "$(date -u '+%Y-%m-%dT%H:%M:%SZ')"
}
EOF
  echo "OK: Staged ${FILE_COUNT} files and ${LINK_COUNT} verified systemd symlinks into ${STAGE_DIR}."
  echo "OK: Manifest written to build-work/stage-validation-manifest.json."
  exit 0
fi

if [[ "${MODE}" == "fetch-base" ]]; then
  if [[ "${UPSTREAM_BASE_URL}" == "UNSET_PROVIDE_PINNED_BASE_URL" || "${UPSTREAM_BASE_SHA256}" == "UNSET_PROVIDE_VERIFIED_UPSTREAM_SHA256" ]]; then
    echo "BLOCKER: Both UPSTREAM_BASE_URL and UPSTREAM_BASE_SHA256 must be pinned before --fetch-base." >&2
    exit 15
  fi
  mkdir -p "$(dirname "${UPSTREAM_BASE_IMAGE}")"
  TMP_DL="${UPSTREAM_BASE_IMAGE}.download"
  trap 'rm -f "${TMP_DL}"' EXIT
  echo "Downloading pinned upstream base image from ${UPSTREAM_BASE_URL}..."
  curl -fL --retry 3 --output "${TMP_DL}" "${UPSTREAM_BASE_URL}"
  DL_SHA="$(sha256sum "${TMP_DL}" | awk '{print $1}')"
  if [[ "${DL_SHA}" != "${UPSTREAM_BASE_SHA256}" ]]; then
    echo "ERROR: Downloaded base image SHA256 mismatch! Expected ${UPSTREAM_BASE_SHA256}, got ${DL_SHA}" >&2
    exit 16
  fi
  mv -f "${TMP_DL}" "${UPSTREAM_BASE_IMAGE}"
  trap - EXIT
  echo "OK: Base image downloaded and verified (${DL_SHA})."
  exit 0
fi

if [[ "${MODE}" == "dry-run" ]]; then
  echo "=== NOVA OS Reproducible Build Dry-Run ==="
  echo "Version        : ${NOVA_VERSION}"
  echo "Target         : ${NOVA_TARGET_DEVICE} (${NOVA_BOARD_CANDIDATE})"
  echo "Base Image     : ${UPSTREAM_BASE_IMAGE}"
  echo "Base SHA256    : ${UPSTREAM_BASE_SHA256}"
  echo "APT Chroot     : ${WITH_APT} (${#NOVA_APT_PACKAGES[@]} packages pinned)"
  echo "Output Artifact: build-dist/${NOVA_OUTPUT_ARCHIVE}"
  validate_overlays
  validate_config_and_units
  if check_host_environment; then
    echo "Host Environment: READY for --build (once verified base image + V1.4 DTB are placed in build-inputs/)."
  else
    echo "Host Environment: BLOCKED on this machine — run --build on a real x86_64 Linux host/VM."
  fi
  exit 0
fi

# === FULL BUILD MODE (--build) ===
if [[ "${EUID}" -ne 0 ]]; then
  echo "ERROR: --build requires root privileges for kpartx/mount/chroot." >&2
  exit 1
fi

check_host_environment
validate_overlays
validate_config_and_units

if [[ ! -f "${UPSTREAM_BASE_IMAGE}" ]]; then
  echo "BLOCKER: Base image not found at ${UPSTREAM_BASE_IMAGE}" >&2
  exit 10
fi

if [[ "${UPSTREAM_BASE_SHA256}" == "UNSET_PROVIDE_VERIFIED_UPSTREAM_SHA256" ]]; then
  echo "BLOCKER: UPSTREAM_BASE_SHA256 is unset. Pin the verified SHA256 in nova-build.conf before building." >&2
  exit 11
fi

ACTUAL_SHA="$(sha256sum "${UPSTREAM_BASE_IMAGE}" | awk '{print $1}')"
if [[ "${ACTUAL_SHA}" != "${UPSTREAM_BASE_SHA256}" ]]; then
  echo "ERROR: Base image SHA256 mismatch! Expected ${UPSTREAM_BASE_SHA256}, got ${ACTUAL_SHA}" >&2
  exit 12
fi

if [[ ! -f "${TARGET_KERNEL_DTB}" ]] && [[ "${ALLOW_EXPERIMENTAL_DTB}" != "1" ]]; then
  echo "BLOCKER: Verified target DTB not found at ${TARGET_KERNEL_DTB}." >&2
  echo "Supply verified GR36S-MB V1.4-2025-07-30 DTBs or pass --allow-experimental-dtb for lab testing only." >&2
  exit 13
fi

WORK_DIR="${REPO_ROOT}/build-work"
DIST_DIR="${REPO_ROOT}/build-dist"
MNT_BOOT="${WORK_DIR}/mnt-boot"
MNT_ROOT="${WORK_DIR}/mnt-root"
MNT_ROMS="${WORK_DIR}/mnt-roms"
WORK_IMG="${WORK_DIR}/${NOVA_OUTPUT_NAME}"
LOG_FILE="${DIST_DIR}/build-${NOVA_VERSION}.log"
LOOP_DEV=""

cleanup() {
  set +e
  if [[ -f "${MNT_ROOT}/etc/resolv.conf.nova-build-bak" ]]; then
    mv -f "${MNT_ROOT}/etc/resolv.conf.nova-build-bak" "${MNT_ROOT}/etc/resolv.conf" 2>/dev/null || true
  fi
  rm -f "${MNT_ROOT}/usr/bin/qemu-aarch64-static" 2>/dev/null || true
  umount -l "${MNT_ROOT}/dev/pts" "${MNT_ROOT}/dev" "${MNT_ROOT}/proc" "${MNT_ROOT}/sys" 2>/dev/null || true
  umount "${MNT_ROMS}" 2>/dev/null || true
  umount "${MNT_BOOT}" 2>/dev/null || true
  umount "${MNT_ROOT}" 2>/dev/null || true
  if [[ -n "${LOOP_DEV}" ]]; then
    kpartx -dv "${LOOP_DEV}" 2>/dev/null || true
    losetup -d "${LOOP_DEV}" 2>/dev/null || true
  fi
}
trap cleanup EXIT

rm -rf "${WORK_DIR}"
mkdir -p "${WORK_DIR}" "${DIST_DIR}" "${MNT_BOOT}" "${MNT_ROOT}" "${MNT_ROMS}"
exec > >(tee -a "${LOG_FILE}") 2>&1

echo "[1/8] Copying pinned upstream base image to ${WORK_IMG}..."
cp --sparse=auto "${UPSTREAM_BASE_IMAGE}" "${WORK_IMG}"

echo "[2/8] Attaching loop device and mapping partitions via kpartx..."
LOOP_DEV="$(losetup --find --show "${WORK_IMG}")"
kpartx -av "${LOOP_DEV}"
LOOP_NAME="$(basename "${LOOP_DEV}")"
PART_BOOT="/dev/mapper/${LOOP_NAME}p1"
PART_ROOT="/dev/mapper/${LOOP_NAME}p2"
PART_ROMS="/dev/mapper/${LOOP_NAME}p3"

echo "[3/8] Mounting BOOT, ROOTFS, and optional EASYROMS partitions..."
mount "${PART_BOOT}" "${MNT_BOOT}"
mount "${PART_ROOT}" "${MNT_ROOT}"
if [[ -b "${PART_ROMS}" ]]; then
  mount "${PART_ROMS}" "${MNT_ROMS}" || true
fi

echo "[4/8] Configuring & validating R36 Ultra boot files on BOOT partition..."
echo "Contents of consoles/r36ultra (if present):"
find "${MNT_BOOT}/consoles/r36ultra" -ls 2>/dev/null || true

# 1. Locate kernel Image (ArkOS4Clone stores kernels in consoles/<model>/5.10/ or as Image*/zImage*)
FOUND_IMAGE="$(find "${MNT_BOOT}/consoles/r36ultra" "${MNT_BOOT}" "${MNT_ROOT}/boot" "${MNT_ROOT}/usr/lib" \
  -maxdepth 4 -type f \( -name "Image" -o -name "Image-*" -o -name "zImage*" -o -name "vmlinuz*" \) \
  -print -quit 2>/dev/null || true)"

if [[ -n "${FOUND_IMAGE}" ]] && [[ "${FOUND_IMAGE}" != "${MNT_BOOT}/Image" ]]; then
  cp -v "${FOUND_IMAGE}" "${MNT_BOOT}/Image"
  FOUND_IMAGE="${MNT_BOOT}/Image"
fi
if [[ -z "${FOUND_IMAGE}" ]]; then
  echo "ERROR: Kernel Image not found anywhere on BOOT or ROOTFS. Listing ROOTFS/boot:" >&2
  find "${MNT_ROOT}/boot" -ls 2>/dev/null || true
  exit 14
fi
echo "OK: Kernel Image ready at ${FOUND_IMAGE}"

# 2. Verify uInitrd
FOUND_UINITRD="$(find "${MNT_BOOT}" -maxdepth 3 -name "uInitrd*" -type f -print -quit)"
if [[ -z "${FOUND_UINITRD}" ]]; then
  echo "ERROR: Expected upstream boot file missing from BOOT partition: uInitrd" >&2
  exit 14
fi
echo "OK: Found uInitrd at ${FOUND_UINITRD}"

# 3. Apply R36 Ultra boot.ini from ArkOS4Clone consoles/r36ultra if root boot.ini is not yet selected
if [[ ! -f "${MNT_BOOT}/boot.ini" ]] && [[ -f "${MNT_BOOT}/consoles/r36ultra/boot.ini" ]]; then
  cp -v "${MNT_BOOT}/consoles/r36ultra/boot.ini" "${MNT_BOOT}/boot.ini"
fi
FOUND_BOOT_CFG="$(find "${MNT_BOOT}" -maxdepth 3 \( -name "boot.ini" -o -name "extlinux.conf" \) -print -quit)"
if [[ -z "${FOUND_BOOT_CFG}" ]]; then
  echo "ERROR: Expected boot config (boot.ini or extlinux.conf) missing from BOOT partition" >&2
  exit 14
fi
echo "OK: Boot config ready at ${FOUND_BOOT_CFG}"

# 4. Install verified R36 Ultra DTB to BOOT root and consoles/r36ultra
if [[ -f "${TARGET_KERNEL_DTB}" ]]; then
  cp -v "${TARGET_KERNEL_DTB}" "${MNT_BOOT}/${TARGET_DTB_INSTALL_NAME}"
  if [[ -d "${MNT_BOOT}/consoles/r36ultra" ]]; then
    cp -v "${TARGET_KERNEL_DTB}" "${MNT_BOOT}/consoles/r36ultra/${TARGET_DTB_INSTALL_NAME}"
  fi
fi
if [[ -f "${TARGET_UBOOT_DTB}" ]]; then
  cp -v "${TARGET_UBOOT_DTB}" "${MNT_BOOT}/rg351v-uboot.dtb"
fi

echo "[5/8] Preparing ARM64 qemu-aarch64-static chroot..."
cp "$(command -v qemu-aarch64-static)" "${MNT_ROOT}/usr/bin/qemu-aarch64-static"
mount --bind /dev "${MNT_ROOT}/dev"
mount --bind /dev/pts "${MNT_ROOT}/dev/pts"
mount -t proc proc "${MNT_ROOT}/proc"
mount -t sysfs sysfs "${MNT_ROOT}/sys"
if [[ -f "${MNT_ROOT}/etc/resolv.conf" ]]; then
  cp -L "${MNT_ROOT}/etc/resolv.conf" "${MNT_ROOT}/etc/resolv.conf.nova-build-bak"
fi
cp -L /etc/resolv.conf "${MNT_ROOT}/etc/resolv.conf"

if [[ "${WITH_APT}" == "1" ]]; then
  echo "Installing pinned ARM64 SDL2 shell, MPD, and Openbox packages via apt-get..."
  DEBIAN_FRONTEND=noninteractive chroot "${MNT_ROOT}" apt-get update
  DEBIAN_FRONTEND=noninteractive chroot "${MNT_ROOT}" apt-get install -y --no-install-recommends \
    python3-pygame mpd mpc ncmpcpp xinit xserver-xorg-core openbox tint2 lxterminal pcmanfm x11-xserver-utils \
    "${NOVA_APT_PACKAGES[@]}"
  chroot "${MNT_ROOT}" apt-get clean
else
  echo "Skipping ARM64 apt-get chroot install (pass --with-apt to install NOVA_APT_PACKAGES)."
fi

echo "[6/8] Installing lean NOVA OS SDL2 shell, RK3326 Xorg fixes, Openbox menu, and systemd switches..."
install_nova_rootfs_overlay "${MNT_ROOT}"

# Ensure user `ark` owns its Openbox/tint2 config directory inside rootfs
chroot "${MNT_ROOT}" bash -c 'if id -u ark >/dev/null 2>&1; then chown -R ark:ark /home/ark/.config; fi'

# Disable stock emulationstation.service & getty@tty1.service; enable NOVA services + mpd
chroot "${MNT_ROOT}" systemctl disable emulationstation.service 2>/dev/null || true
chroot "${MNT_ROOT}" systemctl disable getty@tty1.service 2>/dev/null || true
chroot "${MNT_ROOT}" systemctl enable nova-session.service mpd.service nova-audio.service nova-power.service nova-firstboot.service 2>/dev/null || true

# Cleanly tear down chroot bind mounts
umount "${MNT_ROOT}/dev/pts" "${MNT_ROOT}/dev" "${MNT_ROOT}/proc" "${MNT_ROOT}/sys"
if [[ -f "${MNT_ROOT}/etc/resolv.conf.nova-build-bak" ]]; then
  mv -f "${MNT_ROOT}/etc/resolv.conf.nova-build-bak" "${MNT_ROOT}/etc/resolv.conf"
fi
rm -f "${MNT_ROOT}/usr/bin/qemu-aarch64-static"

# Stage EASYROMS/ports emergency recovery launchers (`NOVA Desktop.sh`, `NOVA Hardware Probe.sh`)
if mountpoint -q "${MNT_ROMS}"; then
  echo "Installing EASYROMS/ports recovery launchers..."
  install_easyroms_recovery_launchers "${MNT_ROMS}/ports"
fi

echo "[7/8] Unmounting and running partition/filesystem integrity checks..."
sync
if mountpoint -q "${MNT_ROMS}"; then
  umount "${MNT_ROMS}"
fi
umount "${MNT_BOOT}"
umount "${MNT_ROOT}"
fsck.vfat -n "${PART_BOOT}"
sfdisk -l "${LOOP_DEV}"
kpartx -dv "${LOOP_DEV}"
losetup -d "${LOOP_DEV}"
LOOP_DEV=""

echo "[8/8] Copying uncompressed .img, compressing to .img.xz, generating & verifying SHA-256 + manifest..."
cp --sparse=auto "${WORK_IMG}" "${DIST_DIR}/${NOVA_OUTPUT_NAME}"
xz -T0 -6 -c "${WORK_IMG}" > "${DIST_DIR}/${NOVA_OUTPUT_ARCHIVE}"
(cd "${DIST_DIR}" && sha256sum "${NOVA_OUTPUT_NAME}" "${NOVA_OUTPUT_ARCHIVE}" > "${NOVA_OUTPUT_SHA256}" && sha256sum -c "${NOVA_OUTPUT_SHA256}")

cat > "${DIST_DIR}/build-manifest.json" <<EOF
{
  "project": "NOVA OS",
  "version": "${NOVA_VERSION}",
  "target": "${NOVA_TARGET_DEVICE}",
  "boardCandidate": "${NOVA_BOARD_CANDIDATE}",
  "uncompressedImage": "${NOVA_OUTPUT_NAME}",
  "compressedArchive": "${NOVA_OUTPUT_ARCHIVE}",
  "checksumFile": "${NOVA_OUTPUT_SHA256}",
  "targetDtbName": "${TARGET_DTB_INSTALL_NAME}",
  "upstreamBaseSha256": "${UPSTREAM_BASE_SHA256}",
  "aptChrootExecuted": $( [[ "${WITH_APT}" == "1" ]] && echo "true" || echo "false" ),
  "hardwareVerified": false,
  "builtAtUtc": "$(date -u '+%Y-%m-%dT%H:%M:%SZ')"
}
EOF

echo "Build complete (v${NOVA_VERSION} — flash ONLY to a separate 32 GB test microSD card)."
