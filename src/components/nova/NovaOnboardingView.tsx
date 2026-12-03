import { useCallback, useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, CheckCircle2, Gamepad2, Disc3, Sparkles, Save } from 'lucide-react';
import type { NovaThemeDefinition } from '../../../core/theme/themeEngine';
import type { OnboardingState } from '../../../onboarding/onboardingFlow';

interface NovaOnboardingViewProps {
  theme: NovaThemeDefinition;
  animationsDisabled?: boolean;
  onboarding: OnboardingState;
  onChangeOnboarding: (updater: (prev: OnboardingState) => OnboardingState) => void;
  onFinishToMusic: () => void;
}

const TEST_BUTTONS = [
  'L1',
  'L2',
  'R2',
  'R1',
  'UP',
  'DOWN',
  'LEFT',
  'RIGHT',
  'A',
  'B',
  'X',
  'Y',
  'SELECT',
  'FN',
  'START',
] as const;

type TestButtonId = (typeof TEST_BUTTONS)[number];

const KEY_TO_TEST_BTN: Record<string, TestButtonId> = {
  ArrowUp: 'UP',
  ArrowDown: 'DOWN',
  ArrowLeft: 'LEFT',
  ArrowRight: 'RIGHT',
  Enter: 'A',
  ' ': 'A',
  Escape: 'B',
  Backspace: 'B',
  x: 'X',
  X: 'X',
  y: 'Y',
  Y: 'Y',
  q: 'L1',
  Q: 'L1',
  '[': 'L1',
  e: 'R1',
  E: 'R1',
  ']': 'R1',
  '-': 'L2',
  '=': 'R2',
  m: 'FN',
  M: 'FN',
  Tab: 'SELECT',
  F1: 'START',
};

const TUTORIAL_STEPS = [
  {
    id: 'welcome',
    badge: 'Step 1 of 4 · AMOLED 720×720',
    title: 'Welcome to NOVA OS v1.0.0',
    body: 'Pure-black #000000 handheld shell built for the R36 Ultra (RK3326, 1 GB RAM) with dynamic 60/12 FPS power throttling.',
  },
  {
    id: 'switching',
    badge: 'Step 2 of 4 · Zero-Reboot Switching',
    title: 'Instant L1 / R1 Mode Switching',
    body: 'Cycle effortlessly across MUSIC, ARCADE (EmulationStation), DESKTOP (Xorg + Openbox), and SETTINGS with one shoulder press.',
  },
  {
    id: 'music',
    badge: 'Step 3 of 4 · Retro iPod Audio Hub',
    title: 'Local MPD + Streaming Click-Wheel',
    body: 'Play FLAC/MP3 from /roms/music via MPD, cast Spotify Connect (librespot), or tune Web Radio. Press X for Source, L2/R2 for Volume.',
  },
  {
    id: 'controls',
    badge: 'Step 4 of 4 · Hardware Mapping',
    title: 'Interactive Test Controls',
    body: 'Press physical gamepad/keyboard buttons or click the diagram below to verify every R36 Ultra control live.',
  },
] as const;

