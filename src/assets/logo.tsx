import React from 'react';
import accGamingLogoImg from './images/acc_gaming_logo_1797079322905.jpg';

// =========================================================================
// ACC GAMING INDIA - OFFICIAL ESPORTS GAMING & VOICE PARTY EMBLEM LOGO
// =========================================================================
// - Combines the bespoke 3D esports shield + controller + studio voice mic
//   emblem with bold, unmistakable "ACC GAMING" typography inside the logo.
// - Provides both the high-res raster emblem (for UI badges, 3D medallion,
//   Canvas ID cards & PWA icons) and crisp vector SVG (for watermarks).
// =========================================================================

export const ACC_OFFICIAL_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 500 500" width="100%" height="100%" fill="none" style="display:block;">
  <defs>
    <filter id="accEmblemShadow" x="-20%" y="-20%" width="140%" height="140%">
      <feDropShadow dx="0" dy="6" stdDeviation="8" flood-color="#070316" flood-opacity="0.55" />
    </filter>
    <linearGradient id="accGoldRimGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#fffbeb" />
      <stop offset="28%" stop-color="#fbbf24" />
      <stop offset="68%" stop-color="#f59e0b" />
      <stop offset="100%" stop-color="#92400e" />
    </linearGradient>
    <linearGradient id="accNeonRimGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#22d3ee" />
      <stop offset="50%" stop-color="#8b5cf6" />
      <stop offset="100%" stop-color="#ec4899" />
    </linearGradient>
    <radialGradient id="accGamingCoreGrad" cx="50%" cy="38%" r="65%">
      <stop offset="0%" stop-color="#3b0764" />
      <stop offset="55%" stop-color="#1e1b4b" />
      <stop offset="100%" stop-color="#070316" />
    </radialGradient>
    <linearGradient id="accTypographyGold" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#ffffff" />
      <stop offset="48%" stop-color="#fef08a" />
      <stop offset="100%" stop-color="#f59e0b" />
    </linearGradient>
  </defs>

  <circle cx="250" cy="250" r="242" fill="#070316" stroke="url(#accNeonRimGrad)" stroke-width="6" />
  <circle cx="250" cy="250" r="228" fill="none" stroke="url(#accGoldRimGrad)" stroke-width="3" opacity="0.8" />

  <g filter="url(#accEmblemShadow)">
    <path d="M 92,118 L 250,62 L 408,118 L 392,312 C 384,382 322,428 250,456 C 178,428 116,382 108,312 Z" fill="url(#accGamingCoreGrad)" stroke="url(#accGoldRimGrad)" stroke-width="8" stroke-linejoin="round" />
    <path d="M 110,130 L 250,80 L 390,130 L 376,304 C 368,366 314,408 250,434 C 186,408 132,366 124,304 Z" fill="none" stroke="#22d3ee" stroke-width="3" opacity="0.85" />
  </g>

  <g transform="translate(136, 108)" filter="url(#accEmblemShadow)">
    <path d="M 46,34 C 22,34 10,60 8,92 C 6,114 22,126 38,114 L 62,92 L 166,92 L 190,114 C 206,126 222,114 220,92 C 218,60 206,34 182,34 Z" fill="#0f0728" stroke="url(#accGoldRimGrad)" stroke-width="5" stroke-linejoin="round" />
    <rect x="34" y="60" width="28" height="9" rx="3" fill="#fbbf24" />
    <rect x="43.5" y="50.5" width="9" height="28" rx="3" fill="#fbbf24" />
    <circle cx="176" cy="52" r="5.5" fill="#ec4899" />
    <circle cx="190" cy="64" r="5.5" fill="#22d3ee" />
    <circle cx="176" cy="76" r="5.5" fill="#22c55e" />
    <circle cx="162" cy="64" r="5.5" fill="#f97316" />
    <rect x="98" y="18" width="32" height="50" rx="16" fill="url(#accTypographyGold)" stroke="#22d3ee" stroke-width="3" />
    <path d="M 88,52 A 26,26 0 0,0 140,52" stroke="#22d3ee" stroke-width="4" stroke-linecap="round" fill="none" />
    <line x1="114" y1="78" x2="114" y2="92" stroke="#fbbf24" stroke-width="5" stroke-linecap="round" />
  </g>

  <g filter="url(#accEmblemShadow)">
    <path d="M 40,224 L 460,224 L 444,312 L 56,312 Z" fill="#090418" stroke="url(#accGoldRimGrad)" stroke-width="6" stroke-linejoin="round" />
    <path d="M 48,232 L 452,232 L 438,304 L 62,304 Z" fill="none" stroke="#22d3ee" stroke-width="2" opacity="0.85" />
    <text x="250" y="286" font-family="Roboto, Arial Black, sans-serif" font-weight="900" font-size="60" text-anchor="middle" fill="url(#accTypographyGold)" stroke="#070316" stroke-width="3" letter-spacing="2" paint-order="stroke fill">
      ACC GAMING
    </text>
  </g>

  <g transform="translate(140, 326)">
    <rect x="0" y="0" width="220" height="22" rx="11" fill="#0f0728" stroke="url(#accGoldRimGrad)" stroke-width="2.5" />
    <rect x="18" y="5" width="184" height="4" rx="2" fill="#ff9933" />
    <rect x="18" y="9" width="184" height="4" rx="2" fill="#ffffff" />
    <rect x="18" y="13" width="184" height="4" rx="2" fill="#138808" />
  </g>

  <text x="250" y="382" font-family="Roboto, sans-serif" font-weight="900" font-size="18" text-anchor="middle" fill="#38bdf8" letter-spacing="3">
    INDIA • PLAY &amp; VOICE
  </text>
