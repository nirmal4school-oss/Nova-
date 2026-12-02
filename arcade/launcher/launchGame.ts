/**
 * NOVA OS — Emulator Launch Coordinator (Phase 4)
 *
 * Preserves existing upstream dArkOSRE-R36 emulator infrastructure (RetroArch,
 * Advanced Drastic / Drastic, PPSSPP, Mupen64Plus, Dreamcast, Saturn) rather
 * than breaking per-emulator controller mappings or hotkeys.
 */

export interface LaunchPlan {
  systemId: string;
  romPath: string;
  preLaunchCommands: string[];
  emulatorCommand: string[];
  postExitCommands: string[];
}

const SYSTEM_LAUNCH_MAP: Record<string, (romPath: string) => string[]> = {
  gba: (rom) => ['/usr/local/bin/retroarch', '-L', '/home/ark/.config/retroarch/cores/mgba_libretro.so', rom],
  psx: (rom) => ['/usr/local/bin/retroarch', '-L', '/home/ark/.config/retroarch/cores/pcsx_rearmed_libretro.so', rom],
  psp: (rom) => ['/opt/ppsspp/PPSSPPSDL', rom],
  snes: (rom) => ['/usr/local/bin/retroarch', '-L', '/home/ark/.config/retroarch/cores/snes9x_libretro.so', rom],
  nes: (rom) => ['/usr/local/bin/retroarch', '-L', '/home/ark/.config/retroarch/cores/fceumm_libretro.so', rom],
  nds: (rom) => ['/usr/local/bin/drastic.sh', rom],
  arcade: (rom) => ['/usr/local/bin/retroarch', '-L', '/home/ark/.config/retroarch/cores/fbneo_libretro.so', rom],
  gb: (rom) => ['/usr/local/bin/retroarch', '-L', '/home/ark/.config/retroarch/cores/gambatte_libretro.so', rom],
  gbc: (rom) => ['/usr/local/bin/retroarch', '-L', '/home/ark/.config/retroarch/cores/gambatte_libretro.so', rom],
  genesis: (rom) => ['/usr/local/bin/retroarch', '-L', '/home/ark/.config/retroarch/cores/genesis_plus_gx_libretro.so', rom],
  n64: (rom) => ['/opt/mupen64plus/mupen64plus', rom],
  dreamcast: (rom) => ['/usr/local/bin/dreamcast.sh', rom],
};

export function buildEmulatorLaunchPlan(systemId: string, romPath: string): LaunchPlan | null {
  const builder = SYSTEM_LAUNCH_MAP[systemId.toLowerCase()];
  if (!builder) return null;

  return {
    systemId: systemId.toLowerCase(),
    romPath,
    preLaunchCommands: [
      '/opt/nova/bin/nova-session-manager.sh gameplay-enter',
      '/usr/local/bin/perfmax',
    ],
    emulatorCommand: builder(romPath),
    postExitCommands: [
      '/usr/local/bin/perfnorm',
      '/opt/nova/bin/nova-session-manager.sh gameplay-exit',
    ],
  };
}
