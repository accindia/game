import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import confetti from 'canvas-confetti';
import { Check, Sparkles, X } from 'lucide-react';
import { Member, PlayerProfile } from '../types';
import { ClubService, DAILY_ATTENDANCE_REWARDS } from '../services/clubService';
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
      setJustClaimed(null);
      setErrorMsg('');
      setClaiming(false);
    }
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

      if (res.leveledUp) SoundFX.levelUp();
      else SoundFX.win();

      try {
        confetti({
          particleCount: res.isMysteryGift ? 95 : 65,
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
      onClaimSuccess(res.profile, res.coinsAwarded, res.isMysteryGift);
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
      className="fixed inset-0 z-[185] flex items-center justify-center p-3 sm:p-4 bg-slate-950/75 backdrop-blur-xs animate-fadeIn overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !claiming) onClose();
      }}
    >
      <div
        className="relative w-full max-w-[390px] sm:max-w-[420px] pt-24 sm:pt-28 pb-2 my-auto animate-scaleUp select-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top-Right Circular Dismiss X Button (Matches Reference Layout) */}
        <button
          type="button"
          onClick={onClose}
          disabled={claiming}
          aria-label="बंद करें"
          className="absolute right-0 top-10 sm:top-12 w-9 h-9 rounded-full border-2 border-white/85 bg-slate-900/40 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer transition z-30 shadow-lg"
        >
          <X className="w-5 h-5 stroke-[2.5]" />
        </button>

        {/* Top Arched Text ("THEN COLLECT THESE") + Mascot + Gift Box + Balloons + Coin Piles */}
        <div className="pointer-events-none absolute top-0 left-0 right-0 h-32 sm:h-36 flex items-end justify-center z-20">
          <svg
            viewBox="0 0 380 155"
            className="w-full max-w-[365px] h-auto overflow-visible"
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
              fontSize="24"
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

        {/* Thick Warm Peach Frame */}
        <div className="relative bg-gradient-to-b from-[#ffdfb8] to-[#ffd2a3] p-2.5 sm:p-3 rounded-[28px] shadow-[0_24px_65px_rgba(15,23,42,0.55)] border-2 border-[#fff2e2]">
          {/* Folded 3D Orange Ribbon Banner ("Weekly Rewards") */}
          <div className="relative -mt-6 sm:-mt-7 -mx-4 sm:-mx-5 z-20 flex items-center justify-center">
            {/* Left Ribbon Fold Tail */}
            <div className="w-5 sm:w-6 h-8 bg-[#ea6720] rounded-l-md -mr-2 mt-2 shadow-sm skew-y-12" />
            <div className="flex-1 bg-gradient-to-r from-[#ffa44d] via-[#ff8333] to-[#ff6f24] py-2 sm:py-2.5 px-4 rounded-xl shadow-[0_6px_14px_rgba(234,88,12,0.35)] border-t border-white/40 text-center">
              <h2 className="text-lg sm:text-xl font-black text-white tracking-tight drop-shadow-xs">
                Weekly Rewards
              </h2>
            </div>
            {/* Right Ribbon Fold Tail */}
            <div className="w-5 sm:w-6 h-8 bg-[#ea6720] rounded-r-md -ml-2 mt-2 shadow-sm -skew-y-12" />
          </div>

          {/* White Inner Card */}
          <div className="relative bg-[#fffdf9] rounded-[22px] pt-5 sm:pt-6 pb-4 sm:pb-5 px-2.5 sm:px-3.5 -mt-2 shadow-inner">
            {/* Cute Lime-Green Sparkle Stars (Top-Left) */}
            <svg viewBox="0 0 50 42" className="absolute left-3 -top-1 w-9 h-8 pointer-events-none z-20" aria-hidden="true">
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
                      className={`text-[11px] sm:text-xs font-bold leading-none ${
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
                      className={`text-xs sm:text-sm font-black tabular-nums leading-none ${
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
                  className={`text-center text-[11px] sm:text-xs font-bold leading-none ${
                    !isAlreadyDone && activeDay === 7
                      ? 'text-white'
                      : completedDays >= 7 || (justClaimed && justClaimed.day === 7)
                      ? 'text-emerald-700'
                      : 'text-slate-600'
                  }`}
                >
                  Day {day7.day}
                </div>
                <div className="flex items-center justify-center gap-1.5 sm:gap-2 my-auto pt-1">
                  <MysteryBoxSvg />
                  <span
                    className={`text-xs sm:text-sm font-black leading-tight text-left ${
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
                  🎉 +{justClaimed.coins} Coins आपके प्रोफाइल में Credit हो गए! (कुल: {justClaimed.newBalance} 🪙)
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
                  <span>Claimed ✓ · Close</span>
                ) : claimedToday ? (
                  <span>Claimed Today ✓</span>
                ) : (
                  <span>Claim</span>
                )}
              </button>
            </div>

            {/* Subtle Account Sync Note */}
            <p className="mt-2 text-center text-[10px] font-bold text-slate-400">
              {currentUser.fullName} · प्रोफाइल बैलेंस: {justClaimed ? justClaimed.newBalance : (playerProfile?.coins ?? 0)} Coins
            </p>
          </div>

          {/* Green Star + Curved Bottom-Right Caption ("PLAYING REGULARLY INCENTIVE") */}
          <svg
            viewBox="0 0 260 95"
            className="pointer-events-none absolute -bottom-3 -right-2 w-56 sm:w-64 h-24 overflow-visible z-20"
            aria-hidden="true"
          >
            <defs>
              <path id="regularlyArc" d="M 18 82 Q 158 84 226 32" />
            </defs>
            <polygon
              points="214,6 220,19 234,21 223,30 226,44 214,37 202,44 205,30 194,21 208,19"
              fill="#7ab824"
              stroke="#3f6212"
              strokeWidth="2.5"
              strokeLinejoin="round"
              transform="rotate(14 214 26)"
            />
            <polygon
              points="214,12 218,21 228,22 220,28 222,38 214,33 206,38 208,28 200,22 210,21"
              fill="#a3e635"
              transform="rotate(14 214 26)"
            />
            <text
              fill="#3f730b"
              stroke="#ffffff"
              strokeWidth="3.5"
              paintOrder="stroke"
              fontSize="14"
              fontWeight="900"
              letterSpacing="0.5"
              style={{ fontFamily: 'system-ui, sans-serif' }}
            >
              <textPath href="#regularlyArc" startOffset="4%">
                PLAYING REGULARLY INCENTIVE
              </textPath>
            </text>
          </svg>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : null;
};
