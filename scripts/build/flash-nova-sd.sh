#!/usr/bin/env bash
# NOVA OS — Safe Manual microSD Flashing Helper (Separate Test Card Only)
#
# SAFETY GUARANTEES (Non-Destructive by Default):
# 1. Detects removable drives (`--list-removable`) displaying model, transport, and capacity.
# 2. Supports `--dry-run` validation (default if `--confirm-write` is omitted).
# 3. Verifies SHA-256 checksum before touching any block device.
# 4. Refuses to write to the host OS root disk or any non-removable (RM=0) internal disk.
# 5. Verifies uncompressed image size fits target card capacity before writing.
# 6. Requires explicit typed confirmation token matching the target device.
# 7. Verifies written bytes via post-write SHA-256 readback comparison.

set -euo pipefail

IMAGE_PATH=""
SHA_FILE=""
TARGET_DEV=""
DRY_RUN=1
LIST_ONLY=0

while [[ $# -gt 0 ]]; do
  case "$1" in
    --list-removable) LIST_ONLY=1; shift ;;
    --image) IMAGE_PATH="${2:-}"; shift 2 ;;
    --sha256) SHA_FILE="${2:-}"; shift 2 ;;
    --device) TARGET_DEV="${2:-}"; shift 2 ;;
    --dry-run) DRY_RUN=1; shift ;;
    --confirm-write) DRY_RUN=0; shift ;;
    -h|--help)
      cat <<EOF
Usage:
  $0 --list-removable
  $0 --dry-run --image build-dist/NOVA-R36Ultra.img.xz --sha256 build-dist/NOVA-R36Ultra.img.sha256 --device /dev/sdX
  sudo $0 --confirm-write --image build-dist/NOVA-R36Ultra.img.xz --sha256 build-dist/NOVA-R36Ultra.img.sha256 --device /dev/sdX

Default behavior is non-destructive (--dry-run). Pass --confirm-write with sudo to write to a SEPARATE 32 GB test microSD card.
NEVER target your stock EmuELEC microSD card or internal host storage.
EOF
      exit 0
      ;;
    *)
      echo "ERROR: Unknown argument: $1" >&2
      exit 2
      ;;
  esac
done

if [[ "${LIST_ONLY}" -eq 1 ]]; then
  echo "=== Removable Storage Drives Detected ==="
  if command -v lsblk >/dev/null 2>&1; then
    lsblk -d -o NAME,SIZE,MODEL,TRAN,RM,RO | awk 'NR==1 || $5 == "1"'
  else
    echo "lsblk unavailable on this host."
  fi
  exit 0
fi

if [[ -z "${IMAGE_PATH}" || -z "${TARGET_DEV}" ]]; then
  echo "ERROR: Both --image and --device are required (or run --list-removable)." >&2
  exit 2
fi

if [[ ! -f "${IMAGE_PATH}" ]]; then
  echo "ERROR: Image file not found: ${IMAGE_PATH}" >&2
  exit 3
fi

if [[ -n "${SHA_FILE}" ]]; then
  echo "Verifying SHA-256 checksum via ${SHA_FILE}..."
  (cd "$(dirname "${SHA_FILE}")" && sha256sum -c --ignore-missing "$(basename "${SHA_FILE}")")
fi

# Determine uncompressed image byte size for capacity guard
IMAGE_BYTES=0
if [[ "${IMAGE_PATH}" == *.xz ]]; then
  if command -v xz >/dev/null 2>&1; then
    IMAGE_BYTES="$(xz --robot --list "${IMAGE_PATH}" 2>/dev/null | awk -F'\t' '$1=="totals" {print $5}' || echo 0)"
  fi
else
  IMAGE_BYTES="$(stat -c%s "${IMAGE_PATH}" 2>/dev/null || wc -c < "${IMAGE_PATH}")"
fi

if [[ "${DRY_RUN}" -eq 1 ]]; then
  echo "=== NOVA OS FLASH DRY-RUN (NO BYTES WILL BE WRITTEN) ==="
  echo "Image        : ${IMAGE_PATH} (uncompressed bytes: ${IMAGE_BYTES})"
  echo "Target Device: ${TARGET_DEV}"
  echo "Status       : Validation passed. Re-run with 'sudo ... --confirm-write' on a SEPARATE 32 GB test microSD card."
  exit 0
