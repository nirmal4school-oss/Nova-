import { useState } from 'react';
import {
  Play,
  Heart,
  Info,
  Search,
  FolderPlus,
  RotateCcw,
  ArrowUpDown,
} from 'lucide-react';
import { getEmulatorSystemProfile } from '../../../arcade/emulators/systemProfiles';
import { formatPlaytime, type NovaSampleGame } from './novaSampleCatalog';
import { NovaCoverArt } from './NovaCoverArt';

interface NovaArcadeViewProps {
  games: NovaSampleGame[];
  visibleGames: NovaSampleGame[];
  selectedGame: NovaSampleGame | null;
  systemFilter: string;
  favouritesOnly: boolean;
  sortBy: 'recent' | 'alphabetical' | 'most-played';
  query: string;
  isEmptyDemoMode: boolean;
  launchNotice: string | null;
  onSelectGame: (id: string) => void;
  onOpenDetail: (id: string) => void;
  onLaunchGame: (game: NovaSampleGame) => void;
  onToggleFavourite: (id: string) => void;
  onSystemFilterChange: (systemId: string) => void;
  onToggleFavouritesOnly: () => void;
  onCycleSort: () => void;
  onQueryChange: (q: string) => void;
  onToggleEmptyDemoMode: () => void;
  onAddCustomRom: (systemId: string, filename: string) => void;
}

const SYSTEM_TABS = ['all', 'gba', 'psx', 'psp', 'snes', 'nds', 'arcade'] as const;

