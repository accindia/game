import React from 'react';

// =========================================================================
// ACC GAMING INDIA - OFFICIAL 3D VECTOR GAMING & VOICE PARTY EMBLEM LOGO
// =========================================================================
// - Designed exclusively for ACC GAMING INDIA:
//   Royal violet-indigo gaming crest, golden controller, glowing voice mic,
//   and proud Indian Tiranga (Saffron, White, Green) accent ribbon.
// - Pure Vector SVG: 0ms load time, ZERO HTTP requests, crystal sharp at any size.
// =========================================================================

export const ACC_OFFICIAL_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500" width="100%" height="100%" fill="none" style="display:block;">
  <defs>
    <filter id="accEmblemShadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#0f0728" flood-opacity="0.45" />
    </filter>

    <linearGradient id="accGoldRimGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fff8db" />
      <stop offset="16%" stop-color="#fbbf24" />
      <stop offset="40%" stop-color="#f59e0b" />
      <stop offset="65%" stop-color="#fef08a" />
      <stop offset="85%" stop-color="#d97706" />
      <stop offset="100%" stop-color="#78350f" />
    </linearGradient>

    <radialGradient id="accGamingCoreGrad" cx="38%" cy="32%" r="72%">
      <stop offset="0%" stop-color="#7c3aed" />
      <stop offset="28%" stop-color="#4f46e5" />
      <stop offset="62%" stop-color="#2e1065" />
      <stop offset="100%" stop-color="#0f0728" />
    </radialGradient>

    <linearGradient id="accNeonPinkGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#38bdf8" />
      <stop offset="50%" stop-color="#a855f7" />
      <stop offset="100%" stop-color="#ec4899" />
    </linearGradient>

    <linearGradient id="accTypographyGold" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#ffffff" />
      <stop offset="22%" stop-color="#fef08a" />
      <stop offset="55%" stop-color="#fbbf24" />
      <stop offset="85%" stop-color="#d97706" />
      <stop offset="100%" stop-color="#78350f" />
    </linearGradient>

    <linearGradient id="accTricolorSaffron" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#ff6600" />
      <stop offset="50%" stop-color="#ff9933" />
      <stop offset="100%" stop-color="#ff7700" />
    </linearGradient>
    <linearGradient id="accTricolorGreen" x1="0%" y1="0%" x2="100%" y2="0%">
      <stop offset="0%" stop-color="#0e692a" />
      <stop offset="50%" stop-color="#138808" />
      <stop offset="100%" stop-color="#0b5320" />
    </linearGradient>

    <path id="accPathTopArch" d="M 68,250 A 182,182 0 0,1 432,250" fill="none" />
    <path id="accPathBottomArch" d="M 432,250 A 182,182 0 0,1 68,250" fill="none" />
  </defs>

  <!-- 1. Outer Metallic Gold & Violet Medallion Ring -->
  <g filter="url(#accEmblemShadow)">
    <circle cx="250" cy="250" r="238" fill="url(#accGoldRimGrad)" stroke="#78350f" stroke-width="2.5" />
    <circle cx="250" cy="250" r="230" fill="none" stroke="#fef08a" stroke-width="1.6" opacity="0.9" />
    <circle cx="250" cy="250" r="208" fill="#1e1b4b" />
    <circle cx="250" cy="250" r="208" fill="url(#accNeonPinkGrad)" opacity="0.32" />
  </g>

  <!-- 2. Perimeter Milling Studs -->
  <circle cx="250" cy="250" r="222" fill="none" stroke="#fffbeb" stroke-width="2.2" stroke-dasharray="3,8" opacity="0.8" />

  <!-- 3. Top Arch Text: ACC GAMING INDIA -->
  <text font-family="Roboto, sans-serif" font-weight="900" font-size="22" fill="#2e1065" letter-spacing="4.5" stroke="#fef3c7" stroke-width="0.9" paint-order="stroke fill">
    <textPath href="#accPathTopArch" startOffset="50%" text-anchor="middle">
      ACC GAMING INDIA
    </textPath>
  </text>

  <!-- Bottom Arch Text -->
  <text font-family="Roboto, sans-serif" font-weight="900" font-size="16" fill="#2e1065" letter-spacing="2.8" stroke="#fef3c7" stroke-width="0.7" paint-order="stroke fill">
    <textPath href="#accPathBottomArch" startOffset="50%" text-anchor="middle">
      ★ VOICE ROOMS • PARTY GAMES ★
    </textPath>
  </text>

  <!-- Flanking Stars -->
  <g fill="#451a03" stroke="#fef3c7" stroke-width="0.5">
    <path d="M 64,250 l 4,8 l 9,1 l -6.5,6.5 l 1.5,9 l -8,-4.5 l -8,4.5 l 1.5,-9 l -6.5,-6.5 l 9,-1 z" transform="translate(4, -8) scale(0.65)" />
    <path d="M 64,250 l 4,8 l 9,1 l -6.5,6.5 l 1.5,9 l -8,-4.5 l -8,4.5 l 1.5,-9 l -6.5,-6.5 l 9,-1 z" transform="translate(390, -8) scale(0.65)" />
  </g>

  <!-- 4. Indian Tricolor (Tiranga) Halo Rings -->
  <path d="M 86,250 A 164,164 0 0,1 414,250" fill="none" stroke="#ff9933" stroke-width="4.5" stroke-linecap="round" />
  <path d="M 414,250 A 164,164 0 0,1 86,250" fill="none" stroke="#138808" stroke-width="4.5" stroke-linecap="round" />
  <circle cx="250" cy="250" r="160" fill="none" stroke="#ffffff" stroke-width="1.6" opacity="0.92" />

  <!-- 5. Royal Violet-Indigo Gaming Core Disc -->
  <circle cx="250" cy="250" r="156" fill="url(#accGamingCoreGrad)" />

  <!-- Decorative Equalizer / Starry Ring Watermark -->
  <g stroke="#a855f7" stroke-width="1.5" opacity="0.32" transform="translate(250, 240)">
    <circle cx="0" cy="0" r="134" fill="none" stroke="#38bdf8" stroke-width="1.2" stroke-dasharray="6,6" />
    <circle cx="0" cy="0" r="112" fill="none" stroke="#f472b6" stroke-width="1" />
  </g>

  <!-- 6. Central Playful Golden Gaming Controller Illustration -->
  <g transform="translate(154, 134)" filter="url(#accEmblemShadow)">
    <!-- Controller Body -->
    <path d="M 38,34 C 20,34 10,56 8,82 C 6,102 20,114 34,104 L 54,84 L 138,84 L 158,104 C 172,114 186,102 184,82 C 182,56 172,34 154,34 Z" fill="url(#accTypographyGold)" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round" />
    <!-- D-Pad Left -->
    <rect x="34" y="54" width="24" height="8" rx="3" fill="#2e1065" />
    <rect x="42" y="46" width="8" height="24" rx="3" fill="#2e1065" />
    <!-- Action Buttons Right -->
    <circle cx="146" cy="48" r="5" fill="#ec4899" />
    <circle cx="158" cy="58" r="5" fill="#38bdf8" />
    <circle cx="146" cy="68" r="5" fill="#22c55e" />
    <circle cx="134" cy="58" r="5" fill="#f97316" />
    <!-- Center Voice Mic Spark Icon inside controller -->
    <rect x="90" y="43" width="12" height="19" rx="6" fill="#2e1065" />
    <path d="M 85,57 A 11,11 0 0,0 107,57" stroke="#2e1065" stroke-width="2.5" stroke-linecap="round" fill="none" />
    <line x1="96" y1="68" x2="96" y2="74" stroke="#2e1065" stroke-width="2.5" stroke-linecap="round" />
  </g>

  <!-- 7. Bold 3D Center Typography: "ACC" -->
  <g>
    <text x="250" y="294" font-family="Roboto, sans-serif" font-weight="900" font-size="68" text-anchor="middle" fill="#0f0728" letter-spacing="4">
      ACC
    </text>
    <text x="250" y="290" font-family="Roboto, sans-serif" font-weight="900" font-size="68" text-anchor="middle" fill="url(#accTypographyGold)" stroke="#ffffff" stroke-width="1.4" letter-spacing="4" paint-order="stroke fill">
      ACC
    </text>
  </g>

  <!-- 8. Proud Indian Tricolor Plaque: "GAMING INDIA" -->
  <g transform="translate(124, 304)">
    <rect x="0" y="0" width="252" height="38" rx="10" fill="#ffffff" stroke="url(#accGoldRimGrad)" stroke-width="2.5" filter="url(#accEmblemShadow)" />
    <path d="M 2,2 h 248 v 11 h -248 z" fill="url(#accTricolorSaffron)" />
    <rect x="2" y="13" width="248" height="12" fill="#ffffff" />
    <path d="M 2,25 h 248 v 5 a 8,8 0 0,1 -8,8 h -232 a 8,8 0 0,1 -8,-8 z" fill="url(#accTricolorGreen)" />
    <text x="126" y="24.5" font-family="Roboto, sans-serif" font-weight="900" font-size="14.5" text-anchor="middle" fill="#000080" letter-spacing="3.2" stroke="#ffffff" stroke-width="0.6" paint-order="stroke fill">
      ★ GAMING INDIA ★
    </text>
  </g>

  <!-- 9. Bottom Tagline Badge -->
  <g transform="translate(0, 366)">
    <rect x="148" y="-12" width="204" height="20" rx="10" fill="#1e1b4b" stroke="url(#accGoldRimGrad)" stroke-width="1.2" />
    <text x="250" y="2" font-family="Roboto, sans-serif" font-weight="900" font-size="11" text-anchor="middle" fill="#fef08a" letter-spacing="1.6">
      PLAY • VOICE • FRIENDS
    </text>
  </g>
