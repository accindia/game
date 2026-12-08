import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import confetti from 'canvas-confetti';
import { Check, Coins, Sparkles, X } from 'lucide-react';
import { Member, PlayerProfile } from '../types';
import { ClubService, DAILY_ATTENDANCE_REWARDS } from '../services/clubService';
import { AccLogo } from '../assets/logo';
import { SoundFX } from '../utils/soundFx';

interface WeeklyRewardsModalProps {
  isOpen: boolean;
  currentUser: Member;
  playerProfile: PlayerProfile | null;
  currentCycleDay: number;
  completedDays: number;
  claimedToday: boolean;
  onClose: () => void;
  onClaimSuccess: (updatedProfile: PlayerProfile, coinsAwarded: number, isMysteryGift: boolean) => void;
}

const CoinSvg: React.FC<{ active?: boolean }> = ({ active }) => (
  <svg viewBox="0 0 44 44" className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 drop-shadow-xs" aria-hidden="true">
    <defs>
      <radialGradient id={active ? 'coinActiveGrad' : 'coinIdleGrad'} cx="35%" cy="30%" r="70%">
        <stop offset="0%" stopColor="#fff3a8" />
        <stop offset="45%" stopColor="#ffd147" />
        <stop offset="100%" stopColor="#e59400" />
      </radialGradient>
    </defs>
    <circle cx="22" cy="22" r="19" fill={`url(#${active ? 'coinActiveGrad' : 'coinIdleGrad'})`} stroke="#f59e0b" strokeWidth="2.2" />
    <circle cx="22" cy="22" r="14.5" fill="none" stroke="#fff7d6" strokeWidth="1.5" strokeOpacity="0.85" />
    <path
      d="M22 12.5 L24.6 19.4 L31.5 22 L24.6 24.6 L22 31.5 L19.4 24.6 L12.5 22 L19.4 19.4 Z"
      fill="#fffbeb"
    />
  </svg>
);

const MysteryBoxSvg: React.FC = () => (
  <svg viewBox="0 0 64 56" className="w-12 h-11 sm:w-14 sm:h-12 shrink-0 drop-shadow-sm" aria-hidden="true">
    {/* Sparkles */}
    <circle cx="10" cy="14" r="2.2" fill="#f59e0b" />
    <circle cx="52" cy="11" r="2" fill="#ec4899" />
    <path d="M22 5 L23.2 8.2 L26.5 9.4 L23.2 10.6 L22 13.8 L20.8 10.6 L17.5 9.4 L20.8 8.2 Z" fill="#facc15" />
    {/* Box Base */}
    <rect x="18" y="24" width="32" height="24" rx="5" fill="#22d3ee" />
    <rect x="31" y="24" width="6" height="24" fill="#fbbf24" />
    {/* Box Lid */}
    <rect x="15" y="18" width="38" height="8" rx="3.5" fill="#38bdf8" />
    <rect x="31" y="18" width="6" height="8" fill="#f59e0b" />
    {/* Ribbon Bow */}
    <path d="M34 18 C27 9, 20 13, 25 18 Z" fill="#facc15" stroke="#f59e0b" strokeWidth="1.2" />
    <path d="M34 18 C41 9, 48 13, 43 18 Z" fill="#facc15" stroke="#f59e0b" strokeWidth="1.2" />
    <circle cx="34" cy="17.5" r="3" fill="#f59e0b" />
    {/* Pink Gift Tag */}
    <g transform="translate(8 26) rotate(-18)">
      <rect x="0" y="4" width="15" height="20" rx="3" fill="#fbcfe8" stroke="#f472b6" strokeWidth="1.3" />
      <circle cx="7.5" cy="9" r="1.8" fill="#ec4899" />
      <path d="M7.5 12 L8.7 15 L11.5 15.8 L8.7 16.8 L7.5 19.6 L6.3 16.8 L3.5 15.8 L6.3 15 Z" fill="#ec4899" />
    </g>
  </svg>
);

