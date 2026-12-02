/**
 * NOVA OS — Multi-Personality Design-Token & Theme Engine
 *
 * Shared pure TypeScript engine used by:
 * - Core settings persistence (`core/settings/settingsStore.ts`)
 * - Runtime CLI (`core/runtime/nova-ctl.ts`)
 * - 720x720 NOVA OS Interface (Arcade, Music, Desktop, Quick Menu & Settings)
 *
 * Zero Node-only imports so both Linux ARM64 runtime and browser preview run identical logic.
 */

export type NovaThemeId =
  | 'nova-classic'
  | 'retro-neon'
  | 'cartoon'
  | 'pastel'
  | 'minimal';

export type AnimationProfile = 'refined' | 'neon-pulse' | 'playful-bounce' | 'gentle-fade' | 'instant';

export interface NovaThemeTokens {
  viewportBg: string;
  barBg: string;
  surfaceBg: string;
  surfaceElevatedBg: string;
  surfaceMutedBg: string;
  borderColor: string;
  borderStrongColor: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  accentHex: string;
  accentSecondaryHex: string;
  accentTextHex: string;
  accentSoftBg: string;
  focusRingColor: string;
  cardRadiusPx: number;
  buttonRadiusPx: number;
  borderWidthPx: number;
  cardShadow: string;
  heroBackground: string;
  isLight: boolean;
}

export interface NovaThemeDefinition {
  id: NovaThemeId;
  name: string;
  tagline: string;
  description: string;
  iconStyle: 'precision' | 'neon-grid' | 'playful-badge' | 'soft-tint' | 'monochrome';
  animationProfile: AnimationProfile;
  gpuBudget: 'low' | 'medium' | 'ultra-low';
  contrastRating: string;
  previewSwatches: [string, string, string, string];
  tokens: NovaThemeTokens;
}

export const DEFAULT_THEME_ID: NovaThemeId = 'nova-classic';

