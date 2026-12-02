/**
 * NOVA OS — Integrated End-to-End Runtime Coordinator (Phase 2 / 4 / 5 / 6 / 7)
 *
 * Connects the Linux session manager (`nova-session-manager.sh`) with:
 * - Persistent atomic settings (`settingsStore.ts`) & corruption recovery
 * - Cross-environment controller navigation & focus restoration (`navigationController.ts`)
 * - Arcade ROM scanning, metadata scraping & subprocess emulator launching
 * - Music local scanning, MPD TCP playback & single-provider offline fallback
 * - Offline-capable First-Boot onboarding & safe-off LED policy
 */

import { spawn } from 'node:child_process';
import path from 'node:path';
import {
  DEFAULT_NOVA_SETTINGS,
  loadSettings,
  saveSettingsAtomically,
  type NovaSettings,
} from '../settings/settingsStore.ts';
import {
  createInitialNavigationState,
  reduceNavigation,
  type NavigationState,
  type NovaEnvironment,
} from '../navigation/navigationController.ts';
import { evaluateLedCapabilities, type LedCapabilityReport } from '../led/ledPolicy.ts';
import {
  DEFAULT_THEME_ID,
  getThemeById,
  resolveEffectiveTheme,
  type NovaThemeId,
} from '../theme/themeEngine.ts';
import {
  advanceOnboarding,
  createOnboardingState,
  skipWifiAndAdvance,
  type OnboardingState,
} from '../../onboarding/onboardingFlow.ts';
import {
  scanRomDirectory,
  type DuplicateGroup,
  type FilesystemScanOutput,
} from '../../arcade/library/fsRomScanner.ts';
import type { ArcadeGameRecord } from '../../arcade/library/romScanner.ts';
import { buildEmulatorLaunchPlan, type LaunchPlan } from '../../arcade/launcher/launchGame.ts';
import { executeLaunchPlan, type EmulatorExecutionResult } from '../../arcade/launcher/runEmulator.ts';
import { MetadataScraperClient, type ScrapedMetadata } from '../../arcade/metadata/httpScraper.ts';
import type { ProviderCredentials } from '../../arcade/metadata/providers.ts';
import {
  createInitialMusicState,
  selectActiveProvider,
  type MusicPlayerState,
  type StreamingProviderId,
} from '../../music/musicEngine.ts';
import {
  MpdClient,
  scanLocalMusicDirectory,
  type MpdStatus,
} from '../../music/playback/mpdClient.ts';

export interface SessionTransitionRecord {
  timestamp: string;
  action: string;
  fromEnv: NovaEnvironment;
  toEnv: NovaEnvironment;
  ok: boolean;
  detail: string;
}

export interface NovaRuntimeOptions {
  settingsPath: string;
  sessionScriptPath: string;
  sessionStateDir: string;
  dryRunSession?: boolean;
  romsRoot?: string;
  musicRoot?: string;
  sysfsLeds?: string[];
  mpdHost?: string;
  mpdPort?: number;
  mpdTimeoutMs?: number;
  metadataClient?: MetadataScraperClient;
}

