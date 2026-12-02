import { useState, type ChangeEvent } from 'react';
import {
  Copy,
  Check,
  Download,
  Upload,
  AlertTriangle,
  CheckCircle2,
  ShieldAlert,
  RotateCcw,
} from 'lucide-react';
import {
  EXAMPLE_SYNTHETIC_PROBE,
  PROBE_SCRIPT_CONTENT,
} from '../data/phase1AuditData';
import type {
  ManualArtifactConfirmations,
  ParsedHardwareEvidence,
} from '../utils/evidenceParser';

interface EvidenceIntakeSectionProps {
  probeText: string;
  artifacts: ManualArtifactConfirmations;
  parsedEvidence: ParsedHardwareEvidence;
  onAnalyze: (text: string, artifacts: ManualArtifactConfirmations) => void;
  onDownloadProbeScript: () => void;
}

export function EvidenceIntakeSection({
  probeText,
  artifacts,
  parsedEvidence,
  onAnalyze,
  onDownloadProbeScript,
}: EvidenceIntakeSectionProps) {
  const [draftText, setDraftText] = useState(probeText);
  const [draftArtifacts, setDraftArtifacts] = useState<ManualArtifactConfirmations>(artifacts);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isSyntheticLoaded, setIsSyntheticLoaded] = useState(false);

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(PROBE_SCRIPT_CONTENT);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleFileUpload = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      setDraftText(content);
      setIsSyntheticLoaded(false);
      setValidationError(null);
      if (content.trim()) {
        onAnalyze(content, draftArtifacts);
      }
    };
    reader.readAsText(file);
  };

  const handleArtifactToggle = (key: keyof ManualArtifactConfirmations) => {
    const next = { ...draftArtifacts, [key]: !draftArtifacts[key] };
    setDraftArtifacts(next);
    onAnalyze(draftText, next);
  };

  const handleSubmit = () => {
    if (!draftText.trim()) {
      setValidationError(
        'Paste probe-summary.txt or raw terminal outputs (uname -a, /proc/cpuinfo, /proc/meminfo, lsusb) before running analysis.'
      );
      return;
    }
    setValidationError(null);
    onAnalyze(draftText, draftArtifacts);
  };

  const handleLoadSynthetic = () => {
    setDraftText(EXAMPLE_SYNTHETIC_PROBE);
    setIsSyntheticLoaded(true);
    setValidationError(null);
  };

  const handleClear = () => {
    const resetArtifacts: ManualArtifactConfirmations = {
      hasStockDtbArchive: false,
      hasSilkscreenCheck: false,
      hasSeparateTestSdCard: false,
      hasLinuxBuildHost: false,
    };
    setDraftText('');
    setDraftArtifacts(resetArtifacts);
    setIsSyntheticLoaded(false);
    setValidationError(null);
    onAnalyze('', resetArtifacts);
  };

  const handleExportDossier = () => {
    const payload = {
      project: 'NOVA OS',
      phase: 'Phase 1 Hardware Evidence Dossier',
      targetCandidate: 'R36 Ultra (GR36S-MB V1.4-2025-07-30)',
      syntheticTestInput: isSyntheticLoaded,
      exportedAt: new Date().toISOString(),
      manualConfirmations: draftArtifacts,
      parsed: parsedEvidence,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nova-r36ultra-phase1-dossier.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-white/[0.08] pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Hardware Evidence Intake &amp; Read-Only Probe
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Run the read-only probe script on your R36 Ultra (stock OS or dArkOSRE-R36 Beta), then paste or upload{' '}
          <span className="font-mono text-slate-200">probe-summary.txt</span> to validate Phase 1 exit gates.
        </p>
      </div>

      {/* Step 1: Read-Only Probe Script */}
      <section className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-semibold text-white">
              01. Read-Only Device Probe (<span className="font-mono text-sky-400">hardware/probes/nova-r36ultra-probe.sh</span>)
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Never writes to <span className="font-mono text-slate-300">/boot</span>, partitions, or GPIO exports.
              Saves diagnostics strictly under <span className="font-mono text-slate-300">/tmp/nova-r36ultra-evidence.tar.gz</span>.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyScript}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/[0.05] transition-colors whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? 'Copied' : 'Copy Script'}
            </button>
            <button
              type="button"
              onClick={onDownloadProbeScript}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              Download .sh
            </button>
          </div>
        </div>

        <pre className="mt-4 max-h-60 overflow-auto rounded-md bg-[#090B0F] p-3.5 font-mono text-[11px] leading-relaxed text-slate-300 border border-white/[0.06]">
          {PROBE_SCRIPT_CONTENT}
        </pre>
      </section>

      {/* Step 2: Paste / Upload + Parsed Dossier */}
      <section className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        <div className="xl:col-span-7 space-y-5">
          <div className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label htmlFor="probe-input" className="text-sm font-semibold text-white">
                02. Paste or Upload Probe Output
              </label>
              <div className="flex items-center gap-3">
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-sky-400 hover:text-sky-300 transition-colors">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Upload .txt / .log
                  <input
                    type="file"
                    accept=".txt,.log,text/plain"
                    onChange={handleFileUpload}
                    className="sr-only"
                  />
                </label>
                <span className="text-slate-600" aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={handleLoadSynthetic}
                  className="text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap"
                >
                  Load Synthetic Example
                </button>
              </div>
            </div>

            {isSyntheticLoaded && (
              <p className="mt-2 text-xs text-amber-400 flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                Synthetic test data loaded for parser verification only — replace with real R36 Ultra output before Phase 2.
              </p>
            )}

            <textarea
              id="probe-input"
              rows={11}
              value={draftText}
              onChange={(e) => {
                setDraftText(e.target.value);
                setIsSyntheticLoaded(false);
                if (validationError) setValidationError(null);
              }}
              placeholder="Paste output from nova-r36ultra-probe.sh (or uname -a, /proc/cpuinfo, /proc/meminfo, lsusb, aplay -l, /sys/class/leds, lsblk)..."
              className="mt-3 w-full rounded-md border border-white/[0.1] bg-[#090B0F] p-3 font-mono text-xs leading-relaxed text-slate-200 placeholder:text-slate-600 focus:border-sky-400 focus:outline-none"
            />

            {validationError && (
              <p role="alert" className="mt-2 text-xs font-medium text-rose-400">
                {validationError}
              </p>
            )}

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSubmit}
                  className="rounded-lg bg-sky-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors whitespace-nowrap shrink-0"
                >
                  Analyze Hardware Evidence
                </button>
                <button
                  type="button"
                  onClick={handleClear}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] px-3 py-2 text-xs font-medium text-slate-300 hover:bg-white/[0.05] transition-colors whitespace-nowrap shrink-0"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Clear
                </button>
              </div>
              <button
                type="button"
                onClick={handleExportDossier}
                className="text-xs font-medium text-sky-400 hover:text-sky-300 transition-colors whitespace-nowrap"
              >
                Export Phase 1 JSON
              </button>
            </div>
          </div>

          {/* Physical Artifact & Safety Checkboxes */}
          <div className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5">
            <h2 className="text-sm font-semibold text-white">03. Physical Artifacts &amp; Safety Prerequisites</h2>
            <p className="mt-1 text-xs text-slate-400">
              Confirm these physical items before authorizing Phase 2 base-image selection.
            </p>
            <div className="mt-3 space-y-2.5">
              {[
                {
                  key: 'hasStockDtbArchive' as const,
                  label: 'Original stock microSD *.dtb files and boot.ini archived safely off-device',
                },
                {
                  key: 'hasSilkscreenCheck' as const,
                  label: 'Motherboard silkscreen visually verified as GR36S-MB V1.4-2025-07-30 (not R36 Ultra X)',
                },
                {
                  key: 'hasSeparateTestSdCard' as const,
                  label: 'Separate 32 GB test microSD card reserved (stock card will not be overwritten)',
                },
                {
                  key: 'hasLinuxBuildHost' as const,
                  label: 'Separate x86_64 Linux build machine or VM available for Phase 3 .img.xz assembly',
                },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-start gap-2.5 cursor-pointer text-xs text-slate-300 hover:text-white"
                >
                  <input
                    type="checkbox"
                    checked={draftArtifacts[item.key]}
                    onChange={() => handleArtifactToggle(item.key)}
                    className="mt-0.5 h-4 w-4 rounded border-white/20 bg-[#090B0F] text-sky-500 focus:ring-sky-400"
                  />
                  <span>{item.label}</span>
                </label>
              ))}
            </div>
          </div>
        </div>

        {/* Parsed Hardware Dossier */}
        <aside
          aria-label="Parsed hardware dossier"
          className="xl:col-span-5 rounded-lg border border-white/[0.08] bg-[#11151C] p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-3 border-b border-white/[0.08] pb-3.5">
            <div>
              <h2 className="text-sm font-semibold text-white">Parsed Hardware Dossier</h2>
              <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                Required gates verified: {parsedEvidence.verifiedCount} / {parsedEvidence.totalRequiredCount}
              </p>
            </div>
            <span
              className={`text-xs font-semibold ${
                isSyntheticLoaded
                  ? 'text-amber-400'
                  : parsedEvidence.readyForPhase2
                    ? 'text-emerald-400'
                    : 'text-amber-400'
              }`}
            >
              {isSyntheticLoaded
                ? 'Synthetic Test Only'
                : parsedEvidence.readyForPhase2
                  ? 'Phase 2 Ready'
                  : 'Gate Locked'}
            </span>
          </div>

          {parsedEvidence.boardClassification === 'mismatch-r36-ultra-x' && (
            <div className="rounded-md border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-200 flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{parsedEvidence.boardNotes}</span>
            </div>
          )}

          {parsedEvidence.emmcDetected && (
            <div className="rounded-md border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                Internal eMMC boot partitions detected (<span className="font-mono">mmcblk*boot*</span>). Never flash or
                erase internal eMMC during NOVA OS installation.
              </span>
            </div>
          )}

          <dl className="divide-y divide-white/[0.06] text-xs">
            {[
              {
                term: 'Board String',
                value: parsedEvidence.boardString ?? 'Unverified',
                ok: parsedEvidence.boardClassification === 'exact-target',
              },
              {
                term: 'Kernel & Arch',
                value: parsedEvidence.kernelRelease
                  ? `${parsedEvidence.kernelRelease} (${parsedEvidence.architecture ?? 'unknown'})`
                  : 'Unverified',
                ok: Boolean(parsedEvidence.kernelRelease),
              },
              {
                term: 'Memory (MemTotal)',
                value:
                  parsedEvidence.ramMiB !== null
                    ? `${parsedEvidence.ramMiB} MiB${parsedEvidence.ramWarning ? ' — LOW RAM WARNING' : ''}`
                    : 'Unverified',
                ok: parsedEvidence.ramMiB !== null && !parsedEvidence.ramWarning,
              },
              {
                term: 'Display Mode',
                value: parsedEvidence.displayMode ?? 'Unverified',
                ok: parsedEvidence.displayMode === '720x720',
              },
              {
                term: 'GPU Stack',
                value: parsedEvidence.gpuDriver ?? 'Unverified',
                ok: Boolean(parsedEvidence.gpuDriver),
              },
              {
                term: 'Wi-Fi Chipset',
                value: parsedEvidence.wifiDetected ?? 'Unverified',
                ok: Boolean(parsedEvidence.wifiDetected),
              },
              {
                term: 'Audio Codec',
                value: parsedEvidence.audioCodec ?? 'Unverified',
                ok: Boolean(parsedEvidence.audioCodec),
              },
              {
                term: 'Controller Input',
                value: parsedEvidence.inputDevice ?? 'Unverified',
                ok: Boolean(parsedEvidence.inputDevice),
              },
              {
                term: 'LED Sysfs Nodes',
                value:
                  parsedEvidence.ledNodes.length > 0
                    ? `${parsedEvidence.ledNodes.join(', ')} (Joystick RGB: ${
                        parsedEvidence.joystickLedSupported ? 'present' : 'absent'
                      })`
                    : 'None detected (joystick LEDs kept disabled)',
                ok: parsedEvidence.ledNodes.length > 0,
              },
              {
                term: 'Root Filesystem',
                value: parsedEvidence.rootFsType ?? 'Unverified (btrfs expected from fstab.exfat)',
                ok: Boolean(parsedEvidence.rootFsType),
              },
            ].map((row) => (
              <div key={row.term} className="py-2.5 flex items-start justify-between gap-4">
                <dt className="text-slate-400 shrink-0">{row.term}</dt>
                <dd className="text-right font-mono text-[11px] flex items-center gap-1.5 justify-end">
                  {row.ok && <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" aria-hidden="true" />}
                  <span className={row.ok ? 'text-slate-100' : 'text-slate-400'}>{row.value}</span>
                </dd>
              </div>
            ))}
          </dl>
        </aside>
      </section>
    </div>
  );
}
