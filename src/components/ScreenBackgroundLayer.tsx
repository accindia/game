import React from 'react';
import { Member, ScreenBackgroundConfig, ScreenKey } from '../types';
import gamingHeroSkyBg from '../assets/images/acc_gaming_hero_sky_1796612138248.jpg';

export interface BackgroundPresetOption {
  id: string;
  label: string;
  mode: 'preset' | 'live';
  gradientClass: string;
  orbColorA?: string;
  orbColorB?: string;
  isDark: boolean;
  previewStyle: React.CSSProperties;
}

export const NATURAL_BG_PRESETS: BackgroundPresetOption[] = [
  {
    id: 'himalayan_dawn',
    label: 'हिमालय प्रभात (Himalayan Dawn)',
    mode: 'preset',
    gradientClass: 'bg-gradient-to-br from-sky-900 via-indigo-900 to-amber-900',
    isDark: true,
    previewStyle: { background: 'linear-gradient(135deg, #0c4a6e, #312e81, #78350f)' },
  },
  {
    id: 'emerald_valley',
    label: 'हरित घाटी (Emerald Valley)',
    mode: 'preset',
    gradientClass: 'bg-gradient-to-br from-emerald-950 via-teal-900 to-cyan-950',
    isDark: true,
    previewStyle: { background: 'linear-gradient(135deg, #022c22, #134e4a, #083344)' },
  },
  {
    id: 'kerala_backwaters',
    label: 'सागर नील (Oceanic Calm)',
    mode: 'preset',
    gradientClass: 'bg-gradient-to-br from-slate-900 via-blue-950 to-teal-900',
    isDark: true,
    previewStyle: { background: 'linear-gradient(135deg, #0f172a, #172554, #134e4a)' },
  },
  {
    id: 'sunset_sand',
    label: 'सूर्यास्त स्वर्ण (Golden Meadow)',
    mode: 'preset',
    gradientClass: 'bg-gradient-to-br from-amber-50 via-orange-50 to-sky-100',
    isDark: false,
    previewStyle: { background: 'linear-gradient(135deg, #fffbeb, #fff7ed, #e0f2fe)' },
  },
  {
    id: 'lotus_mist',
    label: 'कमल प्रभा (Lotus Soft Sky)',
    mode: 'preset',
    gradientClass: 'bg-gradient-to-br from-indigo-50 via-white to-emerald-50',
    isDark: false,
    previewStyle: { background: 'linear-gradient(135deg, #eef2ff, #ffffff, #ecfdf5)' },
  },
  {
    id: 'midnight_royal',
    label: 'रॉयल नाइट (Royal Velvet)',
    mode: 'preset',
    gradientClass: 'bg-gradient-to-br from-slate-950 via-purple-950 to-slate-900',
    isDark: true,
    previewStyle: { background: 'linear-gradient(135deg, #020617, #3b0764, #0f172a)' },
  },
];

export const LIVE_BG_PRESETS: BackgroundPresetOption[] = [
  {
    id: 'live_aurora',
    label: '✨ लाइव औरोरा (Aurora Borealis)',
    mode: 'live',
    gradientClass: 'bg-gradient-to-br from-slate-950 via-emerald-950 to-indigo-950 animate-live-bg-flow',
    orbColorA: 'bg-emerald-400/25',
    orbColorB: 'bg-cyan-400/20',
    isDark: true,
    previewStyle: { background: 'linear-gradient(135deg, #020617, #064e3b, #1e1b4b)' },
  },
  {
    id: 'live_cosmos',
    label: '🌌 लाइव कॉसमॉस (Starry Nebula)',
    mode: 'live',
    gradientClass: 'bg-gradient-to-br from-indigo-950 via-purple-950 to-slate-950 animate-live-bg-flow',
    orbColorA: 'bg-fuchsia-500/25',
    orbColorB: 'bg-blue-500/25',
    isDark: true,
    previewStyle: { background: 'linear-gradient(135deg, #1e1b4b, #3b0764, #020617)' },
  },
  {
    id: 'live_emerald',
    label: '🌿 लाइव प्रकृति (Emerald Mist)',
    mode: 'live',
    gradientClass: 'bg-gradient-to-br from-teal-950 via-emerald-900 to-lime-950 animate-live-bg-flow',
    orbColorA: 'bg-emerald-300/25',
    orbColorB: 'bg-lime-400/20',
    isDark: true,
    previewStyle: { background: 'linear-gradient(135deg, #042f2e, #064e3b, #1a2e05)' },
  },
  {
    id: 'live_ocean',
    label: '🌊 लाइव सागर तरंग (Ocean Breeze)',
    mode: 'live',
    gradientClass: 'bg-gradient-to-br from-sky-950 via-cyan-900 to-blue-950 animate-live-bg-flow',
    orbColorA: 'bg-sky-300/25',
    orbColorB: 'bg-teal-400/20',
    isDark: true,
    previewStyle: { background: 'linear-gradient(135deg, #082f49, #164e63, #172554)' },
  },
  {
    id: 'live_sunrise',
    label: '🌅 लाइव सूर्योदय (Royal Sunrise)',
    mode: 'live',
    gradientClass: 'bg-gradient-to-br from-rose-950 via-amber-900 to-indigo-950 animate-live-bg-flow',
    orbColorA: 'bg-amber-400/25',
    orbColorB: 'bg-rose-400/20',
    isDark: true,
    previewStyle: { background: 'linear-gradient(135deg, #4c0519, #78350f, #1e1b4b)' },
  },
];

