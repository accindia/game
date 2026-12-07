import React, { useState, useEffect, Suspense, lazy } from 'react';
import {
  Radio,
  Gamepad2,
  Sparkles,
  Trophy,
  LogIn,
  Coins,
  TrendingUp,
  Gift,
  Award,
  Plus,
  Bell,
  Wallet,
  CreditCard,
  Briefcase,
  X,
  Lock,
} from 'lucide-react';
import { Member, MultiplayerGameType, PlayerProfile } from '../types';
import { ClubService, computeLevelInfo } from '../services/clubService';

const PartyRoomView = lazy(() => import('./PartyRoomView').then((m) => ({ default: m.PartyRoomView })));
const MultiplayerGamesArena = lazy(() => import('./MultiplayerGamesArena').then((m) => ({ default: m.MultiplayerGamesArena })));
const EntertainmentServicesTab = lazy(() => import('./EntertainmentServicesTab').then((m) => ({ default: m.EntertainmentServicesTab })));
const PlayerGrowthHub = lazy(() => import('./PlayerGrowthHub').then((m) => ({ default: m.PlayerGrowthHub })));

interface PartyClubAndGamesHubProps {
  currentUser: Member | null;
  onGoToLogin: () => void;
  onGoToRegister: () => void;
  embeddedInDashboard?: boolean;
  initialTab?: ClubTab;
  initialGame?: MultiplayerGameType | null;
  unreadNotifications?: number;
  walletBalance?: number;
  onOpenNotifications?: () => void;
  onOpenWallet?: () => void;
  onOpenEarningHub?: () => void;
  onOpenDigitalId?: () => void;
  onOpen3DFrames?: () => void;
}

type ClubTab = 'party' | 'games' | 'entertainment' | 'growth';