function invokeSessionScript(
  scriptPath: string,
  arg: string,
  envOverrides: Record<string, string>
): Promise<{ ok: boolean; stdout: string; stderr: string; exitCode: number | null }> {
  return new Promise((resolve) => {
    const child = spawn('bash', [scriptPath, arg], {
      env: { ...process.env, ...envOverrides },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', (c: Buffer) => (stdout += c.toString('utf8')));
    child.stderr?.on('data', (c: Buffer) => (stderr += c.toString('utf8')));
    child.on('error', (err) => {
      resolve({ ok: false, stdout: '', stderr: err.message, exitCode: 127 });
    });
    child.on('close', (code) => {
      resolve({ ok: code === 0, stdout: stdout.trim(), stderr: stderr.trim(), exitCode: code });
    });
  });
}

export class NovaRuntime {
  private readonly opts: NovaRuntimeOptions;
  private settings: NovaSettings = { ...DEFAULT_NOVA_SETTINGS };
  private settingsSource: 'primary' | 'backup-recovered' | 'defaults' = 'defaults';
  private settingsWarning?: string;
  private nav: NavigationState = createInitialNavigationState('arcade');
  private ledReport: LedCapabilityReport = evaluateLedCapabilities([]);
  private onboarding: OnboardingState = createOnboardingState({ ledHardwareVerified: false });
  private games: ArcadeGameRecord[] = [];
  private duplicates: DuplicateGroup[] = [];
  private musicState: MusicPlayerState = createInitialMusicState([]);
  private lastMpdStatus: MpdStatus | null = null;
  private lastError: string | null = null;
  private isOnline = true;
  private readonly transitionLog: SessionTransitionRecord[] = [];
  private readonly metadataClient: MetadataScraperClient;
  private mpdClient: MpdClient;

  constructor(opts: NovaRuntimeOptions) {
    this.opts = opts;
    this.metadataClient = opts.metadataClient ?? new MetadataScraperClient();
    this.mpdClient = new MpdClient({
      host: opts.mpdHost ?? DEFAULT_NOVA_SETTINGS.music.mpdHost,
      port: opts.mpdPort ?? DEFAULT_NOVA_SETTINGS.music.mpdPort,
      timeoutMs: opts.mpdTimeoutMs ?? 1500,
    });
  }

  private sessionEnv(): Record<string, string> {
    return {
      NOVA_STATE_DIR: this.opts.sessionStateDir,
      NOVA_DRY_RUN: this.opts.dryRunSession ? '1' : '0',
    };
  }

  async initialize(): Promise<{
    settingsSource: 'primary' | 'backup-recovered' | 'defaults';
    warning?: string;
    onboardingRequired: boolean;
  }> {
    const loaded = await loadSettings(this.opts.settingsPath);
    this.settings = loaded.settings;
    this.settingsSource = loaded.source;
    this.settingsWarning = loaded.warning;
    this.isOnline = !this.settings.network.offlineMode && this.settings.network.wifiEnabled;

    this.ledReport = evaluateLedCapabilities(this.opts.sysfsLeds ?? []);
    this.onboarding = createOnboardingState({
      ledHardwareVerified: this.ledReport.joystickLedProfilesEnabled,
    });
    if (this.settings.firstBootCompleted) {
      this.onboarding = { ...this.onboarding, completed: true, currentIndex: this.onboarding.steps.length - 1 };
    }

    this.mpdClient = new MpdClient({
      host: this.opts.mpdHost ?? this.settings.music.mpdHost,
      port: this.opts.mpdPort ?? this.settings.music.mpdPort,
      timeoutMs: this.opts.mpdTimeoutMs ?? 1500,
    });

    this.nav = createInitialNavigationState(this.settings.defaultEnvironment);
    await this.syncSessionManager(this.settings.defaultEnvironment, 'init');

    return {
      settingsSource: this.settingsSource,
      warning: this.settingsWarning,
      onboardingRequired: !this.settings.firstBootCompleted,
    };
  }

  private async syncSessionManager(
    command: 'arcade' | 'music' | 'desktop' | 'settings' | 'gameplay-enter' | 'gameplay-exit' | 'recover' | 'shutdown',
    actionLabel: string
  ): Promise<boolean> {
    const fromEnv = this.nav.activeEnv;
    const res = await invokeSessionScript(this.opts.sessionScriptPath, command, this.sessionEnv());
    this.transitionLog.push({
      timestamp: new Date().toISOString(),
      action: `${actionLabel}:${command}`,
      fromEnv,
      toEnv: this.nav.activeEnv,
      ok: res.ok,
      detail: res.ok ? res.stdout || 'ok' : res.stderr || `exit=${res.exitCode}`,
    });
    if (!res.ok) {
      this.lastError = `Session command "${command}" failed: ${res.stderr || res.exitCode}`;
    }
    return res.ok;
  }

  getSnapshot() {
    return {
      settings: this.settings,
      settingsSource: this.settingsSource,
      settingsWarning: this.settingsWarning,
      navigation: this.nav,
      ledPolicy: this.ledReport,
      onboarding: this.onboarding,
      gamesCount: this.games.length,
      duplicatesCount: this.duplicates.length,
      musicState: this.musicState,
      lastMpdStatus: this.lastMpdStatus,
      isOnline: this.isOnline,
      lastError: this.lastError,
      transitionLog: [...this.transitionLog],
    };
  }

  setFocus(env: NovaEnvironment, focusId: string): void {
    this.nav = reduceNavigation(this.nav, { type: 'SET_FOCUS', env, focusId });
  }

  async switchEnvironment(target: NovaEnvironment): Promise<{ ok: boolean; activeEnv: NovaEnvironment }> {
    if (this.nav.gameplayInputLocked) {
      this.lastError = 'Blocked environment switch while emulator gameplay owns input.';
      return { ok: false, activeEnv: this.nav.activeEnv };
    }
    const prevEnv = this.nav.activeEnv;
    this.nav = reduceNavigation(this.nav, { type: 'SWITCH_ENV', target });
    const ok = await this.syncSessionManager(target, 'switch');
    if (!ok) {
      // Automatic fallback recovery back to previous safe environment (or arcade)
      this.nav = reduceNavigation(this.nav, { type: 'SWITCH_ENV', target: prevEnv === 'desktop' ? 'arcade' : prevEnv });
      await this.syncSessionManager('recover', 'auto-recover');
      return { ok: false, activeEnv: this.nav.activeEnv };
    }
    return { ok: true, activeEnv: this.nav.activeEnv };
  }

  async goBack(): Promise<NovaEnvironment> {
    const prev = this.nav.activeEnv;
    this.nav = reduceNavigation(this.nav, { type: 'BACK' });
    if (this.nav.activeEnv !== prev) {
      await this.syncSessionManager(this.nav.activeEnv, 'back');
    }
    return this.nav.activeEnv;
  }

  async goHome(): Promise<NovaEnvironment> {
    this.nav = reduceNavigation(this.nav, { type: 'HOME' });
    await this.syncSessionManager('arcade', 'home');
    return this.nav.activeEnv;
  }

  async recoverSession(): Promise<void> {
    this.nav = reduceNavigation(this.nav, { type: 'EXIT_GAMEPLAY' });
    await this.syncSessionManager('recover', 'recover');
    this.lastError = null;
  }

  async restartSession(): Promise<void> {
    const savedEnv = this.nav.activeEnv;
    const savedFocus = { ...this.nav.focusByEnv };
    await saveSettingsAtomically(this.opts.settingsPath, this.settings);
    await this.syncSessionManager('shutdown', 'restart-stop');
    await this.initialize();
    this.nav = {
      ...this.nav,
      focusByEnv: savedFocus,
    };
    const restoreTarget: NovaEnvironment = savedEnv === 'desktop' ? 'arcade' : savedEnv;
    await this.switchEnvironment(restoreTarget);
  }

  async updateSettings(patch: Partial<NovaSettings>): Promise<NovaSettings> {
    this.settings = await saveSettingsAtomically(this.opts.settingsPath, {
      ...this.settings,
      ...patch,
    });
    this.settingsSource = 'primary';
    return this.settings;
  }

  async setTheme(
    themeId: NovaThemeId,
    options: { reducedMotion?: boolean; autoPerformanceFallback?: boolean } = {}
  ): Promise<NovaSettings> {
    const resolved = getThemeById(themeId);
    const modeMap: Record<NovaThemeId, NovaSettings['theme']['mode']> = {
      'nova-classic': 'dark-minimal',
      'retro-neon': 'retro-neon',
      cartoon: 'cartoon',
      pastel: 'pastel',
      minimal: 'minimal',
    };
    return this.updateSettings({
      theme: {
        ...this.settings.theme,
        themeId: resolved.id,
        mode: modeMap[resolved.id],
        reducedMotion: options.reducedMotion ?? this.settings.theme.reducedMotion,
        autoPerformanceFallback:
          options.autoPerformanceFallback ?? this.settings.theme.autoPerformanceFallback,
      },
    });
  }

  async resetThemeToDefault(): Promise<NovaSettings> {
    return this.setTheme(DEFAULT_THEME_ID, {
      reducedMotion: false,
      autoPerformanceFallback: true,
    });
  }

  getActiveThemeResolution(measuredFps?: number | null, isSoftwareRenderer?: boolean) {
    return resolveEffectiveTheme(this.settings.theme.themeId, {
      reducedMotion: this.settings.theme.reducedMotion,
      autoPerformanceFallback: this.settings.theme.autoPerformanceFallback,
      measuredFps,
      isSoftwareRenderer,
    });
  }

  async completeOnboardingOffline(): Promise<OnboardingState> {
    let guard = 0;
    while (!this.onboarding.completed && guard < 20) {
      const step = this.onboarding.steps[this.onboarding.currentIndex];
      if (step?.id === 'wifi') {
        this.onboarding = skipWifiAndAdvance(this.onboarding);
      } else {
        this.onboarding = advanceOnboarding(this.onboarding);
      }
      guard++;
    }
    await this.updateSettings({
      firstBootCompleted: this.onboarding.completed,
      network: {
        ...this.settings.network,
        offlineMode: this.onboarding.wifiSkipped,
      },
    });
    return this.onboarding;
  }

  replayOnboarding(): OnboardingState {
    this.onboarding = createOnboardingState({
      ledHardwareVerified: this.ledReport.joystickLedProfilesEnabled,
    });
    return this.onboarding;
  }

  setNetworkOnline(online: boolean): void {
    this.isOnline = online;
    if (!online && this.musicState.activeProvider !== 'local-only') {
      // Automatic offline fallback: never break local playback when Wi-Fi drops
      this.musicState = selectActiveProvider(this.musicState, 'local-only');
    }
  }

  async scanArcadeLibrary(): Promise<FilesystemScanOutput> {
    const root = this.opts.romsRoot ?? this.settings.storage.romsRoot;
    const result = await scanRomDirectory(root, this.games);
    if (result.scanSucceeded) {
      const missingIds = new Set(result.diff.markedMissing);
      const updatedExisting = this.games.map((g) =>
        missingIds.has(g.id) ? { ...g, isPresent: false } : g
      );
      const restoredIds = new Set(result.diff.restored.map((r) => r.id));
      const merged = updatedExisting
        .filter((g) => !restoredIds.has(g.id))
        .concat(result.diff.restored, result.diff.added);
      this.games = merged;
      this.duplicates = result.duplicates;
    } else {
      this.lastError = `ROM scan deferred (library & artwork preserved): ${result.error}`;
    }
    return result;
  }

  async fetchGameMetadata(
    gameId: string,
    credentials: ProviderCredentials
  ): Promise<{ metadata: ScrapedMetadata | null; fromCache: boolean; reason: string }> {
    const game = this.games.find((g) => g.id === gameId);
    if (!game) {
      return { metadata: null, fromCache: false, reason: `Game ${gameId} not found in library.` };
    }
    return this.metadataClient.fetchMetadata(
      {
        gameId: game.id,
        systemId: game.systemId,
        romFilename: game.romFilename,
        title: game.title,
        provider: this.settings.metadata.preferredProvider,
        attempts: 0,
        maxAttempts: 2,
      },
      {
        isOnline: this.isOnline,
        isGameplayActive: this.nav.gameplayInputLocked,
        credentials,
      }
    );
  }

  async launchArcadeGame(
    gameId: string,
    planOverride?: LaunchPlan
  ): Promise<EmulatorExecutionResult> {
    const game = this.games.find((g) => g.id === gameId);
    const plan =
      planOverride ??
      (game ? buildEmulatorLaunchPlan(game.systemId, game.romPath) : null);

    if (!plan) {
      return {
        ok: false,
        systemId: game?.systemId ?? 'unknown',
        romPath: game?.romPath ?? '',
        durationMs: 0,
        exitCode: null,
        error: `No launch plan available for game ${gameId}.`,
        returnedToNova: true,
        preHookResults: [],
        postHookResults: [],
      };
    }

    this.nav = reduceNavigation(this.nav, {
      type: 'ENTER_GAMEPLAY',
      emulatorLabel: path.basename(plan.emulatorCommand[0] ?? 'emulator'),
    });
    await this.syncSessionManager('gameplay-enter', 'launch');

    let execResult: EmulatorExecutionResult;
    try {
      execResult = await executeLaunchPlan(plan, { skipHooks: true });
    } finally {
      this.nav = reduceNavigation(this.nav, { type: 'EXIT_GAMEPLAY' });
      await this.syncSessionManager('gameplay-exit', 'launch-exit');
    }

    if (game) {
      const elapsedSec = Math.max(1, Math.round(execResult.durationMs / 1000));
      this.games = this.games.map((g) =>
        g.id === game.id
          ? {
              ...g,
              playCount: g.playCount + 1,
              playtimeSeconds: g.playtimeSeconds + elapsedSec,
              lastPlayedAt: new Date().toISOString(),
            }
          : g
      );
    }
    if (!execResult.ok) {
      this.lastError = execResult.error ?? 'Emulator exited abnormally';
    }
    return execResult;
  }

  async scanMusicLibrary(): Promise<{ ok: boolean; trackCount: number; error?: string }> {
    const root = this.opts.musicRoot ?? this.settings.storage.musicRoot;
    const scan = await scanLocalMusicDirectory(root);
    if (!scan.ok) {
      this.lastError = `Music scan failed: ${scan.error}`;
      return { ok: false, trackCount: this.musicState.library.length, error: scan.error };
    }
    const tracks = scan.files.map((f, idx) => ({
      id: `local_${idx}_${path.basename(f.filePath)}`,
      title: f.inferredTitle,
      artist: f.inferredArtist,
      album: f.inferredAlbum,
      durationSec: 0,
      filePath: f.filePath,
      artworkColor: 'from-sky-700 to-slate-900',
    }));
    this.musicState = {
      ...createInitialMusicState(tracks),
      activeProvider: this.musicState.activeProvider,
    };
    return { ok: true, trackCount: tracks.length };
  }

  selectMusicProvider(provider: StreamingProviderId): MusicPlayerState {
    if (!this.isOnline && provider !== 'local-only') {
      this.lastError = `Cannot select ${provider} while offline; staying on local-only MPD.`;
      return this.musicState;
    }
    this.musicState = selectActiveProvider(this.musicState, provider);
    return this.musicState;
  }

  async syncMpdStatus(): Promise<{ ok: boolean; status: MpdStatus | null; error?: string }> {
    try {
      const st = await this.mpdClient.getStatus();
      this.lastMpdStatus = st;
      this.musicState = {
        ...this.musicState,
        isPlaying: st.state === 'play',
      };
      return { ok: true, status: st };
    } catch (err) {
      const msg = (err as Error).message;
      this.lastError = `MPD playback backend unreachable: ${msg}`;
      this.musicState = { ...this.musicState, isPlaying: false };
      return { ok: false, status: null, error: msg };
    }
  }
}
