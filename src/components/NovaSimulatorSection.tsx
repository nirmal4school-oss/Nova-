import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Gamepad2,
  Music,
  Monitor,
  Settings,
  Sparkles,
  Wifi,
  WifiOff,
  SlidersHorizontal,
  Disc3,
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
  DEFAULT_THEME_ID,
  isValidThemeId,
  resolveEffectiveTheme,
  type NovaThemeId,
} from '../../core/theme/themeEngine';
import {
  SAMPLE_ARCADE_GAMES,
  SAMPLE_MUSIC_TRACKS,
  type NovaSampleGame,
} from './nova/novaSampleCatalog';
import { NovaArcadeView } from './nova/NovaArcadeView';
import { NovaGameDetailView } from './nova/NovaGameDetailView';
import { NovaMusicView } from './nova/NovaMusicView';
import { NovaDesktopView } from './nova/NovaDesktopView';
import { NovaSettingsView } from './nova/NovaSettingsView';
import { NovaOnboardingView } from './nova/NovaOnboardingView';
import { NovaQuickMenu } from './nova/NovaQuickMenu';

type SimulatorTab = NovaEnvironment | 'onboarding';

const ENV_CYCLE: NovaEnvironment[] = ['music', 'arcade', 'desktop', 'settings'];
const THEME_STORAGE_KEY = 'nova_os_theme_prefs_v1';

function loadSavedThemePrefs(): {
  themeId: NovaThemeId;
  reducedMotion: boolean;
  autoPerformanceFallback: boolean;
} {
  try {
    const raw = window.localStorage.getItem(THEME_STORAGE_KEY);
    if (!raw) {
      return { themeId: DEFAULT_THEME_ID, reducedMotion: false, autoPerformanceFallback: true };
    }
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return {
      themeId: isValidThemeId(parsed.themeId) ? parsed.themeId : DEFAULT_THEME_ID,
      reducedMotion: Boolean(parsed.reducedMotion),
      autoPerformanceFallback:
        typeof parsed.autoPerformanceFallback === 'boolean'
          ? parsed.autoPerformanceFallback
          : true,
    };
  } catch {
    return { themeId: DEFAULT_THEME_ID, reducedMotion: false, autoPerformanceFallback: true };
  }
}