export const NOVA_THEMES: readonly NovaThemeDefinition[] = [
  {
    id: 'nova-classic',
    name: 'NOVA Classic',
    tagline: 'Graphite & Cyan · PlayStation-Inspired',
    description:
      'Premium dark graphite surfaces, restrained ice-cyan accents, crisp industrial borders, and subtle 150ms compositor transitions.',
    iconStyle: 'precision',
    animationProfile: 'refined',
    gpuBudget: 'low',
    contrastRating: 'WCAG AAA (15.4:1 primary)',
    previewSwatches: ['#07090D', '#111620', '#38BDF8', '#E2E8F0'],
    tokens: {
      viewportBg: '#07090D',
      barBg: '#0B0E14',
      surfaceBg: '#0F141D',
      surfaceElevatedBg: '#141B27',
      surfaceMutedBg: '#090C11',
      borderColor: 'rgba(255, 255, 255, 0.09)',
      borderStrongColor: 'rgba(56, 189, 248, 0.55)',
      textPrimary: '#F8FAFC',
      textSecondary: '#CBD5E1',
      textMuted: '#94A3B8',
      accentHex: '#38BDF8',
      accentSecondaryHex: '#94A3B8',
      accentTextHex: '#020617',
      accentSoftBg: 'rgba(56, 189, 248, 0.16)',
      focusRingColor: '#38BDF8',
      cardRadiusPx: 6,
      buttonRadiusPx: 6,
      borderWidthPx: 1,
      cardShadow: 'none',
      heroBackground: 'linear-gradient(135deg, #0D1420 0%, #07090D 100%)',
      isLight: false,
    },
  },
  {
    id: 'retro-neon',
    name: 'Retro Neon',
    tagline: 'Obsidian · Cyan, Violet & Magenta',
    description:
      'Retro-futuristic arcade cabinet aesthetic with deep obsidian decks, neon cyan focus rails, violet depth, and controlled magenta highlights.',
    iconStyle: 'neon-grid',
    animationProfile: 'neon-pulse',
    gpuBudget: 'medium',
    contrastRating: 'WCAG AA+ (13.8:1 primary)',
    previewSwatches: ['#090514', '#160D2E', '#22D3EE', '#EC4899'],
    tokens: {
      viewportBg: '#090514',
      barBg: '#100924',
      surfaceBg: '#150D2C',
      surfaceElevatedBg: '#1D123B',
      surfaceMutedBg: '#0C071B',
      borderColor: 'rgba(168, 85, 247, 0.28)',
      borderStrongColor: 'rgba(34, 211, 238, 0.78)',
      textPrimary: '#FAF5FF',
      textSecondary: '#E9D5FF',
      textMuted: '#C4B5FD',
      accentHex: '#22D3EE',
      accentSecondaryHex: '#EC4899',
      accentTextHex: '#090514',
      accentSoftBg: 'rgba(34, 211, 238, 0.18)',
      focusRingColor: '#EC4899',
      cardRadiusPx: 8,
      buttonRadiusPx: 8,
      borderWidthPx: 1,
      cardShadow: '0 0 14px rgba(34, 211, 238, 0.16)',
      heroBackground: 'linear-gradient(135deg, #1E1042 0%, #120829 55%, #230B2E 100%)',
      isLight: false,
    },
  },
  {
    id: 'cartoon',
    name: 'Cartoon',
    tagline: 'Playful Pop · Bold Ink & Friendly Shapes',
    description:
      'Intentionally colourful comic-handheld personality with warm sunny canvas, thick ink outlines, chunky pill-soft corners, and springy transitions.',
    iconStyle: 'playful-badge',
    animationProfile: 'playful-bounce',
    gpuBudget: 'medium',
    contrastRating: 'WCAG AAA (14.2:1 ink on cream)',
    previewSwatches: ['#FFF7D6', '#FF6B4A', '#2EC4B6', '#1F2430'],
    tokens: {
      viewportBg: '#FFF8DF',
      barBg: '#FFE9A3',
      surfaceBg: '#FFFFFF',
      surfaceElevatedBg: '#FFF1C2',
      surfaceMutedBg: '#FDE8B0',
      borderColor: '#1F2430',
      borderStrongColor: '#FF6B4A',
      textPrimary: '#1F2430',
      textSecondary: '#333B4F',
      textMuted: '#535D75',
      accentHex: '#FF6B4A',
      accentSecondaryHex: '#2EC4B6',
      accentTextHex: '#FFFFFF',
      accentSoftBg: 'rgba(255, 107, 74, 0.16)',
      focusRingColor: '#2EC4B6',
      cardRadiusPx: 16,
      buttonRadiusPx: 14,
      borderWidthPx: 2,
      cardShadow: '3px 3px 0px #1F2430',
      heroBackground: 'linear-gradient(135deg, #FFE484 0%, #FFD6E0 55%, #C8F7F2 100%)',
      isLight: true,
    },
  },
  {
    id: 'pastel',
    name: 'Pastel',
    tagline: 'Soft Daylight · Periwinkle, Mint & Blush',
    description:
      'Calm, airy handheld interface with soft pastel washes, gentle tonal gradients, high-contrast charcoal typography, and smooth transitions.',
    iconStyle: 'soft-tint',
    animationProfile: 'gentle-fade',
    gpuBudget: 'low',
    contrastRating: 'WCAG AA+ (11.9:1 primary)',
    previewSwatches: ['#F6F5FB', '#E8ECF8', '#6D6AD6', '#334155'],
    tokens: {
      viewportBg: '#F6F5FB',
      barBg: '#ECEAF8',
      surfaceBg: '#FFFFFF',
      surfaceElevatedBg: '#F1EFFC',
      surfaceMutedBg: '#EAE8F6',
      borderColor: 'rgba(99, 102, 241, 0.22)',
      borderStrongColor: '#6D6AD6',
      textPrimary: '#1E2438',
      textSecondary: '#3B425C',
      textMuted: '#5F6785',
      accentHex: '#6D6AD6',
      accentSecondaryHex: '#E07A9B',
      accentTextHex: '#FFFFFF',
      accentSoftBg: 'rgba(109, 106, 214, 0.14)',
      focusRingColor: '#6D6AD6',
      cardRadiusPx: 12,
      buttonRadiusPx: 10,
      borderWidthPx: 1,
      cardShadow: '0 2px 8px rgba(109, 106, 214, 0.08)',
      heroBackground: 'linear-gradient(135deg, #E9E6FA 0%, #FDECEF 55%, #E3F6F1 100%)',
      isLight: true,
    },
  },
  {
    id: 'minimal',
    name: 'Minimal',
    tagline: 'Ultra-Low Resource · High Readability',
    description:
      'Zero-fluff matte charcoal interface engineered for maximum battery life, instant 0ms focus changes, and crisp contrast on 1 GB RK3326 hardware.',
    iconStyle: 'monochrome',
    animationProfile: 'instant',
    gpuBudget: 'ultra-low',
    contrastRating: 'WCAG AAA (18.2:1 primary)',
    previewSwatches: ['#0C0C0C', '#171717', '#F5F5F5', '#A3A3A3'],
    tokens: {
      viewportBg: '#0C0C0C',
      barBg: '#121212',
      surfaceBg: '#171717',
      surfaceElevatedBg: '#202020',
      surfaceMutedBg: '#101010',
      borderColor: 'rgba(255, 255, 255, 0.14)',
      borderStrongColor: '#F5F5F5',
      textPrimary: '#FAFAFA',
      textSecondary: '#D4D4D4',
      textMuted: '#A3A3A3',
      accentHex: '#F5F5F5',
      accentSecondaryHex: '#A3A3A3',
      accentTextHex: '#0A0A0A',
      accentSoftBg: 'rgba(255, 255, 255, 0.14)',
      focusRingColor: '#FAFAFA',
      cardRadiusPx: 3,
      buttonRadiusPx: 3,
      borderWidthPx: 1,
      cardShadow: 'none',
      heroBackground: '#121212',
      isLight: false,
    },
  },
] as const;

