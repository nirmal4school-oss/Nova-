import { ArrowLeft, Play, Heart, Cpu, HardDrive, ShieldCheck } from 'lucide-react';
import { getEmulatorSystemProfile } from '../../../arcade/emulators/systemProfiles';
import type { LaunchPlan } from '../../../arcade/launcher/launchGame';
import { formatPlaytime, type NovaSampleGame } from './novaSampleCatalog';
import { NovaCoverArt } from './NovaCoverArt';

interface NovaGameDetailViewProps {
  game: NovaSampleGame;
  launchPlan: LaunchPlan | null;
  gameplayLocked: boolean;
  onBack: () => void;
  onLaunch: (game: NovaSampleGame) => void;
  onExitGameplay: () => void;
  onToggleFavourite: (id: string) => void;
}

export function NovaGameDetailView({
  game,
  launchPlan,
  gameplayLocked,
  onBack,
  onLaunch,
  onExitGameplay,
  onToggleFavourite,
}: NovaGameDetailViewProps) {
  const sys = getEmulatorSystemProfile(game.systemId);

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#07090D] overflow-y-auto">
      {/* Detail Sub-Header */}
      <div className="px-4 py-2.5 border-b border-white/[0.08] bg-[#0B0E14] flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-200 hover:text-sky-300 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          Back to Library
        </button>
        <span className="font-mono text-[10px] text-slate-400 truncate max-w-[240px]">
          {game.romFilename}
        </span>
      </div>

      {/* Main PlayStation Collector Detail Layout */}
      <div className="p-4 space-y-4 flex-1 flex flex-col">
        <div className="flex gap-4 items-start">
          <NovaCoverArt
            title={game.title}
            systemId={game.systemId}
            coverUrl={game.meta.coverUrl}
            region={game.region}
            className="w-[144px] aspect-[3/4] rounded-md border border-white/15 shrink-0"
          />

          <div className="min-w-0 flex-1 space-y-2.5">
            <div>
              <p className="font-mono text-[10px] tracking-wider uppercase text-sky-400">
                {sys?.fullName ?? game.systemId.toUpperCase()} · {game.meta.releaseYear}
              </p>
              <h2 className="mt-0.5 text-lg font-bold tracking-tight text-white leading-snug">
                {game.title}
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                {game.meta.developer} / {game.meta.publisher}
              </p>
            </div>

            <p className="text-xs leading-relaxed text-slate-300">
              {game.meta.description}
            </p>

            <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 pt-1 text-[11px] border-t border-white/[0.06]">
              <div>
                <dt className="text-slate-500">Genre</dt>
                <dd className="text-slate-200 font-medium">{game.meta.genre}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Playtime</dt>
                <dd className="text-slate-200 font-mono tabular-nums">
                  {formatPlaytime(game.playtimeSeconds)} · {game.playCount}×
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Region</dt>
                <dd className="text-slate-200">{game.region ?? 'Unverified'}</dd>
              </div>
              <div>
                <dt className="text-slate-500">Format</dt>
                <dd className="text-slate-200 font-mono">{game.meta.fileSizeLabel}</dd>
              </div>
            </dl>

            <div className="pt-1 flex flex-wrap items-center gap-2">
              {gameplayLocked ? (
                <button
                  type="button"
                  onClick={onExitGameplay}
                  className="inline-flex items-center gap-1.5 rounded bg-amber-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-amber-300"
                >
                  Exit Simulated Emulator Session
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onLaunch(game)}
                  className="inline-flex items-center gap-1.5 rounded bg-sky-400 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-300"
                >
                  <Play className="h-3.5 w-3.5 fill-slate-950" aria-hidden="true" />
                  Launch Game
                </button>
              )}
              <button
                type="button"
                onClick={() => onToggleFavourite(game.id)}
                className={`inline-flex items-center gap-1.5 rounded border px-3 py-1.5 text-xs font-medium transition-colors ${
                  game.isFavourite
                    ? 'border-amber-400/40 bg-amber-500/10 text-amber-300'
                    : 'border-white/15 bg-[#0D1118] text-slate-200 hover:border-white/30'
                }`}
              >
                <Heart
                  className={`h-3.5 w-3.5 ${game.isFavourite ? 'fill-amber-300 text-amber-300' : ''}`}
                  aria-hidden="true"
                />
                {game.isFavourite ? 'Favourited' : 'Favourite'}
              </button>
            </div>
          </div>
        </div>

        {/* Technical Launch Contract & Provenance Panel */}
        <div className="mt-auto rounded-md border border-white/[0.08] bg-[#0D1118] p-3 space-y-2">
          <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
            <span className="inline-flex items-center gap-1.5 text-slate-200">
              <Cpu className="h-3 w-3 text-sky-400" aria-hidden="true" />
              EMULATOR LAUNCH CONTRACT
            </span>
            <span>{sys?.provenance ?? 'NOVA Registry'}</span>
          </div>

          {launchPlan ? (
            <div className="space-y-1 font-mono text-[10px] text-slate-300">
              <p className="text-slate-400 truncate">
                PRE: {launchPlan.preLaunchCommands.join(' && ')}
              </p>
              <p className="text-sky-300 break-all">
                EXEC: {launchPlan.emulatorCommand.join(' ')}
              </p>
              <p className="text-slate-400 truncate">
                POST: {launchPlan.postExitCommands.join(' && ')}
              </p>
            </div>
          ) : (
            <p className="font-mono text-[10px] text-amber-300">
              No emulator mapping registered for {game.systemId}.
            </p>
          )}

          <div className="pt-1.5 border-t border-white/[0.06] flex items-center justify-between text-[10px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <HardDrive className="h-3 w-3" aria-hidden="true" />
              {game.romPath}
            </span>
            <span className="inline-flex items-center gap-1 text-slate-400">
              <ShieldCheck className="h-3 w-3 text-emerald-400" aria-hidden="true" />
              Input Lock Active During Play
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