export function NovaOnboardingView({
  theme,
  animationsDisabled = false,
  onFinishToMusic,
}: NovaOnboardingViewProps) {
  const tokens = theme.tokens;
  const [stepIndex, setStepIndex] = useState(0);
  const [tested, setTested] = useState<Set<TestButtonId>>(() => new Set());
  const [liveBtn, setLiveBtn] = useState<TestButtonId | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);

  const registerPress = useCallback((btn: TestButtonId) => {
    setLiveBtn(btn);
    setTested((prev) => {
      const next = new Set(prev);
      next.add(btn);
      return next;
    });
    window.setTimeout(() => {
      setLiveBtn((cur) => (cur === btn ? null : cur));
    }, 260);
  }, []);

  useEffect(() => {
    if (stepIndex !== 3) return;
    const onKey = (e: KeyboardEvent) => {
      const mapped = KEY_TO_TEST_BTN[e.key];
      if (mapped) {
        e.preventDefault();
        registerPress(mapped);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [stepIndex, registerPress]);

  const current = TUTORIAL_STEPS[stepIndex];

  return (
    <div
      className="flex-1 flex flex-col justify-between p-4 min-h-0 overflow-hidden"
      style={{ backgroundColor: tokens.viewportBg, color: tokens.textPrimary }}
    >
      {/* Top 4-Segment Progress Bar */}
      <div className="space-y-3">
        <div className="flex items-center gap-1.5">
          {TUTORIAL_STEPS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              aria-label={`Jump to tutorial step ${idx + 1}: ${s.title}`}
              onClick={() => setStepIndex(idx)}
              className="h-1.5 flex-1 rounded-full transition-colors"
              style={{
                backgroundColor: idx <= stepIndex ? tokens.accentHex : tokens.borderColor,
              }}
            />
          ))}
        </div>

        <div className="text-center">
          <p className="font-mono text-[10px] uppercase tracking-widest" style={{ color: tokens.accentHex }}>
            {current.badge}
          </p>
          <h2 className="mt-1 text-base font-bold tracking-tight">{current.title}</h2>
          <p className="mt-1 text-[11px] leading-relaxed max-w-[440px] mx-auto" style={{ color: tokens.textSecondary }}>
            {current.body}
          </p>
        </div>
      </div>

      {/* Center Animated Hero / Interactive Test Controls */}
      <div className="my-auto flex flex-col items-center justify-center py-2">
        {stepIndex === 0 && (
          <div className="relative h-36 w-36 flex items-center justify-center">
            <span
              className={`absolute inset-0 rounded-full border-2 border-dashed ${
                animationsDisabled ? '' : 'animate-spin'
              }`}
              style={{ borderColor: tokens.accentHex, animationDuration: '12s' }}
            />
            <span
              className="absolute inset-4 rounded-full border"
              style={{ borderColor: tokens.accentSecondaryHex }}
            />
            <div className="text-center">
              <Sparkles className="h-6 w-6 mx-auto mb-1" style={{ color: tokens.accentHex }} aria-hidden="true" />
              <p className="font-mono text-sm font-bold tracking-widest">NOVA OS</p>
              <p className="font-mono text-[9px]" style={{ color: tokens.textMuted }}>
                R36 ULTRA · 60/12 FPS
              </p>
            </div>
          </div>
        )}

        {stepIndex === 1 && (
          <div className="w-full max-w-[380px] space-y-3">
            <div className="flex items-center justify-center gap-6">
              <span
                className="px-4 py-2 rounded-lg font-mono text-xs font-bold"
                style={{
                  backgroundColor: tokens.accentSoftBg,
                  color: tokens.accentHex,
                  border: `1.5px solid ${tokens.accentHex}`,
                }}
              >
                L1
              </span>
              <span className="font-mono text-xs" style={{ color: tokens.textMuted }}>
                ⇄
              </span>
              <span
                className="px-4 py-2 rounded-lg font-mono text-xs font-bold"
                style={{
                  backgroundColor: tokens.accentSoftBg,
                  color: tokens.accentHex,
                  border: `1.5px solid ${tokens.accentHex}`,
                }}
              >
                R1
              </span>
            </div>
            <div className="grid grid-cols-4 gap-1.5 text-center font-mono text-[10px]">
              {['MUSIC', 'ARCADE', 'DESKTOP', 'SETTINGS'].map((env, i) => (
                <div
                  key={env}
                  className="py-2 rounded-md font-semibold"
                  style={{
                    backgroundColor: i === 0 ? tokens.accentHex : tokens.surfaceBg,
                    color: i === 0 ? tokens.accentTextHex : tokens.textSecondary,
                    border: `1px solid ${i === 0 ? tokens.accentHex : tokens.borderColor}`,
                  }}
                >
                  {env}
                </div>
              ))}
            </div>
          </div>
        )}

        {stepIndex === 2 && (
          <div className="flex flex-col items-center gap-2">
            <div
              className="h-28 w-28 rounded-full flex items-center justify-center relative"
              style={{
                backgroundColor: tokens.surfaceElevatedBg,
                border: `2px solid ${tokens.accentHex}`,
              }}
            >
              <Disc3
                className={`h-8 w-8 ${animationsDisabled ? '' : 'animate-spin'}`}
                style={{ color: tokens.accentHex, animationDuration: '5s' }}
                aria-hidden="true"
              />
            </div>
            <p className="font-mono text-[10px]" style={{ color: tokens.textMuted }}>
              /roms/music (MPD) · librespot · Web Radio · L2/R2 ALSA Vol
            </p>
          </div>
        )}

        {stepIndex === 3 && (
          <div className="w-full max-w-[440px] space-y-2.5">
            <div className="flex items-center justify-between font-mono text-[10px]">
              <span className="inline-flex items-center gap-1" style={{ color: tokens.accentHex }}>
                <Gamepad2 className="h-3.5 w-3.5" aria-hidden="true" />
                Live R36 Ultra Input Verifier
              </span>
              <span className="tabular-nums" style={{ color: tokens.textSecondary }}>
                {tested.size} / {TEST_BUTTONS.length} verified
              </span>
            </div>

            <div
              className="grid grid-cols-5 gap-1.5 p-2.5"
              style={{
                backgroundColor: tokens.surfaceBg,
                border: `1px solid ${tokens.borderColor}`,
                borderRadius: `${tokens.cardRadiusPx}px`,
              }}
            >
              {TEST_BUTTONS.map((btn) => {
                const isLive = liveBtn === btn;
                const isDone = tested.has(btn);
                return (
                  <button
                    key={btn}
                    type="button"
                    onClick={() => registerPress(btn)}
                    className="py-1.5 font-mono text-[10px] font-bold transition-transform active:scale-95"
                    style={{
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                      backgroundColor: isLive
                        ? tokens.accentHex
                        : isDone
                          ? tokens.accentSoftBg
                          : tokens.surfaceElevatedBg,
                      color: isLive
                        ? tokens.accentTextHex
                        : isDone
                          ? tokens.accentHex
                          : tokens.textSecondary,
                      border: `1px solid ${isLive || isDone ? tokens.accentHex : tokens.borderColor}`,
                    }}
                  >
                    {btn}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setSavedNotice('Saved overrides to /var/lib/nova/input_map.json (simulated)')}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-mono font-semibold"
                style={{
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                  backgroundColor: tokens.surfaceBg,
                  color: tokens.textPrimary,
                  border: `1px solid ${tokens.borderColor}`,
                }}
              >
                <Save className="h-3 w-3" aria-hidden="true" />
                Save input_map.json
              </button>
              {savedNotice && (
                <span className="font-mono text-[9px] truncate" style={{ color: tokens.accentHex }}>
                  {savedNotice}
                </span>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Footer Navigation Buttons */}
      <div
        className="pt-3 flex items-center justify-between gap-2"
        style={{ borderTop: `1px solid ${tokens.borderColor}` }}
      >
        <button
          type="button"
          disabled={stepIndex === 0}
          onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
          className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium disabled:opacity-35"
          style={{
            borderRadius: `${tokens.buttonRadiusPx}px`,
            backgroundColor: tokens.surfaceBg,
            color: tokens.textSecondary,
            border: `1px solid ${tokens.borderColor}`,
          }}
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back
        </button>

        {stepIndex < TUTORIAL_STEPS.length - 1 ? (
          <button
            type="button"
            onClick={() => setStepIndex((i) => Math.min(TUTORIAL_STEPS.length - 1, i + 1))}
            className="inline-flex items-center gap-1 px-4 py-1.5 text-xs font-semibold"
            style={{
              borderRadius: `${tokens.buttonRadiusPx}px`,
              backgroundColor: tokens.accentHex,
              color: tokens.accentTextHex,
            }}
          >
            Next Step
            <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onFinishToMusic}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold"
            style={{
              borderRadius: `${tokens.buttonRadiusPx}px`,
              backgroundColor: tokens.accentHex,
              color: tokens.accentTextHex,
            }}
          >
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Enter NOVA Music
          </button>
        )}
      </div>
    </div>
  );
}