export const NOVA_THEME_IDS: readonly NovaThemeId[] = NOVA_THEMES.map((t) => t.id);

export function isValidThemeId(candidate: unknown): candidate is NovaThemeId {
  return typeof candidate === 'string' && (NOVA_THEME_IDS as readonly string[]).includes(candidate);
}

export function getThemeById(themeId: unknown): NovaThemeDefinition {
  if (isValidThemeId(themeId)) {
    return NOVA_THEMES.find((t) => t.id === themeId) ?? NOVA_THEMES[0];
  }
  return NOVA_THEMES[0];
}

export interface EffectiveThemeResult {
  theme: NovaThemeDefinition;
  effectiveAnimationProfile: AnimationProfile;
  animationsDisabled: boolean;
  effectsDowngraded: boolean;
  reason: string | null;
}

/**
 * Evaluates the runtime theme taking reduced-motion and RK3326 low-FPS guardrails into account.
 * When frame pacing degrades (< 45 FPS on software rendering or constrained GPU),
 * expensive glow/shadows and spring transitions automatically downgrade cleanly.
 */
export function resolveEffectiveTheme(
  themeId: unknown,
  options: {
    reducedMotion?: boolean;
    autoPerformanceFallback?: boolean;
    measuredFps?: number | null;
    isSoftwareRenderer?: boolean;
  } = {}
): EffectiveThemeResult {
  const base = getThemeById(themeId);
  const reducedMotion = Boolean(options.reducedMotion);
  const autoFallback = options.autoPerformanceFallback ?? true;
  const lowFps = typeof options.measuredFps === 'number' && options.measuredFps < 45;
  const swFallback = autoFallback && (Boolean(options.isSoftwareRenderer) || lowFps);

  if (reducedMotion || swFallback) {
    const downgradedTheme: NovaThemeDefinition = {
      ...base,
      animationProfile: 'instant',
      tokens: {
        ...base.tokens,
        cardShadow: base.id === 'cartoon' ? '2px 2px 0px #1F2430' : 'none',
      },
    };
    return {
      theme: downgradedTheme,
      effectiveAnimationProfile: 'instant',
      animationsDisabled: true,
      effectsDowngraded: swFallback,
      reason: reducedMotion
        ? 'Reduced-motion mode enabled by user.'
        : lowFps
          ? `Performance guardrail active (${options.measuredFps} FPS < 45 FPS target); glow & motion reduced.`
          : 'Software renderer detected; heavy glow/effects disabled automatically.',
    };
  }

  return {
    theme: base,
    effectiveAnimationProfile: base.animationProfile,
    animationsDisabled: base.animationProfile === 'instant',
    effectsDowngraded: false,
    reason: null,
  };
}
