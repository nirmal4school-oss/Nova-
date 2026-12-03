#!/usr/bin/env bash
# NOVA OS — Complete Repository QA & Integration Validation Runner (Phase 9)
# Executes every test that can genuinely run on the current Linux host without
# fabricating ARM64 hardware results.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
cd "${REPO_ROOT}"

echo "================================================================"
echo "NOVA OS Automated QA & Integration Validation Suite"
echo "================================================================"

echo ""
echo "[1/7] Checking Bash syntax across all OS, probe, build, and desktop scripts..."
SHELL_SCRIPTS=(
  "hardware/probes/nova-r36ultra-probe.sh"
  "boot/build/build-nova-image.sh"
  "core/navigation/nova-session-manager.sh"
  "core/navigation/nova-desktop-launch.sh"
  "core/services/nova-sysctl.sh"
  "core/services/nova-pkg.sh"
  "core/services/nova-audio-init.sh"
  "core/services/nova-power-monitor.sh"
  "core/services/nova-boot-splash.sh"
  "desktop/openbox/autostart"
  "scripts/build/flash-nova-sd.sh"
  "scripts/validation/validate-nova-repo.sh"
)
for script in "${SHELL_SCRIPTS[@]}"; do
  bash -n "${script}"
done
echo "OK: All ${#SHELL_SCRIPTS[@]} shell scripts passed bash -n."
if command -v python3 >/dev/null 2>&1; then
  python3 -m py_compile core/ui/nova_shell.py
  echo "OK: core/ui/nova_shell.py passed python3 -m py_compile."
fi

echo ""
echo "[2/7] Running Phase 3 build pipeline smoke-test & unprivileged rootfs staging..."
bash boot/build/build-nova-image.sh --smoke-test
bash boot/build/build-nova-image.sh --validate-stage

echo ""
echo "[3/7] Running non-root integration tests on nova-session-manager.sh, nova-desktop-launch.sh, and nova-power-monitor.sh..."
TMP_TEST_DIR="$(mktemp -d)"
trap 'rm -rf "${TMP_TEST_DIR}"' EXIT

NOVA_STATE_DIR="${TMP_TEST_DIR}/run" NOVA_DRY_RUN=1 bash core/navigation/nova-session-manager.sh arcade >/dev/null
[[ "$(NOVA_STATE_DIR="${TMP_TEST_DIR}/run" bash core/navigation/nova-session-manager.sh status)" == "arcade" ]]
NOVA_STATE_DIR="${TMP_TEST_DIR}/run" NOVA_DRY_RUN=1 bash core/navigation/nova-session-manager.sh arcade-foreground >/dev/null
[[ "$(NOVA_STATE_DIR="${TMP_TEST_DIR}/run" bash core/navigation/nova-session-manager.sh status)" == "arcade" ]]
NOVA_STATE_DIR="${TMP_TEST_DIR}/run" NOVA_DRY_RUN=1 bash core/navigation/nova-session-manager.sh desktop >/dev/null
[[ "$(NOVA_STATE_DIR="${TMP_TEST_DIR}/run" bash core/navigation/nova-session-manager.sh status)" == "desktop" ]]
NOVA_DRY_RUN=1 bash core/navigation/nova-desktop-launch.sh >/dev/null
NOVA_STATE_DIR="${TMP_TEST_DIR}/run" NOVA_DRY_RUN=1 bash core/navigation/nova-session-manager.sh music >/dev/null
[[ "$(NOVA_STATE_DIR="${TMP_TEST_DIR}/run" bash core/navigation/nova-session-manager.sh status)" == "music" ]]
NOVA_STATE_DIR="${TMP_TEST_DIR}/run" NOVA_DRY_RUN=1 bash core/navigation/nova-session-manager.sh settings >/dev/null
[[ "$(NOVA_STATE_DIR="${TMP_TEST_DIR}/run" bash core/navigation/nova-session-manager.sh status)" == "settings" ]]
NOVA_STATE_DIR="${TMP_TEST_DIR}/run" NOVA_DRY_RUN=1 bash core/navigation/nova-session-manager.sh gameplay-enter >/dev/null
[[ -f "${TMP_TEST_DIR}/run/pause_scraper" && -f "${TMP_TEST_DIR}/run/gameplay_active" ]]
NOVA_STATE_DIR="${TMP_TEST_DIR}/run" NOVA_DRY_RUN=1 bash core/navigation/nova-session-manager.sh recover >/dev/null
[[ ! -f "${TMP_TEST_DIR}/run/gameplay_active" ]]
[[ "$(NOVA_STATE_DIR="${TMP_TEST_DIR}/run" bash core/navigation/nova-session-manager.sh status)" == "arcade" ]]
echo "OK: nova-session-manager.sh transitions (arcade-foreground/arcade/music/desktop/settings), desktop dry-run, and crash recovery verified."

