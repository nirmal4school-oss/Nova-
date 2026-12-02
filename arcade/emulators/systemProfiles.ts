/**
 * NOVA OS — Emulator System Profiles (Browser & Node Pure Module)
 *
 * Cleanly adapts audited ROM folder layouts, file extensions, and emulator launch
 * contracts from southoz/dArkOSRE-R36 (files/ROOTFS/etc/emulationstation/es_systems.cfg)
 * so existing /roms/<system> collections on EASYROMS work seamlessly without moving files.
 *
 * Provenance: southoz/dArkOSRE-R36 es_systems.cfg (inspected live).
 * NOTE: Contains zero proprietary ROMs or emulator binaries.
 */

export interface EmulatorSystemProfile {
  id: string;
  shortLabel: string;
  fullName: string;
  manufacturer: string;
  era: string;
  romDirectory: string;
  extensions: string[];
  runnerType: 'retroarch' | 'standalone';
  defaultCoreOrWrapper: string;
  aspectHint: '4:3' | '3:2' | '10:9' | '16:9' | 'dual';
  accentHex: string;
  provenance: string;
}

export const EMULATOR_SYSTEM_PROFILES: readonly EmulatorSystemProfile[] = [
  {
    id: 'gba',
    shortLabel: 'GBA',
    fullName: 'Game Boy Advance',
    manufacturer: 'Nintendo',
    era: '2001 · 32-Bit Handheld',
    romDirectory: '/roms/gba',
    extensions: ['.gba', '.zip', '.7z'],
    runnerType: 'retroarch',
    defaultCoreOrWrapper: 'mgba_libretro.so',
    aspectHint: '3:2',
    accentHex: '#818CF8',
    provenance: 'dArkOSRE-R36 es_systems.cfg (gba)',
  },
  {
    id: 'psx',
    shortLabel: 'PS1',
    fullName: 'PlayStation',
    manufacturer: 'Sony Computer Entertainment',
    era: '1994 · 32-Bit Optical',
    romDirectory: '/roms/psx',
    extensions: ['.chd', '.cue', '.pbp', '.m3u', '.iso', '.bin', '.img'],
    runnerType: 'retroarch',
    defaultCoreOrWrapper: 'pcsx_rearmed_libretro.so',
    aspectHint: '4:3',
    accentHex: '#38BDF8',
    provenance: 'dArkOSRE-R36 es_systems.cfg (psx)',
  },
  {
    id: 'psp',
    shortLabel: 'PSP',
    fullName: 'PlayStation Portable',
    manufacturer: 'Sony Computer Entertainment',
    era: '2004 · Portable 3D',
    romDirectory: '/roms/psp',
    extensions: ['.iso', '.cso', '.chd', '.pbp'],
    runnerType: 'standalone',
    defaultCoreOrWrapper: '/opt/ppsspp/PPSSPPSDL',
    aspectHint: '16:9',
    accentHex: '#22D3EE',
    provenance: 'dArkOSRE-R36 standalone PPSSPP profile',
  },
  {
    id: 'snes',
    shortLabel: 'SNES',
    fullName: 'Super Nintendo',
    manufacturer: 'Nintendo',
    era: '1990 · 16-Bit Home',
    romDirectory: '/roms/snes',
    extensions: ['.sfc', '.smc', '.fig', '.zip', '.7z'],
    runnerType: 'retroarch',
    defaultCoreOrWrapper: 'snes9x_libretro.so',
    aspectHint: '4:3',
    accentHex: '#A78BFA',
    provenance: 'dArkOSRE-R36 es_systems.cfg (snes)',
  },
  {
    id: 'nds',
    shortLabel: 'NDS',
    fullName: 'Nintendo DS',
    manufacturer: 'Nintendo',
    era: '2004 · Dual-Screen',
    romDirectory: '/roms/nds',
    extensions: ['.nds', '.zip', '.7z'],
    runnerType: 'standalone',
    defaultCoreOrWrapper: '/usr/local/bin/drastic.sh',
    aspectHint: 'dual',
    accentHex: '#60A5FA',
    provenance: 'dArkOSRE-R36 es_systems.cfg (nds -> drastic.sh)',
  },
  {
    id: 'arcade',
    shortLabel: 'ARCADE',
    fullName: 'Arcade (FBNeo)',
    manufacturer: 'Multi-Board JAMMA',
    era: '1980s–2000s · Coin-Op',
    romDirectory: '/roms/arcade',
    extensions: ['.zip', '.7z', '.cue'],
    runnerType: 'retroarch',
    defaultCoreOrWrapper: 'fbneo_libretro.so',
    aspectHint: '4:3',
    accentHex: '#F59E0B',
    provenance: 'dArkOSRE-R36 es_systems.cfg (arcade)',
  },
  {
    id: 'nes',
    shortLabel: 'NES',
    fullName: 'Nintendo Entertainment System',
    manufacturer: 'Nintendo',
    era: '1983 · 8-Bit Home',
    romDirectory: '/roms/nes',
    extensions: ['.nes', '.zip', '.7z'],
    runnerType: 'retroarch',
    defaultCoreOrWrapper: 'fceumm_libretro.so',
    aspectHint: '4:3',
    accentHex: '#94A3B8',
    provenance: 'dArkOSRE-R36 es_systems.cfg (nes)',
  },
  {
    id: 'gb',
    shortLabel: 'GB',
    fullName: 'Game Boy',
    manufacturer: 'Nintendo',
    era: '1989 · Monochrome Handheld',
    romDirectory: '/roms/gb',
    extensions: ['.gb', '.dmg', '.zip', '.7z'],
    runnerType: 'retroarch',
    defaultCoreOrWrapper: 'gambatte_libretro.so',
    aspectHint: '10:9',
    accentHex: '#94A3B8',
    provenance: 'dArkOSRE-R36 es_systems.cfg (gb)',
  },
  {
    id: 'gbc',
    shortLabel: 'GBC',
    fullName: 'Game Boy Color',
    manufacturer: 'Nintendo',
    era: '1998 · Color Handheld',
    romDirectory: '/roms/gbc',
    extensions: ['.gbc', '.gb', '.zip', '.7z'],
    runnerType: 'retroarch',
    defaultCoreOrWrapper: 'gambatte_libretro.so',
    aspectHint: '10:9',
    accentHex: '#34D399',
    provenance: 'dArkOSRE-R36 es_systems.cfg (gbc)',
  },
  {
    id: 'genesis',
    shortLabel: 'MD',
    fullName: 'Mega Drive / Genesis',
    manufacturer: 'SEGA',
    era: '1988 · 16-Bit Home',
    romDirectory: '/roms/megadrive',
    extensions: ['.md', '.gen', '.smd', '.bin', '.chd', '.zip', '.7z'],
    runnerType: 'retroarch',
    defaultCoreOrWrapper: 'genesis_plus_gx_libretro.so',
    aspectHint: '4:3',
    accentHex: '#38BDF8',
    provenance: 'dArkOSRE-R36 es_systems.cfg (megadrive)',
  },
  {
    id: 'n64',
    shortLabel: 'N64',
    fullName: 'Nintendo 64',
    manufacturer: 'Nintendo',
    era: '1996 · 64-Bit Home',
    romDirectory: '/roms/n64',
    extensions: ['.z64', '.n64', '.v64', '.zip', '.7z'],
    runnerType: 'standalone',
    defaultCoreOrWrapper: '/opt/mupen64plus/mupen64plus',
    aspectHint: '4:3',
    accentHex: '#818CF8',
    provenance: 'dArkOSRE-R36 es_systems.cfg (n64)',
  },
  {
    id: 'dreamcast',
    shortLabel: 'DC',
    fullName: 'Dreamcast',
    manufacturer: 'SEGA',
    era: '1998 · 128-Bit Optical',
    romDirectory: '/roms/dreamcast',
    extensions: ['.chd', '.gdi', '.cdi', '.cue', '.m3u'],
    runnerType: 'standalone',
    defaultCoreOrWrapper: '/usr/local/bin/dreamcast.sh',
    aspectHint: '4:3',
    accentHex: '#F97316',
    provenance: 'dArkOSRE-R36 es_systems.cfg (dreamcast -> dreamcast.sh)',
  },
];

const PROFILE_BY_ID = new Map<string, EmulatorSystemProfile>(
  EMULATOR_SYSTEM_PROFILES.map((p) => [p.id, p])
);

export function getEmulatorSystemProfile(systemId: string): EmulatorSystemProfile | undefined {
  return PROFILE_BY_ID.get(systemId.toLowerCase());
}