export const PartyClubAndGamesHub: React.FC<PartyClubAndGamesHubProps> = ({
  currentUser,
  onGoToLogin,
  onGoToRegister,
  embeddedInDashboard = false,
  initialTab = 'party',
  initialGame = null,
  unreadNotifications = 0,
  walletBalance,
  onOpenNotifications,
  onOpenWallet,
  onOpenEarningHub,
  onOpenDigitalId,
  onOpen3DFrames,
}) => {
  const [activeTab, setActiveTab] = useState<ClubTab>(initialTab);
  const [playerProfile, setPlayerProfile] = useState<PlayerProfile | null>(null);
  const [showAuthNotice, setShowAuthNotice] = useState(false);
  const [authNoticeSource, setAuthNoticeSource] = useState<'game' | 'club'>('club');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, initialGame]);

  useEffect(() => {
    if (!currentUser) {
      setPlayerProfile(null);
      return;
    }
    let active = true;
    ClubService.getOrCreatePlayerProfile(currentUser).then((prof) => {
      if (active) setPlayerProfile(prof);
    });
    const unsub = ClubService.subscribeToPlayerProfile(currentUser.accId, (prof) => {
      if (active) setPlayerProfile(prof);
    });
    return () => {
      active = false;
      unsub();
    };
  }, [currentUser?.accId]);

  const levelInfo = computeLevelInfo(playerProfile?.xp || 0);

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-1.5 sm:gap-2.5 overflow-hidden">
      {/* Compact Header Bar + Coin Capsule + 4 Quick Shortcuts + 4 Symmetric Tabs */}
      <div className="bg-white rounded-2xl border border-slate-200 p-2 sm:p-3 shadow-xs space-y-1.5 sm:space-y-2 shrink-0">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => onOpen3DFrames && onOpen3DFrames()}
              className={`w-8 h-8 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-br from-violet-600 via-fuchsia-600 to-amber-500 text-white flex items-center justify-center font-black text-sm shadow shrink-0 overflow-hidden border border-white ${
                onOpen3DFrames ? 'cursor-pointer hover:scale-105 transition' : ''
              }`}
              title={onOpen3DFrames ? '3D फ्रेम व प्रोफाइल अवतार बदलें' : undefined}
            >
              {currentUser?.avatarUrl ? (
                <img src={currentUser.avatarUrl} alt={currentUser.fullName} className="w-full h-full object-cover" />
              ) : (
                <Gamepad2 className="w-4 h-4 sm:w-5 sm:h-5" />
              )}
            </button>
            <div className="min-w-0 flex-1">
              <h2 className="text-xs sm:text-base font-black text-slate-900 truncate">
                {currentUser ? `${currentUser.fullName} · ACC GAMING INDIA` : 'ACC GAMING INDIA · वॉइस रूम & पार्टी हब'}
              </h2>
              <p className="text-[10px] sm:text-xs text-slate-500 truncate">
                {currentUser
                  ? `${currentUser.accId} · लाइव वॉइस रूम्स · 6+ गेम्स · डेली स्पिन`
                  : 'लाइव वॉइस रूम्स · मल्टीप्लेयर गेम्स · डेली स्पिन & रैंकिंग'}
              </p>
            </div>
          </div>

          {currentUser ? (
            <div className="flex items-center flex-wrap gap-1 sm:gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('entertainment')}
                className="flex items-center gap-1 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-full px-2 py-1 text-[10.5px] sm:text-xs font-black text-amber-800 cursor-pointer transition tabular-nums"
                title="कॉइन शॉप & डेली स्पिन खोलें"
              >
                <Coins className="w-3.5 h-3.5 text-amber-500" />
                <span>{playerProfile?.coins ?? 0}</span>
                <Plus className="w-3 h-3 text-amber-700" />
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('growth')}
                className="flex items-center gap-1 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded-full px-2 py-1 text-[10.5px] sm:text-xs font-black text-[#2874f0] cursor-pointer transition tabular-nums"
              >
                <TrendingUp className="w-3 h-3" />
                <span>LV.{levelInfo.level}</span>
                <span className="hidden sm:inline font-mono text-slate-700">· {playerProfile?.xp ?? 0}XP</span>
              </button>

              {embeddedInDashboard && onOpenWallet && (
                <button
                  type="button"
                  onClick={onOpenWallet}
                  className="flex items-center gap-1 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-full px-2 py-1 text-[10.5px] sm:text-xs font-black text-emerald-700 cursor-pointer transition tabular-nums"
                  title="वॉलेट बैलेंस व पासबुक खोलें"
                >
                  <Wallet className="w-3 h-3" />
                  <span>₹{(Number(walletBalance) || 0).toFixed(0)}</span>
                </button>
              )}

              {embeddedInDashboard && onOpenDigitalId && (
                <button
                  type="button"
                  onClick={onOpenDigitalId}
                  className="flex items-center gap-1 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-full px-2 py-1 text-[10.5px] sm:text-xs font-black text-indigo-700 cursor-pointer transition"
                  title="डिजिटल ID कार्ड देखें"
                >
                  <CreditCard className="w-3 h-3" />
                  <span>ID</span>
                </button>
              )}

              {embeddedInDashboard && onOpenNotifications && (
                <button
                  type="button"
                  onClick={onOpenNotifications}
                  className="relative flex items-center gap-1 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-full px-2 py-1 text-[10.5px] font-black text-rose-700 cursor-pointer transition"
                  title="एडमिन संदेश व सूचनाएं"
                >
                  <Bell className={`w-3 h-3 ${unreadNotifications > 0 ? 'animate-bounce' : ''}`} />
                  {unreadNotifications > 0 && (
                    <span className="px-1 rounded-full bg-rose-600 text-white text-[9px]">
                      {unreadNotifications}
                    </span>
                  )}
                </button>
              )}

              {embeddedInDashboard && onOpenEarningHub && (
                <button
                  type="button"
                  onClick={onOpenEarningHub}
                  className="flex items-center gap-1 bg-slate-900 hover:bg-slate-800 text-amber-300 rounded-full px-2.5 py-1 text-[10.5px] sm:text-xs font-black cursor-pointer transition shadow-xs"
                  title="SWIS/TWIS अर्निंग, पासबुक व प्रोफाइल टूल्स खोलें"
                >
                  <Briefcase className="w-3 h-3" />
                  <span>अर्निंग हब</span>
                </button>
              )}
            </div>
          ) : (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onGoToLogin}
                className="px-3 py-1.5 rounded-full bg-gradient-to-r from-violet-600 to-blue-600 hover:brightness-110 text-white text-[11px] font-black flex items-center gap-1 cursor-pointer shadow-sm transition"
              >
                <LogIn className="w-3 h-3" />
                <span>लॉगिन करें</span>
              </button>
              <button
                type="button"
                onClick={onGoToRegister}
                className="px-3 py-1.5 rounded-full bg-gradient-to-r from-fuchsia-600 to-rose-500 hover:brightness-110 text-white text-[11px] font-black cursor-pointer shadow-sm transition"
              >
                🎮 फ्री ID (₹0)
              </button>
            </div>
          )}
        </div>

        {/* 4 Compact Quick Shortcut Chips + 4 Main Section Navigation Tabs (All Symmetric across Mobile & Desktop) */}
        <div className="grid grid-cols-4 gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab('growth')}
            className="flex items-center justify-center gap-1 py-1 px-1.5 rounded-xl bg-amber-50/70 hover:bg-amber-100 border border-amber-200/70 transition cursor-pointer"
          >
            <Trophy className="w-3.5 h-3.5 text-amber-600 shrink-0" />
            <span className="text-[10px] sm:text-[11px] font-bold text-slate-800 truncate">रैंकिंग</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('growth')}
            className="flex items-center justify-center gap-1 py-1 px-1.5 rounded-xl bg-emerald-50/70 hover:bg-emerald-100 border border-emerald-200/70 transition cursor-pointer"
          >
            <Award className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="text-[10px] sm:text-[11px] font-bold text-slate-800 truncate">फन कार्ड</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('entertainment')}
            className="flex items-center justify-center gap-1 py-1 px-1.5 rounded-xl bg-pink-50/70 hover:bg-pink-100 border border-pink-200/70 transition cursor-pointer"
          >
            <Gift className="w-3.5 h-3.5 text-rose-600 shrink-0" />
            <span className="text-[10px] sm:text-[11px] font-bold text-slate-800 truncate">स्पिन & टास्क</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('party')}
            className="flex items-center justify-center gap-1 py-1 px-1.5 rounded-xl bg-violet-50/70 hover:bg-violet-100 border border-violet-200/70 transition cursor-pointer"
          >
            <Radio className="w-3.5 h-3.5 text-violet-600 shrink-0" />
            <span className="text-[10px] sm:text-[11px] font-bold text-slate-800 truncate">वॉइस रूम्स</span>
          </button>
        </div>

        {/* 4 Main Section Navigation Tabs — Strictly 1 Single Row Across Mobile & Desktop */}
        <div className="grid grid-cols-4 gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setActiveTab('party')}
            className={`py-1.5 px-1 sm:px-2.5 rounded-lg text-[10px] sm:text-xs font-black flex items-center justify-center gap-1 cursor-pointer transition min-w-0 ${
              activeTab === 'party'
                ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Radio className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span className="truncate">पार्टी रूम</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('games')}
            className={`py-1.5 px-1 sm:px-2.5 rounded-lg text-[10px] sm:text-xs font-black flex items-center justify-center gap-1 cursor-pointer transition min-w-0 ${
              activeTab === 'games'
                ? 'bg-gradient-to-r from-sky-500 to-blue-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Gamepad2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span className="truncate">गेम्स (6)</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('entertainment')}
            className={`py-1.5 px-1 sm:px-2.5 rounded-lg text-[10px] sm:text-xs font-black flex items-center justify-center gap-1 cursor-pointer transition min-w-0 ${
              activeTab === 'entertainment'
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span className="truncate">स्पिन / DJ</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('growth')}
            className={`py-1.5 px-1 sm:px-2.5 rounded-lg text-[10px] sm:text-xs font-black flex items-center justify-center gap-1 cursor-pointer transition min-w-0 ${
              activeTab === 'growth'
                ? 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Trophy className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
            <span className="truncate">रैंक / XP</span>
          </button>
        </div>
      </div>

      {showAuthNotice && !currentUser && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-slate-950/75 backdrop-blur-xs animate-fadeIn"
          onClick={() => setShowAuthNotice(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-3xl border border-violet-200 shadow-2xl overflow-hidden animate-scaleUp text-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-violet-600 via-fuchsia-600 to-indigo-600 px-5 py-4 text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                  {authNoticeSource === 'game' ? (
                    <Gamepad2 className="w-5 h-5 text-yellow-300" />
                  ) : (
                    <Lock className="w-5 h-5 text-yellow-300" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-black truncate">
                    {authNoticeSource === 'game' ? 'गेम खेलने के लिए लॉगिन करें!' : 'ACC पार्टी क्लब में प्रवेश करें'}
                  </h3>
                  <p className="text-[11px] text-violet-100 truncate">
                    केवल लॉगिन किए हुए यूज़र ही गेम्स खेल सकते हैं
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAuthNotice(false)}
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer shrink-0 transition"
                aria-label="बंद करें"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="p-3.5 rounded-2xl bg-violet-50 border border-violet-200 text-xs text-slate-700 leading-relaxed space-y-1.5">
                <p className="font-black text-violet-950">
                  {authNoticeSource === 'game'
                    ? '🎮 सभी 6 मल्टीप्लेयर व सोलो गेम्स केवल लॉगिन किए गए सदस्यों के लिए उपलब्ध हैं।'
                    : '🎙️ लाइव वॉइस रूम, गेम्स और XP/रैंक सिस्टम केवल लॉगिन किए गए सदस्यों के लिए है।'}
                </p>
                <p className="text-slate-600">
                  कृपया अपने ACC खाते से <strong>लॉगिन करें</strong> या केवल <strong>₹0 (Free Gaming Pass)</strong> में नया फ्री अकाउंट बनाएं!
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setShowAuthNotice(false);
                    onGoToLogin();
                  }}
                  className="py-3 px-4 rounded-2xl bg-gradient-to-r from-[#2874f0] to-indigo-600 hover:brightness-110 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer shadow-md transition"
                >
                  <LogIn className="w-4 h-4" />
                  <span>लॉगिन करें (Login)</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowAuthNotice(false);
                    onGoToRegister();
                  }}
                  className="py-3 px-4 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer shadow-md transition"
                >
                  <Gamepad2 className="w-4 h-4 text-yellow-300" />
                  <span>फ्री रजिस्टर (₹0 Free)</span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowAuthNotice(false)}
                className="w-full py-2 rounded-xl text-xs font-bold text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer transition"
              >
                बाद में / बंद करें
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar pr-0.5 space-y-3">
        <Suspense
          fallback={
            <div className="py-12 flex items-center justify-center">
              <div className="flex items-center gap-2 bg-white px-4 py-2.5 rounded-2xl border border-violet-200 shadow-xs text-xs font-black text-violet-900">
                <div className="w-4 h-4 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" />
                <span>लोड हो रहा है...</span>
              </div>
            </div>
          }
        >
          {activeTab === 'party' && (
            <PartyRoomView
              currentUser={currentUser}
              playerProfile={playerProfile}
              onRequireLogin={() => {
                setAuthNoticeSource('club');
                setShowAuthNotice(true);
              }}
              onProfileUpdated={setPlayerProfile}
            />
          )}

          {activeTab === 'games' && (
            <MultiplayerGamesArena
              currentUser={currentUser}
              playerProfile={playerProfile}
              initialGame={initialGame}
              onRequireLogin={() => {
                setAuthNoticeSource('game');
                setShowAuthNotice(true);
              }}
              onProfileUpdated={setPlayerProfile}
            />
          )}

          {activeTab === 'entertainment' && (
            <EntertainmentServicesTab
              currentUser={currentUser}
              playerProfile={playerProfile}
              onRequireLogin={() => {
                setAuthNoticeSource('club');
                setShowAuthNotice(true);
              }}
              onProfileUpdated={setPlayerProfile}
            />
          )}

          {activeTab === 'growth' && (
            <PlayerGrowthHub
              currentUser={currentUser}
              playerProfile={playerProfile}
              onRequireLogin={() => {
                setAuthNoticeSource('club');
                setShowAuthNotice(true);
              }}
              onProfileUpdated={setPlayerProfile}
            />
          )}
        </Suspense>
      </div>
    </div>
  );
};
