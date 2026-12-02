/**
 * NOVA OS — Unified Persistent Settings Store (Phase 2 & Phase 7)
 *
 * Shared across ARCADE, MUSIC, DESKTOP, and First-Boot Onboarding.
 * Guarantees:
 * - Strict schema validation with safe defaults.
 * - Atomic write (write temp file -> backup previous valid config -> rename).
 * - Automatic corruption recovery: if primary settings.json is malformed, falls back
 *   to settings.json.bak or safe defaults without crashing the NOVA session.
 */

import { mkdir, readFile, rename, writeFile, copyFile, access } from 'node:fs/promises';
import path from 'node:path';
import {
  DEFAULT_THEME_ID,
  isValidThemeId,
  type NovaThemeId,
} from '../theme/themeEngine.ts';

export interface NovaSettings {
  schemaVersion: 1;
  firstBootCompleted: boolean;
  language: string;
  timezone: string;
  defaultEnvironment: 'arcade' | 'music' | 'desktop';
  display: {
    brightnessPercent: number;
    sleepTimeoutSec: number;
    fbRotationOverride: 'auto' | '0' | '1' | '2' | '3';
  };
  audio: {
    volumePercent: number;
    muted: boolean;
    outputProfile: 'auto-spk-hp' | 'speaker' | 'headphones';
    backgroundMusicEnabled: boolean;
  };
  network: {
    wifiEnabled: boolean;
    offlineMode: boolean;
    ntpEnabled: boolean;
  };
  controller: {
    analogDeadzone: number;
    confirmButton: 'south' | 'east';
    hapticsEnabled: boolean;
  };
  theme: {
    themeId: NovaThemeId;
    mode: 'dark-minimal' | 'retro-neon' | 'cartoon' | 'pastel' | 'minimal';
    accent: 'ice-blue' | 'silver' | 'amber';
    reducedMotion: boolean;
    autoPerformanceFallback: boolean;
  };
  storage: {
    romsRoot: string;
    musicRoot: string;
    artworkCacheMaxMiB: number;
  };
  metadata: {
    preferredProvider: 'screenscraper' | 'thegamesdb';
    autoScrapeOnWifi: boolean;
    pauseDuringGameplay: true;
  };
  music: {
    activeProvider: 'local-only' | 'spotify' | 'youtube-music' | 'amazon-music';
    mpdHost: string;
    mpdPort: number;
  };
  power: {
    lowBatteryWarnPercent: number;
    criticalShutdownPercent: number;
    ledPolicy: 'safe-off' | 'hardware-verified';
  };
}

export const DEFAULT_NOVA_SETTINGS: NovaSettings = {
  schemaVersion: 1,
  firstBootCompleted: false,
  language: 'en_US',
  timezone: 'UTC',
  defaultEnvironment: 'arcade',
  display: {
    brightnessPercent: 75,
    sleepTimeoutSec: 300,
    fbRotationOverride: 'auto',
  },
  audio: {
    volumePercent: 70,
    muted: false,
    outputProfile: 'auto-spk-hp',
    backgroundMusicEnabled: true,
  },
  network: {
    wifiEnabled: true,
    offlineMode: false,
    ntpEnabled: true,
  },
  controller: {
    analogDeadzone: 0.18,
    confirmButton: 'south',
    hapticsEnabled: false,
  },
  theme: {
    themeId: DEFAULT_THEME_ID,
    mode: 'dark-minimal',
    accent: 'ice-blue',
    reducedMotion: false,
    autoPerformanceFallback: true,
  },
  storage: {
    romsRoot: '/roms',
    musicRoot: '/roms/music',
    artworkCacheMaxMiB: 512,
  },
  metadata: {
    preferredProvider: 'screenscraper',
    autoScrapeOnWifi: true,
    pauseDuringGameplay: true,
  },
  music: {
    activeProvider: 'local-only',
    mpdHost: '127.0.0.1',
    mpdPort: 6600,
  },
  power: {
    lowBatteryWarnPercent: 15,
    criticalShutdownPercent: 5,
    ledPolicy: 'safe-off',
  },
};

