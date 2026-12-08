import React, { useState, useEffect, Suspense, lazy } from 'react';
import { createPortal } from 'react-dom';
import {
  Clock,
  Sparkles,
  ShieldCheck,
  Video,
  CreditCard,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  X,
  Phone,
  Calculator,
  Award,
  Zap,
  MessageCircle,
  Megaphone,
  HelpCircle,
  BookOpen,
  Send,
  Mail,
  ChevronDown,
  MoreHorizontal,
  Users,
  Bell,
  Sunrise,
  Sun,
  Sunset,
  Moon,
  UserPlus,
  Gamepad2,
  Palette,
} from 'lucide-react';
import { ActiveWindow, Member, SiteConfig, PrivateMessage } from '../types';
import { StorageService, subscribeToSync } from '../services/storage';
import { FirestoreService } from '../services/firestore';
import { AccLogo } from '../assets/logo';
import { detectCurrentGreetingPeriod, GREETING_DETAILS, GreetingPeriod } from './WelcomeWindow';
import { PWAInstallButton, NotificationControlPill } from './PWAControls';
import { dispatchBrowserNotification } from '../hooks/useBrowserNotifications';

const WelcomeWindow = lazy(() => import('./WelcomeWindow').then((m) => ({ default: m.WelcomeWindow })));
const PrivateChatBox = lazy(() => import('./PrivateChatBox').then((m) => ({ default: m.PrivateChatBox })));
const SampurnPanchangModal = lazy(() => import('./SampurnPanchangModal').then((m) => ({ default: m.SampurnPanchangModal })));

const HeaderClockText: React.FC = React.memo(() => {
  const [timeStr, setTimeStr] = useState<string>(() =>
    new Date().toLocaleTimeString('en-IN', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
    })
  );

  useEffect(() => {
    const id = setInterval(() => {
      setTimeStr(
        new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
          hour12: true,
        })
      );
    }, 1000);
    return () => clearInterval(id);
  }, []);

  return <span className="hidden md:inline font-mono-acc text-white tabular-nums">{timeStr}</span>;
});

const MobileMenuClockStrip: React.FC = React.memo(() => {
  const [now, setNow] = useState<Date>(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  const currentTime = now.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });
  const currentDate = now.toLocaleDateString('hi-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  return (
    <div className="bg-slate-50 px-2.5 py-2 rounded-xl border border-gray-200 flex items-center gap-1.5 text-[11px] min-w-0">
      <Clock className="w-3.5 h-3.5 text-[#2874f0] shrink-0" />
      <div className="min-w-0 leading-tight">
        <span className="font-mono-acc font-bold text-slate-800 block truncate tabular-nums">{currentTime}</span>
        <span className="text-[9.5px] text-slate-500 block truncate">{currentDate}</span>
      </div>
    </div>
  );
});

interface HeaderProps {
  activeWindow: ActiveWindow;
  setActiveWindow: (w: ActiveWindow) => void;
  currentUser: Member | null;
  onLogout: () => void;
  referralSponsor?: Member | null;
  onNavigateToIdCard?: () => void;
  onOpenBgCustomizer?: () => void;
  onOpenGamingAuth?: (tab: 'register' | 'login', contextLabel?: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeWindow,
  setActiveWindow,
  currentUser,
  onLogout,
  referralSponsor,
  onNavigateToIdCard,
  onOpenBgCustomizer,
  onOpenGamingAuth,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(() => StorageService.getSiteConfig());
  const [featureIndex, setFeatureIndex] = useState(0);

  // Welcome Window & Notifications Drawer & Live Chat Popups
  const [showWelcomeModal, setShowWelcomeModal] = useState<boolean>(false);
  const [showNotificationDrawer, setShowNotificationDrawer] = useState<boolean>(false);
  const [showAdminChatModal, setShowAdminChatModal] = useState<boolean>(false);
  const [showPanchangModal, setShowPanchangModal] = useState<boolean>(false);
  const [unreadChatCount, setUnreadChatCount] = useState<number>(0);
  const [currentGreetingPeriod, setCurrentGreetingPeriod] = useState<GreetingPeriod>(() => detectCurrentGreetingPeriod());
  const [headerMessages, setHeaderMessages] = useState<PrivateMessage[]>([]);

  // Pinned rock-solid locked header ref for exact height calculation
  const headerRef = React.useRef<HTMLElement>(null);

  useEffect(() => {
    const updateHeaderHeight = () => {
      if (headerRef.current) {
        // Calculate the height of the fixed navigation header
        const h = headerRef.current.offsetHeight;
        if (h > 0) {
          document.documentElement.style.setProperty('--acc-header-height', `${h}px`);
        }
      }
    };

    updateHeaderHeight();

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && headerRef.current) {
      ro = new ResizeObserver(() => {
        updateHeaderHeight();
      });
      ro.observe(headerRef.current);
    }

    window.addEventListener('resize', updateHeaderHeight);
    return () => {
      if (ro) ro.disconnect();
      window.removeEventListener('resize', updateHeaderHeight);
    };
  }, []);

  useEffect(() => {
    if (!currentUser && showNotificationDrawer) {
      setShowNotificationDrawer(false);
    }
  }, [currentUser, showNotificationDrawer]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (moreMenuOpen) setMoreMenuOpen(false);
      if (mobileMenuOpen) setMobileMenuOpen(false);
      if (showNotificationDrawer) setShowNotificationDrawer(false);
      if (showAdminChatModal) setShowAdminChatModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [moreMenuOpen, mobileMenuOpen, showNotificationDrawer, showAdminChatModal]);

  // Standout Platform Features & Highlights (ACC GAMING INDIA)
  const websiteFeatures = [
    {
      badge: 'खासियत 1',
      tag: 'HD Live Audio Stage',
      title: '🎙️ लाइव वॉइस रूम्स',
      desc: 'दोस्तों के साथ लाइव माइक, अंताक्षरी और पार्टी चैट स्टेज',
      color: 'bg-violet-600',
    },
    {
      badge: 'खासियत 2',
      tag: '9+ Party Games',
      title: "🕵️ Who's the Spy & Ludo",
      desc: 'Space Werewolf, Oh My Card, Bingo, Mic Grab, Crazy Alpaca & Jackaroo',
      color: 'bg-blue-600',
    },
    {
      badge: 'खासियत 3',
      tag: '₹0 Free Gaming ID',
      title: '🎮 फ्री गेमिंग रजिस्ट्रेशन',
      desc: '0 Coins से शुरुआत · रोज़ Weekly Rewards Claim करें',
      color: 'bg-emerald-600',
    },
    {
      badge: 'खासियत 4',
      tag: 'accindia.github.io',
      title: '💼 SWIS / TWIS अर्निंग पोर्टल',
      desc: 'SWIS (3.30% बचत) व TWIS (₹150 रेफरल) के लिए असली प्लेटफॉर्म पर जाएं',
      color: 'bg-amber-600',
    },
  ];

