import { AlertTriangle, CheckCircle2, CircleDashed, ArrowRight, ShieldAlert, HardDrive } from 'lucide-react';
import { HOST_CAPABILITIES, SUBSYSTEM_MATRIX, UPSTREAM_REPO_META } from '../data/phase1AuditData';
import type { ParsedHardwareEvidence } from '../utils/evidenceParser';

interface OverviewSectionProps {
  parsedEvidence: ParsedHardwareEvidence;
  onNavigate: (tab: 'overview' | 'hardware' | 'upstream' | 'evidence') => void;
}

export function OverviewSection({ parsedEvidence, onNavigate }: OverviewSectionProps) {
  const needsProofCount = SUBSYSTEM_MATRIX.filter(
    (s) => s.status === 'unknown' || s.status === 'inferred' || s.status === 'unsupported'
  ).length;
  const verifiedUpstreamCount = SUBSYSTEM_MATRIX.filter(
    (s) =>
      s.status === 'physically-verified' ||
      s.status === 'source-verified' ||
      s.status === 'device-tree-verified'
  ).length;

  return (
    <div className="space-y-8">
      {/* Hero Summary — Single focal anchor */}
      <section className="border-b border-white/[0.08] pb-8">
        <p className="text-xs font-medium text-sky-400 tracking-wide">
          Phase 1 · Read-Only Hardware &amp; Repository Audit
        </p>
        <div className="mt-2 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white">
              R36 Ultra Hardware Baseline &amp; Upstream Reuse Audit
            </h1>
            <p className="mt-2.5 text-sm sm:text-[15px] leading-relaxed text-slate-400">
              Read-only audit of <span className="font-mono text-slate-200">{UPSTREAM_REPO_META.repo}</span>{' '}
              against target candidate <span className="font-mono text-slate-200">{UPSTREAM_REPO_META.targetBoardCandidate}</span>.
              No firmware image has been generated and no storage devices have been touched. Supply the minimum
              hardware evidence below before advancing to Phase 2.
            </p>
          </div>
          <div className="shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('evidence')}
              className="inline-flex items-center gap-2 rounded-lg bg-sky-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 whitespace-nowrap shrink-0"
            >
              Submit Hardware Evidence
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </section>

      {/* 4-column Factual Audit KPI Strip — Flat, single-elevation hairline dividers */}
      <section aria-label="Audit metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5">
          <p className="text-xs font-medium text-slate-400">Phase 2 Gate Readiness</p>
          <p className="mt-2 text-2xl font-semibold text-white tabular-nums">
            {parsedEvidence.verifiedCount} / {parsedEvidence.totalRequiredCount}
          </p>
          <p className="mt-1.5 text-xs text-slate-400">
            {parsedEvidence.readyForPhase2
              ? 'All mandatory Phase 1 gates satisfied'
              : 'Blocked on target hardware proof'}
          </p>
        </div>

        <div className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5">
          <p className="text-xs font-medium text-slate-400">Subsystems Needing Proof</p>
          <p className="mt-2 text-2xl font-semibold text-amber-400 tabular-nums">
            {needsProofCount} <span className="text-sm font-normal text-slate-500">of {SUBSYSTEM_MATRIX.length}</span>
          </p>
          <p className="mt-1.5 text-xs text-slate-400">
            {verifiedUpstreamCount} verified or beta upstream
          </p>
        </div>

        <div className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5">
          <p className="text-xs font-medium text-slate-400">Critical Upstream DTB Gap</p>
          <p className="mt-2 font-mono text-base font-semibold text-rose-400">
            V1.4 Absent in Git
          </p>
          <p className="mt-1.5 text-xs text-slate-400">
            Git main has <span className="font-mono text-slate-300">GR36-MB V1.1</span> only
          </p>
        </div>

        <div className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5">
          <p className="text-xs font-medium text-slate-400">Image Build Capability</p>
          <p className="mt-2 text-base font-semibold text-slate-100">
            External Linux Host
          </p>
          <p className="mt-1.5 text-xs text-slate-400">
            gVisor lacks <span className="font-mono text-slate-300">/dev/loop*</span> &amp; kpartx
          </p>
        </div>
      </section>

      {/* Two-Column Split: Gate Checklist + Critical Blocker Callout */}
      <section className="grid grid-cols-1 gap-8 xl:grid-cols-12">
        <div className="xl:col-span-7">
          <div className="flex items-center justify-between gap-4 pb-3 border-b border-white/[0.08]">
            <div>
              <h2 className="text-base font-semibold text-white">Phase 1 to Phase 2 Gate Checklist</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Every required item must be backed by physical device evidence before Phase 2 architecture lock.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('evidence')}
              className="text-xs font-medium text-sky-400 hover:text-sky-300 transition-colors whitespace-nowrap shrink-0"
            >
              Open Intake
            </button>
          </div>

          <ul className="divide-y divide-white/[0.06] mt-1">
            {parsedEvidence.gateChecks.map((gate) => (
              <li key={gate.id} className="py-3.5 flex items-start gap-3">
                <span className="mt-0.5 shrink-0" aria-hidden="true">
                  {gate.status === 'verified' ? (
                    <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  ) : gate.status === 'warning' ? (
                    <AlertTriangle className="h-4 w-4 text-amber-400" />
                  ) : (
                    <CircleDashed className="h-4 w-4 text-slate-500" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                    <p className="text-sm font-medium text-slate-100">{gate.label}</p>
                    <span
                      className={`text-xs font-medium ${
                        gate.status === 'verified'
                          ? 'text-emerald-400'
                          : gate.status === 'warning'
                            ? 'text-amber-400'
                            : 'text-slate-400'
                      }`}
                    >
                      {gate.status === 'verified'
                        ? 'Verified'
                        : gate.status === 'warning'
                          ? 'Review Required'
                          : gate.requiredForPhase2
                            ? 'Missing · Blocking'
                            : 'Optional'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">{gate.detail}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>

        {/* Right Column: Safety & Honesty Boundaries */}
        <div className="xl:col-span-5 space-y-6">
          <div className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5">
            <div className="flex items-center gap-2.5 text-amber-400">
              <ShieldAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-white">Critical Safety Boundaries</h2>
            </div>
            <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-300">
              <li>
                <span className="font-medium text-white">Never confuse R36 Ultra with R36 Ultra X:</span>{' '}
                Confirm board silkscreen <span className="font-mono text-slate-200">GR36S-MB V1.4-2025-07-30</span>{' '}
                before choosing any DTB.
              </li>
              <li>
                <span className="font-medium text-white">Do not reuse GR36-MB V1.1 DTBs blindly:</span>{' '}
                Git <span className="font-mono text-slate-200">main</span> only contains V1.1 DTBs; panel DSI init,
                audio GPIOs, and battery OCV curves vary across revisions.
              </li>
              <li>
                <span className="font-medium text-white">Preserve original microSD &amp; internal storage:</span>{' '}
                Always archive stock <span className="font-mono text-slate-200">BOOT</span> files and test exclusively on
                a separate 32 GB microSD card.
              </li>
              <li>
                <span className="font-medium text-white">No invented LED GPIO mappings:</span>{' '}
                Upstream beta explicitly confirms no joystick LED support on R36 Ultra.
              </li>
            </ul>
            <div className="mt-4 pt-3 border-t border-white/[0.06] flex items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('upstream')}
                className="text-xs font-medium text-sky-400 hover:text-sky-300 transition-colors"
              >
                Inspect Upstream Audit
              </button>
              <span className="text-slate-600" aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() => onNavigate('hardware')}
                className="text-xs font-medium text-slate-300 hover:text-white transition-colors"
              >
                View Full Matrix
              </button>
            </div>
          </div>

          <div className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5">
            <div className="flex items-center gap-2.5 text-sky-400">
              <HardDrive className="h-4 w-4 shrink-0" aria-hidden="true" />
              <h2 className="text-sm font-semibold text-white">Minimum Missing Evidence</h2>
            </div>
            <ol className="mt-3 space-y-2 text-xs leading-relaxed text-slate-300 list-decimal list-inside">
              <li>
                Stock microSD <span className="font-mono text-slate-200">*.dtb</span> files and{' '}
                <span className="font-mono text-slate-200">boot.ini</span> (read-only copy).
              </li>
              <li>
                Output of <span className="font-mono text-slate-200">nova-r36ultra-probe.sh</span> (kernel,{' '}
                <span className="font-mono text-slate-200">/proc/cpuinfo</span>,{' '}
                <span className="font-mono text-slate-200">/proc/meminfo</span>,{' '}
                <span className="font-mono text-slate-200">lsusb</span>,{' '}
                <span className="font-mono text-slate-200">aplay -l</span>,{' '}
                <span className="font-mono text-slate-200">/sys/class/drm</span>,{' '}
                <span className="font-mono text-slate-200">/sys/class/leds</span>).
              </li>
              <li>
                Confirmation of your separate <span className="font-mono text-slate-200">x86_64</span> Linux build host
                and dedicated test microSD card.
              </li>
            </ol>
          </div>
        </div>
      </section>

      {/* Environment Capability Honesty Table */}
      <section>
        <div className="pb-3 border-b border-white/[0.08]">
          <h2 className="text-base font-semibold text-white">Build Environment Capability Audit</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            Verified directly inside this container (<span className="font-mono text-slate-300">Linux 4.19.0-gvisor x86_64</span>).
            Raw flashable <span className="font-mono text-slate-300">.img.xz</span> assembly requires a separate Linux host.
          </p>
        </div>

        <div className="overflow-x-auto mt-2">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/[0.08] text-xs font-medium text-slate-400">
                <th className="py-3 pr-4">Capability</th>
                <th className="py-3 px-4">AI Studio Host</th>
                <th className="py-3 px-4">Observed Check</th>
                <th className="py-3 pl-4">Workflow Allocation</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-xs">
              {HOST_CAPABILITIES.map((row) => (
                <tr key={row.capability} className="hover:bg-white/[0.02] transition-colors">
                  <td className="py-3 pr-4 font-medium text-slate-100 whitespace-nowrap">{row.capability}</td>
                  <td className="py-3 px-4 whitespace-nowrap">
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
                  <td className="py-3 px-4 font-mono text-[11px] text-slate-400">{row.observedOutput}</td>
                  <td className="py-3 pl-4 text-slate-300">{row.phaseImpact}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
