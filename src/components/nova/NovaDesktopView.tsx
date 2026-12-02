import { useState } from 'react';
import {
  FolderOpen,
  Terminal,
  Download,
  Globe,
  Wifi,
  Volume2,
  Settings,
  ArrowLeft,
  Power,
} from 'lucide-react';

type DesktopToolId = 'files' | 'terminal' | 'downloads' | 'browser' | 'network' | 'audio' | 'settings';

interface NovaDesktopViewProps {
  wifiEnabled: boolean;
  volumePercent: number;
  brightnessPercent: number;
  ledHardwareVerified: boolean;
  onReturnToArcade: () => void;
  onToggleWifi: () => void;
  onChangeVolume: (val: number) => void;
  onChangeBrightness: (val: number) => void;
}

const DESKTOP_TOOLS: { id: DesktopToolId; label: string; cmd: string; icon: typeof FolderOpen }[] = [
  { id: 'files', label: 'Files', cmd: 'pcmanfm /roms', icon: FolderOpen },
  { id: 'terminal', label: 'Terminal', cmd: 'lxterminal', icon: Terminal },
  { id: 'downloads', label: 'Downloads', cmd: 'pcmanfm /home/nova/Downloads', icon: Download },
  { id: 'browser', label: 'Browser', cmd: 'x-www-browser (1GB guarded)', icon: Globe },
  { id: 'network', label: 'Wi-Fi', cmd: 'lxterminal -e nmtui', icon: Wifi },
  { id: 'audio', label: 'Audio', cmd: 'lxterminal -e alsamixer', icon: Volume2 },
  { id: 'settings', label: 'System', cmd: 'nova-ctl status', icon: Settings },
];

