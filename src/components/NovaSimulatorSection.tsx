import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Gamepad2,
  Music,
  Monitor,
  Sparkles,
  Wifi,
  WifiOff,
  SlidersHorizontal,
} from 'lucide-react';
import {
  extractTitleAndRegion,
  filterAndSortGames,
} from '../../arcade/library/romScanner';
import { buildEmulatorLaunchPlan } from '../../arcade/launcher/launchGame';
import { createInitialMusicState } from '../../music/musicEngine';
import { createOnboardingState } from '../../onboarding/onboardingFlow';
import { evaluateLedCapabilities } from '../../core/led/ledPolicy';
import {
  createInitialNavigationState,
  reduceNavigation,
  type NovaEnvironment,
} from '../../core/navigation/navigationController';
import {
  SAMPLE_ARCADE_GAMES,
  SAMPLE_MUSIC_TRACKS,
  type NovaSampleGame,
} from './nova/novaSampleCatalog';
import { NovaArcadeView } from './nova/NovaArcadeView';
import { NovaGameDetailView } from './nova/NovaGameDetailView';
import { NovaMusicView } from './nova/NovaMusicView';
import { NovaDesktopView } from './nova/NovaDesktopView';
import { NovaOnboardingView } from './nova/NovaOnboardingView';
import { NovaQuickMenu } from './nova/NovaQuickMenu';

type SimulatorTab = NovaEnvironment | 'onboarding';

const ENV_CYCLE: NovaEnvironment[] = ['arcade', 'music', 'desktop'];

