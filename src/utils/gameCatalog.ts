import {
  CustomGameRoomDesign,
  GameRoomThemeId,
  GameRoomVariant,
  MultiplayerGameMatch,
  MultiplayerGameType,
} from '../types';

export interface GameRoomThemeSpec {
  id: GameRoomThemeId;
  name: string;
  labelHi: string;
  swatch: string;
  tableShellClass: string;
  headerBannerClass: string;
  boardSurfaceClass: string;
  accentPillClass: string;
  borderAccentClass: string;
}

export const GAME_ROOM_THEMES: Record<GameRoomThemeId, GameRoomThemeSpec> = {
  royal_navy: {
    id: 'royal_navy',
    name: 'Royal Velvet Navy',
    labelHi: 'रॉयल वेल्वेट नेवी',
    swatch: 'from-[#0f172a] via-[#1e3a8a] to-[#312e81]',
    tableShellClass: 'bg-gradient-to-br from-[#0b132b] via-[#172554] to-[#1e1b4b] text-white border-indigo-400/35',
    headerBannerClass: 'bg-gradient-to-r from-[#0f172a] via-[#1e3a8a] to-[#312e81] text-white',
    boardSurfaceClass: 'bg-[#101c3d]/90 border-indigo-400/30 text-white',
    accentPillClass: 'bg-amber-400 text-slate-950',
    borderAccentClass: 'border-indigo-400/40',
  },
  emerald_felt: {
    id: 'emerald_felt',
    name: 'Emerald Casino Felt',
    labelHi: 'एमरल्ड कार्ड फ़ेल्ट',
    swatch: 'from-[#064e3b] via-[#047857] to-[#065f46]',
    tableShellClass: 'bg-gradient-to-br from-[#022c22] via-[#064e3b] to-[#065f46] text-white border-emerald-400/35',
    headerBannerClass: 'bg-gradient-to-r from-[#022c22] via-[#047857] to-[#0f766e] text-white',
    boardSurfaceClass: 'bg-[#053b2c]/90 border-emerald-400/30 text-white',
    accentPillClass: 'bg-amber-300 text-slate-950',
    borderAccentClass: 'border-emerald-400/40',
  },
  neon_cyber: {
    id: 'neon_cyber',
    name: 'Neon Cyber Arena',
    labelHi: 'नियोन साइबर अरीना',
    swatch: 'from-[#090d16] via-[#4c1d95] to-[#0e7490]',
    tableShellClass: 'bg-gradient-to-br from-[#090d16] via-[#2e1065] to-[#164e63] text-white border-cyan-400/40',
    headerBannerClass: 'bg-gradient-to-r from-[#090d16] via-[#6d28d9] to-[#0891b2] text-white',
    boardSurfaceClass: 'bg-[#111827]/90 border-cyan-400/35 text-white',
    accentPillClass: 'bg-cyan-300 text-slate-950',
    borderAccentClass: 'border-cyan-400/40',
  },
  sunset_gold: {
    id: 'sunset_gold',
    name: 'Royal Sunset Gold',
    labelHi: 'रॉयल गोल्ड लाउंज',
    swatch: 'from-[#451a03] via-[#92400e] to-[#b45309]',
    tableShellClass: 'bg-gradient-to-br from-[#291003] via-[#78350f] to-[#9a3412] text-white border-amber-300/40',
    headerBannerClass: 'bg-gradient-to-r from-[#451a03] via-[#b45309] to-[#9a3412] text-white',
    boardSurfaceClass: 'bg-[#3b1806]/90 border-amber-300/35 text-white',
    accentPillClass: 'bg-amber-300 text-slate-950',
    borderAccentClass: 'border-amber-400/45',
  },
  cosmic_space: {
    id: 'cosmic_space',
    name: 'Cosmic Starship',
    labelHi: 'कॉस्मिक स्पेस डेक',
    swatch: 'from-[#030712] via-[#312e81] to-[#1e1b4b]',
    tableShellClass: 'bg-gradient-to-br from-[#030712] via-[#1e1b4b] to-[#0f172a] text-white border-sky-400/35',
    headerBannerClass: 'bg-gradient-to-r from-[#020617] via-[#3730a3] to-[#1e3a8a] text-white',
    boardSurfaceClass: 'bg-[#0b1026]/95 border-sky-400/30 text-white',
    accentPillClass: 'bg-sky-300 text-slate-950',
    borderAccentClass: 'border-sky-400/40',
  },
  cherry_studio: {
    id: 'cherry_studio',
    name: 'Cherry Concert Stage',
    labelHi: 'चेरी पार्टी स्टेज',
    swatch: 'from-[#4c0519] via-[#9f1239] to-[#be185d]',
    tableShellClass: 'bg-gradient-to-br from-[#3b0414] via-[#881337] to-[#701a75] text-white border-rose-300/35',
    headerBannerClass: 'bg-gradient-to-r from-[#4c0519] via-[#be123c] to-[#9d174d] text-white',
    boardSurfaceClass: 'bg-[#45071b]/90 border-rose-300/30 text-white',
    accentPillClass: 'bg-amber-300 text-slate-950',
    borderAccentClass: 'border-rose-300/40',
  },
};

