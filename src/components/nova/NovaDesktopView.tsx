import { useState } from 'react';
import {
  FolderOpen,
  Terminal,
  Download,
  Globe,
  Wifi,
  Volume2,
  FileText,
  Package,
  Activity,
  Keyboard,
  ArrowLeft,
  Power,
  FolderPlus,
  Trash2,
  Save,
  ChevronLeft,
  ChevronRight,
  Search,
} from 'lucide-react';
import type { NovaThemeDefinition } from '../../../core/theme/themeEngine';

type DesktopToolId =
  | 'files'
  | 'terminal'
  | 'browser'
  | 'editor'
  | 'packages'
  | 'monitor'
  | 'downloads'
  | 'network'
  | 'audio'
  | 'power';

interface NovaDesktopViewProps {
  theme: NovaThemeDefinition;
  wifiEnabled: boolean;
  volumePercent: number;
  brightnessPercent: number;
  ledHardwareVerified: boolean;
  onReturnToArcade: () => void;
  onOpenSettings: () => void;
  onToggleWifi: () => void;
  onChangeVolume: (val: number) => void;
  onChangeBrightness: (val: number) => void;
}

interface FsEntry {
  id: string;
  name: string;
  dir: '/roms' | '/home/nova/Downloads';
  kind: 'folder' | 'archive' | 'note';
  detail: string;
  hidden?: boolean;
}

interface DebianPkg {
  name: string;
  version: string;
  sizeMiB: string;
  summary: string;
  installed: boolean;
}

const INITIAL_FS: FsEntry[] = [
  { id: 'f1', name: 'gba', dir: '/roms', kind: 'folder', detail: 'Game Boy Advance · mgba_libretro' },
  { id: 'f2', name: 'psx', dir: '/roms', kind: 'folder', detail: 'PlayStation · pcsx_rearmed' },
  { id: 'f3', name: 'snes', dir: '/roms', kind: 'folder', detail: 'Super Nintendo · snes9x' },
  { id: 'f4', name: 'music', dir: '/roms', kind: 'folder', detail: 'Local FLAC / MP3 / OGG · MPD' },
  { id: 'f5', name: 'saves', dir: '/roms', kind: 'folder', detail: 'Isolated save data & states' },
  { id: 'f6', name: '.nova-index.sqlite', dir: '/roms', kind: 'note', detail: 'SQLite library cache', hidden: true },
  { id: 'd1', name: 'r36-ultra-manual.pdf', dir: '/home/nova/Downloads', kind: 'note', detail: 'MuPDF · 1.2 MiB' },
  { id: 'd2', name: 'homebrew-pack.zip', dir: '/home/nova/Downloads', kind: 'archive', detail: 'Xarchiver · 4.8 MiB' },
];

const INITIAL_PACKAGES: DebianPkg[] = [
  { name: 'pcmanfm', version: '1.3.2-1', sizeMiB: '1.4', summary: 'Lightweight Pocket PC File Manager', installed: true },
  { name: 'lxterminal', version: '0.4.0-2', sizeMiB: '0.8', summary: 'VTE Terminal Emulator (Bash)', installed: true },
  { name: 'netsurf-gtk', version: '3.10-1', sizeMiB: '4.1', summary: 'Low-RAM ARM64 Web Browser', installed: true },
  { name: 'mousepad', version: '0.5.10-2', sizeMiB: '1.9', summary: 'Lightweight GTK Text Editor', installed: true },
  { name: 'htop', version: '3.2.2-2', sizeMiB: '0.4', summary: 'Interactive Process & RAM Monitor', installed: true },
  { name: 'matchbox-keyboard', version: '0.2-1', sizeMiB: '0.3', summary: 'On-Screen Keyboard for Handhelds', installed: true },
  { name: 'mpd', version: '0.23.12-1', sizeMiB: '2.6', summary: 'Music Player Daemon (ALSA SPK_HP)', installed: true },
  { name: 'mupdf', version: '1.21.1-1', sizeMiB: '6.2', summary: 'Fast PDF / Manual Viewer', installed: false },
  { name: 'tmux', version: '3.3a-3', sizeMiB: '1.1', summary: 'Terminal Multiplexer for SSH', installed: false },
  { name: 'ranger', version: '1.9.3-5', sizeMiB: '0.9', summary: 'Controller-Friendly Console File Manager', installed: false },
];