export function NovaSimulatorSection() {
  const [navState, setNavState] = useState(() => createInitialNavigationState('arcade'));
  const [showOnboarding, setShowOnboarding] = useState(false);

  const [games, setGames] = useState<NovaSampleGame[]>(SAMPLE_ARCADE_GAMES);
  const [isEmptyDemoMode, setIsEmptyDemoMode] = useState(false);
  const [systemFilter, setSystemFilter] = useState<string>('all');
  const [favouritesOnly, setFavouritesOnly] = useState(false);
  const [sortBy, setSortBy] = useState<'recent' | 'alphabetical' | 'most-played'>('recent');
  const [arcadeQuery, setArcadeQuery] = useState('');
  const [selectedGameId, setSelectedGameId] = useState<string>(SAMPLE_ARCADE_GAMES[0].id);
  const [detailGameId, setDetailGameId] = useState<string | null>(null);
  const [launchNotice, setLaunchNotice] = useState<string | null>(null);

  const [musicState, setMusicState] = useState(() => createInitialMusicState(SAMPLE_MUSIC_TRACKS));
  const ledPolicy = useMemo(() => evaluateLedCapabilities([]), []);
  const [onboarding, setOnboarding] = useState(() =>
    createOnboardingState({ ledHardwareVerified: ledPolicy.joystickLedProfilesEnabled })
  );

  // Explicitly simulated host preview controls (never represented as real hardware telemetry)
  const [wifiEnabled, setWifiEnabled] = useState(true);
  const [volumePercent, setVolumePercent] = useState(80);
  const [brightnessPercent, setBrightnessPercent] = useState(85);

  const activeTab: SimulatorTab = showOnboarding ? 'onboarding' : navState.activeEnv;

  const activeGamesPool = isEmptyDemoMode ? [] : games;
  const visibleGames = useMemo(() => {
    const filtered = filterAndSortGames(activeGamesPool, {
      systemId: systemFilter,
      favouritesOnly,
      query: arcadeQuery,
      sortBy,
    });
    return filtered as NovaSampleGame[];
  }, [activeGamesPool, systemFilter, favouritesOnly, arcadeQuery, sortBy]);

  const selectedGame =
    visibleGames.find((g) => g.id === selectedGameId) ?? visibleGames[0] ?? null;

  const detailGame = detailGameId
    ? games.find((g) => g.id === detailGameId) ?? null
    : null;

  const activeLaunchPlan = (detailGame ?? selectedGame)
    ? buildEmulatorLaunchPlan(
        (detailGame ?? selectedGame)!.systemId,
        (detailGame ?? selectedGame)!.romPath
      )
    : null;

  const switchEnvironment = useCallback((target: SimulatorTab) => {
    if (target === 'onboarding') {
      setShowOnboarding(true);
      setDetailGameId(null);
      return;
    }
    setShowOnboarding(false);
    setDetailGameId(null);
    setNavState((prev) => reduceNavigation(prev, { type: 'SWITCH_ENV', target }));
  }, []);

  const handleSelectGame = useCallback((id: string) => {
    setSelectedGameId(id);
    setLaunchNotice(null);
    setNavState((prev) => reduceNavigation(prev, { type: 'SET_FOCUS', env: 'arcade', focusId: id }));
  }, []);

  const handleLaunchGame = useCallback((game: NovaSampleGame) => {
    const plan = buildEmulatorLaunchPlan(game.systemId, game.romPath);
    if (!plan) {
      setLaunchNotice(`No launcher mapped for system "${game.systemId}".`);
      return;
    }
    setNavState((prev) =>
      reduceNavigation(prev, { type: 'ENTER_GAMEPLAY', emulatorLabel: game.title })
    );
    setLaunchNotice(`SIMULATED EXEC → ${plan.emulatorCommand.join(' ')}`);
    setGames((prev) =>
      prev.map((g) =>
        g.id === game.id
          ? {
              ...g,
              playCount: g.playCount + 1,
              lastPlayedAt: new Date().toISOString(),
            }
          : g
      )
    );
  }, []);

  const handleExitGameplay = useCallback(() => {
    setNavState((prev) => reduceNavigation(prev, { type: 'EXIT_GAMEPLAY' }));
    setLaunchNotice('Returned cleanly from simulated emulator session (perfnorm + focus restored).');
  }, []);

  const handleToggleFavourite = useCallback((id: string) => {
    setGames((prev) => prev.map((g) => (g.id === id ? { ...g, isFavourite: !g.isFavourite } : g)));
  }, []);

  const handleAddCustomRom = useCallback((systemId: string, rawFilename: string) => {
    const parsed = extractTitleAndRegion(rawFilename);
    const id = `custom_${systemId}_${Date.now()}`;
    const newGame: NovaSampleGame = {
      id,
      systemId,
      romPath: `/roms/${systemId}/${rawFilename}`,
      romFilename: rawFilename,
      title: parsed.title,
      normalizedTitle: parsed.normalizedTitle,
      region: parsed.region,
      coverPath: null,
      isFavourite: false,
      playCount: 0,
      playtimeSeconds: 0,
      lastPlayedAt: null,
      addedAt: new Date().toISOString(),
      isPresent: true,
      meta: {
        developer: 'User Imported ROM (Test)',
        publisher: 'Local EASYROMS',
        releaseYear: 'Unscraped',
        genre: 'Local Backup',
        players: '1 Player',
        fileSizeLabel: 'Simulated Entry',
        description:
          'Added via live romScanner.extractTitleAndRegion() to verify clean title normalization and cover fallback rendering without network scraping.',
        coverUrl: null,
        galleryNote: 'Demonstrates automatic NOVA sleeve fallback for unscraped local ROMs.',
      },
    };
    setIsEmptyDemoMode(false);
    setGames((prev) => [newGame, ...prev]);
    setSystemFilter('all');
    setFavouritesOnly(false);
    setSelectedGameId(id);
  }, []);

  // Unified Controller-First Keyboard Simulation (D-Pad, A/B, L1/R1, Home, Quick Menu)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = document.activeElement?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

      if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        setNavState((prev) => reduceNavigation(prev, { type: 'TOGGLE_QUICK_MENU' }));
        return;
      }

      if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        setShowOnboarding(false);
        setDetailGameId(null);
        setNavState((prev) => reduceNavigation(prev, { type: 'HOME' }));
        return;
      }

      if (e.key === 'Escape' || e.key === 'Backspace') {
        if (navState.gameplayInputLocked) {
          e.preventDefault();
          handleExitGameplay();
          return;
        }
        if (navState.quickMenuOpen) {
          e.preventDefault();
          setNavState((prev) => reduceNavigation(prev, { type: 'BACK' }));
          return;
        }
        if (detailGameId) {
          e.preventDefault();
          setDetailGameId(null);
          return;
        }
      }

      if (navState.quickMenuOpen || navState.gameplayInputLocked) return;

      // L1 / R1 shoulder environment switching ([ / ])
      if (e.key === '[' || e.key === ']') {
        e.preventDefault();
        const curIdx = ENV_CYCLE.indexOf(navState.activeEnv);
        const delta = e.key === ']' ? 1 : -1;
        const nextEnv = ENV_CYCLE[(curIdx + delta + ENV_CYCLE.length) % ENV_CYCLE.length];
        switchEnvironment(nextEnv);
        return;
      }

      // Arcade D-Pad grid navigation + Enter (A) to open detail view
      if (activeTab === 'arcade' && !detailGameId && visibleGames.length > 0) {
        const idx = visibleGames.findIndex((g) => g.id === selectedGame?.id);
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          handleSelectGame(visibleGames[(idx + 1) % visibleGames.length].id);
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          handleSelectGame(visibleGames[(idx - 1 + visibleGames.length) % visibleGames.length].id);
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          handleSelectGame(visibleGames[Math.min(idx + 3, visibleGames.length - 1)].id);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          handleSelectGame(visibleGames[Math.max(idx - 3, 0)].id);
        } else if (e.key === 'Enter' && selectedGame) {
          e.preventDefault();
          setDetailGameId(selectedGame.id);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTab,
    detailGameId,
    handleExitGameplay,
    handleSelectGame,
    navState.activeEnv,
    navState.gameplayInputLocked,
    navState.quickMenuOpen,
    selectedGame,
    switchEnvironment,
    visibleGames,
  ]);

  const currentTrack =
    musicState.currentIndex >= 0
      ? musicState.library.find((t) => t.id === musicState.queue[musicState.currentIndex]) ?? null
      : null;

  return (
    <div className="space-y-6">
      {/* Section Header + Top Non-Reboot Switcher */}
      <div className="border-b border-white/[0.08] pb-5 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-wider text-sky-400">
            R36 Ultra 1:1 Viewport · Interactive Host Preview
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">
            NOVA OS 720×720 Interface
          </h1>
          <p className="mt-1.5 text-sm text-slate-400 max-w-2xl">
            Live controller-first interface powered by NOVA&apos;s tested TypeScript engines (
            <span className="font-mono text-slate-300">navigationController</span>,{' '}
            <span className="font-mono text-slate-300">romScanner</span>,{' '}
            <span className="font-mono text-slate-300">launchGame</span>,{' '}
            <span className="font-mono text-slate-300">musicEngine</span>). Hardware sensors are explicitly labeled{' '}
            <span className="font-mono text-amber-300">SIMULATED</span>.
          </p>
        </div>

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
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => switchEnvironment(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active ? 'bg-sky-400 text-slate-950 font-semibold' : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Split: 720x720 Handheld Display + Technical Engine Inspector */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Square 720x720 Handheld Viewport */}
        <div className="xl:col-span-7 flex justify-center">
          <div className="relative w-full max-w-[560px] aspect-square rounded-xl border border-white/[0.14] bg-[#07090D] flex flex-col overflow-hidden shadow-2xl">
            {/* Handheld Top System Bar */}
            <header className="h-9 px-3.5 border-b border-white/[0.08] bg-[#0B0E14] flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-[11px] font-bold tracking-[0.14em] text-white">
                  NOVA
                </span>
                <span className="text-slate-700">/</span>
                <span className="font-mono text-[10px] tracking-widest uppercase text-sky-400">
                  {detailGame ? 'ARCADE · DETAIL' : activeTab.toUpperCase()}
                </span>
              </div>

              <div className="flex items-center gap-2.5 font-mono text-[10px] text-slate-400 tabular-nums">
                <span className="text-amber-300/90" title="Host browser preview — not real R36 Ultra sensor telemetry">
                  SIM
                </span>
                {wifiEnabled ? (
                  <Wifi className="h-3 w-3 text-slate-300" aria-label="Simulated Wi-Fi on" />
                ) : (
                  <WifiOff className="h-3 w-3 text-slate-600" aria-label="Simulated Wi-Fi off" />
                )}
                <span>VOL {volumePercent}%</span>
                <span>720²</span>
                <button
                  type="button"
                  aria-label="Open NOVA Quick Menu"
                  onClick={() =>
                    setNavState((prev) => reduceNavigation(prev, { type: 'TOGGLE_QUICK_MENU' }))
                  }
                  className="rounded border border-white/10 px-1.5 py-0.5 text-[10px] text-slate-200 hover:border-sky-400/60 inline-flex items-center gap-1"
                >
                  <SlidersHorizontal className="h-2.5 w-2.5 text-sky-400" aria-hidden="true" />
                  Menu
                </button>
              </div>
            </header>

            {/* Simulated Active Emulator Input-Lock Banner */}
            {navState.gameplayInputLocked && (
              <div className="px-3.5 py-1.5 bg-amber-500/15 border-b border-amber-400/30 flex items-center justify-between gap-2 text-[10px] font-mono text-amber-200 shrink-0">
                <span className="truncate">
                  INPUT LOCKED · EMULATOR ACTIVE ({navState.activeEmulatorLabel})
                </span>
                <button
                  type="button"
                  onClick={handleExitGameplay}
                  className="rounded bg-amber-400 px-2 py-0.5 font-semibold text-slate-950 hover:bg-amber-300 shrink-0"
                >
                  Exit Game
                </button>
              </div>
            )}

            {/* Primary 720x720 Active Environment Stage */}
            {activeTab === 'arcade' && !detailGame && (
              <NovaArcadeView
                games={games}
                visibleGames={visibleGames}
                selectedGame={selectedGame}
                systemFilter={systemFilter}
                favouritesOnly={favouritesOnly}
                sortBy={sortBy}
                query={arcadeQuery}
                isEmptyDemoMode={isEmptyDemoMode}
                launchNotice={launchNotice}
                onSelectGame={handleSelectGame}
                onOpenDetail={(id) => {
                  handleSelectGame(id);
                  setDetailGameId(id);
                }}
                onLaunchGame={handleLaunchGame}
                onToggleFavourite={handleToggleFavourite}
                onSystemFilterChange={setSystemFilter}
                onToggleFavouritesOnly={() => setFavouritesOnly((v) => !v)}
                onCycleSort={() =>
                  setSortBy((s) =>
                    s === 'recent' ? 'alphabetical' : s === 'alphabetical' ? 'most-played' : 'recent'
                  )
                }
                onQueryChange={setArcadeQuery}
                onToggleEmptyDemoMode={() => setIsEmptyDemoMode((v) => !v)}
                onAddCustomRom={handleAddCustomRom}
              />
            )}

            {activeTab === 'arcade' && detailGame && (
              <NovaGameDetailView
                game={detailGame}
                launchPlan={activeLaunchPlan}
                gameplayLocked={navState.gameplayInputLocked}
                onBack={() => setDetailGameId(null)}
                onLaunch={handleLaunchGame}
                onExitGameplay={handleExitGameplay}
                onToggleFavourite={handleToggleFavourite}
              />
            )}

            {activeTab === 'music' && (
              <NovaMusicView
                musicState={musicState}
                volumePercent={volumePercent}
                onChangeMusicState={setMusicState}
                onChangeVolume={setVolumePercent}
              />
            )}

            {activeTab === 'desktop' && (
              <NovaDesktopView
                wifiEnabled={wifiEnabled}
                volumePercent={volumePercent}
                brightnessPercent={brightnessPercent}
                ledHardwareVerified={ledPolicy.joystickLedProfilesEnabled}
                onReturnToArcade={() => switchEnvironment('arcade')}
                onToggleWifi={() => setWifiEnabled((v) => !v)}
                onChangeVolume={setVolumePercent}
                onChangeBrightness={setBrightnessPercent}
              />
            )}

            {activeTab === 'onboarding' && (
              <NovaOnboardingView
                onboarding={onboarding}
                onChangeOnboarding={setOnboarding}
                onFinishToArcade={() => switchEnvironment('arcade')}
              />
            )}

            {/* Persistent Hardware Controller Legend Footer */}
            <footer className="h-8 px-3.5 border-t border-white/[0.08] bg-[#0B0E14] flex items-center justify-between gap-2 font-mono text-[9px] text-slate-500 shrink-0">
              <div className="flex items-center gap-2.5 truncate">
                <span>
                  <strong className="text-slate-300">↑↓←→</strong> Move
                </span>
                <span>
                  <strong className="text-slate-300">Enter (A)</strong> Details
                </span>
                <span>
                  <strong className="text-slate-300">Esc (B)</strong> Back
                </span>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span>
                  <strong className="text-slate-300">[ / ]</strong> L1/R1
                </span>
                <span>
                  <strong className="text-slate-300">M</strong> Menu
                </span>
              </div>
            </footer>

            {/* Controller Quick Menu Overlay */}
            {navState.quickMenuOpen && (
              <NovaQuickMenu
                activeEnv={activeTab}
                wifiEnabled={wifiEnabled}
                volumePercent={volumePercent}
                brightnessPercent={brightnessPercent}
                ledEnabled={ledPolicy.joystickLedProfilesEnabled}
                onSwitchEnv={switchEnvironment}
                onToggleWifi={() => setWifiEnabled((v) => !v)}
                onChangeVolume={setVolumePercent}
                onChangeBrightness={setBrightnessPercent}
                onClose={() => setNavState((prev) => reduceNavigation(prev, { type: 'BACK' }))}
              />
            )}
          </div>
        </div>

        {/* Right Column: Live Engine Contract & Audited dArkOS Integration Telemetry */}
        <aside className="xl:col-span-5 space-y-4">
          <div className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-white">Live Runtime Engine State</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Directly reflects NOVA OS&apos;s tested pure TypeScript modules and audited{' '}
                <span className="font-mono text-slate-300">dArkOSRE-R36</span> device profile.
              </p>
            </div>

            <dl className="divide-y divide-white/[0.06] text-xs">
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-slate-400">Session Environment</dt>
                <dd className="font-mono text-sky-300">{activeTab}</dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-slate-400">Saved Arcade Focus ID</dt>
                <dd className="font-mono text-slate-200 truncate max-w-[180px]">
                  {navState.focusByEnv.arcade}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-slate-400">Gameplay Input Lock</dt>
                <dd
                  className={`font-mono ${
                    navState.gameplayInputLocked ? 'text-amber-300' : 'text-emerald-400'
                  }`}
                >
                  {navState.gameplayInputLocked ? 'LOCKED (EMULATOR)' : 'UNLOCKED (UI)'}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-slate-400">Indexed Sample Titles</dt>
                <dd className="font-mono text-slate-200 tabular-nums">
                  {visibleGames.length} / {activeGamesPool.length} ROMs
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-slate-400">Active Audio Source</dt>
                <dd className="font-mono text-slate-200">
                  {musicState.activeProvider} ({musicState.isPlaying ? 'playing' : 'paused'})
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-slate-400">Current Track</dt>
                <dd className="font-mono text-slate-300 truncate max-w-[180px]">
                  {currentTrack ? currentTrack.title : 'None'}
                </dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-slate-400">Joystick LED Policy</dt>
                <dd className="font-mono text-rose-400">
                  {ledPolicy.joystickLedProfilesEnabled ? 'Enabled' : 'Disabled (Safe-Off)'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Audited dArkOSRE-R36 Integration
            </h3>
            <ul className="space-y-2 text-xs text-slate-400 leading-relaxed">
              <li>
                <span className="font-mono text-slate-200">r36-ultra-profile.json</span>: Maps audited{' '}
                <span className="font-mono text-slate-300">GO-Super Gamepad</span> (16 buttons, 4 axes) &amp; ALSA{' '}
                <span className="font-mono text-slate-300">SPK_HP</span> default while keeping raw GPIO LEDs disabled.
              </li>
              <li>
                <span className="font-mono text-slate-200">systemProfiles.ts</span>: Preserves{' '}
                <span className="font-mono text-slate-300">/roms/&lt;system&gt;</span> folder compatibility and{' '}
                <span className="font-mono text-slate-300">perfmax / perfnorm</span> launch hooks from{' '}
                <span className="font-mono text-slate-300">es_systems.cfg</span>.
              </li>
              <li>
                <span className="font-mono text-amber-300">Honesty Boundary</span>: Browser preview validates UI &amp; pure TypeScript state; physical Mali-G31 rendering, ALSA jack switch, and DTB rotation still require real R36 Ultra hardware.
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