export interface DedicatedGameSpec {
  variant: GameRoomVariant;
  baseGameType: MultiplayerGameType;
  title: string;
  shortTitle: string;
  hindiTitle: string;
  tagline: string;
  rulesHi: string;
  minPlayers: number;
  maxPlayers: number;
  defaultRounds: number;
  prizeXp: number;
  prizeCoins: number;
  defaultTheme: GameRoomThemeId;
  homeGradient: string;
  homeBorder: string;
  homeShadow: string;
  badgeText: string;
}

export const DEDICATED_GAMES: DedicatedGameSpec[] = [
  {
    variant: 'whos_spy',
    baseGameType: 'whos_spy',
    title: "Who's the Spy?",
    shortTitle: "Who's the Spy",
    hindiTitle: 'कौन है जासूस',
    tagline: '4P Social Deduction',
    rulesHi: 'हर खिलाड़ी को एक गुप्त शब्द मिलता है (जासूस का शब्द अलग)। सुराग दें और वोटिंग से जासूस पकड़ें!',
    minPlayers: 2,
    maxPlayers: 4,
    defaultRounds: 1,
    prizeXp: 90,
    prizeCoins: 75,
    defaultTheme: 'royal_navy',
    homeGradient: 'from-[#0284c7] via-[#1d4ed8] to-[#1e3a8a]',
    homeBorder: 'border-sky-300/60',
    homeShadow: 'shadow-[0_4px_0_#1e3a8a]',
    badgeText: 'FEATURED · 4P',
  },
  {
    variant: 'space_werewolf',
    baseGameType: 'whos_spy',
    title: 'Space Werewolf',
    shortTitle: 'Space Werewolf',
    hindiTitle: 'स्पेस वेयरवुल्फ़',
    tagline: 'Starship · 4P',
    rulesHi: 'अंतरिक्ष यान के सिस्टम ठीक करें, Crewmates की मदद करें या Impostor Werewolf को एयरलॉक से बाहर वोट करें!',
    minPlayers: 2,
    maxPlayers: 4,
    defaultRounds: 1,
    prizeXp: 95,
    prizeCoins: 80,
    defaultTheme: 'cosmic_space',
    homeGradient: 'from-[#4338ca] via-[#3730a3] to-[#1e1b4b]',
    homeBorder: 'border-indigo-300/60',
    homeShadow: 'shadow-[0_4px_0_#1e1b4b]',
    badgeText: 'STARSHIP',
  },
  {
    variant: 'number_clash',
    baseGameType: 'number_clash',
    title: 'Oh My Card',
    shortTitle: 'Oh My Card',
    hindiTitle: 'कार्ड नंबर क्लैश',
    tagline: 'Card Duel · 2P',
    rulesHi: '1 से 15 तक ताश के कार्ड्स से माइंड गेम खेलें! हर राउंड में सही बड़ा या चतुर कार्ड चलकर जीतें।',
    minPlayers: 2,
    maxPlayers: 2,
    defaultRounds: 5,
    prizeXp: 75,
    prizeCoins: 65,
    defaultTheme: 'emerald_felt',
    homeGradient: 'from-[#15803d] via-[#166534] to-[#064e3b]',
    homeBorder: 'border-emerald-300/60',
    homeShadow: 'shadow-[0_4px_0_#052e16]',
    badgeText: 'CARD TABLE',
  },
  {
    variant: 'ludo_sprint',
    baseGameType: 'ludo_sprint',
    title: 'Ludo Club Sprint',
    shortTitle: 'Ludo',
    hindiTitle: 'लूडो क्लब रेस',
    tagline: '4P Board Race',
    rulesHi: 'पासा फेंकें (6 पर बोनस चांस), ⭐ सेफ़ ज़ोन में सुरक्षित रहें, विरोधियों को काटें और 24-टाइल फिनिश तक पहुंचें!',
    minPlayers: 2,
    maxPlayers: 4,
    defaultRounds: 1,
    prizeXp: 100,
    prizeCoins: 80,
    defaultTheme: 'royal_navy',
    homeGradient: 'from-[#9333ea] via-[#7e22ce] to-[#581c87]',
    homeBorder: 'border-purple-300/60',
    homeShadow: 'shadow-[0_4px_0_#3b0764]',
    badgeText: 'CLASSIC LUDO',
  },
  {
    variant: 'draw_guess',
    baseGameType: 'draw_guess',
    title: 'Guess My Drawing',
    shortTitle: 'Guess My Drawing',
    hindiTitle: 'लाइव ड्रॉ & गेस',
    tagline: 'Live Canvas · 4P',
    rulesHi: 'लाइव कैनवास पर शब्द का चित्र बनाएं और अन्य खिलाड़ियों के सही उत्तर से तेज़ पॉइंट्स कमाएं!',
    minPlayers: 2,
    maxPlayers: 4,
    defaultRounds: 3,
    prizeXp: 95,
    prizeCoins: 80,
    defaultTheme: 'emerald_felt',
    homeGradient: 'from-[#0d9488] via-[#0f766e] to-[#115e59]',
    homeBorder: 'border-teal-300/60',
    homeShadow: 'shadow-[0_4px_0_#134e4a]',
    badgeText: 'ART STUDIO',
  },
  {
    variant: 'lucky_bingo',
    baseGameType: 'lucky_bingo',
    title: 'Bingo Party',
    shortTitle: 'Bingo',
    hindiTitle: 'लकी बिंगो 5×5',
    tagline: '5×5 Grid · 4P',
    rulesHi: 'अपनी बारी पर नंबर कॉल करें और 5×5 ग्रिड में किसी भी 2 लाइन को सबसे पहले पूरा कर B-I-N-G-O जीतें!',
    minPlayers: 2,
    maxPlayers: 4,
    defaultRounds: 1,
    prizeXp: 85,
    prizeCoins: 70,
    defaultTheme: 'neon_cyber',
    homeGradient: 'from-[#2563eb] via-[#1d4ed8] to-[#1e3a8a]',
    homeBorder: 'border-blue-300/60',
    homeShadow: 'shadow-[0_4px_0_#172554]',
    badgeText: '5x5 BINGO',
  },
  {
    variant: 'mic_grab',
    baseGameType: 'mic_grab',
    title: 'Mic Grab Showdown',
    shortTitle: 'Mic Grab',
    hindiTitle: 'माइक बज़र स्टेज',
    tagline: 'Buzzer Stage · 4P',
    rulesHi: 'बज़र खुलते ही मिलीसेकंड में माइक पकड़ें (+10 बोनस) और सही जवाब देकर शोडाउन चैंपियन बनें!',
    minPlayers: 2,
    maxPlayers: 4,
    defaultRounds: 4,
    prizeXp: 85,
    prizeCoins: 75,
    defaultTheme: 'cherry_studio',
    homeGradient: 'from-[#e11d48] via-[#be123c] to-[#881337]',
    homeBorder: 'border-rose-300/60',
    homeShadow: 'shadow-[0_4px_0_#4c0519]',
    badgeText: 'LIVE STAGE',
  },
  {
    variant: 'crazy_alpaca',
    baseGameType: 'ludo_sprint',
    title: 'Crazy Alpaca',
    shortTitle: 'Crazy Alpaca',
    hindiTitle: 'क्रेज़ी अल्पाका रेस',
    tagline: 'Turbo Dash · 4P',
    rulesHi: 'स्टैमिना बचाएं और ट्रॉट (+1..3), टर्बो डैश (+3..6) या हॉप-पुश से अपने अल्पाका को सबसे पहले फिनिश लाइन पहुंचाएं!',
    minPlayers: 2,
    maxPlayers: 4,
    defaultRounds: 1,
    prizeXp: 90,
    prizeCoins: 75,
    defaultTheme: 'emerald_felt',
    homeGradient: 'from-[#4d7c0f] via-[#3f6212] to-[#1a2e05]',
    homeBorder: 'border-lime-300/60',
    homeShadow: 'shadow-[0_4px_0_#1a2e05]',
    badgeText: 'ANIMAL DASH',
  },
  {
    variant: 'jackaroo',
    baseGameType: 'ludo_sprint',
    title: 'Jackaroo Royal',
    shortTitle: 'Jackaroo',
    hindiTitle: 'जैकरू मार्बल कार्ड्स',
    tagline: 'Marble Cards · 4P',
    rulesHi: 'हाथ के 4 कार्ड्स (1, 2, 4, 6, ⚡8) से अपनी रंगीन मार्बल गोटी को सेफ़ कैंप होते हुए होम में ले जाएं और विरोधियों को कैप्चर करें!',
    minPlayers: 2,
    maxPlayers: 4,
    defaultRounds: 1,
    prizeXp: 100,
    prizeCoins: 85,
    defaultTheme: 'sunset_gold',
    homeGradient: 'from-[#b45309] via-[#92400e] to-[#78350f]',
    homeBorder: 'border-amber-300/60',
    homeShadow: 'shadow-[0_4px_0_#451a03]',
    badgeText: 'ROYAL MARBLES',
  },
  {
    variant: 'quiz_battle',
    baseGameType: 'quiz_battle',
    title: 'Quiz Battle',
    shortTitle: 'Quiz Battle',
    hindiTitle: 'GK & टेक क्विज़',
    tagline: 'Trivia Arena · 4P',
    rulesHi: '12 रोमांचक GK, टेक और विज्ञान के सवालों के सही जवाब देकर सर्वाधिक स्कोर बनाएं!',
    minPlayers: 2,
    maxPlayers: 4,
    defaultRounds: 12,
    prizeXp: 80,
    prizeCoins: 70,
    defaultTheme: 'royal_navy',
    homeGradient: 'from-[#7c3aed] via-[#6d28d9] to-[#4c1d95]',
    homeBorder: 'border-violet-300/60',
    homeShadow: 'shadow-[0_4px_0_#2e1065]',
    badgeText: 'TRIVIA',
  },
  {
    variant: 'tictactoe',
    baseGameType: 'tictactoe',
    title: 'Tic-Tac-Toe Blitz',
    shortTitle: 'Tic-Tac-Toe',
    hindiTitle: 'टिक-टैक-टो X/O',
    tagline: 'Strategy Duel · 2P',
    rulesHi: 'क्लासिक 3×3 X और O रणनीति लड़ाई! लगातार 3 चिह्न मिलाएं और तुरंत जीत दर्ज करें।',
    minPlayers: 2,
    maxPlayers: 2,
    defaultRounds: 1,
    prizeXp: 60,
    prizeCoins: 50,
    defaultTheme: 'neon_cyber',
    homeGradient: 'from-[#0284c7] via-[#0369a1] to-[#0c4a6e]',
    homeBorder: 'border-cyan-300/60',
    homeShadow: 'shadow-[0_4px_0_#082f49]',
    badgeText: '2P BLITZ',
  },
];

