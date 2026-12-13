import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  CalendarCheck,
  CheckCircle2,
  Flame,
  Coins,
  Zap,
  Gift,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Calendar,
} from 'lucide-react';
import { Member, PlayerProfile } from '../types';
import {
  ClubService,
  DAILY_ATTENDANCE_REWARDS,
  getLocalDateKey,
  getYesterdayLocalDateKey,
  hasClaimedAttendanceToday,
} from '../services/clubService';
import { SoundFX } from '../utils/soundFx';

interface DailyAttendanceCardProps {
  currentUser: Member;
  onClaimed?: (profile: PlayerProfile) => void;
  compactStrip?: boolean;
}

export const DailyAttendanceCard: React.FC<DailyAttendanceCardProps> = ({
  currentUser,
  onClaimed,
  compactStrip = false,
}) => {
  const [profile, setProfile] = useState<PlayerProfile | null>(() =>
    ClubService.getCachedProfile(currentUser.accId)
  );
  const [claiming, setClaiming] = useState(false);
  const [claimBanner, setClaimBanner] = useState<string>('');
  const [showHistory, setShowHistory] = useState(false);
  const [expandedCompact, setExpandedCompact] = useState(false);

  useEffect(() => {
    let active = true;
    ClubService.getOrCreatePlayerProfile(currentUser).then((p) => {
      if (active) setProfile(p);
    });
    const unsub = ClubService.subscribeToPlayerProfile(currentUser.accId, (p) => {
      if (active) setProfile(p);
    });
    return () => {
      active = false;
      unsub();
    };
  }, [currentUser.accId]);

  const claimedToday = hasClaimedAttendanceToday(profile);
  const todayKey = getLocalDateKey();
  const yesterdayKey = getYesterdayLocalDateKey();

  let lastClaimKey = '';
  if (profile?.lastDailyClaimAt) {
    const parsed = new Date(profile.lastDailyClaimAt);
    lastClaimKey = Number.isNaN(parsed.getTime())
      ? profile.lastDailyClaimAt.slice(0, 10)
      : getLocalDateKey(parsed);
  }

  // Active streak only counts if user checked in today or yesterday
  const isStreakActive = Boolean(
    profile?.lastDailyClaimAt && (lastClaimKey === todayKey || lastClaimKey === yesterdayKey)
  );
  const effectiveStreak = isStreakActive ? Math.max(1, profile?.streakDays || 1) : 0;

  // Next streak value if user clicks claim right now
  const nextStreakIfClaimed = lastClaimKey === yesterdayKey ? Math.max(1, effectiveStreak) + 1 : 1;
  const targetCycleDay = claimedToday
    ? ((Math.max(1, effectiveStreak) - 1) % 7) + 1
    : ((nextStreakIfClaimed - 1) % 7) + 1;
  const completedDaysInCycle = claimedToday
    ? targetCycleDay
    : (nextStreakIfClaimed - 1) % 7;

  const todayReward = DAILY_ATTENDANCE_REWARDS[targetCycleDay - 1] || DAILY_ATTENDANCE_REWARDS[0];
  const weekNumber = Math.floor((Math.max(1, claimedToday ? effectiveStreak : nextStreakIfClaimed) - 1) / 7) + 1;

  // Build last 14 calendar days strip for expandable attendance log
  const historySet = new Set<string>(profile?.attendanceHistory || []);
  if (claimedToday) historySet.add(todayKey);

  const recent14Days = Array.from({ length: 14 }, (_, idx) => {
    const d = new Date();
    d.setDate(d.getDate() - (13 - idx));
    const key = getLocalDateKey(d);
    const label = d.toLocaleDateString('hi-IN', { day: 'numeric', month: 'short' });
    return {
      key,
      label,
      isToday: key === todayKey,
      attended: historySet.has(key),
    };
  });

  const handleMarkAttendance = async () => {
    if (claimedToday || claiming) return;
    setClaiming(true);
    try {
      const res = await ClubService.claimDailyAttendance(currentUser);
      setProfile(res.profile);
      if (onClaimed) onClaimed(res.profile);

      if (!res.alreadyClaimed && res.reward) {
        if (res.leveledUp) SoundFX.levelUp();
        else SoundFX.win();

        setClaimBanner(
          `🎉 दिन ${res.profile.streakDays} की उपस्थिति दर्ज! आपको +${res.reward.coins} कॉइन्स और +${res.reward.xp} XP मिले।`
        );
        try {
          confetti({ particleCount: 55, spread: 65, origin: { y: 0.6 } });
        } catch {
          // ignore confetti errors
        }
        setTimeout(() => setClaimBanner(''), 5000);
      }
    } finally {
      setClaiming(false);
    }
  };

  if (compactStrip) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden shrink-0">
        <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-emerald-950 text-white px-2.5 py-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-500/25 border border-orange-400/40 text-orange-200 text-[10px] sm:text-[11px] font-black shrink-0 tabular-nums">
              <Flame className="w-3 h-3 text-orange-400" />
              <span>{effectiveStreak} दिन</span>
            </span>

            <div className="hidden xs:flex items-center gap-0.5 sm:gap-1" aria-label="7-day streak progress">
              {DAILY_ATTENDANCE_REWARDS.map((item) => {
                const done = item.day <= completedDaysInCycle;
                const isToday = !claimedToday && item.day === targetCycleDay;
                return (
                  <span
                    key={item.day}
                    className={`w-4 h-4 sm:w-5 sm:h-5 rounded-full text-[8.5px] sm:text-[9px] font-black flex items-center justify-center border ${
                      done
                        ? 'bg-emerald-500 border-emerald-300 text-white'
                        : isToday
                        ? 'bg-amber-400 border-yellow-200 text-slate-950 ring-2 ring-amber-300/60'
                        : 'bg-white/10 border-white/20 text-slate-300'
                    }`}
                    title={`दिन ${item.day}: +${item.coins} 🪙`}
                  >
                    {done ? '✓' : item.day}
                  </span>
                );
              })}
            </div>

            <span className="hidden md:inline text-[11px] text-slate-200 font-semibold truncate">
              दैनिक उपस्थिति · सप्ताह {weekNumber} · 🪙 {profile?.coins ?? 0}
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={claimedToday || claiming}
              onClick={handleMarkAttendance}
              className={`px-2.5 py-1 rounded-xl text-[10px] sm:text-[11px] font-black flex items-center gap-1 transition shrink-0 ${
                claimedToday
                  ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 cursor-default'
                  : 'bg-gradient-to-r from-amber-400 to-yellow-300 hover:brightness-105 text-slate-950 shadow cursor-pointer active:translate-y-0.5'
              }`}
            >
              {claimedToday ? (
                <>
                  <CheckCircle2 className="w-3 h-3 text-emerald-300" />
                  <span>आज पूर्ण ✓</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-3 h-3 text-slate-900" />
                  <span>{claiming ? 'दर्ज...' : `हाजिरी (+${todayReward.coins}🪙)`}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => setExpandedCompact((v) => !v)}
              className="px-2 py-1 rounded-xl bg-white/10 hover:bg-white/20 text-white text-[10px] font-bold flex items-center gap-0.5 cursor-pointer transition"
              title="7-दिन व 14-दिन स्ट्रीक कैलेंडर देखें"
            >
              <Calendar className="w-3 h-3 text-sky-300" />
              {expandedCompact ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          </div>
        </div>

        {claimBanner && (
          <div className="bg-emerald-50 border-t border-emerald-200 px-3 py-1.5 text-[11px] font-bold text-emerald-900 flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
            <span className="truncate">{claimBanner}</span>
          </div>
        )}

        {expandedCompact && (
          <div className="p-2.5 sm:p-3 space-y-2.5 bg-slate-50 border-t border-slate-200 animate-fadeIn">
            <div className="grid grid-cols-7 gap-1 sm:gap-2">
              {DAILY_ATTENDANCE_REWARDS.map((item) => {
                const isCompleted = item.day <= completedDaysInCycle;
                const isTodayTarget = !claimedToday && item.day === targetCycleDay;
                return (
                  <button
                    key={item.day}
                    type="button"
                    disabled={!isTodayTarget}
                    onClick={isTodayTarget ? handleMarkAttendance : undefined}
                    className={`rounded-xl p-1.5 border text-center flex flex-col items-center gap-0.5 ${
                      isCompleted
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-900'
                        : isTodayTarget
                        ? 'bg-amber-50 border-2 border-amber-400 text-amber-950 cursor-pointer'
                        : item.isMilestone
                        ? 'bg-violet-50 border-violet-200 text-violet-950'
                        : 'bg-white border-slate-200 text-slate-600'
                    }`}
                  >
                    <span className="text-[9px] font-black">{item.isMilestone ? 'D7🎁' : `D${item.day}`}</span>
                    <span className="text-[9.5px] font-black text-amber-700 tabular-nums">+{item.coins}</span>
                    <span className="text-[8.5px] font-bold text-indigo-700 tabular-nums">+{item.xp}XP</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between text-[10px] font-bold text-slate-600 pt-1 border-t border-slate-200">
              <span>पिछले 14 दिनों का लॉग</span>
              <span className="text-emerald-700">उपस्थित: {recent14Days.filter((d) => d.attended).length}/14</span>
            </div>
            <div className="grid grid-cols-7 sm:grid-cols-14 gap-1">
              {recent14Days.map((day) => (
                <div
                  key={day.key}
                  className={`p-1 rounded-lg border text-center text-[9px] ${
                    day.attended
                      ? 'bg-emerald-100 border-emerald-300 text-emerald-900 font-black'
                      : day.isToday
                      ? 'bg-amber-50 border-amber-300 text-amber-800 font-bold'
                      : 'bg-white border-slate-200 text-slate-400'
                  }`}
                >
                  <div className="truncate">{day.label.split(' ')[0]}</div>
                  <div>{day.attended ? '✓' : day.isToday ? '•' : '–'}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white rounded-3xl border border-slate-200 shadow-xs overflow-hidden">
      {/* Top Header Strip */}
      <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-emerald-950 text-white p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-3.5">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-300/30 text-[10px] font-black uppercase tracking-wider">
              <CalendarCheck className="w-3 h-3" />
              Daily Attendance · सप्ताह {weekNumber}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-black tabular-nums ${
                effectiveStreak > 0
                  ? 'bg-orange-500/25 text-orange-200 border border-orange-400/40'
                  : 'bg-white/10 text-slate-300 border border-white/15'
              }`}
            >
              <Flame className="w-3.5 h-3.5 text-orange-400" />
              {effectiveStreak} दिन की स्ट्रीक
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/10 text-amber-300 text-[11px] font-mono font-bold tabular-nums">
              <Coins className="w-3 h-3" />
              {profile?.coins ?? 0}
            </span>
          </div>

          <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
            <span>दैनिक उपस्थिति & स्ट्रीक रिवॉर्ड</span>
          </h3>
          <p className="text-xs text-slate-300">
            रोज़ लॉगिन करके Weekly Rewards Claim करें (15 से 40 कॉइन्स) और 7वें दिन <strong className="text-amber-300">Mystery Gift 🎁</strong> पाएं।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={claimedToday || claiming}
            onClick={handleMarkAttendance}
            className={`px-4 py-2.5 rounded-2xl text-xs font-black flex items-center gap-2 transition shrink-0 ${
              claimedToday
                ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 cursor-default'
                : 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-400 hover:brightness-105 text-slate-950 shadow-lg cursor-pointer active:translate-y-0.5'
            }`}
          >
            {claimedToday ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                <span>आज की उपस्थिति पूर्ण ✓</span>
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4 text-slate-900" />
                <span>
                  {claiming
                    ? 'दर्ज हो रहा है...'
                    : `उपस्थिति दर्ज करें (+${todayReward.coins} 🪙 · +${todayReward.xp} XP)`}
                </span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={() => setShowHistory((v) => !v)}
            className="px-3 py-2.5 rounded-2xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1 cursor-pointer transition"
            title="पिछले 14 दिनों का उपस्थिति रिकॉर्ड देखें"
          >
            <Calendar className="w-3.5 h-3.5 text-sky-300" />
            <span className="hidden sm:inline">इतिहास</span>
            {showHistory ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>
      </div>

      {/* Claim Celebration Banner */}
      {claimBanner && (
        <div className="bg-emerald-50 border-b border-emerald-200 px-4 py-2.5 text-xs font-bold text-emerald-900 flex items-center gap-2 animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{claimBanner}</span>
        </div>
      )}

      {/* 7-Day Streak Tracker Strip */}
      <div className="p-3.5 sm:p-4 space-y-3 bg-slate-50/70">
        <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
          {DAILY_ATTENDANCE_REWARDS.map((item) => {
            const isCompleted = item.day <= completedDaysInCycle;
            const isTodayTarget = !claimedToday && item.day === targetCycleDay;

            return (
              <div
                key={item.day}
                onClick={isTodayTarget ? handleMarkAttendance : undefined}
                role={isTodayTarget ? 'button' : undefined}
                tabIndex={isTodayTarget ? 0 : undefined}
                onKeyDown={
                  isTodayTarget
                    ? (e) => {
                        if (e.key === 'Enter' || e.key === ' ') handleMarkAttendance();
                      }
                    : undefined
                }
                className={`relative rounded-2xl p-2.5 border text-center transition flex flex-col items-center justify-between gap-1 ${
                  isCompleted
                    ? 'bg-emerald-50 border-emerald-300 text-emerald-900 shadow-xs'
                    : isTodayTarget
                    ? 'bg-gradient-to-b from-amber-50 to-yellow-100 border-2 border-amber-400 text-amber-950 shadow-sm cursor-pointer hover:scale-[1.02]'
                    : item.isMilestone
                    ? 'bg-gradient-to-b from-violet-50 to-fuchsia-50 border-violet-200 text-violet-950'
                    : 'bg-white border-slate-200 text-slate-600'
                }`}
              >
                <div className="flex items-center justify-center gap-1 text-[10px] font-black">
                  <span>{item.isMilestone ? 'दिन 7' : item.label}</span>
                  {item.isMilestone && <Gift className="w-3 h-3 text-fuchsia-600" />}
                </div>

                <div className="my-0.5">
                  {isCompleted ? (
                    <div className="w-7 h-7 rounded-full bg-emerald-600 text-white flex items-center justify-center mx-auto shadow-xs">
                      <CheckCircle2 className="w-4 h-4" />
                    </div>
                  ) : isTodayTarget ? (
                    <div className="w-7 h-7 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center mx-auto font-black text-xs ring-2 ring-amber-300 shadow-xs">
                      आज
                    </div>
                  ) : (
                    <div
                      className={`w-7 h-7 rounded-full flex items-center justify-center mx-auto text-[11px] font-black ${
                        item.isMilestone ? 'bg-violet-600 text-white' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {item.day}
                    </div>
                  )}
                </div>

                <div className="space-y-0.5 leading-tight">
                  <div className="text-[11px] font-black text-amber-700 flex items-center justify-center gap-0.5 tabular-nums">
                    <span>+{item.coins}</span>
                    <span>🪙</span>
                  </div>
                  <div className="text-[10px] font-bold text-indigo-700 flex items-center justify-center gap-0.5 tabular-nums">
                    <Zap className="w-2.5 h-2.5" />
                    <span>+{item.xp} XP</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Expandable 14-Day Attendance Log */}
        {showHistory && (
          <div className="pt-2 border-t border-slate-200 space-y-2 animate-fadeIn">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
              <span>पिछले 14 दिनों का उपस्थिति रिकॉर्ड</span>
              <span className="text-emerald-700">
                दर्ज दिन: {recent14Days.filter((d) => d.attended).length} / 14
              </span>
            </div>
            <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5">
              {recent14Days.map((day) => (
                <div
                  key={day.key}
                  className={`p-1.5 rounded-xl border text-center text-[10px] ${
                    day.attended
                      ? 'bg-emerald-100 border-emerald-300 text-emerald-900 font-black'
                      : day.isToday
                      ? 'bg-amber-50 border-amber-300 text-amber-800 font-bold'
                      : 'bg-white border-slate-200 text-slate-400'
                  }`}
                  title={`${day.label}: ${day.attended ? 'उपस्थित' : 'अनुपस्थित'}`}
                >
                  <div className="truncate">{day.label.split(' ')[0]}</div>
                  <div className="mt-0.5">{day.attended ? '✓' : day.isToday ? '•' : '–'}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
