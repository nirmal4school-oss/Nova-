import {
  Gamepad2,
  Music,
  Monitor,
  Settings,
  Wifi,
  Volume2,
  Sun,
  X,
  ShieldAlert,
  Palette,
} from 'lucide-react';
import type { NovaEnvironment } from '../../../core/navigation/navigationController';
import type { NovaThemeDefinition } from '../../../core/theme/themeEngine';

interface NovaQuickMenuProps {
  theme: NovaThemeDefinition;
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
  theme,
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
  const tokens = theme.tokens;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="NOVA Quick Menu"
      className="absolute inset-0 z-30 flex items-center justify-center p-5"
      style={{ backgroundColor: tokens.isLight ? 'rgba(15, 23, 42, 0.55)' : 'rgba(5, 7, 11, 0.9)' }}
    >
      <div
        className="w-full max-w-[380px] p-4 space-y-4"
        style={{
          backgroundColor: tokens.surfaceBg,
          color: tokens.textPrimary,
          border: `${tokens.borderWidthPx}px solid ${tokens.borderStrongColor}`,
          borderRadius: `${tokens.cardRadiusPx}px`,
          boxShadow: tokens.cardShadow,
        }}
      >
        <div
          className="flex items-center justify-between pb-2.5"
          style={{ borderBottom: `1px solid ${tokens.borderColor}` }}
        >
          <div>
            <p className="font-mono text-[10px] tracking-widest uppercase" style={{ color: tokens.accentHex }}>
              NOVA QUICK MENU · NON-REBOOT
            </p>
            <h3 className="text-sm font-semibold">System &amp; Environment Control</h3>
          </div>
          <button
            type="button"
            aria-label="Close Quick Menu"
            onClick={onClose}
            className="p-1"
            style={{
              border: `1px solid ${tokens.borderColor}`,
              borderRadius: `${tokens.buttonRadiusPx}px`,
              color: tokens.textSecondary,
            }}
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
            { id: 'settings' as const, label: 'Settings & Themes', icon: Settings },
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
                className="flex items-center gap-2 px-3 py-2 text-xs font-medium"
                style={{
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                  backgroundColor: active ? tokens.accentSoftBg : tokens.surfaceMutedBg,
                  color: active ? tokens.accentHex : tokens.textPrimary,
                  border: `${tokens.borderWidthPx}px solid ${
                    active ? tokens.borderStrongColor : tokens.borderColor
                  }`,
                }}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Simulated Hardware Sliders */}
        <div className="space-y-3 pt-3" style={{ borderTop: `1px solid ${tokens.borderColor}` }}>
          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1.5" style={{ color: tokens.textSecondary }}>
                <Sun className="h-3.5 w-3.5" style={{ color: tokens.accentHex }} aria-hidden="true" />
                Backlight (Simulated)
              </span>
              <span className="font-mono tabular-nums" style={{ color: tokens.textPrimary }}>
                {brightnessPercent}%
              </span>
            </div>
            <input
              type="range"
              aria-label="Quick Menu simulated brightness"
              min={15}
              max={100}
              value={brightnessPercent}
              onChange={(e) => onChangeBrightness(Number(e.target.value))}
              className="w-full h-1.5"
              style={{ accentColor: tokens.accentHex }}
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="inline-flex items-center gap-1.5" style={{ color: tokens.textSecondary }}>
                <Volume2 className="h-3.5 w-3.5" style={{ color: tokens.accentHex }} aria-hidden="true" />
                ALSA Volume (Simulated)
              </span>
              <span className="font-mono tabular-nums" style={{ color: tokens.textPrimary }}>
                {volumePercent}%
              </span>
            </div>
            <input
              type="range"
              aria-label="Quick Menu simulated volume"
              min={0}
              max={100}
              value={volumePercent}
              onChange={(e) => onChangeVolume(Number(e.target.value))}
              className="w-full h-1.5"
              style={{ accentColor: tokens.accentHex }}
            />
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="inline-flex items-center gap-1.5 text-[11px]" style={{ color: tokens.textSecondary }}>
              <Wifi className="h-3.5 w-3.5" style={{ color: tokens.accentHex }} aria-hidden="true" />
              Wi-Fi Radio (Simulated)
            </span>
            <button
              type="button"
              onClick={onToggleWifi}
              className="px-2.5 py-0.5 font-mono text-[10px] font-semibold"
              style={{
                borderRadius: `${tokens.buttonRadiusPx}px`,
                backgroundColor: wifiEnabled ? tokens.accentHex : tokens.surfaceMutedBg,
                color: wifiEnabled ? tokens.accentTextHex : tokens.textMuted,
                border: `1px solid ${tokens.borderColor}`,
              }}
            >
              {wifiEnabled ? 'ENABLED' : 'OFFLINE'}
            </button>
          </div>
        </div>

        <div
          className="px-3 py-2 flex items-center justify-between gap-2 text-[10px]"
          style={{
            backgroundColor: tokens.surfaceMutedBg,
            border: `1px solid ${tokens.borderColor}`,
            borderRadius: `${tokens.buttonRadiusPx}px`,
            color: tokens.textMuted,
          }}
        >
          <span className="inline-flex items-center gap-1.5">
            <ShieldAlert className="h-3.5 w-3.5 text-amber-400 shrink-0" aria-hidden="true" />
            LEDs: <strong className="font-mono text-rose-400">{ledEnabled ? 'ON' : 'SAFE-OFF'}</strong>
          </span>
          <span className="inline-flex items-center gap-1 font-mono" style={{ color: tokens.accentHex }}>
            <Palette className="h-3 w-3" aria-hidden="true" />
            {theme.name}
          </span>
        </div>
      </div>
    </div>
  );
}
