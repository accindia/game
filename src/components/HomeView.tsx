import React, { useState } from 'react';
import {
  Sparkles,
  ShieldCheck,
  Zap,
  Users,
  ArrowRight,
  Search,
  UserPlus,
  Gamepad2,
  LogIn,
  CheckCircle2,
  XCircle,
  Lock,
  LayoutDashboard,
  RefreshCw,
  CreditCard,
  Palette,
} from 'lucide-react';
import { ActiveWindow, Member, SiteConfig } from '../types';
import { StorageService } from '../services/storage';
import { FirestoreService } from '../services/firestore';
import { AccLogo } from '../assets/logo';
import { getPrivacySafeDisplay } from '../utils/privacyMask';

interface HomeViewProps {
  siteConfig: SiteConfig;
  onNavigate: (view: ActiveWindow) => void;
  currentUser: Member | null;
  referralSponsor: Member | null;
  onNavigateToIdCard?: () => void;
  onSelectSponsor?: (sponsor: Member | null) => void;
  onRegisterWithMode?: (mode: 'free_gaming' | 'paid_member') => void;
  onOpenBgCustomizer?: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  siteConfig,
  onNavigate,
  currentUser,
  referralSponsor,
  onNavigateToIdCard,
  onSelectSponsor,
  onRegisterWithMode,
  onOpenBgCustomizer,
}) => {
  const [sponsorInput, setSponsorInput] = useState('');
  const [searchingSponsor, setSearchingSponsor] = useState(false);
  const [sponsorError, setSponsorError] = useState('');

  const fee = siteConfig.activationFee || 249;

  const handleOpenRegistration = (mode: 'free_gaming' | 'paid_member') => {
    if (onRegisterWithMode) {
      onRegisterWithMode(mode);
    } else {
      onNavigate('register');
    }
  };

  const handleVerifySponsor = async (e: React.FormEvent) => {
    e.preventDefault();
    const raw = sponsorInput.trim();
    if (!raw) {
      setSponsorError('कृपया स्पॉन्सर ACC 🆔, @username या मोबाइल नंबर दर्ज करें।');
      return;
    }

    setSearchingSponsor(true);
    setSponsorError('');
    try {
      const upper = raw.toUpperCase();
      const digits = raw.replace(/[^0-9]/g, '');
      const cleanUser = StorageService.normalizeUsername(raw);

      const matchMember = (m: Member) =>
        m.accId.toUpperCase() === upper ||
        (cleanUser.length >= 3 && StorageService.normalizeUsername(m.username || '') === cleanUser) ||
        (digits.length >= 10 && String(m.mobile || '').replace(/[^0-9]/g, '').endsWith(digits));

      let found = StorageService.getMembers().find(matchMember) || null;
      if (!found) {
        const cloud = await FirestoreService.findMemberByMobileOrEmail(raw);
        if (cloud) found = cloud;
      }
      if (!found) {
        const allCloud = await FirestoreService.getMembers();
        found = allCloud.find(matchMember) || null;
      }

      if (found) {
        if (typeof window !== 'undefined') {
          try {
            const url = new URL(window.location.href);
            url.searchParams.set('sponsor', found.accId);
            window.history.replaceState({}, '', url.toString());
          } catch {
            // ignore URL errors
          }
        }
        onSelectSponsor?.(found);
        setSponsorInput('');
      } else {
        setSponsorError(`"${raw}" नाम/ID का कोई स्पॉन्सर नहीं मिला। नीचे से सीधे अपनी खुद की ID बनाएं।`);
      }
    } catch {
      setSponsorError('स्पॉन्सर जांच में समस्या आई। कृपया पुनः प्रयास करें।');
    } finally {
      setSearchingSponsor(false);
    }
  };

  const handleClearSponsor = () => {
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        url.searchParams.delete('sponsor');
        url.searchParams.delete('ref');
        window.history.replaceState({}, '', url.toString());
      } catch {
        // ignore URL errors
      }
    }
    onSelectSponsor?.(null);
  };

  // =========================================================================
  // STATE C: LOGGED-IN MEMBER (Strictly ZERO Login / Register / Join options)
  // =========================================================================
  if (currentUser) {
    return (
      <div className="flex-1 min-h-0 w-full flex items-center justify-center p-1 sm:p-3 overflow-y-auto no-scrollbar sm:overflow-hidden">
        <div className="w-full max-w-3xl bg-slate-950/75 backdrop-blur-xl border border-white/20 rounded-2xl sm:rounded-3xl p-3.5 sm:p-6 text-white shadow-2xl space-y-3 sm:space-y-4 text-center">
          <div className="flex flex-col items-center gap-2 sm:gap-2.5">
            <AccLogo spin3d size="custom" className="w-14 h-14 sm:w-20 sm:h-20 drop-shadow-[0_10px_25px_rgba(250,204,21,0.35)]" />
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[10.5px] sm:text-xs font-black">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate max-w-[260px] sm:max-w-none">स्वागत है, {currentUser.fullName} ({currentUser.accId})</span>
            </span>
            <h1 className="text-lg sm:text-2xl font-black font-display tracking-tight leading-tight">
              Achievers Club Community (ACC INDIA)
            </h1>
            <p className="text-[11px] sm:text-sm text-slate-200 max-w-xl leading-snug">
              आपका अकाउंट सक्रिय है। नीचे से सीधे अपना पूरा कमांड डैशबोर्ड खोलें, नए सदस्य अपने नीचे जोड़ें या बैकग्राउंड थीम बदलें।
            </p>
          </div>

          <div className="grid grid-cols-3 gap-1.5 sm:gap-3 pt-1">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="py-2.5 px-2 sm:px-4 rounded-xl bg-gradient-to-r from-[#2874f0] to-indigo-600 hover:brightness-110 text-white font-black text-[10.5px] sm:text-sm shadow-lg flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 cursor-pointer"
            >
              <LayoutDashboard className="w-4 h-4 shrink-0" />
              <span className="leading-tight">डैशबोर्ड खोलें</span>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('add-member')}
              className="py-2.5 px-2 sm:px-4 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-110 text-slate-950 font-black text-[10.5px] sm:text-sm shadow-lg flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 cursor-pointer"
            >
              <UserPlus className="w-4 h-4 shrink-0" />
              <span className="leading-tight">नया सदस्य जोड़ें</span>
            </button>

            {onOpenBgCustomizer && (
              <button
                type="button"
                onClick={onOpenBgCustomizer}
                className="py-2.5 px-2 sm:px-4 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white font-bold text-[10.5px] sm:text-sm flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-2 cursor-pointer"
              >
                <Palette className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="leading-tight">बैकग्राउंड बदलें</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STATE B: SPONSOR-LINK VISITOR (Strict Masked Sponsor Card Showcase)
  // ONLY Full Name, @username, and User ID are CLEAR by default.
  // =========================================================================
  if (referralSponsor) {
    const safeSponsor = getPrivacySafeDisplay(referralSponsor, true);

    return (
      <div className="flex-1 min-h-0 w-full flex items-center justify-center p-1 sm:p-3 overflow-y-auto no-scrollbar sm:overflow-hidden">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-2 sm:gap-4 items-center">
          {/* Left: Platform Intro + 3D Spinning Logo */}
          <div className="lg:col-span-6 bg-slate-950/75 backdrop-blur-xl border border-white/20 rounded-2xl sm:rounded-3xl p-3 sm:p-5 text-white shadow-2xl space-y-2 sm:space-y-3">
            <div className="flex items-center gap-2.5 sm:gap-3.5">
              <AccLogo
                spin3d
                size="custom"
                className="w-12 h-12 sm:w-16 sm:h-16 shrink-0 drop-shadow-[0_8px_20px_rgba(59,130,246,0.4)]"
              />
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[9.5px] font-black uppercase tracking-wider">
                  <Sparkles className="w-2.5 h-2.5" /> स्पॉन्सर लिंक सक्रिय
                </span>
                <h1 className="text-base sm:text-2xl font-black font-display leading-tight mt-0.5 truncate">
                  Achievers Club Community
                </h1>
                <p className="text-[10px] sm:text-xs text-sky-200 font-semibold truncate">
                  ACC INDIA · सीखें, कमाएं, खेलें और आगे बढ़ें
                </p>
              </div>
            </div>

            <p className="text-[11px] sm:text-xs text-slate-200 leading-snug line-clamp-2 sm:line-clamp-none">
              स्मार्ट डिजिटल प्लेटफॉर्म जहाँ रिचार्ज पर <strong>3.30% बचत (SWIS)</strong>, हर रेफरल पर <strong>₹150 पेआउट (TWIS)</strong>, लाइव गेम्स व डिजिटल ID कार्ड मिलता है।
            </p>

            <div className="grid grid-cols-3 gap-1.5 text-center">
              <div className="p-1.5 sm:p-2 rounded-xl bg-emerald-500/15 border border-emerald-400/30">
                <Zap className="w-3.5 h-3.5 text-emerald-300 mx-auto mb-0.5" />
                <strong className="block text-[10px] sm:text-xs text-white leading-tight">SWIS 3.30%</strong>
                <span className="text-[8.5px] sm:text-[10px] text-emerald-200 block truncate">रिचार्ज बचत</span>
              </div>
              <div className="p-1.5 sm:p-2 rounded-xl bg-blue-500/15 border border-blue-400/30">
                <Users className="w-3.5 h-3.5 text-sky-300 mx-auto mb-0.5" />
                <strong className="block text-[10px] sm:text-xs text-white leading-tight">TWIS ₹150</strong>
                <span className="text-[8.5px] sm:text-[10px] text-sky-200 block truncate">रेफरल आय</span>
              </div>
              <div className="p-1.5 sm:p-2 rounded-xl bg-fuchsia-500/15 border border-fuchsia-400/30">
                <Gamepad2 className="w-3.5 h-3.5 text-fuchsia-300 mx-auto mb-0.5" />
                <strong className="block text-[10px] sm:text-xs text-white leading-tight">फ्री गेम्स</strong>
                <span className="text-[8.5px] sm:text-[10px] text-fuchsia-200 block truncate">लाइव क्लब</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="px-2.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/25 text-white text-[10.5px] sm:text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
              >
                <LogIn className="w-3 h-3 shrink-0" />
                <span className="truncate">सदस्य हैं? लॉगिन</span>
              </button>
              <button
                type="button"
                onClick={handleClearSponsor}
                className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-slate-200 text-[10.5px] sm:text-xs font-semibold cursor-pointer truncate"
              >
                स्पॉन्सर बदलें / हटाएं
              </button>
            </div>
          </div>

          {/* Right: Masked Sponsor ID Card (ONLY Name, @username, accId clear by default) */}
          <div className="lg:col-span-6 bg-white/95 backdrop-blur-xl border-2 border-amber-300 rounded-2xl sm:rounded-3xl p-3 sm:p-5 text-slate-900 shadow-2xl space-y-2 sm:space-y-3">
            <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
              <div className="min-w-0">
                <span className="inline-flex items-center gap-1 text-[9.5px] font-black uppercase bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full border border-emerald-300">
                  <ShieldCheck className="w-3 h-3" /> प्रमाणित स्पॉन्सर कार्ड
                </span>
                <h2 className="text-sm sm:text-base font-black text-slate-900 mt-0.5 truncate">
                  इनके आमंत्रण से जुड़ें (Invited By)
                </h2>
              </div>
              <span className="inline-flex items-center gap-1 text-[9.5px] font-bold bg-indigo-50 text-indigo-800 px-2 py-0.5 rounded-lg border border-indigo-200 shrink-0">
                <Lock className="w-3 h-3" /> प्राइवेट
              </span>
            </div>

            {/* Clean Masked Identity Card Preview */}
            <div className="rounded-xl sm:rounded-2xl bg-gradient-to-br from-slate-900 via-[#0d2247] to-[#1a3e7a] text-white p-3 sm:p-3.5 shadow-lg border border-blue-400/30 space-y-2">
              <div className="flex items-center gap-2.5 sm:gap-3">
                {safeSponsor.showAvatar && safeSponsor.avatarUrl ? (
                  <img
                    src={safeSponsor.avatarUrl}
                    alt={safeSponsor.displayName}
                    className="w-11 h-11 sm:w-13 sm:h-13 rounded-xl object-cover border-2 border-amber-400 shrink-0"
                  />
                ) : (
                  <div className="w-11 h-11 sm:w-13 sm:h-13 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center shrink-0 text-amber-300">
                    <Lock className="w-5 h-5" />
                  </div>
                )}

                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-sm sm:text-base font-black text-white truncate">
                      {safeSponsor.displayName}
                    </span>
                    <span className="text-[9.5px] bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 px-1.5 py-0.2 rounded-full font-bold">
                      ✓ वेरिफाइड
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[10.5px]">
                    <span className="font-mono-acc font-bold text-sky-300 bg-sky-950/60 px-1.5 py-0.5 rounded border border-sky-400/30">
                      {safeSponsor.displayUsername}
                    </span>
                    <span className="font-mono-acc font-black text-amber-300 bg-black/35 px-1.5 py-0.5 rounded border border-amber-400/40">
                      ID: {safeSponsor.displayAccId}
                    </span>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-1.5 text-[10px] pt-1.5 border-t border-white/15">
                <div className="bg-white/5 rounded-lg px-2 py-1">
                  <span className="text-slate-400 block text-[9px]">मोबाइल</span>
                  <strong className="font-mono-acc text-slate-200">{safeSponsor.displayMobile}</strong>
                </div>
                <div className="bg-white/5 rounded-lg px-2 py-1">
                  <span className="text-slate-400 block text-[9px]">स्थान / ईमेल</span>
                  <strong className="text-slate-200 truncate block">{safeSponsor.displayLocation}</strong>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleOpenRegistration('paid_member')}
                className="py-2.5 px-2.5 rounded-xl bg-gradient-to-r from-[#fb641b] to-amber-500 hover:brightness-105 text-white font-black text-[11px] sm:text-xs shadow-md flex items-center justify-center gap-1 cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5 text-yellow-200 shrink-0" />
                <span className="truncate">जुड़ें (₹{fee})</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => handleOpenRegistration('free_gaming')}
                className="py-2.5 px-2.5 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-110 text-white font-black text-[11px] sm:text-xs shadow-md flex items-center justify-center gap-1 cursor-pointer"
              >
                <Gamepad2 className="w-3.5 h-3.5 text-yellow-300 shrink-0" />
                <span className="truncate">फ्री गेमिंग (₹0)</span>
              </button>
            </div>

            {onNavigateToIdCard && (
              <button
                type="button"
                onClick={onNavigateToIdCard}
                className="w-full py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-[11px] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <CreditCard className="w-3.5 h-3.5 text-[#2874f0]" />
                <span>स्पॉन्सर का डिजिटल कार्ड देखें</span>
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  // =========================================================================
  // STATE A: NEW DIRECT VISITOR (!currentUser && !referralSponsor)
  // Clean single-screen Welcome Intro + 3D Spinning Logo + Sponsor Entry OR Create Own ID
  // =========================================================================
  return (
    <div className="flex-1 min-h-0 w-full flex items-center justify-center p-1 sm:p-3 overflow-y-auto no-scrollbar sm:overflow-hidden">
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 gap-2 sm:gap-4 items-center">
        {/* Left: Platform Intro & Welcome with 3D Spinning Emblem */}
        <div className="lg:col-span-7 bg-slate-950/75 backdrop-blur-xl border border-white/20 rounded-2xl sm:rounded-3xl p-3 sm:p-5 text-white shadow-2xl space-y-2 sm:space-y-3">
          <div className="flex items-center gap-2.5 sm:gap-3.5">
            <AccLogo
              spin3d
              size="custom"
              className="w-12 h-12 sm:w-18 sm:h-18 shrink-0 drop-shadow-[0_10px_25px_rgba(250,204,21,0.35)]"
            />
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/40 text-amber-200 text-[9.5px] sm:text-[10.5px] font-black">
                <Sparkles className="w-3 h-3 shrink-0" /> स्वागत है • भारत का डिजिटल युवा मंच
              </span>
              <h1 className="text-base sm:text-2xl font-black font-display tracking-tight mt-0.5 leading-tight truncate">
                Achievers Club Community
              </h1>
              <p className="text-[10px] sm:text-xs text-sky-200 font-semibold truncate">
                ACC INDIA — Start Young, Learn & Grow Together
              </p>
            </div>
          </div>

          <p className="text-[11px] sm:text-xs text-slate-200 leading-snug line-clamp-2 sm:line-clamp-none">
            साफ-सुथरा डिजिटल मंच जहाँ रिचार्ज पर <strong>3.30% बचत (SWIS)</strong>, हर रेफरल पर <strong>₹150 पेआउट (TWIS)</strong>, <strong>लाइव मल्टीप्लेयर गेम्स</strong>, मोमेंट्स व डिजिटल ID कार्ड मिलता है।
          </p>

          {/* 3 Symmetric Cards Always Side-by-Side (Zero Vertical Stack Bloat on Mobile) */}
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5">
            <div className="p-2 sm:p-2.5 rounded-xl bg-emerald-500/15 border border-emerald-400/30 space-y-0.5">
              <div className="flex items-center gap-1 font-black text-[10px] sm:text-xs text-emerald-300">
                <Zap className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">SWIS 3.30%</span>
              </div>
              <p className="text-[9px] sm:text-[10.5px] text-slate-200 leading-tight line-clamp-2">
                रिचार्ज & बिल पर पक्का कैशबैक।
              </p>
            </div>

            <div className="p-2 sm:p-2.5 rounded-xl bg-blue-500/15 border border-blue-400/30 space-y-0.5">
              <div className="flex items-center gap-1 font-black text-[10px] sm:text-xs text-sky-300">
                <Users className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">TWIS ₹150</span>
              </div>
              <p className="text-[9px] sm:text-[10.5px] text-slate-200 leading-tight line-clamp-2">
                प्रति सफल रेफरल सीधा ₹150 आय।
              </p>
            </div>

            <div className="p-2 sm:p-2.5 rounded-xl bg-fuchsia-500/15 border border-fuchsia-400/30 space-y-0.5">
              <div className="flex items-center gap-1 font-black text-[10px] sm:text-xs text-fuchsia-300">
                <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">गेम्स & क्लब</span>
              </div>
              <p className="text-[9px] sm:text-[10.5px] text-slate-200 leading-tight line-clamp-2">
                लुडो, क्विज़, वॉइस रूम & चैट।
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:flex sm:flex-wrap sm:items-center sm:gap-2 pt-0.5">
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-xl bg-white text-[#1d4ed8] font-black text-[10.5px] sm:text-xs shadow-md flex items-center justify-center gap-1 hover:bg-slate-100 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">सदस्य हैं? लॉगिन</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('video')}
              className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-[10.5px] sm:text-xs cursor-pointer truncate"
            >
              प्लान वीडियो देखें
            </button>
          </div>
        </div>

        {/* Right: Sponsor ID Entry OR Direct Create Own ID */}
        <div className="lg:col-span-5 bg-white/95 backdrop-blur-xl border border-white rounded-2xl sm:rounded-3xl p-3 sm:p-5 text-slate-900 shadow-2xl space-y-2.5 sm:space-y-3">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[9.5px] font-black uppercase tracking-wider text-[#2874f0] bg-blue-50 px-2 py-0.5 rounded-full border border-blue-200">
                शुरुआत करें (Step 1)
              </span>
              <span className="text-[10px] font-bold text-slate-500">तुरंत सक्रिय</span>
            </div>
            <h2 className="text-sm sm:text-base font-black text-slate-900 mt-1">
              स्पॉन्सर ID दर्ज करें या खुद की ID बनाएं
            </h2>
          </div>

          {/* Interactive Sponsor Lookup */}
          <form onSubmit={handleVerifySponsor} className="space-y-1.5">
            <div className="flex gap-1.5">
              <input
                type="text"
                value={sponsorInput}
                onChange={(e) => {
                  setSponsorInput(e.target.value);
                  if (sponsorError) setSponsorError('');
                }}
                placeholder="स्पॉन्सर ID / @username / मोबाइल"
                className="flex-1 min-w-0 bg-slate-50 border border-slate-300 rounded-xl px-2.5 py-2 text-xs font-mono-acc font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-[#2874f0]"
              />
              <button
                type="submit"
                disabled={searchingSponsor}
                className="px-3 py-2 rounded-xl bg-[#2874f0] hover:bg-[#1258c7] text-white font-black text-xs flex items-center gap-1 shrink-0 cursor-pointer disabled:opacity-50"
              >
                {searchingSponsor ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Search className="w-3.5 h-3.5" />}
                <span>जांचें</span>
              </button>
            </div>
            {sponsorError && (
              <div className="p-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[10.5px] font-semibold flex items-start gap-1.5">
                <XCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{sponsorError}</span>
              </div>
            )}
          </form>

          <div className="relative flex py-0.5 items-center">
            <div className="flex-grow border-t border-slate-200" />
            <span className="shrink mx-2 text-[9.5px] font-bold text-slate-400 uppercase">
              या सीधे अपनी नई ID बनाएं
            </span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          {/* Direct Self-Registration Options */}
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => handleOpenRegistration('paid_member')}
              className="w-full py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#fb641b] to-amber-500 hover:brightness-105 text-white font-black text-xs shadow-md flex items-center justify-between cursor-pointer"
            >
              <span className="flex items-center gap-1.5 truncate">
                <UserPlus className="w-4 h-4 shrink-0" />
                <span className="truncate">अर्निंग ID बनाएं (SWIS/TWIS · ₹{fee})</span>
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => handleOpenRegistration('free_gaming')}
              className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-violet-600 to-indigo-600 hover:brightness-110 text-white font-black text-xs shadow-md flex items-center justify-between cursor-pointer"
            >
              <span className="flex items-center gap-1.5 truncate">
                <Gamepad2 className="w-4 h-4 text-yellow-300 shrink-0" />
                <span className="truncate">फ्री गेमिंग & सोशल ID (₹0 Free)</span>
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
