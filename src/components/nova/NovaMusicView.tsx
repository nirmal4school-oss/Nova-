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
import { formatDuration, NOVA_HIFI_ALBUM_ART } from './novaSampleCatalog';

type MusicTab = 'now-playing' | 'library' | 'sources';

interface NovaMusicViewProps {
  musicState: MusicPlayerState;
  volumePercent: number;
  onChangeMusicState: (updater: (prev: MusicPlayerState) => MusicPlayerState) => void;
  onChangeVolume: (vol: number) => void;
}

export function NovaMusicView({
  musicState,
  volumePercent,
  onChangeMusicState,
  onChangeVolume,
}: NovaMusicViewProps) {
  const [subTab, setSubTab] = useState<MusicTab>('now-playing');
  const [elapsedSec, setElapsedSec] = useState(54);
  const [libraryQuery, setLibraryQuery] = useState('');

  const currentTrack =
    musicState.currentIndex >= 0
      ? musicState.library.find((t) => t.id === musicState.queue[musicState.currentIndex]) ?? null
      : null;

  // Gentle simulated playback timer while playing (no heavy animation loop)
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
    <div className="flex-1 flex flex-col min-h-0 bg-[#07090D]">
      {/* Classic iPod-Inspired Sub-Navigation Bar */}
      <div className="px-4 py-2 border-b border-white/[0.08] bg-[#0B0E14] flex items-center justify-between gap-2 shrink-0">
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
                className={`inline-flex items-center gap-1.5 rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sky-400/18 text-sky-300 font-semibold'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Icon className="h-3 w-3" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>

        <span className="font-mono text-[10px] text-slate-500 uppercase tracking-wider">
          MPD · ALSA SPK_HP
        </span>
      </div>

      {/* Sub-View 1: Dedicated iPod / Hi-Fi Now Playing */}
      {subTab === 'now-playing' && (
        <div className="flex-1 flex flex-col justify-between p-5 min-h-0 overflow-y-auto">
          {currentTrack ? (
            <>
              <div className="flex flex-col items-center text-center">
                <div className="w-[172px] h-[172px] rounded-md overflow-hidden border border-white/15 bg-[#0D1118] shadow-lg">
                  <img
                    src={NOVA_HIFI_ALBUM_ART}
                    alt={`${currentTrack.album} album sleeve`}
                    className="h-full w-full object-cover"
                  />
                </div>

                <div className="mt-4 max-w-[360px]">
                  <p className="font-mono text-[10px] tracking-widest uppercase text-sky-400">
                    Track {musicState.currentIndex + 1} of {musicState.queue.length} · FLAC 44.1 kHz (Sample)
                  </p>
                  <h2 className="mt-1 text-lg font-semibold tracking-tight text-white truncate">
                    {currentTrack.title}
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-300 truncate">
                    {currentTrack.artist} — <span className="text-slate-400">{currentTrack.album}</span>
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
                    className="w-full h-1.5 accent-sky-400 cursor-pointer bg-slate-800 rounded"
                  />
                  <div className="flex items-center justify-between font-mono text-[10px] text-slate-400 tabular-nums">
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
                    className={`rounded border p-2 transition-colors ${
                      musicState.shuffle
                        ? 'border-sky-400/50 bg-sky-400/15 text-sky-300'
                        : 'border-white/[0.08] bg-[#0D1118] text-slate-400 hover:text-slate-100'
                    }`}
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
                    className="rounded border border-white/[0.1] bg-[#0D1118] p-2.5 text-slate-200 hover:border-white/25 transition-colors"
                  >
                    <SkipBack className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    aria-label={musicState.isPlaying ? 'Pause music' : 'Play music'}
                    onClick={() => onChangeMusicState((s) => ({ ...s, isPlaying: !s.isPlaying }))}
                    className="rounded-md bg-sky-400 px-5 py-2.5 text-slate-950 font-semibold hover:bg-sky-300 transition-colors inline-flex items-center gap-1.5 text-xs"
                  >
                    {musicState.isPlaying ? (
                      <>
                        <Pause className="h-4 w-4 fill-slate-950" />
                        Pause
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4 fill-slate-950" />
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
                    className="rounded border border-white/[0.1] bg-[#0D1118] p-2.5 text-slate-200 hover:border-white/25 transition-colors"
                  >
                    <SkipForward className="h-4 w-4" />
                  </button>

                  <button
                    type="button"
                    aria-label={`Repeat mode: ${musicState.repeat}`}
                    onClick={() =>
                      onChangeMusicState((s) => ({ ...s, repeat: cycleRepeatMode(s.repeat) }))
                    }
                    className={`rounded border p-2 transition-colors ${
                      musicState.repeat !== 'off'
                        ? 'border-sky-400/50 bg-sky-400/15 text-sky-300'
                        : 'border-white/[0.08] bg-[#0D1118] text-slate-400 hover:text-slate-100'
                    }`}
                  >
                    {musicState.repeat === 'one' ? (
                      <Repeat1 className="h-3.5 w-3.5" />
                    ) : (
                      <Repeat className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                {/* Linear Volume Bar */}
                <div className="pt-2 border-t border-white/[0.06] flex items-center gap-2.5">
                  <Volume2 className="h-3.5 w-3.5 text-slate-400 shrink-0" aria-hidden="true" />
                  <input
                    type="range"
                    aria-label="Simulated ALSA volume"
                    min={0}
                    max={100}
                    value={volumePercent}
                    onChange={(e) => onChangeVolume(Number(e.target.value))}
                    className="flex-1 h-1 accent-sky-400 cursor-pointer bg-slate-800 rounded"
                  />
                  <span className="font-mono text-[10px] text-slate-400 tabular-nums w-8 text-right">
                    {volumePercent}%
                  </span>
                </div>
              </div>
            </>
          ) : (
            <div className="my-auto text-center space-y-2">
              <p className="text-sm font-semibold text-white">No Audio Files Indexed</p>
              <p className="text-xs text-slate-400">
                Add FLAC, MP3, OGG, or OPUS tracks to <span className="font-mono">/roms/music</span>.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Sub-View 2: Library & Queue Browser */}
      {subTab === 'library' && (
        <div className="flex-1 flex flex-col min-h-0 p-3.5 space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              aria-label="Search music library"
              value={libraryQuery}
              onChange={(e) => setLibraryQuery(e.target.value)}
              placeholder="Search track, artist, or album..."
              className="w-full rounded border border-white/[0.1] bg-[#0B0E14] py-1.5 pl-8 pr-2.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.06] rounded border border-white/[0.08] bg-[#0B0E14]">
            {filteredLibrary.map((track, idx) => {
              const isCurrent = currentTrack?.id === track.id;
              return (
                <button
                  key={track.id}
                  type="button"
                  onClick={() => handleSelectTrack(track.id)}
                  className={`w-full px-3 py-2.5 text-left flex items-center justify-between gap-3 transition-colors ${
                    isCurrent ? 'bg-sky-400/12' : 'hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="font-mono text-[10px] text-slate-500 tabular-nums w-4">
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <p
                        className={`text-xs font-medium truncate ${
                          isCurrent ? 'text-sky-300' : 'text-slate-100'
                        }`}
                      >
                        {track.title}
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {track.artist} · {track.album}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono text-[10px] text-slate-400 tabular-nums shrink-0">
                    {formatDuration(track.durationSec)}
                  </span>
                </button>
              );
            })}
            {filteredLibrary.length === 0 && (
              <p className="p-6 text-center text-xs text-slate-400">No tracks match &ldquo;{libraryQuery}&rdquo;.</p>
            )}
          </div>
        </div>
      )}

      {/* Sub-View 3: Honest Single-Active Audio Source Policy */}
      {subTab === 'sources' && (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-white">Single-Active Audio Source</p>
            <span className="font-mono text-[10px] text-slate-400">1 GB RAM Policy</span>
          </div>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            NOVA runs at most one audio backend at a time. Unsupported ARM64 DRM providers are labeled honestly rather than shipping broken workarounds.
          </p>

          <div className="space-y-2">
            {STREAMING_PROVIDERS.map((p) => {
              const active = musicState.activeProvider === p.id;
              const statusColor =
                p.arm64Support === 'Supported Offline'
                  ? 'text-emerald-400'
                  : p.arm64Support === 'Unsupported Natively'
                    ? 'text-rose-400'
                    : 'text-amber-300';

              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onChangeMusicState((s) => selectActiveProvider(s, p.id))}
                  className={`w-full rounded-md border p-3 text-left transition-colors ${
                    active
                      ? 'border-sky-400 bg-sky-400/10'
                      : 'border-white/[0.08] bg-[#0D1118] hover:border-white/20'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{p.name}</span>
                    <span className={`font-mono text-[10px] font-medium ${statusColor}`}>
                      {p.arm64Support}
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400 leading-snug">{p.playbackPath}</p>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