export function NovaDesktopView({
  wifiEnabled,
  volumePercent,
  brightnessPercent,
  ledHardwareVerified,
  onReturnToArcade,
  onToggleWifi,
  onChangeVolume,
  onChangeBrightness,
}: NovaDesktopViewProps) {
  const [activeTool, setActiveTool] = useState<DesktopToolId>('files');
  const [terminalLines, setTerminalLines] = useState<string[]>([
    'nova@r36-ultra:~$ nova-ctl status',
    'session=desktop (openbox on-demand · never started at boot)',
    'display=720x720 (host preview · physical rotation pending DTB)',
    'audio=ALSA SPK_HP · mpd=idle',
    'led_policy=SAFE-OFF (joystick LEDs unverified on GR36S-MB V1.4)',
  ]);

  const currentTool = DESKTOP_TOOLS.find((t) => t.id === activeTool) ?? DESKTOP_TOOLS[0];

  const runSimulatedCmd = (cmd: string, output: string) => {
    setTerminalLines((prev) => [...prev.slice(-8), `nova@r36-ultra:~$ ${cmd}`, output]);
  };

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#07090D]">
      {/* Faithful tint2-Style Openbox Top Panel */}
      <div className="h-9 px-3 border-b border-white/[0.08] bg-[#0D1117] flex items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-mono text-[10px] font-semibold tracking-wider text-sky-400">
            OPENBOX
          </span>
          <span className="text-slate-600">·</span>
          <span className="font-mono text-[10px] text-slate-300 truncate">
            {currentTool.cmd}
          </span>
        </div>

        <button
          type="button"
          onClick={onReturnToArcade}
          className="inline-flex items-center gap-1 rounded border border-sky-400/35 bg-sky-400/12 px-2 py-0.5 text-[10px] font-semibold text-sky-300 hover:bg-sky-400/20 whitespace-nowrap"
        >
          <ArrowLeft className="h-3 w-3" aria-hidden="true" />
          Exit Desktop
        </button>
      </div>

      {/* Miniature Workstation Split: Left Vertical Dock + Active Utility Window */}
      <div className="flex-1 flex min-h-0">
        <aside
          aria-label="Openbox desktop launcher"
          className="w-[116px] border-r border-white/[0.08] bg-[#0A0D12] p-2 flex flex-col gap-1 shrink-0 overflow-y-auto"
        >
          {DESKTOP_TOOLS.map((tool) => {
            const Icon = tool.icon;
            const active = activeTool === tool.id;
            return (
              <button
                key={tool.id}
                type="button"
                onClick={() => setActiveTool(tool.id)}
                className={`w-full flex items-center gap-2 rounded px-2 py-1.5 text-[11px] font-medium transition-colors text-left ${
                  active
                    ? 'bg-sky-400/16 text-sky-300'
                    : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span className="truncate">{tool.label}</span>
              </button>
            );
          })}

          <div className="mt-auto pt-2 border-t border-white/[0.06]">
            <button
              type="button"
              onClick={onReturnToArcade}
              className="w-full flex items-center gap-2 rounded px-2 py-1.5 text-[11px] text-slate-400 hover:text-amber-300 transition-colors"
            >
              <Power className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">Session</span>
            </button>
          </div>
        </aside>

        {/* Active Openbox Utility Pane */}
        <div className="flex-1 p-3.5 overflow-y-auto flex flex-col min-w-0">
          {activeTool === 'files' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between border-b border-white/[0.07] pb-2">
                <span className="font-mono text-[11px] font-semibold text-white">/roms (EASYROMS · exFAT)</span>
                <span className="font-mono text-[10px] text-slate-500">SIMULATED TREE</span>
              </div>
              <div className="divide-y divide-white/[0.05] text-xs font-mono">
                {[
                  { path: '/roms/gba/', note: 'Game Boy Advance · mgba_libretro' },
                  { path: '/roms/psx/', note: 'PlayStation · pcsx_rearmed' },
                  { path: '/roms/snes/', note: 'Super Nintendo · snes9x' },
                  { path: '/roms/nds/', note: 'Nintendo DS · drastic.sh' },
                  { path: '/roms/psp/', note: 'PlayStation Portable · PPSSPPSDL' },
                  { path: '/roms/music/', note: 'Local FLAC / MP3 / OGG · MPD' },
                  { path: '/roms/saves/', note: 'Isolated save data & states' },
                ].map((dir) => (
                  <div key={dir.path} className="py-2 flex items-center justify-between gap-2">
                    <span className="text-sky-300">{dir.path}</span>
                    <span className="text-[10px] text-slate-400 truncate">{dir.note}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTool === 'terminal' && (
            <div className="flex-1 flex flex-col space-y-2.5">
              <div className="flex-1 rounded border border-white/[0.08] bg-[#05070A] p-3 font-mono text-[10px] leading-relaxed text-slate-300 space-y-1 overflow-y-auto">
                {terminalLines.map((line, i) => (
                  <p key={i} className={line.startsWith('nova@') ? 'text-sky-400' : 'text-slate-300'}>
                    {line}
                  </p>
                ))}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    runSimulatedCmd(
                      'systemctl status nova-session.service',
                      'active (running) · After=r36-config.service · Desktop on-demand'
                    )
                  }
                  className="rounded border border-white/10 bg-[#0D1118] px-2 py-1 font-mono text-[10px] text-slate-300 hover:border-sky-400/50"
                >
                  systemctl status
                </button>
                <button
                  type="button"
                  onClick={() =>
                    runSimulatedCmd(
                      'free -h',
                      'SIMULATED HOST: Physical 1 GB RAM + ZRam check pending R36 Ultra probe'
                    )
                  }
                  className="rounded border border-white/10 bg-[#0D1118] px-2 py-1 font-mono text-[10px] text-slate-300 hover:border-sky-400/50"
                >
                  free -h
                </button>
              </div>
            </div>
          )}

          {activeTool === 'downloads' && (
            <div className="space-y-2.5">
              <p className="font-mono text-[11px] font-semibold text-white border-b border-white/[0.07] pb-2">
                /home/nova/Downloads
              </p>
              <p className="text-xs text-slate-400 leading-relaxed">
                Empty staging directory. User-downloaded archives and local backups stay separated from system partitions (<span className="font-mono text-slate-300">LABEL=ROOTFS</span>) and ROM storage (<span className="font-mono text-slate-300">/roms</span>).
              </p>
            </div>
          )}

          {activeTool === 'browser' && (
            <div className="space-y-2.5">
              <p className="font-mono text-[11px] font-semibold text-white border-b border-white/[0.07] pb-2">
                On-Demand Web Browser (1 GB RAM Guarded)
              </p>
              <p className="text-xs text-slate-300 leading-relaxed">
                Browser processes are never preloaded at boot. Launching a web session pauses background artwork scraping and requires ZRam swap verification on physical 1 GB RAM hardware.
              </p>
              <p className="font-mono text-[10px] text-amber-300">
                STATUS: Hardware browser RAM benchmark pending physical R36 Ultra testing.
              </p>
            </div>
          )}

          {activeTool === 'network' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-white/[0.07] pb-2">
                <span className="font-mono text-[11px] font-semibold text-white">NetworkManager (nmtui)</span>
                <span className="font-mono text-[10px] text-amber-300">SIMULATED</span>
              </div>
              <div className="flex items-center justify-between rounded border border-white/[0.08] bg-[#0D1118] p-3">
                <div>
                  <p className="text-xs font-medium text-white">Wi-Fi Radio</p>
                  <p className="text-[11px] text-slate-400">
                    Physical chipset ID pending <span className="font-mono">nova-r36ultra-probe.sh</span>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onToggleWifi}
                  className={`rounded px-2.5 py-1 font-mono text-[10px] font-semibold ${
                    wifiEnabled
                      ? 'bg-sky-400 text-slate-950'
                      : 'border border-white/15 text-slate-300'
                  }`}
                >
                  {wifiEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>
          )}

          {activeTool === 'audio' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between border-b border-white/[0.07] pb-2">
                <span className="font-mono text-[11px] font-semibold text-white">ALSA Mixer · RK817 SPK_HP</span>
                <span className="font-mono text-[10px] text-amber-300">SIMULATED</span>
              </div>
              <div className="space-y-2 rounded border border-white/[0.08] bg-[#0D1118] p-3">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">Master Playback</span>
                  <span className="font-mono text-sky-300 tabular-nums">{volumePercent}%</span>
                </div>
                <input
                  type="range"
                  aria-label="Desktop ALSA master volume"
                  min={0}
                  max={100}
                  value={volumePercent}
                  onChange={(e) => onChangeVolume(Number(e.target.value))}
                  className="w-full h-1.5 accent-sky-400"
                />
                <p className="text-[10px] text-slate-400">
                  Route: <span className="font-mono">SPK_HP</span> (from audited <span className="font-mono">r36_config.sh</span>).
                </p>
              </div>
            </div>
          )}

          {activeTool === 'settings' && (
            <div className="space-y-3">
              <p className="font-mono text-[11px] font-semibold text-white border-b border-white/[0.07] pb-2">
                NOVA System Settings (Host Preview)
              </p>
              <div className="space-y-2 rounded border border-white/[0.08] bg-[#0D1118] p-3">
                <div className="flex justify-between text-xs">
                  <span className="text-slate-300">Display Backlight (Simulated)</span>
                  <span className="font-mono text-sky-300 tabular-nums">{brightnessPercent}%</span>
                </div>
                <input
                  type="range"
                  aria-label="Simulated display backlight"
                  min={15}
                  max={100}
                  value={brightnessPercent}
                  onChange={(e) => onChangeBrightness(Number(e.target.value))}
                  className="w-full h-1.5 accent-sky-400"
                />
              </div>
              <div className="rounded border border-white/[0.08] bg-[#0D1118] p-3 text-[11px] space-y-1">
                <p className="font-medium text-white">Hardware Safety Lock</p>
                <p className="text-slate-400">
                  Joystick RGB LEDs:{' '}
                  <span className="font-mono text-rose-400">
                    {ledHardwareVerified ? 'Verified' : 'Disabled (Safe-Off)'}
                  </span>
                </p>
                <p className="text-slate-400">
                  Gamepad Map: <span className="font-mono text-slate-300">GO-Super Gamepad (dArkOSRE-R36)</span>
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
