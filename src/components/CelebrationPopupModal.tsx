import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Sparkles,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
} from 'lucide-react';
import { CelebrationPopupItem, SiteConfig } from '../types';
import {
  getTodayFestival,
  getStrictlyUpcomingFestivals,
  calculateFestivalCountdown,
  isFestivalItemExpired,
  getLocalDateStr,
} from '../utils/festivalPanchangEngine';
import { openExternalUrl } from '../utils/appFeedback';

export type PopupPageContext = 'home' | 'dashboard' | 'other';

/**
 * Resolves which celebration popups should be shown right now.
 * - Filters out any passed festivals automatically.
 * - If admin added non-expired manual items, shows those first.
 * - Otherwise automatically generates BOTH Today's Active Festival (if any) AND Upcoming Festival(s)
 *   with their matching festival photo, clear festival greeting message, and countdown!
 */
export function resolveActiveCelebrationPopups(
  siteConfig: SiteConfig,
  pageContext: PopupPageContext,
  isLoggedIn: boolean,
  now: Date = new Date()
): CelebrationPopupItem[] {
  // Popups are strictly restricted to the Home page only
  if (pageContext !== 'home') return [];

  const target = siteConfig.celebrationPopupTarget || 'home';
  if (target === 'disabled') return [];
  if (target === 'visitors' && isLoggedIn) return [];

  const manualItems = Array.isArray(siteConfig.celebrationPopups)
    ? siteConfig.celebrationPopups.filter(
        (item) =>
          (Boolean(item.imageUrl?.trim()) ||
            Boolean(item.title?.trim()) ||
            Boolean(item.message?.trim())) &&
          !isFestivalItemExpired(item, now)
      )
    : [];

  if (manualItems.length > 0) {
    return manualItems;
  }

  // Real-Time Auto Festival Mode: Today's Festival + Upcoming Festival(s)
  if (siteConfig.celebrationAutoRealTimeFestival === false) {
    return [];
  }

  const autoItems: CelebrationPopupItem[] = [];
  const todayFestival = getTodayFestival(now);
  const upcomingFestivals = getStrictlyUpcomingFestivals(now, todayFestival ? 1 : 2);

  if (todayFestival) {
    autoItems.push({
      id: `realtime_today_${todayFestival.id}_${getLocalDateStr(now)}`,
      imageUrl: todayFestival.imageUrl,
      badgeText: `🎉 आज का महापर्व • ${todayFestival.badge}`,
      title: todayFestival.greetingTitle,
      message: `${todayFestival.greetingMessage}\n\n📅 शुभ तिथि: ${todayFestival.tithi}\n⏰ शुभ मुहूर्त: ${todayFestival.shubhMuhurat}\n🚩 शुभ लग्न: ${todayFestival.lagan}`,
      actionUrl: todayFestival.ctaTarget || 'register',
      actionLabel: todayFestival.ctaText || 'अभी जॉइन करें (₹249)',
      enableCelebrationEffect: false,
      festivalDate: todayFestival.date,
      createdAt: now.toISOString(),
    });
  }

  upcomingFestivals.forEach((upcoming, idx) => {
    const countdown = calculateFestivalCountdown(upcoming.date, now);
    const daysAhead = countdown.days + (countdown.hours > 0 || countdown.minutes > 0 ? 1 : 0);
    const formattedDate = new Date(`${upcoming.date}T00:00:00`).toLocaleDateString('hi-IN', {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });

    autoItems.push({
      id: `realtime_upcoming_${upcoming.id}_${getLocalDateStr(now)}`,
      imageUrl: upcoming.imageUrl,
      badgeText: idx === 0
        ? `⏳ आने वाला त्यौहार (${daysAhead} दिन शेष) • ${formattedDate}`
        : `📅 अगला पावन पर्व • ${formattedDate}`,
      title: `${upcoming.hindiName} की अग्रिम हार्दिक शुभकामनाएं! ${upcoming.iconEmoji}`,
      message: `${upcoming.upcomingGreetingMessage || upcoming.greetingMessage}\n\n📅 आगामी तिथि: ${formattedDate} (${upcoming.tithi})\n⏰ शुभ मुहूर्त: ${upcoming.shubhMuhurat}\n⏳ शेष समय: ${countdown.days} दिन ${countdown.hours} घंटे`,
      actionUrl: upcoming.ctaTarget || 'register',
      actionLabel: upcoming.ctaText || 'अभी शुरुआत करें (₹249)',
      enableCelebrationEffect: false,
      festivalDate: upcoming.date,
      createdAt: now.toISOString(),
    });
  });

  return autoItems;
}

