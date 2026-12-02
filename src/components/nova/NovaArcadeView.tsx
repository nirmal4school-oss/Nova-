import { useState } from 'react';
import {
  Play,
  Heart,
  Info,
  Search,
  FolderPlus,
  RotateCcw,
  ArrowUpDown,
  AlertTriangle,
} from 'lucide-react';
import { getEmulatorSystemProfile } from '../../../arcade/emulators/systemProfiles';
import type { NovaThemeDefinition } from '../../../core/theme/themeEngine';
import { formatPlaytime, type NovaSampleGame } from './novaSampleCatalog';
import { NovaCoverArt } from './NovaCoverArt';

interface NovaArcadeViewProps {
  theme: NovaThemeDefinition;
  animationsDisabled: boolean;
  games: NovaSampleGame[];
  visibleGames: NovaSampleGame[];
  selectedGame: NovaSampleGame | null;
  systemFilter: string;
  favouritesOnly: boolean;
  collectionFilter: 'all' | 'recent' | 'handheld-rpg';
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
  onCollectionFilterChange: (c: 'all' | 'recent' | 'handheld-rpg') => void;
  onCycleSort: () => void;
  onQueryChange: (q: string) => void;
  onToggleEmptyDemoMode: () => void;
  onAddCustomRom: (systemId: string, filename: string) => void;
}

const SYSTEM_TABS = ['all', 'gba', 'psx', 'psp', 'snes', 'nds', 'arcade'] as const;

