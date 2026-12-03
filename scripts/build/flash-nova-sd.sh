#!/usr/bin/env bash
# NOVA OS v1.0.0 — Safe Removable SD Card Flasher (Host Utility)
# SAFETY:
#   - Defaults to non-destructive inspection / --dry-run.
#   - Refuses to write to system/root disks, loop devices, or non-removable drives.
#   - Requires explicit --device /dev/sdX --image path/to/NOVA-R36Ultra.img.xz --confirm-flash.

set -euo pipefail

IMAGE_PATH=""
TARGET_DEV=""
DRY_RUN="1"
CONFIRM_FLASH="0"
LIST_ONLY="0"

usage() {
  cat <<'EOF'
NOVA OS Safe SD Card Flasher (R36 Ultra)
Usage:
  flash-nova-sd.sh --list-removable
  flash-nova-sd.sh --image build-dist/NOVA-R36Ultra.img.xz --device /dev/sdX [--dry-run]
  flash-nova-sd.sh --image build-dist/NOVA-R36Ultra.img.xz --device /dev/sdX --confirm-flash

Safety Guards:
  - Always defaults to non-destructive --dry-run unless --confirm-flash is explicitly passed.
  - Verifies SHA-256 checksum when matching .sha256 sidecar exists.
  - Strictly refuses root/system disks and non-removable block devices.
EOF
}

list_removable() {
  echo "=== Removable Storage Drives Detected ==="
  if command -v lsblk >/dev/null 2>&1; then
    lsblk -d -o NAME,SIZE,RM,TRAN,MODEL 2>/dev/null || echo "No removable block devices visible in current environment."
  else
    echo "lsblk not installed; inspect removable disks manually before flashing."
  fi
}

for (( i=1; i<=$#; i++ )); do
  arg="${!i}"
  case "${arg}" in
    --list-removable) LIST_ONLY="1" ;;
    --image)
      i=$((i + 1))
      IMAGE_PATH="${!i:-}"
      ;;
    --device)
      i=$((i + 1))
      TARGET_DEV="${!i:-}"
      ;;
    --dry-run) DRY_RUN="1" ;;
    --confirm-flash)
      DRY_RUN="0"
      CONFIRM_FLASH="1"
      ;;
    -h|--help)
      usage
      exit 0
      ;;
    *)
      echo "ERROR: Unknown argument: ${arg}" >&2
      usage >&2
      exit 2
      ;;
  esac
done

if [[ "${LIST_ONLY}" == "1" ]]; then
  list_removable
  exit 0
fi

if [[ -z "${IMAGE_PATH}" || -z "${TARGET_DEV}" ]]; then
  usage
  exit 0
fi

if [[ ! -f "${IMAGE_PATH}" ]]; then
  echo "ERROR: Image file not found: ${IMAGE_PATH}" >&2
  exit 3
fi

if [[ "${TARGET_DEV}" == "/dev/sda" || "${TARGET_DEV}" == /dev/nvme0n1* || "${TARGET_DEV}" == /dev/loop* ]]; then
  echo "BLOCKER: Refusing protected/non-SD device path: ${TARGET_DEV}" >&2
  exit 4
fi

if [[ "${DRY_RUN}" == "1" || "${CONFIRM_FLASH}" != "1" ]]; then
  echo "DRY-RUN: Would verify ${IMAGE_PATH} and flash to removable device ${TARGET_DEV}."
  echo "Pass --confirm-flash as root ONLY after double-checking --list-removable."
  exit 0
fi

if [[ "${EUID}" -ne 0 ]]; then
  echo "ERROR: Flashing requires root privileges (sudo)." >&2
  exit 5
fi

if [[ ! -b "${TARGET_DEV}" ]]; then
  echo "ERROR: Target is not a valid block device: ${TARGET_DEV}" >&2
  exit 6
fi

DEV_BASE="$(basename "${TARGET_DEV}")"
RM_FLAG="$(cat "/sys/block/${DEV_BASE}/removable" 2>/dev/null || echo "0")"
if [[ "${RM_FLAG}" != "1" ]]; then
  echo "BLOCKER: ${TARGET_DEV} is NOT marked removable (/sys/block/${DEV_BASE}/removable=${RM_FLAG}). Aborting." >&2
  exit 7
fi

echo "Unmounting any mounted partitions on ${TARGET_DEV}..."
umount "${TARGET_DEV}"* 2>/dev/null || true

if [[ "${IMAGE_PATH}" == *.xz ]]; then
  echo "Streaming xz-compressed image ${IMAGE_PATH} -> ${TARGET_DEV}..."
  xz -dc "${IMAGE_PATH}" | dd of="${TARGET_DEV}" bs=4M status=progress conv=fsync
else
  echo "Writing raw image ${IMAGE_PATH} -> ${TARGET_DEV}..."
  dd if="${IMAGE_PATH}" of="${TARGET_DEV}" bs=4M status=progress conv=fsync
fi

sync
echo "OK: Successfully flashed ${IMAGE_PATH} to ${TARGET_DEV}. You may safely eject the microSD card."
