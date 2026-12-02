import type { CSSProperties } from 'react';
import { getEmulatorSystemProfile } from '../../../arcade/emulators/systemProfiles';

interface NovaCoverArtProps {
  title: string;
  systemId: string;
  coverUrl: string | null;
  region?: string | null;
  className?: string;
  compact?: boolean;
  style?: CSSProperties;
}

/**
 * Renders full-bleed cover artwork when cached locally, or a crisp Japanese
 * hardware spine-card geometric sleeve fallback when artwork is absent.
 */
export function NovaCoverArt({
  title,
  systemId,
  coverUrl,
  region,
  className = '',
  compact = false,
  style,
}: NovaCoverArtProps) {
  const profile = getEmulatorSystemProfile(systemId);
  const label = profile?.shortLabel ?? systemId.toUpperCase();
  const accent = profile?.accentHex ?? '#38BDF8';

  if (coverUrl) {
    return (
      <div className={`relative overflow-hidden bg-[#0B0E14] ${className}`} style={style}>
        <img
          src={coverUrl}
          alt={`${title} cover artwork`}
          className="h-full w-full object-cover object-center"
          loading="lazy"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#07090D]/80 via-transparent to-[#07090D]/20"
        />
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden bg-[#0D1118] flex flex-col justify-between p-2.5 ${className}`}
      style={{
        backgroundImage:
          'linear-gradient(155deg, rgba(255,255,255,0.04) 0%, rgba(11,14,20,0.92) 60%, rgba(7,9,13,1) 100%)',
        ...style,
      }}
    >
      {/* Subtle architectural corner lines — industrial hardware sleeve */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-2 border border-white/[0.06]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 left-0 right-0 h-[2px]"
        style={{ backgroundColor: accent }}
      />

      <div className="relative z-10 flex items-center justify-between gap-1 font-mono text-[9px] tracking-widest text-slate-400">
        <span style={{ color: accent }}>{label}</span>
        {region && <span className="text-slate-500 uppercase">{region.slice(0, 3)}</span>}
      </div>

      <div className="relative z-10 my-auto py-2">
        <p
          className={`font-semibold tracking-tight text-slate-100 leading-tight line-clamp-3 ${
            compact ? 'text-[11px]' : 'text-xs'
          }`}
        >
          {title}
        </p>
        {!compact && (
          <p className="mt-1.5 font-mono text-[9px] text-slate-500 uppercase tracking-wider">
            {profile?.era.split('·')[0].trim() ?? 'ARCHIVE'}
          </p>
        )}
      </div>

      <div className="relative z-10 flex items-center justify-between font-mono text-[8px] tracking-widest text-slate-600 uppercase">
        <span>NO ART CACHED</span>
        <span>NOVA</span>
      </div>
    </div>
  );
}
