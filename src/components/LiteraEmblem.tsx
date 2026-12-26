/**
 * Lambang vektor eksklusif LITERA QUEST dan ikon soket kristal dunia.
 */

import { useBranding } from '../context/BrandingContext';

interface LiteraEmblemProps {
  size?: number;
  className?: string;
  srcOverride?: string;
}

export function LiteraEmblem({ size = 44, className = '', srcOverride }: LiteraEmblemProps) {
  const { branding } = useBranding();
  const logoSrc = srcOverride !== undefined ? srcOverride.trim() : branding.logoUrl.trim();

  if (logoSrc) {
    return (
      <img
        src={logoSrc}
        alt={`Logo ${branding.brandName || 'LITERA QUEST'}`}
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className={`object-contain rounded-lg shrink-0 select-none ${className}`}
        referrerPolicy="no-referrer"
      />
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="lqCrestGrad" x1="12" y1="6" x2="52" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#22D3EE" />
          <stop offset="50%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#7C3AED" />
        </linearGradient>
        <linearGradient id="lqGoldRing" x1="8" y1="10" x2="56" y2="54" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FDE047" />
          <stop offset="100%" stopColor="#CA8A04" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="32" r="28" stroke="url(#lqGoldRing)" strokeWidth="1.5" strokeOpacity="0.65" />
      <path
        d="M32 7L51 19V45L32 57L13 45V19L32 7Z"
        fill="#0F1C36"
        stroke="url(#lqCrestGrad)"
        strokeWidth="2.2"
      />
      <path
        d="M32 14L43 29L32 49L21 29L32 14Z"
        fill="url(#lqCrestGrad)"
        fillOpacity="0.28"
        stroke="#22D3EE"
        strokeWidth="1.6"
      />
      <path d="M32 14V49" stroke="#F1F5F9" strokeWidth="1.2" strokeOpacity="0.65" />
      <path d="M21 29L43 29" stroke="#EAB308" strokeWidth="1.2" strokeOpacity="0.85" />
      <circle cx="32" cy="29" r="3" fill="#FDE047" />
    </svg>
  );
}

interface CrystalSocketProps {
  active: boolean;
  colorHex: string;
  label: string;
  size?: number;
}

export function CrystalSocket({ active, colorHex, label, size = 32 }: CrystalSocketProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      role="img"
      aria-label={label}
    >
      <path
        d="M18 3L29 13L25 32H11L7 13L18 3Z"
        fill={active ? colorHex : '#16233F'}
        fillOpacity={active ? 0.85 : 0.7}
        stroke={active ? '#F8FAFC' : '#334155'}
        strokeOpacity={active ? 0.7 : 0.8}
        strokeWidth="1.4"
      />
      <path
        d="M18 3L18 32"
        stroke={active ? '#FFFFFF' : '#475569'}
        strokeOpacity={active ? 0.45 : 0.35}
        strokeWidth="1.1"
      />
      <path
        d="M7 13L18 17L29 13"
        stroke={active ? '#FFFFFF' : '#475569'}
        strokeOpacity={active ? 0.45 : 0.35}
        strokeWidth="1.1"
      />
    </svg>
  );
}