const BOOKMARKS = [
  {
    url: 'nova://pocket-pc/welcome',
    title: 'NOVA Pocket PC Offline Manual',
    body: 'NetSurf GTK runs on demand inside Openbox to stay within the RK3326 1 GB RAM + ZRam envelope. DRM-restricted media portals are intentionally not promised on ARM64 low-RAM hardware.',
  },
  {
    url: 'https://handhelds.wiki/R36_Ultra',
    title: 'R36 Ultra Hardware Reference',
    body: 'RK3326 quad-core Cortex-A35, 720x720 4-lane MIPI DSI display, GO-Super Gamepad, RK817 PMIC/Audio, rk915 SDIO Wi-Fi. Never confuse with R36 Ultra X.',
  },
  {
    url: 'nova://downloads/staging',
    title: 'Local Downloads Staging (/home/nova/Downloads)',
    body: 'Downloaded archives save into /home/nova/Downloads, isolated from LABEL=ROOTFS and /roms.',
  },
];

const DESKTOP_TOOLS: { id: DesktopToolId; label: string; cmd: string; icon: typeof FolderOpen }[] = [
  { id: 'files', label: 'Files', cmd: 'pcmanfm /roms', icon: FolderOpen },
  { id: 'terminal', label: 'Terminal', cmd: 'lxterminal', icon: Terminal },
  { id: 'browser', label: 'Browser', cmd: 'netsurf-gtk', icon: Globe },
  { id: 'editor', label: 'Editor', cmd: 'mousepad', icon: FileText },
  { id: 'packages', label: 'Packages', cmd: 'nova-pkg.sh', icon: Package },
  { id: 'monitor', label: 'Monitor', cmd: 'htop', icon: Activity },
  { id: 'downloads', label: 'Downloads', cmd: 'pcmanfm ~/Downloads', icon: Download },
  { id: 'network', label: 'Wi-Fi', cmd: 'nmtui', icon: Wifi },
  { id: 'audio', label: 'Audio', cmd: 'alsamixer', icon: Volume2 },
  { id: 'power', label: 'Power', cmd: 'nova-sysctl.sh power', icon: Power },
];

const OSK_ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm/-'];