  useEffect(() => {
    const timer = setInterval(() => {
      setFeatureIndex((prev) => (prev + 1) % websiteFeatures.length);
    }, 5000);
    return () => clearInterval(timer);
  }, [websiteFeatures.length]);

  useEffect(() => {
    // Sync site config
    const unsubscribeSync = subscribeToSync(() => {
      setSiteConfig(StorageService.getSiteConfig());
    });
    const unsubscribeFirestore = FirestoreService.subscribeToSiteConfig((cloudConfig) => {
      if (cloudConfig && StorageService.applyCloudSiteConfigIfNewer(cloudConfig)) {
        setSiteConfig(StorageService.getSiteConfig());
      }
    });

    const interval = setInterval(() => {
      setCurrentGreetingPeriod(detectCurrentGreetingPeriod());
    }, 60000);

    return () => {
      clearInterval(interval);
      unsubscribeSync();
      unsubscribeFirestore();
    };
  }, []);

  const seenMessageIdsRef = React.useRef<Set<string> | null>(null);
  const lastTrackedAccIdRef = React.useRef<string | undefined>(undefined);

  // Live Unread Message Count Synchronization + Real-Time Browser Push Alert on New Incoming Messages
  useEffect(() => {
    const curAcc = currentUser?.accId;
    if (lastTrackedAccIdRef.current !== curAcc) {
      seenMessageIdsRef.current = null;
      lastTrackedAccIdRef.current = curAcc;
    }

    const notifyNewMessages = (msgs: PrivateMessage[]) => {
      const incomingUnread = msgs.filter(
        (m) => !m.isRead && m.senderAccId !== curAcc
      );
      if (seenMessageIdsRef.current === null) {
        seenMessageIdsRef.current = new Set(msgs.map((m) => m.id));
        return;
      }
      const brandNew = incomingUnread.filter((m) => !seenMessageIdsRef.current!.has(m.id));
      for (const m of msgs) {
        seenMessageIdsRef.current.add(m.id);
      }
      if (brandNew.length > 0) {
        const latest = brandNew[brandNew.length - 1];
        dispatchBrowserNotification(
          `ACC · ${latest.senderName || 'नया संदेश'}`,
          (latest.text || 'आपको नया संदेश प्राप्त हुआ है').slice(0, 120),
          `acc-msg-${latest.id}`
        );
      }
    };

    const updateUnread = () => {
      if (currentUser?.accId) {
        const count = StorageService.getUserUnreadMessageCount(currentUser.accId);
        setUnreadChatCount(count);
        const msgs = StorageService.getPrivateMessages(currentUser.accId);
        setHeaderMessages(msgs);
        notifyNewMessages(msgs);
      } else {
        const allMsgs = StorageService.getPrivateMessages();
        const broadcastMsgs = allMsgs.filter((m) => m.chatType === 'admin' || m.senderRole === 'admin');
        setHeaderMessages(broadcastMsgs);
        setUnreadChatCount(broadcastMsgs.filter((m) => !m.isRead).length);
        notifyNewMessages(broadcastMsgs);
      }
    };
    updateUnread();
    const unsub = subscribeToSync(updateUnread);
    return () => unsub();
  }, [currentUser?.accId]);

  const handleNavClick = (id: ActiveWindow) => {
    if (!currentUser && id === 'club') {
      if (onOpenGamingAuth) {
        onOpenGamingAuth('register', '🎙️ लाइव वॉइस रूम & गेम्स');
        return;
      }
    }
    if (!currentUser && id === 'register' && onOpenGamingAuth) {
      onOpenGamingAuth('register', '🎮 फ्री गेमिंग रजिस्ट्रेशन');
      return;
    }
    if (!currentUser && id === 'login' && onOpenGamingAuth) {
      onOpenGamingAuth('login', '🔑 गेमिंग यूज़र लॉगिन');
      return;
    }
    if (currentUser && id === 'login') {
      setActiveWindow('dashboard');
      return;
    }
    if (id === 'idcard') {
      if (onNavigateToIdCard) {
        onNavigateToIdCard();
      } else {
        setActiveWindow('idcard');
      }
    } else {
      setActiveWindow(id);
    }
  };

  const primaryNavItems = currentUser
    ? [
        {
          id: 'home' as ActiveWindow,
          label: 'गेम्स होम',
          icon: <Gamepad2 className="w-3.5 h-3.5" />,
          colorClass: 'from-violet-600 to-fuchsia-600 text-white',
        },
        {
          id: 'dashboard' as ActiveWindow,
          label: 'डैशबोर्ड',
          icon: <LayoutDashboard className="w-3.5 h-3.5" />,
          colorClass: 'from-[#2874f0] to-blue-700 text-white',
        },
        {
          id: 'club' as ActiveWindow,
          label: 'वॉइस & गेम्स',
          icon: <Sparkles className="w-3.5 h-3.5" />,
          colorClass: 'from-fuchsia-600 to-purple-700 text-white',
        },
      ]
    : [
        {
          id: 'home' as ActiveWindow,
          label: 'होम (गेम्स)',
          icon: <Gamepad2 className="w-3.5 h-3.5" />,
          colorClass: 'from-violet-600 to-fuchsia-600 text-white',
        },
        {
          id: 'club' as ActiveWindow,
          label: 'वॉइस रूम',
          icon: <Sparkles className="w-3.5 h-3.5" />,
          colorClass: 'from-fuchsia-600 to-pink-600 text-white',
        },
        {
          id: 'register' as ActiveWindow,
          label: 'फ्री जॉइन (₹0)',
          icon: <UserPlus className="w-3.5 h-3.5" />,
          colorClass: 'from-emerald-500 to-teal-600 text-white',
        },
      ];