</svg>`;

// =========================================================================
// Base64 Data URI for instantaneous Canvas drawing without ANY network call
export const ACC_LOGO_DATA_URI =
  typeof window !== 'undefined'
    ? `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(ACC_OFFICIAL_LOGO_SVG)))}`
    : `data:image/svg+xml;utf8,${encodeURIComponent(ACC_OFFICIAL_LOGO_SVG)}`;

export const ACC_LOGO_URL = ACC_LOGO_DATA_URI;

const ACC_LOGO_INNER_MARKUP = ACC_OFFICIAL_LOGO_SVG.replace(/^<svg[^>]*>|<\/svg>$/gi, '');

interface AccLogoProps {
  className?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'custom';
  alt?: string;
  watermark?: boolean;
  spin3d?: boolean;
  orbitRings?: boolean;
}

/**
 * Universal Official ACC GAMING INDIA 3D Emblem Logo Component
 */
export const AccLogo: React.FC<AccLogoProps> = ({
  className = '',
  size = 'md',
  alt = 'ACC GAMING INDIA Official Logo',
  watermark = false,
  spin3d = false,
  orbitRings = true,
}) => {
  const sizeClasses = {
    xs: 'w-6 h-6',
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-14 h-14',
    xl: 'w-20 h-20',
    '2xl': 'w-32 h-32',
    custom: '',
  }[size];

  const renderSvgFace = () => (
    <svg
      viewBox="0 0 500 500"
      className="w-full h-full block"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      dangerouslySetInnerHTML={{ __html: ACC_LOGO_INNER_MARKUP }}
    />
  );

  if (spin3d && !watermark) {
    return (
      <div
        className={`inline-flex items-center justify-center shrink-0 select-none aspect-square acc-logo-3d-stage drop-shadow-[0_6px_16px_rgba(91,33,182,0.4)] ${sizeClasses} ${className}`}
        title={alt}
        aria-label={alt}
        role="img"
      >
        <span aria-hidden="true" className="acc-logo-aura" />
        {orbitRings && (
          <>
            <span aria-hidden="true" className="acc-3d-orbit-ring-a" />
            <span aria-hidden="true" className="acc-3d-orbit-ring-b" />
          </>
        )}
        <div className="acc-logo-3d-coin">
          <div className="acc-logo-3d-rim" aria-hidden="true" />
          <div className="acc-logo-3d-face">
            {renderSvgFace()}
            <span aria-hidden="true" className="acc-logo-shine" />
          </div>
          <div className="acc-logo-3d-back" aria-hidden="true">
            {renderSvgFace()}
            <span className="acc-logo-shine" />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 select-none aspect-square transition-transform ${
        watermark ? 'opacity-15 pointer-events-none' : 'drop-shadow-[0_4px_12px_rgba(91,33,182,0.32)]'
      } ${sizeClasses} ${className}`}
      title={alt}
      aria-label={alt}
      role="img"
    >
      {renderSvgFace()}
    </div>
  );
};