</svg>`;

export const ACC_LOGO_DATA_URI =
  typeof window !== 'undefined'
    ? `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(ACC_OFFICIAL_LOGO_SVG)))}`
    : `data:image/svg+xml;utf8,${encodeURIComponent(ACC_OFFICIAL_LOGO_SVG)}`;

// Export high-res bundled esports gaming emblem for Canvas ID card drawing & shared logo references
export const ACC_LOGO_URL = accGamingLogoImg;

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
 * Universal Official ACC GAMING INDIA 3D Esports Emblem Logo Component
 */
export const AccLogo: React.FC<AccLogoProps> = ({
  className = '',
  size = 'md',
  alt = 'ACC GAMING Official Logo',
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

  const renderSvgWatermark = () => (
    <svg
      viewBox="0 0 500 500"
      className="w-full h-full block"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      dangerouslySetInnerHTML={{ __html: ACC_LOGO_INNER_MARKUP }}
    />
  );

  const renderEmblemFace = () => (
    <div className="w-full h-full rounded-full overflow-hidden bg-[#09051a] ring-1 ring-amber-300/80 shadow-inner">
      <img
        src={accGamingLogoImg}
        alt={alt}
        referrerPolicy="no-referrer"
        draggable={false}
        className="w-full h-full object-cover object-center scale-[1.08] block"
      />
    </div>
  );

  if (spin3d && !watermark) {
    return (
      <div
        className={`inline-flex items-center justify-center shrink-0 select-none aspect-square acc-logo-3d-stage drop-shadow-[0_6px_16px_rgba(91,33,182,0.45)] ${sizeClasses} ${className}`}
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
            {renderEmblemFace()}
            <span aria-hidden="true" className="acc-logo-shine" />
          </div>
          <div className="acc-logo-3d-back" aria-hidden="true">
            {renderEmblemFace()}
            <span className="acc-logo-shine" />
          </div>
        </div>
      </div>
    );
  }

  if (watermark) {
    return (
      <div
        className={`inline-flex items-center justify-center shrink-0 select-none aspect-square opacity-15 pointer-events-none ${sizeClasses} ${className}`}
        title={alt}
        aria-label={alt}
        role="img"
      >
        {renderSvgWatermark()}
      </div>
    );
  }

  return (
    <div
      className={`inline-flex items-center justify-center shrink-0 select-none aspect-square transition-transform drop-shadow-[0_4px_12px_rgba(91,33,182,0.38)] ${sizeClasses} ${className}`}
      title={alt}
      aria-label={alt}
      role="img"
    >
      {renderEmblemFace()}
    </div>
  );
};