  const moreNavItems = [
    ...(currentUser
      ? [
          {
            id: 'add-member' as ActiveWindow,
            label: 'नया सदस्य जोड़ें',
            desc: 'अपनी ID से नया मेंबर जोड़ें व ₹150 पाएं',
            icon: <UserPlus className="w-3.5 h-3.5" />,
            colorClass: 'from-orange-500 to-amber-600 text-white',
          },
          {
            id: 'refer' as ActiveWindow,
            label: 'रेफर & कमाएं',
            desc: 'प्रति रेफरल ₹150 तुरंत पेआउट व लिंक',
            icon: <Users className="w-3.5 h-3.5" />,
            colorClass: 'from-emerald-500 to-teal-700 text-white',
          },
          {
            id: 'idcard' as ActiveWindow,
            label: 'डिजिटल ID कार्ड',
            desc: 'आपका प्रमाणित डिजिटल पहचान पत्र',
            icon: <CreditCard className="w-3.5 h-3.5" />,
            colorClass: 'from-cyan-500 to-blue-600 text-white',
          },
        ]
      : [
          {
            id: 'login' as ActiveWindow,
            label: 'गेमिंग लॉगिन',
            desc: 'ACC GAMING INDIA अकाउंट लॉगिन',
            icon: <LogIn className="w-3.5 h-3.5" />,
            colorClass: 'from-indigo-600 to-blue-700 text-white',
          },
          {
            id: 'dashboard' as ActiveWindow,
            label: 'डैशबोर्ड',
            desc: 'प्लेयर वॉलेट व प्रोफाइल पैनल',
            icon: <LayoutDashboard className="w-3.5 h-3.5" />,
            colorClass: 'from-[#2874f0] to-blue-700 text-white',
          },
          {
            id: 'idcard' as ActiveWindow,
            label: 'डिजिटल ID कार्ड',
            desc: 'स्पॉन्सर कार्ड व वेरिफिकेशन',
            icon: <CreditCard className="w-3.5 h-3.5" />,
            colorClass: 'from-cyan-500 to-blue-600 text-white',
          },
          {
            id: 'refer' as ActiveWindow,
            label: 'रेफर & कमाएं',
            desc: 'SWIS/TWIS के लिए accindia.github.io',
            icon: <Users className="w-3.5 h-3.5" />,
            colorClass: 'from-orange-500 to-amber-600 text-white',
          },
        ]),
    {
      id: 'video' as ActiveWindow,
      label: 'ट्रेनिंग वीडियो',
      desc: 'YouTube ट्रेनिंग व बिजनेस प्लान',
      icon: <Video className="w-3.5 h-3.5" />,
      colorClass: 'from-rose-500 to-rose-700 text-white',
    },
    {
      id: 'calculator' as ActiveWindow,
      label: 'कैलकुलेटर',
      desc: 'SWIS 3.30% बचत व कमीशन कैलकुलेटर',
      icon: <Calculator className="w-3.5 h-3.5" />,
      colorClass: 'from-emerald-500 to-emerald-700 text-white',
    },
    {
      id: 'promotions' as ActiveWindow,
      label: 'प्रमोशन किट',
      desc: 'विजिटिंग कार्ड व सोशल मीडिया पोस्टर्स',
      icon: <Megaphone className="w-3.5 h-3.5" />,
      colorClass: 'from-amber-500 to-orange-600 text-white',
    },
    {
      id: 'guidelines' as ActiveWindow,
      label: 'गाइड केंद्र',
      desc: 'नए व पुराने सदस्यों की सम्पूर्ण गाइड',
      icon: <BookOpen className="w-3.5 h-3.5" />,
      colorClass: 'from-emerald-600 to-teal-700 text-white',
    },
    {
      id: 'faq' as ActiveWindow,
      label: 'FAQ',
      desc: 'अक्सर पूछे जाने वाले महत्वपूर्ण सवाल',
      icon: <HelpCircle className="w-3.5 h-3.5" />,
      colorClass: 'from-yellow-400 to-amber-500 text-slate-900',
    },
    {
      id: 'about' as ActiveWindow,
      label: 'हमारे बारे में',
      desc: 'ACC विजन, मिशन व कम्युनिटी विवरण',
      icon: <Award className="w-3.5 h-3.5" />,
      colorClass: 'from-blue-500 to-indigo-600 text-white',
    },
    {
      id: 'contact' as ActiveWindow,
      label: 'सपोर्ट व हेल्प',
      desc: '24x7 हेल्पलाइन, ईमेल व टेलीग्राम',
      icon: <Phone className="w-3.5 h-3.5" />,
      colorClass: 'from-green-500 to-emerald-700 text-white',
    },
    {
      id: 'admin' as ActiveWindow,
      label: 'एडमिन पैनल',
      desc: 'एडमिन कंट्रोल व सिस्टम प्रबंधन',
      icon: <ShieldCheck className="w-3.5 h-3.5" />,
      colorClass: 'from-red-500 to-rose-700 text-white',
    },
  ];

  const navItems = [...primaryNavItems, ...moreNavItems];
  const isMoreItemActive = moreNavItems.some((item) => item.id === activeWindow);

  const cleanPhone = (siteConfig.helplinePhone || '+91 8877490845').replace(/[^0-9]/g, '');
  const cleanWhatsApp = (siteConfig.whatsappNumber || '+91 8877490845').replace(/[^0-9]/g, '');

