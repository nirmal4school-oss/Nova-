/**
 * NOVA OS — Incremental ROM Scanner & Library Indexer (Phase 4)
 *
 * Guarantees:
 * - Never renames, moves, or modifies user ROM files or save files.
 * - Never deletes cached artwork if a scan transiently fails or a card is unmounted.
 * - Only exposes console filters for systems that actually have supported emulators & ROMs.
 */

export interface SupportedSystemDef {
  id: string;
  label: string;
  folderNames: string[];
  extensions: string[];
  defaultLauncher: string;
}

export interface DiscoveredRomFile {
  romPath: string;
  filename: string;
  sizeBytes: number;
  mtimeMs: number;
}

export interface ArcadeGameRecord {
  id: string;
  systemId: string;
  romPath: string;
  romFilename: string;
  title: string;
  normalizedTitle: string;
  region: string | null;
  coverPath: string | null;
  isFavourite: boolean;
  playCount: number;
  playtimeSeconds: number;
  lastPlayedAt: string | null;
  addedAt: string;
  isPresent: boolean;
}

export interface ScanDiffResult {
  added: ArcadeGameRecord[];
  restored: ArcadeGameRecord[];
  markedMissing: string[];
  unchangedCount: number;
  artworkDeletedCount: number;
}

export const SUPPORTED_SYSTEMS: SupportedSystemDef[] = [
  { id: 'gba', label: 'GBA', folderNames: ['gba'], extensions: ['.gba', '.zip'], defaultLauncher: 'retroarch-mgba' },
  { id: 'psx', label: 'PS1', folderNames: ['psx', 'ps1'], extensions: ['.chd', '.pbp', '.cue', '.m3u'], defaultLauncher: 'retroarch-pcsx_rearmed' },
  { id: 'psp', label: 'PSP', folderNames: ['psp'], extensions: ['.iso', '.cso', '.chd', '.pbp'], defaultLauncher: 'ppsspp-standalone' },
  { id: 'snes', label: 'SNES', folderNames: ['snes', 'sfc'], extensions: ['.sfc', '.smc', '.zip'], defaultLauncher: 'retroarch-snes9x' },
  { id: 'nes', label: 'NES', folderNames: ['nes', 'famicom'], extensions: ['.nes', '.zip'], defaultLauncher: 'retroarch-fceumm' },
  { id: 'nds', label: 'NDS', folderNames: ['nds'], extensions: ['.nds', '.zip'], defaultLauncher: 'drastic.sh' },
  { id: 'arcade', label: 'ARCADE', folderNames: ['arcade', 'mame2003', 'fbneo', 'cps1', 'cps2', 'cps3'], extensions: ['.zip', '.7z'], defaultLauncher: 'retroarch-fbneo' },
  { id: 'gb', label: 'GB', folderNames: ['gb'], extensions: ['.gb', '.zip'], defaultLauncher: 'retroarch-gambatte' },
  { id: 'gbc', label: 'GBC', folderNames: ['gbc'], extensions: ['.gbc', '.zip'], defaultLauncher: 'retroarch-gambatte' },
  { id: 'genesis', label: 'GENESIS', folderNames: ['genesis', 'megadrive'], extensions: ['.md', '.bin', '.gen', '.zip'], defaultLauncher: 'retroarch-genesis_plus_gx' },
  { id: 'n64', label: 'N64', folderNames: ['n64'], extensions: ['.z64', '.n64', '.v64', '.zip'], defaultLauncher: 'mupen64plus' },
  { id: 'dreamcast', label: 'DC', folderNames: ['dreamcast'], extensions: ['.chd', '.cdi', '.gdi'], defaultLauncher: 'dreamcast.sh' },
];

export function detectSystemFromPath(romPath: string): SupportedSystemDef | null {
  const segments = romPath.replace(/\\/g, '/').toLowerCase().split('/').filter(Boolean);
  const ext = (romPath.match(/(\.[a-z0-9]+)$/i)?.[1] ?? '').toLowerCase();
  if (!ext) return null;

  for (const sys of SUPPORTED_SYSTEMS) {
    const folderMatch = segments.some((seg) => sys.folderNames.includes(seg));
    if (folderMatch && sys.extensions.includes(ext)) {
      return sys;
    }
  }
  return null;
}

