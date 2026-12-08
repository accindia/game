import React, { useEffect, useState } from 'react';
import {
  Trophy,
  ClipboardCheck,
  Users,
  Radio,
  Gamepad2,
  Coins,
  ExternalLink,
  Sparkles,
  Volume2,
  ShieldCheck,
  Lock,
  Palette,
  LayoutDashboard,
  Briefcase,
  ArrowRight,
  Mic,
} from 'lucide-react';
import { ActiveWindow, Member, MultiplayerGameType, PartyRoomCategory, PlayerProfile, SiteConfig } from '../types';
import { ClubService } from '../services/clubService';
import { AccLogo } from '../assets/logo';
import { getPrivacySafeDisplay } from '../utils/privacyMask';
import voiceRoomSpecialBg from '../assets/images/voice_room_special_bg_1796612136300.jpg';

interface HomeViewProps {
  siteConfig: SiteConfig;
  onNavigate: (view: ActiveWindow) => void;
  currentUser: Member | null;
  referralSponsor: Member | null;
  onNavigateToIdCard?: () => void;
  onSelectSponsor?: (sponsor: Member | null) => void;
  onRegisterWithMode?: (mode: 'free_gaming' | 'paid_member') => void;
  onOpenBgCustomizer?: () => void;
  onRequireGamingAuth?: (contextLabel: string, pendingTarget?: {
    type: 'voice' | 'game' | 'ranking' | 'tasks' | 'friends' | 'records';
    gameId?: MultiplayerGameType;
    voiceChannel?: { category: PartyRoomCategory; title: string };
  }) => void;
  onLaunchGame?: (gameId: MultiplayerGameType) => void;
  onLaunchClubTab?: (
    tab: 'party' | 'games' | 'entertainment' | 'growth',
    voiceChannel?: { category: PartyRoomCategory; title: string } | null
  ) => void;
}

interface WePlayBannerCard {
  id: string;
  title: string;
  mappedGame: MultiplayerGameType;
  gradient: string;
  border: string;
  shadow: string;
  mascotSvg: React.ReactNode;
}

