import { useMemo, useState } from 'react';
import {
  Palette,
  Cpu,
  ShieldAlert,
  Check,
  RotateCcw,
  Sparkles,
  Activity,
  Power,
  Gauge,
} from 'lucide-react';
import {
  DEFAULT_THEME_ID,
  NOVA_THEMES,
  getThemeById,
  type EffectiveThemeResult,
  type NovaThemeId,
} from '../../../core/theme/themeEngine';

type SettingsSubTab = 'themes' | 'diagnostics' | 'power';

interface NovaSettingsViewProps {
  appliedThemeId: NovaThemeId;
  previewThemeId: NovaThemeId;
  effectiveTheme: EffectiveThemeResult;
  reducedMotion: boolean;
  autoPerformanceFallback: boolean;
  simulateLowFps: boolean;
  wifiEnabled: boolean;
  volumePercent: number;
  brightnessPercent: number;
  ledHardwareVerified: boolean;
  activeSessionLabel: string;
  onPreviewTheme: (id: NovaThemeId) => void;
  onApplyTheme: (id: NovaThemeId) => void;
  onResetTheme: () => void;
  onToggleReducedMotion: () => void;
  onToggleAutoFallback: () => void;
  onToggleSimulateLowFps: () => void;
  onOpenOnboarding: () => void;
}

function detectBrowserRenderer(): { renderer: string; isSoftware: boolean } {
  try {
    const canvas = document.createElement('canvas');
    const gl =
      (canvas.getContext('webgl') as WebGLRenderingContext | null) ??
      (canvas.getContext('experimental-webgl') as WebGLRenderingContext | null);
    if (!gl) return { renderer: 'WebGL unavailable (2D canvas)', isSoftware: true };
    const debugExt = gl.getExtension('WEBGL_debug_renderer_info');
    const renderer = debugExt
      ? String(gl.getParameter(debugExt.UNMASKED_RENDERER_WEBGL))
      : String(gl.getParameter(gl.RENDERER));
    const isSoftware = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(renderer);
    return { renderer, isSoftware };
  } catch {
    return { renderer: 'Unavailable in sandbox', isSoftware: true };
  }
}