export function NovaSimulatorSection() {
  const [navState, setNavState] = useState(() => createInitialNavigationState('music'));
  const [showOnboarding, setShowOnboarding] = useState(false);

  // Persistent multi-theme state (shared with core/theme/themeEngine.ts)
  const [savedThemePrefs] = useState(() => loadSavedThemePrefs());
  const [appliedThemeId, setAppliedThemeId] = useState<NovaThemeId>(savedThemePrefs.themeId);
  const [previewThemeId, setPreviewThemeId] = useState<NovaThemeId>(savedThemePrefs.themeId);
  const [reducedMotion, setReducedMotion] = useState<boolean>(savedThemePrefs.reducedMotion);
  const [autoPerformanceFallback, setAutoPerformanceFallback] = useState<boolean>(
    savedThemePrefs.autoPerformanceFallback
  );
  const [simulateLowFps, setSimulateLowFps] = useState<boolean>(false);

  const [games, setGames] = useState<NovaSampleGame[]>(SAMPLE_ARCADE_GAMES);
  const [isEmptyDemoMode, setIsEmptyDemoMode] = useState(false);
  const [systemFilter, setSystemFilter] = useState<string>('all');
  const [favouritesOnly, setFavouritesOnly] = useState(false);
  const [collectionFilter, setCollectionFilter] = useState<'all' | 'recent' | 'handheld-rpg'>('all');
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

  // Explicitly simulated host preview controls
  const [wifiEnabled, setWifiEnabled] = useState(true);
  const [volumePercent, setVolumePercent] = useState(80);
  const [brightnessPercent, setBrightnessPercent] = useState(85);
  const [hudToast, setHudToast] = useState<string | null>(null);

  useEffect(() => {
    if (!hudToast) return;
    const t = window.setTimeout(() => setHudToast(null), 1400);
    return () => window.clearTimeout(t);
  }, [hudToast]);

  const activeTab: SimulatorTab = showOnboarding ? 'onboarding' : navState.activeEnv;

  // Persist theme changes to localStorage automatically
  useEffect(() => {
    try {
      window.localStorage.setItem(
        THEME_STORAGE_KEY,
        JSON.stringify({
          themeId: appliedThemeId,
          reducedMotion,
          autoPerformanceFallback,
        })
      );
    } catch {
      // Ignore restricted storage contexts
    }
  }, [appliedThemeId, reducedMotion, autoPerformanceFallback]);

  // Live theme resolution (uses preview theme while inside Settings > Themes, else appliedThemeId)
  const displayThemeId: NovaThemeId =
    activeTab === 'settings' ? previewThemeId : appliedThemeId;

  const effectiveTheme = useMemo(
    () =>
      resolveEffectiveTheme(displayThemeId, {
        reducedMotion,
        autoPerformanceFallback,
        measuredFps: simulateLowFps ? 28 : 60,
        isSoftwareRenderer: false,
      }),
    [displayThemeId, reducedMotion, autoPerformanceFallback, simulateLowFps]
  );

  const tokens = effectiveTheme.theme.tokens;

  const activeGamesPool = isEmptyDemoMode ? [] : games;
  const visibleGames = useMemo(() => {
    const filtered = filterAndSortGames(activeGamesPool, {
      systemId: systemFilter,
      favouritesOnly,
      query: arcadeQuery,
      sortBy,
    }) as NovaSampleGame[];
    if (collectionFilter === 'handheld-rpg') {
      return filtered.filter((g) => /rpg|tactics|adventure/i.test(g.meta.genre));
    }
    return filtered;
  }, [activeGamesPool, systemFilter, favouritesOnly, arcadeQuery, sortBy, collectionFilter]);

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

  const switchEnvironment = useCallback(
    (target: SimulatorTab) => {
      if (target !== 'settings') {
        // Revert uncommitted preview back to applied theme when leaving Settings
        setPreviewThemeId(appliedThemeId);
      }
      if (target === 'onboarding') {
        setShowOnboarding(true);
        setDetailGameId(null);
        return;
      }
      setShowOnboarding(false);
      setDetailGameId(null);
      setNavState((prev) => reduceNavigation(prev, { type: 'SWITCH_ENV', target }));
    },
    [appliedThemeId]
  );

  const handleApplyTheme = useCallback((id: NovaThemeId) => {
    setAppliedThemeId(id);
    setPreviewThemeId(id);
  }, []);

  const handleResetTheme = useCallback(() => {
    setAppliedThemeId(DEFAULT_THEME_ID);
    setPreviewThemeId(DEFAULT_THEME_ID);
    setReducedMotion(false);
    setAutoPerformanceFallback(true);
    setSimulateLowFps(false);
  }, []);

  const handleSelectGame = useCallback((id: string) => {
    setSelectedGameId(id);
    setLaunchNotice(null);
    setNavState((prev) => reduceNavigation(prev, { type: 'SET_FOCUS', env: 'arcade', focusId: id }));
  }, []);

  const handleLaunchGame = useCallback((game: NovaSampleGame) => {
    const plan = buildEmulatorLaunchPlan(game.systemId, game.romPath);
    if (!plan) {
      setLaunchNotice(`BLOCKED: No emulator core mapped for system "${game.systemId}".`);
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
          'Added via live romScanner.extractTitleAndRegion() to verify clean title normalization and emulator launch validation.',
        coverUrl: null,
        galleryNote: 'Demonstrates automatic NOVA sleeve fallback for unscraped local ROMs.',
      },
    };
    setIsEmptyDemoMode(false);
    setGames((prev) => [newGame, ...prev]);
    setSystemFilter('all');
    setFavouritesOnly(false);
    setCollectionFilter('all');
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
        setPreviewThemeId(appliedThemeId);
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

      // L1 / R1 shoulder environment switching (Q / E or [ / ]) across Music, Arcade, Desktop, Settings
      if (e.key === '[' || e.key === ']' || e.key === 'q' || e.key === 'Q' || e.key === 'e' || e.key === 'E') {
        e.preventDefault();
        const curIdx = ENV_CYCLE.indexOf(navState.activeEnv);
        const delta = e.key === ']' || e.key === 'e' || e.key === 'E' ? 1 : -1;
        const nextEnv = ENV_CYCLE[(curIdx + delta + ENV_CYCLE.length) % ENV_CYCLE.length];
        switchEnvironment(nextEnv);
        return;
      }

      // L2 / R2 hardware ALSA volume control (- / =) in 5% steps with transient HUD toast
      if (e.key === '-' || e.key === '_' || e.key === '=' || e.key === '+') {
        e.preventDefault();
        const step = e.key === '-' || e.key === '_' ? -5 : 5;
        setVolumePercent((prev) => {
          const next = Math.max(0, Math.min(100, prev + step));
          setHudToast(`ALSA VOLUME  ${next}%`);
          return next;
        });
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
    appliedThemeId,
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
            R36 Ultra 1:1 Viewport · Pocket PC &amp; Multi-Theme Engine
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-white">
            NOVA OS 720×720 Interface
          </h1>
          <p className="mt-1.5 text-sm text-slate-400 max-w-2xl">
            Unified controller-first Pocket PC running{' '}
            <span className="font-mono text-slate-300">Arcade</span>,{' '}
            <span className="font-mono text-slate-300">Music</span>,{' '}
            <span className="font-mono text-slate-300">Desktop</span>, and{' '}
            <span className="font-mono text-slate-300">Settings / 5-Theme Engine</span> without rebooting.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Switch NOVA OS environment without rebooting"
          className="inline-flex flex-wrap xl:flex-nowrap items-center gap-1 rounded-lg border border-white/[0.08] bg-[#11151C] p-1 self-start shrink-0"
        >
          {[
            { id: 'music' as const, label: 'Music', icon: Music },
            { id: 'arcade' as const, label: 'Arcade', icon: Gamepad2 },
            { id: 'desktop' as const, label: 'Desktop', icon: Monitor },
            { id: 'settings' as const, label: 'Settings', icon: Settings },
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
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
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
          <div
            data-testid="nova-handheld-viewport"
            data-nova-theme={effectiveTheme.theme.id}
            className="relative w-full max-w-[560px] aspect-square rounded-xl flex flex-col overflow-hidden shadow-2xl"
            style={{
              backgroundColor: tokens.viewportBg,
              color: tokens.textPrimary,
              border: `${Math.max(1, tokens.borderWidthPx)}px solid ${tokens.borderStrongColor}`,
            }}
          >
            {/* Handheld Top System Bar */}
            <header
              className="h-9 px-3.5 flex items-center justify-between gap-2 shrink-0"
              style={{
                backgroundColor: tokens.barBg,
                borderBottom: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
              }}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-[11px] font-bold tracking-[0.14em]">
                  NOVA
                </span>
                <span style={{ color: tokens.textMuted }}>/</span>
                <span
                  className="font-mono text-[10px] tracking-widest uppercase font-semibold truncate"
                  style={{ color: tokens.accentHex }}
                >
                  {detailGame ? 'ARCADE · DETAIL' : activeTab.toUpperCase()}
                </span>
                {/* Background Music Mini-Player Indicator */}
                {musicState.isPlaying && currentTrack && activeTab !== 'music' && (
                  <button
                    type="button"
                    onClick={() => switchEnvironment('music')}
                    className="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 font-mono text-[9px] truncate max-w-[110px]"
                    style={{
                      backgroundColor: tokens.accentSoftBg,
                      color: tokens.accentHex,
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                    }}
                    title={`Background playback: ${currentTrack.title}`}
                  >
                    <Disc3 className="h-2.5 w-2.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{currentTrack.title}</span>
                  </button>
                )}
              </div>

              <div
                className="flex items-center gap-2 font-mono text-[10px] tabular-nums shrink-0"
                style={{ color: tokens.textSecondary }}
              >
                <span
                  style={{ color: tokens.isLight ? '#B45309' : '#FBBF24' }}
                  className="font-semibold"
                  title="Host browser preview — not physical R36 Ultra telemetry"
                >
                  SIM
                </span>
                {wifiEnabled ? (
                  <Wifi className="h-3 w-3" aria-label="Simulated Wi-Fi on" />
                ) : (
                  <WifiOff className="h-3 w-3 opacity-45" aria-label="Simulated Wi-Fi off" />
                )}
                <span>VOL {volumePercent}%</span>
                <button
                  type="button"
                  aria-label="Open NOVA Quick Menu"
                  onClick={() =>
                    setNavState((prev) => reduceNavigation(prev, { type: 'TOGGLE_QUICK_MENU' }))
                  }
                  className="px-1.5 py-0.5 text-[10px] inline-flex items-center gap-1"
                  style={{
                    backgroundColor: tokens.surfaceBg,
                    color: tokens.textPrimary,
                    border: `1px solid ${tokens.borderColor}`,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                  }}
                >
                  <SlidersHorizontal className="h-2.5 w-2.5" style={{ color: tokens.accentHex }} aria-hidden="true" />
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
                theme={effectiveTheme.theme}
                animationsDisabled={effectiveTheme.animationsDisabled}
                games={games}
                visibleGames={visibleGames}
                selectedGame={selectedGame}
                systemFilter={systemFilter}
                favouritesOnly={favouritesOnly}
                collectionFilter={collectionFilter}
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
                onCollectionFilterChange={setCollectionFilter}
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
                theme={effectiveTheme.theme}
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
                theme={effectiveTheme.theme}
                animationsDisabled={effectiveTheme.animationsDisabled}
                musicState={musicState}
                volumePercent={volumePercent}
                onChangeMusicState={setMusicState}
                onChangeVolume={setVolumePercent}
              />
            )}

            {activeTab === 'desktop' && (
              <NovaDesktopView
                theme={effectiveTheme.theme}
                wifiEnabled={wifiEnabled}
                volumePercent={volumePercent}
                brightnessPercent={brightnessPercent}
                ledHardwareVerified={ledPolicy.joystickLedProfilesEnabled}
                onReturnToArcade={() => switchEnvironment('arcade')}
                onOpenSettings={() => switchEnvironment('settings')}
                onToggleWifi={() => setWifiEnabled((v) => !v)}
                onChangeVolume={setVolumePercent}
                onChangeBrightness={setBrightnessPercent}
              />
            )}

            {activeTab === 'settings' && (
              <NovaSettingsView
                appliedThemeId={appliedThemeId}
                previewThemeId={previewThemeId}
                effectiveTheme={effectiveTheme}
                reducedMotion={reducedMotion}
                autoPerformanceFallback={autoPerformanceFallback}
                simulateLowFps={simulateLowFps}
                wifiEnabled={wifiEnabled}
                volumePercent={volumePercent}
                brightnessPercent={brightnessPercent}
                ledHardwareVerified={ledPolicy.joystickLedProfilesEnabled}
                activeSessionLabel={activeTab}
                onPreviewTheme={setPreviewThemeId}
                onApplyTheme={handleApplyTheme}
                onResetTheme={handleResetTheme}
                onToggleReducedMotion={() => setReducedMotion((v) => !v)}
                onToggleAutoFallback={() => setAutoPerformanceFallback((v) => !v)}
                onToggleSimulateLowFps={() => setSimulateLowFps((v) => !v)}
                onOpenOnboarding={() => switchEnvironment('onboarding')}
              />
            )}

            {activeTab === 'onboarding' && (
              <NovaOnboardingView
                theme={effectiveTheme.theme}
                animationsDisabled={effectiveTheme.animationsDisabled}
                onboarding={onboarding}
                onChangeOnboarding={setOnboarding}
                onFinishToMusic={() => switchEnvironment('music')}
              />
            )}

            {/* Transient L2/R2 Volume / System HUD Toast */}
            {hudToast && (
              <div
                className="pointer-events-none absolute top-11 left-1/2 -translate-x-1/2 z-30 px-3.5 py-1.5 font-mono text-[10px] font-bold tracking-wider uppercase shadow-lg"
                style={{
                  backgroundColor: tokens.barBg,
                  color: tokens.accentHex,
                  border: `1px solid ${tokens.accentHex}`,
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                }}
              >
                {hudToast}
              </div>
            )}

            {/* Persistent Hardware Controller Legend Footer */}
            <footer
              className="h-8 px-3.5 flex items-center justify-between gap-2 font-mono text-[9px] shrink-0"
              style={{
                backgroundColor: tokens.barBg,
                borderTop: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
                color: tokens.textMuted,
              }}
            >
              <div className="flex items-center gap-2.5 truncate">
                <span>
                  <strong style={{ color: tokens.textPrimary }}>↑↓←→</strong> D-Pad
                </span>
                <span>
                  <strong style={{ color: tokens.textPrimary }}>Enter</strong> A
                </span>
                <span>
                  <strong style={{ color: tokens.textPrimary }}>Esc</strong> B
                </span>
              </div>
              <div className="flex items-center gap-2.5 shrink-0">
                <span>
                  <strong style={{ color: tokens.textPrimary }}>Q/E</strong> L1/R1
                </span>
                <span>
                  <strong style={{ color: tokens.textPrimary }}>-/=</strong> L2/R2
                </span>
                <span>
                  <strong style={{ color: tokens.textPrimary }}>M</strong> FN
                </span>
              </div>
            </footer>

            {/* Controller Quick Menu Overlay */}
            {navState.quickMenuOpen && (
              <NovaQuickMenu
                theme={effectiveTheme.theme}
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

        {/* Right Column: Live Engine Contract & Audited Hardware Profile */}
        <aside className="xl:col-span-5 space-y-4">
          <div className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-white">Live Runtime Engine State</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-400">
                Directly powered by NOVA OS&apos;s shared TypeScript engines (
                <span className="font-mono text-slate-300">themeEngine</span>,{' '}
                <span className="font-mono text-slate-300">navigationController</span>,{' '}
                <span className="font-mono text-slate-300">romScanner</span>,{' '}
                <span className="font-mono text-slate-300">musicEngine</span>).
              </p>
            </div>

            <dl className="divide-y divide-white/[0.06] text-xs">
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-slate-400">Session Environment</dt>
                <dd className="font-mono text-sky-300">{activeTab}</dd>
              </div>
              <div className="py-2 flex justify-between gap-3">
                <dt className="text-slate-400">Persisted Theme</dt>
                <dd className="font-mono text-slate-200">
                  {effectiveTheme.theme.name} ({effectiveTheme.effectiveAnimationProfile})
                </dd>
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
                <dt className="text-slate-400">Joystick LED Policy</dt>
                <dd className="font-mono text-rose-400">
                  {ledPolicy.joystickLedProfilesEnabled ? 'Enabled' : 'Disabled (Safe-Off)'}
                </dd>
              </div>
            </dl>
          </div>

          <div className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Pocket PC &amp; R36 Ultra Hardware Integration
            </h3>
            <ul className="space-y-2 text-xs text-slate-400 leading-relaxed">
              <li>
                <span className="font-mono text-slate-200">core/theme/themeEngine.ts</span>: 5 selectable themes (NOVA Classic, Retro Neon, Cartoon, Pastel, Minimal) with persisted selection &amp; RK3326 auto-downgrade guardrails.
              </li>
              <li>
                <span className="font-mono text-slate-200">core/services/nova-pkg.sh &amp; nova-sysctl.sh</span>: Real Debian ARM64 APT bridge with confirmation guards + real GPU hardware/software diagnostics.
              </li>
              <li>
                <span className="font-mono text-amber-300">Honesty Boundary</span>: Browser preview validates UI, themes, and TypeScript engines; physical Mali-G31 Panfrost/libmali rendering, rk915 Wi-Fi, and DTB boot still require real R36 Ultra hardware.
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
