import React, { useEffect, useState } from 'react';
import {
  Trophy,
  ClipboardCheck,
  Users,
  Radio,
  Gamepad2,
  Coins,
  ExternalLink,
  Volume2,
  ShieldCheck,
  Lock,
  Palette,
  LayoutDashboard,
  Briefcase,
  ArrowRight,
  Mic,
} from 'lucide-react';
import { ActiveWindow, GameRoomVariant, Member, PartyRoomCategory, PlayerProfile, SiteConfig } from '../types';
import { ClubService } from '../services/clubService';
import { AccLogo } from '../assets/logo';
import { getPrivacySafeDisplay } from '../utils/privacyMask';
import { DEDICATED_GAMES, DedicatedGameSpec } from '../utils/gameCatalog';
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
    gameId?: GameRoomVariant;
    voiceChannel?: { category: PartyRoomCategory; title: string };
  }) => void;
  onLaunchGame?: (gameId: GameRoomVariant) => void;
  onLaunchClubTab?: (
    tab: 'party' | 'games' | 'entertainment' | 'growth',
    voiceChannel?: { category: PartyRoomCategory; title: string } | null
  ) => void;
}

const MASCOT_BY_VARIANT: Record<GameRoomVariant, React.ReactNode> = {
  whos_spy: (
    <svg viewBox="0 0 80 72" className="w-14 h-12 sm:w-16 sm:h-14 shrink-0 drop-shadow-md">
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
  ),
  space_werewolf: (
    <svg viewBox="0 0 64 64" className="w-11 h-11 drop-shadow-md">
      <circle cx="32" cy="34" r="20" fill="#e0e7ff" stroke="#1e1b4b" strokeWidth="2.5" />
      <rect x="19" y="22" width="26" height="15" rx="7.5" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
      <circle cx="27" cy="29.5" r="2.5" fill="#38bdf8" />
      <circle cx="37" cy="29.5" r="2.5" fill="#38bdf8" />
      <path d="M20 15 L25 22 L16 22 Z" fill="#c7d2fe" stroke="#1e1b4b" strokeWidth="1.5" />
      <path d="M44 15 L39 22 L48 22 Z" fill="#c7d2fe" stroke="#1e1b4b" strokeWidth="1.5" />
      <path d="M22 46 C22 41 42 41 42 46 L44 55 L20 55 Z" fill="#ffffff" stroke="#1e1b4b" strokeWidth="2" />
    </svg>
  ),
  number_clash: (
    <svg viewBox="0 0 64 64" className="w-11 h-11 drop-shadow-md">
      <g transform="rotate(-12 24 34)">
        <rect x="12" y="14" width="24" height="34" rx="4" fill="#fffbeb" stroke="#064e3b" strokeWidth="2" />
        <text x="24" y="34" textAnchor="middle" fontSize="14" fontWeight="900" fill="#dc2626">A</text>
      </g>
      <g transform="rotate(10 38 32)">
        <rect x="24" y="12" width="26" height="36" rx="4" fill="#ffffff" stroke="#064e3b" strokeWidth="2" />
        <path d="M37 24 L42 30 L37 36 L32 30 Z" fill="#059669" />
        <circle cx="30" cy="19" r="2" fill="#d97706" />
      </g>
    </svg>
  ),
  ludo_sprint: (
    <svg viewBox="0 0 64 64" className="w-11 h-11 drop-shadow-md">
      <path d="M22 50 C22 39 27 30 27 25 A6 6 0 1 1 17 25 C17 30 22 39 22 50 Z" fill="#fb7185" stroke="#ffffff" strokeWidth="2" />
      <g transform="rotate(12 43 36)">
        <rect x="30" y="22" width="24" height="24" rx="5" fill="#ffffff" stroke="#4c1d95" strokeWidth="2" />
        <circle cx="36" cy="28" r="2.2" fill="#dc2626" />
        <circle cx="48" cy="28" r="2.2" fill="#0f172a" />
        <circle cx="42" cy="34" r="2.2" fill="#0f172a" />
        <circle cx="36" cy="40" r="2.2" fill="#0f172a" />
        <circle cx="48" cy="40" r="2.2" fill="#dc2626" />
      </g>
    </svg>
  ),
  draw_guess: (
    <svg viewBox="0 0 64 64" className="w-11 h-11 drop-shadow-md">
      <rect x="14" y="18" width="34" height="28" rx="6" fill="#fef3c7" stroke="#134e4a" strokeWidth="2" />
      <g transform="rotate(-35 38 30)">
        <rect x="31" y="10" width="11" height="32" rx="2" fill="#f59e0b" stroke="#78350f" strokeWidth="1.8" />
        <polygon points="31,42 42,42 36.5,51" fill="#fde68a" stroke="#78350f" strokeWidth="1.5" />
        <rect x="31" y="8" width="11" height="6" rx="2" fill="#fb7185" />
      </g>
    </svg>
  ),
  lucky_bingo: (
    <svg viewBox="0 0 64 64" className="w-11 h-11 drop-shadow-md">
      <rect x="13" y="15" width="30" height="30" rx="6" fill="#1e1b4b" stroke="#ffffff" strokeWidth="2" />
      <circle cx="21" cy="23" r="3.5" fill="#fbbf24" />
      <circle cx="33" cy="23" r="3.5" fill="#38bdf8" />
      <circle cx="21" cy="35" r="3.5" fill="#f472b6" />
      <circle cx="33" cy="35" r="3.5" fill="#34d399" />
      <circle cx="46" cy="43" r="9.5" fill="#fef08a" stroke="#b45309" strokeWidth="2" />
      <text x="46" y="47" textAnchor="middle" fontSize="10" fontWeight="900" fill="#78350f">7</text>
    </svg>
  ),
  mic_grab: (
    <svg viewBox="0 0 64 64" className="w-11 h-11 drop-shadow-md">
      <g transform="rotate(25 34 32)">
        <rect x="26" y="12" width="16" height="22" rx="8" fill="#fbbf24" stroke="#ffffff" strokeWidth="2" />
        <line x1="26" y1="22" x2="42" y2="22" stroke="#9f1239" strokeWidth="2" />
        <rect x="30" y="34" width="8" height="18" rx="3" fill="#0f172a" stroke="#ffffff" strokeWidth="1.5" />
      </g>
      <circle cx="18" cy="20" r="3" fill="#fef08a" />
      <circle cx="50" cy="42" r="2.5" fill="#fef08a" />
    </svg>
  ),
  crazy_alpaca: (
    <svg viewBox="0 0 64 64" className="w-11 h-11 drop-shadow-md">
      <ellipse cx="34" cy="42" rx="14" ry="13" fill="#ffffff" stroke="#1a2e05" strokeWidth="2" />
      <rect x="26" y="14" width="16" height="24" rx="8" fill="#ffffff" stroke="#1a2e05" strokeWidth="2" />
      <ellipse cx="29" cy="11" rx="2.5" ry="6" fill="#fef3c7" stroke="#1a2e05" strokeWidth="1.5" />
      <ellipse cx="39" cy="11" rx="2.5" ry="6" fill="#fef3c7" stroke="#1a2e05" strokeWidth="1.5" />
      <circle cx="30" cy="23" r="2" fill="#0f172a" />
      <circle cx="38" cy="23" r="2" fill="#0f172a" />
      <rect x="27" y="34" width="14" height="4" rx="2" fill="#38bdf8" />
    </svg>
  ),
  jackaroo: (
    <svg viewBox="0 0 64 64" className="w-11 h-11 drop-shadow-md">
      <circle cx="34" cy="34" r="18" fill="#fef3c7" stroke="#451a03" strokeWidth="2.5" />
      <circle cx="27" cy="28" r="5" fill="#ef4444" stroke="#ffffff" strokeWidth="1.5" />
      <circle cx="41" cy="28" r="5" fill="#2563eb" stroke="#ffffff" strokeWidth="1.5" />
      <circle cx="27" cy="40" r="5" fill="#10b981" stroke="#ffffff" strokeWidth="1.5" />
      <circle cx="41" cy="40" r="5" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.5" />
      <polygon points="24,14 28,20 34,12 40,20 44,14 42,22 26,22" fill="#fbbf24" stroke="#451a03" strokeWidth="1.5" />
    </svg>
  ),
  quiz_battle: (
    <svg viewBox="0 0 64 64" className="w-11 h-11 drop-shadow-md">
      <circle cx="32" cy="32" r="20" fill="#ede9fe" stroke="#2e1065" strokeWidth="2.5" />
      <text x="32" y="40" textAnchor="middle" fontSize="24" fontWeight="900" fill="#5b21b6">?</text>
      <circle cx="49" cy="16" r="5" fill="#fbbf24" stroke="#2e1065" strokeWidth="1.8" />
    </svg>
  ),
  tictactoe: (
    <svg viewBox="0 0 64 64" className="w-11 h-11 drop-shadow-md">
      <rect x="12" y="12" width="40" height="40" rx="8" fill="#f0f9ff" stroke="#082f49" strokeWidth="2.2" />
      <line x1="25" y1="14" x2="25" y2="50" stroke="#94a3b8" strokeWidth="2" />
      <line x1="39" y1="14" x2="39" y2="50" stroke="#94a3b8" strokeWidth="2" />
      <line x1="14" y1="25" x2="50" y2="25" stroke="#94a3b8" strokeWidth="2" />
      <line x1="14" y1="39" x2="50" y2="39" stroke="#94a3b8" strokeWidth="2" />
      <text x="18.5" y="22.5" textAnchor="middle" fontSize="10" fontWeight="900" fill="#0284c7">X</text>
      <text x="45.5" y="47" textAnchor="middle" fontSize="10" fontWeight="900" fill="#e11d48">O</text>
      <text x="32" y="35.5" textAnchor="middle" fontSize="10" fontWeight="900" fill="#0284c7">X</text>
    </svg>
  ),
};

