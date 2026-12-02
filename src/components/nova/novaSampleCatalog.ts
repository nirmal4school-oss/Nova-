import type { ArcadeGameRecord } from '../../../arcade/library/romScanner';
import type { MusicTrack } from '../../../music/musicEngine';
import vanguardCover from '../../assets/images/nova_cover_vanguard_1796231208075.jpg';
import velocityCover from '../../assets/images/nova_cover_velocity_1796231210324.jpg';
import chronicleCover from '../../assets/images/nova_cover_chronicle_1796231210820.jpg';
import nocturneCover from '../../assets/images/nova_cover_nocturne_1796231213407.jpg';
import albumHiFiArt from '../../assets/images/nova_album_hifi_1796231210816.jpg';

export interface GameRichMetadata {
  developer: string;
  publisher: string;
  releaseYear: string;
  genre: string;
  players: string;
  fileSizeLabel: string;
  description: string;
  coverUrl: string | null;
  galleryNote: string;
}

export interface NovaSampleGame extends ArcadeGameRecord {
  meta: GameRichMetadata;
}

export const NOVA_HIFI_ALBUM_ART = albumHiFiArt;

export const SAMPLE_ARCADE_GAMES: NovaSampleGame[] = [
  {
    id: 'psx_wipeout',
    systemId: 'psx',
    romPath: '/roms/psx/WipEout 3 (Europe).chd',
    romFilename: 'WipEout 3 (Europe).chd',
    title: 'WipEout 3',
    normalizedTitle: 'wipeout 3',
    region: 'Europe',
    coverPath: velocityCover,
    isFavourite: true,
    playCount: 22,
    playtimeSeconds: 29100,
    lastPlayedAt: '2026-12-02T07:40:00Z',
    addedAt: '2026-11-15T10:00:00Z',
    isPresent: true,
    meta: {
      developer: 'Psygnosis Leeds',
      publisher: 'Sony Computer Entertainment',
      releaseYear: '1999',
      genre: 'Anti-Gravity Racing',
      players: '1–2 Players',
      fileSizeLabel: '348 MB · CHD',
      description:
        'High-velocity F7200 Anti-Gravity Racing League competition across rain-slick elevated brutalist circuits with razor-sharp airbrake physics and minimalist industrial HUD typography.',
      coverUrl: velocityCover,
      galleryNote: 'Original NOVA showcase cover art · No copyrighted box scans bundled.',
    },
  },
  {
    id: 'gba_metroid',
    systemId: 'gba',
    romPath: '/roms/gba/Metroid Fusion (USA).gba',
    romFilename: 'Metroid Fusion (USA).gba',
    title: 'Metroid Fusion',
    normalizedTitle: 'metroid fusion',
    region: 'USA',
    coverPath: vanguardCover,
    isFavourite: true,
    playCount: 14,
    playtimeSeconds: 18420,
    lastPlayedAt: '2026-12-02T07:10:00Z',
    addedAt: '2026-11-18T12:00:00Z',
    isPresent: true,
    meta: {
      developer: 'Nintendo R&D1',
      publisher: 'Nintendo',
      releaseYear: '2002',
      genre: 'Sci-Fi Action Exploration',
      players: '1 Player',
      fileSizeLabel: '8.0 MB · GBA',
      description:
        'Investigate six quarantined biological research sectors aboard the orbiting BSL station after a parasitic outbreak compromises station telemetry and seals deck bulkheads.',
      coverUrl: vanguardCover,
      galleryNote: 'Original NOVA showcase cover art · 3:2 integer-friendly GBA framing.',
    },
  },
  {
    id: 'snes_chrono',
    systemId: 'snes',
    romPath: '/roms/snes/Chrono Trigger (USA).sfc',
    romFilename: 'Chrono Trigger (USA).sfc',
    title: 'Chrono Trigger',
    normalizedTitle: 'chrono trigger',
    region: 'USA',
    coverPath: chronicleCover,
    isFavourite: true,
    playCount: 31,
    playtimeSeconds: 51200,
    lastPlayedAt: '2026-12-02T06:00:00Z',
    addedAt: '2026-11-10T08:00:00Z',
    isPresent: true,
    meta: {
      developer: 'Square',
      publisher: 'Square',
      releaseYear: '1995',
      genre: 'Time-Travel RPG',
      players: '1 Player',
      fileSizeLabel: '4.0 MB · SFC',
      description:
        'Traverse seven eras from Prehistory to the End of Time using seamless Active Time Battle encounters, dual/triple party techs, and multiple branching endings.',
      coverUrl: chronicleCover,
      galleryNote: 'Original NOVA showcase cover art · 4:3 crisp pixel scaling.',
    },
  },
  {
    id: 'nds_castlevania',
    systemId: 'nds',
    romPath: '/roms/nds/Castlevania - Order of Ecclesia (USA).nds',
    romFilename: 'Castlevania - Order of Ecclesia (USA).nds',
    title: 'Castlevania: Order of Ecclesia',
    normalizedTitle: 'castlevania order of ecclesia',
    region: 'USA',
    coverPath: nocturneCover,
    isFavourite: false,
    playCount: 6,
    playtimeSeconds: 7400,
    lastPlayedAt: '2026-11-25T14:00:00Z',
    addedAt: '2026-11-24T11:00:00Z',
    isPresent: true,
    meta: {
      developer: 'Konami',
      publisher: 'Konami',
      releaseYear: '2008',
      genre: 'Gothic Action RPG',
      players: '1 Player',
      fileSizeLabel: '64.0 MB · NDS',
      description:
        'Master the Glyph combat system across haunted coastal monasteries and towering gothic cathedrals using dual-arm weapon combinations and tactical stamina management.',
      coverUrl: nocturneCover,
      galleryNote: 'Original NOVA showcase cover art · Launches via dArkOS drastic.sh wrapper.',
    },
  },
  {
    id: 'psp_lumines',
    systemId: 'psp',
    romPath: '/roms/psp/Lumines (USA).chd',
    romFilename: 'Lumines (USA).chd',
    title: 'Lumines',
    normalizedTitle: 'lumines',
    region: 'USA',
    coverPath: null,
    isFavourite: false,
    playCount: 9,
    playtimeSeconds: 9800,
    lastPlayedAt: '2026-11-29T18:20:00Z',
    addedAt: '2026-11-22T09:30:00Z',
    isPresent: true,
    meta: {
      developer: 'Q Entertainment',
      publisher: 'Ubisoft / Bandai',
      releaseYear: '2004',
      genre: 'Audio-Visual Puzzle',
      players: '1–2 Players',
      fileSizeLabel: '142 MB · CHD',
      description:
        'Synchronize falling two-tone blocks with a beat-locked timeline sweep that transforms every cleared cluster into layered electronic percussion and skin transitions.',
      coverUrl: null,
      galleryNote: 'Demonstrates NOVA hardware spine-card fallback when local cover cache is empty.',
    },
  },
  {
    id: 'arcade_metal_slug',
    systemId: 'arcade',
    romPath: '/roms/arcade/mslugx.zip',
    romFilename: 'mslugx.zip',
    title: 'Metal Slug X',
    normalizedTitle: 'metal slug x',
    region: 'World',
    coverPath: null,
    isFavourite: true,
    playCount: 19,
    playtimeSeconds: 11300,
    lastPlayedAt: '2026-11-30T19:00:00Z',
    addedAt: '2026-11-20T16:00:00Z',
    isPresent: true,
    meta: {
      developer: 'SNK',
      publisher: 'SNK',
      releaseYear: '1999',
      genre: 'Run-and-Gun Coin-Op',
      players: '1–2 Players',
      fileSizeLabel: '28.4 MB · FBNeo ZIP',
      description:
        'Remixed Neo Geo MVS arcade classic featuring hand-animated pixel machinery, destructible desert and rail-yard stages, and relentless 60 Hz coin-op pacing.',
      coverUrl: null,
      galleryNote: 'Demonstrates NOVA hardware spine-card fallback for arcade ZIP archives.',
    },
  },
];