export function getDedicatedGameSpec(variant?: GameRoomVariant | null): DedicatedGameSpec {
  return (
    DEDICATED_GAMES.find((g) => g.variant === variant) ||
    DEDICATED_GAMES[0]
  );
}

export function resolveBaseGameType(variant: GameRoomVariant): MultiplayerGameType {
  return getDedicatedGameSpec(variant).baseGameType;
}

export function getMatchVariant(match: Pick<MultiplayerGameMatch, 'gameType' | 'boardState'>): GameRoomVariant {
  try {
    const parsed = JSON.parse(match.boardState || '{}') as { variant?: string };
    if (parsed.variant && DEDICATED_GAMES.some((g) => g.variant === parsed.variant)) {
      return parsed.variant as GameRoomVariant;
    }
  } catch {
    // ignore malformed json
  }
  return match.gameType;
}

export function getMatchRoomDesign(match: Pick<MultiplayerGameMatch, 'gameType' | 'boardState' | 'maxPlayers' | 'entryCoins' | 'title'>): CustomGameRoomDesign {
  const variant = getMatchVariant(match);
  const spec = getDedicatedGameSpec(variant);
  const fallback: CustomGameRoomDesign = {
    roomTitle: match.title,
    themeId: spec.defaultTheme,
    privacy: 'public',
    maxPlayers: match.maxPlayers || spec.maxPlayers,
    entryCoins: match.entryCoins || 0,
    rounds: spec.defaultRounds,
    allowBots: true,
  };
  try {
    const parsed = JSON.parse(match.boardState || '{}') as { roomDesign?: Partial<CustomGameRoomDesign> };
    if (parsed.roomDesign && typeof parsed.roomDesign === 'object') {
      const themeId =
        parsed.roomDesign.themeId && GAME_ROOM_THEMES[parsed.roomDesign.themeId]
          ? parsed.roomDesign.themeId
          : spec.defaultTheme;
      return {
        ...fallback,
        ...parsed.roomDesign,
        themeId,
      };
    }
  } catch {
    // ignore
  }
  return fallback;
}

