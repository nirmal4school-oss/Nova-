import { AlertTriangle, CheckCircle2, Clock, ShieldAlert, ArrowRight } from 'lucide-react';
import {
  HOST_CAPABILITIES,
  MASTER_PHASES,
  SUBSYSTEM_MATRIX,
  type PhaseStatus,
} from '../data/phase1AuditData';
import type { ParsedHardwareEvidence } from '../utils/evidenceParser';

type TabKey = 'dashboard' | 'hardware' | 'dtb' | 'upstream' | 'evidence' | 'simulator';

interface MasterDashboardSectionProps {
  parsedEvidence: ParsedHardwareEvidence;
  onNavigate: (tab: TabKey) => void;
}

function phaseStatusColor(status: PhaseStatus): string {
  switch (status) {
    case 'VERIFIED ON HARDWARE':
      return 'text-emerald-400';
    case 'TESTED':
      return 'text-sky-400';
    case 'IMPLEMENTED':
      return 'text-cyan-300';
    case 'IN PROGRESS':
      return 'text-amber-300';
    case 'BLOCKED':
      return 'text-rose-400';
    default:
      return 'text-slate-400';
  }
}

export function MasterDashboardSection({
  parsedEvidence,
  onNavigate,
}: MasterDashboardSectionProps) {
  const testedPhases = MASTER_PHASES.filter((p) => p.status === 'TESTED' || p.status === 'IMPLEMENTED').length;
  const blockedPhases = MASTER_PHASES.filter((p) => p.status === 'BLOCKED').length;
  const physicalVerifiedCount = SUBSYSTEM_MATRIX.filter((s) => s.status === 'physically-verified').length;

  return (
    <div className="space-y-8">
      {/* Executive Header */}
      <section className="border-b border-white/[0.08] pb-7">
        <p className="text-xs font-medium text-sky-400 tracking-wide">
          NOVA OS Engineering Console · Phases 1–8 Status &amp; Hardware Readiness
        </p>
        <div className="mt-2 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              R36 Ultra Master Development Dashboard
            </h1>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-400">
              Hardware-independent Arcade, Music, Desktop, Onboarding, and x86_64 Build System components are
              implemented and unit-tested. Physical firmware flashing remains explicitly{' '}
              <span className="font-semibold text-rose-400">BLOCKED</span> until binary{' '}
              <span className="font-mono text-slate-200">rk3326-evb-lp3-v12-linux.dtb</span> and live R36 Ultra
              probe output are verified.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('dtb')}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 whitespace-nowrap shrink-0"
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
          <p className="text-xs font-medium text-slate-400">Software Phases Built</p>
          <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
            {testedPhases} <span className="text-sm font-normal text-slate-500">of 8</span>
          </p>
          <p className="mt-1.5 text-xs text-slate-400">
            {blockedPhases} hardware/host blocked · 0 hardware verified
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
            Display, controls &amp; audio confirmed on EmuELEC
          </p>
        </div>

        <div className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5">
          <p className="text-xs font-medium text-slate-400">Flashable Image Status</p>
          <p className="mt-2 font-mono text-sm font-semibold text-amber-400">
            NOT BUILT YET
          </p>
          <p className="mt-1.5 text-xs text-slate-400">
            Requires x86_64 Linux host + verified DTB
          </p>
        </div>
      </section>

      {/* Eight-Phase Engineering Table */}
      <section>
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
          <div>
            <h2 className="text-base font-semibold text-white">Eight-Phase Development Ledger</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Synced with <span className="font-mono text-slate-300">documentation/NOVA-OS-MASTER-STATUS.md</span>.
              Distinguishes <span className="text-slate-200">IMPLEMENTED</span>, <span className="text-sky-400">TESTED</span>, and{' '}
              <span className="text-emerald-400">VERIFIED ON HARDWARE</span>.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('simulator')}
            className="text-xs font-medium text-sky-400 hover:text-sky-300 transition-colors whitespace-nowrap"
          >
            Open 720x720 Simulator
          </button>
        </div>

        <div className="overflow-x-auto mt-3 rounded-lg border border-white/[0.08] bg-[#11151C]">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] text-xs font-medium text-slate-400">
                <th className="py-3 pl-4 pr-3">Phase</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-3">HW Verified</th>
                <th className="py-3 px-3">Automated Checks</th>
                <th className="py-3 pl-3 pr-4">Active Blocker / Next Gate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs">
              {MASTER_PHASES.map((phase) => (
                <tr key={phase.number} className="hover:bg-white/[0.02] transition-colors">
                  <td className="py-3.5 pl-4 pr-3 align-top">
                    <p className="font-semibold text-slate-100 tabular-nums">
                      0{phase.number}. {phase.title}
                    </p>
                    <p className="mt-1 font-mono text-[11px] text-slate-500">
                      {phase.deliverables.slice(0, 2).join(' · ')}
                      {phase.deliverables.length > 2 ? ` (+${phase.deliverables.length - 2})` : ''}
                    </p>
                  </td>
                  <td className="py-3.5 px-3 align-top whitespace-nowrap">
                    <span className={`font-semibold ${phaseStatusColor(phase.status)}`}>
                      {phase.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 align-top whitespace-nowrap text-slate-400">
                    {phase.hardwareVerified ? (
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" /> Yes
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <Clock className="h-3.5 w-3.5" aria-hidden="true" /> Pending
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-3 align-top text-slate-300 max-w-xs">
                    {phase.testSummary}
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

      {/* Bottom Split: Explicit Phase 2 Readiness Decision + Build Host Audit */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <div className="xl:col-span-5 rounded-lg border border-white/[0.08] bg-[#11151C] p-5 space-y-3">
          <div className="flex items-center gap-2 text-rose-400">
            <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-white">Explicit Phase 2 Readiness Decision</h2>
          </div>
          <p className="text-xs leading-relaxed text-slate-300">
            <span className="font-semibold text-rose-400">HOLD / BLOCKED FOR HARDWARE FLASHING:</span>{' '}
            EmuELEC proving display, controls, and audio work with{' '}
            <span className="font-mono text-slate-200">rk3326-evb-lp3-v12-linux.dtb</span> does{' '}
            <span className="font-medium text-white">not</span> prove that DTB is drop-in compatible with an ArkOS/Debian
            kernel (especially given <span className="font-mono text-amber-300">fbcon=rotate:3</span> vs{' '}
            <span className="font-mono text-slate-200">rotate:0</span>).
          </p>
          <ul className="space-y-1.5 text-xs text-slate-400 list-disc list-inside">
            <li>Upload binary <span className="font-mono text-slate-200">rk3326-evb-lp3-v12-linux.dtb</span> into DTB Inspector.</li>
            <li>Run <span className="font-mono text-slate-200">nova-r36ultra-probe.sh</span> over EmuELEC SSH or ArkOS.</li>
            <li>Confirm external <span className="font-mono text-slate-200">x86_64</span> Linux build host &amp; separate test card.</li>
          </ul>
          <div className="pt-2 flex items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate('evidence')}
              className="text-xs font-medium text-sky-400 hover:text-sky-300 transition-colors"
            >
              Submit Probe Evidence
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
            <h2 className="text-sm font-semibold text-white">Current Host Build Capability Audit</h2>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] text-slate-400">
                  <th className="py-2 pr-3">Capability</th>
                  <th className="py-2 px-3">Status</th>
                  <th className="py-2 pl-3">Impact</th>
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