export function NovaArcadeView({
  games,
  visibleGames,
  selectedGame,
  systemFilter,
  favouritesOnly,
  sortBy,
  query,
  isEmptyDemoMode,
  launchNotice,
  onSelectGame,
  onOpenDetail,
  onLaunchGame,
  onToggleFavourite,
  onSystemFilterChange,
  onToggleFavouritesOnly,
  onCycleSort,
  onQueryChange,
  onToggleEmptyDemoMode,
  onAddCustomRom,
}: NovaArcadeViewProps) {
  const [romInputOpen, setRomInputOpen] = useState(false);
  const [newRomName, setNewRomName] = useState('');
  const [newRomSys, setNewRomSys] = useState('gba');

  const selectedProfile = selectedGame
    ? getEmulatorSystemProfile(selectedGame.systemId)
    : undefined;

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRomName.trim()) return;
    onAddCustomRom(newRomSys, newRomName.trim());
    setNewRomName('');
    setRomInputOpen(false);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#07090D]">
      {/* PS Vita LiveArea-Inspired Featured Hero Stage */}
      {selectedGame && !isEmptyDemoMode ? (
        <section
          aria-label="Featured game hero"
          className="relative border-b border-white/[0.08] bg-[#0B0F16] px-4 py-3.5 overflow-hidden shrink-0"
        >
          {/* Subtle blurred-free atmospheric side artwork bleed */}
          {selectedGame.meta.coverUrl && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 opacity-22"
            >
              <img
                src={selectedGame.meta.coverUrl}
                alt=""
                className="h-full w-full object-cover object-center scale-105"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#07090D] via-[#07090D]/90 to-[#07090D]/55" />
            </div>
          )}

          <div className="relative z-10 flex items-center gap-3.5">
            <NovaCoverArt
              title={selectedGame.title}
              systemId={selectedGame.systemId}
              coverUrl={selectedGame.meta.coverUrl}
              region={selectedGame.region}
              compact
              className="w-[68px] aspect-[3/4] rounded border border-white/15 shrink-0"
            />

            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 font-mono text-[10px] tracking-wider text-sky-400">
                <span>{selectedProfile?.shortLabel ?? selectedGame.systemId.toUpperCase()}</span>
                <span className="text-slate-600">·</span>
                <span className="text-slate-400">{selectedGame.meta.releaseYear}</span>
                <span className="text-slate-600">·</span>
                <span className="text-slate-400 truncate">{selectedGame.meta.genre}</span>
              </div>

              <h2 className="mt-0.5 text-base font-semibold tracking-tight text-white truncate">
                {selectedGame.title}
              </h2>

              <p className="mt-0.5 text-[11px] text-slate-300 line-clamp-1">
                {selectedGame.meta.developer} · {formatPlaytime(selectedGame.playtimeSeconds)} played
              </p>

              <div className="mt-2.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onLaunchGame(selectedGame)}
                  className="inline-flex items-center gap-1.5 rounded bg-sky-400 px-3 py-1 text-[11px] font-semibold text-slate-950 transition-colors hover:bg-sky-300"
                >
                  <Play className="h-3 w-3 fill-slate-950" aria-hidden="true" />
                  Play
                </button>
                <button
                  type="button"
                  onClick={() => onOpenDetail(selectedGame.id)}
                  className="inline-flex items-center gap-1 rounded border border-white/15 bg-[#121722]/90 px-2.5 py-1 text-[11px] font-medium text-slate-100 transition-colors hover:border-sky-400/60"
                >
                  <Info className="h-3 w-3 text-sky-400" aria-hidden="true" />
                  Details
                </button>
                <button
                  type="button"
                  aria-label={selectedGame.isFavourite ? 'Remove from favourites' : 'Add to favourites'}
                  onClick={() => onToggleFavourite(selectedGame.id)}
                  className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[11px] transition-colors ${
                    selectedGame.isFavourite
                      ? 'border-amber-400/40 bg-amber-500/10 text-amber-300'
                      : 'border-white/10 bg-[#0D1118] text-slate-300 hover:border-white/25'
                  }`}
                >
                  <Heart
                    className={`h-3 w-3 ${selectedGame.isFavourite ? 'fill-amber-300 text-amber-300' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>
          </div>

          {launchNotice && (
            <p className="relative z-10 mt-2 rounded border border-emerald-500/30 bg-[#07090D]/90 px-2.5 py-1 font-mono text-[10px] text-emerald-300 truncate">
              {launchNotice}
            </p>
          )}
        </section>
      ) : null}

      {/* XMB-Style Console Rail + Sort + Search */}
      <div className="border-b border-white/[0.07] bg-[#0B0E14] px-3.5 py-2 space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Console filter">
            {SYSTEM_TABS.map((sys) => {
              const active = !favouritesOnly && systemFilter === sys;
              const label = sys === 'psx' ? 'PS1' : sys.toUpperCase();
              return (
                <button
                  key={sys}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    if (favouritesOnly) onToggleFavouritesOnly();
                    onSystemFilterChange(sys);
                  }}
                  className={`rounded px-2 py-0.5 font-mono text-[10px] tracking-wider transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-sky-400/18 text-sky-300 font-semibold'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={onToggleFavouritesOnly}
              className={`rounded px-2 py-0.5 font-mono text-[10px] tracking-wider transition-colors whitespace-nowrap ${
                favouritesOnly
                  ? 'bg-amber-400/18 text-amber-300 font-semibold'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              FAV
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onCycleSort}
              title="Cycle sort order"
              className="inline-flex items-center gap-1 rounded border border-white/[0.08] bg-[#11161F] px-2 py-0.5 font-mono text-[10px] text-slate-300 hover:border-white/20"
            >
              <ArrowUpDown className="h-2.5 w-2.5 text-sky-400" aria-hidden="true" />
              {sortBy === 'most-played' ? 'TOP' : sortBy === 'recent' ? 'RECENT' : 'A-Z'}
            </button>
            <button
              type="button"
              onClick={() => setRomInputOpen((v) => !v)}
              title="Simulate adding a ROM filename"
              aria-label="Add test ROM filename"
              className="inline-flex items-center gap-1 rounded border border-white/[0.08] bg-[#11161F] px-1.5 py-0.5 font-mono text-[10px] text-slate-300 hover:border-sky-400/50"
            >
              <FolderPlus className="h-3 w-3 text-sky-400" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              aria-label="Filter Arcade library"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Filter library..."
              className="w-full rounded border border-white/[0.08] bg-[#07090D] py-1 pl-6 pr-2 text-[11px] text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={onToggleEmptyDemoMode}
            className="font-mono text-[10px] text-slate-400 hover:text-sky-300 whitespace-nowrap"
          >
            {isEmptyDemoMode ? 'Load Sample Library' : 'Test Empty State'}
          </button>
        </div>

        {romInputOpen && (
          <form onSubmit={handleImportSubmit} className="flex items-center gap-1.5 pt-1">
            <select
              aria-label="Target console folder"
              value={newRomSys}
              onChange={(e) => setNewRomSys(e.target.value)}
              className="rounded border border-white/10 bg-[#07090D] px-1.5 py-1 font-mono text-[10px] text-slate-200"
            >
              <option value="gba">GBA</option>
              <option value="psx">PS1</option>
              <option value="snes">SNES</option>
              <option value="psp">PSP</option>
              <option value="nds">NDS</option>
              <option value="arcade">ARCADE</option>
            </select>
            <input
              type="text"
              value={newRomName}
              onChange={(e) => setNewRomName(e.target.value)}
              placeholder="e.g. Ridge Racer Type 4 (USA).chd"
              className="flex-1 rounded border border-white/10 bg-[#07090D] px-2 py-1 text-[11px] text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded bg-sky-400 px-2 py-1 text-[10px] font-semibold text-slate-950 hover:bg-sky-300"
            >
              Scan
            </button>
          </form>
        )}
      </div>

      {/* Main Cover Library Grid or Clean Empty State */}
      <div className="flex-1 overflow-y-auto p-3.5">
        {isEmptyDemoMode || visibleGames.length === 0 ? (
          <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center px-6">
            <div className="w-12 h-[2px] bg-sky-400/60 mb-4" aria-hidden="true" />
            <p className="font-mono text-[10px] tracking-[0.2em] text-slate-500 uppercase">
              {isEmptyDemoMode ? 'EASYROMS · 0 TITLES INDEXED' : 'NO MATCHING TITLES'}
            </p>
            <h3 className="mt-2 text-sm font-semibold text-white">
              {isEmptyDemoMode ? 'Your Arcade Library Is Empty' : 'No Games Match This Filter'}
            </h3>
            <p className="mt-1.5 text-xs text-slate-400 max-w-xs leading-relaxed">
              {isEmptyDemoMode
                ? 'Place legally backed-up ROMs into /roms/gba, /roms/psx, /roms/snes, or /roms/arcade on your exFAT EASYROMS partition. NOVA scans automatically without modifying files.'
                : 'Clear your search query or switch back to ALL systems to browse your indexed library.'}
            </p>
            <div className="mt-4 flex items-center gap-2">
              {isEmptyDemoMode ? (
                <button
                  type="button"
                  onClick={onToggleEmptyDemoMode}
                  className="inline-flex items-center gap-1.5 rounded bg-sky-400 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-300"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Restore Sample Showcase ({games.length})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    onQueryChange('');
                    onSystemFilterChange('all');
                    if (favouritesOnly) onToggleFavouritesOnly();
                  }}
                  className="rounded border border-white/15 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-sky-400"
                >
                  Reset Filters
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-3">
            {visibleGames.map((game) => {
              const focused = selectedGame?.id === game.id;
              const sys = getEmulatorSystemProfile(game.systemId);
              return (
                <button
                  key={game.id}
                  type="button"
                  onClick={() => onSelectGame(game.id)}
                  onDoubleClick={() => onOpenDetail(game.id)}
                  className={`group relative rounded-md overflow-hidden border text-left transition-transform duration-150 focus:outline-none ${
                    focused
                      ? 'border-sky-400 ring-1 ring-sky-400/60 scale-[1.02]'
                      : 'border-white/[0.09] hover:border-white/25'
                  }`}
                >
                  <NovaCoverArt
                    title={game.title}
                    systemId={game.systemId}
                    coverUrl={game.meta.coverUrl}
                    region={game.region}
                    className="w-full aspect-[3/4]"
                  />

                  {/* Subtle bottom title plate over scrim */}
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#05070A] via-[#05070A]/85 to-transparent px-2 pt-5 pb-2">
                    <div className="flex items-center justify-between gap-1 font-mono text-[9px] text-slate-300">
                      <span style={{ color: sys?.accentHex ?? '#38BDF8' }}>
                        {sys?.shortLabel ?? game.systemId.toUpperCase()}
                      </span>
                      {game.isFavourite && (
                        <Heart className="h-2.5 w-2.5 fill-amber-300 text-amber-300 shrink-0" />
                      )}
                    </div>
                    <p className="mt-0.5 text-[11px] font-semibold text-white leading-tight line-clamp-1">
                      {game.title}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
