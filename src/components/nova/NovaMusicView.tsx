import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Shuffle,
  Volume2,
  Radio,
  Disc3,
  ListMusic,
} from 'lucide-react';
import {
  nextTrack,
  prevTrack,
  selectActiveProvider,
  STREAMING_PROVIDERS,
  type MusicPlayerState,
} from '../../../music/musicEngine';
import type { NovaThemeDefinition } from '../../../core/theme/themeEngine';
import { formatDuration, NOVA_HIFI_ALBUM_ART } from './novaSampleCatalog';

type WheelKey = 'MENU' | 'PLAY' | 'PREV' | 'NEXT' | 'SELECT';
type SourceMode = 'local' | 'streaming';

interface NovaMusicViewProps {
  theme: NovaThemeDefinition;
  animationsDisabled?: boolean;
  musicState: MusicPlayerState;
  volumePercent: number;
  onChangeMusicState: (updater: (prev: MusicPlayerState) => MusicPlayerState) => void;
  onChangeVolume: (vol: number) => void;
}

const WEB_RADIO_STATIONS = [
  { id: 'radio-groove', title: 'SomaFM Groove Salad', artist: 'Ambient / Chillout', badge: 'WEB RADIO' },
  { id: 'radio-defcon', title: 'SomaFM DEF CON Radio', artist: 'Synth / Hacker Beats', badge: 'WEB RADIO' },
  { id: 'radio-nightride', title: 'Nightride FM', artist: 'Synthwave / Retrowave', badge: 'WEB RADIO' },
];

