import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import confetti from 'canvas-confetti';
import {
  Gamepad2,
  LogIn,
  UserPlus,
  X,
  User,
  Phone,
  Lock,
  Eye,
  EyeOff,
  AtSign,
  AlertCircle,
  ExternalLink,
  Sparkles,
  KeyRound,
  ShieldCheck,
  Briefcase,
} from 'lucide-react';
import { Member } from '../types';
import {
  StorageService,
  generateAccId,
  generateUniqueUsername,
  normalizeUsername,
} from '../services/storage';
import { FirestoreService } from '../services/firestore';
import { ClubService } from '../services/clubService';
import { hashPassword, verifyPassword } from '../utils/passwordCrypto';
import { AccLogo } from '../assets/logo';
import { ForgotCredentialsModal } from './ForgotCredentialsModal';
import { ensureMemberFirebaseAuth } from '../utils/firebaseAuthLink';

interface GamingJoinModalProps {
  isOpen: boolean;
  initialTab?: 'register' | 'login';
  contextLabel?: string;
  initialSponsorId?: string;
  onClose: () => void;
  onAuthSuccess: (member: Member) => void;
}

export const GamingJoinModal: React.FC<GamingJoinModalProps> = ({
  isOpen,
  initialTab = 'register',
  contextLabel,
  initialSponsorId = '',
  onClose,
  onAuthSuccess,
}) => {
  const [tab, setTab] = useState<'register' | 'login'>(initialTab);
  const [showForgotModal, setShowForgotModal] = useState(false);

  // Register state (Gaming Users ONLY — Free ₹0 Pass)
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [mobile, setMobile] = useState('');
  const [password, setPassword] = useState('');
  const [sponsorId, setSponsorId] = useState(initialSponsorId);
  const [showRegPassword, setShowRegPassword] = useState(false);

  // Login state
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setErrorMsg('');
      if (initialSponsorId) setSponsorId(initialSponsorId);
    }
  }, [isOpen, initialTab, initialSponsorId]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !showForgotModal) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, showForgotModal, onClose]);

  if (!isOpen) return null;

  const handleGamingRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = fullName.trim();
    const digitsMobile = mobile.replace(/[^0-9]/g, '');
    const cleanMobile = digitsMobile.length >= 10 ? digitsMobile.slice(-10) : mobile.trim();
    const cleanPass = password.trim();

    if (cleanName.length < 2) {
      setErrorMsg('कृपया अपना सही पूरा नाम दर्ज करें।');
      return;
    }
    if (!/^[6-9]\d{9}$/.test(cleanMobile)) {
      setErrorMsg('कृपया 10 अंकों का सही भारतीय मोबाइल नंबर दर्ज करें।');
      return;
    }
    if (cleanPass.length < 4) {
      setErrorMsg('कृपया कम से कम 4 अक्षरों का सुरक्षित पासवर्ड चुनें।');
      return;
    }

    setBusy(true);
    setErrorMsg('');

    try {
      let existingMembers = StorageService.getMembers();
      try {
        const cloudMembers = await Promise.race([
          FirestoreService.getMembers(),
          new Promise<Member[]>((resolve) => setTimeout(() => resolve([]), 2000)),
        ]);
        if (cloudMembers.length > 0) {
          existingMembers = StorageService.mergeMembersWithCloud(cloudMembers, true);
        }
      } catch {
        // Offline / fallback to local cache
      }

      const rawUserInput = normalizeUsername(username);
      if (username.trim() && rawUserInput.length < 3) {
        setErrorMsg('यूज़रनेम कम से कम 3 अक्षरों का होना चाहिए (उदा. rohit_gamer)।');
        setBusy(false);
        return;
      }

      const finalUsername = rawUserInput || generateUniqueUsername(cleanName, existingMembers);
      const syntheticEmail = `${finalUsername}@gaming.accindia.in`;

      // Strictly enforce unique mobile, username, and generated GMACC ID
      if (existingMembers.some((m) => (m.mobile || '').replace(/[^0-9]/g, '').endsWith(cleanMobile))) {
        setErrorMsg(`यह मोबाइल नंबर (${cleanMobile}) पहले से रजिस्टर्ड है! कृपया "लॉगिन" टैब से प्रवेश करें।`);
        setBusy(false);
        return;
      }
      if (
        existingMembers.some(
          (m) => normalizeUsername(m.usernameLower || m.username || '') === finalUsername
        )
      ) {
        setErrorMsg(`यूज़रनेम @${finalUsername} पहले से लिया जा चुका है! कृपया कोई अलग यूज़रनेम चुनें।`);
        setBusy(false);
        return;
      }

      const dupCheck = await FirestoreService.checkDuplicate(cleanMobile, syntheticEmail, '', finalUsername);
      if (dupCheck.isDuplicate) {
        setErrorMsg(dupCheck.reason || 'यह मोबाइल या यूज़रनेम पहले से रजिस्टर्ड है!');
        setBusy(false);
        return;
      }

      const cleanSponsor = sponsorId.trim().toUpperCase();
      const sponsorFound = cleanSponsor
        ? existingMembers.find((m) => m.accId.toUpperCase() === cleanSponsor)
        : undefined;

      const initialAccId = generateAccId(cleanName, 'GAMING', existingMembers);
      const newAccId = await FirestoreService.findAvailableAccId(initialAccId, (takenIds) =>
        generateAccId(cleanName, 'GAMING', [
          ...existingMembers,
          ...takenIds.map((id) => ({ accId: id } as Member)),
        ])
      );
      const authLink = await ensureMemberFirebaseAuth(newAccId, cleanPass);
      const nowIso = new Date().toISOString();
      const todayDate = nowIso.split('T')[0];
      const hashedPassword = await hashPassword(cleanPass);

      const newGamingMember: Member = {
        id: `mem-${Date.now()}`,
        accId: newAccId,
        ...(authLink.uid ? { ownerUid: authLink.uid } : {}),
        username: finalUsername,
        usernameLower: finalUsername,
        fullName: cleanName,
        mobile: cleanMobile,
        whatsapp: cleanMobile,
        email: syntheticEmail,
        qualification: 'Gaming Player',
        state: 'India',
        city: '',
        pincode: '',
        address: '',
        plan: 'GAMING',
        sponsorName: sponsorFound?.fullName || 'ACC GAMING INDIA',
        sponsorId: sponsorFound?.accId || cleanSponsor || '',
        activationCharge: 0,
        utrNumber: '',
        paymentScreenshotUrl: '',
        paymentDate: todayDate,
        status: 'verified',
        verifiedAt: nowIso,
        isActive: true,
        role: 'member',
        walletBalance: 0,
        totalEarnings: 0,
        swisEarnings: 0,
        twisEarnings: 0,
        rechargesCount: 0,
        referralsCount: 0,
        createdAt: nowIso,
        password: hashedPassword,
        securityQuestion: 'आपका पसंदीदा गेम कौन-सा है?',
        securityAnswer: 'ludo',
        realAppLinkApproved: false,
        privacySettings: {
          showProfilePic: true,
          showFullNamePublic: true,
          showUsername: true,
          showUserAccIdPublic: true,
          showMobile: false,
          showWhatsapp: false,
          showEmail: false,
          showSponsorId: false,
          showCity: false,
          showProfileLink: false,
          showPersonalQr: false,
          showJoiningDatePublic: false,
          showReferralBonusPublic: false,
        },
        originalFormData: {
          submittedAt: nowIso,
          fullName: cleanName,
          mobile: cleanMobile,
          email: syntheticEmail,
          qualification: 'Gaming Player',
          address: '',
          city: '',
          state: 'India',
          pincode: '',
          plan: 'GAMING',
          sponsorId: sponsorFound?.accId || cleanSponsor || '',
          sponsorName: sponsorFound?.fullName || 'ACC GAMING INDIA',
          utrNumber: '',
          paymentDate: todayDate,
          paymentScreenshotUrl: '',
          activationCharge: 0,
        },
      };

      const saveRes = await StorageService.addMemberWithCloudStatus(newGamingMember);
      const savedMember = saveRes.member;
      const sessionId = StorageService.createSessionForUser(savedMember);
      savedMember.activeSessionId = sessionId;
      StorageService.setCurrentUser(savedMember, true);
      ClubService.cacheProfile(ClubService.buildDefaultProfile(savedMember));
      ClubService.getOrCreatePlayerProfile(savedMember).catch(() => {});

      try {
        confetti({ particleCount: 75, spread: 65, origin: { y: 0.6 } });
      } catch {
        // ignore confetti error
      }

      onAuthSuccess(savedMember);
    } catch (err) {
      console.error('Gaming registration error:', err);
      setErrorMsg('गेमिंग रजिस्ट्रेशन में त्रुटि आई। कृपया पुनः प्रयास करें।');
    } finally {
      setBusy(false);
    }
  };

  const handleGamingLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawId = loginIdentifier.trim();
    if (!rawId) {
      setErrorMsg('कृपया अपनी User ID, @username या मोबाइल नंबर दर्ज करें।');
      return;
    }
    if (!loginPassword.trim()) {
      setErrorMsg('कृपया अपना पासवर्ड दर्ज करें।');
      return;
    }

    setBusy(true);
    setErrorMsg('');

    try {
      const localMembers = StorageService.getMembers();
      const cleanId = rawId.toUpperCase();
      const cleanUsername = normalizeUsername(rawId);

      const cloudMember = await FirestoreService.findMemberByMobileOrEmail(rawId);
      let member: Member | null | undefined = localMembers.find(
        (m) =>
          m.accId.toUpperCase() === cleanId ||
          (cleanUsername.length >= 3 && normalizeUsername(m.username || '') === cleanUsername) ||
          m.mobile === rawId ||
          m.email.toLowerCase() === rawId.toLowerCase()
      );

      if (cloudMember) {
        const localEditTs = member?.lastEditedAt ? Date.parse(member.lastEditedAt) || 0 : 0;
        const cloudEditTs = cloudMember.lastEditedAt ? Date.parse(cloudMember.lastEditedAt) || 0 : 0;
        member = cloudEditTs >= localEditTs ? cloudMember : { ...cloudMember, ...member };
        const updated = [member, ...localMembers.filter((m) => m.accId !== member!.accId)];
        StorageService.saveMembers(updated);
      }

      if (!member) {
        setErrorMsg('कोई गेमिंग अकाउंट नहीं मिला! कृपया सही User ID, @username या मोबाइल नंबर डालें अथवा फ्री रजिस्ट्रेशन करें।');
        setBusy(false);
        return;
      }

      if (member.password && member.password.trim()) {
        const verification = await verifyPassword(loginPassword, member.password);
        if (!verification.matched) {
          setErrorMsg('गलत पासवर्ड! कृपया सही पासवर्ड दर्ज करें या पासवर्ड रीसेट करें।');
          setBusy(false);
          return;
        }
        if (verification.needsUpgrade) {
          const upgradedHash = await hashPassword(loginPassword.trim());
          const updatedLocal = StorageService.updateMember(member.accId, { password: upgradedHash });
          member = updatedLocal || { ...member, password: upgradedHash };
          FirestoreService.updateMember(member.accId, { password: upgradedHash }).catch(() => {});
        }
      }

      let activeMember: Member = member;
      const authLink = await ensureMemberFirebaseAuth(activeMember.accId, loginPassword.trim());
      if (authLink.uid && activeMember.ownerUid !== authLink.uid) {
        const uidUpdated = StorageService.updateMember(activeMember.accId, { ownerUid: authLink.uid });
        activeMember = uidUpdated || { ...activeMember, ownerUid: authLink.uid };
        await FirestoreService.updateMember(activeMember.accId, { ownerUid: authLink.uid }, activeMember).catch(() => {});
      }
      activeMember = await FirestoreService.mergeMemberWithPrivateProfile(activeMember).catch(() => activeMember);

      const sessionId = StorageService.createSessionForUser(activeMember);
      activeMember.activeSessionId = sessionId;
      StorageService.setCurrentUser(activeMember);
      StorageService.syncUnsyncedLocalMembersToCloud().catch(() => {});
      ClubService.getOrCreatePlayerProfile(activeMember).catch(() => {});

      onAuthSuccess(activeMember);
    } catch (err) {
      console.error('Gaming login error:', err);
      setErrorMsg('लॉगिन करने में समस्या आई। कृपया पुनः प्रयास करें।');
    } finally {
      setBusy(false);
    }
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[160] flex items-center justify-center p-2.5 sm:p-4 bg-slate-950/75 backdrop-blur-sm animate-fadeIn overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="relative w-full max-w-md bg-white rounded-3xl border-2 border-violet-200 shadow-[0_24px_65px_rgba(76,29,149,0.45)] overflow-hidden text-slate-900 animate-scaleUp my-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Unified ACC GAMING INDIA Brand Header */}
        <div className="relative bg-gradient-to-r from-[#16083b] via-[#2e1065] to-[#172554] px-4 py-3.5 text-white flex items-center justify-between gap-2.5 border-b border-violet-300/25 overflow-hidden">
          <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-amber-300/60 to-transparent" />
          <div className="flex items-center gap-2.5 flex-1 min-w-0">
            <div className="p-0.5 rounded-full bg-gradient-to-tr from-amber-400/50 via-fuchsia-400/40 to-cyan-300/50 shrink-0 shadow-[0_0_14px_rgba(251,191,36,0.28)]">
              <AccLogo
                spin3d
                orbitRings={false}
                size="custom"
                className="w-10 h-10 sm:w-11 sm:h-11 shrink-0"
              />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="acc-brand-3d-header text-sm sm:text-base font-black font-display tracking-tight xs:whitespace-nowrap leading-snug">
                  ACC GAMING INDIA
                </h3>
                <span className="bg-amber-400 text-slate-950 text-[9px] font-black px-1.5 py-0.5 rounded-full shrink-0 leading-snug">
                  ₹0 FREE
                </span>
              </div>
              <p className="text-[11px] text-amber-200/95 truncate font-semibold mt-0.5 leading-snug">
                {contextLabel
                  ? `${contextLabel} के लिए तुरंत जुड़ें`
                  : 'केवल गेमिंग व वॉइस रूम यूज़र रजिस्ट्रेशन'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white flex items-center justify-center cursor-pointer shrink-0 transition"
            aria-label="बंद करें"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher Tabs */}
        <div className="px-4 pt-3">
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-violet-50 border border-violet-200 rounded-2xl">
            <button
              type="button"
              onClick={() => {
                setTab('register');
                setErrorMsg('');
              }}
              className={`py-2 px-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition ${
                tab === 'register'
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>नया गेमिंग रजिस्ट्रेशन</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setTab('login');
                setErrorMsg('');
              }}
              className={`py-2 px-2 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition ${
                tab === 'login'
                  ? 'bg-gradient-to-r from-blue-600 to-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>यूज़र लॉगिन</span>
            </button>
          </div>
        </div>

        {/* Body Content */}
        <div className="p-4 space-y-3 max-h-[75vh] overflow-y-auto">
          {errorMsg && (
            <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold flex items-start gap-2 animate-fadeIn">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {tab === 'register' ? (
            <form onSubmit={handleGamingRegister} className="space-y-2.5">
              <div className="p-2.5 rounded-xl bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 flex items-center gap-2.5">
                <AccLogo size="sm" className="shrink-0" />
                <div className="text-[11px] leading-snug text-emerald-950">
                  <strong className="block font-black">🎮 100% फ्री गेमिंग पास (0 Coins स्टार्ट + डेली रिवॉर्ड्स)</strong>
                  <span className="text-emerald-800">
                    रजिस्ट्रेशन पर 0 Coins मिलेंगे — रोज़ Weekly Rewards Claim कर कॉइन्स कमाएं!
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    पूरा नाम (Full Name) *
                  </label>
                  <div className="relative">
                    <User className="w-3.5 h-3.5 text-violet-600 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="जैसे: रोहित शर्मा"
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-2.5 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:bg-white focus:border-violet-600"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    यूज़रनेम (@Username)
                  </label>
                  <div className="relative">
                    <AtSign className="w-3.5 h-3.5 text-violet-600 absolute left-2.5 top-2.5" />
                    <input
                      type="text"
                      value={username}
                      onChange={(e) => setUsername(e.target.value.replace(/\s+/g, ''))}
                      placeholder="rohit_play (ऑटो भी बनेगा)"
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-2.5 py-2 text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:bg-white focus:border-violet-600"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    मोबाइल नंबर (10 अंक) *
                  </label>
                  <div className="relative">
                    <Phone className="w-3.5 h-3.5 text-violet-600 absolute left-2.5 top-2.5" />
                    <input
                      type="tel"
                      maxLength={10}
                      value={mobile}
                      onChange={(e) => setMobile(e.target.value.replace(/[^0-9]/g, '').slice(0, 10))}
                      placeholder="98XXXXXXXX"
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-2.5 py-2 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-violet-600"
                      required
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-slate-700 mb-1">
                    पासवर्ड बनाएं *
                  </label>
                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-violet-600 absolute left-2.5 top-2.5" />
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="कम से कम 4 अक्षर"
                      className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-8 py-2 text-xs font-semibold text-slate-900 focus:outline-none focus:bg-white focus:border-violet-600"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword(!showRegPassword)}
                      className="absolute right-2 top-2 text-slate-400 hover:text-slate-700 cursor-pointer"
                    >
                      {showRegPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  दोस्त का Sponsor ID (वैकल्पिक)
                </label>
                <div className="relative">
                  <ShieldCheck className="w-3.5 h-3.5 text-amber-600 absolute left-2.5 top-2.5" />
                  <input
                    type="text"
                    value={sponsorId}
                    onChange={(e) => setSponsorId(e.target.value)}
                    placeholder="यदि किसी ने इनवाइट किया हो तो ID लिखें (न हो तो खाली छोड़ें)"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-8 pr-2.5 py-2 text-xs font-mono font-semibold text-slate-900 focus:outline-none focus:bg-white focus:border-violet-600"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-violet-600 via-purple-600 to-fuchsia-600 hover:brightness-110 text-white font-black text-xs sm:text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition"
              >
                {busy ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>गेमिंग ID बन रही है...</span>
                  </>
                ) : (
                  <>
                    <Gamepad2 className="w-4 h-4 text-yellow-300" />
                    <span>🎮 फ्री गेमिंग ID बनाएं & खेलें</span>
                    <Sparkles className="w-3.5 h-3.5 text-yellow-300" />
                  </>
                )}
              </button>
            </form>
          ) : (
            <form onSubmit={handleGamingLogin} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-700 mb-1">
                  User ID, @Username या मोबाइल नंबर
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-blue-600 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={loginIdentifier}
                    onChange={(e) => setLoginIdentifier(e.target.value)}
                    placeholder="GMACC..., @username या मोबाइल नंबर"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-3 py-2.5 text-xs font-mono font-bold text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
                    required
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[11px] font-bold text-slate-700">
                    पासवर्ड (Password)
                  </label>
                  <button
                    type="button"
                    onClick={() => setShowForgotModal(true)}
                    className="text-[11px] font-bold text-blue-600 hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <KeyRound className="w-3 h-3" />
                    <span>🆔 / पासवर्ड भूल गए?</span>
                  </button>
                </div>
                <div className="relative">
                  <Lock className="w-4 h-4 text-amber-600 absolute left-3 top-2.5" />
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="अपना पासवर्ड दर्ज करें"
                    className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-9 pr-9 py-2.5 text-xs font-semibold text-slate-900 focus:outline-none focus:bg-white focus:border-blue-600"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword(!showLoginPassword)}
                    className="absolute right-2.5 top-2.5 text-slate-400 hover:text-slate-700 cursor-pointer"
                  >
                    {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full py-3 rounded-2xl bg-gradient-to-r from-[#2874f0] to-indigo-600 hover:brightness-110 text-white font-black text-xs sm:text-sm shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 transition"
              >
                {busy ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>सत्यापित हो रहा है...</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4 text-cyan-200" />
                    <span>लॉगिन करें & गेम खोलें</span>
                  </>
                )}
              </button>
            </form>
          )}

          {/* Mandatory SWIS / TWIS Real Platform Redirect Notice */}
          <div className="p-3 rounded-2xl bg-gradient-to-r from-amber-50 via-orange-50 to-yellow-50 border border-amber-300 space-y-2">
            <div className="flex items-start gap-2">
              <div className="w-7 h-7 rounded-xl bg-amber-500 text-slate-950 flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                <Briefcase className="w-4 h-4" />
              </div>
              <div className="text-[11px] leading-snug text-slate-800">
                <strong className="block font-black text-amber-950">
                  💼 क्या आप SWIS या TWIS जॉइन करना चाहते हैं?
                </strong>
                <span>
                  यह प्लेटफॉर्म केवल <strong>ACC GAMING INDIA</strong> (फ्री गेम्स व वॉइस रूम्स) के लिए है। SWIS (3.30% रिचार्ज बचत) या TWIS (₹150 रेफरल) के लिए हमारे असली प्लेटफॉर्म{' '}
                  <strong className="font-mono text-orange-800">accindia.github.io</strong> पर जाएं:
                </span>
              </div>
            </div>
            <a
              href="https://accindia.github.io"
              target="_blank"
              rel="noopener noreferrer"
              className="w-full py-2 px-3 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:brightness-105 text-white font-black text-xs flex items-center justify-center gap-1.5 shadow-sm transition"
            >
              <span>असली प्लेटफॉर्म पर जाएं (accindia.github.io)</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        </div>
      </div>

      {showForgotModal && (
        <ForgotCredentialsModal
          onClose={() => setShowForgotModal(false)}
          onSuccessLogin={(m) => {
            setShowForgotModal(false);
            onAuthSuccess(m);
          }}
        />
      )}
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : null;
};
