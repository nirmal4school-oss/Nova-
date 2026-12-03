#!/usr/bin/env bash
# NOVA OS v1.0.0 — Complete Repository QA & Integration Validation Runner
# Executes every test that can genuinely run on the current Linux host without
# fabricating ARM64 hardware results.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "${SCRIPT_DIR}/../.." && pwd)"
cd "${REPO_ROOT}"

echo "================================================================"
echo "NOVA OS v1.0.0 Automated QA & Integration Validation Suite"
echo "================================================================"

echo ""
echo "[1/7] Checking Bash syntax across ALL .sh scripts in repository + Python syntax & headless runtime smoke test..."
SHELL_COUNT=0
while IFS= read -r -d '' script; do
  bash -n "${script}"
  SHELL_COUNT=$((SHELL_COUNT + 1))
done < <(find . -path './node_modules' -prune -o -path './dist' -prune -o -path './build-work' -prune -o -path './build-dist' -prune -o -path './.git' -prune -o -type f -name '*.sh' -print0)
bash -n core/desktop/openbox/autostart
SHELL_COUNT=$((SHELL_COUNT + 1))
echo "OK: All ${SHELL_COUNT} shell scripts passed bash -n."

if command -v python3 >/dev/null 2>&1; then
  PYTHONDONTWRITEBYTECODE=1 python3 -m py_compile core/ui/nova_shell.py scripts/validation/test-nova-shell-runtime.py
  echo "OK: core/ui/nova_shell.py passed python3 -m py_compile."
  if grep -nE "border_radius=|pygame\.SCALED|pygame\.draw\.[a-z]+\([^)]*width=" core/ui/nova_shell.py; then
    echo "ERROR: Pygame 2.x-only draw arguments found in core/ui/nova_shell.py (breaks Pygame 1.9.4 on Ubuntu Eoan)!" >&2
    exit 1
  fi
  echo "OK: core/ui/nova_shell.py verified free of Pygame 2.x-only border_radius=/SCALED/keyword width= calls."
  PYTHONDONTWRITEBYTECODE=1 python3 scripts/validation/test-nova-shell-runtime.py
fi

echo ""
echo "[2/7] Running build pipeline smoke-test & fresh unprivileged lean rootfs staging..."
rm -rf "${REPO_ROOT}/build-work"
bash boot/build/build-nova-image.sh --smoke-test
bash boot/build/build-nova-image.sh --validate-stage

echo ""
echo "[3/7] Running non-root integration tests on nova-session-manager.sh, nova-desktop-launch.sh, and nova-power-monitor.sh..."
TMP_TEST_DIR="$(mktemp -d)"
trap 'rm -rf "${TMP_TEST_DIR}"' EXIT

NOVA_STATE_DIR="${TMP_TEST_DIR}/run" NOVA_DRY_RUN=1 bash core/navigation/nova-session-manager.sh arcade >/dev/null
[[ "$(NOVA_STATE_DIR="${TMP_TEST_DIR}/run" bash core/navigation/nova-session-manager.sh status)" == "arcade" ]]
ARCADE_FG_OUT="$(NOVA_STATE_DIR="${TMP_TEST_DIR}/run" NOVA_DRY_RUN=1 bash core/navigation/nova-session-manager.sh arcade-foreground)"
echo "${ARCADE_FG_OUT}" | grep -q "mpc pause"
[[ "$(NOVA_STATE_DIR="${TMP_TEST_DIR}/run" bash core/navigation/nova-session-manager.sh status)" == "arcade" ]]
NOVA_STATE_DIR="${TMP_TEST_DIR}/run" NOVA_DRY_RUN=1 bash core/navigation/nova-session-manager.sh desktop >/dev/null
[[ "$(NOVA_STATE_DIR="${TMP_TEST_DIR}/run" bash core/navigation/nova-session-manager.sh status)" == "desktop" ]]
NOVA_DRY_RUN=1 bash core/navigation/nova-shell-launch.sh >/dev/null
NOVA_DRY_RUN=1 bash core/navigation/nova-desktop-launch.sh >/dev/null
NOVA_STATE_DIR="${TMP_TEST_DIR}/run" NOVA_DRY_RUN=1 bash core/navigation/nova-session-manager.sh music >/dev/null
[[ "$(NOVA_STATE_DIR="${TMP_TEST_DIR}/run" bash core/navigation/nova-session-manager.sh status)" == "music" ]]
NOVA_STATE_DIR="${TMP_TEST_DIR}/run" NOVA_DRY_RUN=1 bash core/navigation/nova-session-manager.sh settings >/dev/null
[[ "$(NOVA_STATE_DIR="${TMP_TEST_DIR}/run" bash core/navigation/nova-session-manager.sh status)" == "settings" ]]
GAMEPLAY_OUT="$(NOVA_STATE_DIR="${TMP_TEST_DIR}/run" NOVA_DRY_RUN=1 bash core/navigation/nova-session-manager.sh gameplay-enter)"
echo "${GAMEPLAY_OUT}" | grep -q "mpc pause"
[[ -f "${TMP_TEST_DIR}/run/pause_scraper" && -f "${TMP_TEST_DIR}/run/gameplay_active" ]]
NOVA_STATE_DIR="${TMP_TEST_DIR}/run" NOVA_DRY_RUN=1 bash core/navigation/nova-session-manager.sh gameplay-exit >/dev/null
[[ ! -f "${TMP_TEST_DIR}/run/gameplay_active" ]]
[[ "$(NOVA_STATE_DIR="${TMP_TEST_DIR}/run" bash core/navigation/nova-session-manager.sh status)" == "arcade" ]]
NOVA_STATE_DIR="${TMP_TEST_DIR}/run" NOVA_DRY_RUN=1 bash core/navigation/nova-session-manager.sh recover >/dev/null
[[ ! -f "${TMP_TEST_DIR}/run/gameplay_active" ]]
[[ "$(NOVA_STATE_DIR="${TMP_TEST_DIR}/run" bash core/navigation/nova-session-manager.sh status)" == "arcade" ]]
NOVA_STATE_DIR="${TMP_TEST_DIR}/run" NOVA_DRY_RUN=1 bash core/navigation/nova-session-manager.sh shutdown >/dev/null
echo "OK: nova-session-manager.sh transitions (incl. arcade-foreground), MPD/librespot audio handoff, desktop launcher dry-run, and crash recovery verified."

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
echo "[4/7] Validating canonical Openbox XML, shared JSON configs, zero duplicate paths, and nova-ctl CLI..."
node -e "
const fs = require('fs');
JSON.parse(fs.readFileSync('core/settings/default-settings.json', 'utf8'));
for (const xmlPath of ['core/desktop/openbox/rc.xml', 'core/desktop/openbox/menu.xml']) {
  const xml = fs.readFileSync(xmlPath, 'utf8');
  if (!xml.startsWith('<?xml') || !xml.includes('</openbox_')) {
    throw new Error('Malformed Openbox XML: ' + xmlPath);
  }
}
for (const forbiddenDup of ['boot/build-nova-image.sh', 'boot/nova-build.conf', 'boot/buildPipeline.test.ts', 'desktop']) {
  if (fs.existsSync(forbiddenDup)) {
    throw new Error('Legacy duplicate path must not exist: ' + forbiddenDup);
  }
}
console.log('OK: JSON, canonical Openbox XML, and single-source-of-truth hygiene validated.');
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
