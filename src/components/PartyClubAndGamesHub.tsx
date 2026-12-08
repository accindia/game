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
  Crown,
  Mic,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { DailyVoiceActivityStatus, Member, MultiplayerGameType, PartyRoomCategory, PlayerProfile } from '../types';
import { ClubService, computeLevelInfo, getLocalDateKey } from '../services/clubService';
import { AccLogo } from '../assets/logo';
import { SoundFX } from '../utils/soundFx';
import { showToast } from '../utils/appFeedback';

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
  initialVoiceChannel?: { category: PartyRoomCategory; title: string } | null;
  unreadNotifications?: number;
  walletBalance?: number;
  onOpenNotifications?: () => void;
  onOpenWallet?: () => void;
  onOpenEarningHub?: () => void;
  onOpenDigitalId?: () => void;
  onOpen3DFrames?: () => void;
  onOpenProfile?: () => void;
}

type ClubTab = 'party' | 'games' | 'entertainment' | 'growth';

export const PartyClubAndGamesHub: React.FC<PartyClubAndGamesHubProps> = ({
  currentUser,
  onGoToLogin,
  onGoToRegister,
  embeddedInDashboard = false,
  initialTab = 'party',
  initialGame = null,
  initialVoiceChannel = null,
  unreadNotifications = 0,
  walletBalance,
  onOpenNotifications,
  onOpenWallet,
  onOpenEarningHub,
  onOpenDigitalId,
  onOpen3DFrames,
  onOpenProfile,
}) => {
  const [activeTab, setActiveTab] = useState<ClubTab>(initialTab);
  const [playerProfile, setPlayerProfile] = useState<PlayerProfile | null>(null);
  const [showAuthNotice, setShowAuthNotice] = useState(false);
  const [authNoticeSource, setAuthNoticeSource] = useState<'game' | 'club'>('club');
  const [voiceActivity, setVoiceActivity] = useState<DailyVoiceActivityStatus | null>(null);
  const [inVoiceRoomLive, setInVoiceRoomLive] = useState(false);
  const [claimingVoiceBonus, setClaimingVoiceBonus] = useState(false);
  const [createRoomSignal, setCreateRoomSignal] = useState(0);

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab, initialGame]);

  useEffect(() => {
    if (!currentUser) {
      setPlayerProfile(null);
      setVoiceActivity(null);
      return;
    }
    let active = true;
    ClubService.getOrCreatePlayerProfile(currentUser).then((prof) => {
      if (active) setPlayerProfile(prof);
    });
    const unsub = ClubService.subscribeToPlayerProfile(currentUser.accId, (prof) => {
      if (active) setPlayerProfile(prof);
    });
    ClubService.fetchDailyVoiceActivity(currentUser.accId).then((status) => {
      if (active) setVoiceActivity(status);
    });

    const onVoiceActivityUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<DailyVoiceActivityStatus>).detail;
      if (!detail || detail.accId.toUpperCase() !== currentUser.accId.toUpperCase()) return;
      setVoiceActivity((prev) => ({
        ...detail,
        voiceSeconds: Math.max(detail.voiceSeconds, prev?.dateKey === detail.dateKey ? prev.voiceSeconds : 0),
        claimedToday: Boolean(detail.claimedToday || (prev?.dateKey === detail.dateKey && prev.claimedToday)),
      }));
    };

    const onVoiceRoomPresence = (ev: Event) => {
      const detail = (ev as CustomEvent<{ active?: boolean }>).detail;
      setInVoiceRoomLive(Boolean(detail?.active));
    };

    window.addEventListener('acc:voice-activity-updated', onVoiceActivityUpdated);
    window.addEventListener('acc:voice-room-presence', onVoiceRoomPresence);

    return () => {
      active = false;
      unsub();
      window.removeEventListener('acc:voice-activity-updated', onVoiceActivityUpdated);
      window.removeEventListener('acc:voice-room-presence', onVoiceRoomPresence);
    };
  }, [currentUser?.accId]);

  // Smooth 1-second local visual tick while staying inside a live voice room
  useEffect(() => {
    if (!currentUser || !inVoiceRoomLive) return;
    const timer = setInterval(() => {
      setVoiceActivity((prev) => {
        const goalSeconds = prev?.goalSeconds || 1800;
        const dateKey = getLocalDateKey();
        const prevSec = prev && prev.dateKey === dateKey ? prev.voiceSeconds : 0;
        const nextSec = Math.min(86400, prevSec + 1);
        return {
          accId: currentUser.accId.toUpperCase(),
          dateKey,
          voiceSeconds: nextSec,
          goalSeconds,
          goalMinutes: 30,
          progressPct: Math.min(100, Math.round((nextSec / goalSeconds) * 100)),
          goalMet: nextSec >= goalSeconds,
          claimedToday: Boolean(prev && prev.dateKey === dateKey && prev.claimedToday),
          bonusCoins: prev?.bonusCoins || 50,
          bonusXp: prev?.bonusXp || 60,
        };
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [currentUser?.accId, inVoiceRoomLive]);

  const handleClaimVoiceBonus = async () => {
    if (!currentUser) {
      setAuthNoticeSource('club');
      setShowAuthNotice(true);
      return;
    }
    if (claimingVoiceBonus) return;
    setClaimingVoiceBonus(true);
    try {
      const res = await ClubService.claimDailyVoiceBonus(currentUser);
      setVoiceActivity(res.status);
      if (res.approved) {
        setPlayerProfile(res.profile);
        SoundFX.win();
        try {
          confetti({ particleCount: 70, spread: 65, origin: { y: 0.7 } });
        } catch {}
        showToast(
          `👑 बधाई हो! 30 मिनट वॉइस एक्टिविटी पूरी करने पर +${res.coinsAwarded} 🪙 & +${res.xpAwarded} XP मिले!`,
          'success'
        );
      } else if (res.error) {
        showToast(res.error, 'info');
      }
    } finally {
      setClaimingVoiceBonus(false);
    }
  };

  const levelInfo = computeLevelInfo(playerProfile?.xp || 0);
  const voiceSec = voiceActivity?.voiceSeconds ?? 0;
  const voiceGoalSec = voiceActivity?.goalSeconds ?? 1800;
  const voicePct = Math.min(100, Math.round((voiceSec / voiceGoalSec) * 100));
  const voiceGoalMet = voiceSec >= voiceGoalSec;
  const voiceClaimed = Boolean(voiceActivity?.claimedToday);
  const voiceRemainingSec = Math.max(0, voiceGoalSec - voiceSec);
  const formatVoiceClock = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };
  const ringRadius = 17;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - voicePct / 100);

  return (
    <div className="flex-1 min-h-0 flex flex-col gap-1.5 sm:gap-2.5 overflow-hidden">
      {/* Compact Header Bar + Coin Capsule + 4 Quick Shortcuts + 4 Symmetric Tabs */}
      <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-violet-200/80 p-2 sm:p-3 shadow-xs space-y-1.5 sm:space-y-2 shrink-0">
        <div className="flex items-center justify-between gap-1.5 sm:gap-2 flex-wrap">
          {/* Corner: User Profile + Right Next to It: Live Coins & Party Room Create Option */}
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-wrap">
            <button
              type="button"
              onClick={() => {
                if (!currentUser) {
                  onGoToLogin();
                } else if (onOpen3DFrames) {
                  onOpen3DFrames();
                } else if (onOpenProfile) {
                  onOpenProfile();
                } else {
                  setActiveTab('growth');
                }
              }}
              className="flex items-center gap-2 bg-slate-50 hover:bg-violet-50 border border-violet-200/80 rounded-2xl p-1 pr-2.5 cursor-pointer transition min-w-0 group"
              title={currentUser ? 'मेरी यूज़र प्रोफाइल व रैंक' : 'लॉगिन करें'}
            >
              <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-gradient-to-tr from-[#16083b] via-[#2e1065] to-[#172554] text-white flex items-center justify-center font-black text-xs shadow-sm shrink-0 overflow-hidden border border-amber-300/70 p-0.5 group-hover:scale-105 transition-transform">
                {currentUser?.avatarUrl ? (
                  <img src={currentUser.avatarUrl} alt={currentUser.fullName} className="w-full h-full object-cover rounded-full" />
                ) : (
                  <AccLogo spin3d={false} size="custom" className="w-full h-full" />
                )}
              </div>
              <div className="min-w-0 text-left leading-snug">
                <div className="flex items-center gap-1 min-w-0">
                  <span className="font-display font-black text-[11px] sm:text-xs text-[#2e1065] truncate max-w-[115px] sm:max-w-[160px] leading-snug">
                    {currentUser ? currentUser.fullName : 'ACC GAMING INDIA'}
                  </span>
                  {currentUser && (
                    <span className="px-1.5 py-0.2 rounded-full bg-violet-600 text-white text-[8.5px] font-black shrink-0 leading-snug">
                      LV.{levelInfo.level}
                    </span>
                  )}
                </div>
                <p className="text-[9px] sm:text-[10px] font-bold text-slate-500 truncate mt-0.5 leading-snug">
                  {currentUser ? currentUser.accId : 'गेस्ट प्लेयर'}
                </p>
              </div>
            </button>

            {currentUser && (
              <>
                {/* Coins Capsule Right Beside User Profile */}
                <button
                  type="button"
                  onClick={() => setActiveTab('entertainment')}
                  className="flex items-center gap-1.5 bg-gradient-to-r from-amber-50 to-yellow-100 hover:brightness-95 border border-amber-300 rounded-full px-2.5 sm:px-3 py-1.5 text-xs font-black text-amber-950 cursor-pointer transition tabular-nums shadow-xs shrink-0"
                  title="मेरे कॉइन्स व कॉइन स्टोर"
                >
                  <Coins className="w-4 h-4 text-amber-500 shrink-0" />
                  <span>{(playerProfile?.coins ?? 0).toLocaleString('en-IN')}</span>
                  <span className="text-[9.5px] font-bold text-amber-700 hidden xs:inline">Coins</span>
                </button>

                {/* Create Party Room Button Right Beside Coins */}
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('party');
                    setCreateRoomSignal((n) => n + 1);
                  }}
                  className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#16083b] via-violet-700 to-fuchsia-600 hover:brightness-110 text-white text-[11px] sm:text-xs font-black cursor-pointer shadow-sm border border-violet-300/40 transition active:translate-y-0.5 shrink-0"
                  title="अपना नया लाइव पार्टी / वॉइस रूम बनाएं"
                >
                  <Plus className="w-3.5 h-3.5 text-amber-300 stroke-[2.75]" />
                  <Radio className="w-3.5 h-3.5 text-amber-200 hidden sm:inline" />
                  <span>पार्टी रूम बनाएं</span>
                </button>
              </>
            )}
          </div>

          {currentUser ? (
            <div className="flex items-center flex-wrap gap-1 sm:gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('growth')}
                className="flex items-center gap-1 bg-slate-50 hover:bg-blue-50 border border-slate-200 rounded-full px-2 py-1 text-[10.5px] sm:text-xs font-black text-[#2874f0] cursor-pointer transition tabular-nums"
              >
                <TrendingUp className="w-3 h-3" />
                <span className="font-mono text-slate-700">{playerProfile?.xp ?? 0}XP</span>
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
            <span className="truncate">गेम्स (8)</span>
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
        {/* DAILY VOICE ACTIVITY SECTION (30-Min Goal -> Extra Coins + Circular Progress Ring with Crown) */}
        <section
          aria-label="Daily Voice Activity"
          className={`relative rounded-2xl border p-2.5 sm:p-3 shadow-xs transition overflow-hidden ${
            voiceGoalMet
              ? 'bg-gradient-to-r from-amber-50 via-yellow-50/95 to-emerald-50 border-amber-300'
              : 'bg-gradient-to-r from-violet-50 via-white to-sky-50 border-violet-200/90'
          }`}
        >
          <div className="flex items-center justify-between gap-2.5 flex-wrap sm:flex-nowrap">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              {/* Small Circular Progress Ring (Displays Crown Icon when 30-min Goal is Met) */}
              <div
                className="relative w-12 h-12 shrink-0 flex items-center justify-center"
                title={voiceGoalMet ? '30 मिनट का लक्ष्य पूरा! 👑' : `${voicePct}% पूर्ण`}
              >
                <svg viewBox="0 0 44 44" className="w-12 h-12 -rotate-90 drop-shadow-xs">
                  <defs>
                    <linearGradient id="accVoiceGoalGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor={voiceGoalMet ? '#f59e0b' : '#8b5cf6'} />
                      <stop offset="100%" stopColor={voiceGoalMet ? '#10b981' : '#ec4899'} />
                    </linearGradient>
                  </defs>
                  <circle
                    cx="22"
                    cy="22"
                    r={ringRadius}
                    fill={voiceGoalMet ? 'rgba(254, 243, 199, 0.7)' : 'rgba(241, 245, 249, 0.9)'}
                    stroke="#e2e8f0"
                    strokeWidth="4"
                  />
                  <circle
                    cx="22"
                    cy="22"
                    r={ringRadius}
                    fill="none"
                    stroke="url(#accVoiceGoalGrad)"
                    strokeWidth="4"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                    className="transition-all duration-500 ease-out"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  {voiceGoalMet ? (
                    <div className="w-7 h-7 rounded-full bg-gradient-to-br from-amber-300 via-amber-400 to-orange-500 text-slate-950 flex items-center justify-center shadow ring-2 ring-white animate-bounce">
                      <Crown className="w-4 h-4 fill-slate-950/15" />
                    </div>
                  ) : (
                    <span className="text-[10px] font-black text-violet-900 tabular-nums">
                      {voicePct}%
                    </span>
                  )}
                </div>
              </div>

              <div className="min-w-0">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <h3 className="text-xs sm:text-sm font-black text-slate-900 tracking-tight">
                    Daily Voice Activity
                  </h3>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 border border-amber-300 text-amber-900 text-[10px] font-black tabular-nums">
                    <Coins className="w-3 h-3 text-amber-600" />
                    +50 Extra Coins
                  </span>
                  {inVoiceRoomLive && (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-300 text-[9.5px] font-black">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                      LIVE
                    </span>
                  )}
                </div>
                <p className="text-[10.5px] sm:text-xs text-slate-600 mt-0.5 flex items-center gap-1.5 flex-wrap">
                  <span className="font-mono font-bold text-slate-800 tabular-nums">
                    {formatVoiceClock(Math.min(voiceGoalSec, voiceSec))} / 30:00
                  </span>
                  <span>·</span>
                  {voiceGoalMet ? (
                    <span className="font-bold text-emerald-700">
                      👑 लक्ष्य पूरा! 30+ मिनट पूरे हुए
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3 h-3 text-violet-500" />
                      वॉइस रूम में {Math.ceil(voiceRemainingSec / 60)} मिनट और रुकें
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 ml-auto">
              {!currentUser ? (
                <button
                  type="button"
                  onClick={onGoToLogin}
                  className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-110 text-white text-[11px] font-black cursor-pointer shadow-xs transition"
                >
                  लॉगिन कर कमाएं 🪙
                </button>
              ) : voiceClaimed ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-800 text-[11px] font-black">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                  <span>+50 🪙 Claimed</span>
                </span>
              ) : voiceGoalMet ? (
                <button
                  type="button"
                  onClick={handleClaimVoiceBonus}
                  disabled={claimingVoiceBonus}
                  className="acc-voice-join-ripple-gold px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-amber-300 via-yellow-400 to-orange-500 hover:brightness-105 text-slate-950 text-xs font-black flex items-center gap-1.5 cursor-pointer shadow-sm disabled:opacity-60"
                >
                  <Crown className="w-3.5 h-3.5" />
                  <span>{claimingVoiceBonus ? 'क्रेडिट हो रहा...' : 'Claim +50 🪙'}</span>
                </button>
              ) : activeTab !== 'party' ? (
                <button
                  type="button"
                  onClick={() => setActiveTab('party')}
                  className="acc-voice-join-ripple px-3 py-1.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 text-white text-[11px] font-black flex items-center gap-1.5 cursor-pointer shadow-xs"
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>वॉइस रूम जुड़ें</span>
                </button>
              ) : (
                <span className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-violet-100 border border-violet-200 text-violet-800 text-[10.5px] font-black">
                  <Mic className="w-3 h-3 text-fuchsia-600" />
                  <span>{inVoiceRoomLive ? 'समय जुड़ रहा है...' : 'रूम में जुड़ें'}</span>
                </span>
              )}
            </div>
          </div>
        </section>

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
              initialChannel={initialVoiceChannel}
              openCreateSignal={createRoomSignal}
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
