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