export function NovaMusicView({
  theme,
  animationsDisabled = false,
  musicState,
  volumePercent,
  onChangeMusicState,
  onChangeVolume,
}: NovaMusicViewProps) {
  const tokens = theme.tokens;
  const [sourceMode, setSourceMode] = useState<SourceMode>('local');
  const [fullNowPlaying, setFullNowPlaying] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(54);
  const [highlightedWheel, setHighlightedWheel] = useState<WheelKey | null>(null);
  const [activeStation, setActiveStation] = useState<string | null>(null);
  const flashTimerRef = useRef<number | null>(null);

  const currentTrack =
    musicState.currentIndex >= 0
      ? musicState.library.find((t) => t.id === musicState.queue[musicState.currentIndex]) ?? null
      : null;

  const triggerWheelFlash = useCallback((key: WheelKey) => {
    setHighlightedWheel(key);
    if (flashTimerRef.current !== null) {
      window.clearTimeout(flashTimerRef.current);
    }
    flashTimerRef.current = window.setTimeout(() => {
      setHighlightedWheel(null);
    }, 220);
  }, []);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current !== null) {
        window.clearTimeout(flashTimerRef.current);
      }
    };
  }, []);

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

  const handlePrev = useCallback(() => {
    triggerWheelFlash('PREV');
    setActiveStation(null);
    onChangeMusicState((s) => prevTrack(s));
    setElapsedSec(0);
  }, [onChangeMusicState, triggerWheelFlash]);

  const handleNext = useCallback(() => {
    triggerWheelFlash('NEXT');
    setActiveStation(null);
    onChangeMusicState((s) => nextTrack(s));
    setElapsedSec(0);
  }, [onChangeMusicState, triggerWheelFlash]);

  const handleTogglePlay = useCallback(() => {
    triggerWheelFlash('PLAY');
    onChangeMusicState((s) => ({ ...s, isPlaying: !s.isPlaying }));
  }, [onChangeMusicState, triggerWheelFlash]);

  const handleToggleSource = useCallback(() => {
    triggerWheelFlash('MENU');
    setSourceMode((prev) => (prev === 'local' ? 'streaming' : 'local'));
  }, [triggerWheelFlash]);

  const handleSelectTrack = useCallback(
    (trackId: string) => {
      triggerWheelFlash('SELECT');
      setActiveStation(null);
      const queueIdx = musicState.queue.indexOf(trackId);
      if (queueIdx >= 0) {
        onChangeMusicState((s) => ({ ...s, currentIndex: queueIdx, isPlaying: true }));
        setElapsedSec(0);
      }
    },
    [musicState.queue, onChangeMusicState, triggerWheelFlash]
  );

  // Keyboard bindings matching R36 Ultra controls in Music mode
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNext();
      } else if (e.key === ' ' || e.key === 'b' || e.key === 'B') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'x' || e.key === 'X') {
        e.preventDefault();
        handleToggleSource();
      } else if (e.key === 'y' || e.key === 'Y') {
        e.preventDefault();
        setFullNowPlaying((v) => !v);
        onChangeMusicState((s) => ({ ...s, shuffle: !s.shuffle }));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleNext, handlePrev, handleTogglePlay, handleToggleSource, onChangeMusicState]);

  const duration = currentTrack?.durationSec ?? 1;
  const clampedElapsed = Math.min(elapsedSec, duration);
  const activeRadioObj = activeStation
    ? WEB_RADIO_STATIONS.find((s) => s.id === activeStation) ?? null
    : null;

  const displayTitle = activeRadioObj
    ? activeRadioObj.title
    : musicState.activeProvider === 'spotify'
      ? 'Spotify Connect Ready'
      : currentTrack?.title ?? 'No Track Loaded';
  const displayArtist = activeRadioObj
    ? activeRadioObj.artist
    : musicState.activeProvider === 'spotify'
      ? "Cast to 'NOVA-R36Ultra' (librespot)"
      : currentTrack
        ? `${currentTrack.artist} · ${currentTrack.album}`
        : 'Add tracks to /roms/music';
  const sourceLabel = activeRadioObj
    ? 'WEB RADIO'
    : musicState.activeProvider === 'spotify'
      ? 'SPOTIFY CONNECT'
      : 'MPD LOCAL';

  return (
    <div
      className="flex-1 flex flex-col justify-between p-3 gap-2.5 min-h-0 overflow-hidden"
      style={{ backgroundColor: tokens.viewportBg, color: tokens.textPrimary }}
    >
      {/* UPPER DISPLAY CARD: Authentic Split iPod Screen */}
      <div
        className="flex-1 min-h-0 flex flex-col overflow-hidden"
        style={{
          backgroundColor: tokens.surfaceBg,
          border: `${Math.max(1, tokens.borderWidthPx)}px solid ${tokens.borderStrongColor}`,
          borderRadius: `${Math.max(10, tokens.cardRadiusPx)}px`,
          boxShadow: tokens.cardShadow,
        }}
      >
        {/* Display Top Strip */}
        <div
          className="px-3 py-1.5 flex items-center justify-between gap-2 shrink-0"
          style={{
            backgroundColor: tokens.barBg,
            borderBottom: `1px solid ${tokens.borderColor}`,
          }}
        >
          <div className="flex items-center gap-1" role="tablist" aria-label="Music source mode">
            <button
              type="button"
              role="tab"
              aria-selected={sourceMode === 'local'}
              onClick={() => setSourceMode('local')}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap"
              style={{
                borderRadius: `${tokens.buttonRadiusPx}px`,
                backgroundColor: sourceMode === 'local' ? tokens.accentSoftBg : 'transparent',
                color: sourceMode === 'local' ? tokens.accentHex : tokens.textMuted,
              }}
            >
              <ListMusic className="h-3 w-3" aria-hidden="true" />
              Local MPD
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sourceMode === 'streaming'}
              onClick={() => setSourceMode('streaming')}
              className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap"
              style={{
                borderRadius: `${tokens.buttonRadiusPx}px`,
                backgroundColor: sourceMode === 'streaming' ? tokens.accentSoftBg : 'transparent',
                color: sourceMode === 'streaming' ? tokens.accentHex : tokens.textMuted,
              }}
            >
              <Radio className="h-3 w-3" aria-hidden="true" />
              Streaming
            </button>
          </div>

          <div className="flex items-center gap-2 font-mono text-[9px] shrink-0" style={{ color: tokens.textMuted }}>
            <span>ALSA SPK_HP</span>
            <button
              type="button"
              aria-label="Toggle Shuffle and Focus View"
              onClick={() => {
                setFullNowPlaying((v) => !v);
                onChangeMusicState((s) => ({ ...s, shuffle: !s.shuffle }));
              }}
              className="inline-flex items-center gap-1 px-1.5 py-0.5"
              style={{
                borderRadius: `${tokens.buttonRadiusPx}px`,
                backgroundColor: musicState.shuffle ? tokens.accentSoftBg : 'transparent',
                color: musicState.shuffle ? tokens.accentHex : tokens.textMuted,
              }}
            >
              <Shuffle className="h-2.5 w-2.5" aria-hidden="true" />
              <span>Y</span>
            </button>
          </div>
        </div>

        {/* Split Display Body: Left Browser | Right Now Playing + Equalizer */}
        <div className="flex-1 min-h-0 flex">
          {!fullNowPlaying && (
            <div
              className="w-[49%] flex flex-col overflow-y-auto p-1.5 space-y-1"
              style={{ borderRight: `1px solid ${tokens.borderColor}` }}
            >
              {sourceMode === 'local' ? (
                musicState.library.map((track) => {
                  const active = !activeStation && currentTrack?.id === track.id;
                  return (
                    <button
                      key={track.id}
                      type="button"
                      onClick={() => handleSelectTrack(track.id)}
                      className="w-full px-2 py-1.5 text-left flex items-center justify-between gap-1.5 text-[11px] transition-colors"
                      style={{
                        borderRadius: `${tokens.buttonRadiusPx}px`,
                        backgroundColor: active ? tokens.accentHex : 'transparent',
                        color: active ? tokens.accentTextHex : tokens.textPrimary,
                        fontWeight: active ? 700 : 500,
                      }}
                    >
                      <span className="truncate">{track.title}</span>
                      <span
                        className="font-mono text-[9px] shrink-0 tabular-nums"
                        style={{ color: active ? tokens.accentTextHex : tokens.textMuted }}
                      >
                        {formatDuration(track.durationSec)}
                      </span>
                    </button>
                  );
                })
              ) : (
                <>
                  {STREAMING_PROVIDERS.filter((p) => p.id !== 'amazon-music').map((prov) => {
                    const selected = !activeStation && musicState.activeProvider === prov.id;
                    return (
                      <button
                        key={prov.id}
                        type="button"
                        onClick={() => {
                          triggerWheelFlash('SELECT');
                          setActiveStation(null);
                          onChangeMusicState((s) => selectActiveProvider(s, prov.id));
                        }}
                        className="w-full px-2 py-1.5 text-left flex items-center justify-between gap-1 text-[10px]"
                        style={{
                          borderRadius: `${tokens.buttonRadiusPx}px`,
                          backgroundColor: selected ? tokens.accentHex : 'transparent',
                          color: selected ? tokens.accentTextHex : tokens.textPrimary,
                          fontWeight: selected ? 700 : 500,
                        }}
                      >
                        <span className="truncate">{prov.name}</span>
                        <span className="font-mono text-[8px] shrink-0 opacity-80">
                          {prov.id === 'spotify' ? 'librespot' : 'MPD'}
                        </span>
                      </button>
                    );
                  })}
                  {WEB_RADIO_STATIONS.map((st) => {
                    const selected = activeStation === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => {
                          triggerWheelFlash('SELECT');
                          setActiveStation(st.id);
                          onChangeMusicState((s) => ({ ...s, isPlaying: true }));
                        }}
                        className="w-full px-2 py-1.5 text-left flex items-center justify-between gap-1 text-[10px]"
                        style={{
                          borderRadius: `${tokens.buttonRadiusPx}px`,
                          backgroundColor: selected ? tokens.accentHex : 'transparent',
                          color: selected ? tokens.accentTextHex : tokens.textSecondary,
                          fontWeight: selected ? 700 : 500,
                        }}
                      >
                        <span className="truncate">{st.title}</span>
                        <span className="font-mono text-[8px] shrink-0">LIVE</span>
                      </button>
                    );
                  })}
                </>
              )}
            </div>
          )}

          {/* Right Pane: Album Art + Equalizer + Metadata + Scrubber + Volume */}
          <div className="flex-1 min-w-0 p-2.5 flex flex-col justify-between">
            <div className="flex items-center justify-center gap-3">
              <div
                className="relative h-[78px] w-[78px] shrink-0 overflow-hidden"
                style={{
                  borderRadius: `${tokens.cardRadiusPx}px`,
                  border: `1px solid ${tokens.borderStrongColor}`,
                  backgroundColor: tokens.surfaceMutedBg,
                }}
              >
                <img
                  src={NOVA_HIFI_ALBUM_ART}
                  alt={`${displayTitle} artwork`}
                  className="h-full w-full object-cover"
                />
                {musicState.isPlaying && (
                  <span
                    className="absolute bottom-1 right-1 h-4 w-4 rounded-full flex items-center justify-center"
                    style={{ backgroundColor: tokens.accentHex, color: tokens.accentTextHex }}
                  >
                    <Disc3
                      className={`h-2.5 w-2.5 ${animationsDisabled ? '' : 'animate-spin'}`}
                      aria-hidden="true"
                    />
                  </span>
                )}
              </div>

              {/* Animated Equalizer Bars */}
              <div className="flex items-end gap-1 h-12" aria-hidden="true">
                {[0.45, 0.85, 0.6, 1.0, 0.7, 0.4].map((h, idx) => (
                  <span
                    key={idx}
                    className={`w-1.5 rounded-t transition-all ${
                      musicState.isPlaying && !animationsDisabled ? 'animate-pulse' : ''
                    }`}
                    style={{
                      height: musicState.isPlaying ? `${Math.round(h * 42)}px` : '6px',
                      backgroundColor: musicState.isPlaying ? tokens.accentHex : tokens.borderColor,
                      animationDelay: `${idx * 110}ms`,
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="text-center mt-1.5 min-w-0">
              <p className="font-mono text-[9px] uppercase tracking-wider font-semibold" style={{ color: tokens.accentHex }}>
                {sourceLabel} {musicState.isPlaying ? '· PLAYING' : '· PAUSED'}
              </p>
              <p className="text-xs font-bold truncate mt-0.5">{displayTitle}</p>
              <p className="text-[10px] truncate" style={{ color: tokens.textSecondary }}>
                {displayArtist}
              </p>
            </div>

            {/* Scrubber & Volume */}
            <div className="space-y-1.5 mt-1.5">
              <div>
                <input
                  type="range"
                  aria-label="Track playback position"
                  min={0}
                  max={duration}
                  value={activeRadioObj ? duration : clampedElapsed}
                  onChange={(e) => setElapsedSec(Number(e.target.value))}
                  className="w-full h-1 cursor-pointer rounded"
                  style={{ accentColor: tokens.accentHex }}
                />
                <div
                  className="flex items-center justify-between font-mono text-[9px] tabular-nums"
                  style={{ color: tokens.textMuted }}
                >
                  <span>{formatDuration(clampedElapsed)}</span>
                  <span>{activeRadioObj ? 'LIVE' : formatDuration(duration)}</span>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <Volume2 className="h-3 w-3 shrink-0" style={{ color: tokens.textMuted }} aria-hidden="true" />
                <input
                  type="range"
                  aria-label="Hardware ALSA volume"
                  min={0}
                  max={100}
                  value={volumePercent}
                  onChange={(e) => onChangeVolume(Number(e.target.value))}
                  className="flex-1 h-1 cursor-pointer rounded"
                  style={{ accentColor: tokens.accentHex }}
                />
                <span className="font-mono text-[9px] tabular-nums w-7 text-right" style={{ color: tokens.textMuted }}>
                  {volumePercent}%
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* LOWER HALF: Authentic iPod Click-Wheel with Real-Time Press Highlights */}
      <div className="shrink-0 flex items-center justify-center py-0.5">
        <div
          data-testid="nova-ipod-click-wheel"
          className="relative h-[196px] w-[196px] rounded-full flex items-center justify-center select-none"
          style={{
            backgroundColor: tokens.surfaceElevatedBg,
            border: `${Math.max(2, tokens.borderWidthPx)}px solid ${tokens.borderStrongColor}`,
            boxShadow: tokens.cardShadow,
          }}
        >
          {/* Top: MENU (Toggle Local / Streaming) */}
          <button
            type="button"
            aria-label="Click-Wheel MENU (Switch Local or Streaming)"
            onClick={handleToggleSource}
            className="absolute top-2.5 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-full font-mono text-[10px] font-bold tracking-wider transition-colors"
            style={{
              backgroundColor: highlightedWheel === 'MENU' ? tokens.accentSoftBg : 'transparent',
              color: highlightedWheel === 'MENU' ? tokens.accentHex : tokens.textSecondary,
            }}
          >
            MENU
          </button>

          {/* Left: Previous Track */}
          <button
            type="button"
            aria-label="Click-Wheel Previous Track"
            onClick={handlePrev}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full transition-colors"
            style={{
              backgroundColor: highlightedWheel === 'PREV' ? tokens.accentSoftBg : 'transparent',
              color: highlightedWheel === 'PREV' ? tokens.accentHex : tokens.textSecondary,
            }}
          >
            <SkipBack className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* Right: Next Track */}
          <button
            type="button"
            aria-label="Click-Wheel Next Track"
            onClick={handleNext}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-2 rounded-full transition-colors"
            style={{
              backgroundColor: highlightedWheel === 'NEXT' ? tokens.accentSoftBg : 'transparent',
              color: highlightedWheel === 'NEXT' ? tokens.accentHex : tokens.textSecondary,
            }}
          >
            <SkipForward className="h-4 w-4" aria-hidden="true" />
          </button>

          {/* Bottom: Play / Pause */}
          <button
            type="button"
            aria-label={musicState.isPlaying ? 'Click-Wheel Pause' : 'Click-Wheel Play'}
            onClick={handleTogglePlay}
            className="absolute bottom-2.5 left-1/2 -translate-x-1/2 px-2.5 py-1 rounded-full inline-flex items-center gap-1 font-mono text-[10px] font-bold transition-colors"
            style={{
              backgroundColor: highlightedWheel === 'PLAY' ? tokens.accentSoftBg : 'transparent',
              color: highlightedWheel === 'PLAY' ? tokens.accentHex : tokens.textSecondary,
            }}
          >
            {musicState.isPlaying ? (
              <Pause className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            ) : (
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            )}
          </button>

          {/* Center SELECT Disc */}
          <button
            type="button"
            aria-label="Click-Wheel SELECT"
            onClick={() => {
              triggerWheelFlash('SELECT');
              onChangeMusicState((s) => ({ ...s, isPlaying: true }));
            }}
            className="h-[72px] w-[72px] rounded-full flex items-center justify-center font-mono text-[10px] font-bold tracking-wider transition-transform active:scale-95"
            style={{
              backgroundColor: highlightedWheel === 'SELECT' ? tokens.accentHex : tokens.viewportBg,
              color: highlightedWheel === 'SELECT' ? tokens.accentTextHex : tokens.textPrimary,
              border: `2px solid ${highlightedWheel === 'SELECT' ? tokens.accentHex : tokens.borderColor}`,
            }}
          >
            SELECT
          </button>
        </div>
      </div>
    </div>
  );
}
