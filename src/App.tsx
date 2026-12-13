import React, { useState, useEffect, useRef, Suspense, lazy } from 'react';
import { Header } from './components/Header';
import { WindowFrame } from './components/WindowFrame';
import { HomeView } from './components/HomeView';
import { LockedFooterBar } from './components/LockedFooterBar';
import { OfflineIndicator } from './components/PWAControls';
import { AppFeedbackHost } from './components/AppFeedbackHost';
import { ScreenBackgroundLayer } from './components/ScreenBackgroundLayer';
import { GamingJoinModal } from './components/GamingJoinModal';
import { getPrivacySafeDisplay } from './utils/privacyMask';
import { ActiveWindow, Member, MultiplayerGameType, PartyRoomCategory, PlayerProfile, ScreenKey, SiteConfig } from './types';
import { StorageService, subscribeToSync } from './services/storage';
import { FirestoreService } from './services/firestore';
import { ClubService, getLocalDateKey, getMsUntilNextLocalMidnight, hasClaimedAttendanceToday } from './services/clubService';
import { showToast } from './utils/appFeedback';
import {
  Users,
  UserPlus,
  Video,
  CreditCard,
  LayoutDashboard,
  ShieldCheck,
  Calculator,
  Phone,
  Sparkles,
  MessageCircle,
  Building2,
  FileCheck,
  ShieldAlert,
  HelpCircle,
  ArrowRight,
  Megaphone,
  BookOpen,
  Zap,
  Gamepad2,
} from 'lucide-react';

const RegistrationModal = lazy(() => import('./components/RegistrationModal').then((m) => ({ default: m.RegistrationModal })));
const LoginModal = lazy(() => import('./components/LoginModal').then((m) => ({ default: m.LoginModal })));
const VideoTrainingModal = lazy(() => import('./components/VideoTrainingModal').then((m) => ({ default: m.VideoTrainingModal })));
const UserDashboard = lazy(() => import('./components/UserDashboard').then((m) => ({ default: m.UserDashboard })));
const DigitalIdCard = lazy(() => import('./components/DigitalIdCard').then((m) => ({ default: m.DigitalIdCard })));
const CommissionCalculator = lazy(() => import('./components/CommissionCalculator').then((m) => ({ default: m.CommissionCalculator })));
const AdminPanel = lazy(() => import('./components/AdminPanel').then((m) => ({ default: m.AdminPanel })));
const LegalPages = lazy(() => import('./components/LegalPages').then((m) => ({ default: m.LegalPages })));
const StudentPortalGate = lazy(() => import('./components/StudentPortalGate').then((m) => ({ default: m.StudentPortalGate })));
const IdCardAccessGate = lazy(() => import('./components/IdCardAccessGate').then((m) => ({ default: m.IdCardAccessGate })));
const PromotionBrandingHub = lazy(() => import('./components/PromotionBrandingHub').then((m) => ({ default: m.PromotionBrandingHub })));
const UserGuidelines = lazy(() => import('./components/UserGuidelines').then((m) => ({ default: m.UserGuidelines })));
const ReferAndEarnModal = lazy(() => import('./components/ReferAndEarnModal').then((m) => ({ default: m.ReferAndEarnModal })));
const SponsorRegisterMemberModal = lazy(() => import('./components/SponsorRegisterMemberModal').then((m) => ({ default: m.SponsorRegisterMemberModal })));
const MandatoryPasswordUpdateModal = lazy(() => import('./components/MandatoryPasswordUpdateModal').then((m) => ({ default: m.MandatoryPasswordUpdateModal })));
const AccChatAndHelpHub = lazy(() => import('./components/AccChatAndHelpHub').then((m) => ({ default: m.AccChatAndHelpHub })));
const DeviceKickoutAlertModal = lazy(() => import('./components/DeviceKickoutAlertModal').then((m) => ({ default: m.DeviceKickoutAlertModal })));
const ForgotCredentialsModal = lazy(() => import('./components/ForgotCredentialsModal').then((m) => ({ default: m.ForgotCredentialsModal })));
const PartyClubAndGamesHub = lazy(() => import('./components/PartyClubAndGamesHub').then((m) => ({ default: m.PartyClubAndGamesHub })));
const BackgroundCustomizerModal = lazy(() => import('./components/BackgroundCustomizerModal').then((m) => ({ default: m.BackgroundCustomizerModal })));
const MomentsFeed = lazy(() => import('./components/MomentsFeed').then((m) => ({ default: m.MomentsFeed })));
const WeeklyRewardsModal = lazy(() => import('./components/WeeklyRewardsModal').then((m) => ({ default: m.WeeklyRewardsModal })));

const FastViewLoader: React.FC = () => (
  <div className="flex-1 flex items-center justify-center py-12">
    <div className="flex items-center gap-2.5 bg-white/95 backdrop-blur-md px-4 py-2.5 rounded-2xl shadow-lg border border-violet-200 text-xs font-black text-violet-900">
      <div className="w-4 h-4 border-2 border-violet-600 border-t-transparent rounded-full animate-spin" />
      <span>लोड हो रहा है...</span>
    </div>
  </div>
);

