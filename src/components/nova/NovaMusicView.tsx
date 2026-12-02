import { useEffect, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat,
  Repeat1,
  Shuffle,
  Volume2,
  ListMusic,
  Disc3,
  Radio,
  Search,
} from 'lucide-react';
import {
  cycleRepeatMode,
  nextTrack,
  prevTrack,
  searchTracks,
  selectActiveProvider,
  STREAMING_PROVIDERS,
  type MusicPlayerState,
} from '../../../music/musicEngine';
import type { NovaThemeDefinition } from '../../../core/theme/themeEngine';
import { formatDuration, NOVA_HIFI_ALBUM_ART } from './novaSampleCatalog';

type MusicTab = 'now-playing' | 'library' | 'sources';

interface NovaMusicViewProps {
  theme: NovaThemeDefinition;
  musicState: MusicPlayerState;
  volumePercent: number;
  onChangeMusicState: (updater: (prev: MusicPlayerState) => MusicPlayerState) => void;
  onChangeVolume: (vol: number) => void;
}

export function NovaMusicView({
  theme,
  musicState,
  volumePercent,
  onChangeMusicState,
  onChangeVolume,
}: NovaMusicViewProps) {
  const tokens = theme.tokens;
  const [subTab, setSubTab] = useState<MusicTab>('now-playing');
  const [elapsedSec, setElapsedSec] = useState(54);
  const [libraryQuery, setLibraryQuery] = useState('');

  const currentTrack =
    musicState.currentIndex >= 0
      ? musicState.library.find((t) => t.id === musicState.queue[musicState.currentIndex]) ?? null
      : null;

  useEffect(() => {
    if (!musicState.isPlaying || !currentTrack) return;
    const id = window.setInterval(() => {
      setElapsedSec((prev) => {
        if (prev + 1 >= currentTrack.durationSec) {
          onChangeMusicState((s) => nextTrack(s));
          return 0;
        }
        return prev + 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [musicState.isPlaying, currentTrack, onChangeMusicState]);

  const filteredLibrary = searchTracks(musicState.library, libraryQuery);

  const handleSelectTrack = (trackId: string) => {
    const queueIdx = musicState.queue.indexOf(trackId);
    if (queueIdx >= 0) {
      onChangeMusicState((s) => ({ ...s, currentIndex: queueIdx, isPlaying: true }));
      setElapsedSec(0);
      setSubTab('now-playing');
    }
  };

  const duration = currentTrack?.durationSec ?? 1;
  const clampedElapsed = Math.min(elapsedSec, duration);
  const remaining = Math.max(0, duration - clampedElapsed);

  return (
    <div
      className="flex-1 flex flex-col min-h-0"
      style={{ backgroundColor: tokens.viewportBg, color: tokens.textPrimary }}
    >
      {/* Classic iPod-Inspired Sub-Navigation Bar */}
      <div
        className="px-4 py-2 flex items-center justify-between gap-2 shrink-0"
        style={{
          backgroundColor: tokens.barBg,
          borderBottom: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
        }}
      >
        <div className="flex items-center gap-1" role="tablist" aria-label="Music player views">
          {[
            { id: 'now-playing' as const, label: 'Now Playing', icon: Disc3 },
            { id: 'library' as const, label: 'Library', icon: ListMusic },
            { id: 'sources' as const, label: 'Sources', icon: Radio },
          ].map((item) => {
            const Icon = item.icon;
            const active = subTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(item.id)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap"
                style={{
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                  backgroundColor: active ? tokens.accentSoftBg : 'transparent',
                  color: active ? tokens.accentHex : tokens.textSecondary,
                  fontWeight: active ? 700 : 500,
                }}
              >
                <Icon className="h-3 w-3" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>

        <span className="font-mono text-[10px] uppercase tracking-wider" style={{ color: tokens.textMuted }}>
          MPD · ALSA SPK_HP
        </span>
      </div>

      {/* Sub-View 1: Dedicated iPod / Hi-Fi Now Playing */}
      {subTab === 'now-playing' && (
        <div className="flex-1 flex flex-col justify-between p-5 min-h-0 overflow-y-auto">
          {currentTrack ? (
            <>
              <div className="flex flex-col items-center text-center">
                <div
                  className="w-[168px] h-[168px] overflow-hidden"
                  style={{
                    borderRadius: `${tokens.cardRadiusPx}px`,
                    border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
                    boxShadow: tokens.cardShadow,
                    backgroundColor: tokens.surfaceBg,
                  }}
                >
                  <img
                    src={NOVA_HIFI_ALBUM_ART}
                    alt={`${currentTrack.album} album sleeve`}
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="mt-4 max-w-[360px]">
                  <p className="font-mono text-[10px] tracking-widest uppercase" style={{ color: tokens.accentHex }}>
                    Track {musicState.currentIndex + 1} of {musicState.queue.length} · FLAC 44.1 kHz
                  </p>
                  <h2 className="mt-1 text-lg font-semibold tracking-tight truncate">
                    {currentTrack.title}
                  </h2>
                  <p className="mt-0.5 text-xs truncate" style={{ color: tokens.textSecondary }}>
                    {currentTrack.artist} — <span style={{ color: tokens.textMuted }}>{currentTrack.album}</span>
                  </p>
                </div>
              </div>

              {/* Scrubber & Linear Transport Controls */}
              <div className="mt-4 space-y-3.5">
                <div className="space-y-1">
                  <input
                    type="range"
                    aria-label="Track playback position"
                    min={0}
                    max={duration}
                    value={clampedElapsed}
                    onChange={(e) => setElapsedSec(Number(e.target.value))}
                    className="w-full h-1.5 cursor-pointer rounded"
                    style={{ accentColor: tokens.accentHex }}
                  />
                  <div
                    className="flex items-center justify-between font-mono text-[10px] tabular-nums"
                    style={{ color: tokens.textMuted }}
                  >
                    <span>{formatDuration(clampedElapsed)}</span>
                    <span>-{formatDuration(remaining)}</span>
                  </div>
                </div>

                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    aria-label="Toggle shuffle"
                    aria-pressed={musicState.shuffle}
                    onClick={() => onChangeMusicState((s) => ({ ...s, shuffle: !s.shuffle }))}
                    className="p-2"
                    style={{
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                      backgroundColor: musicState.shuffle ? tokens.accentSoftBg : tokens.surfaceBg,
                      color: musicState.shuffle ? tokens.accentHex : tokens.textSecondary,
                      border: `${tokens.borderWidthPx}px solid ${
                        musicState.shuffle ? tokens.borderStrongColor : tokens.borderColor
                      }`,
                    }}
                  >
                    <Shuffle className="h-3.5 w-3.5" />
                  </button>

                  <button
                    type="button"
                    aria-label="Previous track"
                    onClick={() => {
                      onChangeMusicState((s) => prevTrack(s));
                      setElapsedSec(0);
                    }}
                    className="p-2.5"
                    style={{
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                      backgroundColor: tokens.surfaceBg,
                      color: tokens.textPrimary,
                      border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
                    }}
                  >
                    <SkipBack className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    aria-label={musicState.isPlaying ? 'Pause music' : 'Play music'}
                    onClick={() => onChangeMusicState((s) => ({ ...s, isPlaying: !s.isPlaying }))}
                    className="px-5 py-2.5 font-semibold inline-flex items-center gap-1.5 text-xs"
                    style={{
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                      backgroundColor: tokens.accentHex,
                      color: tokens.accentTextHex,
                      border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
                      boxShadow: theme.id === 'cartoon' ? '2px 2px 0px #1F2430' : 'none',
                    }}
                  >
                    {musicState.isPlaying ? (
                      <>
                        <Pause className="h-4 w-4 fill-current" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4 fill-current" />
                        Play
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    aria-label="Next track"
                    onClick={() => {
                      onChangeMusicState((s) => nextTrack(s));
                      setElapsedSec(0);
                    }}
                    className="p-2.5"
                    style={{
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                      backgroundColor: tokens.surfaceBg,
                      color: tokens.textPrimary,
                      border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
                    }}
                  >
                    <SkipForward className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    aria-label={`Repeat mode: ${musicState.repeat}`}
                    onClick={() =>
                      onChangeMusicState((s) => ({ ...s, repeat: cycleRepeatMode(s.repeat) }))
                    }
                    className="p-2"
                    style={{
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                      backgroundColor: musicState.repeat !== 'off' ? tokens.accentSoftBg : tokens.surfaceBg,
                      color: musicState.repeat !== 'off' ? tokens.accentHex : tokens.textSecondary,
                      border: `${tokens.borderWidthPx}px solid ${
                        musicState.repeat !== 'off' ? tokens.borderStrongColor : tokens.borderColor
                      }`,
                    }}
                  >
                    {musicState.repeat === 'one' ? (
                      <Repeat1 className="h-3.5 w-3.5" />
                    ) : (
                      <Repeat className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {/* Linear Volume Bar */}
                <div
                  className="pt-2 flex items-center gap-2.5"
                  style={{ borderTop: `1px solid ${tokens.borderColor}` }}
                >
                  <Volume2 className="h-3.5 w-3.5 shrink-0" style={{ color: tokens.textMuted }} aria-hidden="true" />
                  <input
                    type="range"
                    aria-label="Simulated ALSA volume"
                    min={0}
                    max={100}
                    value={volumePercent}
                    onChange={(e) => onChangeVolume(Number(e.target.value))}
                    className="flex-1 h-1 cursor-pointer rounded"
                    style={{ accentColor: tokens.accentHex }}
                  />
                  <span
                    className="font-mono text-[10px] tabular-nums w-8 text-right"
                    style={{ color: tokens.textMuted }}
                  >
                    {volumePercent}%
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="my-auto text-center space-y-2">
              <p className="text-sm font-semibold">No Audio Files Indexed</p>
              <p className="text-xs" style={{ color: tokens.textMuted }}>
                Add FLAC, MP3, OGG, or WAV tracks to <span className="font-mono">/roms/music</span>.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Sub-View 2: Library & Queue Browser */}
      {subTab === 'library' && (
        <div className="flex-1 flex flex-col min-h-0 p-3.5 space-y-3">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2"
              style={{ color: tokens.textMuted }}
            />
            <input
              type="search"
              aria-label="Search music library"
              value={libraryQuery}
              onChange={(e) => setLibraryQuery(e.target.value)}
              placeholder="Search track, artist, or album..."
              className="w-full py-1.5 pl-8 pr-2.5 text-xs focus:outline-none"
              style={{
                backgroundColor: tokens.surfaceBg,
                color: tokens.textPrimary,
                border: `1px solid ${tokens.borderColor}`,
                borderRadius: `${tokens.buttonRadiusPx}px`,
              }}
            />
          </div>

          <div
            className="flex-1 overflow-y-auto divide-y"
            style={{
              backgroundColor: tokens.surfaceBg,
              border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
              borderRadius: `${tokens.cardRadiusPx}px`,
              borderColor: tokens.borderColor,
            }}
          >
            {filteredLibrary.map((track, idx) => {
              const isCurrent = currentTrack?.id === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => handleSelectTrack(track.id)}
                  className="w-full px-3 py-2.5 text-left flex items-center justify-between gap-3"
                  style={{
                    backgroundColor: isCurrent ? tokens.accentSoftBg : 'transparent',
                  }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-[10px] tabular-nums w-4" style={{ color: tokens.textMuted }}>
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <p
                        className="text-xs font-medium truncate"
                        style={{ color: isCurrent ? tokens.accentHex : tokens.textPrimary }}
                      >
                        {track.title}
                      </p>
                      <p className="text-[11px] truncate" style={{ color: tokens.textMuted }}>
                        {track.artist} · {track.album}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-[10px] tabular-nums shrink-0" style={{ color: tokens.textMuted }}>
                    {formatDuration(track.durationSec)}
                  </span>
                </button>
              );
            })}
            {filteredLibrary.length === 0 && (
              <p className="p-6 text-center text-xs" style={{ color: tokens.textMuted }}>
                No tracks match &ldquo;{libraryQuery}&rdquo;.
              </p>
            )}
          </div>
        </div>
      )}

      {/* Sub-View 3: Honest Single-Active Audio Source Policy */}
      {subTab === 'sources' && (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold">Single-Active Audio Source</p>
            <span className="font-mono text-[10px]" style={{ color: tokens.textMuted }}>
              1 GB RAM Policy
            </span>
          </div>
          <p className="text-[11px] leading-relaxed" style={{ color: tokens.textSecondary }}>
            NOVA runs at most one audio backend at a time. Unsupported ARM64 DRM providers are labeled honestly rather than shipping broken workarounds.
          </p>

          <div className="space-y-2">
            {STREAMING_PROVIDERS.map((p) => {
              const active = musicState.activeProvider === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onChangeMusicState((s) => selectActiveProvider(s, p.id))}
                  className="w-full p-3 text-left"
                  style={{
                    backgroundColor: active ? tokens.accentSoftBg : tokens.surfaceBg,
                    border: `${tokens.borderWidthPx}px solid ${
                      active ? tokens.borderStrongColor : tokens.borderColor
                    }`,
                    borderRadius: `${tokens.cardRadiusPx}px`,
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold">{p.name}</span>
                    <span className="font-mono text-[10px] font-semibold" style={{ color: tokens.accentHex }}>
                      {p.arm64Support}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] leading-snug" style={{ color: tokens.textSecondary }}>
                    {p.playbackPath}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
