/**
 * NOVA OS — Unified Cross-Environment Navigation Controller (Phase 2 & Phase 7)
 *
 * Provides deterministic, controller-first navigation across ARCADE, MUSIC, and DESKTOP:
 * - Preserves per-environment focus IDs across environment switches.
 * - Maintains Back navigation stack and Home shortcut.
 * - Enforces input lock while an external emulator process is active (prevents double-input).
 * - Exposes Quick Menu overlay toggle for brightness, volume, Wi-Fi, and environment switch.
 */

export type NovaEnvironment = 'arcade' | 'music' | 'desktop' | 'settings';

export interface NavigationState {
  activeEnv: NovaEnvironment;
  history: NovaEnvironment[];
  focusByEnv: Record<NovaEnvironment, string>;
  quickMenuOpen: boolean;
  gameplayInputLocked: boolean;
  activeEmulatorLabel: string | null;
}

export type NavigationAction =
  | { type: 'SWITCH_ENV'; target: NovaEnvironment }
  | { type: 'SET_FOCUS'; env: NovaEnvironment; focusId: string }
  | { type: 'BACK' }
  | { type: 'HOME' }
  | { type: 'TOGGLE_QUICK_MENU' }
  | { type: 'ENTER_GAMEPLAY'; emulatorLabel: string }
  | { type: 'EXIT_GAMEPLAY' };

export function createInitialNavigationState(
  defaultEnv: NovaEnvironment = 'arcade'
): NavigationState {
  return {
    activeEnv: defaultEnv,
    history: [],
    focusByEnv: {
      arcade: 'all-games-0',
      music: 'now-playing',
      desktop: 'launcher-files',
      settings: 'themes',
    },
    quickMenuOpen: false,
    gameplayInputLocked: false,
    activeEmulatorLabel: null,
  };
}

export function reduceNavigation(
  state: NavigationState,
  action: NavigationAction
): NavigationState {
  // While an emulator owns /dev/input/event*, ignore UI navigation actions except EXIT_GAMEPLAY
  if (state.gameplayInputLocked && action.type !== 'EXIT_GAMEPLAY') {
    return state;
  }

  switch (action.type) {
    case 'SWITCH_ENV': {
      if (action.target === state.activeEnv) {
        return { ...state, quickMenuOpen: false };
      }
      const nextHistory = [...state.history.slice(-9), state.activeEnv];
      return {
        ...state,
        activeEnv: action.target,
        history: nextHistory,
        quickMenuOpen: false,
      };
    }

    case 'SET_FOCUS': {
      return {
        ...state,
        focusByEnv: {
          ...state.focusByEnv,
          [action.env]: action.focusId,
        },
      };
    }

    case 'BACK': {
      if (state.quickMenuOpen) {
        return { ...state, quickMenuOpen: false };
      }
      if (state.history.length === 0) {
        return state;
      }
      const previousEnv = state.history[state.history.length - 1];
      return {
        ...state,
        activeEnv: previousEnv,
        history: state.history.slice(0, -1),
      };
    }

    case 'HOME': {
      return {
        ...state,
        activeEnv: 'arcade',
        quickMenuOpen: false,
        history: state.activeEnv === 'arcade' ? state.history : [...state.history.slice(-9), state.activeEnv],
      };
    }

    case 'TOGGLE_QUICK_MENU': {
      return { ...state, quickMenuOpen: !state.quickMenuOpen };
    }

    case 'ENTER_GAMEPLAY': {
      return {
        ...state,
        quickMenuOpen: false,
        gameplayInputLocked: true,
        activeEmulatorLabel: action.emulatorLabel,
      };
    }

    case 'EXIT_GAMEPLAY': {
      return {
        ...state,
        gameplayInputLocked: false,
        activeEmulatorLabel: null,
        activeEnv: 'arcade',
      };
    }

    default:
      return state;
  }
}