export default function App() {
  const [currentUser, setCurrentUser] = useState<Member | null>(() => {
    const user = StorageService.getCurrentUser();
    if (user && user.id !== 'mem-001' && user.id !== 'mem-002' && user.id !== 'mem-003') {
      return user;
    }
    return null;
  });
  const [activeWindow, setActiveWindow] = useState<ActiveWindow>(() => {
    const user = StorageService.getCurrentUser();
    if (user && user.id !== 'mem-001' && user.id !== 'mem-002' && user.id !== 'mem-003') {
      return 'dashboard';
    }
    return 'home';
  });
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(() => StorageService.getSiteConfig());
  const [referralSponsor, setReferralSponsor] = useState<Member | null>(null);
  const [deviceKickoutAlertOpen, setDeviceKickoutAlertOpen] = useState(false);
  const [showForgotCredentialsModal, setShowForgotCredentialsModal] = useState(false);
  const [regDefaultMode, setRegDefaultMode] = useState<'free_gaming' | 'paid_member'>('free_gaming');
  const [bgCustomizerOpen, setBgCustomizerOpen] = useState(false);
  const [clubInitialTab, setClubInitialTab] = useState<'party' | 'games' | 'entertainment' | 'growth'>('party');
  const [clubInitialGame, setClubInitialGame] = useState<MultiplayerGameType | null>(null);
  const [clubInitialVoiceChannel, setClubInitialVoiceChannel] = useState<{ category: PartyRoomCategory; title: string } | null>(null);
  const [gamingAuthOpen, setGamingAuthOpen] = useState(false);
  const [gamingAuthTab, setGamingAuthTab] = useState<'register' | 'login'>('register');
  const [gamingAuthContext, setGamingAuthContext] = useState<string | undefined>(undefined);
  const [pendingGamingTarget, setPendingGamingTarget] = useState<{
    type: 'voice' | 'game' | 'ranking' | 'tasks' | 'friends' | 'records';
    gameId?: MultiplayerGameType;
    voiceChannel?: { category: PartyRoomCategory; title: string };
  } | null>(null);
  const [weeklyModal, setWeeklyModal] = useState<{
    open: boolean;
    currentCycleDay: number;
    completedDays: number;
    claimedToday: boolean;
    profile: PlayerProfile | null;
  }>({
    open: false,
    currentCycleDay: 1,
    completedDays: 0,
    claimedToday: false,
    profile: null,
  });
  const weeklyPopupCheckedRef = useRef<Set<string>>(new Set());
  const explicitLoginAccIdRef = useRef<string | null>(null);
  const [currentLocalDateKey, setCurrentLocalDateKey] = useState<string>(() => getLocalDateKey());

  const persistWeeklyPopupToday = (member: Member, dateKey: string) => {
    const updatedPrefs = {
      ...(member.uiPreferences || {}),
      lastWeeklyPopupDate: dateKey,
      updatedAt: new Date().toISOString(),
    };
    const updatedMember = StorageService.updateMember(member.accId, {
      uiPreferences: updatedPrefs,
    });
    if (updatedMember) {
      StorageService.setCurrentUser(updatedMember, true);
      setCurrentUser(updatedMember);
    }
    FirestoreService.updateMember(member.accId, { uiPreferences: updatedPrefs }).catch(() => {});
  };

  // When a user logs in for the first time or from outside, default to dashboard if on login/register
  useEffect(() => {
    if (currentUser && (activeWindow === 'login' || activeWindow === 'register')) {
      setActiveWindow('dashboard');
    }
  }, [currentUser, activeWindow]);

  // Automatic 12:00 AM (local midnight) date rollover watcher so daily popups appear automatically after midnight
  useEffect(() => {
    const syncLocalDateKey = () => {
      const latestKey = getLocalDateKey();
      setCurrentLocalDateKey((prev) => (prev === latestKey ? prev : latestKey));
    };

    syncLocalDateKey();

    const midnightDelayMs = getMsUntilNextLocalMidnight();
    const midnightTimer = window.setTimeout(syncLocalDateKey, midnightDelayMs);
    const intervalTimer = window.setInterval(syncLocalDateKey, 30000);

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState !== 'hidden') {
        syncLocalDateKey();
      }
    };

    window.addEventListener('focus', handleVisibilityOrFocus);
    window.addEventListener('pageshow', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      window.clearTimeout(midnightTimer);
      window.clearInterval(intervalTimer);
      window.removeEventListener('focus', handleVisibilityOrFocus);
      window.removeEventListener('pageshow', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [currentLocalDateKey]);

  // Immediate Login & Automatic After-12-AM Daily Arrival Weekly Rewards Popup Trigger
  useEffect(() => {
    if (!currentUser) return;
    if (activeWindow === 'register' || activeWindow === 'login') return;
    if (currentUser.mustUpdatePassword || gamingAuthOpen) return;

    const todayKey = currentLocalDateKey || getLocalDateKey();
    const accKey = currentUser.accId.toUpperCase();
    const checkKey = `${accKey}:${todayKey}`;
    const isExplicitLogin = explicitLoginAccIdRef.current === accKey;

    if (!isExplicitLogin && weeklyPopupCheckedRef.current.has(checkKey)) return;
    if (!isExplicitLogin && currentUser.uiPreferences?.lastWeeklyPopupDate === todayKey) {
      weeklyPopupCheckedRef.current.add(checkKey);
      return;
    }

    let active = true;

    const checkAndShowWeeklyPopup = async () => {
      try {
        const profile = await ClubService.getOrCreatePlayerProfile(currentUser);
        if (!active) return;

        if (hasClaimedAttendanceToday(profile)) {
          weeklyPopupCheckedRef.current.add(checkKey);
          if (currentUser.uiPreferences?.lastWeeklyPopupDate !== todayKey) {
            persistWeeklyPopupToday(currentUser, todayKey);
          }
          return;
        }

        const status = await ClubService.fetchWeeklyRewardsStatus(currentUser.accId, profile, isExplicitLogin);
        if (!active) return;

        explicitLoginAccIdRef.current = null;
        weeklyPopupCheckedRef.current.add(checkKey);

        if (status.claimedToday) {
          if (currentUser.uiPreferences?.lastWeeklyPopupDate !== todayKey) {
            persistWeeklyPopupToday(currentUser, todayKey);
          }
          return;
        }

        if (status.shouldShowPopup) {
          setWeeklyModal({
            open: true,
            currentCycleDay: status.currentCycleDay || 1,
            completedDays: status.completedDays || 0,
            claimedToday: false,
            profile,
          });
        }
      } catch {
        // fail gracefully without blocking UI
      }
    };

    checkAndShowWeeklyPopup();
    return () => {
      active = false;
    };
  }, [currentUser?.accId, activeWindow, currentUser?.mustUpdatePassword, gamingAuthOpen, currentLocalDateKey]);

  // Detect ?sponsor= or ?ref= parameter from URL cleanly (zero sessionStorage)
  useEffect(() => {
    const detectSponsor = async () => {
      try {
        if (typeof window !== 'undefined') {
          const params = new URLSearchParams(window.location.search);
          const sId = params.get('sponsor') || params.get('ref');

          if (sId && sId.trim()) {
            const cleanId = sId.trim().toUpperCase();
            const cleanUsername = StorageService.normalizeUsername(sId);
            const matchFn = (m: Member) =>
              m.accId.toUpperCase() === cleanId ||
              (cleanUsername.length >= 3 && StorageService.normalizeUsername(m.username || '') === cleanUsername);

            const members = StorageService.getMembers();
            let found = members.find(matchFn);
            if (!found) {
              const cloudMembers = await FirestoreService.getMembers();
              found = cloudMembers.find(matchFn);
            }
            if (found) {
              setReferralSponsor(found);
            }
          }
        }
      } catch (err) {
        console.warn('Sponsor detection err:', err);
      }
    };

    detectSponsor();
  }, []);

  // Load initial user & subscribe to sync across tabs/windows & Firestore multi-device
  useEffect(() => {
    const isSeedUser = (u: Member | null) =>
      !u || u.id === 'mem-001' || u.id === 'mem-002' || u.id === 'mem-003';

    const safeUpdateCurrentUser = (nextUser: Member) => {
      setCurrentUser((prev) => {
        if (
          prev &&
          prev.accId === nextUser.accId &&
          prev.status === nextUser.status &&
          prev.walletBalance === nextUser.walletBalance &&
          prev.totalEarnings === nextUser.totalEarnings &&
          prev.avatarFrame === nextUser.avatarFrame &&
          prev.avatarUrl === nextUser.avatarUrl &&
          prev.realAppLink === nextUser.realAppLink &&
          prev.realAppLinkApproved === nextUser.realAppLinkApproved &&
          prev.activeSessionId === nextUser.activeSessionId &&
          prev.lastEditedAt === nextUser.lastEditedAt &&
          prev.isActive === nextUser.isActive
        ) {
          return prev;
        }
        return nextUser;
      });
    };

    // 1. Initial background sync with Firestore
    StorageService.initFirestoreSync().then(() => {
      const user = StorageService.getCurrentUser();
      if (!isSeedUser(user)) {
        safeUpdateCurrentUser(user!);
      }
    });

    const initialUser = StorageService.getCurrentUser();
    if (!isSeedUser(initialUser)) {
      safeUpdateCurrentUser(initialUser!);
    } else if (initialUser) {
      StorageService.setCurrentUser(null, true);
      setCurrentUser(null);
    }

    // 2. Real-time multi-device Firestore synchronization for members
    const unsubscribeFirestore = FirestoreService.subscribeToMembers((cloudMembers) => {
      if (cloudMembers && cloudMembers.length > 0) {
        StorageService.mergeMembersWithCloud(cloudMembers, true);
      }
      StorageService.syncUnsyncedLocalMembersToCloud(cloudMembers).catch(() => {});
      const current = StorageService.getCurrentUser();
      if (current) {
        const found = cloudMembers.find((m) => m.accId.toUpperCase() === current.accId.toUpperCase());
        if (found) {
          const localSessionId = StorageService.getLocalSessionId();
          const localSessTs = StorageService.parseSessionTimestamp(localSessionId);
          const cloudSessTs = StorageService.parseSessionTimestamp(found.activeSessionId);

          // ONLY kick out if another device created a STRICTLY NEWER session (>2s newer) and cloud writes aren't paused
          if (
            found.activeSessionId &&
            localSessionId &&
            found.activeSessionId !== localSessionId &&
            cloudSessTs > localSessTs + 2000 &&
            !FirestoreService.isWriteQuotaPaused()
          ) {
            StorageService.clearSession();
            setCurrentUser(null);
            setDeviceKickoutAlertOpen(true);
            return;
          }

          // Protect newer local session / edits from being overwritten by stale Firestore snapshots
          const localEditTs = current.lastEditedAt ? Date.parse(current.lastEditedAt) || 0 : 0;
          const cloudEditTs = found.lastEditedAt ? Date.parse(found.lastEditedAt) || 0 : 0;
          const keepLocalEdits = localEditTs > cloudEditTs;
          const keepLocalSession = localSessTs >= cloudSessTs && Boolean(localSessionId);

          const mergedUser: Member = {
            ...found,
            ...(keepLocalEdits ? current : {}),
            avatarUrl: (keepLocalEdits ? current.avatarUrl : found.avatarUrl) || current.avatarUrl || found.avatarUrl,
            activeSessionId: keepLocalSession ? localSessionId! : (found.activeSessionId || current.activeSessionId),
            lastLoginAt: keepLocalSession ? (current.lastLoginAt || found.lastLoginAt) : (found.lastLoginAt || current.lastLoginAt),
          };

          StorageService.setCurrentUser(mergedUser, true);
          safeUpdateCurrentUser(mergedUser);
        }
      }
      // Also sync referral sponsor from URL if present
      const urlSponsorId =
        typeof window !== 'undefined'
          ? new URLSearchParams(window.location.search).get('sponsor') || new URLSearchParams(window.location.search).get('ref')
          : null;
      if (urlSponsorId) {
        const sponsorFound = cloudMembers.find((m) => m.accId.toUpperCase() === urlSponsorId.trim().toUpperCase());
        if (sponsorFound) {
          setReferralSponsor(sponsorFound);
        }
      }
    });

    // 3. Real-time multi-device Firestore synchronization for site config
    const unsubscribeConfig = FirestoreService.subscribeToSiteConfig((cloudCfg) => {
      if (cloudCfg && StorageService.applyCloudSiteConfigIfNewer(cloudCfg)) {
        setSiteConfig(StorageService.getSiteConfig());
      }
    });

    // 4. Tab-level synchronization
    const unsubscribeSync = subscribeToSync(() => {
      const refreshedUser = StorageService.getCurrentUser();
      if (!isSeedUser(refreshedUser)) {
        const localSessionId = StorageService.getLocalSessionId();
        const localSessTs = StorageService.parseSessionTimestamp(localSessionId);
        const refreshedSessTs = StorageService.parseSessionTimestamp(refreshedUser!.activeSessionId);
        if (
          refreshedUser!.activeSessionId &&
          localSessionId &&
          refreshedUser!.activeSessionId !== localSessionId &&
          refreshedSessTs > localSessTs + 2000
        ) {
          StorageService.clearSession();
          setCurrentUser(null);
          setDeviceKickoutAlertOpen(true);
          return;
        }
        safeUpdateCurrentUser(refreshedUser!);
      } else {
        setCurrentUser(null);
      }
      setSiteConfig(StorageService.getSiteConfig());
    });

    return () => {
      unsubscribeFirestore();
      unsubscribeConfig();
      unsubscribeSync();
    };
  }, []);

  // Scroll to top helper to bring user directly to the opened section/window right below header
  const scrollToTopSection = (smooth: boolean = false) => {
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, left: 0, behavior: smooth ? 'smooth' : 'instant' });
    }
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
    const root = document.getElementById('root');
    if (root) root.scrollTop = 0;
  };

  const handleNavigateWithScroll = (windowName: ActiveWindow) => {
    // If user is already logged in, redirect auth forms
    if (currentUser) {
      if (windowName === 'login') {
        setActiveWindow('dashboard');
        scrollToTopSection(false);
        return;
      }
      if (windowName === 'register') {
        setActiveWindow('add-member');
        scrollToTopSection(false);
        return;
      }
    }
    setActiveWindow(windowName);
    scrollToTopSection(false);
  };

  // Automatically scroll to top when returning to home
  useEffect(() => {
    if (activeWindow === 'home') {
      scrollToTopSection();
    }
  }, [activeWindow]);

  const handleLogout = () => {
    weeklyPopupCheckedRef.current.clear();
    explicitLoginAccIdRef.current = null;
    setWeeklyModal({
      open: false,
      currentCycleDay: 1,
      completedDays: 0,
      claimedToday: false,
      profile: null,
    });
    StorageService.setCurrentUser(null);
    setCurrentUser(null);
    handleNavigateWithScroll('home');
  };

  const handleLoginSuccess = (member: Member) => {
    const accKey = member.accId.toUpperCase();
    explicitLoginAccIdRef.current = accKey;
    weeklyPopupCheckedRef.current.delete(`${accKey}:${getLocalDateKey()}`);
    setCurrentUser(member);
    handleNavigateWithScroll('dashboard');
  };

  const handleRegistrationSuccess = (member: Member) => {
    const accKey = member.accId.toUpperCase();
    explicitLoginAccIdRef.current = accKey;
    weeklyPopupCheckedRef.current.delete(`${accKey}:${getLocalDateKey()}`);
    setCurrentUser(member);
    handleNavigateWithScroll('dashboard');
  };

  const executeGamingTarget = (target: {
    type: 'voice' | 'game' | 'ranking' | 'tasks' | 'friends' | 'records';
    gameId?: MultiplayerGameType;
    voiceChannel?: { category: PartyRoomCategory; title: string };
  }) => {
    if (target.type === 'voice') {
      setClubInitialTab('party');
      setClubInitialGame(null);
      setClubInitialVoiceChannel(target.voiceChannel || null);
      handleNavigateWithScroll('club');
    } else if (target.type === 'game') {
      setClubInitialTab('games');
      setClubInitialGame(target.gameId || 'whos_spy');
      setClubInitialVoiceChannel(null);
      handleNavigateWithScroll('club');
    } else if (target.type === 'ranking') {
      setClubInitialTab('growth');
      setClubInitialGame(null);
      setClubInitialVoiceChannel(null);
      handleNavigateWithScroll('club');
    } else if (target.type === 'tasks') {
      setClubInitialTab('entertainment');
      setClubInitialGame(null);
      setClubInitialVoiceChannel(null);
      handleNavigateWithScroll('club');
    } else if (target.type === 'friends') {
      handleNavigateWithScroll('chat');
    } else if (target.type === 'records') {
      setClubInitialTab('growth');
      setClubInitialGame(null);
      setClubInitialVoiceChannel(null);
      handleNavigateWithScroll('club');
    }
  };

  const handleOpenGamingAuth = (
    tab: 'register' | 'login',
    contextLabel?: string,
    pendingTarget?: {
      type: 'voice' | 'game' | 'ranking' | 'tasks' | 'friends' | 'records';
      gameId?: MultiplayerGameType;
      voiceChannel?: { category: PartyRoomCategory; title: string };
    }
  ) => {
    if (currentUser) {
      if (pendingTarget) {
        executeGamingTarget(pendingTarget);
      } else {
        handleNavigateWithScroll('club');
      }
      return;
    }
    setGamingAuthTab(tab);
    setGamingAuthContext(contextLabel);
    setPendingGamingTarget(pendingTarget || null);
    setGamingAuthOpen(true);
  };

  // Dedicated navigation for ID card:
  // Always opens the ID Card portal ('idcard'):
  // - If logged in: shows user's own card
  // - If visited with sponsor: shows sponsor's certified card
  // - If visitor without sponsor: opens IdCardAccessGate with sponsor verification, rejection, and direct company registration
  const handleNavigateToIdCard = () => {
    handleNavigateWithScroll('idcard');
  };

  const activeScreenKey: ScreenKey = (() => {
    if (activeWindow === 'home') {
      return !currentUser && referralSponsor ? 'sponsor' : 'home';
    }
    const allowed: ScreenKey[] = [
      'home',
      'sponsor',
      'dashboard',
      'chat',
      'club',
      'idcard',
      'refer',
      'add-member',
      'calculator',
      'video',
      'moments',
      'profile',
    ];
    return allowed.includes(activeWindow as ScreenKey) ? (activeWindow as ScreenKey) : 'home';
  })();

  return (
    <div className="h-[100dvh] text-slate-800 flex flex-col selection:bg-[#2874f0] selection:text-white font-sans w-full max-w-[100vw] overflow-hidden relative">
      <ScreenBackgroundLayer screenKey={activeScreenKey} currentUser={currentUser} />
      <AppFeedbackHost />
      <OfflineIndicator />
      {/* Top Bar in natural flex flow so content automatically starts right below it on every screen */}
      <Header
        activeWindow={activeWindow}
        setActiveWindow={handleNavigateWithScroll}
        currentUser={currentUser}
        onLogout={handleLogout}
        referralSponsor={referralSponsor}
        onNavigateToIdCard={handleNavigateToIdCard}
        onOpenBgCustomizer={currentUser ? () => setBgCustomizerOpen(true) : undefined}
        onOpenGamingAuth={(tab, ctx) => handleOpenGamingAuth(tab, ctx)}
      />

      {/* Main Single-Screen Auto-Adjusting Viewport Container */}
      <main className="relative z-10 flex-1 min-h-0 max-w-7xl w-full mx-auto px-1.5 sm:px-4 py-1 sm:py-2 flex flex-col overflow-hidden">
        <Suspense fallback={<FastViewLoader />}>
        {/* VIEW: HOME - ACC GAMING INDIA Showcase */}
        {activeWindow === 'home' && (
          <HomeView
            siteConfig={siteConfig}
            onNavigate={(view) => {
              if (view === 'idcard') {
                handleNavigateToIdCard();
              } else {
                handleNavigateWithScroll(view);
              }
            }}
            currentUser={currentUser}
            referralSponsor={referralSponsor}
            onNavigateToIdCard={handleNavigateToIdCard}
            onSelectSponsor={(sp) => setReferralSponsor(sp)}
            onRegisterWithMode={(mode) => {
              if (mode === 'free_gaming' && !currentUser) {
                handleOpenGamingAuth('register', '🎮 फ्री गेमिंग रजिस्ट्रेशन');
                return;
              }
              setRegDefaultMode(mode);
              handleNavigateWithScroll('register');
            }}
            onOpenBgCustomizer={currentUser ? () => setBgCustomizerOpen(true) : undefined}
            onRequireGamingAuth={(ctx, pendingTarget) => {
              handleOpenGamingAuth('register', ctx, pendingTarget);
            }}
            onLaunchGame={(gameId) => {
              setClubInitialTab('games');
              setClubInitialGame(gameId);
              setClubInitialVoiceChannel(null);
              handleNavigateWithScroll('club');
            }}
            onLaunchClubTab={(tab, voiceChannel) => {
              setClubInitialTab(tab);
              setClubInitialGame(null);
              setClubInitialVoiceChannel(voiceChannel || null);
              handleNavigateWithScroll('club');
            }}
          />
        )}

        {/* VIEW: VIDEO TRAINING */}
        {activeWindow === 'video' && (
          <WindowFrame
            title="ACC ट्रेनिंग वीडियो व बिजनेस प्लान (YouTube Full Video)"
            subtitle="Start Young Retire Young • SWIS & TWIS Complete Walkthrough"
            icon={<Video className="w-4 h-4 text-rose-400" />}
            onClose={() => setActiveWindow(currentUser ? 'dashboard' : 'home')}
          >
            <VideoTrainingModal
              onGoToRegister={() => setActiveWindow('register')}
              onGoToContact={() => setActiveWindow('contact')}
              currentUser={currentUser}
              onGoToDashboard={() => setActiveWindow('dashboard')}
            />
          </WindowFrame>
        )}

        {/* VIEW: REGISTRATION FORM (Only for non-logged in visitors) */}
        {activeWindow === 'register' && !currentUser && (
          <WindowFrame
            title="फ्री गेमिंग 🆔 रजिस्ट्रेशन पोर्टल"
            subtitle="🎮 केवल गेमिंग यूज़र के लिए फ्री (₹0) रजिस्ट्रेशन · SWIS/TWIS के लिए accindia.github.io पर जाएं"
            icon={<Gamepad2 className="w-4 h-4 text-amber-400" />}
            onClose={() => {
              setRegDefaultMode('free_gaming');
              setActiveWindow('home');
            }}
          >
            <RegistrationModal
              defaultMode={regDefaultMode}
              initialSponsorId={referralSponsor?.accId || ''}
              onSuccess={(member) => {
                setRegDefaultMode('free_gaming');
                handleRegistrationSuccess(member);
              }}
              onGoToClub={(member) => {
                setRegDefaultMode('free_gaming');
                const accKey = member.accId.toUpperCase();
                explicitLoginAccIdRef.current = accKey;
                weeklyPopupCheckedRef.current.delete(`${accKey}:${getLocalDateKey()}`);
                setCurrentUser(member);
                setClubInitialTab('games');
                handleNavigateWithScroll('club');
              }}
              onCancel={() => {
                setRegDefaultMode('free_gaming');
                setActiveWindow('home');
              }}
              onGoToLogin={() => {
                setRegDefaultMode('free_gaming');
                setActiveWindow('login');
              }}
            />
          </WindowFrame>
        )}

        {/* VIEW: LOGIN (Only for non-logged in visitors) */}
        {activeWindow === 'login' && !currentUser && (
          <WindowFrame
            title="गेमिंग लॉगिन (Login)"
            subtitle="Unique Gaming 🆔, @Username या मोबाइल नंबर से प्रवेश करें"
            icon={<Sparkles className="w-4 h-4 text-amber-400" />}
            onClose={() => setActiveWindow('home')}
          >
            <LoginModal
              onLoginSuccess={handleLoginSuccess}
              onGoToRegister={() => handleOpenGamingAuth('register', '🎮 फ्री गेमिंग रजिस्ट्रेशन')}
              onCancel={() => setActiveWindow('home')}
            />
          </WindowFrame>
        )}

        {/* VIEW: SPONSOR DIRECT MEMBER ENROLLMENT (Exclusive for Logged in Sponsor) */}
        {activeWindow === 'add-member' && currentUser && (
          <WindowFrame
            title={`अपने नीचे नया सदस्य जोड़ें (Sponsor: ${currentUser.accId})`}
            subtitle="डायरेक्ट डाउनलाइन सदस्य रजिस्ट्रेशन • ₹150 रेफरल पेआउट • अनिवार्य पासवर्ड सुरक्षा नियम"
            icon={<UserPlus className="w-4 h-4 text-orange-400" />}
            onClose={() => setActiveWindow('dashboard')}
          >
            <SponsorRegisterMemberModal
              currentUser={currentUser}
              onSuccess={() => {
                // Handled inside modal with digital receipt
              }}
              onClose={() => setActiveWindow('dashboard')}
            />
          </WindowFrame>
        )}

        {/* VIEW: COMMISSION CALCULATOR */}
        {activeWindow === 'calculator' && (
          <WindowFrame
            title="लाइव कमीशन एवं बचत कैलकुलेटर (SWIS 3.30% vs Google Pay / PhonePe)"
            subtitle="कैलकुलेट करें अपनी और परिवार के बिलों पर मासिक व वार्षिक बचत"
            icon={<Calculator className="w-4 h-4 text-emerald-400" />}
            onClose={() => setActiveWindow(currentUser ? 'dashboard' : 'home')}
          >
            <CommissionCalculator
              onGoToRegister={() => setActiveWindow('register')}
              currentUser={currentUser}
              onGoToDashboard={() => setActiveWindow('dashboard')}
            />
          </WindowFrame>
        )}

        {/* VIEW: DIGITAL ID CARD */}
        {activeWindow === 'idcard' && (
          <WindowFrame
            title={
              currentUser
                ? `डिजिटल ACC पहचान पत्र (${currentUser.fullName})`
                : referralSponsor
                ? `स्पॉन्सर डिजिटल पहचान पत्र (${getPrivacySafeDisplay(referralSponsor, true).displayName})`
                : 'ऑफिशियल डिजिटल ACC पहचान पत्र (Live Specimen Preview)'
            }
            subtitle={
              currentUser
                ? `यूनिक 🆔: ${currentUser.accId} • Certified Lifetime Digital Identity`
                : referralSponsor
                ? `स्पॉन्सर 🆔: ${getPrivacySafeDisplay(referralSponsor, true).displayAccId} (${getPrivacySafeDisplay(referralSponsor, true).displayUsername})`
                : 'स्पॉन्सर सत्यापित करें या खुद का डिजिटल 🆔 कार्ड बनाएं'
            }
            icon={<CreditCard className="w-4 h-4 text-cyan-400" />}
            onClose={() => setActiveWindow(currentUser ? 'dashboard' : 'home')}
          >
            {currentUser ? (
              <DigitalIdCard
                member={currentUser}
                onClose={() => setActiveWindow('dashboard')}
                onUpdateMember={(updated) => setCurrentUser(updated)}
              />
            ) : referralSponsor ? (
              (() => {
                const safeSponsor = getPrivacySafeDisplay(referralSponsor, true);
                return (
              <div className="space-y-4">
                {/* Prominent Masked Referral Sponsor Banner */}
                <div className="bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 text-white p-4 sm:p-5 rounded-xl shadow-md border border-amber-400 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full bg-white text-orange-600 flex items-center justify-center font-black text-sm shadow-xs shrink-0 border-2 border-white">
                      ACC
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] uppercase font-black bg-black/25 px-2 py-0.5 rounded text-yellow-200">
                          🌟 आपके रेफरल स्पॉन्सर (Invited By)
                        </span>
                        <span className="text-[10px] bg-emerald-700/80 text-white px-2 py-0.5 rounded font-bold">
                          ✓ अधिकृत सदस्य
                        </span>
                      </div>
                      <h3 className="font-bold text-base sm:text-lg mt-1 text-white">
                        {safeSponsor.displayName} ({safeSponsor.displayAccId})
                      </h3>
                      <p className="text-xs text-amber-100 mt-0.5">
                        यूज़रनेम: {safeSponsor.displayUsername} • निजी जानकारी प्राइवेसी नियम से सुरक्षित है।
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setActiveWindow('register')}
                    className="w-full sm:w-auto px-6 py-3 bg-white hover:bg-slate-100 text-[#fb641b] font-black text-xs sm:text-sm rounded-sm shadow-md flex items-center justify-center gap-2 transition shrink-0 group"
                  >
                    <Sparkles className="w-4 h-4 text-amber-500 group-hover:scale-110 transition-transform" />
                    <span>इनके साथ ₹{siteConfig.activationFee || 249} में रजिस्ट्रेशन करें</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <DigitalIdCard
                  member={referralSponsor}
                  isSponsorCard={true}
                  onClose={() => setActiveWindow('home')}
                />
              </div>
                );
              })()
            ) : (
              <IdCardAccessGate
                onGoToLogin={() => handleNavigateWithScroll('login')}
                onGoToRegister={() => handleNavigateWithScroll('register')}
                onSelectSponsor={(sponsor) => setReferralSponsor(sponsor)}
              />
            )}
          </WindowFrame>
        )}

        {/* VIEW: REFER & EARN (TWIS Referral & Promotion Kit Hub) */}
        {activeWindow === 'refer' && (
          <WindowFrame
            title={currentUser ? `रेफर & कमाएं हब (${currentUser.fullName})` : 'रेफर & कमाएं हब (TWIS Refer & Earn)'}
            subtitle="प्रति रेफरल ₹150 तुरंत पेआउट बैंक/UPI में • लाइफटाइम 3.30% रिचार्ज कमीशन • प्रचार किट व स्टेटस"
            icon={<Users className="w-4 h-4 text-orange-500" />}
            onClose={() => handleNavigateWithScroll(currentUser ? 'dashboard' : 'home')}
          >
            {currentUser ? (
              <ReferAndEarnModal
                currentUser={currentUser}
                onClose={() => handleNavigateWithScroll(currentUser ? 'dashboard' : 'home')}
                onGoToPromotions={() => handleNavigateWithScroll('promotions')}
                onGoToIdCard={() => handleNavigateWithScroll('idcard')}
                onGoToAddMember={() => handleNavigateWithScroll('add-member')}
              />
            ) : (
              <StudentPortalGate
                onLoginSuccess={handleLoginSuccess}
                onGoToRegister={() => handleNavigateWithScroll('register')}
                onCancel={() => handleNavigateWithScroll('home')}
              />
            )}
          </WindowFrame>
        )}

        {/* VIEW: USER DASHBOARD (Direct Digital Command Center for Logged-In Members) */}
        {currentUser && activeWindow === 'dashboard' && (
          <UserDashboard
            currentUser={currentUser}
            onUpdateUser={(updated) => setCurrentUser(updated)}
            onNavigateToPromotions={() => setActiveWindow('promotions')}
            onNavigateToChat={() => handleNavigateWithScroll('chat')}
            onNavigateToClub={() => handleNavigateWithScroll('club')}
            onNavigateToAddMember={() => handleNavigateWithScroll('add-member')}
            onOpenBgCustomizer={() => setBgCustomizerOpen(true)}
          />
        )}

        {/* VIEW: MOMENTS SOCIAL FEED */}
        {currentUser && activeWindow === 'moments' && (
          <WindowFrame
            title="ACC मोमेंट्स व कम्युनिटी पोस्ट्स (Facebook Style)"
            subtitle="अपनी उपलब्धियां, फोटो व विचार साझा करें · सभी डिवाइस पर लाइव सिंक"
            icon={<Sparkles className="w-4 h-4 text-amber-400" />}
            onClose={() => setActiveWindow('dashboard')}
          >
            <MomentsFeed currentUser={currentUser} />
          </WindowFrame>
        )}

        {/* VIEW: VISITOR STUDENT PORTAL GATE (For Non-Logged-in Users) */}
        {!currentUser && activeWindow === 'dashboard' && (
          <WindowFrame
            title="विद्यार्थी सदस्य पोर्टल (Student Portal)"
            subtitle="अपने विद्यार्थी 🆔 या मोबाइल नंबर से लॉगिन करें अथवा नया ₹249 रजिस्ट्रेशन करें"
            icon={<LayoutDashboard className="w-4 h-4 text-indigo-400" />}
            onClose={() => setActiveWindow('home')}
          >
            <StudentPortalGate
              onLoginSuccess={handleLoginSuccess}
              onGoToRegister={() => setActiveWindow('register')}
              onCancel={() => setActiveWindow('home')}
            />
          </WindowFrame>
        )}

        {/* VIEW: ACC CHAT & HELP (Complete Facebook-like Social System) */}
        {activeWindow === 'chat' && (
          currentUser ? (
            <div className="fixed inset-0 z-[60] bg-slate-950 overflow-hidden animate-fadeIn">
              <AccChatAndHelpHub
                currentUser={currentUser}
                onClose={() => handleNavigateWithScroll('dashboard')}
                onNavigateToDashboard={() => handleNavigateWithScroll('dashboard')}
              />
            </div>
          ) : (
            <WindowFrame
              title="ACC MEMBER CHAT (कम्युनिटी सोशल व संवाद केंद्र)"
              subtitle="स्पॉन्सर चैट, कम्युनिटी ग्रुप्स, फोटो/वीडियो शेयरिंग एवं मित्र नेटवर्क"
              icon={<MessageCircle className="w-4 h-4 text-amber-400" />}
              onClose={() => handleNavigateWithScroll('home')}
            >
              <div className="py-12 px-4 max-w-md mx-auto text-center space-y-4">
                <div className="w-16 h-16 rounded-full bg-amber-500/20 text-amber-400 flex items-center justify-center text-3xl mx-auto shadow-inner">
                  💬
                </div>
                <h3 className="text-lg font-black text-slate-900">
                  ACC MEMBER CHAT में प्रवेश करें
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  स्पॉन्सर से 1-क्लिक सीधी बातचीत, कम्युनिटी ग्रुप्स और अपने साथियों के साथ फोटो, वीडियो व लिंक शेयर करने के लिए कृपया अपने ACC खाते से लॉगिन करें।
                </p>
                <div className="pt-2 flex gap-3">
                  <button
                    onClick={() => handleNavigateWithScroll('login')}
                    className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-indigo-700 text-white font-bold text-xs shadow-md hover:brightness-110"
                  >
                    सदस्य लॉगिन करें
                  </button>
                  <button
                    onClick={() => handleNavigateWithScroll('register')}
                    className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black text-xs shadow-md hover:brightness-110"
                  >
                    रजिस्ट्रेशन (₹249)
                  </button>
                </div>
              </div>
            </WindowFrame>
          )
        )}

        {/* VIEW: PARTY CLUB, VOICE ROOM, MULTIPLAYER GAMES, ENTERTAINMENT & PLAYER GROWTH */}
        {activeWindow === 'club' && (
          <WindowFrame
            title="लाइव वॉइस रूम व मल्टीप्लेयर गेम्स हब"
            subtitle="लाइव वॉइस रूम (WebRTC) · 9+ पार्टी गेम्स · डेली स्पिन & म्यूज़िक · प्लेयर रैंकिंग"
            icon={<Gamepad2 className="w-4 h-4 text-yellow-300" />}
            onClose={() => handleNavigateWithScroll(currentUser ? 'dashboard' : 'home')}
          >
            <PartyClubAndGamesHub
              currentUser={currentUser}
              initialTab={clubInitialTab}
              initialGame={clubInitialGame}
              initialVoiceChannel={clubInitialVoiceChannel}
              onGoToLogin={() => handleOpenGamingAuth('login', '🔑 गेमिंग लॉगिन')}
              onGoToRegister={() => handleOpenGamingAuth('register', '🎮 फ्री गेमिंग रजिस्ट्रेशन')}
              onOpenProfile={() => handleNavigateWithScroll('dashboard')}
            />
          </WindowFrame>
        )}

        {/* VIEW: ADMIN PANEL */}
        {activeWindow === 'admin' && (
          <WindowFrame
            title="केंद्रीय एडमिन पैनल (Root Admin Management)"
            subtitle="यूजर रजिस्ट्रेशन रिकॉर्ड, 🆔 एक्टिवेशन सत्यापन एवं निकासी प्रबंधन"
            icon={<ShieldCheck className="w-4 h-4 text-red-400" />}
            onClose={() => setActiveWindow(currentUser ? 'dashboard' : 'home')}
          >
            <AdminPanel
              onRefresh={() => {
                const cur = StorageService.getCurrentUser();
                if (cur) setCurrentUser(cur);
              }}
              onNavigate={handleNavigateWithScroll}
            />
          </WindowFrame>
        )}

        {/* VIEW: PROMOTIONAL POSTERS & VISITING CARDS (ACC Poster & Branding Hub) */}
        {activeWindow === 'promotions' && (
          <WindowFrame
            title="प्रचार किट, विजिटिंग कार्ड व सोशल मीडिया पोस्टर्स (Branding & Promotion Hub)"
            subtitle="ACC पोस्टर स्टाइल में अपने नाम व स्पॉन्सर 🆔 का आधिकारिक विजिटिंग कार्ड और पोस्टर बनाएं"
            icon={<Megaphone className="w-4 h-4 text-amber-500" />}
            onClose={() => setActiveWindow(currentUser ? 'dashboard' : 'home')}
          >
            <PromotionBrandingHub
              currentUser={currentUser}
              referralSponsor={referralSponsor}
              onGoToRegister={() => setActiveWindow('register')}
              onGoToIdCard={handleNavigateToIdCard}
            />
          </WindowFrame>
        )}

        {/* VIEW: USER GUIDELINES HUB (New, Pending, Verified & Helpdesk Guide) */}
        {activeWindow === 'guidelines' && (
          <WindowFrame
            title="विद्यार्थी उपयोगकर्ता मार्गदर्शन केंद्र (User Guidelines & Help Center)"
            subtitle="नए सदस्य, पेंडिंग वेरिफिकेशन, एक्टिव मेंबर्स एवं सपोर्ट हेल्पडेस्क की सम्पूर्ण गाइड"
            icon={<BookOpen className="w-4 h-4 text-emerald-400" />}
            onClose={() => setActiveWindow(currentUser ? 'dashboard' : 'home')}
          >
            <UserGuidelines
              currentUser={currentUser}
              onGoToRegister={() => handleNavigateWithScroll('register')}
              onGoToLogin={() => handleNavigateWithScroll('login')}
              onGoToDashboard={() => handleNavigateWithScroll('dashboard')}
              onGoToCalculator={() => handleNavigateWithScroll('calculator')}
            />
          </WindowFrame>
        )}

        {/* VIEW: LEGAL PAGES (About, Services, Privacy, Disclaimer, Terms, Contact, FAQ) */}
        {(activeWindow === 'about' ||
          activeWindow === 'services' ||
          activeWindow === 'privacy' ||
          activeWindow === 'disclaimer' ||
          activeWindow === 'terms' ||
          activeWindow === 'contact' ||
          activeWindow === 'faq') && (
          <WindowFrame
            key={activeWindow}
            title={
              activeWindow === 'faq'
                ? 'सामान्य प्रश्न (Frequently Asked Questions - FAQ)'
                : activeWindow === 'about'
                ? 'हमारे बारे में (About Achievers Club Community)'
                : activeWindow === 'services'
                ? 'उत्पाद या सेवाएं (Products & Services - ₹249 One-Time)'
                : activeWindow === 'terms'
                ? 'नियम एवं शर्तें (Terms & Conditions)'
                : activeWindow === 'privacy'
                ? 'गोपनीयता नीति (Privacy Policy - 100% Data Protection)'
                : activeWindow === 'disclaimer'
                ? 'कानूनी अस्वीकरण (Legal Disclaimer & Transparency)'
                : 'सपोर्ट हेल्पडेस्क एवं संपर्क (Contact Us & Support)'
            }
            subtitle={
              activeWindow === 'faq'
                ? 'SWIS 3.30% रिचार्ज कमीशन, TWIS ₹150 रेफरल बोनस, रजिस्ट्रेशन व त्वरित पेआउट संबंधित सवाल'
                : activeWindow === 'about'
                ? 'ACC कम्युनिटी विजन, मिशन और युवाओं के लिए जीरो-इन्वेस्टमेंट मॉडल'
                : activeWindow === 'services'
                ? 'SWIS 3.30% रिचार्ज कमीशन, TWIS ₹150 रेफरल प्रोग्राम एवं डिजिटल ID कार्ड विवरण'
                : activeWindow === 'terms'
                ? 'सदस्यता दिशानिर्देश, 3.30% रिचार्ज कमीशन व ₹150 रेफरल नियम'
                : activeWindow === 'privacy'
                ? 'उपयोगकर्ता डेटा सुरक्षा, एन्क्रिप्शन और प्राइवेसी नीतियां'
                : activeWindow === 'disclaimer'
                ? 'पारदर्शिता, स्पष्टीकरण और कानूनी अनुपालन विवरण'
                : '24x7 सहायता, व्हाट्सएप सपोर्ट और अधिकृत कार्यालय पता'
            }
            icon={
              activeWindow === 'faq' ? (
                <HelpCircle className="w-4 h-4 text-yellow-400" />
              ) : activeWindow === 'about' ? (
                <Building2 className="w-4 h-4 text-amber-400" />
              ) : activeWindow === 'services' ? (
                <Zap className="w-4 h-4 text-emerald-400" />
              ) : activeWindow === 'terms' ? (
                <FileCheck className="w-4 h-4 text-emerald-400" />
              ) : activeWindow === 'privacy' ? (
                <ShieldAlert className="w-4 h-4 text-cyan-400" />
              ) : activeWindow === 'disclaimer' ? (
                <HelpCircle className="w-4 h-4 text-rose-400" />
              ) : (
                <Phone className="w-4 h-4 text-blue-400" />
              )
            }
            onClose={() => handleNavigateWithScroll(currentUser ? 'dashboard' : 'home')}
          >
            <LegalPages
              key={activeWindow}
              initialTab={activeWindow}
              onGoToRegister={() => handleNavigateWithScroll('register')}
              onTabChange={(newTab) => {
                if (newTab !== 'description') {
                  setActiveWindow(newTab as ActiveWindow);
                }
              }}
            />
          </WindowFrame>
        )}
        </Suspense>
      </main>

      {/* Permanently Locked Bottom Action Dock with Distinct Dynamic Options */}
      <LockedFooterBar
        currentUser={currentUser}
        referralSponsor={referralSponsor}
        siteConfig={siteConfig}
        activeWindow={activeWindow}
        setActiveWindow={handleNavigateWithScroll}
        onOpenGamingAuth={(tab, ctx) => handleOpenGamingAuth(tab, ctx)}
      />

      {/* GAMING-ONLY REGISTRATION / LOGIN POPUP (Directs SWIS/TWIS to accindia.github.io) */}
      <GamingJoinModal
        isOpen={gamingAuthOpen}
        initialTab={gamingAuthTab}
        contextLabel={gamingAuthContext}
        initialSponsorId={referralSponsor?.accId || ''}
        onClose={() => {
          setGamingAuthOpen(false);
          setPendingGamingTarget(null);
        }}
        onAuthSuccess={(member) => {
          const accKey = member.accId.toUpperCase();
          explicitLoginAccIdRef.current = accKey;
          weeklyPopupCheckedRef.current.delete(`${accKey}:${getLocalDateKey()}`);
          setCurrentUser(member);
          setGamingAuthOpen(false);
          if (pendingGamingTarget) {
            const t = pendingGamingTarget;
            setPendingGamingTarget(null);
            executeGamingTarget(t);
          } else {
            setClubInitialTab('games');
            handleNavigateWithScroll('club');
          }
        }}
      />

      <Suspense fallback={null}>
        {/* ONCE-PER-DAY WEEKLY REWARDS CLAIM POPUP */}
        {currentUser && weeklyModal.open && (
          <WeeklyRewardsModal
            isOpen={weeklyModal.open}
            currentUser={currentUser}
            playerProfile={weeklyModal.profile}
            currentCycleDay={weeklyModal.currentCycleDay}
            completedDays={weeklyModal.completedDays}
            claimedToday={weeklyModal.claimedToday}
            onClose={() => {
              const todayKey = getLocalDateKey();
              explicitLoginAccIdRef.current = null;
              weeklyPopupCheckedRef.current.add(`${currentUser.accId.toUpperCase()}:${todayKey}`);
              setWeeklyModal((prev) => ({ ...prev, open: false }));
              ClubService.dismissWeeklyPopupToday(currentUser.accId).catch(() => {});
              persistWeeklyPopupToday(currentUser, todayKey);
            }}
            onClaimSuccess={(updatedProfile, coinsAwarded) => {
              const todayKey = getLocalDateKey();
              explicitLoginAccIdRef.current = null;
              weeklyPopupCheckedRef.current.add(`${currentUser.accId.toUpperCase()}:${todayKey}`);
              setWeeklyModal((prev) => ({
                ...prev,
                open: false,
                profile: updatedProfile,
                claimedToday: true,
                completedDays: prev.currentCycleDay,
              }));
              persistWeeklyPopupToday(currentUser, todayKey);

              if (coinsAwarded > 0) {
                showToast(
                  `🎉 +${coinsAwarded} Coins आपके प्रोफाइल में Credit हो गए! गेमिंग पेज खुल रहा है...`,
                  'success',
                  3600
                );
              } else {
                showToast('आज का Weekly Reward पहले ही Claim हो चुका है! गेमिंग पेज खुल रहा है...', 'info', 2800);
              }

              setClubInitialTab('games');
              setClubInitialGame(null);
              setClubInitialVoiceChannel(null);
              handleNavigateWithScroll('club');
            }}
          />
        )}

        {/* CROSS-DEVICE SCREEN BACKGROUND & LIVE THEME CUSTOMIZER MODAL */}
        {bgCustomizerOpen && currentUser && (
          <BackgroundCustomizerModal
            isOpen={bgCustomizerOpen}
            currentUser={currentUser}
            activeScreen={activeScreenKey}
            onClose={() => setBgCustomizerOpen(false)}
            onUpdateUser={(updatedMember) => setCurrentUser(updatedMember)}
          />
        )}

        {/* MANDATORY PASSWORD UPDATE MODAL (When registered by sponsor) */}
        {currentUser && currentUser.mustUpdatePassword && (
          <MandatoryPasswordUpdateModal
            currentUser={currentUser}
            onPasswordUpdated={(updatedMember) => {
              setCurrentUser(updatedMember);
            }}
          />
        )}

        {/* MULTI-DEVICE SECURITY KICKOUT ALERT MODAL */}
        {deviceKickoutAlertOpen && (
          <DeviceKickoutAlertModal
            isOpen={deviceKickoutAlertOpen}
            onClose={() => setDeviceKickoutAlertOpen(false)}
            onGoToResetPassword={() => {
              setDeviceKickoutAlertOpen(false);
              setShowForgotCredentialsModal(true);
            }}
          />
        )}

        {/* FORGOT CREDENTIALS / PASSWORD RESET MODAL */}
        {showForgotCredentialsModal && (
          <ForgotCredentialsModal
            onClose={() => setShowForgotCredentialsModal(false)}
            onSuccessLogin={(member) => {
              setShowForgotCredentialsModal(false);
              handleLoginSuccess(member);
            }}
          />
        )}
      </Suspense>
    </div>
  );
}
