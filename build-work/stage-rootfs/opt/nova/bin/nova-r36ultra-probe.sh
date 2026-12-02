#!/usr/bin/env bash
# NOVA OS — Phase 1 Read-Only Hardware Evidence Collector for R36 Ultra
# Target candidate: GR36S-MB V1.4-2025-07-30
#
# SAFETY GUARANTEE:
# - Strictly READ-ONLY against /boot, /flash, storage partitions, GPIOs, and system config.
# - Does NOT export/toggle GPIOs, does NOT modify DTBs, does NOT write to /boot or /roms.
# - Safe to execute without root (clearly marks diagnostics that require root privileges).
# - Writes all temporary files ONLY inside /tmp/nova-r36ultra-probe-<timestamp>/
#   and creates /tmp/nova-r36ultra-evidence.tar.gz.

set -u

IS_ROOT="no"
if [ "$(id -u 2>/dev/null || echo 1000)" -eq 0 ]; then
  IS_ROOT="yes"
fi

TS="$(date +%Y%m%d-%H%M%S 2>/dev/null || echo unknown)"
OUT_DIR="/tmp/nova-r36ultra-probe-${TS}"
REPORT="${OUT_DIR}/probe-summary.txt"
BOOT_COPY="${OUT_DIR}/boot-readonly-copy"
TAR_OUT="/tmp/nova-r36ultra-evidence.tar.gz"

mkdir -p "${OUT_DIR}" "${BOOT_COPY}"

printf "NOVA OS Phase 1 Read-Only Hardware Probe\n" > "${REPORT}"
printf "Collected at : %s\n" "$(date -u '+%Y-%m-%dT%H:%M:%SZ' 2>/dev/null || echo unknown)" >> "${REPORT}"
printf "Running as   : uid=%s (root=%s)\n" "$(id -u 2>/dev/null || echo '?')" "${IS_ROOT}" >> "${REPORT}"
printf "Temp Dir     : %s\n" "${OUT_DIR}" >> "${REPORT}"
printf "Archive Path : %s\n" "${TAR_OUT}" >> "${REPORT}"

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

run_root_optional() {
  local label="$1"
  shift
  printf "\n--- %s ---\n" "${label}" >> "${REPORT}"
  if [ "${IS_ROOT}" != "yes" ]; then
    printf "[requires-root] skipped or limited because probe is running as non-root (uid=%s). Re-run with sudo/root for full output.\n" "$(id -u 2>/dev/null || echo '?')" >> "${REPORT}"
  fi
  if "$@" >> "${REPORT}" 2>&1; then
    true
  else
    printf "[note] command exited non-zero or denied: %s\n" "$*" >> "${REPORT}"
  fi
}

section "1. BOARD IDENTITY, KERNEL & BOOT CMDLINE"
run_ro "uname -a" uname -a
run_ro "/etc/os-release" cat /etc/os-release
run_ro "/proc/cmdline" cat /proc/cmdline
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
run_ro "/proc/meminfo" head -n 25 /proc/meminfo
run_ro "free -m" free -m
run_ro "swapon --show" swapon --show

section "3. DISPLAY, FRAMEBUFFER, BACKLIGHT & GPU STACK"
run_ro "/sys/class/drm" ls -la /sys/class/drm
for mode_file in /sys/class/drm/*/modes; do
  if [ -r "${mode_file}" ]; then
    printf "\n--- %s ---\n" "${mode_file}" >> "${REPORT}"
    cat "${mode_file}" >> "${REPORT}" 2>&1 || true
  fi
done
run_ro "/sys/class/graphics/fb0" sh -c 'for f in virtual_size bits_per_pixel rotate name mode; do [ -r "/sys/class/graphics/fb0/$f" ] && printf "%s=%s\n" "$f" "$(cat "/sys/class/graphics/fb0/$f" 2>/dev/null)"; done'
run_ro "/sys/class/backlight" sh -c 'for bl in /sys/class/backlight/*; do [ -d "$bl" ] && echo "=== $bl ===" && grep -H . "$bl"/{brightness,actual_brightness,max_brightness} 2>/dev/null; done'
run_ro "fbset (if present)" fbset -i
run_ro "GPU / EGL / GLES / SDL2 libraries" sh -c 'find /usr/lib /lib -maxdepth 3 \( -name "*mali*" -o -name "*panfrost*" -o -name "libEGL*" -o -name "libGLES*" -o -name "libSDL2*" \) 2>/dev/null | sort'

section "4. WI-FI, BLUETOOTH, USB, SDIO & KERNEL MODULES"
run_ro "lsusb" lsusb
run_ro "SDIO devices" sh -c 'for d in /sys/bus/sdio/devices/*; do [ -e "$d" ] && echo "=== $d ===" && cat "$d/uevent" 2>/dev/null; done'
run_ro "lsmod" lsmod
run_ro "ip link" ip link
run_ro "rfkill list" rfkill list

section "5. AUDIO, PMIC, BATTERY & THERMAL"
run_ro "aplay -l" aplay -l
run_ro "amixer scontrols" amixer scontrols
run_ro "amixer contents (playback path)" sh -c 'amixer contents 2>/dev/null | grep -iA 4 -E "path|spk|hp|headphone|volume" | head -n 80'
run_ro "power_supply sysfs" sh -c 'for ps in /sys/class/power_supply/*; do [ -d "$ps" ] && echo "=== $ps ===" && grep -H . "$ps"/{type,status,capacity,voltage_now,current_now,online} 2>/dev/null; done'
run_ro "thermal zones" sh -c 'for tz in /sys/class/thermal/thermal_zone*; do [ -d "$tz" ] && printf "%s: type=%s temp=%s\n" "$(basename "$tz")" "$(cat "$tz/type" 2>/dev/null || echo ?)" "$(cat "$tz/temp" 2>/dev/null || echo ?)"; done'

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
      if [ -r "${f}" ] && [ -f "${f}" ]; then
        cp -p "${f}" "${BOOT_COPY}/" 2>/dev/null || true
      fi
    done
    if [ -d "${boot_dir}/extlinux" ] && [ -r "${boot_dir}/extlinux" ]; then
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

section "9. KERNEL DMESG & SYSTEM LOG EXCERPT (ROOT MAY BE REQUIRED)"
run_root_optional "dmesg hardware excerpt" sh -c 'dmesg > "'"${OUT_DIR}"'/dmesg-full.log" 2>&1 && grep -iE "rk3326|px30|rk817|panel|dsi|drm|mali|panfrost|wlan|wifi|rtl|aic|esp|sdio|usb|joypad|gamepad|adc|led|gpio|battery|charger|otg|mmc" "'"${OUT_DIR}"'/dmesg-full.log" | head -n 250'
if command -v journalctl >/dev/null 2>&1; then
  run_root_optional "journalctl boot errors (-p err)" journalctl -b -p err --no-pager -n 60
fi

tar -czf "${TAR_OUT}" -C /tmp "$(basename "${OUT_DIR}")" 2>/dev/null || true

printf "Done! Read-only probe complete (root=%s).\n" "${IS_ROOT}"
printf "Temporary files created:\n"
printf "  - Directory : %s\n" "${OUT_DIR}"
printf "  - Summary   : %s\n" "${REPORT}"
printf "  - Archive   : %s\n" "${TAR_OUT}"
printf "No boot files, partitions, or GPIOs were modified.\n"