export const SCREEN_DEFAULT_BACKGROUNDS: Record<ScreenKey, string> = {
  home: 'live_aurora',
  sponsor: 'live_sunrise',
  dashboard: 'emerald_valley',
  chat: 'kerala_backwaters',
  club: 'live_cosmos',
  idcard: 'himalayan_dawn',
  refer: 'sunset_sand',
  'add-member': 'lotus_mist',
  profile: 'himalayan_dawn',
  calculator: 'lotus_mist',
  video: 'midnight_royal',
  moments: 'live_ocean',
};

export const SCREEN_LABELS_HI: Record<ScreenKey, string> = {
  home: 'मुख्य होम स्क्रीन (Home)',
  sponsor: 'स्पॉन्सर स्वागत पेज (Sponsor Card)',
  dashboard: 'सदस्य डैशबोर्ड (Dashboard)',
  chat: 'ACC चैट व ग्रुप हब (Chat)',
  club: 'पार्टी क्लब व गेम्स (Club & Games)',
  idcard: 'डिजिटल ID कार्ड (ID Card)',
  refer: 'TWIS रेफरल हब (Refer & Earn)',
  'add-member': 'नया सदस्य जोड़ें (Add Member)',
  profile: 'प्रोफाइल व सेटिंग्स (Profile)',
  calculator: 'इनकम कैलकुलेटर (Calculator)',
  video: 'प्रमोशन स्टूडियो (Videos)',
  moments: 'कम्युनिटी मोमेंट्स (Moments)',
};

export function resolveScreenBackground(
  screenKey: ScreenKey,
  currentUser: Member | null
): ScreenBackgroundConfig {
  const custom = currentUser?.uiPreferences?.screenBackgrounds?.[screenKey];
  if (custom && custom.value) {
    return custom;
  }
  const defaultId = SCREEN_DEFAULT_BACKGROUNDS[screenKey] || 'live_aurora';
  const isLive = defaultId.startsWith('live_');
  return {
    mode: isLive ? 'live' : 'preset',
    value: defaultId,
    overlayOpacity: 0.45,
  };
}

interface ScreenBackgroundLayerProps {
  screenKey: ScreenKey;
  currentUser: Member | null;
}

export const ScreenBackgroundLayer: React.FC<ScreenBackgroundLayerProps> = ({
  screenKey,
  currentUser,
}) => {
  const hasCustomHomeBg = Boolean(currentUser?.uiPreferences?.screenBackgrounds?.home?.value);
  if ((screenKey === 'home' || screenKey === 'sponsor') && !hasCustomHomeBg) {
    return (
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden bg-gradient-to-b from-[#e0c3fc] via-[#f5d0fe] to-[#bae6fd]">
        <div
          className="absolute inset-0 bg-cover bg-center opacity-85 scale-105"
          style={{ backgroundImage: `url("${gamingHeroSkyBg}")` }}
        />
        <div className="absolute inset-0 bg-gradient-to-b from-purple-200/25 via-pink-100/20 to-sky-100/40" />
      </div>
    );
  }

  const cfg = resolveScreenBackground(screenKey, currentUser);

  if (cfg.mode === 'custom_image' || cfg.mode === 'custom_url') {
    const safeUrl =
      cfg.value.startsWith('data:image/') || cfg.value.startsWith('https://')
        ? cfg.value
        : '';
    if (safeUrl) {
      return (
        <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
          <div
            className="absolute inset-0 bg-cover bg-center scale-105 transition-all duration-700"
            style={{ backgroundImage: `url("${safeUrl}")` }}
          />
          <div
            className="absolute inset-0 bg-slate-950 backdrop-blur-[1.5px]"
            style={{ opacity: cfg.overlayOpacity ?? 0.5 }}
          />
        </div>
      );
    }
  }

  const allPresets = [...LIVE_BG_PRESETS, ...NATURAL_BG_PRESETS];
  const matched = allPresets.find((p) => p.id === cfg.value) || LIVE_BG_PRESETS[0];

  return (
    <div className={`absolute inset-0 z-0 pointer-events-none overflow-hidden transition-all duration-700 ${matched.gradientClass}`}>
      {/* Subtle organic natural botanical/sky orbs */}
      <div
        className={`absolute -top-24 -left-24 w-96 h-96 rounded-full blur-3xl ${
          matched.orbColorA || (matched.isDark ? 'bg-blue-500/15' : 'bg-amber-300/25')
        } ${matched.mode === 'live' ? 'animate-live-orb' : ''}`}
      />
      <div
        className={`absolute -bottom-24 -right-24 w-[28rem] h-[28rem] rounded-full blur-3xl ${
          matched.orbColorB || (matched.isDark ? 'bg-emerald-500/15' : 'bg-sky-300/25')
        } ${matched.mode === 'live' ? 'animate-live-orb' : ''}`}
        style={{ animationDelay: '3.5s' }}
      />
      {matched.mode === 'live' && (
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              'radial-gradient(rgba(255,255,255,0.45) 1px, transparent 1px)',
            backgroundSize: '36px 36px',
          }}
        />
      )}
    </div>
  );
};

export function isDarkScreenBackground(screenKey: ScreenKey, currentUser: Member | null): boolean {
  const cfg = resolveScreenBackground(screenKey, currentUser);
  if (cfg.mode === 'custom_image' || cfg.mode === 'custom_url') return true;
  const allPresets = [...LIVE_BG_PRESETS, ...NATURAL_BG_PRESETS];
  const matched = allPresets.find((p) => p.id === cfg.value);
  return matched ? matched.isDark : true;
}
