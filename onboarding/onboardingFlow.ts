/**
 * NOVA OS — First-Boot Onboarding Wizard State Machine (Phase 7)
 *
 * Guarantees:
 * - Works 100% offline (Wi-Fi setup is explicitly optional and skippable).
 * - Automatically omits the LED test step unless physical LED driver support is verified.
 * - Replayable from Settings without ever touching ROMs, saves, or user partitions.
 */

export type OnboardingStepId =
  | 'welcome'
  | 'language'
  | 'wifi'
  | 'datetime'
  | 'controller-test'
  | 'joystick-test'
  | 'audio-test'
  | 'led-test'
  | 'music-provider'
  | 'environments'
  | 'shortcuts'
  | 'complete';

export interface OnboardingStepDef {
  id: OnboardingStepId;
  title: string;
  optional: boolean;
  summary: string;
}

const ALL_STEPS: OnboardingStepDef[] = [
  { id: 'welcome', title: 'Welcome to NOVA OS', optional: false, summary: 'Quick controller-first setup for your R36 Ultra handheld.' },
  { id: 'language', title: 'Language & Locale', optional: false, summary: 'Choose system display language and regional defaults.' },
  { id: 'wifi', title: 'Wi-Fi Network', optional: true, summary: 'Optional: connect to Wi-Fi for cover artwork and NTP time. Fully skippable offline.' },
  { id: 'datetime', title: 'Date & Time', optional: false, summary: 'Set clock manually or enable NTP when Wi-Fi is connected.' },
  { id: 'controller-test', title: 'Button Verification', optional: false, summary: 'Confirm D-Pad, A/B/X/Y, Start, Select, L1/L2, R1/R2, and Function button.' },
  { id: 'joystick-test', title: 'Analog Stick Calibration', optional: false, summary: 'Verify left and right analog stick ranges and deadzones.' },
  { id: 'audio-test', title: 'Audio Output Test', optional: false, summary: 'Confirm speaker and 3.5 mm headphone jack routing (ALSA SPK_HP).' },
  { id: 'led-test', title: 'LED Profile Test', optional: true, summary: 'Verify hardware LED channels (only enabled on verified sysfs LED hardware).' },
  { id: 'music-provider', title: 'Music Service Preference', optional: true, summary: 'Default to Local MPD offline playback or select one streaming integration.' },
  { id: 'environments', title: 'Arcade, Music & Desktop', optional: false, summary: 'Switch environments at any time without rebooting.' },
  { id: 'shortcuts', title: 'Global Shortcuts', optional: false, summary: 'Learn the Quick Menu, Volume, Brightness, and Environment Switch combos.' },
  { id: 'complete', title: 'Ready to Play', optional: false, summary: 'Setup complete. You can replay this wizard anytime from System Settings.' },
];

export interface OnboardingState {
  steps: OnboardingStepDef[];
  currentIndex: number;
  language: string;
  wifiSkipped: boolean;
  wifiSsid: string | null;
  musicProvider: 'local-only' | 'spotify' | 'youtube-music';
  completed: boolean;
}

export function createOnboardingState(options: { ledHardwareVerified: boolean }): OnboardingState {
  const steps = ALL_STEPS.filter((s) => (s.id === 'led-test' ? options.ledHardwareVerified : true));
  return {
    steps,
    currentIndex: 0,
    language: 'en_US',
    wifiSkipped: false,
    wifiSsid: null,
    musicProvider: 'local-only',
    completed: false,
  };
}

export function advanceOnboarding(state: OnboardingState): OnboardingState {
  const nextIndex = Math.min(state.steps.length - 1, state.currentIndex + 1);
  const completed = state.steps[nextIndex].id === 'complete';
  return { ...state, currentIndex: nextIndex, completed };
}

export function previousOnboarding(state: OnboardingState): OnboardingState {
  return { ...state, currentIndex: Math.max(0, state.currentIndex - 1) };
}

export function skipWifiAndAdvance(state: OnboardingState): OnboardingState {
  if (state.steps[state.currentIndex]?.id !== 'wifi') {
    return advanceOnboarding(state);
  }
  return advanceOnboarding({ ...state, wifiSkipped: true, wifiSsid: null });
}
