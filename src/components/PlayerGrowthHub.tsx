import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  Trophy,
  Flame,
  Award,
  CheckCircle2,
  CalendarCheck,
  TrendingUp,
  Coins,
  Crown,
  Sparkles,
  Gamepad2,
  Gift,
} from 'lucide-react';
import { Member, PlayerProfile } from '../types';
import { BADGE_CATALOG, ClubService, computeLevelInfo, hasClaimedAttendanceToday } from '../services/clubService';
import { SoundFX } from '../utils/soundFx';

interface PlayerGrowthHubProps {
  currentUser: Member | null;
  playerProfile: PlayerProfile | null;
  onRequireLogin: () => void;
  onProfileUpdated: (profile: PlayerProfile) => void;
}

export const PlayerGrowthHub: React.FC<PlayerGrowthHubProps> = ({
  currentUser,
  playerProfile,
  onRequireLogin,
  onProfileUpdated,
}) => {
  const [leaderboard, setLeaderboard] = useState<PlayerProfile[]>([]);
  const [claimingDaily, setClaimingDaily] = useState(false);

  useEffect(() => {
    const unsub = ClubService.subscribeToLeaderboard((list) => {
      setLeaderboard(list);
    });
    return () => unsub();
  }, []);

  const levelInfo = computeLevelInfo(playerProfile?.xp || 0);
  const claimedToday = hasClaimedAttendanceToday(playerProfile);

  const handleDailyCheckIn = async () => {
    if (!currentUser) {
      onRequireLogin();
      return;
    }
    if (claimedToday || claimingDaily) return;
    setClaimingDaily(true);
    try {
      const res = await ClubService.claimDailyAttendance(currentUser);
      onProfileUpdated(res.profile);
      if (!res.alreadyClaimed) {
        if (res.leveledUp) SoundFX.levelUp();
        else SoundFX.win();
        try {
          confetti({ particleCount: 55, spread: 60, origin: { y: 0.6 } });
        } catch {}
      }
    } finally {
      setClaimingDaily(false);
    }
  };

  const myLeaderboardRank = currentUser
    ? leaderboard.findIndex((p) => p.accId === currentUser.accId) + 1
    : 0;
  const winRate =
    playerProfile && playerProfile.gamesPlayed > 0
      ? Math.round((playerProfile.wins / playerProfile.gamesPlayed) * 100)
      : 0;

  return (
    <div className="space-y-5">
      {/* Top Growth Hero Card */}
      <div className="rounded-3xl bg-gradient-to-br from-slate-900 via-[#1b2b6b] to-violet-950 text-white p-5 sm:p-6 shadow-lg border border-white/10">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
              <TrendingUp className="w-4 h-4" />
              <span>लाइव प्लेयर ग्रोथ व लेवल प्रोग्रेस</span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-white">
              {currentUser ? currentUser.fullName : 'गेस्ट प्लेयर'} · लेवल {levelInfo.level}
            </h3>
            <p className="text-xs text-blue-100">
              रैंक: <strong className="text-amber-300">{levelInfo.rankTitle}</strong> · कुल XP:{' '}
              <span className="font-mono font-bold tabular-nums">{playerProfile?.xp || 0}</span>
            </p>
          </div>

          <button
            type="button"
            disabled={claimedToday || claimingDaily}
            onClick={handleDailyCheckIn}
            className={`px-5 py-3 rounded-2xl font-black text-xs flex items-center justify-center gap-2 cursor-pointer transition shrink-0 ${
              claimedToday
                ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200'
                : 'bg-gradient-to-r from-amber-400 to-yellow-300 hover:brightness-105 text-slate-950 shadow-lg'
            }`}
          >
            {claimedToday ? <CheckCircle2 className="w-4 h-4" /> : <CalendarCheck className="w-4 h-4" />}
            <span>{claimedToday ? 'आज का डेली बोनस प्राप्त हो चुका' : 'डेली चेक-इन (+40 XP · +50 🪙)'}</span>
          </button>
        </div>

        {/* XP Progress Bar */}
        <div className="mt-5 space-y-1.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-blue-100">लेवल {levelInfo.level} प्रोग्रेस</span>
            <span className="font-mono text-amber-300 tabular-nums">
              {levelInfo.currentLevelXp} / {levelInfo.nextLevelXp} XP ({levelInfo.progressPct}%)
            </span>
          </div>
          <div className="h-3 rounded-full bg-white/15 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-400 via-yellow-300 to-emerald-400 transition-all duration-500"
              style={{ width: `${levelInfo.progressPct}%` }}
            />
          </div>
        </div>

        {/* 4 Key Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
          <div className="p-3 rounded-2xl bg-white/10 border border-white/10">
            <p className="text-[11px] text-blue-200">क्लब कॉइन्स</p>
            <p className="text-lg font-black text-amber-300 tabular-nums mt-0.5 flex items-center gap-1.5">
              <Coins className="w-4 h-4" />
              {playerProfile?.coins ?? 500}
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-white/10 border border-white/10">
            <p className="text-[11px] text-blue-200">गेम जीत / कुल</p>
            <p className="text-lg font-black text-white tabular-nums mt-0.5">
              {playerProfile?.wins ?? 0} / {playerProfile?.gamesPlayed ?? 0}
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-white/10 border border-white/10">
            <p className="text-[11px] text-blue-200">डेली स्ट्रीक</p>
            <p className="text-lg font-black text-emerald-300 tabular-nums mt-0.5 flex items-center gap-1.5">
              <Flame className="w-4 h-4" />
              {playerProfile?.streakDays ?? 1} दिन
            </p>
          </div>
          <div className="p-3 rounded-2xl bg-white/10 border border-white/10">
            <p className="text-[11px] text-blue-200">गिफ्ट्स भेजे / मिले</p>
            <p className="text-lg font-black text-pink-300 tabular-nums mt-0.5">
              {playerProfile?.giftsSent ?? 0} / {playerProfile?.giftsReceived ?? 0}
            </p>
          </div>
        </div>
      </div>

      {/* WePlay-Style Player Fun Card */}
      <div className="rounded-3xl bg-gradient-to-r from-violet-600 via-fuchsia-600 to-rose-500 p-[2px] shadow-md">
        <div className="rounded-[22px] bg-white p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white flex items-center justify-center font-black text-lg shadow-md overflow-hidden shrink-0 border-2 border-amber-300">
              {currentUser?.avatarUrl ? (
                <img src={currentUser.avatarUrl} alt={currentUser.fullName} className="w-full h-full object-cover" />
              ) : (
                (currentUser?.fullName || 'G').charAt(0).toUpperCase()
              )}
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wide px-2 py-0.5 rounded-lg bg-violet-100 text-violet-800">
                  <Sparkles className="w-3 h-3" /> WePlay फन कार्ड
                </span>
                {myLeaderboardRank > 0 && (
                  <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-amber-100 text-amber-800">
                    रैंक #{myLeaderboardRank}
                  </span>
                )}
              </div>
              <h4 className="text-base font-black text-slate-900 truncate">
                {currentUser ? currentUser.fullName : 'गेस्ट पार्टी प्लेयर'}
              </h4>
              <p className="text-xs text-slate-500 truncate font-mono">
                ACC ID: {currentUser ? currentUser.accId : 'लॉगिन के बाद अनलॉक'} · {levelInfo.rankTitle}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 sm:gap-3 shrink-0">
            <div className="px-3 py-2 rounded-2xl bg-violet-50 border border-violet-100 text-center">
              <p className="text-[10px] text-violet-600 font-bold flex items-center justify-center gap-1">
                <Gamepad2 className="w-3 h-3" /> विन रेट
              </p>
              <p className="text-sm font-black text-violet-950 tabular-nums">{winRate}%</p>
            </div>
            <div className="px-3 py-2 rounded-2xl bg-amber-50 border border-amber-100 text-center">
              <p className="text-[10px] text-amber-700 font-bold flex items-center justify-center gap-1">
                <Award className="w-3 h-3" /> बैजेस
              </p>
              <p className="text-sm font-black text-amber-950 tabular-nums">
                {playerProfile?.badges?.length ?? 0}/{Object.keys(BADGE_CATALOG).length}
              </p>
            </div>
            <div className="px-3 py-2 rounded-2xl bg-pink-50 border border-pink-100 text-center">
              <p className="text-[10px] text-pink-700 font-bold flex items-center justify-center gap-1">
                <Gift className="w-3 h-3" /> लोकप्रियता
              </p>
              <p className="text-sm font-black text-pink-950 tabular-nums">
                {(playerProfile?.giftsReceived ?? 0) * 10 + (playerProfile?.xp ?? 0)}
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Achievement Badges */}
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3 shadow-xs">
          <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <Award className="w-4 h-4 text-[#2874f0]" />
            <span>उपलब्धि बैजेस (Achievement Badges)</span>
          </h4>
          <div className="grid grid-cols-2 gap-2.5">
            {Object.entries(BADGE_CATALOG).map(([badgeId, info]) => {
              const unlocked = Boolean(playerProfile?.badges?.includes(badgeId));
              return (
                <div
                  key={badgeId}
                  className={`p-3 rounded-xl border text-xs transition ${
                    unlocked
                      ? 'bg-amber-50/70 border-amber-300 text-slate-900'
                      : 'bg-slate-50 border-slate-200 text-slate-400 opacity-75'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="text-lg">{info.emoji}</span>
                    <span className="font-bold truncate">{info.label}</span>
                  </div>
                  <p className="text-[11px] mt-1 leading-snug">{info.desc}</p>
                </div>
              );
            })}
          </div>
        </div>

        {/* Live Global Leaderboard */}
        <div className="bg-white rounded-3xl border border-slate-200 p-5 space-y-3 shadow-xs">
          <div className="flex items-center justify-between">
            <h4 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" />
              <span>लाइव ग्लोबल लीडरबोर्ड</span>
            </h4>
            <span className="text-[11px] text-slate-500 tabular-nums">शीर्ष {leaderboard.length} खिलाड़ी</span>
          </div>

          {leaderboard.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">
              लीडरबोर्ड लोड हो रहा है — पहला गेम खेलकर टॉप रैंक हासिल करें!
            </p>
          ) : (
            <div className="space-y-2 max-h-80 overflow-y-auto pr-1">
              {leaderboard.map((p, idx) => {
                const isMe = Boolean(currentUser && p.accId === currentUser.accId);
                return (
                  <div
                    key={p.accId}
                    className={`p-2.5 rounded-xl border flex items-center justify-between gap-3 text-xs ${
                      isMe ? 'bg-blue-50 border-[#2874f0]' : 'bg-slate-50 border-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className={`w-7 h-7 rounded-lg flex items-center justify-center font-black text-xs shrink-0 ${
                          idx === 0
                            ? 'bg-amber-400 text-slate-950'
                            : idx === 1
                            ? 'bg-slate-300 text-slate-900'
                            : idx === 2
                            ? 'bg-orange-300 text-orange-950'
                            : 'bg-white border border-slate-200 text-slate-600'
                        }`}
                      >
                        {idx === 0 ? <Crown className="w-3.5 h-3.5" /> : idx + 1}
                      </div>
                      <div className="min-w-0">
                        <p className="font-bold text-slate-900 truncate">
                          {p.fullName} {isMe ? '(आप)' : ''}
                        </p>
                        <p className="text-[10px] text-slate-500 truncate">{p.rankTitle}</p>
                      </div>
                    </div>

                    <div className="text-right shrink-0 tabular-nums">
                      <p className="font-black text-[#2874f0]">LVL {p.level}</p>
                      <p className="text-[10px] text-slate-500 font-mono">{p.xp} XP · {p.wins} जीत</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