const PRESET_STORAGE_PREFIX = 'acc_custom_room_preset_';

export function loadSavedRoomDesign(variant: GameRoomVariant): CustomGameRoomDesign {
  const spec = getDedicatedGameSpec(variant);
  const defaults: CustomGameRoomDesign = {
    roomTitle: `${spec.shortTitle} VIP रूम`,
    themeId: spec.defaultTheme,
    privacy: 'public',
    inviteCode: Math.random().toString(36).slice(2, 8).toUpperCase(),
    maxPlayers: spec.maxPlayers,
    entryCoins: 0,
    rounds: spec.defaultRounds,
    allowBots: true,
    customRuleTag: 'Standard Mode',
  };
  try {
    const raw = localStorage.getItem(`${PRESET_STORAGE_PREFIX}${variant}`);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<CustomGameRoomDesign>;
    const validTheme = parsed.themeId && GAME_ROOM_THEMES[parsed.themeId] ? parsed.themeId : spec.defaultTheme;
    return {
      ...defaults,
      ...parsed,
      themeId: validTheme,
      maxPlayers: Math.max(spec.minPlayers, Math.min(spec.maxPlayers, Number(parsed.maxPlayers || spec.maxPlayers))),
    };
  } catch {
    return defaults;
  }
}

export function saveRoomDesignPreset(variant: GameRoomVariant, design: CustomGameRoomDesign): void {
  try {
    localStorage.setItem(`${PRESET_STORAGE_PREFIX}${variant}`, JSON.stringify(design));
  } catch {
    // ignore storage quota errors
  }
}