interface CelebrationPopupModalProps {
  items: CelebrationPopupItem[];
  isOpen: boolean;
  onClose: () => void;
  onNavigate?: (target: string) => void;
}

export const CelebrationPopupModal: React.FC<CelebrationPopupModalProps> = ({
  items,
  isOpen,
  onClose,
  onNavigate,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isClosing, setIsClosing] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const slideTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const safeItems = Array.isArray(items) ? items : [];

  useEffect(() => {
    if (safeItems.length > 0 && currentIndex >= safeItems.length) {
      setCurrentIndex(0);
    }
  }, [safeItems.length, currentIndex]);

  const activeItem = safeItems[currentIndex] || safeItems[0];

  // Auto-rotate if multiple popups exist
  useEffect(() => {
    if (!isOpen || isPaused || safeItems.length <= 1) return;
    slideTimerRef.current = setTimeout(() => {
      setCurrentIndex((prev) => (prev + 1) % safeItems.length);
    }, 5500);
    return () => {
      if (slideTimerRef.current) clearTimeout(slideTimerRef.current);
    };
  }, [isOpen, isPaused, currentIndex, safeItems.length]);

  const handleCloseWithAnimation = () => {
    setIsClosing(true);
    setTimeout(() => {
      setIsClosing(false);
      onClose();
    }, 200);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        handleCloseWithAnimation();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  if (!isOpen || !activeItem) return null;

  const handleActionClick = () => {
    if (!activeItem.actionUrl) return;
    handleCloseWithAnimation();
    if (activeItem.actionUrl.startsWith('http')) {
      openExternalUrl(activeItem.actionUrl);
    } else if (onNavigate) {
      onNavigate(activeItem.actionUrl);
    }
  };

  const modalContent = (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-[165] flex items-center justify-center p-2.5 sm:p-4 bg-black/80 backdrop-blur-xs transition-opacity duration-200 overflow-y-auto"
      onClick={handleCloseWithAnimation}
    >
      {/* Popup Dialog Card */}
      <div
        className={`relative z-10 w-full max-w-[95vw] sm:max-w-xl md:max-w-2xl max-h-[92vh] bg-gradient-to-b from-slate-900 via-[#111927] to-slate-950 rounded-2xl sm:rounded-3xl border-2 border-amber-400 shadow-[0_24px_80px_rgba(0,0,0,0.65)] overflow-hidden flex flex-col my-auto ${
          isClosing ? 'animate-zoomOut' : 'animate-zoomIn'
        }`}
        onClick={(e) => e.stopPropagation()}
        onMouseEnter={() => setIsPaused(true)}
        onMouseLeave={() => setIsPaused(false)}
      >
        {/* Top Banner + Close Button */}
        <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-400 text-slate-950 px-3 sm:px-5 py-2 flex items-center justify-between gap-2 border-b-2 border-yellow-200 shadow-md">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 text-slate-950 shrink-0" />
            <span className="font-black text-[11px] sm:text-xs tracking-wide truncate">
              {activeItem.badgeText || 'विशेष सूचना एवं शुभकामना संदेश'}
            </span>
          </div>

          <button
            type="button"
            onClick={handleCloseWithAnimation}
            className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-950 hover:bg-rose-600 text-white font-black text-xs shadow-lg border border-white/60 transition active:scale-90 cursor-pointer shrink-0"
            title="पॉप-अप बंद करें (Cut / Close)"
            aria-label="पॉप-अप बंद करें"
          >
            <X className="w-4 h-4 stroke-[3]" />
            <span className="hidden xs:inline">बंद करें</span>
          </button>
        </div>

        {/* Body Content (Scrollable on tiny screens) */}
        <div className="overflow-y-auto flex-1">
          {/* Uploaded / Real-Time Festival Photo Container */}
          {activeItem.imageUrl && (
            <div className="relative w-full aspect-[16/9] max-h-[46vh] bg-slate-950 flex items-center justify-center border-b border-amber-400/30 overflow-hidden">
              <img
                src={activeItem.imageUrl}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover blur-md opacity-35 scale-105 pointer-events-none"
              />
              <img
                key={activeItem.id}
                src={activeItem.imageUrl}
                alt={activeItem.title || 'ACC Celebration Popup'}
                referrerPolicy="no-referrer"
                className="relative z-10 w-full h-full object-contain select-none drop-shadow-[0_6px_18px_rgba(0,0,0,0.8)]"
                loading="eager"
              />

              {safeItems.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => setCurrentIndex((prev) => (prev - 1 + safeItems.length) % safeItems.length)}
                    className="absolute left-2 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-black/75 hover:bg-black text-white border border-white/30 transition active:scale-90 cursor-pointer"
                    aria-label="पिछला पॉप-अप"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCurrentIndex((prev) => (prev + 1) % safeItems.length)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 z-20 p-2 rounded-full bg-black/75 hover:bg-black text-white border border-white/30 transition active:scale-90 cursor-pointer"
                    aria-label="अगला पॉप-अप"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>
          )}

          {/* Celebration Message & Details */}
          <div className="p-4 sm:p-6 space-y-3 text-center sm:text-left">
            <div className="flex items-center justify-center sm:justify-between gap-2 flex-wrap">
              <span className="inline-flex items-center gap-1.5 text-[10px] sm:text-[11px] font-black bg-amber-400/15 text-amber-300 border border-amber-400/40 px-2.5 py-0.5 rounded-full">
                <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                <span>शुभकामना संदेश • पावन उत्सव विशेष</span>
              </span>
              {safeItems.length > 1 && (
                <span className="text-[11px] font-mono font-bold text-amber-300 bg-slate-800 px-2.5 py-0.5 rounded-full border border-slate-700">
                  स्लाइड {currentIndex + 1} / {safeItems.length}
                </span>
              )}
            </div>

            {activeItem.title && (
              <h2 className="text-lg sm:text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-200 via-amber-300 to-orange-300 leading-snug drop-shadow-sm">
                {activeItem.title}
              </h2>
            )}

            {activeItem.message && (
              <div className="bg-gradient-to-br from-amber-500/10 via-slate-900/95 to-orange-500/10 border border-amber-400/35 rounded-xl p-3.5 sm:p-4 text-xs sm:text-sm text-amber-50 leading-relaxed whitespace-pre-line shadow-inner">
                {activeItem.message}
              </div>
            )}
          </div>
        </div>

        {/* Footer Controls */}
        <div className="px-4 sm:px-6 py-3 bg-slate-950 border-t border-white/10 flex flex-wrap items-center justify-between gap-2.5">
          {safeItems.length > 1 ? (
            <div className="flex items-center gap-1.5">
              {safeItems.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setCurrentIndex(idx)}
                  className={`h-2 rounded-full transition-all cursor-pointer ${
                    currentIndex === idx ? 'w-6 bg-amber-400' : 'w-2 bg-slate-700 hover:bg-slate-500'
                  }`}
                  aria-label={`पॉप-अप ${idx + 1}`}
                />
              ))}
            </div>
          ) : (
            <span className="text-[11px] text-emerald-300 font-bold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              <span>Achievers Club Community (ACC)</span>
            </span>
          )}

          <div className="flex items-center gap-2 ml-auto">
            {activeItem.actionUrl && activeItem.actionLabel && (
              <button
                type="button"
                onClick={handleActionClick}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500 hover:brightness-110 text-slate-950 font-black text-xs shadow-lg flex items-center gap-1.5 transition active:scale-95 cursor-pointer"
              >
                <span>{activeItem.actionLabel}</span>
                <ArrowRight className="w-3.5 h-3.5 stroke-[3]" />
              </button>
            )}

            <button
              type="button"
              onClick={handleCloseWithAnimation}
              className="px-3.5 py-2 rounded-xl bg-rose-600/90 hover:bg-rose-600 text-white font-black text-xs border border-rose-400/50 shadow-md flex items-center gap-1 transition active:scale-95 cursor-pointer"
            >
              <X className="w-3.5 h-3.5 stroke-[3]" />
              <span>बंद करें</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : null;
};