mkdir -p "${TMP_TEST_DIR}/sysfs/battery"
echo "Battery" > "${TMP_TEST_DIR}/sysfs/battery/type"
echo "Discharging" > "${TMP_TEST_DIR}/sysfs/battery/status"
echo "12" > "${TMP_TEST_DIR}/sysfs/battery/capacity"
set +e
NOVA_POWER_SYSFS="${TMP_TEST_DIR}/sysfs" NOVA_DRY_RUN=1 bash core/services/nova-power-monitor.sh --once >/dev/null
RC_WARN=$?
echo "4" > "${TMP_TEST_DIR}/sysfs/battery/capacity"
NOVA_POWER_SYSFS="${TMP_TEST_DIR}/sysfs" NOVA_DRY_RUN=1 bash core/services/nova-power-monitor.sh --once >/dev/null
RC_CRIT=$?
set -e
[[ "${RC_WARN}" -eq 1 && "${RC_CRIT}" -eq 2 ]]
echo "OK: nova-power-monitor.sh low-battery warning (rc=1) and critical guard (rc=2) verified."

echo ""
echo "[4/7] Validating Openbox XML syntax, JSON configs, and nova-ctl CLI..."
node -e "
const fs = require('fs');
JSON.parse(fs.readFileSync('core/settings/default-settings.json', 'utf8'));
for (const xmlPath of ['desktop/openbox/rc.xml', 'desktop/openbox/menu.xml', 'core/desktop/openbox/menu.xml']) {
  const xml = fs.readFileSync(xmlPath, 'utf8');
  if (!xml.startsWith('<?xml') || !xml.includes('</openbox_')) {
    throw new Error('Malformed Openbox XML: ' + xmlPath);
  }
}
console.log('OK: JSON and Openbox XML structure validated.');
"
NOVA_SETTINGS_PATH="${TMP_TEST_DIR}/settings.json" NOVA_STATE_DIR="${TMP_TEST_DIR}/ctl-run" NOVA_DRY_RUN=1 \
  npx --yes tsx core/runtime/nova-ctl.ts status >/dev/null
NOVA_SETTINGS_PATH="${TMP_TEST_DIR}/settings.json" NOVA_STATE_DIR="${TMP_TEST_DIR}/ctl-run" NOVA_DRY_RUN=1 \
  npx --yes tsx core/runtime/nova-ctl.ts theme cartoon >/dev/null
grep -q '"themeId": "cartoon"' "${TMP_TEST_DIR}/settings.json"
echo "OK: nova-ctl.ts status & persistent theme CLI executed cleanly."

echo ""
echo "[5/7] Executing all TypeScript unit & integration test suites..."
npx --yes tsx --test \
  src/utils/evidenceParser.test.ts \
  src/utils/fdtParser.test.ts \
  boot/build/buildPipeline.test.ts \
  core/theme/themeEngine.test.ts \
  core/settings/settingsStore.test.ts \
  core/navigation/navigationController.test.ts \
  core/runtime/novaRuntime.integration.test.ts \
  arcade/library/romScanner.test.ts \
  arcade/library/fsRomScanner.test.ts \
  arcade/metadata/providers.test.ts \
  arcade/metadata/httpScraper.test.ts \
  arcade/launcher/launchGame.test.ts \
  music/musicEngine.test.ts \
  music/playback/mpdClient.test.ts \
  onboarding/onboardingFlow.test.ts

echo ""
echo "[6/7] Running TypeScript strict type-check (tsc --noEmit)..."
npx tsc --noEmit

echo ""
echo "[7/7] Checking GitHub Actions workflow presence..."
[[ -f ".github/workflows/nova-os-ci.yml" ]]
echo "OK: .github/workflows/nova-os-ci.yml verified."

echo ""
echo "================================================================"
echo "ALL AUTOMATED SOFTWARE, STAGING & INTEGRATION CHECKS PASSED."
echo "NOTE: Physical R36 Ultra boot/hardware tests remain PENDING HARDWARE."
echo "================================================================"