export const WeeklyRewardsModal: React.FC<WeeklyRewardsModalProps> = ({
  isOpen,
  currentUser,
  playerProfile,
  currentCycleDay,
  completedDays,
  claimedToday,
  onClose,
  onClaimSuccess,
}) => {
  const [claiming, setClaiming] = useState(false);
  const [justClaimed, setJustClaimed] = useState<{
    coins: number;
    xp: number;
    day: number;
    isMysteryGift: boolean;
    newBalance: number;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const autoRedirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !claiming) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, claiming, onClose]);

  useEffect(() => {
    if (!isOpen) {
      if (autoRedirectTimerRef.current) {
        clearTimeout(autoRedirectTimerRef.current);
        autoRedirectTimerRef.current = null;
      }
      setJustClaimed(null);
      setErrorMsg('');
      setClaiming(false);
    }
    return () => {
      if (autoRedirectTimerRef.current) {
        clearTimeout(autoRedirectTimerRef.current);
        autoRedirectTimerRef.current = null;
      }
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const isAlreadyDone = claimedToday || Boolean(justClaimed);
  const activeDay = justClaimed ? justClaimed.day : currentCycleDay;

  const handleClaim = async () => {
    if (claiming || isAlreadyDone) {
      if (justClaimed) onClose();
      return;
    }
    setClaiming(true);
    setErrorMsg('');
    try {
      const res = await ClubService.claimWeeklyReward(currentUser);
      if (res.alreadyClaimed) {
        setErrorMsg(res.error || 'आज का Weekly Reward पहले ही Claim हो चुका है!');
        onClaimSuccess(res.profile, 0, false);
        setClaiming(false);
        return;
      }

      SoundFX.success();
      if (res.leveledUp) {
        setTimeout(() => SoundFX.levelUp(), 180);
      }

      try {
        confetti({
          particleCount: res.isMysteryGift ? 95 : 70,
          spread: 75,
          origin: { y: 0.55 },
        });
      } catch {
        // ignore confetti failure
      }

      setJustClaimed({
        coins: res.coinsAwarded,
        xp: res.xpAwarded,
        day: res.reward?.day || currentCycleDay,
        isMysteryGift: res.isMysteryGift,
        newBalance: res.profile.coins,
      });

      // Automatically close popup & move straight into Gaming Page right after claim celebration
      autoRedirectTimerRef.current = setTimeout(() => {
        onClaimSuccess(res.profile, res.coinsAwarded, res.isMysteryGift);
      }, 650);
    } catch {
      setErrorMsg('रिवॉर्ड क्लेम करने में समस्या आई। कृपया पुनः प्रयास करें।');
    } finally {
      setClaiming(false);
    }
  };

  const day1To6 = DAILY_ATTENDANCE_REWARDS.slice(0, 6);
  const day7 = DAILY_ATTENDANCE_REWARDS[6];

  const modalNode = (
    <div
      className="fixed inset-0 z-[185] flex items-center justify-center p-3 sm:p-4 bg-[#090418]/82 backdrop-blur-sm animate-fadeIn overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !claiming) onClose();
      }}
    >
      <div
        className="relative w-full max-w-[395px] sm:max-w-[430px] my-auto animate-scaleUp select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Dedicated Top Bar: Brand Crest + Dismiss X (Never overlaps THEN COLLECT THESE) */}
        <div className="flex items-center justify-between gap-2 mb-1 px-0.5 relative z-30">
          <div className="inline-flex items-center gap-2 bg-gradient-to-r from-[#16083b] via-[#2e1065] to-[#172554] px-2.5 py-1 rounded-full border border-amber-300/60 shadow-[0_8px_22px_rgba(22,8,59,0.55)] min-w-0">
            <AccLogo spin3d orbitRings={false} size="custom" className="w-7 h-7 shrink-0" />
            <div className="leading-snug pr-1 min-w-0">
              <span className="acc-brand-3d-header font-display font-black text-[11px] sm:text-xs tracking-tight whitespace-nowrap block">
                ACC GAMING INDIA
              </span>
              <span className="text-[8.5px] font-bold text-amber-200/90 tracking-wide uppercase block">
                Weekly Live Pass
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={claiming}
            aria-label="बंद करें"
            className="w-9 h-9 rounded-full border-2 border-white/85 bg-slate-900/65 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition shadow-lg shrink-0"
          >
            <X className="w-5 h-5 stroke-[2.5]" />
          </button>
        </div>

        {/* Dedicated Artwork Stage Above Card ("THEN COLLECT THESE" + Mascot + Balloons) */}
        <div className="pointer-events-none relative -mb-3 sm:-mb-4 flex items-end justify-center z-20">
          <svg
            viewBox="0 0 380 155"
            className="w-full max-w-[360px] h-auto overflow-visible"
            aria-hidden="true"
          >
            <defs>
              <path id="collectArcPath" d="M 38 118 Q 168 6 292 48" />
              <linearGradient id="mascotBody" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#0ea5e9" />
              </linearGradient>
              <linearGradient id="scallopBg" x1="0%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#fff9f1" />
                <stop offset="100%" stopColor="#ffd8b3" />
              </linearGradient>
            </defs>

            {/* Arched Headline Text */}
            <text
              fill="#e4ffb5"
              stroke="#1f4d15"
              strokeWidth="4.5"
              paintOrder="stroke"
              fontSize="23"
              fontWeight="900"
              letterSpacing="1"
              style={{ fontFamily: 'system-ui, sans-serif' }}
            >
              <textPath href="#collectArcPath" startOffset="4%">
                THEN COLLECT THESE
              </textPath>
            </text>

            {/* Floating Gift Box Top-Left */}
            <g transform="translate(116 40) rotate(-18)">
              <rect x="0" y="10" width="32" height="22" rx="4" fill="#fde68a" stroke="#f59e0b" strokeWidth="1.5" />
              <rect x="13" y="10" width="6" height="22" fill="#f472b6" />
              <rect x="-2" y="5" width="36" height="7" rx="3" fill="#fef08a" stroke="#f59e0b" strokeWidth="1.2" />
              <rect x="13" y="5" width="6" height="7" fill="#ec4899" />
              <path d="M16 5 C10 -2, 6 2, 12 5 Z" fill="#f472b6" />
              <path d="M16 5 C22 -2, 26 2, 20 5 Z" fill="#f472b6" />
              <line x1="-6" y1="10" x2="-11" y2="6" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
              <line x1="-6" y1="20" x2="-12" y2="20" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
              <line x1="39" y1="8" x2="44" y2="4" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
            </g>

            {/* Tiny Floating Star */}
            <circle cx="195" cy="40" r="3.5" fill="#fde047" />

            {/* Balloons Upper-Right */}
            <g transform="translate(230 34)">
              <line x1="16" y1="36" x2="8" y2="75" stroke="#fb7185" strokeWidth="1.6" />
              <ellipse cx="16" cy="18" rx="14" ry="17" fill="#fb7185" />
              <ellipse cx="11" cy="11" rx="3.5" ry="6" fill="#fecdd3" opacity="0.7" transform="rotate(-15 11 11)" />
              <line x1="34" y1="53" x2="10" y2="82" stroke="#38bdf8" strokeWidth="1.6" />
              <ellipse cx="34" cy="36" rx="14" ry="17" fill="#60a5fa" />
              <ellipse cx="29" cy="29" rx="3.5" ry="6" fill="#dbeafe" opacity="0.7" transform="rotate(-15 29 29)" />
            </g>

            {/* Cream Scalloped Halo Behind Mascot */}
            <path
              d="M104 128 C108 100, 146 95, 190 95 C234 95, 272 100, 276 128 Z"
              fill="url(#scallopBg)"
              stroke="#ffd4a8"
              strokeWidth="4"
            />

            {/* Mascot Character Peeking Over Card */}
            <g transform="translate(136 52)">
              {/* Left Arm Waving */}
              <ellipse cx="14" cy="44" rx="13" ry="8" fill="#e0f2fe" transform="rotate(28 14 44)" />
              {/* Cute Body/Head */}
              <path
                d="M22 72 C18 32, 30 14, 58 14 C86 14, 98 32, 94 72 Z"
                fill="url(#mascotBody)"
              />
              {/* Head Crest */}
              <ellipse cx="56" cy="12" rx="6" ry="8" fill="#38bdf8" transform="rotate(-16 56 12)" />
              {/* White Cheek Patches */}
              <ellipse cx="36" cy="37" rx="10" ry="10.5" fill="#ffffff" />
              <ellipse cx="76" cy="37" rx="10" ry="10.5" fill="#ffffff" />
              {/* Eyes */}
              <circle cx="37" cy="37" r="4.5" fill="#0f172a" />
              <circle cx="38.5" cy="35.5" r="1.5" fill="#ffffff" />
              <circle cx="75" cy="37" r="4.5" fill="#0f172a" />
              <circle cx="76.5" cy="35.5" r="1.5" fill="#ffffff" />
              {/* Open Mouth */}
              <path d="M47 41 Q56 44 65 41 L64 52 Q56 58 48 52 Z" fill="#f43f5e" />
              <ellipse cx="56" cy="51.5" rx="6" ry="3.5" fill="#fda4af" />
              {/* Cute Wings/Hands Resting */}
              <ellipse cx="64" cy="60" rx="11" ry="8" fill="#f8fafc" />
            </g>

            {/* Coin Stacks Left & Right */}
            <g transform="translate(122 106)">
              <ellipse cx="12" cy="18" rx="11" ry="4.5" fill="#f59e0b" />
              <ellipse cx="12" cy="13" rx="11" ry="4.5" fill="#fbbf24" />
              <ellipse cx="12" cy="8" rx="11" ry="4.5" fill="#fde047" />
              <circle cx="28" cy="13" r="11" fill="#fbbf24" stroke="#f59e0b" strokeWidth="1.5" />
              <circle cx="28" cy="13" r="7" fill="none" stroke="#fef08a" strokeWidth="1.5" />
            </g>
            <g transform="translate(222 106)">
              <ellipse cx="12" cy="18" rx="11" ry="4.5" fill="#f59e0b" />
              <ellipse cx="12" cy="13" rx="11" ry="4.5" fill="#fbbf24" />
              <ellipse cx="12" cy="8" rx="11" ry="4.5" fill="#fde047" />
              <circle cx="31" cy="12" r="11" fill="#fbbf24" stroke="#f59e0b" strokeWidth="1.5" />
              <circle cx="31" cy="12" r="7" fill="none" stroke="#fef08a" strokeWidth="1.5" />
            </g>
          </svg>
        </div>

        {/* Thick Warm Royal-Gold Peach Frame */}
        <div className="relative bg-gradient-to-b from-[#ffe2be] via-[#ffd2a3] to-[#f9ba7c] pt-2.5 px-2.5 sm:px-3 pb-7 sm:pb-8 rounded-[28px] shadow-[0_28px_75px_rgba(22,8,59,0.65)] border-2 border-amber-100 ring-1 ring-amber-400/50">
          {/* Folded 3D Orange Ribbon Banner ("Weekly Rewards") */}
          <div className="relative -mt-4 sm:-mt-5 -mx-2 sm:-mx-3 z-20 flex items-center justify-center">
            {/* Left Ribbon Fold Tail */}
            <div className="w-4 sm:w-5 h-7 bg-[#ea6720] rounded-l-md -mr-2 mt-2 shadow-sm skew-y-12" />
            <div className="flex-1 bg-gradient-to-r from-[#ffa44d] via-[#ff8333] to-[#ff6f24] py-2 sm:py-2.5 px-4 rounded-xl shadow-[0_6px_14px_rgba(234,88,12,0.35)] border-t border-white/40 text-center">
              <h2 className="text-lg sm:text-xl font-black text-white tracking-tight drop-shadow-xs leading-snug">
                Weekly Rewards
              </h2>
            </div>
            {/* Right Ribbon Fold Tail */}
            <div className="w-4 sm:w-5 h-7 bg-[#ea6720] rounded-r-md -ml-2 mt-2 shadow-sm -skew-y-12" />
          </div>

          {/* White Inner Card */}
          <div className="relative bg-[#fffdf9] rounded-[22px] pt-6 sm:pt-7 pb-4 sm:pb-5 px-2.5 sm:px-3.5 -mt-2 shadow-inner">
            {/* Cute Lime-Green Sparkle Stars (Top-Left, clear of player strip) */}
            <svg viewBox="0 0 50 42" className="absolute left-2.5 top-0 w-8 h-7 pointer-events-none z-20" aria-hidden="true">
              <polygon
                points="17,2 21,11 31,12 23,19 25,29 17,24 9,29 11,19 3,12 13,11"
                fill="#ecfccb"
                stroke="#65a30d"
                strokeWidth="2.2"
                strokeLinejoin="round"
                transform="rotate(-14 17 16)"
              />
              <polygon
                points="38,22 40.5,27.5 46.5,28 42,32 43.5,38 38,35 32.5,38 34,32 29.5,28 35.5,27.5"
                fill="#bef264"
                stroke="#4d7c0f"
                strokeWidth="1.8"
                strokeLinejoin="round"
                transform="rotate(14 38 30)"
              />
            </svg>

            {/* Compact Player Account & Live Coins Strip */}
            <div className="mb-2.5 px-2.5 py-1.5 rounded-2xl bg-gradient-to-r from-violet-50 via-amber-50/70 to-orange-50 border border-amber-200/80 flex items-center justify-between gap-2 relative z-10">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-[#16083b] via-[#2e1065] to-[#172554] text-amber-300 font-black text-[10px] flex items-center justify-center shrink-0 overflow-hidden border border-amber-300/70">
                  {currentUser.avatarUrl ? (
                    <img src={currentUser.avatarUrl} alt={currentUser.fullName} className="w-full h-full object-cover" />
                  ) : (
                    (currentUser.fullName || 'AC').slice(0, 2).toUpperCase()
                  )}
                </div>
                <div className="min-w-0 leading-snug">
                  <p className="text-[11px] font-black text-slate-900 truncate">{currentUser.fullName}</p>
                  <p className="text-[9px] font-bold text-violet-700 truncate">Day {activeDay}/7 • {currentUser.accId}</p>
                </div>
              </div>
              <div className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-amber-300 shadow-xs text-[11px] font-black text-amber-900 tabular-nums shrink-0">
                <Coins className="w-3.5 h-3.5 text-amber-500" />
                <span>{justClaimed ? justClaimed.newBalance : (playerProfile?.coins ?? 0)}</span>
              </div>
            </div>

            {/* 7-Day Reward Grid */}
            <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5 relative z-10">
              {day1To6.map((item) => {
                const isDone = item.day <= completedDays || (justClaimed && item.day === justClaimed.day);
                const isCurrent = !isAlreadyDone && item.day === activeDay;

                return (
                  <div
                    key={item.day}
                    className={`relative rounded-2xl p-2 sm:p-2.5 flex flex-col items-center justify-between gap-1 text-center transition ${
                      isCurrent
                        ? 'bg-gradient-to-b from-[#ffa14a] to-[#ff7d2c] text-white shadow-[0_8px_18px_rgba(255,125,44,0.38)] ring-2 ring-[#ffc088]'
                        : isDone
                        ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                        : 'bg-[#f7f7fa] border border-slate-100 text-slate-700'
                    }`}
                  >
                    <span
                      className={`text-[11px] sm:text-xs font-bold leading-snug ${
                        isCurrent ? 'text-white' : isDone ? 'text-emerald-700' : 'text-slate-600'
                      }`}
                    >
                      {item.label}
                    </span>

                    <div className="my-0.5 relative flex items-center justify-center">
                      <CoinSvg active={isCurrent} />
                      {isDone && (
                        <span className="absolute -right-1 -bottom-1 w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-xs">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                      )}
                    </div>

                    <span
                      className={`text-xs sm:text-sm font-black tabular-nums leading-snug ${
                        isCurrent ? 'text-white' : isDone ? 'text-emerald-700' : 'text-[#ff852d]'
                      }`}
                    >
                      {item.coins}
                    </span>
                  </div>
                );
              })}

              {/* Day 7 Mystery Gift (Span 2 Columns) */}
              <div
                className={`col-span-2 relative rounded-2xl p-2 sm:p-2.5 flex flex-col justify-between transition ${
                  !isAlreadyDone && activeDay === 7
                    ? 'bg-gradient-to-br from-[#ffa14a] to-[#ff7d2c] text-white shadow-[0_8px_18px_rgba(255,125,44,0.38)] ring-2 ring-[#ffc088]'
                    : completedDays >= 7 || (justClaimed && justClaimed.day === 7)
                    ? 'bg-emerald-50 border border-emerald-200 text-emerald-900'
                    : 'bg-[#f7f7fa] border border-slate-100 text-slate-700'
                }`}
              >
                <div
                  className={`text-center text-[11px] sm:text-xs font-bold leading-snug ${
                    !isAlreadyDone && activeDay === 7
                      ? 'text-white'
                      : completedDays >= 7 || (justClaimed && justClaimed.day === 7)
                      ? 'text-emerald-700'
                      : 'text-slate-600'
                  }`}
                >
                  Day {day7.day}
                </div>
                <div className="flex items-center justify-center gap-1.5 sm:gap-2 my-auto pt-1 min-w-0">
                  <MysteryBoxSvg />
                  <span
                    className={`text-xs sm:text-sm font-black leading-snug text-left ${
                      !isAlreadyDone && activeDay === 7
                        ? 'text-white'
                        : completedDays >= 7 || (justClaimed && justClaimed.day === 7)
                        ? 'text-emerald-700'
                        : 'text-[#ff852d]'
                    }`}
                  >
                    {justClaimed && justClaimed.day === 7
                      ? `+${justClaimed.coins} Coins!`
                      : 'Mystery Gift'}
                  </span>
                </div>
              </div>
            </div>

            {/* Instant Status / Claim Confirmation Strip */}
            {justClaimed && (
              <div className="mt-2.5 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-center text-xs font-black flex items-center justify-center gap-1.5 animate-fadeIn">
                <Sparkles className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  🎉 +{justClaimed.coins} Coins क्रेडिट! गेमिंग पेज खुल रहा है...
                </span>
              </div>
            )}

            {errorMsg && (
              <div className="mt-2 px-3 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-center text-[11px] font-bold">
                {errorMsg}
              </div>
            )}

            {/* Bottom Claim CTA Pill */}
            <div className="mt-3.5 sm:mt-4 px-1">
              <button
                type="button"
                onClick={handleClaim}
                disabled={claiming}
                className={`w-full py-2.5 sm:py-3 rounded-full font-black text-base sm:text-lg tracking-wide shadow-[0_8px_20px_rgba(255,133,45,0.38)] transition active:translate-y-0.5 cursor-pointer flex items-center justify-center gap-2 ${
                  justClaimed
                    ? 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white'
                    : claimedToday
                    ? 'bg-slate-200 text-slate-600 cursor-default shadow-none'
                    : 'bg-gradient-to-r from-[#ff9f43] via-[#ff8e36] to-[#ff7b29] hover:brightness-105 text-white'
                }`}
              >
                {claiming ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Claiming...</span>
                  </>
                ) : justClaimed ? (
                  <span>+{justClaimed.coins} Coins Claimed ✓</span>
                ) : claimedToday ? (
                  <span>Claimed Today ✓</span>
                ) : (
                  <span>Claim</span>
                )}
              </button>
            </div>

            {/* Subtle Account Sync Note */}
            <p className="mt-2 text-center text-[10px] font-bold text-slate-500 leading-snug">
              ACC GAMING INDIA · बैलेंस: {justClaimed ? justClaimed.newBalance : (playerProfile?.coins ?? 0)} Coins
            </p>
          </div>

          {/* Dedicated Bottom Strip Caption (Never overlaps inner card, CTA, or balance text) */}
          <div className="pointer-events-none flex items-center justify-end gap-1.5 px-2 pt-1.5 -mb-5 sm:-mb-6">
            <span className="text-[11px] sm:text-xs font-black tracking-wide text-[#3f730b] drop-shadow-[0_1px_0_rgba(255,255,255,0.95)] uppercase">
              PLAYING REGULARLY INCENTIVE
            </span>
            <svg viewBox="0 0 28 28" className="w-5 h-5 shrink-0 drop-shadow-xs" aria-hidden="true">
              <polygon
                points="14,2 17.5,10 26,11 19.5,16.5 21.5,25 14,20.5 6.5,25 8.5,16.5 2,11 10.5,10"
                fill="#a3e635"
                stroke="#3f6212"
                strokeWidth="2.2"
                strokeLinejoin="round"
              />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : null;
};
