import { useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Cpu,
  FileDiff,
  GitBranch,
  Terminal,
  Gamepad2,
  Download,
} from 'lucide-react';
import { PROBE_SCRIPT_CONTENT } from './data/phase1AuditData';
import {
  parseHardwareProbe,
  type ManualArtifactConfirmations,
} from './utils/evidenceParser';
import { MasterDashboardSection } from './components/MasterDashboardSection';
import { HardwareMatrixSection } from './components/HardwareMatrixSection';
import { DtbInspectorSection } from './components/DtbInspectorSection';
import { UpstreamAuditSection } from './components/UpstreamAuditSection';
import { EvidenceIntakeSection } from './components/EvidenceIntakeSection';
import { NovaSimulatorSection } from './components/NovaSimulatorSection';

type ActiveSection = 'dashboard' | 'hardware' | 'dtb' | 'upstream' | 'evidence' | 'simulator';

const NAV_ITEMS: { id: ActiveSection; label: string; breadcrumb: string; icon: typeof LayoutDashboard }[] = [
  { id: 'dashboard', label: 'Master Status', breadcrumb: 'Master Development Dashboard', icon: LayoutDashboard },
  { id: 'dtb', label: 'Cross-OS & DTB', breadcrumb: 'EmuELEC vs ArkOS DTB Inspector', icon: FileDiff },
  { id: 'hardware', label: 'Hardware Matrix', breadcrumb: 'Hardware Compatibility', icon: Cpu },
  { id: 'upstream', label: 'Upstream Audit', breadcrumb: 'dArkOSRE-R36 Audit', icon: GitBranch },
  { id: 'evidence', label: 'Evidence Intake', breadcrumb: 'Read-Only Probe & Gate', icon: Terminal },
  { id: 'simulator', label: '720×720 Preview', breadcrumb: 'NOVA OS Host Simulator', icon: Gamepad2 },
];

export default function App() {
  const [activeSection, setActiveSection] = useState<ActiveSection>('dashboard');
  const [probeText, setProbeText] = useState<string>('');
  const [artifacts, setArtifacts] = useState<ManualArtifactConfirmations>({
    hasStockDtbArchive: false,
    hasSilkscreenCheck: false,
    hasSeparateTestSdCard: false,
    hasLinuxBuildHost: false,
  });

  const parsedEvidence = useMemo(
    () => parseHardwareProbe(probeText, artifacts),
    [probeText, artifacts]
  );

  const handleAnalyze = (nextText: string, nextArtifacts: ManualArtifactConfirmations) => {
    setProbeText(nextText);
    setArtifacts(nextArtifacts);
  };

  const handleDownloadProbeScript = () => {
    const blob = new Blob([PROBE_SCRIPT_CONTENT], { type: 'text/x-shellscript' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nova-r36ultra-probe.sh';
    a.click();
    URL.revokeObjectURL(url);
  };

  const activeNav = NAV_ITEMS.find((item) => item.id === activeSection) ?? NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#090B0F] text-[#E6EAF2] flex flex-col md:flex-row">
      {/* Desktop Sidebar Navigation (256px) */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 border-r border-white/[0.08] bg-[#0D1016]">
        <div className="h-14 px-5 flex items-center border-b border-white/[0.08]">
          <span className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0">
            NOVA OS
          </span>
        </div>

        <nav aria-label="NOVA OS Workbench sections" className="flex-1 px-3 py-4 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-sky-500/12 text-sky-300'
                    : 'text-slate-400 hover:bg-white/[0.04] hover:text-slate-100'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="px-5 py-4 border-t border-white/[0.08] text-xs text-slate-400 space-y-1">
          <p className="font-medium text-slate-300">Target Board</p>
          <p className="font-mono text-[11px] text-slate-400">GR36S-MB V1.4-2025-07-30</p>
          <p className="text-[11px] text-slate-500 pt-1 tabular-nums">
            Phase 2 Gate: {parsedEvidence.verifiedCount} / {parsedEvidence.totalRequiredCount}
          </p>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex-1 md:pl-64 flex flex-col min-w-0">
        {/* Top Bar Contract: Breadcrumb on left, 1 primary CTA on right */}
        <header className="sticky top-0 z-20 h-14 border-b border-white/[0.08] bg-[#090B0F]/95 backdrop-blur-sm px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 text-sm min-w-0">
            <span className="font-bold tracking-tight text-white md:hidden whitespace-nowrap shrink-0">
              NOVA OS
            </span>
            <span className="text-slate-600 md:hidden" aria-hidden="true">/</span>
            <span className="hidden md:inline text-slate-500 whitespace-nowrap shrink-0">
              R36 Ultra
            </span>
            <span className="hidden md:inline text-slate-600" aria-hidden="true">/</span>
            <span className="font-medium text-slate-100 truncate">{activeNav.breadcrumb}</span>
          </div>

          <button
            type="button"
            onClick={handleDownloadProbeScript}
            className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Download Probe Script
          </button>
        </header>

        {/* Mobile Section Switcher */}
        <nav
          aria-label="Mobile sections"
          className="md:hidden border-b border-white/[0.08] bg-[#0D1016] px-4 py-2 flex items-center gap-1 overflow-x-auto"
        >
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveSection(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active ? 'bg-sky-500/15 text-sky-300' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 py-8">
          {activeSection === 'dashboard' && (
            <MasterDashboardSection
              parsedEvidence={parsedEvidence}
              onNavigate={setActiveSection}
            />
          )}
          {activeSection === 'dtb' && <DtbInspectorSection />}
          {activeSection === 'hardware' && <HardwareMatrixSection />}
          {activeSection === 'upstream' && <UpstreamAuditSection />}
          {activeSection === 'evidence' && (
            <EvidenceIntakeSection
              probeText={probeText}
              artifacts={artifacts}
              parsedEvidence={parsedEvidence}
              onAnalyze={handleAnalyze}
              onDownloadProbeScript={handleDownloadProbeScript}
            />
          )}
          {activeSection === 'simulator' && <NovaSimulatorSection />}
        </main>
      </div>
    </div>
  );
}