export function NovaArcadeView({
  theme,
  animationsDisabled,
  games,
  visibleGames,
  selectedGame,
  systemFilter,
  favouritesOnly,
  collectionFilter,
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
  onCollectionFilterChange,
  onCycleSort,
  onQueryChange,
  onToggleEmptyDemoMode,
  onAddCustomRom,
}: NovaArcadeViewProps) {
  const [romInputOpen, setRomInputOpen] = useState(false);
  const [newRomName, setNewRomName] = useState('');
  const [newRomSys, setNewRomSys] = useState('gba');

  const tokens = theme.tokens;
  const selectedProfile = selectedGame
    ? getEmulatorSystemProfile(selectedGame.systemId)
    : undefined;
  const emulatorMissing = Boolean(selectedGame && !selectedProfile);

  const handleImportSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRomName.trim()) return;
    onAddCustomRom(newRomSys, newRomName.trim());
    setNewRomName('');
    setRomInputOpen(false);
  };

  return (
    <div
      className="flex-1 flex flex-col min-h-0"
      style={{ backgroundColor: tokens.viewportBg, color: tokens.textPrimary }}
    >
      {/* Featured LiveArea Hero Stage */}
      {selectedGame && !isEmptyDemoMode ? (
        <section
          aria-label="Featured game hero"
          className="relative px-4 py-3 overflow-hidden shrink-0"
          style={{
            background: tokens.heroBackground,
            borderBottom: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
          }}
        >
          {selectedGame.meta.coverUrl && !tokens.isLight && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0 opacity-20">
              <img
                src={selectedGame.meta.coverUrl}
                alt=""
                className="h-full w-full object-cover object-center scale-105"
              />
              <div
                className="absolute inset-0"
                style={{
                  background: `linear-gradient(90deg, ${tokens.viewportBg} 0%, rgba(7,9,13,0.86) 55%, rgba(7,9,13,0.5) 100%)`,
                }}
              />
            </div>
          )}

          <div className="relative z-10 flex items-center gap-3.5">
            <NovaCoverArt
              title={selectedGame.title}
              systemId={selectedGame.systemId}
              coverUrl={selectedGame.meta.coverUrl}
              region={selectedGame.region}
              compact
              className="w-[66px] aspect-[3/4] shrink-0"
              style={{
                borderRadius: `${tokens.cardRadiusPx}px`,
                border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
                boxShadow: tokens.cardShadow,
              }}
            />

            <div className="min-w-0 flex-1">
              <div
                className="flex items-center gap-2 font-mono text-[10px] tracking-wider"
                style={{ color: tokens.accentHex }}
              >
                <span>{selectedProfile?.shortLabel ?? selectedGame.systemId.toUpperCase()}</span>
                <span style={{ color: tokens.textMuted }}>·</span>
                <span style={{ color: tokens.textSecondary }}>{selectedGame.meta.releaseYear}</span>
                <span style={{ color: tokens.textMuted }}>·</span>
                <span className="truncate" style={{ color: tokens.textSecondary }}>
                  {selectedGame.meta.genre}
                </span>
              </div>

              <h2
                className="mt-0.5 text-base font-semibold tracking-tight truncate"
                style={{ color: tokens.textPrimary }}
              >
                {selectedGame.title}
              </h2>

              <p className="mt-0.5 text-[11px] line-clamp-1" style={{ color: tokens.textSecondary }}>
                {selectedGame.meta.developer} · {formatPlaytime(selectedGame.playtimeSeconds)} played
              </p>

              <div className="mt-2 flex items-center gap-2">
                {emulatorMissing ? (
                  <span
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-mono font-semibold text-amber-400"
                    style={{
                      backgroundColor: tokens.surfaceBg,
                      border: `1px solid ${tokens.borderColor}`,
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                    }}
                  >
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                    Emulator Missing ({selectedGame.systemId})
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onLaunchGame(selectedGame)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 text-[11px] font-semibold transition-transform active:scale-95"
                    style={{
                      backgroundColor: tokens.accentHex,
                      color: tokens.accentTextHex,
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                      border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
                      boxShadow: theme.id === 'cartoon' ? '2px 2px 0px #1F2430' : 'none',
                    }}
                  >
                    <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                    {selectedGame.playCount > 0 ? 'Resume' : 'Play'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onOpenDetail(selectedGame.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium"
                  style={{
                    backgroundColor: tokens.surfaceBg,
                    color: tokens.textPrimary,
                    border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                  }}
                >
                  <Info className="h-3 w-3" style={{ color: tokens.accentHex }} aria-hidden="true" />
                  Details
                </button>
                <button
                  type="button"
                  aria-label={selectedGame.isFavourite ? 'Remove from favourites' : 'Add to favourites'}
                  onClick={() => onToggleFavourite(selectedGame.id)}
                  className="inline-flex items-center gap-1 px-2 py-1 text-[11px]"
                  style={{
                    backgroundColor: selectedGame.isFavourite ? tokens.accentSoftBg : tokens.surfaceBg,
                    color: selectedGame.isFavourite ? tokens.accentHex : tokens.textSecondary,
                    border: `${tokens.borderWidthPx}px solid ${
                      selectedGame.isFavourite ? tokens.borderStrongColor : tokens.borderColor
                    }`,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                  }}
                >
                  <Heart
                    className={`h-3 w-3 ${selectedGame.isFavourite ? 'fill-current' : ''}`}
                    aria-hidden="true"
                  />
                </button>
              </div>
            </div>
          </div>

          {launchNotice && (
            <p
              className="relative z-10 mt-2 px-2.5 py-1 font-mono text-[10px] truncate"
              style={{
                backgroundColor: tokens.surfaceBg,
                color: tokens.accentHex,
                border: `1px solid ${tokens.borderStrongColor}`,
                borderRadius: `${tokens.buttonRadiusPx}px`,
              }}
            >
              {launchNotice}
            </p>
          )}
        </section>
      ) : null}

      {/* XMB-Style Console Rail + Collections + Sort + Search */}
      <div
        className="px-3.5 py-2 space-y-1.5 shrink-0"
        style={{
          backgroundColor: tokens.barBg,
          borderBottom: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1 overflow-x-auto" role="tablist" aria-label="Console filter">
            {SYSTEM_TABS.map((sys) => {
              const active = !favouritesOnly && collectionFilter === 'all' && systemFilter === sys;
              const label = sys === 'psx' ? 'PS1' : sys.toUpperCase();
              return (
                <button
                  key={sys}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    if (favouritesOnly) onToggleFavouritesOnly();
                    onCollectionFilterChange('all');
                    onSystemFilterChange(sys);
                  }}
                  className="px-2 py-0.5 font-mono text-[10px] tracking-wider whitespace-nowrap"
                  style={{
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                    backgroundColor: active ? tokens.accentSoftBg : 'transparent',
                    color: active ? tokens.accentHex : tokens.textMuted,
                    fontWeight: active ? 700 : 500,
                  }}
                >
                  {label}
                </button>
              );
            })}
            <button
              type="button"
              onClick={onToggleFavouritesOnly}
              className="px-2 py-0.5 font-mono text-[10px] tracking-wider whitespace-nowrap"
              style={{
                borderRadius: `${tokens.buttonRadiusPx}px`,
                backgroundColor: favouritesOnly ? tokens.accentSoftBg : 'transparent',
                color: favouritesOnly ? tokens.accentHex : tokens.textMuted,
                fontWeight: favouritesOnly ? 700 : 500,
              }}
            >
              FAV
            </button>
            <button
              type="button"
              onClick={() =>
                onCollectionFilterChange(collectionFilter === 'handheld-rpg' ? 'all' : 'handheld-rpg')
              }
              className="px-2 py-0.5 font-mono text-[10px] tracking-wider whitespace-nowrap"
              style={{
                borderRadius: `${tokens.buttonRadiusPx}px`,
                backgroundColor: collectionFilter === 'handheld-rpg' ? tokens.accentSoftBg : 'transparent',
                color: collectionFilter === 'handheld-rpg' ? tokens.accentHex : tokens.textMuted,
                fontWeight: collectionFilter === 'handheld-rpg' ? 700 : 500,
              }}
            >
              RPG
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onCycleSort}
              title="Cycle sort order"
              className="inline-flex items-center gap-1 px-2 py-0.5 font-mono text-[10px]"
              style={{
                backgroundColor: tokens.surfaceBg,
                color: tokens.textSecondary,
                border: `1px solid ${tokens.borderColor}`,
                borderRadius: `${tokens.buttonRadiusPx}px`,
              }}
            >
              <ArrowUpDown className="h-2.5 w-2.5" style={{ color: tokens.accentHex }} aria-hidden="true" />
              {sortBy === 'most-played' ? 'TOP' : sortBy === 'recent' ? 'RECENT' : 'A-Z'}
            </button>
            <button
              type="button"
              onClick={() => setRomInputOpen((v) => !v)}
              title="Simulate adding a ROM filename"
              aria-label="Add test ROM filename"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 font-mono text-[10px]"
              style={{
                backgroundColor: tokens.surfaceBg,
                color: tokens.accentHex,
                border: `1px solid ${tokens.borderColor}`,
                borderRadius: `${tokens.buttonRadiusPx}px`,
              }}
            >
              <FolderPlus className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between gap-2">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2"
              style={{ color: tokens.textMuted }}
            />
            <input
              type="search"
              aria-label="Filter Arcade library"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Filter library..."
              className="w-full py-1 pl-6 pr-2 text-[11px] focus:outline-none"
              style={{
                backgroundColor: tokens.surfaceBg,
                color: tokens.textPrimary,
                border: `1px solid ${tokens.borderColor}`,
                borderRadius: `${tokens.buttonRadiusPx}px`,
              }}
            />
          </div>
          <button
            type="button"
            onClick={onToggleEmptyDemoMode}
            className="font-mono text-[10px] whitespace-nowrap"
            style={{ color: tokens.textMuted }}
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
              className="px-1.5 py-1 font-mono text-[10px]"
              style={{
                backgroundColor: tokens.surfaceBg,
                color: tokens.textPrimary,
                border: `1px solid ${tokens.borderColor}`,
                borderRadius: `${tokens.buttonRadiusPx}px`,
              }}
            >
              <option value="gba">GBA</option>
              <option value="psx">PS1</option>
              <option value="snes">SNES</option>
              <option value="psp">PSP</option>
              <option value="nds">NDS</option>
              <option value="arcade">ARCADE</option>
              <option value="unmapped-test">UNMAPPED (Missing Core Test)</option>
            </select>
            <input
              type="text"
              value={newRomName}
              onChange={(e) => setNewRomName(e.target.value)}
              placeholder="e.g. Ridge Racer Type 4 (USA).chd"
              className="flex-1 px-2 py-1 text-[11px] focus:outline-none"
              style={{
                backgroundColor: tokens.surfaceBg,
                color: tokens.textPrimary,
                border: `1px solid ${tokens.borderColor}`,
                borderRadius: `${tokens.buttonRadiusPx}px`,
              }}
            />
            <button
              type="submit"
              className="px-2 py-1 text-[10px] font-semibold"
              style={{
                backgroundColor: tokens.accentHex,
                color: tokens.accentTextHex,
                borderRadius: `${tokens.buttonRadiusPx}px`,
              }}
            >
              Scan
            </button>
          </form>
        )}
      </div>

      {/* Main Cover Library Grid or Empty State */}
      <div className="flex-1 overflow-y-auto p-3.5">
        {isEmptyDemoMode || visibleGames.length === 0 ? (
          <div className="h-full min-h-[240px] flex flex-col items-center justify-center text-center px-6">
            <div
              className="w-12 h-[2px] mb-4"
              style={{ backgroundColor: tokens.accentHex }}
              aria-hidden="true"
            />
            <p className="font-mono text-[10px] tracking-[0.2em] uppercase" style={{ color: tokens.textMuted }}>
              {isEmptyDemoMode ? 'EASYROMS · 0 TITLES INDEXED' : 'NO MATCHING TITLES'}
            </p>
            <h3 className="mt-2 text-sm font-semibold" style={{ color: tokens.textPrimary }}>
              {isEmptyDemoMode ? 'Your Arcade Library Is Empty' : 'No Games Match This Filter'}
            </h3>
            <p className="mt-1.5 text-xs max-w-xs leading-relaxed" style={{ color: tokens.textSecondary }}>
              {isEmptyDemoMode
                ? 'Place legally backed-up ROMs into /roms/gba, /roms/psx, /roms/snes, or /roms/arcade on your exFAT EASYROMS partition.'
                : 'Clear your search query or switch back to ALL systems to browse your indexed library.'}
            </p>
            <div className="mt-4 flex items-center gap-2">
              {isEmptyDemoMode ? (
                <button
                  type="button"
                  onClick={onToggleEmptyDemoMode}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold"
                  style={{
                    backgroundColor: tokens.accentHex,
                    color: tokens.accentTextHex,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                  }}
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
                    onCollectionFilterChange('all');
                    if (favouritesOnly) onToggleFavouritesOnly();
                  }}
                  className="px-3 py-1.5 text-xs font-medium"
                  style={{
                    border: `1px solid ${tokens.borderColor}`,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                  }}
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
                  className="group relative overflow-hidden text-left focus:outline-none"
                  style={{
                    borderRadius: `${tokens.cardRadiusPx}px`,
                    border: `${tokens.borderWidthPx}px solid ${
                      focused ? tokens.focusRingColor : tokens.borderColor
                    }`,
                    boxShadow: focused ? tokens.cardShadow : 'none',
                    transform:
                      focused && !animationsDisabled
                        ? theme.id === 'cartoon'
                          ? 'translateY(-2px) scale(1.03)'
                          : 'scale(1.02)'
                        : 'none',
                    transition: animationsDisabled ? 'none' : 'transform 150ms cubic-bezier(0.16, 1, 0.3, 1)',
                  }}
                >
                  <NovaCoverArt
                    title={game.title}
                    systemId={game.systemId}
                    coverUrl={game.meta.coverUrl}
                    region={game.region}
                    className="w-full aspect-[3/4]"
                  />

                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#05070A] via-[#05070A]/85 to-transparent px-2 pt-5 pb-2">
                    <div className="flex items-center justify-between gap-1 font-mono text-[9px] text-slate-300">
                      <span style={{ color: sys?.accentHex ?? '#F59E0B' }}>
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