const WEPLAY_GAME_CARDS: WePlayBannerCard[] = [
  {
    id: 'space_werewolf',
    title: 'Space Werewolf',
    mappedGame: 'whos_spy',
    gradient: 'from-[#818cf8] via-[#6366f1] to-[#4f46e5]',
    border: 'border-indigo-300/70',
    shadow: 'shadow-[0_4px_0_#3730a3]',
    mascotSvg: (
      <svg viewBox="0 0 64 64" className="w-11 h-11 sm:w-13 sm:h-13 drop-shadow-md">
        <circle cx="32" cy="34" r="21" fill="#e0e7ff" stroke="#312e81" strokeWidth="2.5" />
        <rect x="19" y="22" width="26" height="16" rx="8" fill="#1e1b4b" stroke="#38bdf8" strokeWidth="2" />
        <circle cx="27" cy="30" r="2.6" fill="#38bdf8" />
        <circle cx="37" cy="30" r="2.6" fill="#38bdf8" />
        <path d="M20 15 L25 22 L16 22 Z" fill="#c7d2fe" stroke="#312e81" strokeWidth="1.5" />
        <path d="M44 15 L39 22 L48 22 Z" fill="#c7d2fe" stroke="#312e81" strokeWidth="1.5" />
        <path d="M22 47 C22 42 42 42 42 47 L44 56 L20 56 Z" fill="#ffffff" stroke="#312e81" strokeWidth="2" />
      </svg>
    ),
  },
  {
    id: 'oh_my_card',
    title: 'Oh My Card',
    mappedGame: 'number_clash',
    gradient: 'from-[#a3e635] via-[#84cc16] to-[#65a30d]',
    border: 'border-lime-200/80',
    shadow: 'shadow-[0_4px_0_#3f6212]',
    mascotSvg: (
      <svg viewBox="0 0 64 64" className="w-11 h-11 sm:w-13 sm:h-13 drop-shadow-md">
        <g transform="rotate(-12 24 34)">
          <rect x="12" y="14" width="24" height="34" rx="4" fill="#fffbeb" stroke="#3f6212" strokeWidth="2" />
          <text x="24" y="34" textAnchor="middle" fontSize="14" fontWeight="900" fill="#ef4444">A</text>
        </g>
        <g transform="rotate(10 38 32)">
          <rect x="24" y="12" width="26" height="36" rx="4" fill="#ffffff" stroke="#3f6212" strokeWidth="2" />
          <path d="M37 24 L42 30 L37 36 L32 30 Z" fill="#10b981" />
          <circle cx="30" cy="19" r="2" fill="#f59e0b" />
        </g>
      </svg>
    ),
  },
  {
    id: 'ludo',
    title: 'Ludo',
    mappedGame: 'ludo_sprint',
    gradient: 'from-[#c084fc] via-[#9333ea] to-[#7e22ce]',
    border: 'border-purple-300/80',
    shadow: 'shadow-[0_4px_0_#581c87]',
    mascotSvg: (
      <svg viewBox="0 0 64 64" className="w-11 h-11 sm:w-13 sm:h-13 drop-shadow-md">
        <path d="M22 50 C22 39 27 30 27 25 A6 6 0 1 1 17 25 C17 30 22 39 22 50 Z" fill="#f43f5e" stroke="#ffffff" strokeWidth="2" />
        <g transform="rotate(12 43 36)">
          <rect x="30" y="22" width="24" height="24" rx="5" fill="#ffffff" stroke="#4c1d95" strokeWidth="2" />
          <circle cx="36" cy="28" r="2.2" fill="#dc2626" />
          <circle cx="48" cy="28" r="2.2" fill="#1e293b" />
          <circle cx="42" cy="34" r="2.2" fill="#1e293b" />
          <circle cx="36" cy="40" r="2.2" fill="#1e293b" />
          <circle cx="48" cy="40" r="2.2" fill="#dc2626" />
        </g>
      </svg>
    ),
  },
  {
    id: 'guess_drawing',
    title: 'Guess My Drawing',
    mappedGame: 'draw_guess',
    gradient: 'from-[#86efac] via-[#4ade80] to-[#16a34a]',
    border: 'border-emerald-200/80',
    shadow: 'shadow-[0_4px_0_#14532d]',
    mascotSvg: (
      <svg viewBox="0 0 64 64" className="w-11 h-11 sm:w-13 sm:h-13 drop-shadow-md">
        <rect x="14" y="18" width="34" height="28" rx="6" fill="#fef3c7" stroke="#14532d" strokeWidth="2" />
        <g transform="rotate(-35 38 30)">
          <rect x="31" y="10" width="11" height="32" rx="2" fill="#f59e0b" stroke="#78350f" strokeWidth="1.8" />
          <polygon points="31,42 42,42 36.5,51" fill="#fde68a" stroke="#78350f" strokeWidth="1.5" />
          <rect x="31" y="8" width="11" height="6" rx="2" fill="#fb7185" />
        </g>
      </svg>
    ),
  },
  {
    id: 'bingo',
    title: 'Bingo',
    mappedGame: 'lucky_bingo',
    gradient: 'from-[#93c5fd] via-[#6366f1] to-[#4338ca]',
    border: 'border-blue-200/80',
    shadow: 'shadow-[0_4px_0_#312e81]',
    mascotSvg: (
      <svg viewBox="0 0 64 64" className="w-11 h-11 sm:w-13 sm:h-13 drop-shadow-md">
        <rect x="13" y="15" width="30" height="30" rx="6" fill="#312e81" stroke="#ffffff" strokeWidth="2" />
        <circle cx="21" cy="23" r="3.5" fill="#fbbf24" />
        <circle cx="33" cy="23" r="3.5" fill="#38bdf8" />
        <circle cx="21" cy="35" r="3.5" fill="#f472b6" />
        <circle cx="33" cy="35" r="3.5" fill="#34d399" />
        <circle cx="46" cy="43" r="9.5" fill="#fef08a" stroke="#b45309" strokeWidth="2" />
        <text x="46" y="47" textAnchor="middle" fontSize="10" fontWeight="900" fill="#78350f">7</text>
      </svg>
    ),
  },
  {
    id: 'mic_grab',
    title: 'Mic Grab',
    mappedGame: 'mic_grab',
    gradient: 'from-[#fda4af] via-[#f43f5e] to-[#e11d48]',
    border: 'border-rose-200/80',
    shadow: 'shadow-[0_4px_0_#881337]',
    mascotSvg: (
      <svg viewBox="0 0 64 64" className="w-11 h-11 sm:w-13 sm:h-13 drop-shadow-md">
        <g transform="rotate(25 34 32)">
          <rect x="26" y="12" width="16" height="22" rx="8" fill="#fbbf24" stroke="#ffffff" strokeWidth="2" />
          <line x1="26" y1="22" x2="42" y2="22" stroke="#9f1239" strokeWidth="2" />
          <rect x="30" y="34" width="8" height="18" rx="3" fill="#1e293b" stroke="#ffffff" strokeWidth="1.5" />
        </g>
        <circle cx="18" cy="20" r="3" fill="#fef08a" />
        <circle cx="50" cy="42" r="2.5" fill="#fef08a" />
      </svg>
    ),
  },
  {
    id: 'crazy_alpaca',
    title: 'Crazy Alpaca',
    mappedGame: 'ludo_sprint',
    gradient: 'from-[#bef264] via-[#65a30d] to-[#15803d]',
    border: 'border-lime-200/80',
    shadow: 'shadow-[0_4px_0_#14532d]',
    mascotSvg: (
      <svg viewBox="0 0 64 64" className="w-11 h-11 sm:w-13 sm:h-13 drop-shadow-md">
        <ellipse cx="34" cy="42" rx="14" ry="13" fill="#ffffff" stroke="#14532d" strokeWidth="2" />
        <rect x="26" y="14" width="16" height="24" rx="8" fill="#ffffff" stroke="#14532d" strokeWidth="2" />
        <ellipse cx="29" cy="11" rx="2.5" ry="6" fill="#fef3c7" stroke="#14532d" strokeWidth="1.5" />
        <ellipse cx="39" cy="11" rx="2.5" ry="6" fill="#fef3c7" stroke="#14532d" strokeWidth="1.5" />
        <circle cx="30" cy="23" r="2" fill="#0f172a" />
        <circle cx="38" cy="23" r="2" fill="#0f172a" />
        <rect x="27" y="34" width="14" height="4" rx="2" fill="#38bdf8" />
      </svg>
    ),
  },
  {
    id: 'jackaroo',
    title: 'Jackaroo',
    mappedGame: 'tictactoe',
    gradient: 'from-[#fde047] via-[#f59e0b] to-[#d97706]',
    border: 'border-amber-200/80',
    shadow: 'shadow-[0_4px_0_#78350f]',
    mascotSvg: (
      <svg viewBox="0 0 64 64" className="w-11 h-11 sm:w-13 sm:h-13 drop-shadow-md">
        <circle cx="34" cy="34" r="18" fill="#fef3c7" stroke="#92400e" strokeWidth="2.5" />
        <circle cx="27" cy="28" r="5" fill="#ef4444" stroke="#ffffff" strokeWidth="1.5" />
        <circle cx="41" cy="28" r="5" fill="#2563eb" stroke="#ffffff" strokeWidth="1.5" />
        <circle cx="27" cy="40" r="5" fill="#10b981" stroke="#ffffff" strokeWidth="1.5" />
        <circle cx="41" cy="40" r="5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.5" />
        <polygon points="24,14 28,20 34,12 40,20 44,14 42,22 26,22" fill="#fbbf24" stroke="#78350f" strokeWidth="1.5" />
      </svg>
    ),
  },
];