export const SAMPLE_MUSIC_TRACKS: MusicTrack[] = [
  {
    id: 't1',
    title: 'Xpander (Edit)',
    artist: 'Sasha',
    album: 'WipEout 3 · Original Sessions',
    durationSec: 242,
    filePath: '/roms/music/01_xpander.flac',
    artworkColor: 'from-sky-900 to-slate-950',
  },
  {
    id: 't2',
    title: 'Corridors of Time',
    artist: 'Yasunori Mitsuda',
    album: 'Chrono Trigger · Acoustic Suite',
    durationSec: 185,
    filePath: '/roms/music/02_corridors_of_time.flac',
    artworkColor: 'from-indigo-900 to-slate-950',
  },
  {
    id: 't3',
    title: 'Aquatic Ambience',
    artist: 'David Wise',
    album: 'Donkey Kong Country · Master Tape',
    durationSec: 210,
    filePath: '/roms/music/03_aquatic_ambience.flac',
    artworkColor: 'from-cyan-900 to-slate-950',
  },
  {
    id: 't4',
    title: 'An Empty Tome',
    artist: 'Michiru Yamane',
    album: 'Order of Ecclesia · Nocturne Disc',
    durationSec: 198,
    filePath: '/roms/music/04_empty_tome.flac',
    artworkColor: 'from-slate-800 to-slate-950',
  },
];

export function formatPlaytime(seconds: number): string {
  const hours = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  if (hours === 0) return `${mins}m`;
  return `${hours}h ${mins.toString().padStart(2, '0')}m`;
}

export function formatDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}
