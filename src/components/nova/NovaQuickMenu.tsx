import { Gamepad2, Music, Monitor, Sparkles, Wifi, Volume2, Sun, X, ShieldAlert } from 'lucide-react';
import type { NovaEnvironment } from '../../../core/navigation/navigationController';

interface NovaQuickMenuProps {
  activeEnv: NovaEnvironment | 'onboarding';
  wifiEnabled: boolean;
  volumePercent: number;
  brightnessPercent: number;
  ledEnabled: boolean;
  onSwitchEnv: (target: NovaEnvironment | 'onboarding') => void;
  onToggleWifi: () => void;
  onChangeVolume: (val: number) => void;
  onChangeBrightness: (val: number) => void;
  onClose: () => void;
}

export function NovaQuickMenu({
  activeEnv,
  wifiEnabled,
  volumePercent,
  brightnessPercent,
  ledEnabled,
  onSwitchEnv,
  onToggleWifi,
  onChangeVolume,
  onChangeBrightness,
  onClose,
}: NovaQuickMenuProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="NOVA Quick Menu"
      className="absolute inset-0 z-30 bg-[#05070B]/92 flex items-center justify-center p-5"
    >
      <div className="w-full max-w-[380px] rounded-lg border border-white/15 bg-[#0D1118] p-4 space-y-4">
        <div className="flex items-center justify-between border-b border-white/[0.08] pb-2.5">
          <div>
            <p className="font-mono text-[10px] tracking-widest uppercase text-sky-400">
              NOVA QUICK MENU · NON-REBOOT
            </p>
            <h3 className="text-sm font-semibold text-white">System &amp; Environment Control</h3>
          </div>
          <button
            type="button"
            aria-label="Close Quick Menu"
            onClick={onClose}
            className="rounded border border-white/10 p-1 text-slate-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Non-Reboot Environment Switcher */}
        <div className="grid grid-cols-2 gap-2">
          {[
            { id: 'arcade' as const, label: 'Arcade', icon: Gamepad2 },
            { id: 'music' as const, label: 'Music', icon: Music },
            { id: 'desktop' as const, label: 'Desktop', icon: Monitor },
            { id: 'onboarding' as const, label: 'First Boot', icon: Sparkles },
          ].map((item) => {
            const Icon = item.icon;
            const active = activeEnv === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onSwitchEnv(item.id);
                  onClose();
                }}
                className={`flex items-center gap-2 rounded border px-3 py-2 text-xs font-medium transition-colors ${
                  active
                    ? 'border-sky-400 bg-sky-400/15 text-sky-300'
                    : 'border-white/[0.08] bg-[#111620] text-slate-200 hover:border-white/25'
                }`}
              >
                <Icon className="h-3.5 w-3.5" aria-hidden="true" />
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Simulated Hardware Sliders */}
        <div className="space-y-3 border-t border-white/[0.08] pt-3">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <Sun className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                Backlight (Simulated)
              </span>
              <span className="font-mono text-slate-300 tabular-nums">{brightnessPercent}%</span>
            </div>
            <input
              type="range"
              aria-label="Quick Menu simulated brightness"
              min={15}
              max={100}
              value={brightnessPercent}
              onChange={(e) => onChangeBrightness(Number(e.target.value))}
              className="w-full h-1.5 accent-sky-400"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1.5 text-slate-300">
                <Volume2 className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                ALSA Volume (Simulated)
              </span>
              <span className="font-mono text-slate-300 tabular-nums">{volumePercent}%</span>
            </div>
            <input
              type="range"
              aria-label="Quick Menu simulated volume"
              min={0}
              max={100}
              value={volumePercent}
              onChange={(e) => onChangeVolume(Number(e.target.value))}
              className="w-full h-1.5 accent-sky-400"
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-300">
              <Wifi className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              Wi-Fi Radio (Simulated)
            </span>
            <button
              type="button"
              onClick={onToggleWifi}
              className={`rounded px-2.5 py-0.5 font-mono text-[10px] font-semibold ${
                wifiEnabled ? 'bg-sky-400 text-slate-950' : 'border border-white/15 text-slate-400'
              }`}
            >
              {wifiEnabled ? 'ENABLED' : 'OFFLINE'}
            </button>
          </div>
        </div>

        <div className="rounded border border-white/[0.06] bg-[#07090D] px-3 py-2 flex items-center gap-2 text-[10px] text-slate-400">
          <ShieldAlert className="h-3.5 w-3.5 text-amber-400 shrink-0" aria-hidden="true" />
          <span>
            Joystick LEDs: <span className="font-mono text-rose-400">{ledEnabled ? 'ON' : 'SAFE-OFF'}</span> · Press <kbd className="font-mono text-slate-200">Esc</kbd> to resume.
          </span>
        </div>
      </div>
    </div>
  );
}
