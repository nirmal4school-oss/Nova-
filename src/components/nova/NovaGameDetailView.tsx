import { useState } from 'react';
import { ArrowLeft, Play, Heart, Cpu, HardDrive, ShieldCheck, Save, AlertTriangle } from 'lucide-react';
import { getEmulatorSystemProfile } from '../../../arcade/emulators/systemProfiles';
import type { LaunchPlan } from '../../../arcade/launcher/launchGame';
import type { NovaThemeDefinition } from '../../../core/theme/themeEngine';
import { formatPlaytime, type NovaSampleGame } from './novaSampleCatalog';
import { NovaCoverArt } from './NovaCoverArt';

interface NovaGameDetailViewProps {
  theme: NovaThemeDefinition;
  game: NovaSampleGame;
  launchPlan: LaunchPlan | null;
  gameplayLocked: boolean;
  onBack: () => void;
  onLaunch: (game: NovaSampleGame) => void;
  onExitGameplay: () => void;
  onToggleFavourite: (id: string) => void;
}

export function NovaGameDetailView({
  theme,
  game,
  launchPlan,
  gameplayLocked,
  onBack,
  onLaunch,
  onExitGameplay,
  onToggleFavourite,
}: NovaGameDetailViewProps) {
  const tokens = theme.tokens;
  const sys = getEmulatorSystemProfile(game.systemId);
  const [selectedSlot, setSelectedSlot] = useState<number>(0);

  return (
    <div
      className="flex-1 flex flex-col min-h-0 overflow-y-auto"
      style={{ backgroundColor: tokens.viewportBg, color: tokens.textPrimary }}
    >
      {/* Detail Sub-Header */}
      <div
        className="px-4 py-2.5 flex items-center justify-between gap-2 shrink-0"
        style={{
          backgroundColor: tokens.barBg,
          borderBottom: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
        }}
      >
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium"
          style={{ color: tokens.textPrimary }}
        >
          <ArrowLeft className="h-3.5 w-3.5" style={{ color: tokens.accentHex }} aria-hidden="true" />
          Back to Library
        </button>
        <span className="font-mono text-[10px] truncate max-w-[240px]" style={{ color: tokens.textMuted }}>
          {game.romFilename}
        </span>
      </div>

      {/* Main Collector Detail Layout */}
      <div className="p-4 space-y-3.5 flex-1 flex flex-col">
        <div className="flex gap-4 items-start">
          <NovaCoverArt
            title={game.title}
            systemId={game.systemId}
            coverUrl={game.meta.coverUrl}
            region={game.region}
            className="w-[136px] aspect-[3/4] shrink-0"
            style={{
              borderRadius: `${tokens.cardRadiusPx}px`,
              border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
              boxShadow: tokens.cardShadow,
            }}
          />

          <div className="min-w-0 flex-1 space-y-2">
            <div>
              <p className="font-mono text-[10px] tracking-wider uppercase" style={{ color: tokens.accentHex }}>
                {sys?.fullName ?? game.systemId.toUpperCase()} · {game.meta.releaseYear}
              </p>
              <h2 className="mt-0.5 text-lg font-bold tracking-tight leading-snug">
                {game.title}
              </h2>
              <p className="mt-0.5 text-xs" style={{ color: tokens.textMuted }}>
                {game.meta.developer} / {game.meta.publisher}
              </p>
            </div>

            <p className="text-xs leading-relaxed" style={{ color: tokens.textSecondary }}>
              {game.meta.description}
            </p>

            <dl
              className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-1 text-[11px]"
              style={{ borderTop: `1px solid ${tokens.borderColor}` }}
            >
              <div>
                <dt style={{ color: tokens.textMuted }}>Genre</dt>
                <dd className="font-medium">{game.meta.genre}</dd>
              </div>
              <div>
                <dt style={{ color: tokens.textMuted }}>Playtime</dt>
                <dd className="font-mono tabular-nums">
                  {formatPlaytime(game.playtimeSeconds)} · {game.playCount}×
                </dd>
              </div>
              <div>
                <dt style={{ color: tokens.textMuted }}>Region</dt>
                <dd>{game.region ?? 'Unverified'}</dd>
              </div>
              <div>
                <dt style={{ color: tokens.textMuted }}>Format</dt>
                <dd className="font-mono">{game.meta.fileSizeLabel}</dd>
              </div>
            </dl>

            {/* Save-State Slot Selector */}
            <div className="flex items-center gap-1.5 pt-0.5">
              <span className="inline-flex items-center gap-1 font-mono text-[10px]" style={{ color: tokens.textMuted }}>
                <Save className="h-3 w-3" aria-hidden="true" />
                Save Slot:
              </span>
              {[0, 1, 2].map((slot) => (
                <button
                  key={slot}
                  type="button"
                  onClick={() => setSelectedSlot(slot)}
                  className="px-2 py-0.5 font-mono text-[10px]"
                  style={{
                    backgroundColor: selectedSlot === slot ? tokens.accentSoftBg : tokens.surfaceBg,
                    color: selectedSlot === slot ? tokens.accentHex : tokens.textSecondary,
                    border: `1px solid ${selectedSlot === slot ? tokens.borderStrongColor : tokens.borderColor}`,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                  }}
                >
                  #{slot}
                </button>
              ))}
            </div>

            <div className="pt-1 flex flex-wrap items-center gap-2">
              {gameplayLocked ? (
                <button
                  type="button"
                  onClick={onExitGameplay}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold bg-amber-400 text-slate-950"
                  style={{ borderRadius: `${tokens.buttonRadiusPx}px` }}
                >
                  Exit Simulated Emulator Session
                </button>
              ) : launchPlan ? (
                <button
                  type="button"
                  onClick={() => onLaunch(game)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: tokens.accentHex,
                    color: tokens.accentTextHex,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                    border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
                  }}
                >
                  <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                  {game.playCount > 0 ? `Resume Slot #${selectedSlot}` : 'Launch Game'}
                </button>
              ) : (
                <span
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-400"
                  style={{
                    backgroundColor: tokens.surfaceBg,
                    border: `1px solid ${tokens.borderColor}`,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                  }}
                >
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  Cannot Launch — Emulator Missing
                </span>
              )}
              <button
                type="button"
                onClick={() => onToggleFavourite(game.id)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium"
                style={{
                  backgroundColor: game.isFavourite ? tokens.accentSoftBg : tokens.surfaceBg,
                  color: game.isFavourite ? tokens.accentHex : tokens.textPrimary,
                  border: `${tokens.borderWidthPx}px solid ${
                    game.isFavourite ? tokens.borderStrongColor : tokens.borderColor
                  }`,
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                }}
              >
                <Heart className={`h-3.5 w-3.5 ${game.isFavourite ? 'fill-current' : ''}`} aria-hidden="true" />
                {game.isFavourite ? 'Favourited' : 'Favourite'}
              </button>
            </div>
          </div>
        </div>

        {/* Technical Launch Contract & Diagnostics */}
        <div
          className="mt-auto p-3 space-y-2"
          style={{
            backgroundColor: tokens.surfaceBg,
            border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
            borderRadius: `${tokens.cardRadiusPx}px`,
          }}
        >
          <div className="flex items-center justify-between text-[10px] font-mono" style={{ color: tokens.textMuted }}>
            <span className="inline-flex items-center gap-1.5" style={{ color: tokens.textPrimary }}>
              <Cpu className="h-3 w-3" style={{ color: tokens.accentHex }} aria-hidden="true" />
              EMULATOR LAUNCH CONTRACT
            </span>
            <span>{sys?.provenance ?? 'Unregistered System'}</span>
          </div>

          {launchPlan ? (
            <div className="space-y-1 font-mono text-[10px]">
              <p className="truncate" style={{ color: tokens.textMuted }}>
                PRE: {launchPlan.preLaunchCommands.join(' && ')}
              </p>
              <p className="break-all" style={{ color: tokens.accentHex }}>
                EXEC: {launchPlan.emulatorCommand.join(' ')}
              </p>
              <p className="truncate" style={{ color: tokens.textMuted }}>
                SAVES: /roms/saves/{game.systemId}/slot{selectedSlot}.state
              </p>
            </div>
          ) : (
            <p className="font-mono text-[10px] text-amber-400">
              DIAGNOSTIC: No installed emulator binary mapped for &ldquo;{game.systemId}&rdquo; in arcade/emulators/systemProfiles.ts. Install the core package before launching.
            </p>
          )}

          <div
            className="pt-1.5 flex items-center justify-between text-[10px]"
            style={{ borderTop: `1px solid ${tokens.borderColor}`, color: tokens.textMuted }}
          >
            <span className="inline-flex items-center gap-1 truncate">
              <HardDrive className="h-3 w-3 shrink-0" aria-hidden="true" />
              {game.romPath}
            </span>
            <span className="inline-flex items-center gap-1 shrink-0" style={{ color: tokens.textSecondary }}>
              <ShieldCheck className="h-3 w-3 text-emerald-400" aria-hidden="true" />
              Input Lock Ready
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
