import { ExternalLink, AlertTriangle, Info, CheckCircle2 } from 'lucide-react';
import {
  BOOT_CHAIN_STEPS,
  UPSTREAM_FINDINGS,
  UPSTREAM_REPO_META,
} from '../data/phase1AuditData';

export function UpstreamAuditSection() {
  return (
    <div className="space-y-8">
      <div className="border-b border-white/[0.08] pb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">
            Upstream Repository Audit
          </h1>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
            <span className="font-mono text-slate-200">{UPSTREAM_REPO_META.repo}</span>
            <span aria-hidden="true">·</span>
            <span>Branch: {UPSTREAM_REPO_META.branch}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">Size: {UPSTREAM_REPO_META.repoSizeMB} MB</span>
            <span aria-hidden="true">·</span>
            <span>Latest Release: {UPSTREAM_REPO_META.latestReleaseTag}</span>
          </div>
        </div>
        <a
          href={UPSTREAM_REPO_META.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-sky-400 hover:text-sky-300 transition-colors whitespace-nowrap shrink-0"
        >
          View Upstream Repo
          <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      </div>

      {/* Key Upstream Findings */}
      <section>
        <h2 className="text-base font-semibold text-white">Key Findings from Primary Inspection</h2>
        <p className="mt-1 text-xs text-slate-400">
          Verified directly from GitHub API metadata, raw repository files, compiled DTB strings, and the cloned upstream wiki.
        </p>

        <div className="mt-4 divide-y divide-white/[0.08] rounded-lg border border-white/[0.08] bg-[#11151C]">
          {UPSTREAM_FINDINGS.map((finding) => (
            <article key={finding.id} className="p-5">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <span className="mt-0.5 shrink-0" aria-hidden="true">
                    {finding.severity === 'Critical' ? (
                      <AlertTriangle className="h-4 w-4 text-rose-400" />
                    ) : finding.severity === 'Important' ? (
                      <Info className="h-4 w-4 text-amber-400" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                    )}
                  </span>
                  <div>
                    <h3 className="text-sm font-semibold text-white">{finding.title}</h3>
                    <p className="mt-0.5 font-mono text-[11px] text-slate-400">{finding.fileRef}</p>
                  </div>
                </div>
                <span
                  className={`text-xs font-medium whitespace-nowrap ${
                    finding.severity === 'Critical'
                      ? 'text-rose-400'
                      : finding.severity === 'Important'
                        ? 'text-amber-400'
                        : 'text-emerald-400'
                  }`}
                >
                  {finding.severity}
                </span>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-300">{finding.summary}</p>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">
                <span className="font-medium text-slate-200">Engineering Impact:</span> {finding.engineeringImpact}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Verified Boot Chain */}
      <section>
        <h2 className="text-base font-semibold text-white">Verified Upstream Boot Chain</h2>
        <p className="mt-1 text-xs text-slate-400">
          Extracted from <span className="font-mono text-slate-300">files/BOOT/boot.ini</span>,{' '}
          <span className="font-mono text-slate-300">files/BOOT/fstab.exfat</span>, and{' '}
          <span className="font-mono text-slate-300">files/ROOTFS/etc/systemd/system/r36-config.service</span>.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
          {BOOT_CHAIN_STEPS.map((item) => (
            <div key={item.step} className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5">
              <div className="flex items-baseline gap-2.5">
                <span className="font-mono text-xs font-semibold text-sky-400 tabular-nums">{item.step}.</span>
                <h3 className="text-sm font-semibold text-white">{item.stage}</h3>
              </div>
              <p className="mt-2 font-mono text-[11px] text-slate-300 break-words">{item.artifact}</p>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Exact Verbatim Boot Configuration */}
      <section className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5">
          <h3 className="text-sm font-semibold text-white">Verified files/BOOT/boot.ini</h3>
          <p className="mt-1 text-xs text-slate-400">
            Keep verbatim in Phase 3; never invent load addresses or kernel args without serial console verification.
          </p>
          <pre className="mt-3 overflow-x-auto rounded-md bg-[#090B0F] p-3.5 font-mono text-[11px] leading-relaxed text-slate-300 border border-white/[0.06]">
{`odroidgoa-uboot-config
setenv bootargs "root=LABEL=ROOTFS rootwait rw fsck.repair=yes net.ifnames=0 fbcon=rotate:0 console=/dev/ttyFIQ0 quiet splash consoleblank=0 vt.global_cursor_default=0"
setenv loadaddr "0x02000000"
setenv initrd_loadaddr "0x01100000"
setenv dtb_loadaddr "0x01f00000"
load mmc 1:1 \${loadaddr} Image
load mmc 1:1 \${initrd_loadaddr} uInitrd
load mmc 1:1 \${dtb_loadaddr} rk3326-r36s-linux.dtb
booti \${loadaddr} \${initrd_loadaddr} \${dtb_loadaddr}`}
          </pre>
        </div>

        <div className="rounded-lg border border-white/[0.08] bg-[#11151C] p-5">
          <h3 className="text-sm font-semibold text-white">Verified files/BOOT/fstab.exfat</h3>
          <p className="mt-1 text-xs text-slate-400">
            Confirms btrfs rootfs with zlib compression and separate exFAT EASYROMS storage partition.
          </p>
          <pre className="mt-3 overflow-x-auto rounded-md bg-[#090B0F] p-3.5 font-mono text-[11px] leading-relaxed text-slate-300 border border-white/[0.06]">
{`LABEL=ROOTFS / btrfs defaults,noatime,compress=zlib:1,ssd_spread 0 0
LABEL=BOOT /boot vfat defaults 0 2
LABEL=EASYROMS /roms exfat defaults,auto,nofail,x-systemd.device-timeout=30,noatime,umask=000,uid=1000,gid=1000 0 0
/roms/tools /opt/system/Tools none nofail,x-systemd.device-timeout=7,bind`}
          </pre>
        </div>
      </section>
    </div>
  );
}
