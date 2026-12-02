import { useEffect, useMemo, useState } from 'react';
import {
  Gamepad2,
  Music,
  Monitor,
  Sparkles,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Repeat,
  Heart,
  Search,
  Terminal,
  FolderOpen,
  Globe,
  Wifi,
  Volume2,
  Power,
  ChevronRight,
  ChevronLeft,
} from 'lucide-react';
import {
  filterAndSortGames,
  type ArcadeGameRecord,
} from '../../arcade/library/romScanner';
import { buildEmulatorLaunchPlan } from '../../arcade/launcher/launchGame';
import {
  createInitialMusicState,
  cycleRepeatMode,
  nextTrack,
  prevTrack,
  selectActiveProvider,
  STREAMING_PROVIDERS,
  type MusicTrack,
} from '../../music/musicEngine';
import {
  advanceOnboarding,
  createOnboardingState,
  previousOnboarding,
  skipWifiAndAdvance,
} from '../../onboarding/onboardingFlow';
import { evaluateLedCapabilities } from '../../core/led/ledPolicy';

type SimEnv = 'arcade' | 'music' | 'desktop' | 'onboarding';

const DEMO_GAMES: ArcadeGameRecord[] = [
  {
    id: 'gba_metroid',
    systemId: 'gba',
    romPath: '/roms/gba/Metroid Fusion (USA).gba',
    romFilename: 'Metroid Fusion (USA).gba',
    title: 'Metroid Fusion',
    normalizedTitle: 'metroid fusion',
    region: 'USA',
    coverPath: null,
    isFavourite: true,
    playCount: 14,
    playtimeSeconds: 18420,
    lastPlayedAt: '2026-12-02T07:10:00Z',
    addedAt: '2026-11-18T12:00:00Z',
    isPresent: true,
  },
  {
    id: 'psx_wipeout',
    systemId: 'psx',
    romPath: '/roms/psx/WipEout 3 (Europe).chd',
    romFilename: 'WipEout 3 (Europe).chd',
    title: 'WipEout 3',
    normalizedTitle: 'wipeout 3',
    region: 'Europe',
    coverPath: null,
    isFavourite: true,
    playCount: 22,
    playtimeSeconds: 29100,
    lastPlayedAt: '2026-12-01T21:40:00Z',
    addedAt: '2026-11-15T10:00:00Z',
    isPresent: true,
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
  },
  {
    id: 'snes_chrono',
    systemId: 'snes',
    romPath: '/roms/snes/Chrono Trigger (USA).sfc',
    romFilename: 'Chrono Trigger (USA).sfc',
    title: 'Chrono Trigger',
    normalizedTitle: 'chrono trigger',
    region: 'USA',
    coverPath: null,
    isFavourite: true,
    playCount: 31,
    playtimeSeconds: 51200,
    lastPlayedAt: '2026-12-02T06:00:00Z',
    addedAt: '2026-11-10T08:00:00Z',
    isPresent: true,
  },
  {
    id: 'nds_castlevania',
    systemId: 'nds',
    romPath: '/roms/nds/Castlevania - Order of Ecclesia (USA).nds',
    romFilename: 'Castlevania - Order of Ecclesia (USA).nds',
    title: 'Castlevania: Order of Ecclesia',
    normalizedTitle: 'castlevania order of ecclesia',
    region: 'USA',
    coverPath: null,
    isFavourite: false,
    playCount: 6,
    playtimeSeconds: 7400,
    lastPlayedAt: '2026-11-25T14:00:00Z',
    addedAt: '2026-11-24T11:00:00Z',
    isPresent: true,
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
  },
];

const DEMO_TRACKS: MusicTrack[] = [
  { id: 't1', title: 'Aquatic Ambience', artist: 'David Wise', album: 'Donkey Kong Country', durationSec: 210, filePath: '/roms/music/01.flac', artworkColor: 'from-sky-600 to-slate-900' },
  { id: 't2', title: 'Corridors of Time', artist: 'Yasunori Mitsuda', album: 'Chrono Trigger OST', durationSec: 185, filePath: '/roms/music/02.flac', artworkColor: 'from-indigo-600 to-slate-900' },
  { id: 't3', title: 'Xpander (Edit)', artist: 'Sasha', album: 'WipEout 3 Soundtrack', durationSec: 242, filePath: '/roms/music/03.flac', artworkColor: 'from-cyan-600 to-slate-900' },
];

