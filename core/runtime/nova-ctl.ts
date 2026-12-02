#!/usr/bin/env tsx
/**
 * NOVA OS — Runtime Control CLI (`nova-ctl`)
 * Bridges systemd services, Openbox shortcuts, and shell scripts with NovaRuntime.
 *
 * Usage:
 *   npx tsx core/runtime/nova-ctl.ts status
 *   npx tsx core/runtime/nova-ctl.ts switch <arcade|music|desktop|settings>
 *   npx tsx core/runtime/nova-ctl.ts theme [list|reset|<theme-id>]
 *   npx tsx core/runtime/nova-ctl.ts recover
 *   npx tsx core/runtime/nova-ctl.ts scan-roms [dir]
 *   npx tsx core/runtime/nova-ctl.ts scan-music [dir]
 */

import path from 'node:path';
import { NovaRuntime } from './novaRuntime.ts';
import { isValidThemeId, NOVA_THEMES } from '../theme/themeEngine.ts';

async function main() {
  const cmd = process.argv[2] ?? 'status';
  const arg = process.argv[3];

  const runtime = new NovaRuntime({
    settingsPath: process.env.NOVA_SETTINGS_PATH ?? '/etc/nova/settings.json',
    sessionScriptPath:
      process.env.NOVA_SESSION_SCRIPT ??
      path.resolve(process.cwd(), 'core/navigation/nova-session-manager.sh'),
    sessionStateDir: process.env.NOVA_STATE_DIR ?? '/run/nova',
    dryRunSession: process.env.NOVA_DRY_RUN === '1',
    romsRoot: arg && cmd === 'scan-roms' ? arg : undefined,
    musicRoot: arg && cmd === 'scan-music' ? arg : undefined,
  });

  await runtime.initialize();

  switch (cmd) {
    case 'status':
      console.log(JSON.stringify(runtime.getSnapshot(), null, 2));
      break;
    case 'switch':
      if (arg !== 'arcade' && arg !== 'music' && arg !== 'desktop' && arg !== 'settings') {
        console.error('Usage: nova-ctl switch <arcade|music|desktop|settings>');
        process.exit(2);
      }
      console.log(JSON.stringify(await runtime.switchEnvironment(arg), null, 2));
      break;
    case 'theme':
      if (!arg || arg === 'list') {
        console.log(
          JSON.stringify(
            {
              activeThemeId: runtime.getSnapshot().settings.theme.themeId,
              available: NOVA_THEMES.map((t) => ({ id: t.id, name: t.name, gpuBudget: t.gpuBudget })),
            },
            null,
            2
          )
        );
      } else if (arg === 'reset') {
        const updated = await runtime.resetThemeToDefault();
        console.log(JSON.stringify(updated.theme, null, 2));
      } else if (isValidThemeId(arg)) {
        const updated = await runtime.setTheme(arg);
        console.log(JSON.stringify(updated.theme, null, 2));
      } else {
        console.error(`Invalid theme '${arg}'. Valid IDs: ${NOVA_THEMES.map((t) => t.id).join(', ')}`);
        process.exit(2);
      }
      break;
    case 'recover':
      await runtime.recoverSession();
      console.log(JSON.stringify({ recovered: true, activeEnv: runtime.getSnapshot().navigation.activeEnv }));
      break;
    case 'scan-roms':
      console.log(JSON.stringify(await runtime.scanArcadeLibrary(), null, 2));
      break;
    case 'scan-music':
      console.log(JSON.stringify(await runtime.scanMusicLibrary(), null, 2));
      break;
    default:
      console.error(`Unknown command: ${cmd}`);
      process.exit(2);
  }
}

main().catch((err) => {
  console.error('nova-ctl error:', err instanceof Error ? err.message : err);
  process.exit(1);
});
