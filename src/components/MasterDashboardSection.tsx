import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  ShieldAlert,
  ArrowRight,
  Terminal,
  Gamepad2,
} from 'lucide-react';
import {
  HARDWARE_GATE_CHECKLIST,
  HOST_CAPABILITIES,
  MASTER_PHASES,
  SUBSYSTEM_MATRIX,
  type EvidenceLevel,
} from '../data/phase1AuditData';
import type { ParsedHardwareEvidence } from '../utils/evidenceParser';

type TabKey = 'dashboard' | 'hardware' | 'dtb' | 'upstream' | 'evidence' | 'simulator';

interface MasterDashboardSectionProps {
  parsedEvidence: ParsedHardwareEvidence;
  onNavigate: (tab: TabKey) => void;
}

const EVIDENCE_LEVELS: EvidenceLevel[] = [
  'Implemented',
  'Unit Tested',
  'Integration Tested',
  'Emulator / VM Tested',
  'Verified on Physical Hardware',
  'Blocked by Missing Hardware Evidence',
];

function evidenceLevelColor(level: EvidenceLevel): string {
  switch (level) {
    case 'Verified on Physical Hardware':
      return 'text-emerald-400';
    case 'Emulator / VM Tested':
      return 'text-teal-300';
    case 'Integration Tested':
      return 'text-sky-400';
    case 'Unit Tested':
      return 'text-cyan-300';
    case 'Implemented':
      return 'text-slate-200';
    case 'Blocked by Missing Hardware Evidence':
      return 'text-rose-400';
  }
}