const SYSTEM_ACCENTS: Record<string, string> = {
  gba: 'from-indigo-900/90 to-slate-950',
  psx: 'from-sky-900/90 to-slate-950',
  psp: 'from-cyan-900/90 to-slate-950',
  snes: 'from-violet-900/90 to-slate-950',
  nds: 'from-blue-900/90 to-slate-950',
  arcade: 'from-amber-900/90 to-slate-950',
};

export function NovaSimulatorSection() {
  const [env, setEnv] = useState<SimEnv>('arcade');
  const [games, setGames] = useState<ArcadeGameRecord[]>(DEMO_GAMES);
  const [systemFilter, setSystemFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'alphabetical' | 'recent' | 'most-played'>('alphabetical');
  const [arcadeQuery, setArcadeQuery] = useState('');
  const [selectedGameId, setSelectedGameId] = useState<string>(DEMO_GAMES[0].id);
  const [launchNotice, setLaunchNotice] = useState<string | null>(null);

  const [musicState, setMusicState] = useState(() => createInitialMusicState(DEMO_TRACKS));
  const ledPolicy = useMemo(() => evaluateLedCapabilities([]), []);
  const [onboarding, setOnboarding] = useState(() =>
    createOnboardingState({ ledHardwareVerified: ledPolicy.joystickLedProfilesEnabled })
  );
  const [desktopLog, setDesktopLog] = useState<string>('Openbox 720x720 session idle (on-demand only — never started at boot).');

  const visibleGames = useMemo(
    () => filterAndSortGames(games, { systemId: systemFilter, query: arcadeQuery, sortBy }),
    [games, systemFilter, arcadeQuery, sortBy]
  );

  const selectedGame = visibleGames.find((g) => g.id === selectedGameId) ?? visibleGames[0] ?? null;
  const launchPlan = selectedGame
    ? buildEmulatorLaunchPlan(selectedGame.systemId, selectedGame.romPath)
    : null;

  // Keyboard controller simulation (ArrowLeft / ArrowRight inside Arcade grid)
  useEffect(() => {
    if (env !== 'arcade' || visibleGames.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === 'INPUT') return;
      const idx = visibleGames.findIndex((g) => g.id === selectedGame?.id);
      if (e.key === 'ArrowRight') {
        setSelectedGameId(visibleGames[(idx + 1) % visibleGames.length].id);
      } else if (e.key === 'ArrowLeft') {
        setSelectedGameId(visibleGames[(idx - 1 + visibleGames.length) % visibleGames.length].id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [env, visibleGames, selectedGame]);

  const toggleFav = (id: string) => {
    setGames((prev) => prev.map((g) => (g.id === id ? { ...g, isFavourite: !g.isFavourite } : g)));
  };

  const currentTrack =
    musicState.currentIndex >= 0
      ? musicState.library.find((t) => t.id === musicState.queue[musicState.currentIndex]) ?? null
      : null;

  const currentOnboardStep = onboarding.steps[onboarding.currentIndex];

  return (
    <div className="space-y-6">
      <div className="border-b border-white/[0.08] pb-5 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            NOVA OS 720×720 Environment Simulator
          </h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Host UI &amp; logic preview powered directly by NOVA OS&apos;s tested TypeScript engines (
            <span className="font-mono text-slate-300">romScanner</span>,{' '}
            <span className="font-mono text-slate-300">musicEngine</span>,{' '}
            <span className="font-mono text-slate-300">onboardingFlow</span>). Not an ARM hardware emulator.
          </p>
        </div>

        {/* Unified Non-Reboot Environment Switcher */}
        <div
          role="tablist"
          aria-label="Switch NOVA OS environment without rebooting"
          className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#11151C] p-1 self-start"
        >
          {[
            { id: 'arcade' as const, label: 'Arcade', icon: Gamepad2 },
            { id: 'music' as const, label: 'Music', icon: Music },
            { id: 'desktop' as const, label: 'Desktop', icon: Monitor },
            { id: 'onboarding' as const, label: 'First Boot', icon: Sparkles },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = env === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setEnv(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'bg-sky-500 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: 720x720 Square Handheld Viewport + Live Engine Inspector */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Square 1:1 720x720 Viewport Simulation */}
        <div className="xl:col-span-7 flex justify-center">
          <div className="w-full max-w-[540px] aspect-square rounded-xl border border-white/[0.12] bg-[#0B0E14] flex flex-col overflow-hidden">
            {/* Handheld Top System Bar */}
            <div className="h-10 px-4 border-b border-white/[0.08] bg-[#0F131B] flex items-center justify-between text-[11px] text-slate-300">
              <span className="font-semibold tracking-wide text-white">
                NOVA · {env.toUpperCase()}
              </span>
              <div className="flex items-center gap-3 font-mono text-slate-400 tabular-nums">
                <span>720×720</span>
                <span>ALSA SPK_HP</span>
                <span>BAT 84%</span>
              </div>
            </div>

            {/* Viewport Content */}
            <div className="flex-1 p-4 overflow-y-auto flex flex-col">
              {env === 'arcade' && (
                <div className="space-y-3.5 flex-1 flex flex-col">
                  {/* Console Filter Bar + Search */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1 overflow-x-auto">
                      {['all', 'gba', 'psx', 'psp', 'snes', 'nds', 'arcade'].map((sys) => (
                        <button
                          key={sys}
                          type="button"
                          onClick={() => setSystemFilter(sys)}
                          className={`rounded px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                            systemFilter === sys
                              ? 'bg-sky-500/20 text-sky-300'
                              : 'text-slate-400 hover:text-slate-100'
                          }`}
                        >
                          {sys.toUpperCase()}
                        </button>
                      ))}
                    </div>
                    <div className="relative w-36">
                      <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-500" />
                      <input
                        type="search"
                        aria-label="Search Arcade games"
                        value={arcadeQuery}
                        onChange={(e) => setArcadeQuery(e.target.value)}
                        placeholder="Search..."
                        className="w-full rounded border border-white/[0.1] bg-[#090B0F] py-1 pl-6 pr-2 text-[11px] text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* PlayStation-Style Cover Grid */}
                  <div className="grid grid-cols-3 gap-2.5">
                    {visibleGames.map((game) => {
                      const focused = selectedGame?.id === game.id;
                      const grad = SYSTEM_ACCENTS[game.systemId] ?? 'from-slate-800 to-slate-950';
                      return (
                        <button
                          key={game.id}
                          type="button"
                          onClick={() => {
                            setSelectedGameId(game.id);
                            setLaunchNotice(null);
                          }}
                          className={`group rounded-lg border p-2.5 text-left transition-transform duration-150 bg-gradient-to-br ${grad} ${
                            focused
                              ? 'border-sky-400 scale-[1.02]'
                              : 'border-white/[0.08] hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center justify-between text-[10px] font-mono text-slate-300">
                            <span>{game.systemId.toUpperCase()}</span>
                            {game.isFavourite && <Heart className="h-3 w-3 text-rose-400 fill-rose-400" />}
                          </div>
                          <p className="mt-4 text-xs font-semibold text-white line-clamp-2 leading-snug">
                            {game.title}
                          </p>
                          <p className="mt-1.5 text-[10px] text-slate-400 tabular-nums">
                            {Math.round(game.playtimeSeconds / 3600)}h · {game.playCount} plays
                          </p>
                        </button>
                      );
                    })}
                  </div>

                  {/* PS Vita LiveArea-Inspired Detail Bar */}
                  {selectedGame && (
                    <div className="mt-auto rounded-lg border border-white/[0.1] bg-[#121722] p-3.5 space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-semibold text-white">{selectedGame.title}</p>
                          <p className="text-[11px] font-mono text-slate-400 truncate max-w-[300px]">
                            {selectedGame.romPath}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => toggleFav(selectedGame.id)}
                          aria-label={`Toggle favourite for ${selectedGame.title}`}
                          className="rounded border border-white/[0.1] px-2 py-1 text-[11px] text-slate-200 hover:bg-white/[0.05]"
                        >
                          {selectedGame.isFavourite ? 'Favourited' : 'Favourite'}
                        </button>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 text-[11px] text-slate-400">
                          <button
                            type="button"
                            onClick={() =>
                              setSortBy((s) =>
                                s === 'alphabetical' ? 'recent' : s === 'recent' ? 'most-played' : 'alphabetical'
                              )
                            }
                            className="text-sky-400 hover:text-sky-300"
                          >
                            Sort: {sortBy}
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setLaunchNotice(
                              launchPlan
                                ? `Paused scraper → perfmax → ${launchPlan.emulatorCommand.join(' ')}`
                                : 'No launcher mapped'
                            )
                          }
                          className="inline-flex items-center gap-1.5 rounded-md bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                        >
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          Launch Game
                        </button>
                      </div>
                      {launchNotice && (
                        <p className="font-mono text-[10px] text-emerald-300 break-all">
                          {launchNotice}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              )}

              {env === 'music' && (
                <div className="space-y-4 flex-1 flex flex-col">
                  {/* iPod-Inspired Now Playing */}
                  {currentTrack && (
                    <div className="rounded-lg border border-white/[0.08] bg-[#121722] p-4 flex items-center gap-4">
                      <div
                        className={`h-20 w-20 rounded-lg bg-gradient-to-br ${currentTrack.artworkColor} border border-white/10 flex items-center justify-center shrink-0`}
                      >
                        <Music className="h-7 w-7 text-white/80" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-white truncate">{currentTrack.title}</p>
                        <p className="text-xs text-slate-300 truncate">{currentTrack.artist}</p>
                        <p className="text-[11px] text-slate-400 truncate">{currentTrack.album}</p>
                        <div className="mt-2.5 flex items-center gap-2">
                          <button
                            type="button"
                            aria-label="Previous track"
                            onClick={() => setMusicState((s) => prevTrack(s))}
                            className="rounded border border-white/10 p-1.5 text-slate-200 hover:bg-white/[0.06]"
                          >
                            <SkipBack className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            aria-label={musicState.isPlaying ? 'Pause music' : 'Play music'}
                            onClick={() => setMusicState((s) => ({ ...s, isPlaying: !s.isPlaying }))}
                            className="rounded bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 inline-flex items-center gap-1"
                          >
                            {musicState.isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                            {musicState.isPlaying ? 'Pause' : 'Play'}
                          </button>
                          <button
                            type="button"
                            aria-label="Next track"
                            onClick={() => setMusicState((s) => nextTrack(s))}
                            className="rounded border border-white/10 p-1.5 text-slate-200 hover:bg-white/[0.06]"
                          >
                            <SkipForward className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setMusicState((s) => ({ ...s, repeat: cycleRepeatMode(s.repeat) }))
                            }
                            className="ml-auto inline-flex items-center gap-1 text-[11px] text-slate-300 hover:text-white"
                          >
                            <Repeat className="h-3 w-3" />
                            {musicState.repeat}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Honest Single-Active Streaming Provider Selector */}
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-200">
                      Audio Source (One Active Provider at a Time)
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      {STREAMING_PROVIDERS.map((p) => {
                        const active = musicState.activeProvider === p.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setMusicState((s) => selectActiveProvider(s, p.id))}
                            className={`rounded-lg border p-2.5 text-left transition-colors ${
                              active
                                ? 'border-sky-400 bg-sky-500/10'
                                : 'border-white/[0.08] bg-[#11151C] hover:border-white/20'
                            }`}
                          >
                            <p className="text-xs font-semibold text-white">{p.name}</p>
                            <p
                              className={`mt-1 text-[10px] font-medium ${
                                p.arm64Support === 'Supported Offline'
                                  ? 'text-emerald-400'
                                  : p.arm64Support === 'Unsupported Natively'
                                    ? 'text-rose-400'
                                    : 'text-amber-300'
                              }`}
                            >
                              {p.arm64Support}
                            </p>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {env === 'desktop' && (
                <div className="space-y-4 flex-1 flex flex-col">
                  <div className="flex items-center justify-between">
                    <p className="text-xs font-semibold text-slate-200">
                      Debian Trixie · Openbox Launcher (On-Demand)
                    </p>
                    <button
                      type="button"
                      onClick={() => setEnv('arcade')}
                      className="text-xs font-medium text-sky-400 hover:text-sky-300"
                    >
                      Return to Arcade
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    {[
                      { label: 'File Manager (PCManFM)', cmd: 'pcmanfm /roms', icon: FolderOpen },
                      { label: 'Terminal (LXTerminal)', cmd: 'lxterminal', icon: Terminal },
                      { label: 'Browser (On-Demand)', cmd: 'x-www-browser (1GB RAM aware)', icon: Globe },
                      { label: 'Wi-Fi Manager (nmtui)', cmd: 'lxterminal -e nmtui', icon: Wifi },
                      { label: 'Audio Mixer (ALSA)', cmd: 'lxterminal -e alsamixer', icon: Volume2 },
                      { label: 'Shutdown / Reboot', cmd: 'systemctl poweroff / reboot', icon: Power },
                    ].map((app) => {
                      const Icon = app.icon;
                      return (
                        <button
                          key={app.label}
                          type="button"
                          onClick={() => setDesktopLog(`Openbox exec → ${app.cmd}`)}
                          className="rounded-lg border border-white/[0.08] bg-[#11151C] p-3 text-left hover:border-sky-400/50 transition-colors flex items-center gap-2.5"
                        >
                          <Icon className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
                          <span className="text-xs font-medium text-slate-100">{app.label}</span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="mt-auto rounded-md border border-white/[0.08] bg-[#090B0F] p-3 font-mono text-[11px] text-slate-300">
                    {desktopLog}
                  </div>
                </div>
              )}

              {env === 'onboarding' && (
                <div className="flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <p className="font-mono text-[11px] text-sky-400 tabular-nums">
                      Step {onboarding.currentIndex + 1} of {onboarding.steps.length} · Offline Capable
                    </p>
                    <h2 className="mt-2 text-lg font-semibold text-white">
                      {currentOnboardStep.title}
                    </h2>
                    <p className="mt-2 text-xs leading-relaxed text-slate-300">
                      {currentOnboardStep.summary}
                    </p>
                    <p className="mt-3 text-[11px] text-slate-400">
                      LED test step automatically omitted because <span className="font-mono">ledPolicy</span> reports
                      joystick LEDs unverified on R36 Ultra.
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-3 border-t border-white/[0.08]">
                    <button
                      type="button"
                      disabled={onboarding.currentIndex === 0}
                      onClick={() => setOnboarding((s) => previousOnboarding(s))}
                      className="inline-flex items-center gap-1 rounded border border-white/10 px-3 py-1.5 text-xs text-slate-300 disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Back
                    </button>
                    <div className="flex items-center gap-2">
                      {currentOnboardStep.id === 'wifi' && (
                        <button
                          type="button"
                          onClick={() => setOnboarding((s) => skipWifiAndAdvance(s))}
                          className="rounded border border-white/15 px-3 py-1.5 text-xs text-slate-200 hover:bg-white/[0.05]"
                        >
                          Skip Offline
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setOnboarding((s) => advanceOnboarding(s))}
                        className="inline-flex items-center gap-1 rounded bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400"
                      >
                        {onboarding.completed ? 'Completed' : 'Next'}
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Shared Engine & Memory Contract */}
        <aside className="xl:col-span-5 rounded-lg border border-white/[0.08] bg-[#11151C] p-5 space-y-4">
          <h2 className="text-sm font-semibold text-white">Live Engine &amp; Service Contract</h2>
          <p className="text-xs leading-relaxed text-slate-400">
            Every interaction inside the 720×720 square viewport calls the same pure TypeScript modules tested via{' '}
            <span className="font-mono text-slate-200">node:test</span>:
          </p>
          <dl className="divide-y divide-white/[0.06] text-xs">
            <div className="py-2.5 flex justify-between gap-3">
              <dt className="text-slate-400">Active Environment</dt>
              <dd className="font-mono text-sky-300">{env}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-3">
              <dt className="text-slate-400">Arcade Library Index</dt>
              <dd className="font-mono text-slate-200 tabular-nums">{visibleGames.length} / {games.length} ROMs</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-3">
              <dt className="text-slate-400">Music Provider</dt>
              <dd className="font-mono text-slate-200">{musicState.activeProvider}</dd>
            </div>
            <div className="py-2.5 flex justify-between gap-3">
              <dt className="text-slate-400">Joystick LED Policy</dt>
              <dd className="font-mono text-rose-400">
                {ledPolicy.joystickLedProfilesEnabled ? 'Enabled' : 'Disabled (Safe-Off)'}
              </dd>
            </div>
            <div className="py-2.5 flex justify-between gap-3">
              <dt className="text-slate-400">Wi-Fi Offline Setup</dt>
              <dd className="font-mono text-slate-200">
                {onboarding.wifiSkipped ? 'Skipped Offline' : 'Not skipped yet'}
              </dd>
            </div>
          </dl>
          <p className="text-[11px] text-slate-500 leading-relaxed pt-1">
            Keyboard shortcut: press <kbd className="font-mono text-slate-300">←</kbd> /{' '}
            <kbd className="font-mono text-slate-300">→</kbd> in Arcade to test controller tile focus.
          </p>
        </aside>
      </div>
    </div>
  );
}