  return (
    <header
      ref={headerRef}
      className={`relative ${mobileMenuOpen ? 'z-[75]' : 'z-[70]'} w-full shrink-0 shadow-[0_6px_28px_rgba(15,7,40,0.32)] bg-[#16083b] select-none`}
    >
      {/* Top Announcement Ribbon (Desktop/Tablet for visitors — sleek unified dark glass) */}
      {!currentUser && (
      <div className="hidden sm:block bg-gradient-to-r from-[#0b041f] via-[#1a0b3b] to-[#0b041f] text-slate-100 text-xs font-semibold py-1 px-4 overflow-hidden border-b border-violet-400/20 select-none">
        <div className="flex items-center justify-between gap-3 max-w-7xl mx-auto w-full">
          <div className="flex items-center gap-2 shrink-0">
            <div className="flex items-center gap-1 bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 px-2 py-0.5 rounded-md text-[10px] font-black shadow-xs">
              <Zap className="w-3 h-3 text-slate-950 fill-slate-950" />
              <span className="whitespace-nowrap">ACC GAMING INDIA</span>
            </div>
            <div className="hidden md:flex items-center gap-1.5 text-[11px] font-bold text-amber-200 bg-white/8 border border-white/10 px-2 py-0.5 rounded-md">
              <span className="text-white">{websiteFeatures[featureIndex].title}:</span>
              <span className="font-medium text-cyan-200">{websiteFeatures[featureIndex].tag}</span>
            </div>
          </div>

          <div className="overflow-hidden whitespace-nowrap text-[11px] text-amber-200/95 font-bold tracking-tight flex-1">
            <span className="inline-block animate-marquee">
              🎮 ACC GAMING INDIA: 🎙️ लाइव वॉइस रूम्स | 🕵️ Who&apos;s the Spy | 🚀 Space Werewolf | 🎲 Ludo | 🎯 Bingo | 🎤 Mic Grab | 🎁 फ्री गेमिंग रजिस्ट्रेशन (₹0) | 💼 SWIS / TWIS के लिए असली प्लेटफॉर्म accindia.github.io पर जाएं!
            </span>
          </div>

          <div className="flex items-center gap-1 text-[10px] font-bold shrink-0">
            <a
              href="https://accindia.github.io"
              target="_blank"
              rel="noopener noreferrer"
              className="bg-gradient-to-r from-emerald-500 to-teal-600 hover:brightness-110 text-white px-2.5 py-0.5 rounded-md font-black shadow-xs border border-emerald-300/40 whitespace-nowrap transition"
            >
              SWIS/TWIS ↗ accindia.github.io
            </a>
          </div>
        </div>
      </div>
      )}

      {/* 1. UNIFIED ROYAL GLASS BRAND + ACTION HEADER (ACC GAMING INDIA — Never Truncated) */}
      <div className="relative bg-gradient-to-r from-[#16083b] via-[#2e1065] to-[#172554] text-white w-full border-b border-violet-300/20 shadow-sm select-none overflow-hidden">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[1px] bg-gradient-to-r from-transparent via-amber-300/60 to-transparent" />
        <div className="max-w-7xl mx-auto px-2 sm:px-4 py-1.5 sm:py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 sm:gap-3 w-full">
          {/* Brand Lockup + Right Utility Cluster */}
          <div className="flex items-center justify-between gap-1.5 sm:gap-2.5 w-full sm:w-auto min-w-0">
            <div
              onClick={() => setActiveWindow('home')}
              className="flex items-center gap-1.5 sm:gap-2.5 cursor-pointer group select-none min-w-0 flex-1 sm:flex-initial"
              title="ACC GAMING INDIA - होम & वॉइस रूम्स"
            >
              <div className="p-0.5 rounded-full bg-gradient-to-tr from-amber-400/50 via-fuchsia-400/40 to-cyan-300/50 shadow-[0_0_16px_rgba(251,191,36,0.28)] shrink-0">
                <AccLogo
                  spin3d
                  orbitRings={false}
                  size="custom"
                  className="w-8 h-8 sm:w-10 sm:h-10 group-hover:scale-105 shrink-0 transition-transform"
                />
              </div>
              <div className="flex flex-col justify-center min-w-0">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="acc-brand-3d-header font-display font-black text-[12px] xs:text-sm sm:text-base md:text-lg tracking-tight leading-snug truncate">
                    ACC GAMING INDIA
                  </span>
                  <span className="hidden xs:inline-flex items-center gap-0.5 bg-gradient-to-r from-orange-500 via-white to-emerald-500 text-slate-950 font-black text-[8px] sm:text-[9px] px-1.5 py-0.2 rounded-full uppercase shrink-0 border border-white/90 shadow-xs">
                    🇮🇳 INDIA
                  </span>
                </div>
                <div className="flex items-center gap-1 text-[9px] sm:text-[11px] text-amber-200/95 font-bold leading-snug mt-0.5 min-w-0">
                  <span className="truncate">🎮 Party Games &amp; Live Voice Rooms</span>
                </div>
              </div>
            </div>

            {/* Compact Right Utility Cluster (Panchang, Greeting, Bell, Mobile Drawer) */}
            <div className="flex items-center gap-1 shrink-0">
              {/* Panchang / Clock */}
              <button
                type="button"
                onClick={() => setShowPanchangModal(true)}
                className="flex items-center gap-1 bg-white/10 hover:bg-white/20 text-amber-200 font-black text-[9.5px] sm:text-[11px] px-1.5 sm:px-2.5 py-1.5 rounded-xl border border-white/15 backdrop-blur-xs cursor-pointer shrink-0 transition"
                title="आज का सम्पूर्ण पंचांग व लाइव समय"
              >
                <Clock className="w-3 h-3 text-amber-300 shrink-0" />
                <HeaderClockText />
                <span className="hidden xs:inline leading-snug">🕉️ पंचांग</span>
                <span className="xs:hidden leading-snug">🕉️</span>
              </button>

              {/* Welcome Greeting */}
              <button
                type="button"
                onClick={() => setShowWelcomeModal(true)}
                className="flex items-center gap-1 bg-gradient-to-b from-amber-300 to-amber-500 hover:brightness-105 text-slate-950 px-1.5 sm:px-2.5 py-1.5 rounded-xl font-black text-[9.5px] sm:text-[10.5px] border border-amber-200/90 shadow-xs cursor-pointer shrink-0 transition"
                title="स्वागतम विंडो खोलें"
              >
                {currentGreetingPeriod === 'morning' && <Sunrise className="w-3 h-3 text-slate-950" />}
                {currentGreetingPeriod === 'afternoon' && <Sun className="w-3 h-3 text-slate-950" />}
                {currentGreetingPeriod === 'evening' && <Sunset className="w-3 h-3 text-slate-950" />}
                {currentGreetingPeriod === 'night' && <Moon className="w-3 h-3 text-slate-950" />}
                <span className="hidden lg:inline leading-snug">{GREETING_DETAILS[currentGreetingPeriod].titleHi}</span>
              </button>

              {/* Notification Bell */}
              <button
                type="button"
                onClick={() => {
                  if (!currentUser) {
                    if (onOpenGamingAuth) {
                      onOpenGamingAuth('register', '🔔 नोटिफिकेशन व सूचनाएं');
                    } else {
                      setActiveWindow('login');
                    }
                    return;
                  }
                  setShowNotificationDrawer(true);
                }}
                className="relative p-1.5 bg-white/10 hover:bg-white/20 text-white rounded-xl border border-white/15 backdrop-blur-xs cursor-pointer shrink-0 transition"
                title={currentUser ? `सूचनाएं (${unreadChatCount})` : 'नोटिफिकेशन देखने के लिए रजिस्ट्रेशन / लॉगिन करें'}
              >
                <Bell className="w-3.5 h-3.5 text-amber-300" />
                {unreadChatCount > 0 && (
                  <span className="absolute -top-1 -right-1 bg-rose-600 text-white font-black text-[7.5px] min-w-[14px] h-[14px] flex items-center justify-center rounded-full border border-white">
                    {unreadChatCount}
                  </span>
                )}
              </button>

              {/* Mobile Menu Toggle right inside header bar */}
              <button
                type="button"
                onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
                className="sm:hidden p-1.5 text-white bg-white/15 hover:bg-white/25 rounded-xl border border-white/25 flex items-center justify-center w-7 h-7 shrink-0 cursor-pointer transition"
                aria-label="मेनू खोलें"
              >
                {mobileMenuOpen ? <X className="w-3.5 h-3.5 text-amber-300" /> : <Menu className="w-3.5 h-3.5 text-white" />}
              </button>
            </div>
          </div>

          {/* Account / Primary Controls Row (Unified Mobile & Desktop) */}
          <div className="flex items-center justify-between sm:justify-end gap-1.5 w-full sm:w-auto min-w-0">
            {/* Quick Help Chat + PWA Controls */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  if (currentUser) setShowAdminChatModal(true);
                  else setActiveWindow('login');
                }}
                className="flex items-center gap-1 bg-gradient-to-b from-emerald-500 to-teal-700 hover:brightness-110 text-white px-2 py-1.5 rounded-xl font-black text-[9.5px] sm:text-[10.5px] border border-emerald-300/40 shadow-xs cursor-pointer shrink-0 transition"
                title="एडमिन व स्पॉन्सर चैट बॉक्स खोलें"
              >
                <MessageCircle className="w-3 h-3 shrink-0" />
                <span className="whitespace-nowrap leading-snug">Help chat</span>
              </button>
              <div className="hidden md:flex items-center gap-1">
                <NotificationControlPill
                  compact={true}
                  isAuthenticated={Boolean(currentUser)}
                  onRequireAuth={() => {
                    if (onOpenGamingAuth) {
                      onOpenGamingAuth('register', '🔔 नोटिफिकेशन व सूचनाएं');
                    } else {
                      setActiveWindow('login');
                    }
                  }}
                />
                <PWAInstallButton compact={true} />
              </div>
            </div>