export function NovaDesktopView({
  theme,
  wifiEnabled,
  volumePercent,
  brightnessPercent,
  ledHardwareVerified,
  onReturnToArcade,
  onOpenSettings,
  onToggleWifi,
  onChangeVolume,
  onChangeBrightness,
}: NovaDesktopViewProps) {
  const tokens = theme.tokens;
  const [activeTool, setActiveTool] = useState<DesktopToolId>('files');
  const [oskOpen, setOskOpen] = useState(false);

  // File Manager state
  const [fsEntries, setFsEntries] = useState<FsEntry[]>(INITIAL_FS);
  const [fsSearch, setFsSearch] = useState('');
  const [showHidden, setShowHidden] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [fsNotice, setFsNotice] = useState<string | null>(null);

  // Terminal state
  const [termInput, setTermInput] = useState('');
  const [termHistory, setTermHistory] = useState<string[]>(['nova-ctl status', 'nova-sysctl.sh gpu']);
  const [historyCursor, setHistoryCursor] = useState<number>(-1);
  const [terminalLines, setTerminalLines] = useState<string[]>([
    'nova@r36-ultra:~$ nova-ctl status',
    'session=desktop (openbox on-demand · never auto-started at boot)',
    `theme=${theme.id} · audio=ALSA SPK_HP · led_policy=SAFE-OFF`,
  ]);

  // Browser state
  const [browserIdx, setBrowserIdx] = useState(0);
  const [browserHistory, setBrowserHistory] = useState<number[]>([0]);
  const [browserPos, setBrowserPos] = useState(0);

  // Text Editor state
  const [editorText, setEditorText] = useState(
    '# NOVA OS Pocket PC Note\nTarget: R36 Ultra (GR36S-MB V1.4)\nRootFS: LABEL=ROOTFS (btrfs)\nROMs: /roms (exfat)\n'
  );
  const [editorSavedAt, setEditorSavedAt] = useState<string | null>(null);

  // Package Manager state
  const [packages, setPackages] = useState<DebianPkg[]>(INITIAL_PACKAGES);
  const [pkgTab, setPkgTab] = useState<'installed' | 'available'>('installed');
  const [pendingPkgAction, setPendingPkgAction] = useState<{
    pkg: DebianPkg;
    action: 'install' | 'remove';
  } | null>(null);
  const [pkgLog, setPkgLog] = useState<string>('Debian ARM64 APT bridge (`nova-pkg.sh`) ready.');

  // Power state
  const [powerStatus, setPowerStatus] = useState<string | null>(null);

  const currentTool = DESKTOP_TOOLS.find((t) => t.id === activeTool) ?? DESKTOP_TOOLS[0];

  const executeTerminalCommand = (rawCmd: string) => {
    const cmd = rawCmd.trim();
    if (!cmd) return;
    setTermHistory((prev) => [...prev.slice(-15), cmd]);
    setHistoryCursor(-1);

    if (cmd === 'clear') {
      setTerminalLines([]);
      setTermInput('');
      return;
    }

    let out = `bash (preview): '${cmd}' queued for ARM64 lxterminal — try: nova-sysctl.sh gpu | nova-pkg.sh installed | ls /roms | free -h`;
    if (cmd.includes('nova-sysctl.sh gpu')) {
      out = 'drm_devices=pending-hardware · gl_renderer=preview · binding_5.10=arm,mali-bifrost(Panfrost)';
    } else if (cmd.includes('nova-pkg.sh')) {
      out = `dpkg-query (preview): ${packages.filter((p) => p.installed).map((p) => p.name).join(', ')}`;
    } else if (cmd === 'ls /roms') {
      out = fsEntries.filter((e) => e.dir === '/roms' && !e.hidden).map((e) => `${e.name}/`).join('  ');
    } else if (cmd === 'free -h') {
      out = 'SIMULATED HOST: Physical 1 GB RAM + ZRam benchmark pending R36 Ultra probe';
    } else if (cmd === 'uname -a') {
      out = 'Target: Linux r36-ultra aarch64 (RK3326) · Host preview running in browser';
    } else if (cmd.includes('nova-ctl')) {
      out = `activeEnv=desktop themeId=${theme.id} wifi=${wifiEnabled ? 'on' : 'off'} vol=${volumePercent}%`;
    }

    setTerminalLines((prev) => [...prev.slice(-10), `nova@r36-ultra:~$ ${cmd}`, out]);
    setTermInput('');
  };

  const handleOskKey = (ch: string) => {
    if (activeTool === 'terminal') {
      setTermInput((prev) => (ch === 'BKSP' ? prev.slice(0, -1) : prev + ch));
    } else if (activeTool === 'editor') {
      setEditorText((prev) => (ch === 'BKSP' ? prev.slice(0, -1) : prev + ch));
    } else if (activeTool === 'files') {
      setNewFolderName((prev) => (ch === 'BKSP' ? prev.slice(0, -1) : prev + ch));
    }
  };

  const navigateBookmark = (idx: number) => {
    const nextHist = browserHistory.slice(0, browserPos + 1).concat(idx);
    setBrowserHistory(nextHist);
    setBrowserPos(nextHist.length - 1);
    setBrowserIdx(idx);
  };

  const currentDir: '/roms' | '/home/nova/Downloads' =
    activeTool === 'downloads' ? '/home/nova/Downloads' : '/roms';

  const visibleFs = fsEntries.filter((entry) => {
    if (entry.dir !== currentDir) return false;
    if (entry.hidden && !showHidden) return false;
    if (fsSearch.trim() && !entry.name.toLowerCase().includes(fsSearch.toLowerCase())) return false;
    return true;
  });

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newFolderName.trim().replace(/[^a-zA-Z0-9._-]/g, '');
    if (!clean) return;
    setFsEntries((prev) => [
      ...prev,
      {
        id: `dir_${Date.now()}`,
        name: clean,
        dir: currentDir,
        kind: 'folder',
        detail: 'User folder (preview)',
      },
    ]);
    setNewFolderName('');
    setFsNotice(`Created ${currentDir}/${clean}`);
  };

  const confirmDeleteEntry = () => {
    if (!pendingDeleteId) return;
    const victim = fsEntries.find((e) => e.id === pendingDeleteId);
    setFsEntries((prev) => prev.filter((e) => e.id !== pendingDeleteId));
    setPendingDeleteId(null);
    if (victim) setFsNotice(`Removed ${victim.name}`);
  };

  const confirmPackageOp = () => {
    if (!pendingPkgAction) return;
    const { pkg, action } = pendingPkgAction;
    setPackages((prev) =>
      prev.map((p) => (p.name === pkg.name ? { ...p, installed: action === 'install' } : p))
    );
    setPkgLog(
      `nova-pkg.sh --yes ${action} ${pkg.name} -> ${action === 'install' ? 'Installed' : 'Removed'} (preview state synced)`
    );
    setPendingPkgAction(null);
  };

  return (
    <div
      className="flex-1 flex flex-col min-h-0"
      style={{ backgroundColor: tokens.viewportBg, color: tokens.textPrimary }}
    >
      {/* Faithful tint2-Style Openbox Top Panel */}
      <div
        className="h-9 px-3 flex items-center justify-between gap-2 shrink-0"
        style={{
          backgroundColor: tokens.barBg,
          borderBottom: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
        }}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="font-mono text-[10px] font-semibold tracking-wider"
            style={{ color: tokens.accentHex }}
          >
            OPENBOX
          </span>
          <span style={{ color: tokens.textMuted }}>·</span>
          <span className="font-mono text-[10px] truncate" style={{ color: tokens.textSecondary }}>
            {currentTool.cmd}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            aria-label="Toggle On-Screen Keyboard"
            onClick={() => setOskOpen((v) => !v)}
            className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium whitespace-nowrap"
            style={{
              borderRadius: `${tokens.buttonRadiusPx}px`,
              backgroundColor: oskOpen ? tokens.accentSoftBg : tokens.surfaceBg,
              color: oskOpen ? tokens.accentHex : tokens.textSecondary,
              border: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
            }}
          >
            <Keyboard className="h-3 w-3" aria-hidden="true" />
            OSK
          </button>
          <button
            type="button"
            onClick={onReturnToArcade}
            className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap"
            style={{
              borderRadius: `${tokens.buttonRadiusPx}px`,
              backgroundColor: tokens.accentSoftBg,
              color: tokens.accentHex,
              border: `${tokens.borderWidthPx}px solid ${tokens.borderStrongColor}`,
            }}
          >
            <ArrowLeft className="h-3 w-3" aria-hidden="true" />
            Exit Desktop
          </button>
        </div>
      </div>

      {/* Workstation Split: Left Vertical Dock + Active Pocket PC App */}
      <div className="flex-1 flex min-h-0">
        <aside
          aria-label="Openbox desktop launcher"
          className="w-[114px] p-1.5 flex flex-col gap-0.5 shrink-0 overflow-y-auto"
          style={{
            backgroundColor: tokens.barBg,
            borderRight: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
          }}
        >
          {DESKTOP_TOOLS.map((tool) => {
            const Icon = tool.icon;
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => setActiveTool(tool.id)}
                className="w-full flex items-center gap-2 px-2 py-1.5 text-[11px] font-medium text-left transition-colors"
                style={{
                  borderRadius: `${tokens.buttonRadiusPx}px`,
                  backgroundColor: active ? tokens.accentSoftBg : 'transparent',
                  color: active ? tokens.accentHex : tokens.textSecondary,
                }}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{tool.label}</span>
              </button>
            );
          })}
        </aside>

        {/* Active Pocket PC Utility Window */}
        <div className="flex-1 p-3 overflow-y-auto flex flex-col min-w-0">
          {(activeTool === 'files' || activeTool === 'downloads') && (
            <div className="space-y-2.5 flex-1 flex flex-col">
              <div
                className="flex items-center justify-between gap-2 pb-2"
                style={{ borderBottom: `1px solid ${tokens.borderColor}` }}
              >
                <span className="font-mono text-[11px] font-semibold truncate">
                  {currentDir} ({activeTool === 'downloads' ? 'User Staging' : 'EASYROMS · exFAT'})
                </span>
                <button
                  type="button"
                  onClick={() => setShowHidden((v) => !v)}
                  className="font-mono text-[10px] shrink-0"
                  style={{ color: showHidden ? tokens.accentHex : tokens.textMuted }}
                >
                  {showHidden ? 'Hide .files' : 'Show .files'}
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 opacity-50" />
                  <input
                    type="search"
                    aria-label="Search files"
                    value={fsSearch}
                    onChange={(e) => setFsSearch(e.target.value)}
                    placeholder="Search folder..."
                    className="w-full py-1 pl-6 pr-2 text-[11px] focus:outline-none"
                    style={{
                      backgroundColor: tokens.surfaceBg,
                      color: tokens.textPrimary,
                      border: `1px solid ${tokens.borderColor}`,
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                    }}
                  />
                </div>
                <form onSubmit={handleCreateFolder} className="flex items-center gap-1">
                  <input
                    type="text"
                    aria-label="New folder name"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder="New folder"
                    className="w-[88px] px-2 py-1 text-[10px] focus:outline-none"
                    style={{
                      backgroundColor: tokens.surfaceBg,
                      color: tokens.textPrimary,
                      border: `1px solid ${tokens.borderColor}`,
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                    }}
                  />
                  <button
                    type="submit"
                    aria-label="Create folder"
                    className="p-1.5"
                    style={{
                      backgroundColor: tokens.accentHex,
                      color: tokens.accentTextHex,
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                    }}
                  >
                    <FolderPlus className="h-3 w-3" />
                  </button>
                </form>
              </div>

              {fsNotice && (
                <p className="font-mono text-[10px]" style={{ color: tokens.accentHex }}>
                  {fsNotice}
                </p>
              )}

              {pendingDeleteId && (
                <div
                  className="p-2 flex items-center justify-between gap-2 text-[10px]"
                  style={{
                    backgroundColor: tokens.surfaceElevatedBg,
                    border: `1px solid ${tokens.borderStrongColor}`,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                  }}
                >
                  <span>Confirm delete selected item?</span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={confirmDeleteEntry}
                      className="px-2 py-0.5 font-semibold bg-rose-500 text-white rounded"
                    >
                      Delete
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingDeleteId(null)}
                      className="px-2 py-0.5 rounded"
                      style={{ border: `1px solid ${tokens.borderColor}` }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <div className="divide-y text-xs font-mono" style={{ borderColor: tokens.borderColor }}>
                {visibleFs.map((entry) => (
                  <div key={entry.id} className="py-1.5 flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <span style={{ color: tokens.accentHex }}>
                        {entry.kind === 'folder' ? `${entry.name}/` : entry.name}
                      </span>
                      <p className="text-[10px] truncate" style={{ color: tokens.textMuted }}>
                        {entry.detail}
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      {entry.kind === 'archive' && (
                        <button
                          type="button"
                          onClick={() => setFsNotice(`xarchiver: extracted ${entry.name} -> ${currentDir}/extracted/`)}
                          className="px-1.5 py-0.5 text-[9px]"
                          style={{
                            border: `1px solid ${tokens.borderColor}`,
                            borderRadius: `${tokens.buttonRadiusPx}px`,
                          }}
                        >
                          Extract
                        </button>
                      )}
                      <button
                        type="button"
                        aria-label={`Delete ${entry.name}`}
                        onClick={() => setPendingDeleteId(entry.id)}
                        className="p-1 opacity-70 hover:opacity-100"
                      >
                        <Trash2 className="h-3 w-3 text-rose-400" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTool === 'terminal' && (
            <div className="flex-1 flex flex-col space-y-2">
              <div
                className="flex-1 p-2.5 font-mono text-[10px] leading-relaxed space-y-1 overflow-y-auto"
                style={{
                  backgroundColor: tokens.surfaceMutedBg,
                  border: `1px solid ${tokens.borderColor}`,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
              >
                {terminalLines.map((line, i) => (
                  <p
                    key={i}
                    style={{ color: line.startsWith('nova@') ? tokens.accentHex : tokens.textSecondary }}
                  >
                    {line}
                  </p>
                ))}
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  executeTerminalCommand(termInput);
                }}
                className="flex items-center gap-1.5"
              >
                <input
                  type="text"
                  aria-label="Terminal command input"
                  value={termInput}
                  onChange={(e) => setTermInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowUp' && termHistory.length > 0) {
                      e.preventDefault();
                      const nextIdx = historyCursor < 0 ? termHistory.length - 1 : Math.max(0, historyCursor - 1);
                      setHistoryCursor(nextIdx);
                      setTermInput(termHistory[nextIdx]);
                    }
                  }}
                  placeholder="nova-sysctl.sh gpu | ls /roms | free -h"
                  className="flex-1 px-2 py-1 font-mono text-[10px] focus:outline-none"
                  style={{
                    backgroundColor: tokens.surfaceBg,
                    color: tokens.textPrimary,
                    border: `1px solid ${tokens.borderColor}`,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                  }}
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 font-mono text-[10px] font-semibold"
                  style={{
                    backgroundColor: tokens.accentHex,
                    color: tokens.accentTextHex,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                  }}
                >
                  Run
                </button>
              </form>
              <div className="flex flex-wrap gap-1">
                {['nova-sysctl.sh gpu', 'nova-pkg.sh installed', 'ls /roms', 'clear'].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => executeTerminalCommand(q)}
                    className="px-2 py-0.5 font-mono text-[9px]"
                    style={{
                      backgroundColor: tokens.surfaceBg,
                      color: tokens.textSecondary,
                      border: `1px solid ${tokens.borderColor}`,
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                    }}
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeTool === 'browser' && (
            <div className="space-y-2.5 flex-1 flex flex-col">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Browser back"
                  disabled={browserPos <= 0}
                  onClick={() => {
                    const nextPos = Math.max(0, browserPos - 1);
                    setBrowserPos(nextPos);
                    setBrowserIdx(browserHistory[nextPos]);
                  }}
                  className="p-1 disabled:opacity-35"
                  style={{
                    border: `1px solid ${tokens.borderColor}`,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                  }}
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  aria-label="Browser forward"
                  disabled={browserPos >= browserHistory.length - 1}
                  onClick={() => {
                    const nextPos = Math.min(browserHistory.length - 1, browserPos + 1);
                    setBrowserPos(nextPos);
                    setBrowserIdx(browserHistory[nextPos]);
                  }}
                  className="p-1 disabled:opacity-35"
                  style={{
                    border: `1px solid ${tokens.borderColor}`,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                  }}
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
                <div
                  className="flex-1 px-2 py-1 font-mono text-[10px] truncate"
                  style={{
                    backgroundColor: tokens.surfaceBg,
                    border: `1px solid ${tokens.borderColor}`,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                  }}
                >
                  {BOOKMARKS[browserIdx].url}
                </div>
              </div>

              <div className="flex flex-wrap gap-1">
                {BOOKMARKS.map((b, idx) => (
                  <button
                    key={b.url}
                    type="button"
                    onClick={() => navigateBookmark(idx)}
                    className="px-2 py-0.5 text-[10px] font-medium"
                    style={{
                      backgroundColor: browserIdx === idx ? tokens.accentSoftBg : tokens.surfaceBg,
                      color: browserIdx === idx ? tokens.accentHex : tokens.textSecondary,
                      border: `1px solid ${tokens.borderColor}`,
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                    }}
                  >
                    {b.title.split(' ')[0]}
                  </button>
                ))}
              </div>

              <div
                className="flex-1 p-3 space-y-2"
                style={{
                  backgroundColor: tokens.surfaceBg,
                  border: `1px solid ${tokens.borderColor}`,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
              >
                <h3 className="text-xs font-semibold">{BOOKMARKS[browserIdx].title}</h3>
                <p className="text-[11px] leading-relaxed" style={{ color: tokens.textSecondary }}>
                  {BOOKMARKS[browserIdx].body}
                </p>
                <p className="font-mono text-[10px] text-amber-400">
                  Real ARM64 package pinned in nova-build.conf: netsurf-gtk (no Widevine DRM promised).
                </p>
              </div>
            </div>
          )}

          {activeTool === 'editor' && (
            <div className="flex-1 flex flex-col space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold">mousepad · notes.txt</span>
                <button
                  type="button"
                  onClick={() => setEditorSavedAt(new Date().toLocaleTimeString())}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[10px] font-semibold"
                  style={{
                    backgroundColor: tokens.accentHex,
                    color: tokens.accentTextHex,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                  }}
                >
                  <Save className="h-3 w-3" aria-hidden="true" />
                  Save
                </button>
              </div>
              <textarea
                aria-label="Pocket PC text editor"
                value={editorText}
                onChange={(e) => setEditorText(e.target.value)}
                className="flex-1 w-full p-2.5 font-mono text-[11px] leading-relaxed resize-none focus:outline-none"
                style={{
                  backgroundColor: tokens.surfaceMutedBg,
                  color: tokens.textPrimary,
                  border: `1px solid ${tokens.borderColor}`,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
              />
              {editorSavedAt && (
                <p className="font-mono text-[10px]" style={{ color: tokens.accentHex }}>
                  Saved buffer at {editorSavedAt} (preview session)
                </p>
              )}
            </div>
          )}

          {activeTool === 'packages' && (
            <div className="flex-1 flex flex-col space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  {(['installed', 'available'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setPkgTab(t)}
                      className="px-2.5 py-1 text-[10px] font-semibold capitalize"
                      style={{
                        backgroundColor: pkgTab === t ? tokens.accentSoftBg : tokens.surfaceBg,
                        color: pkgTab === t ? tokens.accentHex : tokens.textSecondary,
                        border: `1px solid ${tokens.borderColor}`,
                        borderRadius: `${tokens.buttonRadiusPx}px`,
                      }}
                    >
                      {t} ({packages.filter((p) => (t === 'installed' ? p.installed : !p.installed)).length})
                    </button>
                  ))}
                </div>
                <span className="font-mono text-[9px]" style={{ color: tokens.textMuted }}>
                  Debian ARM64 APT
                </span>
              </div>

              {pendingPkgAction && (
                <div
                  className="p-2.5 space-y-1.5 text-[10px]"
                  style={{
                    backgroundColor: tokens.surfaceElevatedBg,
                    border: `${tokens.borderWidthPx}px solid ${tokens.borderStrongColor}`,
                    borderRadius: `${tokens.cardRadiusPx}px`,
                  }}
                >
                  <p className="font-semibold">
                    Confirm privileged APT action: {pendingPkgAction.action} {pendingPkgAction.pkg.name}?
                  </p>
                  <p className="font-mono text-[9px]" style={{ color: tokens.textMuted }}>
                    /opt/nova/bin/nova-pkg.sh --yes {pendingPkgAction.action} {pendingPkgAction.pkg.name}
                  </p>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={confirmPackageOp}
                      className="px-2.5 py-0.5 font-semibold"
                      style={{
                        backgroundColor: tokens.accentHex,
                        color: tokens.accentTextHex,
                        borderRadius: `${tokens.buttonRadiusPx}px`,
                      }}
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setPendingPkgAction(null)}
                      className="px-2.5 py-0.5"
                      style={{
                        border: `1px solid ${tokens.borderColor}`,
                        borderRadius: `${tokens.buttonRadiusPx}px`,
                      }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              <div className="flex-1 overflow-y-auto divide-y text-xs" style={{ borderColor: tokens.borderColor }}>
                {packages
                  .filter((p) => (pkgTab === 'installed' ? p.installed : !p.installed))
                  .map((pkg) => (
                    <div key={pkg.name} className="py-1.5 flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-mono text-[11px] font-semibold">
                          {pkg.name}{' '}
                          <span className="font-normal text-[10px]" style={{ color: tokens.textMuted }}>
                            {pkg.version} · {pkg.sizeMiB} MiB
                          </span>
                        </p>
                        <p className="text-[10px] truncate" style={{ color: tokens.textSecondary }}>
                          {pkg.summary}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setPendingPkgAction({
                            pkg,
                            action: pkg.installed ? 'remove' : 'install',
                          })
                        }
                        className="px-2 py-1 font-mono text-[10px] font-semibold shrink-0"
                        style={{
                          backgroundColor: pkg.installed ? tokens.surfaceBg : tokens.accentHex,
                          color: pkg.installed ? tokens.textSecondary : tokens.accentTextHex,
                          border: `1px solid ${tokens.borderColor}`,
                          borderRadius: `${tokens.buttonRadiusPx}px`,
                        }}
                      >
                        {pkg.installed ? 'Remove' : 'Install'}
                      </button>
                    </div>
                  ))}
              </div>
              <p className="font-mono text-[9px] truncate" style={{ color: tokens.accentHex }}>
                {pkgLog}
              </p>
            </div>
          )}

          {activeTool === 'monitor' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold">System Monitor (htop · 1 GB Envelope)</span>
                <button
                  type="button"
                  onClick={onOpenSettings}
                  className="font-mono text-[10px]"
                  style={{ color: tokens.accentHex }}
                >
                  GPU Diagnostics →
                </button>
              </div>
              <div
                className="p-2.5 text-[10px] font-mono space-y-1.5"
                style={{
                  backgroundColor: tokens.surfaceBg,
                  border: `1px solid ${tokens.borderColor}`,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
              >
                <p style={{ color: tokens.textMuted }}>HOST PREVIEW — Real R36 Ultra telemetry requires device boot</p>
                <p>openbox + tint2 · on-demand only (0 MiB during Arcade)</p>
                <p>mpd.service · idle (~14 MiB target RSS)</p>
                <p>nova-power.service · RK817 sysfs monitor</p>
                <p>zram0 · 512 MiB LZ4 compressed swap target</p>
              </div>
            </div>
          )}

          {activeTool === 'network' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold">NetworkManager (nmtui)</span>
                <span className="font-mono text-[10px] text-amber-400">SIMULATED</span>
              </div>
              <div
                className="flex items-center justify-between p-3"
                style={{
                  backgroundColor: tokens.surfaceBg,
                  border: `1px solid ${tokens.borderColor}`,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
              >
                <div>
                  <p className="text-xs font-medium">Wi-Fi Radio (rk915 SDIO)</p>
                  <p className="text-[10px]" style={{ color: tokens.textMuted }}>
                    Physical association pending R36 Ultra boot test
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onToggleWifi}
                  className="px-2.5 py-1 font-mono text-[10px] font-semibold"
                  style={{
                    backgroundColor: wifiEnabled ? tokens.accentHex : tokens.surfaceMutedBg,
                    color: wifiEnabled ? tokens.accentTextHex : tokens.textSecondary,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                    border: `1px solid ${tokens.borderColor}`,
                  }}
                >
                  {wifiEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          )}

          {activeTool === 'audio' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-semibold">ALSA Mixer · RK817 SPK_HP</span>
                <span className="font-mono text-[10px] text-amber-400">SIMULATED</span>
              </div>
              <div
                className="space-y-2 p-3"
                style={{
                  backgroundColor: tokens.surfaceBg,
                  border: `1px solid ${tokens.borderColor}`,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
              >
                <div className="flex justify-between text-xs">
                  <span>Master Playback</span>
                  <span className="font-mono tabular-nums" style={{ color: tokens.accentHex }}>
                    {volumePercent}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Desktop ALSA master volume"
                  min={0}
                  max={100}
                  value={volumePercent}
                  onChange={(e) => onChangeVolume(Number(e.target.value))}
                  className="w-full h-1.5"
                  style={{ accentColor: tokens.accentHex }}
                />
              </div>
            </div>
          )}

          {activeTool === 'power' && (
            <div className="space-y-3">
              <p className="font-mono text-[11px] font-semibold">Power Manager &amp; Backlight</p>
              <div
                className="space-y-2 p-3"
                style={{
                  backgroundColor: tokens.surfaceBg,
                  border: `1px solid ${tokens.borderColor}`,
                  borderRadius: `${tokens.cardRadiusPx}px`,
                }}
              >
                <div className="flex justify-between text-xs">
                  <span>PWM Backlight (Simulated)</span>
                  <span className="font-mono tabular-nums" style={{ color: tokens.accentHex }}>
                    {brightnessPercent}%
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Desktop backlight"
                  min={15}
                  max={100}
                  value={brightnessPercent}
                  onChange={(e) => onChangeBrightness(Number(e.target.value))}
                  className="w-full h-1.5"
                  style={{ accentColor: tokens.accentHex }}
                />
                <div className="flex flex-wrap gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setPowerStatus('Safe Reboot queued: sync && systemctl reboot')}
                    className="px-2.5 py-1 text-[10px] font-semibold"
                    style={{
                      backgroundColor: tokens.surfaceMutedBg,
                      border: `1px solid ${tokens.borderColor}`,
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                    }}
                  >
                    Reboot
                  </button>
                  <button
                    type="button"
                    onClick={() => setPowerStatus('Safe Shutdown queued: sync && systemctl poweroff')}
                    className="px-2.5 py-1 text-[10px] font-semibold"
                    style={{
                      backgroundColor: tokens.accentHex,
                      color: tokens.accentTextHex,
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                    }}
                  >
                    Shut Down
                  </button>
                  <button
                    type="button"
                    onClick={onOpenSettings}
                    className="px-2.5 py-1 text-[10px] font-medium"
                    style={{
                      border: `1px solid ${tokens.borderColor}`,
                      borderRadius: `${tokens.buttonRadiusPx}px`,
                    }}
                  >
                    Themes &amp; Settings
                  </button>
                </div>
                {powerStatus && (
                  <p className="font-mono text-[10px]" style={{ color: tokens.accentHex }}>
                    {powerStatus}
                  </p>
                )}
                <p className="text-[10px]" style={{ color: tokens.textMuted }}>
                  LED Policy: {ledHardwareVerified ? 'Verified' : 'Safe-Off'} · Suspend not advertised until physically verified.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Matchbox-Inspired On-Screen Keyboard (OSK) */}
      {oskOpen && (
        <div
          aria-label="NOVA On-Screen Keyboard"
          className="p-2 space-y-1 shrink-0"
          style={{
            backgroundColor: tokens.barBg,
            borderTop: `${tokens.borderWidthPx}px solid ${tokens.borderColor}`,
          }}
        >
          {OSK_ROWS.map((row) => (
            <div key={row} className="flex justify-center gap-1">
              {row.split('').map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleOskKey(key)}
                  className="h-6 min-w-[24px] px-1.5 font-mono text-[10px] font-semibold"
                  style={{
                    backgroundColor: tokens.surfaceBg,
                    color: tokens.textPrimary,
                    border: `1px solid ${tokens.borderColor}`,
                    borderRadius: `${tokens.buttonRadiusPx}px`,
                  }}
                >
                  {key}
                </button>
              ))}
            </div>
          ))}
          <div className="flex justify-center gap-1.5">
            <button
              type="button"
              onClick={() => handleOskKey(' ')}
              className="h-6 px-6 font-mono text-[10px]"
              style={{
                backgroundColor: tokens.surfaceBg,
                border: `1px solid ${tokens.borderColor}`,
                borderRadius: `${tokens.buttonRadiusPx}px`,
              }}
            >
              Space
            </button>
            <button
              type="button"
              onClick={() => handleOskKey('BKSP')}
              className="h-6 px-3 font-mono text-[10px]"
              style={{
                backgroundColor: tokens.surfaceBg,
                border: `1px solid ${tokens.borderColor}`,
                borderRadius: `${tokens.buttonRadiusPx}px`,
              }}
            >
              Bksp
            </button>
            <button
              type="button"
              onClick={() => setOskOpen(false)}
              className="h-6 px-3 font-mono text-[10px] font-semibold"
              style={{
                backgroundColor: tokens.accentHex,
                color: tokens.accentTextHex,
                borderRadius: `${tokens.buttonRadiusPx}px`,
              }}
            >
              Done
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
