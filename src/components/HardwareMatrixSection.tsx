import { useMemo, useState } from 'react';
import { Search, CheckCircle2, AlertTriangle, HelpCircle, XCircle, Cpu, FileCode2 } from 'lucide-react';
import {
  SUBSYSTEM_MATRIX,
  type SubsystemAuditRow,
  type VerificationStatus,
} from '../data/phase1AuditData';

type FilterKey = 'all' | VerificationStatus;

const FILTER_OPTIONS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'physically-verified', label: 'Physically Verified' },
  { key: 'source-verified', label: 'Source Verified' },
  { key: 'device-tree-verified', label: 'DTB Verified' },
  { key: 'inferred', label: 'Inferred' },
  { key: 'unknown', label: 'Unknown' },
  { key: 'unsupported', label: 'Unsupported' },
];

function StatusLabel({ status }: { status: VerificationStatus }) {
  switch (status) {
    case 'physically-verified':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400 whitespace-nowrap">
          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Physically verified
        </span>
      );
    case 'source-verified':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-400 whitespace-nowrap">
          <FileCode2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Source verified
        </span>
      );
    case 'device-tree-verified':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-300 whitespace-nowrap">
          <Cpu className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Device-tree verified
        </span>
      );
    case 'inferred':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 whitespace-nowrap">
          <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Inferred
        </span>
      );
    case 'unknown':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-400 whitespace-nowrap">
          <HelpCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Unknown
        </span>
      );
    case 'unsupported':
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400 whitespace-nowrap">
          <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          Unsupported
        </span>
      );
  }
}

export function HardwareMatrixSection() {
  const [filter, setFilter] = useState<FilterKey>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string>(SUBSYSTEM_MATRIX[0].id);

  const filteredRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SUBSYSTEM_MATRIX.filter((row) => {
      if (filter !== 'all' && row.status !== filter) return false;
      if (!q) return true;
      return (
        row.subsystem.toLowerCase().includes(q) ||
        row.targetSpec.toLowerCase().includes(q) ||
        row.upstreamEvidence.toLowerCase().includes(q) ||
        row.missingEvidence.toLowerCase().includes(q)
      );
    });
  }, [filter, query]);

  const selectedRow: SubsystemAuditRow | null =
    filteredRows.find((r) => r.id === selectedId) ?? filteredRows[0] ?? null;

  return (
    <div className="space-y-6">
      <div className="border-b border-white/[0.08] pb-5">
        <h1 className="text-2xl font-semibold tracking-tight text-white">
          Hardware Compatibility Matrix
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Cross-OS verification matrix for R36 Ultra (<span className="font-mono text-slate-200">GR36S-MB V1.4-2025-07-30</span>)
          distinguishing EmuELEC physical results from ArkOS/Debian source verification and remaining unknowns.
        </p>
      </div>

      {/* Filter Segmented Control + Search */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div
          role="tablist"
          aria-label="Filter subsystems by verification status"
          className="flex flex-wrap items-center gap-1 rounded-lg bg-[#11151C] p-1 border border-white/[0.08]"
        >
          {FILTER_OPTIONS.map((opt) => {
            const active = filter === opt.key;
            return (
              <button
                key={opt.key}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setFilter(opt.key)}
                className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-sky-500/15 text-sky-300'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>

        <div className="relative w-full xl:w-64 shrink-0">
          <label htmlFor="subsystem-search" className="sr-only">
            Search hardware subsystems
          </label>
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
            aria-hidden="true"
          />
          <input
            id="subsystem-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter subsystems or drivers..."
            className="w-full rounded-lg border border-white/[0.1] bg-[#11151C] py-2 pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Split Master-Detail Grid */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        <div className="xl:col-span-7 overflow-x-auto rounded-lg border border-white/[0.08] bg-[#11151C]">
          {filteredRows.length === 0 ? (
            <div className="p-8 text-center">
              <p className="text-sm font-medium text-slate-200">No matching subsystems</p>
              <p className="mt-1 text-xs text-slate-400">
                No subsystem currently holds this exact classification.
              </p>
              <button
                type="button"
                onClick={() => {
                  setFilter('all');
                  setQuery('');
                }}
                className="mt-4 rounded-lg border border-white/[0.12] px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/[0.05] transition-colors"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/[0.08] text-xs font-medium text-slate-400">
                  <th className="py-3 pl-4 pr-3">Subsystem</th>
                  <th className="py-3 px-3">Classification</th>
                  <th className="py-3 pl-3 pr-4 text-right">Risk</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-xs">
                {filteredRows.map((row) => {
                  const isSelected = selectedRow?.id === row.id;
                  return (
                    <tr
                      key={row.id}
                      className={`transition-colors ${
                        isSelected ? 'bg-sky-500/[0.09]' : 'hover:bg-white/[0.025]'
                      }`}
                    >
                      <td className="py-3 pl-4 pr-3">
                        <button
                          type="button"
                          onClick={() => setSelectedId(row.id)}
                          className="w-full text-left focus-visible:outline-2 focus-visible:outline-sky-400 rounded"
                        >
                          <p className="font-medium text-slate-100">{row.subsystem}</p>
                          <p className="mt-0.5 text-[11px] text-slate-400 font-mono truncate max-w-[260px]">
                            {row.targetSpec}
                          </p>
                        </button>
                      </td>
                      <td className="py-3 px-3 align-middle">
                        <StatusLabel status={row.status} />
                      </td>
                      <td className="py-3 pl-3 pr-4 text-right align-middle whitespace-nowrap">
                        <span
                          className={`font-medium ${
                            row.riskLevel === 'High'
                              ? 'text-rose-400'
                              : row.riskLevel === 'Medium'
                                ? 'text-amber-400'
                                : 'text-slate-400'
                          }`}
                        >
                          {row.riskLevel}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        <aside
          aria-label="Selected subsystem inspection"
          className="xl:col-span-5 rounded-lg border border-white/[0.08] bg-[#11151C] p-6"
        >
          {selectedRow ? (
            <div className="space-y-5">
              <div className="border-b border-white/[0.08] pb-4">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-base font-semibold text-white">{selectedRow.subsystem}</h2>
                  <StatusLabel status={selectedRow.status} />
                </div>
                <p className="mt-1.5 font-mono text-xs text-slate-400">{selectedRow.targetSpec}</p>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-300">Observed Evidence</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  {selectedRow.upstreamEvidence}
                </p>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-slate-300">Safe Reuse Decision</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-200">
                  {selectedRow.reuseDecision}
                </p>
              </div>

              <div>
                <h3 className="text-xs font-semibold text-amber-300">Remaining Independent Verification</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                  {selectedRow.missingEvidence}
                </p>
              </div>

              <div className="pt-3 border-t border-white/[0.06]">
                <h3 className="text-xs font-semibold text-slate-300">Evidence &amp; Source References</h3>
                <ul className="mt-2 space-y-1">
                  {selectedRow.sourceFiles.map((file) => (
                    <li key={file} className="font-mono text-[11px] text-sky-300/90 break-all">
                      {file}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <p className="text-xs text-slate-400">Select a subsystem row to view its audit details.</p>
          )}
        </aside>
      </div>
    </div>
  );
}