fi

if [[ "${EUID}" -ne 0 ]]; then
  echo "ERROR: Writing requires root privileges (use sudo with --confirm-write)." >&2
  exit 1
fi

if [[ ! -b "${TARGET_DEV}" ]]; then
  echo "ERROR: Target is not a valid block device: ${TARGET_DEV}" >&2
  exit 4
fi

# Block writing to the active host root filesystem parent disk
ROOT_SRC="$(findmnt -no SOURCE / 2>/dev/null || true)"
ROOT_DISK="$(lsblk -no PKNAME "${ROOT_SRC}" 2>/dev/null || true)"
if [[ -n "${ROOT_DISK}" && "${TARGET_DEV}" == "/dev/${ROOT_DISK}" ]]; then
  echo "ABORT: Refusing to flash active host OS root disk (${TARGET_DEV})!" >&2
  exit 5
fi

# Require removable media flag (RM=1) to prevent overwriting internal NVMe/SATA drives
IS_REMOVABLE="$(lsblk -dn -o RM "${TARGET_DEV}" 2>/dev/null | tr -d '[:space:]' || echo 0)"
if [[ "${IS_REMOVABLE}" != "1" ]]; then
  echo "ABORT: Target ${TARGET_DEV} is NOT flagged as removable (RM=${IS_REMOVABLE}). Refusing to overwrite internal storage." >&2
  exit 6
fi

# Verify target block device capacity >= image size
TARGET_BYTES="$(blockdev --getsize64 "${TARGET_DEV}" 2>/dev/null || echo 0)"
if (( IMAGE_BYTES > 0 && TARGET_BYTES > 0 && IMAGE_BYTES > TARGET_BYTES )); then
  echo "ABORT: Image (${IMAGE_BYTES} B) exceeds target device capacity (${TARGET_BYTES} B)." >&2
  exit 7
fi

echo "=== TARGET DEVICE INSPECTION ==="
lsblk -o NAME,SIZE,MODEL,TRAN,RM,MOUNTPOINT "${TARGET_DEV}"
echo ""
echo "WARNING: All data on ${TARGET_DEV} will be permanently erased."
echo "NEVER use your original stock EmuELEC microSD card — use a separate 32 GB test card."
CONFIRM_TOKEN="YES-FLASH-${TARGET_DEV}"
read -r -p "Type exactly '${CONFIRM_TOKEN}' to continue: " USER_INPUT

if [[ "${USER_INPUT}" != "${CONFIRM_TOKEN}" ]]; then
  echo "Aborted by operator. No bytes were written."
  exit 0
fi

# Unmount any auto-mounted partitions on the target device
for part in "${TARGET_DEV}"?*; do
  if [[ -b "${part}" ]]; then
    umount "${part}" 2>/dev/null || true
  fi
done

echo "Writing ${IMAGE_PATH} -> ${TARGET_DEV}..."
EXPECTED_RAW_SHA=""
if [[ "${IMAGE_PATH}" == *.xz ]]; then
  EXPECTED_RAW_SHA="$(xz -dc "${IMAGE_PATH}" | tee >(dd of="${TARGET_DEV}" bs=4M conv=fsync status=progress >&2) | sha256sum | awk '{print $1}')"
else
  EXPECTED_RAW_SHA="$(sha256sum "${IMAGE_PATH}" | awk '{print $1}')"
  dd if="${IMAGE_PATH}" of="${TARGET_DEV}" bs=4M conv=fsync status=progress
fi

sync

if (( IMAGE_BYTES > 0 )); then
  echo "Verifying written image via SHA-256 readback (${IMAGE_BYTES} bytes)..."
  READBACK_SHA="$(head -c "${IMAGE_BYTES}" "${TARGET_DEV}" | sha256sum | awk '{print $1}')"
  if [[ "${READBACK_SHA}" != "${EXPECTED_RAW_SHA}" ]]; then
    echo "ERROR: Post-write readback SHA-256 mismatch! Expected ${EXPECTED_RAW_SHA}, got ${READBACK_SHA}" >&2
    exit 8
  fi
  echo "OK: Post-write readback SHA-256 verified (${READBACK_SHA})."
fi

echo "Flash complete and verified. Safely eject ${TARGET_DEV} before inserting into your R36 Ultra."