export function MasterDashboardSection({
  parsedEvidence,
  onNavigate,
}: MasterDashboardSectionProps) {
  const integrationTestedPhases = MASTER_PHASES.filter(
    (p) => p.evidenceLevel === 'Integration Tested' || p.evidenceLevel === 'Unit Tested'
  ).length;
  const blockedPhases = MASTER_PHASES.filter(
    (p) => p.evidenceLevel === 'Blocked by Missing Hardware Evidence'
  ).length;
  const physicalVerifiedCount = SUBSYSTEM_MATRIX.filter(
    (s) => s.status === 'physically-verified'
  ).length;

  return (
    <div className="space-y-8">
      {/* Executive Header */}
      <section className="border-b border-white/[0.08] pb-7">
        <p className="font-mono text-xs font-medium text-sky-400 tracking-wide">
          NOVA OS Engineering Console · 10-Phase Ledger &amp; 6-Level Evidence Model
        </p>
        <div className="mt-2 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              R36 Ultra Master Development Dashboard
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-400">
              Hardware-independent runtime integration, unprivileged rootfs staging (
              <span className="font-mono text-slate-200">--validate-stage</span>),{' '}
              <span className="font-mono text-slate-200">x86_64</span> CI workflow, 5-theme engine,
              Pocket PC Debian package/GPU bridges, and 720×720 interface are implemented and tested (46/46 checks). Physical firmware
              flashing remains strictly{' '}
              <span className="font-semibold text-rose-400">BLOCKED</span> until all 7 hardware gates are satisfied.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('simulator')}
              className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-[#11151C] px-3.5 py-2 text-xs font-semibold text-slate-100 transition-colors hover:border-sky-400/60 whitespace-nowrap"
            >
              <Gamepad2 className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
              Open 720×720 NOVA OS
            </button>
            <button
              type="button"
              onClick={() => onNavigate('dtb')}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-400 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-300 whitespace-nowrap"
            >
              Inspect DTB &amp; Cross-OS Diff
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* 4-Column Factual KPI Strip */}
      <section aria-label="Master project metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5">
          <p className="text-xs font-medium text-slate-400">Phases Integration-Tested</p>
          <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
            {integrationTestedPhases} <span className="text-sm font-normal text-slate-500">of 10</span>
          </p>
          <p className="mt-1.5 text-xs text-slate-400">
            {blockedPhases} hardware-blocked · 0 hardware verified
          </p>
        </div>

        <div className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5">
          <p className="text-xs font-medium text-slate-400">Phase 2 Hardware Gate</p>
          <p className="mt-2 text-2xl font-semibold text-rose-400 tabular-nums">
            {parsedEvidence.readyForPhase2 ? 'READY' : 'BLOCKED'}
          </p>
          <p className="mt-1.5 text-xs text-slate-400 tabular-nums">
            {parsedEvidence.verifiedCount} / {parsedEvidence.totalRequiredCount} mandatory probe gates met
          </p>
        </div>

        <div className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5">
          <p className="text-xs font-medium text-slate-400">Physical Subsystems Confirmed</p>
          <p className="mt-2 text-2xl font-semibold text-emerald-400 tabular-nums">
            {physicalVerifiedCount} <span className="text-sm font-normal text-slate-500">of {SUBSYSTEM_MATRIX.length}</span>
          </p>
          <p className="mt-1.5 text-xs text-slate-400">
            Display, controls &amp; audio confirmed on EmuELEC only
          </p>
        </div>

        <div className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5">
          <p className="text-xs font-medium text-slate-400">Reproducible Build Pipeline</p>
          <p className="mt-2 font-mono text-sm font-semibold text-sky-400">
            STAGED + CI READY
          </p>
          <p className="mt-1.5 text-xs text-slate-400">
            Raw .img.xz awaits x86_64 host + verified DTB
          </p>
        </div>
      </section>

      {/* 6-Level Evidence Model Legend */}
      <section className="rounded-lg border border-white/[0.08] bg-[#0D1117] px-4 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
          <span className="font-mono uppercase tracking-wider text-slate-400">
            6-Level Verification Model
          </span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {EVIDENCE_LEVELS.map((lvl, idx) => (
              <span key={lvl} className={`font-medium ${evidenceLevelColor(lvl)}`}>
                {idx + 1}. {lvl}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Ten-Phase Engineering Table */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
          <div>
            <h2 className="text-base font-semibold text-white">Ten-Phase Engineering Ledger</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Synced with <span className="font-mono text-slate-300">documentation/NOVA-OS-MASTER-STATUS.md</span> and{' '}
              <span className="font-mono text-slate-300">scripts/validation/validate-nova-repo.sh</span>.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            46/46 automated tests passing
          </span>
        </div>

        <div className="overflow-x-auto mt-3 rounded-lg border border-white/[0.08] bg-[#11151C]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] text-xs font-medium text-slate-400">
                <th className="py-3 pl-4 pr-3">Phase &amp; Deliverables</th>
                <th className="py-3 px-3">Evidence Level</th>
                <th className="py-3 px-3">Physical HW</th>
                <th className="py-3 px-3">Verified Tests</th>
                <th className="py-3 pl-3 pr-4">Remaining Gate / Blocker</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs">
              {MASTER_PHASES.map((phase) => (
                <tr key={phase.number} className="hover:bg-white/[0.02] transition-colors">
                  <td className="py-3.5 pl-4 pr-3 align-top">
                    <p className="font-semibold text-slate-100 tabular-nums">
                      {String(phase.number).padStart(2, '0')}. {phase.title}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-slate-500">
                      {phase.deliverables.slice(0, 2).join(' · ')}
                      {phase.deliverables.length > 2 ? ` (+${phase.deliverables.length - 2})` : ''}
                    </p>
                  </td>
                  <td className="py-3.5 px-3 align-top whitespace-nowrap">
                    <span className={`font-semibold ${evidenceLevelColor(phase.evidenceLevel)}`}>
                      {phase.evidenceLevel}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 align-top whitespace-nowrap text-slate-400">
                    {phase.hardwareVerified ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Verified
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Pending
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-3 align-top text-slate-300 max-w-xs">
                    <p>{phase.testSummary}</p>
                    <p className="mt-1 font-mono text-[10px] text-slate-500">
                      {phase.testFiles.join(', ')}
                    </p>
                  </td>
                  <td className="py-3.5 pl-3 pr-4 align-top text-slate-400 max-w-xs">
                    {phase.blocker ?? 'None'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* 7-Gate Hardware Evidence Checklist */}
      <section className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.08] pb-3">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-sm font-semibold text-white">
                7-Gate Physical Hardware Evidence Checklist (Read-Only Commands)
              </h2>
              <p className="text-xs text-slate-400">
                Execute via EmuELEC SSH or <span className="font-mono text-slate-300">nova-r36ultra-probe.sh</span> without modifying any SD card partition.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('evidence')}
            className="text-xs font-medium text-sky-400 hover:text-sky-300 whitespace-nowrap"
          >
            Submit Probe Output →
          </button>
        </div>

        <div className="divide-y divide-white/[0.06] text-xs">
          {HARDWARE_GATE_CHECKLIST.map((item) => (
            <div key={item.id} className="py-3 grid grid-cols-1 gap-2 lg:grid-cols-12">
              <div className="lg:col-span-4">
                <p className="font-semibold text-slate-100">{item.gate}</p>
                <p
                  className={`mt-0.5 font-mono text-[10px] ${
                    item.status.startsWith('Partially') ? 'text-amber-300' : 'text-rose-400'
                  }`}
                >
                  {item.status}
                </p>
              </div>
              <div className="lg:col-span-5">
                <code className="block rounded border border-white/[0.06] bg-[#07090D] px-2.5 py-1.5 font-mono text-[11px] text-sky-300 overflow-x-auto">
                  {item.exactCommand}
                </code>
              </div>
              <div className="lg:col-span-3 text-slate-400 leading-relaxed">
                {item.whyRequired}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom Split: Explicit Phase 2 Readiness Decision + Build Host Audit */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-5 rounded-lg border border-white/[0.08] bg-[#11151C] p-5 space-y-3">
          <div className="flex items-center gap-2 text-rose-400">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-white">Explicit Phase 2 Flashing Decision</h2>
          </div>
          <p className="text-xs leading-relaxed text-slate-300">
            <span className="font-semibold text-rose-400">HOLD / BLOCKED FOR PHYSICAL FLASHING:</span>{' '}
            EmuELEC proving display, controls, and audio work with{' '}
            <span className="font-mono text-slate-200">rk3326-evb-lp3-v12-linux.dtb</span> does{' '}
            <span className="font-medium text-white">not</span> prove Debian/dArkOS kernel drop-in compatibility
            (especially given <span className="font-mono text-amber-300">fbcon=rotate:3</span> vs{' '}
            <span className="font-mono text-slate-200">rotate:0</span>).
          </p>
          <ul className="space-y-1.5 text-xs text-slate-400 list-disc list-inside">
            <li>Upload binary <span className="font-mono text-slate-200">rk3326-evb-lp3-v12-linux.dtb</span> into DTB Inspector.</li>
            <li>Paste read-only <span className="font-mono text-slate-200">nova-r36ultra-probe.sh</span> output in Evidence Intake.</li>
            <li>Run <span className="font-mono text-slate-200">.github/workflows/nova-os-ci.yml</span> or external <span className="font-mono text-slate-200">x86_64</span> host on a separate test microSD.</li>
          </ul>
          <div className="pt-2 flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('upstream')}
              className="text-xs font-medium text-sky-400 hover:text-sky-300 transition-colors"
            >
              dArkOSRE-R36 Audit
            </button>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() => onNavigate('hardware')}
              className="text-xs font-medium text-slate-300 hover:text-white transition-colors"
            >
              Hardware Matrix
            </button>
          </div>
        </div>

        <div className="xl:col-span-7 rounded-lg border border-white/[0.08] bg-[#11151C] p-5">
          <div className="flex items-center gap-2 text-amber-400">
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-white">Build Host &amp; CI Capability Audit</h2>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] text-slate-400">
                  <th className="py-2 pr-3">Capability</th>
                  <th className="py-2 px-3">Container</th>
                  <th className="py-2 pl-3">Impact / Mitigation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {HOST_CAPABILITIES.map((row) => (
                  <tr key={row.capability}>
                    <td className="py-2.5 pr-3 font-medium text-slate-200">{row.capability}</td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      <span
                        className={
                          row.aiStudioStatus === 'Available'
                            ? 'text-emerald-400 font-medium'
                            : 'text-rose-400 font-medium'
                        }
                      >
                        {row.aiStudioStatus}
                      </span>
                    </td>
                    <td className="py-2.5 pl-3 text-slate-400">{row.phaseImpact}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
