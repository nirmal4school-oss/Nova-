#!/usr/bin/env bash
# NOVA OS — Phase 1 Read-Only Hardware Evidence Collector for R36 Ultra
# Target candidate: GR36S-MB V1.4-2025-07-30
#
# SAFETY GUARANTEE:
# - Strictly READ-ONLY against /boot, storage partitions, GPIOs, and system config.
# - Does NOT export/toggle GPIOs, does NOT modify DTBs, does NOT write to /boot or /roms.
# - Writes all collected diagnostics ONLY to /tmp/nova-r36ultra-probe-<timestamp>/
#   and creates /tmp/nova-r36ultra-evidence.tar.gz for you to copy off the device.

set -u

TS="$(date +%Y%m%d-%H%M%S 2>/dev/null || echo unknown)"
OUT_DIR="/tmp/nova-r36ultra-probe-${TS}"
REPORT="${OUT_DIR}/probe-summary.txt"
BOOT_COPY="${OUT_DIR}/boot-readonly-copy"

mkdir -p "${OUT_DIR}" "${BOOT_COPY}"

section() {
  printf "\n========================================================================\n" >> "${REPORT}"
  printf "SECTION: %s\n" "$1" >> "${REPORT}"
  printf "========================================================================\n" >> "${REPORT}"
}

run_ro() {
  local label="$1"
  shift
  printf "\n--- %s ---\n" "${label}" >> "${REPORT}"
  if "$@" >> "${REPORT}" 2>&1; then
    true
  else
    printf "[note] command exited non-zero or unavailable: %s\n" "$*" >> "${REPORT}"
  fi
}

printf "NOVA OS Phase 1 Read-Only Hardware Probe\n" > "${REPORT}"
printf "Collected at: %s\n" "$(date -u '+%Y-%m-%dT%H:%M:%SZ' 2>/dev/null || echo unknown)" >> "${REPORT}"

section "1. BOARD IDENTITY & KERNEL"
run_ro "uname -a" uname -a
run_ro "/etc/os-release" cat /etc/os-release
run_ro "/proc/cpuinfo" cat /proc/cpuinfo
if [ -r /proc/device-tree/model ]; then
  printf "\n--- /proc/device-tree/model ---\n" >> "${REPORT}"
  tr '\0' '\n' < /proc/device-tree/model >> "${REPORT}" 2>&1 || true
fi
if [ -r /proc/device-tree/compatible ]; then
  printf "\n--- /proc/device-tree/compatible ---\n" >> "${REPORT}"
  tr '\0' '\n' < /proc/device-tree/compatible >> "${REPORT}" 2>&1 || true
fi

section "2. MEMORY & ZRAM"
run_ro "/proc/meminfo" head -n 20 /proc/meminfo
run_ro "free -m" free -m
run_ro "swapon --show" swapon --show

section "3. DISPLAY & GPU STACK"
run_ro "/sys/class/drm" ls -la /sys/class/drm
for mode_file in /sys/class/drm/*/modes; do
  if [ -r "${mode_file}" ]; then
    printf "\n--- %s ---\n" "${mode_file}" >> "${REPORT}"
    cat "${mode_file}" >> "${REPORT}" 2>&1 || true
  fi
done
run_ro "fbset (if present)" fbset -i
run_ro "GPU / EGL / GLES libraries" sh -c 'find /usr/lib /lib -maxdepth 3 \( -name "*mali*" -o -name "*panfrost*" -o -name "libEGL*" -o -name "libGLES*" -o -name "libSDL2*" \) 2>/dev/null | sort'

section "4. WI-FI, BLUETOOTH, USB & SDIO"
run_ro "lsusb" lsusb
run_ro "SDIO devices" sh -c 'for d in /sys/bus/sdio/devices/*; do [ -e "$d" ] && echo "=== $d ===" && cat "$d/uevent" 2>/dev/null; done'
run_ro "lsmod" lsmod
run_ro "ip link" ip link
run_ro "rfkill list" rfkill list

section "5. AUDIO & PMIC / BATTERY"
run_ro "aplay -l" aplay -l
run_ro "amixer scontrols" amixer scontrols
run_ro "amixer contents (playback path)" sh -c 'amixer contents 2>/dev/null | grep -iA 4 -E "path|spk|hp|headphone|volume" | head -n 80'
run_ro "power_supply sysfs" sh -c 'for ps in /sys/class/power_supply/*; do [ -d "$ps" ] && echo "=== $ps ===" && grep -H . "$ps"/{type,status,capacity,voltage_now,current_now,online} 2>/dev/null; done'

section "6. INPUT DEVICES & LEDS (READ-ONLY)"
run_ro "/proc/bus/input/devices" cat /proc/bus/input/devices
run_ro "/sys/class/leds" ls -la /sys/class/leds
for led in /sys/class/leds/*; do
  if [ -d "${led}" ]; then
    printf "LED %s: brightness=%s max=%s trigger=%s\n" \
      "$(basename "${led}")" \
      "$(cat "${led}/brightness" 2>/dev/null || echo ?)" \
      "$(cat "${led}/max_brightness" 2>/dev/null || echo ?)" \
      "$(cat "${led}/trigger" 2>/dev/null || echo ?)" >> "${REPORT}"
  fi
done

section "7. STORAGE & PARTITIONS (READ-ONLY)"
run_ro "lsblk" lsblk -o NAME,SIZE,TYPE,FSTYPE,LABEL,MOUNTPOINT
run_ro "df -Th" df -Th
run_ro "/etc/fstab" cat /etc/fstab

section "8. BOOT PARTITION INVENTORY & READ-ONLY COPY"
for boot_dir in /boot /flash; do
  if [ -d "${boot_dir}" ]; then
    run_ro "Listing ${boot_dir}" ls -la "${boot_dir}"
    for f in "${boot_dir}"/*.dtb "${boot_dir}"/boot.ini "${boot_dir}"/r36_devices.ini "${boot_dir}"/darkosre_device.log; do
      if [ -f "${f}" ]; then
        cp -p "${f}" "${BOOT_COPY}/" 2>/dev/null || true
      fi
    done
    if [ -d "${boot_dir}/extlinux" ]; then
      cp -rp "${boot_dir}/extlinux" "${BOOT_COPY}/" 2>/dev/null || true
    fi
  fi
done
run_ro "SHA256 of copied boot files" sh -c "cd '${BOOT_COPY}' && sha256sum * 2>/dev/null || true"

if command -v dtc >/dev/null 2>&1; then
  for dtb in "${BOOT_COPY}"/*.dtb; do
    [ -f "${dtb}" ] && dtc -I dtb -O dts -o "${dtb}.dts" "${dtb}" 2>/dev/null || true
  done
fi

section "9. KERNEL DMESG FILTERED EXCERPT"
dmesg > "${OUT_DIR}/dmesg-full.log" 2>&1 || true
grep -iE 'rk3326|px30|rk817|panel|dsi|drm|mali|panfrost|wlan|wifi|rtl|aic|esp|sdio|usb|joypad|gamepad|adc|led|gpio|battery|charger|otg|mmc' "${OUT_DIR}/dmesg-full.log" | head -n 250 >> "${REPORT}" 2>/dev/null || true

TAR_OUT="/tmp/nova-r36ultra-evidence.tar.gz"
tar -czf "${TAR_OUT}" -C /tmp "$(basename "${OUT_DIR}")" 2>/dev/null || true

printf "Done! Read-only probe complete.\n"
printf "Summary report : %s\n" "${REPORT}"
printf "Evidence archive: %s\n" "${TAR_OUT}"
printf "No boot files, partitions, or GPIOs were modified.\n"
