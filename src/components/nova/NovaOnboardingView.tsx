import { ChevronLeft, ChevronRight, ShieldCheck } from 'lucide-react';
import {
  advanceOnboarding,
  previousOnboarding,
  skipWifiAndAdvance,
  type OnboardingState,
} from '../../../onboarding/onboardingFlow';

interface NovaOnboardingViewProps {
  onboarding: OnboardingState;
  onChangeOnboarding: (updater: (prev: OnboardingState) => OnboardingState) => void;
  onFinishToArcade: () => void;
}

export function NovaOnboardingView({
  onboarding,
  onChangeOnboarding,
  onFinishToArcade,
}: NovaOnboardingViewProps) {
  const step = onboarding.steps[onboarding.currentIndex];

  return (
    <div className="flex-1 flex flex-col justify-between p-5 bg-[#07090D]">
      <div className="space-y-4">
        {/* Minimal Linear Step Indicator */}
        <div className="flex items-center gap-1.5">
          {onboarding.steps.map((s, idx) => (
            <div
              key={s.id}
              className={`h-1 flex-1 rounded-sm transition-colors ${
                idx <= onboarding.currentIndex ? 'bg-sky-400' : 'bg-white/10'
              }`}
            />
          ))}
        </div>

        <div>
          <p className="font-mono text-[10px] tracking-widest uppercase text-sky-400 tabular-nums">
            First-Boot Setup · Step {onboarding.currentIndex + 1} of {onboarding.steps.length}
          </p>
          <h2 className="mt-2 text-lg font-semibold tracking-tight text-white">
            {step.title}
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">
            {step.summary}
          </p>
        </div>

        <div className="rounded-md border border-white/[0.08] bg-[#0D1118] p-3.5 space-y-1.5 text-[11px] text-slate-400">
          <p className="inline-flex items-center gap-1.5 font-medium text-slate-200">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
            100% Offline-Capable &amp; Hardware-Safe
          </p>
          <p>
            Joystick LED test step is automatically hidden because <span className="font-mono text-slate-300">core/led/ledPolicy.ts</span>{' '}
            enforces Safe-Off until R36 Ultra GPIO sysfs nodes are verified on physical hardware.
          </p>
        </div>
      </div>

      <div className="pt-4 border-t border-white/[0.08] flex items-center justify-between gap-2">
        <button
          type="button"
          disabled={onboarding.currentIndex === 0}
          onClick={() => onChangeOnboarding((s) => previousOnboarding(s))}
          className="inline-flex items-center gap-1 rounded border border-white/12 px-3 py-1.5 text-xs text-slate-300 hover:border-white/25 disabled:opacity-35"
        >
          <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back
        </button>

        <div className="flex items-center gap-2">
          {step.id === 'wifi' && (
            <button
              type="button"
              onClick={() => onChangeOnboarding((s) => skipWifiAndAdvance(s))}
              className="rounded border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400/50"
            >
              Skip Offline
            </button>
          )}
          {onboarding.completed ? (
            <button
              type="button"
              onClick={onFinishToArcade}
              className="inline-flex items-center gap-1 rounded bg-sky-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-300"
            >
              Enter Arcade
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onChangeOnboarding((s) => advanceOnboarding(s))}
              className="inline-flex items-center gap-1 rounded bg-sky-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-300"
            >
              Continue
              <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