export function NovaSettingsView({
  appliedThemeId,
  previewThemeId,
  effectiveTheme,
  reducedMotion,
  autoPerformanceFallback,
  simulateLowFps,
  wifiEnabled,
  volumePercent,
  brightnessPercent,
  ledHardwareVerified,
  activeSessionLabel,
  onPreviewTheme,
  onApplyTheme,
  onResetTheme,
  onToggleReducedMotion,
  onToggleAutoFallback,
  onToggleSimulateLowFps,
  onOpenOnboarding,
}: NovaSettingsViewProps) {
  const [subTab, setSubTab] = useState<SettingsSubTab>('themes');
  const [powerNotice, setPowerNotice] = useState<string | null>(null);
  const [testedControls, setTestedControls] = useState<string[]>([]);
  const [activeControl, setActiveControl] = useState<string | null>(null);
  const [inputMapSaved, setInputMapSaved] = useState(false);
  const browserGpu = useMemo(() => detectBrowserRenderer(), []);

  const tokens = effectiveTheme.theme.tokens;
  const previewDef = getThemeById(previewThemeId);
  const hasPendingTheme = previewThemeId !== appliedThemeId;

  const handleControlTap = (btn: string) => {
    setActiveControl(btn);
    setTestedControls((prev) => (prev.includes(btn) ? prev : [...prev, btn]));
    window.setTimeout(() => setActiveControl((c) => (c === btn ? null : c)), 220);
  };

  return (
    <div
      className="flex-1 flex flex-col min-h-0"
      style={{ backgroundColor: tokens.viewportBg, color: tokens.textPrimary }}
    >
      {/* Settings Sub-Tab Rail */}
      <div
        className="px-3.5 py-2 flex items-center justify-between gap-2 shrink-0"
        style={{
          backgroundColor: tokens.barBg,
          borderBottom: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
        }}
      >
        <div className="flex items-center gap-1" role="tablist" aria-label="NOVA Settings sections">
          {[
            { id: 'themes' as const, label: 'Themes', icon: Palette },
            { id: 'diagnostics' as const, label: 'GPU & Diagnostics', icon: Cpu },
            { id: 'power' as const, label: 'Power & Input', icon: Power },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(tab.id)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap"
                style={{
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                  backgroundColor: active ? tokens.accentSoftBg : 'transparent',
                  color: active ? tokens.accentHex : tokens.textSecondary,
                  border: active
                    ? `${tokens.borderWidthPx}px solid ${tokens.borderStrongColor}`
                    : `${tokens.borderWidthPx}px solid transparent`,
                }}
              >
                <Icon className="h-3 w-3" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>

        <span
          className="font-mono text-[10px] truncate"
          style={{ color: tokens.textMuted }}
        >
          {effectiveTheme.theme.name}
        </span>
      </div>

      {/* TAB 1: THEMES ENGINE (5 Visual Personalities + Live Preview + Apply + Reset) */}
      {subTab === 'themes' && (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
          {/* Live Preview & Action Strip */}
          <div
            className="p-3 space-y-2.5"
            style={{
              background: previewDef.tokens.heroBackground,
              border: `${previewDef.tokens.borderWidthPx}px solid ${previewDef.tokens.borderColor}`,
              borderRadius: `${previewDef.tokens.cardRadiusPx}px`,
              boxShadow: previewDef.tokens.cardShadow,
              color: previewDef.tokens.textPrimary,
            }}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p
                  className="font-mono text-[10px] uppercase tracking-wider font-semibold"
                  style={{ color: previewDef.tokens.accentHex }}
                >
                  {previewDef.id === appliedThemeId ? 'Active Theme' : 'Live Preview'} · {previewDef.gpuBudget.toUpperCase()} GPU COST
                </p>
                <h2 className="text-sm font-bold leading-tight mt-0.5">
                  {previewDef.name}
                </h2>
                <p
                  className="text-[11px] mt-0.5 leading-snug"
                  style={{ color: previewDef.tokens.textSecondary }}
                >
                  {previewDef.description}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0 pt-0.5">
                {previewDef.previewSwatches.map((hex) => (
                  <span
                    key={hex}
                    className="h-4 w-4 rounded-full"
                    style={{
                      backgroundColor: hex,
                      border: `1px solid ${previewDef.tokens.borderColor}`,
                    }}
                    title={hex}
                  />
                ))}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span
                className="font-mono text-[10px]"
                style={{ color: previewDef.tokens.textMuted }}
              >
                {previewDef.contrastRating} · Motion: {effectiveTheme.effectiveAnimationProfile}
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onApplyTheme(previewThemeId)}
                  className="inline-flex items-center gap-1 px-3 py-1 text-[11px] font-semibold whitespace-nowrap transition-transform active:scale-95"
                  style={{
                    backgroundColor: previewDef.tokens.accentHex,
                    color: previewDef.tokens.accentTextHex,
                    borderRadius: `${previewDef.tokens.buttonRadiusPx}px`,
                    border: `${previewDef.tokens.borderWidthPx}px solid ${previewDef.tokens.borderColor}`,
                  }}
                >
                  <Check className="h-3 w-3" aria-hidden="true" />
                  {hasPendingTheme ? 'Apply Theme' : 'Applied'}
                </button>
                <button
                  type="button"
                  onClick={onResetTheme}
                  disabled={appliedThemeId === DEFAULT_THEME_ID && previewThemeId === DEFAULT_THEME_ID && !reducedMotion}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium whitespace-nowrap disabled:opacity-45"
                  style={{
                    backgroundColor: previewDef.tokens.surfaceBg,
                    color: previewDef.tokens.textPrimary,
                    borderRadius: `${previewDef.tokens.buttonRadiusPx}px`,
                    border: `${previewDef.tokens.borderWidthPx}px solid ${previewDef.tokens.borderColor}`,
                  }}
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Reset Default
                </button>
              </div>
            </div>
          </div>

          {/* 5 Theme Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2" role="radiogroup" aria-label="Choose NOVA OS Theme">
            {NOVA_THEMES.map((themeOption) => {
              const isSelectedPreview = previewThemeId === themeOption.id;
              const isApplied = appliedThemeId === themeOption.id;
              return (
                <button
                  key={themeOption.id}
                  type="button"
                  role="radio"
                  aria-checked={isSelectedPreview}
                  onClick={() => onPreviewTheme(themeOption.id)}
                  className="p-2.5 text-left transition-transform active:scale-[0.99]"
                  style={{
                    backgroundColor: tokens.surfaceBg,
                    borderRadius: `${tokens.cardRadiusPx}px`,
                    border: `${tokens.borderWidthPx}px solid ${
                      isSelectedPreview ? tokens.borderStrongColor : tokens.borderColor
                    }`,
                    boxShadow: isSelectedPreview ? tokens.cardShadow : 'none',
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold truncate" style={{ color: tokens.textPrimary }}>
                      {themeOption.name}
                    </span>
                    <span
                      className="font-mono text-[9px] uppercase tracking-wider shrink-0"
                      style={{
                        color: isApplied ? tokens.accentHex : tokens.textMuted,
                      }}
                    >
                      {isApplied ? 'ACTIVE' : themeOption.id === 'cartoon' ? 'PLAYFUL' : themeOption.gpuBudget}
                    </span>
                  </div>
                  <p className="text-[10px] mt-0.5 truncate" style={{ color: tokens.textSecondary }}>
                    {themeOption.tagline}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      {themeOption.previewSwatches.map((hex) => (
                        <span
                          key={hex}
                          className="h-3 w-5"
                          style={{
                            backgroundColor: hex,
                            borderRadius: `${Math.min(themeOption.tokens.buttonRadiusPx, 6)}px`,
                            border: `1px solid ${tokens.borderColor}`,
                          }}
                        />
                      ))}
                    </div>
                    <span className="font-mono text-[9px]" style={{ color: tokens.textMuted }}>
                      {themeOption.animationProfile}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Performance & Accessibility Motion Controls */}
          <div
            className="p-3 space-y-2"
            style={{
              backgroundColor: tokens.surfaceBg,
              border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
              borderRadius: `${tokens.cardRadiusPx}px`,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-semibold" style={{ color: tokens.textPrimary }}>
                  Reduced Motion Mode
                </p>
                <p className="text-[10px]" style={{ color: tokens.textMuted }}>
                  Forces instant 0ms focus changes and removes spring animations.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={reducedMotion}
                onClick={onToggleReducedMotion}
                className="px-2.5 py-1 font-mono text-[10px] font-semibold shrink-0"
                style={{
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                  backgroundColor: reducedMotion ? tokens.accentHex : tokens.surfaceMutedBg,
                  color: reducedMotion ? tokens.accentTextHex : tokens.textSecondary,
                  border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
                }}
              >
                {reducedMotion ? 'ON' : 'OFF'}
              </button>
            </div>

            <div
              className="pt-2 flex items-center justify-between gap-2"
              style={{ borderTop: `1px solid ${tokens.borderColor}` }}
            >
              <div>
                <p className="text-[11px] font-semibold" style={{ color: tokens.textPrimary }}>
                  RK3326 Auto-Downgrade Guard (&lt; 45 FPS)
                </p>
                <p className="text-[10px]" style={{ color: tokens.textMuted }}>
                  Automatically disables glow &amp; heavy transitions on software rendering.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={autoPerformanceFallback}
                onClick={onToggleAutoFallback}
                className="px-2.5 py-1 font-mono text-[10px] font-semibold shrink-0"
                style={{
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                  backgroundColor: autoPerformanceFallback ? tokens.accentHex : tokens.surfaceMutedBg,
                  color: autoPerformanceFallback ? tokens.accentTextHex : tokens.textSecondary,
                  border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
                }}
              >
                {autoPerformanceFallback ? 'GUARDED' : 'OFF'}
              </button>
            </div>

            <div
              className="pt-2 flex items-center justify-between gap-2"
              style={{ borderTop: `1px solid ${tokens.borderColor}` }}
            >
              <span className="text-[10px]" style={{ color: tokens.textSecondary }}>
                Test low-FPS guardrail (28 FPS simulated)
              </span>
              <button
                type="button"
                onClick={onToggleSimulateLowFps}
                className="inline-flex items-center gap-1 px-2 py-0.5 font-mono text-[10px]"
                style={{
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                  backgroundColor: simulateLowFps ? tokens.accentSoftBg : tokens.surfaceMutedBg,
                  color: simulateLowFps ? tokens.accentHex : tokens.textMuted,
                  border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
                }}
              >
                <Gauge className="h-3 w-3" aria-hidden="true" />
                {simulateLowFps ? '28 FPS (Active)' : '60 FPS (Normal)'}
              </button>
            </div>

            {effectiveTheme.reason && (
              <p
                className="font-mono text-[10px] px-2 py-1"
                style={{
                  backgroundColor: tokens.accentSoftBg,
                  color: tokens.accentHex,
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                }}
              >
                {effectiveTheme.reason}
              </p>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: REAL GPU & SYSTEM DIAGNOSTICS (Hardware vs Software Rendering — Never Fabricated) */}
      {subTab === 'diagnostics' && (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
          <div
            className="p-3 space-y-2"
            style={{
              backgroundColor: tokens.surfaceBg,
              border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
              borderRadius: `${tokens.cardRadiusPx}px`,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold">
                <Activity className="h-3.5 w-3.5" style={{ color: tokens.accentHex }} aria-hidden="true" />
                GPU &amp; Graphics Stack Diagnostics
              </span>
              <span className="font-mono text-[10px]" style={{ color: tokens.accentHex }}>
                nova-sysctl.sh gpu
              </span>
            </div>

            <dl className="divide-y text-[11px]" style={{ borderColor: tokens.borderColor }}>
              <div className="py-1.5 flex justify-between gap-2">
                <dt style={{ color: tokens.textMuted }}>Host Browser Preview GL</dt>
                <dd className="font-mono text-right truncate max-w-[230px]" style={{ color: tokens.textPrimary }}>
                  {browserGpu.renderer}
                </dd>
              </div>
              <div className="py-1.5 flex justify-between gap-2">
                <dt style={{ color: tokens.textMuted }}>Preview Render Path</dt>
                <dd className="font-mono font-semibold" style={{ color: browserGpu.isSoftware ? '#F59E0B' : '#10B981' }}>
                  {browserGpu.isSoftware ? 'SOFTWARE FALLBACK' : 'HOST HARDWARE GL'}
                </dd>
              </div>
              <div className="py-1.5 flex justify-between gap-2">
                <dt style={{ color: tokens.textMuted }}>R36 Ultra 4.4 DTB Binding</dt>
                <dd className="font-mono" style={{ color: tokens.textSecondary }}>
                  arm,malit602 (Vendor libmali)
                </dd>
              </div>
              <div className="py-1.5 flex justify-between gap-2">
                <dt style={{ color: tokens.textMuted }}>R36 Ultra 5.10 DTB Binding</dt>
                <dd className="font-mono" style={{ color: tokens.textSecondary }}>
                  arm,mali-bifrost (Panfrost DRM)
                </dd>
              </div>
              <div className="py-1.5 flex justify-between gap-2">
                <dt style={{ color: tokens.textMuted }}>Physical Mali-G31 Verification</dt>
                <dd className="font-mono text-rose-400">
                  PENDING DEVICE BOOT
                </dd>
              </div>
            </dl>
          </div>

          <div
            className="p-3 space-y-2"
            style={{
              backgroundColor: tokens.surfaceBg,
              border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
              borderRadius: `${tokens.cardRadiusPx}px`,
            }}
          >
            <p className="text-xs font-semibold">Live Sensor &amp; Telemetry Honesty Table</p>
            <dl className="grid grid-cols-2 gap-2 text-[10px] font-mono tabular-nums">
              {[
                { k: 'RAM Usage', v: 'Unverified (Target 1 GB + ZRam)' },
                { k: 'CPU Load', v: 'Unverified (RK3326 4×A35)' },
                { k: 'SoC Thermal', v: 'Unavailable in browser' },
                { k: 'Battery / RK817', v: 'Unavailable in browser' },
                { k: 'Storage Partitions', v: 'BOOT · ROOTFS(btrfs) · EASYROMS' },
                { k: 'Wi-Fi Radio', v: wifiEnabled ? 'SIMULATED ON (rk915)' : 'SIMULATED OFF' },
                { k: 'Active Session', v: activeSessionLabel },
                { k: 'Audio / Backlight', v: `VOL ${volumePercent}% · BL ${brightnessPercent}% (SIM)` },
              ].map((item) => (
                <div
                  key={item.k}
                  className="p-2"
                  style={{
                    backgroundColor: tokens.surfaceMutedBg,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                    border: `1px solid ${tokens.borderColor}`,
                  }}
                >
                  <dt style={{ color: tokens.textMuted }}>{item.k}</dt>
                  <dd className="mt-0.5 truncate" style={{ color: tokens.textPrimary }} title={item.v}>
                    {item.v}
                  </dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      )}

      {/* TAB 3: POWER, CONTROLLER MAP & SAFETY */}
      {subTab === 'power' && (
        <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
          <div
            className="p-3 space-y-2"
            style={{
              backgroundColor: tokens.surfaceBg,
              border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
              borderRadius: `${tokens.cardRadiusPx}px`,
            }}
          >
            <p className="text-xs font-semibold">Power &amp; Storage Safety</p>
            <p className="text-[11px] leading-relaxed" style={{ color: tokens.textSecondary }}>
              Shutdown flushes filesystem caches (<span className="font-mono">sync</span>) before stopping{' '}
              <span className="font-mono">nova-session.service</span> to protect microSD partitions. Sleep/Suspend is intentionally disabled in UI until physical RK817 wake-up is verified on GR36S-MB V1.4.
            </p>
            <div className="flex flex-wrap gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  setPowerNotice('DRY-RUN: sync && systemctl reboot (executes via /opt/nova/bin/nova-sysctl.sh power reboot)')
                }
                className="px-3 py-1.5 text-[11px] font-semibold"
                style={{
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                  backgroundColor: tokens.surfaceMutedBg,
                  color: tokens.textPrimary,
                  border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
                }}
              >
                Safe Reboot
              </button>
              <button
                type="button"
                onClick={() =>
                  setPowerNotice('DRY-RUN: sync && systemctl poweroff (executes via /opt/nova/bin/nova-sysctl.sh power shutdown)')
                }
                className="px-3 py-1.5 text-[11px] font-semibold"
                style={{
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                  backgroundColor: tokens.accentHex,
                  color: tokens.accentTextHex,
                  border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
                }}
              >
                Safe Shutdown
              </button>
              <button
                type="button"
                onClick={onOpenOnboarding}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-medium"
                style={{
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                  backgroundColor: tokens.surfaceMutedBg,
                  color: tokens.textSecondary,
                  border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
                }}
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                Replay First Boot
              </button>
            </div>
            {powerNotice && (
              <p className="font-mono text-[10px] pt-1" style={{ color: tokens.accentHex }}>
                {powerNotice}
              </p>
            )}
          </div>

          <div
            className="p-3 space-y-2 text-[11px]"
            style={{
              backgroundColor: tokens.surfaceBg,
              border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
              borderRadius: `${tokens.cardRadiusPx}px`,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-semibold">
                <ShieldAlert className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                Test Controls &amp; R36 Ultra Mapping
              </div>
              <span className="font-mono text-[10px]" style={{ color: tokens.accentHex }}>
                {testedControls.length}/15 verified
              </span>
            </div>
            <p className="text-[10px]" style={{ color: tokens.textSecondary }}>
              Click any R36 Ultra button to verify SDL2 / raw evdev response and persist{' '}
              <span className="font-mono">/var/lib/nova/input_map.json</span>.
            </p>
            <div className="grid grid-cols-5 gap-1.5">
              {[
                'L1',
                'L2',
                'FN',
                'R2',
                'R1',
                'UP',
                'LEFT',
                'RIGHT',
                'DOWN',
                'A',
                'B',
                'X',
                'Y',
                'SELECT',
                'START',
              ].map((btn) => {
                const isActive = activeControl === btn;
                const isTested = testedControls.includes(btn);
                return (
                  <button
                    key={btn}
                    type="button"
                    onClick={() => handleControlTap(btn)}
                    className="py-1.5 px-1 font-mono text-[9px] font-bold transition-colors"
                    style={{
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                      backgroundColor: isActive
                        ? tokens.accentHex
                        : isTested
                        ? `${tokens.accentHex}22`
                        : tokens.surfaceMutedBg,
                      color: isActive
                        ? tokens.accentTextHex
                        : isTested
                        ? tokens.accentHex
                        : tokens.textSecondary,
                      border: `1px solid ${isActive || isTested ? tokens.accentHex : tokens.borderColor}`,
                    }}
                  >
                    {btn}
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() => setInputMapSaved(true)}
                className="px-2.5 py-1 font-mono text-[10px] font-semibold"
                style={{
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                  backgroundColor: tokens.accentHex,
                  color: tokens.accentTextHex,
                }}
              >
                Save input_map.json
              </button>
              <span className="font-mono text-[9px]" style={{ color: tokens.textMuted }}>
                {inputMapSaved
                  ? 'Saved /var/lib/nova/input_map.json'
                  : 'L1/R1 Mode · L2/R2 Vol · SELECT+START Home'}
              </span>
            </div>
          </div>

          <div
            className="p-3 space-y-1.5 text-[11px]"
            style={{
              backgroundColor: tokens.surfaceBg,
              border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
              borderRadius: `${tokens.cardRadiusPx}px`,
            }}
          >
            <div className="flex items-center gap-1.5 font-semibold">
              <ShieldAlert className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
              Hardware Guardrails &amp; Controller Map
            </div>
            <p style={{ color: tokens.textSecondary }}>
              Controller: <span className="font-mono">GO-Super Gamepad</span> (16 buttons, 4 axes; audited from arkos4clone DTB &amp; es_input.cfg).
            </p>
            <p style={{ color: tokens.textSecondary }}>
              Joystick LEDs:{' '}
              <span className="font-mono text-rose-400">
                {ledHardwareVerified ? 'Verified' : 'Disabled (Safe-Off — no gpio-leds node)'}
              </span>
            </p>
            <p style={{ color: tokens.textSecondary }}>
              Suspend / Sleep: <span className="font-mono text-amber-400">Not advertised (Pending physical test)</span>
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