export function extractTitleAndRegion(filename: string): {
  title: string;
  normalizedTitle: string;
  region: string | null;
} {
  const withoutExt = filename.replace(/\.[^.]+$/, '');
  const regionMatch = withoutExt.match(/\((USA|Europe|Japan|World|UK|France|Germany|En[^)]*)\)/i);
  const region = regionMatch ? regionMatch[1] : null;

  const cleaned = withoutExt
    .replace(/\([^)]*\)/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/[_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const title = cleaned || withoutExt;
  const normalizedTitle = title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return { title, normalizedTitle, region };
}

export function makeGameId(systemId: string, romPath: string): string {
  let hash = 2166136261;
  const key = `${systemId}::${romPath}`;
  for (let i = 0; i < key.length; i++) {
    hash ^= key.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `${systemId}_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export function reconcileRomScan(
  existingLibrary: ArcadeGameRecord[],
  scannedFiles: DiscoveredRomFile[],
  options: { scanSucceeded: boolean; nowIso?: string } = { scanSucceeded: true }
): ScanDiffResult {
  // Safety guarantee: never mark games missing or touch artwork when a scan fails (e.g., transient I/O error)
  if (!options.scanSucceeded) {
    return {
      added: [],
      restored: [],
      markedMissing: [],
      unchangedCount: existingLibrary.length,
      artworkDeletedCount: 0,
    };
  }

  const nowIso = options.nowIso ?? new Date().toISOString();
  const byPath = new Map(existingLibrary.map((g) => [g.romPath, g]));
  const seenPaths = new Set<string>();

  const added: ArcadeGameRecord[] = [];
  const restored: ArcadeGameRecord[] = [];
  let unchangedCount = 0;

  for (const file of scannedFiles) {
    const sys = detectSystemFromPath(file.romPath);
    if (!sys) continue;

    seenPaths.add(file.romPath);
    const existing = byPath.get(file.romPath);

    if (!existing) {
      const { title, normalizedTitle, region } = extractTitleAndRegion(file.filename);
      added.push({
        id: makeGameId(sys.id, file.romPath),
        systemId: sys.id,
        romPath: file.romPath,
        romFilename: file.filename,
        title,
        normalizedTitle,
        region,
        coverPath: null,
        isFavourite: false,
        playCount: 0,
        playtimeSeconds: 0,
        lastPlayedAt: null,
        addedAt: nowIso,
        isPresent: true,
      });
    } else if (!existing.isPresent) {
      restored.push({ ...existing, isPresent: true });
    } else {
      unchangedCount++;
    }
  }

  const markedMissing: string[] = [];
  for (const game of existingLibrary) {
    if (game.isPresent && !seenPaths.has(game.romPath)) {
      markedMissing.push(game.id);
    }
  }

  return {
    added,
    restored,
    markedMissing,
    unchangedCount,
    artworkDeletedCount: 0, // Artwork is never deleted merely because a scan misses a ROM
  };
}

export function filterAndSortGames(
  games: ArcadeGameRecord[],
  opts: {
    systemId?: string;
    query?: string;
    favouritesOnly?: boolean;
    sortBy?: 'alphabetical' | 'recent' | 'most-played' | 'recently-added';
  }
): ArcadeGameRecord[] {
  const q = (opts.query ?? '').trim().toLowerCase();
  const filtered = games.filter((g) => {
    if (!g.isPresent) return false;
    if (opts.systemId && opts.systemId !== 'all' && g.systemId !== opts.systemId) return false;
    if (opts.favouritesOnly && !g.isFavourite) return false;
    if (q && !g.title.toLowerCase().includes(q) && !g.systemId.toLowerCase().includes(q)) return false;
    return true;
  });

  const sorted = [...filtered];
  switch (opts.sortBy ?? 'alphabetical') {
    case 'recent':
      sorted.sort((a, b) => (b.lastPlayedAt ?? '').localeCompare(a.lastPlayedAt ?? '') || a.title.localeCompare(b.title));
      break;
    case 'most-played':
      sorted.sort((a, b) => b.playCount - a.playCount || b.playtimeSeconds - a.playtimeSeconds || a.title.localeCompare(b.title));
      break;
    case 'recently-added':
      sorted.sort((a, b) => b.addedAt.localeCompare(a.addedAt) || a.title.localeCompare(b.title));
      break;
    case 'alphabetical':
    default:
      sorted.sort((a, b) => a.title.localeCompare(b.title));
      break;
  }
  return sorted;
}
