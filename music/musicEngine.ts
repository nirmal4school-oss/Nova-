/**
 * NOVA OS — iPod-Inspired Music Engine & Provider Policy (Phase 5)
 *
 * Designed to pair with lightweight Linux MPD (Music Player Daemon) over ALSA SPK_HP
 * for reliable offline local playback on 1 GB RAM, plus honest ARM64 streaming provider
 * selection (at most one streaming provider active at a time).
 */

export type StreamingProviderId = 'local-only' | 'spotify' | 'youtube-music' | 'amazon-music';
export type RepeatMode = 'off' | 'all' | 'one';

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationSec: number;
  filePath: string;
  artworkColor: string;
}

export interface StreamingProviderSpec {
  id: StreamingProviderId;
  name: string;
  arm64Support: 'Supported Offline' | 'Conditional (Account/Connect)' | 'Browser-Only (Heavy on 1GB)' | 'Unsupported Natively';
  drmRequirement: string;
  authMechanism: string;
  playbackPath: string;
  tosComplianceNote: string;
}

export const STREAMING_PROVIDERS: StreamingProviderSpec[] = [
  {
    id: 'local-only',
    name: 'Local Library (MPD)',
    arm64Support: 'Supported Offline',
    drmRequirement: 'None (FLAC, MP3, OGG, OPUS, M4A on /roms/music)',
    authMechanism: 'None required',
    playbackPath: 'Native Linux mpd + ALSA SPK_HP (~12–25 MB RAM)',
    tosComplianceNote: 'User-owned local files; works 100% offline with background playback.',
  },
  {
    id: 'spotify',
    name: 'Spotify',
    arm64Support: 'Conditional (Account/Connect)',
    drmRequirement: 'Encrypted Ogg/AAC stream; Widevine required for web player',
    authMechanism: 'Spotify Premium account + official OAuth / Spotify Connect',
    playbackPath: 'No official ARM64 Linux desktop app; Spotify Connect receiver (e.g., librespot) requires Premium and must be tested for API/ToS compliance.',
    tosComplianceNote: 'Never bypass DRM or store plaintext credentials; official Premium account required.',
  },
  {
    id: 'youtube-music',
    name: 'YouTube Music',
    arm64Support: 'Browser-Only (Heavy on 1GB)',
    drmRequirement: 'Web EME / Widevine for licensed audio tiers',
    authMechanism: 'Google OAuth in browser session',
    playbackPath: 'No official ARM64 Linux client; browser web app requires benchmarking on 1 GB RAM + ZRam. YouTube also exposed via separate lightweight browser/Kodi path.',
    tosComplianceNote: 'Do not implement DRM bypass or unauthorized scraping workarounds.',
  },
  {
    id: 'amazon-music',
    name: 'Amazon Music',
    arm64Support: 'Unsupported Natively',
    drmRequirement: 'Strict Widevine L3/L1 DRM; no open ARM64 Linux client',
    authMechanism: 'Amazon account web auth',
    playbackPath: 'Marked UNSUPPORTED natively on ARM64 Linux 1 GB RAM; browser playback unverified due to ARM64 Widevine CDM restrictions.',
    tosComplianceNote: 'Explicitly flagged unsupported rather than shipping broken or non-compliant workarounds.',
  },
];

export interface MusicPlayerState {
  library: MusicTrack[];
  queue: string[];
  currentIndex: number;
  isPlaying: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  activeProvider: StreamingProviderId;
  backgroundPlaybackEnabled: boolean;
}

export function createInitialMusicState(library: MusicTrack[]): MusicPlayerState {
  return {
    library,
    queue: library.map((t) => t.id),
    currentIndex: library.length > 0 ? 0 : -1,
    isPlaying: false,
    shuffle: false,
    repeat: 'off',
    activeProvider: 'local-only',
    backgroundPlaybackEnabled: true,
  };
}

export function nextTrack(state: MusicPlayerState): MusicPlayerState {
  if (state.queue.length === 0) return { ...state, currentIndex: -1, isPlaying: false };
  if (state.repeat === 'one' && state.currentIndex >= 0) {
    return { ...state, isPlaying: true };
  }
  const nextIdx = state.currentIndex + 1;
  if (nextIdx < state.queue.length) {
    return { ...state, currentIndex: nextIdx, isPlaying: true };
  }
  if (state.repeat === 'all') {
    return { ...state, currentIndex: 0, isPlaying: true };
  }
  return { ...state, isPlaying: false };
}

export function prevTrack(state: MusicPlayerState): MusicPlayerState {
  if (state.queue.length === 0) return { ...state, currentIndex: -1, isPlaying: false };
  const prevIdx = state.currentIndex - 1;
  if (prevIdx >= 0) {
    return { ...state, currentIndex: prevIdx, isPlaying: true };
  }
  return { ...state, currentIndex: state.repeat === 'all' ? state.queue.length - 1 : 0, isPlaying: true };
}

export function cycleRepeatMode(mode: RepeatMode): RepeatMode {
  if (mode === 'off') return 'all';
  if (mode === 'all') return 'one';
  return 'off';
}

export function selectActiveProvider(
  state: MusicPlayerState,
  provider: StreamingProviderId
): MusicPlayerState {
  // Enforces single active streaming provider at a time
  return { ...state, activeProvider: provider };
}

export function searchTracks(library: MusicTrack[], query: string): MusicTrack[] {
  const q = query.trim().toLowerCase();
  if (!q) return library;
  return library.filter(
    (t) =>
      t.title.toLowerCase().includes(q) ||
      t.artist.toLowerCase().includes(q) ||
      t.album.toLowerCase().includes(q)
  );
}