function clamp(n: unknown, min: number, max: number, fallback: number): number {
  if (typeof n !== 'number' || !Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function pick<T extends string>(val: unknown, allowed: readonly T[], fallback: T): T {
  return typeof val === 'string' && (allowed as readonly string[]).includes(val)
    ? (val as T)
    : fallback;
}

export function validateAndMergeSettings(raw: unknown): NovaSettings {
  const input = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const d = (input.display && typeof input.display === 'object' ? input.display : {}) as Record<string, unknown>;
  const a = (input.audio && typeof input.audio === 'object' ? input.audio : {}) as Record<string, unknown>;
  const n = (input.network && typeof input.network === 'object' ? input.network : {}) as Record<string, unknown>;
  const c = (input.controller && typeof input.controller === 'object' ? input.controller : {}) as Record<string, unknown>;
  const t = (input.theme && typeof input.theme === 'object' ? input.theme : {}) as Record<string, unknown>;
  const s = (input.storage && typeof input.storage === 'object' ? input.storage : {}) as Record<string, unknown>;
  const m = (input.metadata && typeof input.metadata === 'object' ? input.metadata : {}) as Record<string, unknown>;
  const mu = (input.music && typeof input.music === 'object' ? input.music : {}) as Record<string, unknown>;
  const p = (input.power && typeof input.power === 'object' ? input.power : {}) as Record<string, unknown>;

  return {
    schemaVersion: 1,
    firstBootCompleted: typeof input.firstBootCompleted === 'boolean' ? input.firstBootCompleted : DEFAULT_NOVA_SETTINGS.firstBootCompleted,
    language: typeof input.language === 'string' && input.language.trim() ? input.language.trim() : DEFAULT_NOVA_SETTINGS.language,
    timezone: typeof input.timezone === 'string' && input.timezone.trim() ? input.timezone.trim() : DEFAULT_NOVA_SETTINGS.timezone,
    defaultEnvironment: pick(input.defaultEnvironment, ['arcade', 'music', 'desktop'] as const, 'arcade'),
    display: {
      brightnessPercent: Math.round(clamp(d.brightnessPercent, 5, 100, DEFAULT_NOVA_SETTINGS.display.brightnessPercent)),
      sleepTimeoutSec: Math.round(clamp(d.sleepTimeoutSec, 0, 3600, DEFAULT_NOVA_SETTINGS.display.sleepTimeoutSec)),
      fbRotationOverride: pick(d.fbRotationOverride, ['auto', '0', '1', '2', '3'] as const, 'auto'),
    },
    audio: {
      volumePercent: Math.round(clamp(a.volumePercent, 0, 100, DEFAULT_NOVA_SETTINGS.audio.volumePercent)),
      muted: typeof a.muted === 'boolean' ? a.muted : DEFAULT_NOVA_SETTINGS.audio.muted,
      outputProfile: pick(a.outputProfile, ['auto-spk-hp', 'speaker', 'headphones'] as const, 'auto-spk-hp'),
      backgroundMusicEnabled: typeof a.backgroundMusicEnabled === 'boolean' ? a.backgroundMusicEnabled : DEFAULT_NOVA_SETTINGS.audio.backgroundMusicEnabled,
    },
    network: {
      wifiEnabled: typeof n.wifiEnabled === 'boolean' ? n.wifiEnabled : DEFAULT_NOVA_SETTINGS.network.wifiEnabled,
      offlineMode: typeof n.offlineMode === 'boolean' ? n.offlineMode : DEFAULT_NOVA_SETTINGS.network.offlineMode,
      ntpEnabled: typeof n.ntpEnabled === 'boolean' ? n.ntpEnabled : DEFAULT_NOVA_SETTINGS.network.ntpEnabled,
    },
    controller: {
      analogDeadzone: Number(clamp(c.analogDeadzone, 0.05, 0.45, DEFAULT_NOVA_SETTINGS.controller.analogDeadzone).toFixed(2)),
      confirmButton: pick(c.confirmButton, ['south', 'east'] as const, 'south'),
      hapticsEnabled: typeof c.hapticsEnabled === 'boolean' ? c.hapticsEnabled : DEFAULT_NOVA_SETTINGS.controller.hapticsEnabled,
    },
    theme: {
      themeId: isValidThemeId(t.themeId) ? t.themeId : DEFAULT_THEME_ID,
      mode: pick(
        t.mode,
        ['dark-minimal', 'retro-neon', 'cartoon', 'pastel', 'minimal'] as const,
        'dark-minimal'
      ),
      accent: pick(t.accent, ['ice-blue', 'silver', 'amber'] as const, 'ice-blue'),
      reducedMotion: typeof t.reducedMotion === 'boolean' ? t.reducedMotion : DEFAULT_NOVA_SETTINGS.theme.reducedMotion,
      autoPerformanceFallback:
        typeof t.autoPerformanceFallback === 'boolean'
          ? t.autoPerformanceFallback
          : DEFAULT_NOVA_SETTINGS.theme.autoPerformanceFallback,
    },
    storage: {
      romsRoot: typeof s.romsRoot === 'string' && s.romsRoot.startsWith('/') ? s.romsRoot : DEFAULT_NOVA_SETTINGS.storage.romsRoot,
      musicRoot: typeof s.musicRoot === 'string' && s.musicRoot.startsWith('/') ? s.musicRoot : DEFAULT_NOVA_SETTINGS.storage.musicRoot,
      artworkCacheMaxMiB: Math.round(clamp(s.artworkCacheMaxMiB, 64, 4096, DEFAULT_NOVA_SETTINGS.storage.artworkCacheMaxMiB)),
    },
    metadata: {
      preferredProvider: pick(m.preferredProvider, ['screenscraper', 'thegamesdb'] as const, 'screenscraper'),
      autoScrapeOnWifi: typeof m.autoScrapeOnWifi === 'boolean' ? m.autoScrapeOnWifi : DEFAULT_NOVA_SETTINGS.metadata.autoScrapeOnWifi,
      pauseDuringGameplay: true,
    },
    music: {
      activeProvider: pick(mu.activeProvider, ['local-only', 'spotify', 'youtube-music', 'amazon-music'] as const, 'local-only'),
      mpdHost: typeof mu.mpdHost === 'string' && mu.mpdHost.trim() ? mu.mpdHost.trim() : DEFAULT_NOVA_SETTINGS.music.mpdHost,
      mpdPort: Math.round(clamp(mu.mpdPort, 1024, 65535, DEFAULT_NOVA_SETTINGS.music.mpdPort)),
    },
    power: {
      lowBatteryWarnPercent: Math.round(clamp(p.lowBatteryWarnPercent, 5, 40, DEFAULT_NOVA_SETTINGS.power.lowBatteryWarnPercent)),
      criticalShutdownPercent: Math.round(clamp(p.criticalShutdownPercent, 2, 15, DEFAULT_NOVA_SETTINGS.power.criticalShutdownPercent)),
      ledPolicy: pick(p.ledPolicy, ['safe-off', 'hardware-verified'] as const, 'safe-off'),
    },
  };
}

export interface LoadSettingsResult {
  settings: NovaSettings;
  source: 'primary' | 'backup-recovered' | 'defaults';
  warning?: string;
}

export async function loadSettings(filePath: string): Promise<LoadSettingsResult> {
  const backupPath = `${filePath}.bak`;

  try {
    const rawText = await readFile(filePath, 'utf8');
    const parsed = JSON.parse(rawText);
    return { settings: validateAndMergeSettings(parsed), source: 'primary' };
  } catch (primaryErr) {
    try {
      const bakText = await readFile(backupPath, 'utf8');
      const parsedBak = JSON.parse(bakText);
      return {
        settings: validateAndMergeSettings(parsedBak),
        source: 'backup-recovered',
        warning: `Primary settings file failed (${(primaryErr as Error).message}); recovered from ${path.basename(backupPath)}.`,
      };
    } catch {
      return {
        settings: { ...DEFAULT_NOVA_SETTINGS },
        source: 'defaults',
        warning: `No valid settings file found at ${filePath}; loaded safe defaults.`,
      };
    }
  }
}

export async function saveSettingsAtomically(
  filePath: string,
  candidate: unknown
): Promise<NovaSettings> {
  const validated = validateAndMergeSettings(candidate);
  const dir = path.dirname(filePath);
  const backupPath = `${filePath}.bak`;
  const tmpPath = `${filePath}.tmp.${process.pid}.${Date.now()}`;

  await mkdir(dir, { recursive: true });

  // Preserve previous valid settings in .bak before overwriting
  try {
    await access(filePath);
    const existingText = await readFile(filePath, 'utf8');
    JSON.parse(existingText); // Only back up if previous primary file is valid JSON
    await copyFile(filePath, backupPath);
  } catch {
    // No existing valid file to back up
  }

  await writeFile(tmpPath, `${JSON.stringify(validated, null, 2)}\n`, { encoding: 'utf8', mode: 0o600 });
  await rename(tmpPath, filePath);
  return validated;
}