const FEATURED_VOICE_ROOMS: {
  id: string;
  title: string;
  category: PartyRoomCategory;
  tag: string;
  users: string;
}[] = [
  {
    id: 'vr-party',
    title: '🎉 Party Mic Hub',
    category: 'party',
    tag: 'HOT LIVE',
    users: 'Live Audio',
  },
  {
    id: 'vr-music',
    title: '🎵 Music & Antakshari',
    category: 'music',
    tag: 'DJ STAGE',
    users: 'Live Audio',
  },
  {
    id: 'vr-squad',
    title: '🎮 Squad Voice Chat',
    category: 'gaming',
    tag: 'GAMING',
    users: 'Live Audio',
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

  const handleGameCardClick = (spec: DedicatedGameSpec) => {
    if (!currentUser) {
      onRequireGamingAuth?.(`🎮 ${spec.title}`, { type: 'game', gameId: spec.variant });
      return;
    }
    if (onLaunchGame) {
      onLaunchGame(spec.variant);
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
  const featuredGame = DEDICATED_GAMES[0];
  const gridGames = DEDICATED_GAMES.slice(1);

  return (
    <div className="flex-1 min-h-0 w-full overflow-y-auto overscroll-contain px-1 sm:px-3 py-1.5 sm:py-3">
      <div className="w-full max-w-5xl mx-auto flex flex-col gap-3 sm:gap-4 pb-4">
        {/* MASKED SPONSOR INVITE BAR */}
        {safeSponsor && (
          <div className="w-full bg-white/95 backdrop-blur-md border border-amber-300 rounded-2xl px-3.5 py-2.5 shadow-sm flex items-center justify-between gap-2.5 flex-wrap">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0 border border-amber-200">
                <Lock className="w-4 h-4" />
              </div>
              <div className="min-w-0 text-xs leading-snug">
                <span className="font-bold text-slate-900 truncate block">
                  आमंत्रित (Sponsor): {safeSponsor.displayName} · {safeSponsor.displayUsername}
                </span>
                <span className="font-mono text-[11px] font-semibold text-violet-700">
                  User ID: {safeSponsor.displayAccId} · गोपनीय जानकारी सुरक्षित
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onRequireGamingAuth?.('🎮 स्पॉन्सर लिंक जॉइन')}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold cursor-pointer shadow-xs whitespace-nowrap"
              >
                फ्री गेमिंग जॉइन ↗
              </button>
              {onSelectSponsor && (
                <button
                  type="button"
                  onClick={() => onSelectSponsor(null)}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  हटाएं
                </button>
              )}
            </div>
          </div>
        )}

        {/* 1. PLAYER IDENTITY & QUICK-ACTION BAR */}
        <section className="w-full bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 px-3 sm:px-4 py-2.5 shadow-xs flex flex-wrap items-center justify-between gap-3 text-slate-900">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                if (!currentUser) {
                  onRequireGamingAuth?.('🎮 गेमिंग प्रोफाइल व कॉइन्स');
                } else {
                  onNavigate('dashboard');
                }
              }}
              className="flex items-center gap-2.5 cursor-pointer group min-w-0 text-left"
              title={currentUser ? 'मेरा गेमिंग डैशबोर्ड खोलें' : 'फ्री गेमिंग अकाउंट बनाएं / लॉगिन करें'}
            >
              <div className="w-10 h-10 rounded-full p-0.5 bg-gradient-to-tr from-[#16083b] via-[#2e1065] to-[#172554] shadow-xs shrink-0 flex items-center justify-center border border-amber-300/60">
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
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-xs sm:text-sm font-black text-slate-900 truncate max-w-[165px] sm:max-w-[240px]">
                    {currentUser ? currentUser.fullName : 'गेस्ट प्लेयर'}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-black text-amber-800 tabular-nums font-mono">
                    <Coins className="w-3.5 h-3.5 text-amber-500 shrink-0" />
                    <span>{currentUser ? (playerProfile?.coins ?? 0).toLocaleString('en-IN') : '0'}</span>
                  </span>
                </div>
                <p className="text-[11px] font-medium text-slate-500 truncate mt-0.5">
                  {currentUser ? `${currentUser.accId} · डैशबोर्ड खोलें` : 'क्लिक करें और ₹0 में फ्री गेमिंग ID पाएं'}
                </p>
              </div>
            </button>

            {currentUser && onOpenBgCustomizer && (
              <button
                type="button"
                onClick={onOpenBgCustomizer}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-indigo-50 border border-slate-200 hover:border-indigo-200 text-slate-700 hover:text-indigo-800 text-xs font-bold cursor-pointer shrink-0 transition whitespace-nowrap"
                title="बैकग्राउंड थीम बदलें"
              >
                <Palette className="w-3.5 h-3.5" />
                <span className="hidden xs:inline">थीम</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0 ml-auto overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => handleTopActionClick('ranking', '🏆 Ranking Leaderboard')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200/80 text-rose-900 text-xs font-bold cursor-pointer transition whitespace-nowrap shrink-0"
            >
              <Trophy className="w-3.5 h-3.5 text-rose-600 shrink-0" />
              <span>Ranking</span>
            </button>

            <button
              type="button"
              onClick={() => handleTopActionClick('tasks', '📋 Daily Tasks & Spin')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-sky-50 hover:bg-sky-100 border border-sky-200/80 text-sky-900 text-xs font-bold cursor-pointer transition whitespace-nowrap shrink-0"
            >
              <ClipboardCheck className="w-3.5 h-3.5 text-sky-600 shrink-0" />
              <span>Tasks</span>
            </button>

            <button
              type="button"
              onClick={() => handleTopActionClick('friends', '👥 Online Friends')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/80 text-emerald-900 text-xs font-bold cursor-pointer transition whitespace-nowrap shrink-0"
            >
              <Users className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>Friends</span>
            </button>

            {currentUser ? (
              <button
                type="button"
                onClick={() => onNavigate('dashboard')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-violet-600 hover:bg-violet-700 text-white text-xs font-bold cursor-pointer transition whitespace-nowrap shrink-0 shadow-xs"
              >
                <LayoutDashboard className="w-3.5 h-3.5 shrink-0" />
                <span>Dashboard</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => onRequireGamingAuth?.('🎮 फ्री गेमिंग रजिस्ट्रेशन')}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-105 text-white text-xs font-bold cursor-pointer transition whitespace-nowrap shrink-0 shadow-xs"
              >
                <Gamepad2 className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>Free Join (₹0)</span>
              </button>
            )}
          </div>
        </section>

        {/* 2. DOMINANT HERO SPOTLIGHT: LIVE VOICE ROOMS STAGE */}
        <section className="acc-voice-stage-3d relative rounded-2xl overflow-hidden border border-violet-300/70 p-3.5 sm:p-5 text-white">
          <img
            src={voiceRoomSpecialBg}
            alt="Live Voice Room Stage Background"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#16083b]/95 via-[#2e1065]/82 to-[#172554]/92" />
          <div aria-hidden="true" className="acc-stage-beam" />

          <div className="relative z-10 space-y-3.5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start sm:items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-fuchsia-500 to-violet-600 flex items-center justify-center shadow-md border border-white/30 shrink-0">
                  <Radio className="w-5 h-5 text-yellow-300" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-cyan-200">
                    <span className="text-rose-300 font-black">LIVE VOICE ROOMS</span>
                    <span aria-hidden="true" className="text-white/40">•</span>
                    <span>HD Audio &amp; Music Stage</span>
                    <span className="inline-flex items-end gap-[2px] h-3 px-0.5" aria-hidden="true">
                      <span className="acc-eq-bar" style={{ animationDelay: '0ms' }} />
                      <span className="acc-eq-bar" style={{ animationDelay: '180ms' }} />
                      <span className="acc-eq-bar" style={{ animationDelay: '340ms' }} />
                    </span>
                  </div>
                  <h1 className="acc-voice-title-3d text-base sm:text-xl font-black tracking-tight leading-snug mt-0.5">
                    लाइव वॉइस रूम्स व पार्टी चैट स्टेज
                  </h1>
                  <p className="text-xs text-purple-100/90 mt-0.5">
                    दोस्तों के साथ लाइव माइक, अंताक्षरी म्यूज़िक और स्क्वाड वॉइस चैट में तुरंत जुड़ें
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleVoiceRoomClick('🎙️ Live Voice Room')}
                className="acc-voice-join-ripple-gold px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-400 to-amber-500 hover:brightness-105 text-slate-950 font-black text-xs sm:text-sm flex items-center justify-center gap-1.5 cursor-pointer shrink-0 transition active:translate-y-0.5 whitespace-nowrap"
              >
                <Mic className="w-4 h-4 shrink-0" />
                <span>{currentUser ? 'वॉइस रूम खोलें' : 'वॉइस रूम जॉइन करें'}</span>
                <ArrowRight className="w-4 h-4 shrink-0" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:gap-3">
              {FEATURED_VOICE_ROOMS.map((room) => (
                <button
                  key={room.id}
                  type="button"
                  onClick={() =>
                    handleVoiceRoomClick(room.title, { category: room.category, title: room.title })
                  }
                  className="acc-voice-card-3d group text-left p-2.5 sm:p-3 rounded-xl bg-white/14 hover:bg-white/22 backdrop-blur-md border border-white/25 cursor-pointer flex items-center justify-between gap-2 min-w-0"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-amber-300">
                        {room.tag}
                      </span>
                      <span className="text-[10px] font-semibold text-emerald-300 flex items-center gap-1 shrink-0">
                        <Volume2 className="w-3 h-3" />
                        <span>{room.users}</span>
                      </span>
                    </div>
                    <p className="text-xs sm:text-sm font-black text-white truncate mt-1">
                      {room.title}
                    </p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-white/70 group-hover:text-amber-300 group-hover:translate-x-0.5 transition shrink-0" />
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* 3. CLEAN WEPLAY-STYLE PARTY GAMES DIRECTORY (11 DEDICATED GAME ROOMS) */}
        <section className="w-full bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200/90 p-3 sm:p-4 shadow-xs space-y-3 text-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <div className="flex items-baseline gap-2 min-w-0">
              <h2 className="text-sm sm:text-base font-black text-slate-900">
                पार्टी गेम्स (Party Games)
              </h2>
              <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">
                {DEDICATED_GAMES.length} अलग-अलग गेमिंग रूम्स
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleTopActionClick('records', '🎨 कस्टम रूम व लाइव लॉबी')}
              className="text-xs font-bold text-violet-700 hover:text-violet-900 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
              <span>अपना रूम बनाएं / सभी गेम्स →</span>
            </button>
          </div>

          {/* Featured Top Banner: Who's the Spy? */}
          <button
            type="button"
            onClick={() => handleGameCardClick(featuredGame)}
            className={`w-full relative overflow-hidden rounded-2xl bg-gradient-to-r ${featuredGame.homeGradient} border ${featuredGame.homeBorder} ${featuredGame.homeShadow} hover:brightness-105 active:translate-y-0.5 transition cursor-pointer px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 text-left text-white`}
          >
            <div className="space-y-1 min-w-0">
              <span className="text-[11px] font-extrabold text-amber-300 tracking-wide block">
                Featured Party Room · 4 Players Live
              </span>
              <h3 className="text-base sm:text-lg font-black tracking-tight">
                {featuredGame.title}
              </h3>
              <p className="text-xs text-sky-100 font-medium">
                सुराग पहचानें और जासूस पकड़ें · रूम डिज़ाइन व AI मोड उपलब्ध
              </p>
            </div>
            {MASCOT_BY_VARIANT[featuredGame.variant]}
          </button>

          {/* 10 Clean Symmetric Dedicated Game Cards (2 Cols Mobile / 5 Cols Desktop) */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
            {gridGames.map((spec) => (
              <button
                key={spec.variant}
                type="button"
                onClick={() => handleGameCardClick(spec)}
                className={`relative overflow-hidden rounded-xl bg-gradient-to-br ${spec.homeGradient} border ${spec.homeBorder} ${spec.homeShadow} hover:brightness-108 active:translate-y-0.5 transition cursor-pointer px-3 py-3 flex items-center justify-between gap-2 text-left text-white min-h-[74px]`}
              >
                <div className="flex-1 min-w-0 z-10">
                  <span className="text-xs sm:text-[13px] font-black leading-snug drop-shadow-xs block break-words">
                    {spec.shortTitle}
                  </span>
                  <span className="text-[10.5px] font-semibold text-white/85 block mt-0.5 truncate">
                    {spec.tagline}
                  </span>
                </div>
                <div className="shrink-0">{MASCOT_BY_VARIANT[spec.variant]}</div>
              </button>
            ))}
          </div>
        </section>

        {/* 4. MANDATORY SWIS / TWIS REAL PLATFORM REDIRECT BAR */}
        <section className="w-full rounded-2xl bg-amber-50/95 border border-amber-300 px-3.5 sm:px-4 py-2.5 flex flex-col sm:flex-row items-center justify-between gap-2.5 shadow-xs">
          <div className="flex items-center gap-2.5 min-w-0 text-center sm:text-left">
            <div className="w-8 h-8 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0">
              <Briefcase className="w-4 h-4" />
            </div>
            <p className="text-xs font-semibold text-slate-800 leading-snug">
              <strong className="text-amber-950">SWIS (3.30% बचत)</strong> या{' '}
              <strong className="text-amber-950">TWIS (₹150 रेफरल)</strong> जॉइन करना है? कृपया हमारे असली प्लेटफॉर्म{' '}
              <strong className="font-mono text-orange-700">accindia.github.io</strong> पर जाएं!
            </p>
          </div>
          <a
            href="https://accindia.github.io"
            target="_blank"
            rel="noopener noreferrer"
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-105 text-white font-bold text-xs flex items-center gap-1.5 shrink-0 shadow-xs transition whitespace-nowrap"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>accindia.github.io पर जाएं</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </section>
      </div>
    </div>
  );
};