const FEATURED_VOICE_ROOMS: {
  id: string;
  title: string;
  category: PartyRoomCategory;
  tag: string;
  users: string;
  badgeBg: string;
}[] = [
  {
    id: 'vr-party',
    title: '🎉 Party Mic Hub',
    category: 'party',
    tag: 'HOT LIVE',
    users: 'Live Audio',
    badgeBg: 'bg-pink-500/85 text-white',
  },
  {
    id: 'vr-music',
    title: '🎵 Music & Antakshari',
    category: 'music',
    tag: 'DJ STAGE',
    users: 'Live Audio',
    badgeBg: 'bg-sky-500/85 text-white',
  },
  {
    id: 'vr-squad',
    title: '🎮 Squad Voice Chat',
    category: 'gaming',
    tag: 'GAMING',
    users: 'Live Audio',
    badgeBg: 'bg-emerald-500/85 text-white',
  },
];

export const HomeView: React.FC<HomeViewProps> = ({
  onNavigate,
  currentUser,
  referralSponsor,
  onSelectSponsor,
  onOpenBgCustomizer,
  onRequireGamingAuth,
  onLaunchGame,
  onLaunchClubTab,
}) => {
  const [playerProfile, setPlayerProfile] = useState<PlayerProfile | null>(null);

  useEffect(() => {
    if (!currentUser) {
      setPlayerProfile(null);
      return;
    }
    let mounted = true;
    ClubService.getOrCreatePlayerProfile(currentUser).then((prof) => {
      if (mounted) setPlayerProfile(prof);
    });
    const unsub = ClubService.subscribeToPlayerProfile(currentUser.accId, (prof) => {
      if (mounted) setPlayerProfile(prof);
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, [currentUser?.accId]);

  const handleVoiceRoomClick = (
    roomLabel: string,
    voiceChannel?: { category: PartyRoomCategory; title: string }
  ) => {
    if (!currentUser) {
      onRequireGamingAuth?.(roomLabel, { type: 'voice', voiceChannel });
      return;
    }
    if (onLaunchClubTab) {
      onLaunchClubTab('party', voiceChannel || { category: 'party', title: '🎉 Party Mic Hub' });
    } else {
      onNavigate('club');
    }
  };

  const handleGameCardClick = (title: string, gameId: MultiplayerGameType) => {
    if (!currentUser) {
      onRequireGamingAuth?.(`🎮 ${title}`, { type: 'game', gameId });
      return;
    }
    if (onLaunchGame) {
      onLaunchGame(gameId);
    } else {
      onNavigate('club');
    }
  };

  const handleTopActionClick = (
    actionType: 'ranking' | 'tasks' | 'friends' | 'records',
    label: string
  ) => {
    if (!currentUser) {
      onRequireGamingAuth?.(label, { type: actionType });
      return;
    }
    if (actionType === 'friends') {
      onNavigate('chat');
      return;
    }
    if (actionType === 'tasks') {
      onLaunchClubTab ? onLaunchClubTab('entertainment') : onNavigate('club');
      return;
    }
    if (actionType === 'ranking') {
      onLaunchClubTab ? onLaunchClubTab('growth') : onNavigate('club');
      return;
    }
    onLaunchClubTab ? onLaunchClubTab('games') : onNavigate('club');
  };

  const safeSponsor =
    !currentUser && referralSponsor ? getPrivacySafeDisplay(referralSponsor, true) : null;

  return (
    <div className="flex-1 min-h-0 w-full flex flex-col items-center justify-start px-1 sm:px-3 py-1.5 sm:py-2 overflow-y-auto overscroll-contain">
      <div className="w-full max-w-4xl flex flex-col items-center gap-1.5 sm:gap-2 pb-3">
        {/* TOP BRAND HERO HEADER (Premium 3D Medallion Logo & Sculpted Platform Name) */}
        <div className="flex items-center justify-center gap-2.5 sm:gap-3.5 text-center select-none pt-0.5">
          <AccLogo
            spin3d
            size="custom"
            className="w-10 h-10 sm:w-13 sm:h-13 shrink-0"
          />
          <div className="text-left min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              <h1 className="acc-brand-3d-title text-[18px] xs:text-2xl sm:text-3xl font-black font-display tracking-tight leading-[1.2] sm:whitespace-nowrap">
                ACC GAMING INDIA
              </h1>
              <span className="bg-gradient-to-r from-orange-500 via-white to-emerald-500 text-slate-950 font-black text-[9px] sm:text-[10px] px-2 py-0.5 rounded-full border border-white shadow-sm flex items-center gap-1 shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-rose-600 animate-ping" />
                🇮🇳 LIVE
              </span>
            </div>
            <p className="inline-flex items-center gap-1.5 bg-white/75 backdrop-blur-md border border-white/90 px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-extrabold text-indigo-950 mt-0.5 leading-tight shadow-xs">
              <Sparkles className="w-3 h-3 text-amber-500 shrink-0" />
              <span>Explore various fun games &amp; live voice rooms</span>
            </p>
          </div>
        </div>

        {/* MASKED SPONSOR INVITE BAR (Shown only when visitor arrives via ?sponsor= link) */}
        {safeSponsor && (
          <div className="w-full bg-white/95 backdrop-blur-md border-2 border-amber-300 rounded-2xl px-3 py-1.5 shadow-md flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 border border-amber-300">
                <Lock className="w-3.5 h-3.5" />
              </div>
              <div className="min-w-0 text-[11px] leading-tight">
                <span className="font-black text-slate-900 truncate block">
                  आमंत्रित (Sponsor): {safeSponsor.displayName} · {safeSponsor.displayUsername}
                </span>
                <span className="font-mono text-[10px] font-bold text-violet-700">
                  User ID: {safeSponsor.displayAccId} · गोपनीय जानकारी सुरक्षित
                </span>
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onRequireGamingAuth?.('🎮 स्पॉन्सर लिंक जॉइन')}
                className="px-2.5 py-1 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-[10.5px] font-black cursor-pointer shadow-xs"
              >
                फ्री गेमिंग जॉइन ↗
              </button>
              {onSelectSponsor && (
                <button
                  type="button"
                  onClick={() => onSelectSponsor(null)}
                  className="px-2 py-1 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer"
                >
                  हटाएं
                </button>
              )}
            </div>
          </div>
        )}

        {/* MAIN WHITE ROUNDED SHOWCASE SHELL (All Options Visible & Accessible) */}
        <div className="acc-showcase-3d-shell w-full bg-white/95 backdrop-blur-xl rounded-[22px] sm:rounded-[26px] border-[3px] border-white p-2 sm:p-3 space-y-2 text-slate-900">
          {/* 1. TOP USER BAR + RANKING / TASKS / ONLINE FRIEND / THEME / DASHBOARD */}
          <div className="flex items-center justify-between gap-1.5 pb-1.5 border-b border-slate-100 flex-wrap">
            {/* Left: Avatar + Coins + Status Pill + Theme */}
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <button
                type="button"
                onClick={() => {
                  if (!currentUser) {
                    onRequireGamingAuth?.('🎮 गेमिंग प्रोफाइल व कॉइन्स');
                  } else {
                    onNavigate('dashboard');
                  }
                }}
                className="flex items-center gap-1.5 sm:gap-2 cursor-pointer group min-w-0 text-left"
                title={currentUser ? 'मेरा गेमिंग डैशबोर्ड खोलें' : 'फ्री गेमिंग अकाउंट बनाएं / लॉगिन करें'}
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full p-0.5 bg-gradient-to-tr from-[#16083b] via-[#2e1065] to-[#172554] shadow shrink-0 flex items-center justify-center border border-amber-300/60">
                  {currentUser?.avatarUrl ? (
                    <img
                      src={currentUser.avatarUrl}
                      alt={currentUser.fullName}
                      className="w-full h-full object-cover rounded-full bg-slate-900"
                    />
                  ) : (
                    <AccLogo spin3d={false} size="custom" className="w-full h-full" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="inline-flex items-center gap-1 bg-amber-50 border border-amber-200 rounded-full px-1.5 sm:px-2 py-0.5 text-[10.5px] sm:text-xs font-black text-amber-900 tabular-nums">
                      <Coins className="w-3 h-3 text-amber-500 shrink-0" />
                      <span>{currentUser ? (playerProfile?.coins ?? 0).toLocaleString('en-IN') : '0'}</span>
                    </span>
                    {!currentUser && (
                      <span className="inline-flex items-center gap-0.5 bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white px-2 py-0.5 rounded-full text-[9.5px] font-black shadow-xs">
                        Free Join
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] sm:text-[11px] font-bold text-slate-600 truncate max-w-[140px] sm:max-w-[210px] mt-0.5">
                    {currentUser ? `${currentUser.fullName} · ${currentUser.accId}` : 'गेस्ट प्लेयर (क्लिक कर जुड़ें)'}
                  </p>
                </div>
              </button>

              {currentUser && onOpenBgCustomizer && (
                <button
                  type="button"
                  onClick={onOpenBgCustomizer}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-xl bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 text-indigo-800 text-[10px] sm:text-[11px] font-black cursor-pointer shrink-0"
                  title="बैकग्राउंड थीम बदलें"
                >
                  <Palette className="w-3.5 h-3.5" />
                  <span>थीम</span>
                </button>
              )}
            </div>

            {/* Right: Ranking / Tasks / Online Friend / Dashboard */}
            <div className="flex items-center gap-2 sm:gap-3.5 shrink-0 ml-auto">
              <button
                type="button"
                onClick={() => handleTopActionClick('ranking', '🏆 Ranking Leaderboard')}
                className="flex flex-col items-center gap-0.5 group cursor-pointer"
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-rose-500 to-amber-500 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition border-2 border-white ring-1 ring-rose-200">
                  <Trophy className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
                <span className="text-[9px] sm:text-[10px] font-black text-slate-700 leading-snug">
                  Ranking
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleTopActionClick('tasks', '📋 Daily Tasks & Spin')}
                className="flex flex-col items-center gap-0.5 group cursor-pointer"
              >
                <div className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-sky-500 to-blue-600 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition border-2 border-white ring-1 ring-sky-200">
                  <ClipboardCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-rose-500 border border-white" />
                </div>
                <span className="text-[9px] sm:text-[10px] font-black text-slate-700 leading-snug">
                  Tasks
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleTopActionClick('friends', '👥 Online Friends')}
                className="flex flex-col items-center gap-0.5 group cursor-pointer"
              >
                <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition border-2 border-white ring-1 ring-emerald-200">
                  <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </div>
                <span className="text-[9px] sm:text-[10px] font-black text-slate-700 leading-snug whitespace-nowrap">
                  Friends
                </span>
              </button>

              {currentUser && (
                <button
                  type="button"
                  onClick={() => onNavigate('dashboard')}
                  className="flex flex-col items-center gap-0.5 group cursor-pointer"
                >
                  <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-br from-violet-600 to-indigo-700 text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition border-2 border-white ring-1 ring-violet-200">
                    <LayoutDashboard className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  </div>
                  <span className="text-[9px] sm:text-[10px] font-black text-slate-700 leading-snug">
                    Dashboard
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* 2. TOP VOICE ROOM SPOTLIGHT SECTION WITH 3D LIVE STAGE ANIMATION */}
          <div className="acc-voice-stage-3d relative rounded-2xl overflow-hidden border-2 border-violet-300/85 p-2 sm:p-2.5 text-white">
            {/* Special Atmospheric Equalizer & Music Notes Background */}
            <img
              src={voiceRoomSpecialBg}
              alt="Live Voice Room Stage Background"
              className="absolute inset-0 w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-[#1e0a3c]/90 via-[#3b0764]/75 to-[#172554]/88" />
            <div aria-hidden="true" className="acc-stage-beam" />

            <div className="relative z-10 space-y-1.5">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl bg-gradient-to-br from-fuchsia-500 to-violet-600 flex items-center justify-center shadow-md border border-white/45 shrink-0">
                    <Radio className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-yellow-300 animate-pulse" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[9px] font-black uppercase tracking-wider bg-rose-500 text-white px-1.5 py-0.5 rounded-md flex items-center gap-1 shrink-0 shadow-xs">
                        <span className="w-1.5 h-1.5 rounded-full bg-yellow-300 animate-ping" />
                        LIVE VOICE ROOM
                      </span>
                      <span className="inline-flex items-end gap-[2px] h-3 px-0.5" aria-hidden="true">
                        <span className="acc-eq-bar" style={{ animationDelay: '0ms' }} />
                        <span className="acc-eq-bar" style={{ animationDelay: '180ms' }} />
                        <span className="acc-eq-bar" style={{ animationDelay: '340ms' }} />
                        <span className="acc-eq-bar" style={{ animationDelay: '110ms' }} />
                      </span>
                      <span className="text-[9.5px] sm:text-[10px] font-bold text-cyan-200">
                        HD Audio • Music
                      </span>
                    </div>
                    <h2 className="acc-voice-title-3d text-xs sm:text-sm font-black tracking-tight leading-tight truncate mt-0.5">
                      लाइव वॉइस रूम व पार्टी चैट स्टेज (Voice Rooms)
                    </h2>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleVoiceRoomClick('🎙️ Live Voice Room')}
                  className="acc-voice-join-ripple-gold px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 hover:brightness-105 text-slate-950 font-black text-[10.5px] sm:text-xs flex items-center gap-1 cursor-pointer shrink-0 transition active:translate-y-0.5"
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>{currentUser ? 'रूम में प्रवेश करें' : 'वॉइस रूम जॉइन करें'}</span>
                  <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              {/* 3 Interactive 3D Voice Room Channels side-by-side */}
              <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                {FEATURED_VOICE_ROOMS.map((room) => (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() =>
                      handleVoiceRoomClick(room.title, { category: room.category, title: room.title })
                    }
                    className="acc-voice-card-3d group text-left p-1.5 sm:p-2 rounded-xl bg-white/15 hover:bg-white/24 backdrop-blur-md border border-white/30 cursor-pointer flex items-center justify-between gap-1 min-w-0"
                  >
                    <div className="min-w-0 w-full">
                      <div className="flex items-center justify-between gap-1">
                        <span className={`inline-block text-[7.5px] sm:text-[8px] font-black px-1 sm:px-1.5 py-0.2 rounded ${room.badgeBg}`}>
                          {room.tag}
                        </span>
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                      </div>
                      <p className="text-[10px] sm:text-xs font-black text-white truncate mt-0.5 drop-shadow-xs">
                        {room.title}
                      </p>
                      <p className="text-[8.5px] sm:text-[9px] text-purple-100 font-semibold flex items-center gap-1 truncate">
                        <Volume2 className="w-2.5 h-2.5 text-emerald-300 shrink-0" />
                        <span>{room.users}</span>
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 3. GAMES SECTION (Compact Hero + 2-Col / 4-Col Vibrant Banner Cards) */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-0.5">
              <h2 className="text-xs sm:text-sm font-black text-slate-900 flex items-center gap-1.5">
                <span>Games</span>
                <span className="text-[9.5px] font-bold bg-violet-100 text-violet-700 px-2 py-0.5 rounded-full">
                  9 Party Games
                </span>
              </h2>
              <button
                type="button"
                onClick={() => handleTopActionClick('records', '🎮 Game Records & Rooms')}
                className="text-[10.5px] sm:text-[11px] font-bold text-slate-700 hover:text-violet-700 flex items-center gap-1 cursor-pointer"
              >
                <Gamepad2 className="w-3.5 h-3.5 text-violet-600" />
                <span>Game Records →</span>
              </button>
            </div>

            {/* Full-Width Top Featured Game Banner: Who's the Spy */}
            <button
              type="button"
              onClick={() => handleGameCardClick("Who's the Spy", 'whos_spy')}
              className="w-full relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#38bdf8] via-[#2563eb] to-[#1d4ed8] border border-sky-200 shadow-[0_3px_0_#1e40af] hover:brightness-105 active:translate-y-0.5 transition cursor-pointer px-3 sm:px-5 py-1.5 sm:py-2 flex items-center justify-between text-left text-white"
            >
              <div className="space-y-0.5">
                <span className="inline-flex items-center gap-1 text-[8.5px] font-black uppercase bg-white/20 px-1.5 py-0.5 rounded-full">
                  <Sparkles className="w-2.5 h-2.5 text-yellow-300" /> Featured Party Game
                </span>
                <h3 className="text-sm sm:text-base font-black tracking-tight drop-shadow-sm">
                  Who&apos;s the Spy
                </h3>
                <p className="text-[10px] sm:text-xs text-sky-100 font-semibold">
                  सुराग पहचानें और जासूस पकड़ें • 4 Players Live
                </p>
              </div>
              {/* Custom Crisp Spy Detective Mascot SVG */}
              <svg viewBox="0 0 80 72" className="w-12 h-11 sm:w-16 sm:h-13 shrink-0 drop-shadow-lg">
                <ellipse cx="40" cy="64" rx="22" ry="6" fill="#0f172a" opacity="0.25" />
                <path d="M22 62 C22 46 58 46 58 62 Z" fill="#1e293b" stroke="#ffffff" strokeWidth="2" />
                <circle cx="40" cy="36" r="14" fill="#fed7aa" stroke="#0f172a" strokeWidth="2" />
                <rect x="27" y="31" width="11" height="7" rx="2" fill="#0f172a" />
                <rect x="42" y="31" width="11" height="7" rx="2" fill="#0f172a" />
                <line x1="38" y1="34" x2="42" y2="34" stroke="#0f172a" strokeWidth="2" />
                <ellipse cx="40" cy="23" rx="22" ry="5" fill="#334155" stroke="#0f172a" strokeWidth="2" />
                <path d="M27 22 L30 9 L50 9 L53 22 Z" fill="#1e293b" stroke="#0f172a" strokeWidth="2" />
                <rect x="28" y="18" width="24" height="3.5" fill="#fbbf24" />
              </svg>
            </button>

            {/* 2-Column Mobile / 4-Column Desktop Vibrant Game Cards Grid */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5 sm:gap-2">
              {WEPLAY_GAME_CARDS.map((card) => (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => handleGameCardClick(card.title, card.mappedGame)}
                  className={`relative overflow-hidden rounded-xl sm:rounded-2xl bg-gradient-to-r ${card.gradient} border ${card.border} ${card.shadow} hover:brightness-105 active:translate-y-0.5 transition cursor-pointer px-2 sm:px-3 py-1.5 flex items-center justify-between gap-1.5 text-left text-white min-h-[52px] sm:min-h-[58px]`}
                >
                  <div className="flex-1 min-w-0 pr-1 z-10">
                    <span className="text-[11px] sm:text-xs font-black leading-snug drop-shadow-sm block break-words">
                      {card.title}
                    </span>
                    <span className="text-[8.5px] sm:text-[9.5px] font-bold text-white/90 block mt-0.5 leading-snug">
                      {currentUser ? 'Play Now ▶' : 'Join & Play'}
                    </span>
                  </div>
                  <div className="shrink-0 scale-85 sm:scale-95">{card.mascotSvg}</div>
                </button>
              ))}
            </div>
          </div>

          {/* 4. MANDATORY SWIS / TWIS REAL PLATFORM REDIRECT BAR */}
          <div className="rounded-xl sm:rounded-2xl bg-gradient-to-r from-amber-50 via-orange-50 to-yellow-50 border border-amber-300 px-2.5 sm:px-3 py-1.5 flex flex-col sm:flex-row items-center justify-between gap-1.5 sm:gap-2">
            <div className="flex items-center gap-2 min-w-0 text-center sm:text-left">
              <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
                <Briefcase className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              </div>
              <p className="text-[10.5px] sm:text-xs font-bold text-slate-800 leading-snug">
                <strong className="text-amber-950">SWIS (3.30% बचत)</strong> या{' '}
                <strong className="text-amber-950">TWIS (₹150 रेफरल)</strong> जॉइन करना है? कृपया हमारे असली प्लेटफॉर्म{' '}
                <strong className="font-mono text-orange-700">accindia.github.io</strong> पर जाएं!
              </p>
            </div>
            <a
              href="https://accindia.github.io"
              target="_blank"
              rel="noopener noreferrer"
              className="px-2.5 sm:px-3 py-1 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-105 text-white font-black text-[10.5px] sm:text-[11px] flex items-center gap-1.5 shrink-0 shadow-xs transition"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>accindia.github.io पर जाएं</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
};
