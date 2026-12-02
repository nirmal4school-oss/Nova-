import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialMusicState,
  cycleRepeatMode,
  nextTrack,
  prevTrack,
  searchTracks,
  selectActiveProvider,
  STREAMING_PROVIDERS,
  type MusicTrack,
} from './musicEngine';

const TRACKS: MusicTrack[] = [
  { id: 't1', title: 'Aquatic Ambience', artist: 'David Wise', album: 'DKC OST', durationSec: 210, filePath: '/roms/music/01.flac', artworkColor: '#0ea5e9' },
  { id: 't2', title: 'Corridors of Time', artist: 'Yasunori Mitsuda', album: 'Chrono Trigger OST', durationSec: 185, filePath: '/roms/music/02.flac', artworkColor: '#6366f1' },
];

test('nextTrack and prevTrack obey repeat off, all, and one modes', () => {
  let s = createInitialMusicState(TRACKS);
  assert.equal(s.currentIndex, 0);

  s = nextTrack(s);
  assert.equal(s.currentIndex, 1);
  assert.equal(s.isPlaying, true);

  // Repeat off stops at end
  const atEnd = nextTrack(s);
  assert.equal(atEnd.isPlaying, false);

  // Repeat all wraps to 0
  const wrapped = nextTrack({ ...s, repeat: 'all' });
  assert.equal(wrapped.currentIndex, 0);
  assert.equal(wrapped.isPlaying, true);

  // Repeat one stays on index 1
  const stay = nextTrack({ ...s, repeat: 'one' });
  assert.equal(stay.currentIndex, 1);

  // Prev track moves back
  assert.equal(prevTrack(s).currentIndex, 0);
  assert.equal(cycleRepeatMode('off'), 'all');
  assert.equal(cycleRepeatMode('all'), 'one');
  assert.equal(cycleRepeatMode('one'), 'off');
});

test('selectActiveProvider enforces single active provider and Amazon Music is honestly marked unsupported natively', () => {
  const s = selectActiveProvider(createInitialMusicState(TRACKS), 'spotify');
  assert.equal(s.activeProvider, 'spotify');

  const amazon = STREAMING_PROVIDERS.find((p) => p.id === 'amazon-music');
  assert.equal(amazon?.arm64Support, 'Unsupported Natively');
});

test('searchTracks matches artist, album, and title case-insensitively', () => {
  assert.equal(searchTracks(TRACKS, 'mitsuda').length, 1);
  assert.equal(searchTracks(TRACKS, 'dkc').length, 1);
  assert.equal(searchTracks(TRACKS, 'nonexistent').length, 0);
});
