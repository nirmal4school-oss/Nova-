import { useState, type ChangeEvent } from 'react';
import { Upload, AlertTriangle, CheckCircle2, FileCode2, RotateCcw } from 'lucide-react';
import {
  CROSS_OS_BOOT_DIFF,
  REAL_PARSED_GR36_V11_REFERENCE,
} from '../data/phase1AuditData';
import {
  compareDtbSummaries,
  extractDtbHardwareSummary,
  type DtbHardwareSummary,
} from '../utils/fdtParser';

export function DtbInspectorSection() {
  const [emuelecName, setEmuelecName] = useState<string | null>(null);
  const [emuelecDtb, setEmuelecDtb] = useState<DtbHardwareSummary | null>(null);
  const [arkosName, setArkosName] = useState<string | null>(null);
  const [arkosDtb, setArkosDtb] = useState<DtbHardwareSummary | null>(null);

  const handleDtbUpload = (slot: 'emuelec' | 'arkos') => (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (reader.result instanceof ArrayBuffer) {
        const parsed = extractDtbHardwareSummary(new Uint8Array(reader.result));
        if (slot === 'emuelec') {
          setEmuelecName(file.name);
          setEmuelecDtb(parsed);
        } else {
          setArkosName(file.name);
          setArkosDtb(parsed);
        }
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const diffRows =
    emuelecDtb?.valid && arkosDtb?.valid ? compareDtbSummaries(emuelecDtb, arkosDtb) : null;

  return (
    <div className="space-y-8">
      <div className="border-b border-white/[0.08] pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Cross-OS Verification &amp; Binary DTB Inspector
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Compares your supplied EmuELEC boot files (<span className="font-mono text-slate-200">supplied-boot.ini</span> &amp;{' '}
          <span className="font-mono text-slate-200">supplied-extlinux.conf</span>) against upstream{' '}
          <span className="font-mono text-slate-200">southoz/dArkOSRE-R36</span>, and parses binary{' '}
          <span className="font-mono text-slate-200">.dtb</span> files locally using a spec-compliant FDT v17 parser.
        </p>
      </div>

      {/* Missing Binary Notice */}
      <div className="rounded-lg border border-amber-500/30 bg-amber-500/[0.07] p-4 flex items-start gap-3 text-xs text-amber-200">
        <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <p className="font-semibold text-amber-100">
            Binary rk3326-evb-lp3-v12-linux.dtb Not Yet Attached — Zero Hardware Details Invented
          </p>
          <p className="mt-1 leading-relaxed text-amber-200/85">
            Your text paste confirmed <span className="font-mono">FDT /rk3326-evb-lp3-v12-linux.dtb</span> and{' '}
            <span className="font-mono">fbcon=rotate:3</span>, but the compiled <span className="font-mono">.dtb</span>{' '}
            binary was not uploaded. Upload the <span className="font-mono">.dtb</span> files below (or run{' '}
            <span className="font-mono">npx tsx hardware/probes/inspect-dtb.ts &lt;file.dtb&gt;</span>) to extract exact
            CPU, memory, panel, GPIO/input, audio, Wi-Fi, PMIC, and GPU nodes immediately.
          </p>
        </div>
      </div>

      {/* Side-by-Side EmuELEC vs ArkOS Boot Comparison */}
      <section>
        <h2 className="text-base font-semibold text-white">EmuELEC vs. dArkOSRE-R36 Boot Configuration</h2>
        <p className="mt-1 text-xs text-slate-400">
          Extracted verbatim from <span className="font-mono text-slate-300">hardware/evidence/supplied-extlinux.conf</span>,{' '}
          <span className="font-mono text-slate-300">supplied-boot.ini</span>, and upstream{' '}
          <span className="font-mono text-slate-300">files/BOOT/boot.ini</span>.
        </p>

        <div className="mt-3 overflow-x-auto rounded-lg border border-white/[0.08] bg-[#11151C]">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/[0.08] text-slate-400">
                <th className="py-3 pl-4 pr-3">Parameter</th>
                <th className="py-3 px-3">Supplied EmuELEC Config</th>
                <th className="py-3 px-3">Upstream dArkOSRE-R36</th>
                <th className="py-3 pl-3 pr-4">Engineering Risk</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {CROSS_OS_BOOT_DIFF.map((row) => (
                <tr key={row.parameter} className="hover:bg-white/[0.02]">
                  <td className="py-3 pl-4 pr-3 font-medium text-slate-100 whitespace-nowrap">{row.parameter}</td>
                  <td className="py-3 px-3 font-mono text-[11px] text-amber-200/90">{row.emuelecSupplied}</td>
                  <td className="py-3 px-3 font-mono text-[11px] text-sky-300/90">{row.darkosreUpstream}</td>
                  <td className="py-3 pl-3 pr-4 text-slate-400">{row.riskNote}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Interactive Binary FDT v17 Dropzones */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-semibold text-white">Live Binary .dtb Parser &amp; Comparator</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Reads raw <span className="font-mono text-slate-300">0xd00dfeed</span> Flattened Device Tree binaries locally in memory (strictly read-only).
            </p>
          </div>
          {(emuelecDtb || arkosDtb) && (
            <button
              type="button"
              onClick={() => {
                setEmuelecName(null);
                setEmuelecDtb(null);
                setArkosName(null);
                setArkosDtb(null);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.12] px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/[0.05]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Clear Loaded DTBs
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {[
            {
              slot: 'emuelec' as const,
              title: 'EmuELEC DTB (rk3326-evb-lp3-v12-linux.dtb)',
              fileName: emuelecName,
              parsed: emuelecDtb,
            },
            {
              slot: 'arkos' as const,
              title: 'ArkOS / dArkOS DTB (rk3326-r36s-linux.dtb)',
              fileName: arkosName,
              parsed: arkosDtb,
            },
          ].map((panel) => (
            <div key={panel.slot} className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <h3 className="text-sm font-semibold text-white">{panel.title}</h3>
                <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-sky-400 transition-colors whitespace-nowrap shrink-0">
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Load .dtb
                  <input
                    type="file"
                    accept=".dtb"
                    onChange={handleDtbUpload(panel.slot)}
                    className="sr-only"
                  />
                </label>
              </div>

              {!panel.parsed ? (
                <p className="text-xs text-slate-400">
                  No binary uploaded yet. Copy the <span className="font-mono text-slate-300">.dtb</span> read-only from
                  your SD card&apos;s FAT32 boot partition and load it here.
                </p>
              ) : !panel.parsed.valid ? (
                <p role="alert" className="text-xs text-rose-400">
                  Parse error ({panel.fileName}): {panel.parsed.error}
                </p>
              ) : (
                <dl className="divide-y divide-white/[0.06] text-xs">
                  <div className="py-2 flex justify-between gap-3">
                    <dt className="text-slate-400">File &amp; Size</dt>
                    <dd className="font-mono text-slate-200 tabular-nums">
                      {panel.fileName} · {panel.parsed.fileSizeBytes.toLocaleString()} B (FDT v{panel.parsed.fdtVersion})
                    </dd>
                  </div>
                  <div className="py-2 flex justify-between gap-3">
                    <dt className="text-slate-400">Model</dt>
                    <dd className="font-mono text-emerald-300">{panel.parsed.model ?? 'None'}</dd>
                  </div>
                  <div className="py-2 flex justify-between gap-3">
                    <dt className="text-slate-400">CPUs / Memory</dt>
                    <dd className="font-mono text-slate-200">
                      {panel.parsed.cpuNodes.length} cores ·{' '}
                      {panel.parsed.memoryMiB ? `${panel.parsed.memoryMiB} MiB` : 'Dynamic (U-Boot)'}
                    </dd>
                  </div>
                  <div className="py-2 flex justify-between gap-3">
                    <dt className="text-slate-400">Display / Panel</dt>
                    <dd className="font-mono text-[11px] text-slate-200 text-right">
                      {panel.parsed.displayPanels
                        .filter((d) => d.status === 'okay')
                        .map((d) => d.compatible[0] ?? d.path)
                        .join(', ') || 'None'}
                    </dd>
                  </div>
                  <div className="py-2 flex justify-between gap-3">
                    <dt className="text-slate-400">GPU / Audio / Input</dt>
                    <dd className="font-mono text-[11px] text-slate-200 text-right">
                      {panel.parsed.gpuNodes[0]?.compatible[0] ?? 'n/a'} ·{' '}
                      {panel.parsed.audioNodes[0]?.compatible[0] ?? 'n/a'} ·{' '}
                      {panel.parsed.inputDevices[0]?.deviceName ?? panel.parsed.inputDevices[0]?.compatible[0] ?? 'n/a'}
                    </dd>
                  </div>
                  <div className="py-2 flex justify-between gap-3">
                    <dt className="text-slate-400">LEDs Found</dt>
                    <dd className="font-mono text-[11px] text-slate-200 text-right">
                      {panel.parsed.ledNodes.map((l) => l.label).filter(Boolean).join(', ') || 'None'}
                    </dd>
                  </div>
                </dl>
              )}
            </div>
          ))}
        </div>

        {diffRows && (
          <div className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5">
            <h3 className="text-sm font-semibold text-white">Side-by-Side Binary DTB Diff</h3>
            <table className="mt-3 w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/[0.08] text-slate-400">
                  <th className="py-2 pr-3">Property</th>
                  <th className="py-2 px-3">EmuELEC DTB</th>
                  <th className="py-2 px-3">ArkOS DTB</th>
                  <th className="py-2 pl-3 text-right">Match</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06]">
                {diffRows.map((d) => (
                  <tr key={d.label}>
                    <td className="py-2.5 pr-3 font-medium text-slate-200">{d.label}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-300">{d.leftValue}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px] text-slate-300">{d.rightValue}</td>
                    <td className="py-2.5 pl-3 text-right whitespace-nowrap">
                      <span className={d.matches ? 'text-emerald-400' : 'text-amber-400'}>
                        {d.matches ? 'Identical' : 'Differs'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Real Parsed Upstream Reference (GR36-MB V1.1) */}
      <section className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.08]">
          <div className="flex items-center gap-2">
            <FileCode2 className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />
            <h2 className="text-sm font-semibold text-white">
              Verified Parser Output on Real Upstream Git DTB (GR36-MB V1.1 Reference Only)
            </h2>
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
            Parsed via fdtParser.ts (92,791 B)
          </span>
        </div>
        <p className="mt-2.5 text-xs text-slate-400">
          Do <span className="font-semibold text-slate-200">not</span> assume V1.1 matches your{' '}
          <span className="font-mono">GR36S-MB V1.4-2025-07-30</span> board; shown strictly as verified parser proof and baseline comparison.
        </p>
        <dl className="mt-3 grid grid-cols-1 gap-x-8 gap-y-2 sm:grid-cols-2 text-xs">
          {[
            ['Model', REAL_PARSED_GR36_V11_REFERENCE.model],
            ['Compatible', REAL_PARSED_GR36_V11_REFERENCE.compatible],
            ['CPUs', REAL_PARSED_GR36_V11_REFERENCE.cpus],
            ['Memory Node', REAL_PARSED_GR36_V11_REFERENCE.memory],
            ['Display Panel', REAL_PARSED_GR36_V11_REFERENCE.panel],
            ['GPU Node', REAL_PARSED_GR36_V11_REFERENCE.gpu],
            ['Input Device', REAL_PARSED_GR36_V11_REFERENCE.input],
            ['Audio Codec', REAL_PARSED_GR36_V11_REFERENCE.audio],
            ['LED Nodes', REAL_PARSED_GR36_V11_REFERENCE.leds],
          ].map(([k, v]) => (
            <div key={k} className="py-1.5 border-b border-white/[0.05] flex flex-col">
              <dt className="text-slate-400">{k}</dt>
              <dd className="font-mono text-[11px] text-slate-200 mt-0.5">{v}</dd>
            </div>
          ))}
        </dl>
      </section>
    </div>
  );
}