            {currentUser ? (
              <div className="flex items-center gap-1.5 bg-white/10 border border-white/20 backdrop-blur-xs rounded-xl p-0.5 pr-1.5 min-w-0 flex-1 sm:flex-initial justify-end">
                <div
                  onClick={() => handleNavClick('idcard')}
                  className="w-6 h-6 rounded-lg bg-gradient-to-b from-amber-300 to-amber-500 text-slate-950 flex items-center justify-center font-black text-[9px] cursor-pointer overflow-hidden shrink-0 border border-white/70"
                  title="डिजिटल ID कार्ड देखें"
                >
                  {currentUser.avatarUrl ? (
                    <img src={currentUser.avatarUrl} alt={currentUser.fullName} className="w-full h-full object-cover" />
                  ) : (
                    (currentUser.fullName || 'MB').substring(0, 2).toUpperCase()
                  )}
                </div>
                <div
                  onClick={() => setActiveWindow('dashboard')}
                  className="flex flex-col text-left cursor-pointer min-w-0 leading-snug max-w-[115px] sm:max-w-[155px]"
                  title={`${currentUser.fullName} (${currentUser.accId})`}
                >
                  <span className="text-[10px] sm:text-[11px] font-black text-amber-200 truncate leading-snug">
                    {currentUser.fullName}
                  </span>
                  <span className="text-[8px] font-mono-acc text-cyan-200 font-bold truncate leading-snug">
                    {currentUser.accId}
                  </span>
                </div>
                {onOpenBgCustomizer && (
                  <button
                    type="button"
                    onClick={onOpenBgCustomizer}
                    className="flex items-center gap-1 bg-white/15 hover:bg-white/25 text-amber-200 px-1.5 sm:px-2 py-1 rounded-lg font-black text-[9.5px] sm:text-[10px] border border-white/20 cursor-pointer shrink-0 transition"
                    title="थीम / स्क्रीन बैकग्राउंड बदलें"
                  >
                    <Palette className="w-3 h-3 text-amber-300" />
                    <span className="hidden sm:inline whitespace-nowrap leading-snug">थीम</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onLogout}
                  className="p-1 text-rose-200 hover:text-white bg-rose-600/40 hover:bg-rose-600/75 rounded-lg border border-rose-300/35 shrink-0 cursor-pointer transition"
                  title="लॉगआउट करें"
                >
                  <LogOut className="w-3 h-3" />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    onOpenGamingAuth
                      ? onOpenGamingAuth('login', '🔑 गेमिंग लॉगिन')
                      : setActiveWindow('login')
                  }
                  className="flex items-center gap-1 btn-premium-login text-white px-2 sm:px-2.5 py-1.5 rounded-xl font-black text-[10px] sm:text-[11px] border-t border-white/40 cursor-pointer shrink-0"
                >
                  <LogIn className="w-3 h-3 text-cyan-200 shrink-0" />
                  <span className="whitespace-nowrap leading-snug">लॉगिन</span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    onOpenGamingAuth
                      ? onOpenGamingAuth('register', '🎮 फ्री गेमिंग रजिस्ट्रेशन')
                      : setActiveWindow('register')
                  }
                  className="flex items-center gap-1 btn-rainbow-theme btn-rainbow-sheen text-white px-2 sm:px-2.5 py-1.5 rounded-xl font-black text-[10px] sm:text-[11px] border-t border-white/50 cursor-pointer shrink-0"
                >
                  <Gamepad2 className="w-3 h-3 text-yellow-300 shrink-0" />
                  <span className="whitespace-nowrap leading-snug">फ्री जॉइन (₹0)</span>
                </button>
              </div>
            )}

            {/* Admin Control Button */}
            <button
              type="button"
              onClick={() => setActiveWindow('admin')}
              className="flex items-center gap-1 bg-gradient-to-b from-amber-300 to-amber-500 hover:brightness-105 text-slate-950 px-2 py-1.5 rounded-xl font-black text-[10px] sm:text-[11px] border border-amber-200/90 shadow-xs cursor-pointer shrink-0 transition"
              title="Control (एडमिन कंट्रोल पैनल)"
            >
              <ShieldCheck className="w-3 h-3 text-slate-950 shrink-0" />
              <span className="whitespace-nowrap leading-snug font-display font-black">Control</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. CLEAN FROSTED NAVIGATION STRIP — BALANCED LABELS & 3D MORE MENU */}
      <div className="bg-white/95 backdrop-blur-md border-b border-violet-200/80 px-1.5 sm:px-4 py-1.5 sm:py-2 shadow-xs w-full relative">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-1.5 sm:gap-2.5 w-full overflow-x-auto no-scrollbar pb-0.5">
          {primaryNavItems.map((item) => {
            const isActive = activeWindow === item.id;
            const isClubItem = item.id === 'club';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                title={item.label}
                className={`group flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-4 py-1.5 sm:py-2 text-[10.5px] sm:text-xs md:text-sm rounded-xl font-black transition-all cursor-pointer active:translate-y-[2px] whitespace-nowrap shrink-0 sm:flex-1 sm:max-w-[210px] ${
                  isActive
                    ? isClubItem
                      ? 'bg-gradient-to-b from-violet-600 to-fuchsia-700 text-white border-t border-fuchsia-300 shadow-[0_3px_0_#6b21a8,0_4px_12px_rgba(126,34,206,0.32)]'
                      : 'bg-gradient-to-b from-[#2e1065] via-[#4c1d95] to-[#1e3a8a] text-white border-t border-violet-300/60 shadow-[0_3px_0_#1e1b4b,0_4px_12px_rgba(76,29,149,0.32)]'
                    : isClubItem
                    ? 'bg-gradient-to-b from-violet-50 to-fuchsia-100/90 text-violet-900 hover:text-violet-700 border border-violet-300/80 shadow-[0_2px_0_#ddd6fe]'
                    : 'bg-gradient-to-b from-white to-slate-100 text-slate-800 hover:text-violet-800 border border-slate-300/90 shadow-[0_2px_0_#cbd5e1]'
                }`}
              >
                <span
                  className={`flex items-center justify-center shrink-0 [&>svg]:w-3.5 [&>svg]:h-3.5 sm:[&>svg]:w-4 sm:[&>svg]:h-4 ${
                    isActive
                      ? 'text-amber-300'
                      : isClubItem
                      ? 'text-violet-600'
                      : 'text-violet-700'
                  }`}
                >
                  {item.icon}
                </span>
                <span className="leading-snug whitespace-nowrap">{item.label}</span>
              </button>
            );
          })}

          {/* 3D MORE MENU BUTTON AT THE END OF THE WIDE LINE */}
          <button
            type="button"
            onClick={() => setMoreMenuOpen(!moreMenuOpen)}
            aria-expanded={moreMenuOpen}
            className={`group relative flex items-center justify-center gap-1 sm:gap-1.5 px-2.5 sm:px-5 py-1.5 sm:py-2 text-[10.5px] sm:text-xs md:text-sm rounded-xl font-black transition-all cursor-pointer whitespace-nowrap shrink-0 ml-auto border-t-2 border-x ${
              isMoreItemActive || moreMenuOpen
                ? 'bg-gradient-to-b from-orange-400 via-amber-500 to-orange-600 text-slate-950 border-yellow-100 border-x-amber-600 translate-y-[2px] shadow-[0_1px_0_#9a3412,0_3px_10px_rgba(234,88,12,0.45)] ring-2 ring-amber-300'
                : 'bg-gradient-to-b from-amber-300 via-amber-400 to-orange-500 text-slate-950 border-yellow-100 border-x-amber-500 shadow-[0_4px_0_#b45309,0_6px_14px_rgba(245,158,11,0.35)] hover:brightness-105 active:translate-y-[3px] active:shadow-[0_1px_0_#b45309]'
            }`}
            title="बाकी सभी सुविधाएं व मेनू खोलें (More Menu)"
          >
            <MoreHorizontal className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-slate-950 shrink-0 stroke-[2.5]" />
            <span className="leading-snug whitespace-nowrap tracking-wide">More</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-950 shrink-0 stroke-[2.75] transition-transform duration-200 ${
                moreMenuOpen ? 'rotate-180' : ''
              }`}
            />
            {isMoreItemActive && (
              <span className="w-2 h-2 rounded-full bg-emerald-600 border border-white shrink-0" />
            )}
          </button>
        </div>

        {/* MORE MENU POPOVER (Opens remaining options like a clean full menu on all screens) */}
        {moreMenuOpen && typeof document !== 'undefined' && createPortal(
          <div
            className="fixed inset-0 z-[120] flex items-start justify-center sm:justify-end max-w-7xl mx-auto px-2.5 sm:px-4 pointer-events-none"
            style={{ paddingTop: 'calc(var(--acc-header-height, 128px) + 6px)' }}
          >
            {/* Clickable backdrop */}
            <div
              className="fixed inset-0 bg-slate-950/50 backdrop-blur-xs z-[119] pointer-events-auto animate-fadeIn"
              onClick={() => setMoreMenuOpen(false)}
            />
            {/* Dropdown Menu Card */}
            <div className="relative w-full max-w-sm sm:w-80 bg-white rounded-2xl shadow-2xl border-2 border-amber-400/70 p-2.5 z-[120] pointer-events-auto animate-scaleUp overflow-hidden">
              <div className="px-3 py-2 bg-gradient-to-r from-amber-50 via-yellow-50 to-orange-50 border-b border-amber-200 rounded-xl mb-2 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-lg bg-gradient-to-b from-amber-400 to-orange-500 text-slate-950 flex items-center justify-center shadow-[0_2px_0_#b45309]">
                    <MoreHorizontal className="w-3.5 h-3.5 stroke-[2.5]" />
                  </div>
                  <span className="text-xs sm:text-sm font-black text-slate-900">सभी मेनू व सुविधाएं (More)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setMoreMenuOpen(false)}
                  className="w-6 h-6 rounded-full bg-slate-200 hover:bg-rose-500 hover:text-white flex items-center justify-center text-slate-700 transition cursor-pointer"
                  title="मेनू बंद करें"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-1 max-h-[65vh] overflow-y-auto pr-0.5">
                {moreNavItems.map((item) => {
                  const isActive = activeWindow === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setMoreMenuOpen(false);
                        handleNavClick(item.id);
                      }}
                      className={`w-full flex items-center gap-2.5 p-2 rounded-xl text-left transition-all cursor-pointer ${
                        isActive
                          ? 'bg-blue-50 text-[#2874f0] font-bold border border-blue-300 shadow-xs'
                          : 'hover:bg-slate-50 text-slate-800 hover:text-slate-950 border border-transparent hover:border-slate-200'
                      }`}
                    >
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-gradient-to-b ${item.colorClass} shadow-xs border border-white/50 text-white`}
                      >
                        <span className="[&>svg]:w-4 [&>svg]:h-4 flex items-center justify-center">
                          {item.icon}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-black leading-tight text-slate-900">{item.label}</p>
                        <p className="text-[10.5px] text-slate-500 leading-snug">{item.desc}</p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>,
          document.body
        )}
      </div>

      {/* ------------------------------------------------------------- */}
      {/* 4. Mobile Drawer Navigation - Portaled Over Content (Zero Layout Shift) */}
      {/* ------------------------------------------------------------- */}
      {mobileMenuOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="sm:hidden fixed inset-x-0 bottom-0 z-[125] flex flex-col"
          style={{ top: 'var(--acc-header-height, 108px)' }}
        >
          {/* Backdrop Overlay - Closes menu on background tap */}
          <div
            onClick={() => setMobileMenuOpen(false)}
            className="absolute inset-0 bg-slate-950/65 backdrop-blur-xs animate-fadeIn"
            aria-hidden="true"
          />

          <div className="relative z-10 bg-white border-b-2 border-blue-500 px-3 pt-2.5 pb-4 space-y-2.5 animate-fadeIn text-slate-800 shadow-[0_25px_60px_rgba(0,0,0,0.6)] max-h-full overflow-y-auto overscroll-contain">
            {/* User Account Card inside Mobile Menu */}
            {currentUser ? (
              <>
                <div className="bg-gradient-to-r from-blue-50 to-indigo-50 p-2.5 rounded-2xl border border-blue-200 shadow-xs flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-gradient-to-b from-[#2874f0] to-[#1258c7] text-white flex items-center justify-center font-bold text-xs shadow overflow-hidden shrink-0 border border-white">
                      {currentUser.avatarUrl ? (
                        <img src={currentUser.avatarUrl} alt={currentUser.fullName} className="w-full h-full object-cover" />
                      ) : (
                        (currentUser.fullName || 'MB').substring(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 text-xs truncate leading-tight">{currentUser.fullName}</p>
                      <p className="text-[#2874f0] font-mono-acc text-[10.5px] font-semibold truncate">{currentUser.accId}</p>
                      <span className="text-[9.5px] bg-emerald-100 text-emerald-800 font-bold px-1.5 py-0.2 rounded-md inline-block mt-0.5">
                        {currentUser.plan} Plan
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onLogout();
                      setMobileMenuOpen(false);
                    }}
                    className="text-xs text-red-600 flex items-center gap-1 bg-white hover:bg-red-50 px-2.5 py-1.5 rounded-xl border border-red-200 font-bold shadow-xs active:translate-y-0.5 shrink-0 cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>लॉगआउट</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveWindow('add-member');
                      setMobileMenuOpen(false);
                    }}
                    className="py-2 px-2.5 bg-gradient-to-r from-[#fb641b] to-[#c2410c] text-white font-black text-[11px] rounded-xl shadow-sm border border-amber-300/40 flex items-center justify-center gap-1.5 cursor-pointer active:translate-y-0.5"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-yellow-300 shrink-0" />
                    <span className="truncate">सदस्य जोड़ें (₹150)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setActiveWindow('chat');
                      setMobileMenuOpen(false);
                    }}
                    className="py-2 px-2.5 bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950 font-black text-[11px] rounded-xl shadow-sm border border-amber-200 flex items-center justify-center gap-1.5 cursor-pointer active:translate-y-0.5"
                  >
                    <MessageCircle className="w-3.5 h-3.5 text-slate-950 shrink-0" />
                    <span className="truncate">ACC चैट व मित्र</span>
                  </button>
                </div>
              </>
            ) : (
              <div className="grid grid-cols-2 gap-2 pb-1.5 border-b border-gray-100">
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    if (onOpenGamingAuth) {
                      onOpenGamingAuth('login', '🔑 गेमिंग लॉगिन');
                    } else {
                      setActiveWindow('login');
                    }
                  }}
                  className="py-2 px-2.5 btn-premium-login text-white font-black text-xs rounded-xl shadow flex items-center justify-center gap-1.5 cursor-pointer border-t border-white/40 select-none"
                >
                  <LogIn className="w-3.5 h-3.5 text-cyan-200 shrink-0" />
                  <span>यूज़र लॉगिन</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    if (onOpenGamingAuth) {
                      onOpenGamingAuth('register', '🎮 फ्री गेमिंग रजिस्ट्रेशन');
                    } else {
                      setActiveWindow('register');
                    }
                  }}
                  className="py-2 px-2.5 btn-rainbow-theme btn-rainbow-sheen text-white font-black text-xs rounded-xl shadow flex items-center justify-center gap-1.5 cursor-pointer border-t border-white/40 select-none"
                >
                  <Gamepad2 className="w-3.5 h-3.5 text-yellow-300 shrink-0" />
                  <span>फ्री जॉइन (₹0)</span>
                </button>
              </div>
            )}

            {/* Mobile Clock & Admin Control Strip */}
            <div className="grid grid-cols-2 gap-2">
              <MobileMenuClockStrip />

              <button
                type="button"
                onClick={() => {
                  setActiveWindow('admin');
                  setMobileMenuOpen(false);
                }}
                className="px-2.5 py-2 rounded-xl bg-gradient-to-r from-amber-400 to-amber-500 text-slate-950 font-black text-[11px] shadow-xs border border-amber-200 active:translate-y-0.5 transition cursor-pointer flex items-center justify-between gap-1"
              >
                <span className="flex items-center gap-1.5 truncate">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>Control पैनल</span>
                </span>
                <span className="text-[9px] bg-slate-950 text-amber-300 px-1.5 py-0.5 rounded font-black shrink-0">
                  Admin
                </span>
              </button>
            </div>

            {/* Navigation Items Compact 3-Column Symmetric Grid */}
            <div className="grid grid-cols-3 gap-1.5">
              {navItems.map((item) => {
                const isActive = activeWindow === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      handleNavClick(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`group flex flex-col items-center justify-center gap-1 p-2 rounded-xl text-center text-[10.5px] font-bold transition-all active:translate-y-0.5 cursor-pointer min-w-0 ${
                      isActive
                        ? 'bg-gradient-to-b from-blue-50 to-blue-100 text-[#2874f0] border-2 border-[#2874f0] shadow-xs'
                        : 'bg-gradient-to-b from-white to-slate-100 text-slate-800 border border-slate-200/90 hover:border-blue-300 shadow-xs'
                    }`}
                  >
                    <div
                      className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border border-white/50 ${
                        isActive
                          ? 'bg-gradient-to-b from-[#2874f0] to-[#1258c7] text-white'
                          : `bg-gradient-to-b ${item.colorClass}`
                      }`}
                    >
                      <span className="[&>svg]:w-3 [&>svg]:h-3 flex items-center justify-center">
                        {item.icon}
                      </span>
                    </div>
                    <span className="leading-tight w-full break-words">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Direct Support Channels & Close Button */}
            <div className="pt-1.5 border-t border-gray-200 grid grid-cols-3 gap-1.5">
              {siteConfig.showWhatsAppSupport ? (
                <a
                  href={`https://api.whatsapp.com/send?phone=${cleanWhatsApp}&text=Namaste%20ACC%20Support%2C%20mujhe%20Achievers%20Club%20Community%20ke%20bare%20me%20jankari%20chahiye.`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="py-2 px-2 bg-gradient-to-b from-emerald-600 to-teal-700 text-white rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 shadow-xs"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>WhatsApp</span>
                </a>
              ) : (
                <a
                  href={`mailto:${siteConfig.officialEmail || 'newuserhelpline@gmail.com'}?subject=ACC%20Support`}
                  className="py-2 px-2 bg-gradient-to-b from-[#2874f0] to-[#1258c7] text-white rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 shadow-xs"
                >
                  <Mail className="w-3.5 h-3.5 shrink-0" />
                  <span>ईमेल हेल्प</span>
                </a>
              )}
              <a
                href={siteConfig.telegramLink || 'https://t.me/NEWUSERHELPLINE'}
                target="_blank"
                rel="noopener noreferrer"
                className="py-2 px-2 bg-gradient-to-b from-[#229ED9] to-[#177db0] text-white rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 shadow-xs"
              >
                <Send className="w-3.5 h-3.5 shrink-0" />
                <span>Telegram</span>
              </a>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="py-2 px-2 bg-slate-900 text-white rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 shadow-xs cursor-pointer"
              >
                <X className="w-3.5 h-3.5 text-yellow-300" />
                <span>बंद करें</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ========================================================================= */}
      {/* 4.5 SAMPURN DAINIK PANCHANG MODAL (सम्पूर्ण पंचांग व चौघड़िया पॉपअप)      */}
      {/* ========================================================================= */}
      {showPanchangModal && (
        <Suspense fallback={null}>
          <SampurnPanchangModal
            isOpen={showPanchangModal}
            onClose={() => setShowPanchangModal(false)}
            onNavigateRegister={() => {
              setShowPanchangModal(false);
              if (currentUser) {
                setActiveWindow('dashboard');
              } else if (onOpenGamingAuth) {
                onOpenGamingAuth('register', '🎮 फ्री गेमिंग रजिस्ट्रेशन');
              } else {
                setActiveWindow('register');
              }
            }}
          />
        </Suspense>
      )}

      {/* ========================================================================= */}
      {/* 5. DUAL-LANGUAGE WELCOME WINDOW (Good Morning/Afternoon/Evening/Night)    */}
      {/* ========================================================================= */}
      {showWelcomeModal && (
        <Suspense fallback={null}>
          <WelcomeWindow
            isOpen={showWelcomeModal}
            onClose={() => setShowWelcomeModal(false)}
            currentUser={currentUser}
            onNavigate={(w) => {
              setShowWelcomeModal(false);
              setActiveWindow(w);
            }}
            siteConfig={siteConfig}
          />
        </Suspense>
      )}

      {/* ========================================================================= */}
      {/* 6. HEADER NOTIFICATIONS DRAWER / POPUP                                    */}
      {/* ========================================================================= */}
      {showNotificationDrawer && currentUser && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[150] flex items-start sm:items-center justify-center p-3 sm:p-4 pt-16 sm:pt-4 bg-black/85 backdrop-blur-xs animate-fadeIn"
          onClick={() => setShowNotificationDrawer(false)}
        >
          <div
            className="bg-[#17212b] text-white border-2 border-[#2481cc]/60 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[85vh]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-[#17212b] via-[#202b36] to-[#0e1621] p-4 border-b border-[#2481cc]/40 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-rose-600 to-amber-500 flex items-center justify-center shadow-md">
                  <Bell className="w-5 h-5 text-white animate-bounce" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                    <span>सूचनाएं व संदेश अलर्ट्स</span>
                    {unreadChatCount > 0 && (
                      <span className="text-[10px] bg-rose-500 text-white px-2 py-0.5 rounded-full font-black animate-pulse">
                        {unreadChatCount} नया
                      </span>
                    )}
                  </h3>
                  <p className="text-[11px] text-sky-200">ACC हेल्पडेस्क व स्पॉन्सर सीधे संवाद</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowNotificationDrawer(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-3 flex-1 min-h-[200px]">
              {headerMessages.length === 0 ? (
                <div className="text-center py-10 px-4 space-y-2">
                  <div className="w-12 h-12 mx-auto rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-slate-400">
                    <Bell className="w-6 h-6 text-slate-400" />
                  </div>
                  <h4 className="text-xs font-bold text-white">फिलहाल कोई नया संदेश या सूचना नहीं है</h4>
                  <p className="text-[11px] text-slate-400 max-w-xs mx-auto">
                    {currentUser
                      ? 'किसी भी प्रश्न के लिए आप सीधे एडमिन या अपने स्पॉन्सर से चैट कर सकते हैं।'
                      : 'सूचनाएं देखने के लिए कृपया विद्यार्थी लॉगिन करें।'}
                  </p>
                </div>
              ) : (
                headerMessages.slice(0, 15).map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-3 rounded-xl border transition-all ${
                      !msg.isRead
                        ? 'bg-[#2481cc]/15 border-[#2481cc] shadow-md ring-1 ring-[#2481cc]/40'
                        : 'bg-white/5 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <div className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${msg.senderRole === 'admin' ? 'bg-amber-400' : 'bg-emerald-400'}`} />
                        <span className="text-xs font-bold text-sky-200">{msg.senderName}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        {!msg.isRead && (
                          <span className="text-[9px] bg-rose-500 text-white font-black px-1.5 py-0.2 rounded-full">
                            नया
                          </span>
                        )}
                        <span className="text-[10px] text-slate-400 font-mono">
                          {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>
                    <p className="text-xs text-slate-100 font-medium whitespace-pre-wrap leading-relaxed">
                      {msg.text}
                    </p>
                  </div>
                ))
              )}
            </div>

            <div className="p-3 bg-[#111922] border-t border-white/10 flex items-center justify-between gap-2">
              {currentUser ? (
                <button
                  type="button"
                  onClick={() => {
                    StorageService.markMessagesAsRead(currentUser.accId, 'user');
                    setUnreadChatCount(0);
                    setHeaderMessages(StorageService.getPrivateMessages(currentUser.accId));
                  }}
                  className="text-xs text-sky-300 hover:text-white font-bold transition cursor-pointer"
                >
                  ✓ सभी पढ़ा हुआ मार्क करें
                </button>
              ) : (
                <span className="text-[11px] text-slate-400">लॉगिन आवश्यक</span>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowNotificationDrawer(false);
                  if (currentUser) {
                    setShowAdminChatModal(true);
                  } else {
                    setActiveWindow('login');
                  }
                }}
                className="px-4 py-1.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 text-xs font-black rounded-xl shadow-md transition cursor-pointer flex items-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>लाइव चैट बॉक्स खोलें</span>
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ========================================================================= */}
      {/* 7. HEADER ADMIN & SPONSOR LIVE CHAT MODAL                                  */}
      {/* ========================================================================= */}
      {showAdminChatModal && currentUser && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[150] flex items-center justify-center p-2.5 sm:p-4 bg-black/80 backdrop-blur-xs animate-fadeIn"
          onClick={() => setShowAdminChatModal(false)}
        >
          <div
            className="bg-white rounded-2xl w-full max-w-3xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh] border-2 border-blue-400/50"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-[#2874f0] text-white p-3.5 sm:p-4 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/20 border border-white/30 flex items-center justify-center shadow-inner">
                  <MessageCircle className="w-5 h-5 text-white" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-black text-white flex items-center gap-2">
                    <span>ACC प्राइवेट व सुरक्षित चैट बॉक्स</span>
                    <span className="text-[9px] bg-emerald-500 text-slate-950 px-2 py-0.2 rounded-full font-black">
                      256-Bit E2E
                    </span>
                  </h3>
                  <p className="text-[11px] text-blue-100">
                    एडमिन सहायता व अपने स्पॉन्सर 🆔 से सुरक्षित संवाद
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowAdminChatModal(false)}
                className="p-1.5 rounded-xl bg-white/10 hover:bg-rose-600 hover:text-white text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3 sm:p-4 overflow-y-auto flex-1 bg-slate-50">
              <Suspense
                fallback={
                  <div className="py-12 text-center text-xs font-bold text-slate-500">
                    चैट बॉक्स लोड हो रहा है...
                  </div>
                }
              >
                <PrivateChatBox
                  userAccId={currentUser.accId}
                  currentUserRole="user"
                  currentUserName={currentUser.fullName}
                  currentUserAccId={currentUser.accId}
                  currentUser={currentUser}
                />
              </Suspense>
            </div>
          </div>
        </div>,
        document.body
      )}
    </header>
  );
};
