import React, { useState, useEffect, useRef } from 'react';
import confetti from 'canvas-confetti';
import { GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
import { auth } from '../services/firebase';
import { getAppBaseUrl } from '../utils/appUrl';
import {
  Smartphone,
  Users,
  CreditCard,
  GraduationCap,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Copy,
  Share2,
  Download,
  ExternalLink,
  ShieldCheck,
  Check,
  Zap,
  Wallet,
  ArrowUpRight,
  Clock,
  BookOpen,
  Lock,
  RefreshCw,
  FileText,
  HelpCircle,
  TrendingUp,
  MessageCircle,
  Camera,
  Globe,
  QrCode,
  Trash2,
  User,
  Upload,
  Crop,
  Building2,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  RotateCw,
  Printer,
  Award,
  Search,
  Megaphone,
  CheckCircle,
  PlayCircle,
  ChevronRight,
  X,
  Calculator,
  Edit3,
  MapPin,
  Mail,
  Phone,
  History,
  Save,
  Shield,
  FileSpreadsheet,
  Eye,
  Send,
  Flame,
  Droplets,
  Crown,
  Gem,
  Bell,
  Target,
  CheckCheck,
  UserPlus,
  Link as LinkIcon,
  Gamepad2,
  Briefcase,
  Palette,
  AtSign,
} from 'lucide-react';
import {
  Member,
  PrivacySettings,
  WithdrawalRequest,
  ReferralRecord,
  ProfileFieldChange,
  ProfileEditAuditLog,
  AvatarFrameType,
  PrivateMessage,
  PassbookEntry,
  PassbookCategory,
  SiteConfig,
} from '../types';
import { StorageService, subscribeToSync, DEFAULT_ACADEMY_COURSES } from '../services/storage';
import { FirestoreService } from '../services/firestore';
import { compressImage } from '../utils/imageCompressor';
import { DigitalIdCard } from './DigitalIdCard';
import { ImageCropperModal, CropShape } from './ImageCropperModal';
import { AvatarWith3DFrame, AVATAR_FRAMES } from './AvatarWith3DFrame';
import { showToast, openExternalUrl, downloadTwisLeadershipRoadmap } from '../utils/appFeedback';
import { AccLogo } from '../assets/logo';
import { PrivateChatBox } from './PrivateChatBox';
import { ReferralTrendChart } from './ReferralTrendChart';
import { SponsorRegisterMemberModal } from './SponsorRegisterMemberModal';
import { PartyClubAndGamesHub } from './PartyClubAndGamesHub';
import { SwisRechargeDesk } from './SwisRechargeDesk';
import { DailyAttendanceCard } from './DailyAttendanceCard';
import { MomentsFeed } from './MomentsFeed';

export type UserDashboardTab =
  | 'applink'
  | 'twis'
  | 'swis'
  | 'idcard'
  | 'kit'
  | 'courses'
  | 'profile'
  | 'support_chat'
  | 'passbook'
  | 'moments';

interface UserDashboardProps {
  currentUser: Member;
  onUpdateUser: (updated: Member) => void;
  onNavigateToPromotions?: () => void;
  onNavigateToChat?: (targetAccId?: string) => void;
  onNavigateToClub?: () => void;
  onNavigateToAddMember?: () => void;
  onOpenBgCustomizer?: () => void;
}

export const UserDashboard: React.FC<UserDashboardProps> = ({
  currentUser,
  onUpdateUser,
  onNavigateToPromotions,
  onNavigateToChat,
  onNavigateToClub,
  onNavigateToAddMember,
  onOpenBgCustomizer,
}) => {
  const [dashboardMode, setDashboardMode] = useState<'weplay' | 'moments' | 'earning'>('weplay');
  const [activeTab, setActiveTab] = useState<UserDashboardTab>('applink');
  const [, setPopupTabModal] = useState<UserDashboardTab | null>(null);
  const tabContentRef = useRef<HTMLDivElement>(null);

  // 3D Avatar Frame Selection Modal State
  const [showFrameModal, setShowFrameModal] = useState<boolean>(false);
  const [framePreview, setFramePreview] = useState<AvatarFrameType>(currentUser.avatarFrame || 'acc_medallion');
  const [frameCategory, setFrameCategory] = useState<'all' | 'acc' | 'elements' | 'vip' | 'classic'>('all');
  const [isSavingFrame, setIsSavingFrame] = useState<boolean>(false);
  const [frameSuccessMsg, setFrameSuccessMsg] = useState<string>('');
  const [showAddMemberModal, setShowAddMemberModal] = useState<boolean>(false);

  const handleSelectAndSaveFrame = async (newFrame: AvatarFrameType) => {
    setFramePreview(newFrame);
    setIsSavingFrame(true);
    setFrameSuccessMsg('');
    try {
      const updated = StorageService.updateMemberWithAudit(currentUser.accId, { avatarFrame: newFrame }, 'USER');
      if (updated) {
        StorageService.setCurrentUser(updated);
        onUpdateUser(updated);
      } else {
        const fallbackUser: Member = { ...currentUser, avatarFrame: newFrame };
        StorageService.setCurrentUser(fallbackUser);
        onUpdateUser(fallbackUser);
      }
      setFrameSuccessMsg('✓ नया 3D लाइव फ्रेम आपकी प्रोफाइल में सेव हो गया है!');
      try {
        confetti({ particleCount: 75, spread: 70, origin: { y: 0.6 } });
      } catch {}
      setTimeout(() => {
        setFrameSuccessMsg('');
        setShowFrameModal(false);
      }, 1100);
    } catch (err) {
      console.warn('Error saving frame:', err);
    } finally {
      setIsSavingFrame(false);
    }
  };

  // Directly navigate, pop open modal window & smoothly scroll user straight to target section/tab
  const handleSelectTab = (tab: UserDashboardTab, openAsPopup: boolean = true) => {
    setActiveTab(tab);
    if (openAsPopup) {
      setPopupTabModal(tab);
    }
    setTimeout(() => {
      if (tabContentRef.current) {
        tabContentRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }, 40);
  };

  const [copiedLink, setCopiedLink] = useState(false);
  const [copiedAppLink, setCopiedAppLink] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState(false);
  const [statusCheckMsg, setStatusCheckMsg] = useState('');
  const [siteConfig, setSiteConfig] = useState<SiteConfig>(() => StorageService.getSiteConfig());

  // User Private Messages & 3D Live Notifications System (Admin Message Alerts)
  const [userMessages, setUserMessages] = useState<PrivateMessage[]>(() =>
    StorageService.getPrivateMessages(currentUser.accId)
  );
  const [showNotificationModal, setShowNotificationModal] = useState<boolean>(false);

  useEffect(() => {
    setUserMessages(StorageService.getPrivateMessages(currentUser.accId));
    setPassbookEntries(StorageService.getPassbookEntries(currentUser.accId));
    const unsubscribeMessages = FirestoreService.subscribeToPrivateMessages(currentUser.accId, (cloudMsgs) => {
      if (cloudMsgs && cloudMsgs.length > 0) {
        setUserMessages(cloudMsgs);
      }
    });
    const unsubscribeSite = FirestoreService.subscribeToSiteConfig((cloudCfg) => {
      if (cloudCfg && StorageService.applyCloudSiteConfigIfNewer(cloudCfg)) {
        setSiteConfig(StorageService.getSiteConfig());
      }
    });
    const unsubscribeSync = subscribeToSync(() => {
      setUserMessages(StorageService.getPrivateMessages(currentUser.accId));
      setPassbookEntries(StorageService.getPassbookEntries(currentUser.accId));
      setSiteConfig(StorageService.getSiteConfig());
    });
    return () => {
      unsubscribeMessages();
      unsubscribeSite();
      unsubscribeSync();
    };
  }, [currentUser.accId]);

  const adminIncomingMessages = userMessages
    .filter((m) => m.senderRole === 'admin')
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

  const unreadAdminCount = adminIncomingMessages.filter((m) => !m.isRead).length;

  const handleOpenChatFromNotification = () => {
    StorageService.markMessagesAsRead(currentUser.accId, 'user');
    setUserMessages(StorageService.getPrivateMessages(currentUser.accId));
    setShowNotificationModal(false);
    handleSelectTab('support_chat');
  };

  const handleMarkAllUserNotificationsRead = () => {
    StorageService.markMessagesAsRead(currentUser.accId, 'user');
    setUserMessages(StorageService.getPrivateMessages(currentUser.accId));
  };

  // 3.30% Recharge Commission Guide Modal State
  const [showRechargeGuideModal, setShowRechargeGuideModal] = useState(false);
  const [rechargeCalcAmount, setRechargeCalcAmount] = useState<number>(299);
  const [isGoogleVerifying, setIsGoogleVerifying] = useState(false);

  const handleGoogleVerify2FA = async () => {
    if (isGoogleVerifying) return;
    setIsGoogleVerifying(true);
    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, provider);
      const verifiedEmail = (result.user?.email || '').trim().toLowerCase();
      if (!verifiedEmail) {
        showToast('Google खाते से ईमेल प्राप्त नहीं हो सका।', 'warning');
        return;
      }
      const nowIso = new Date().toISOString();
      const updates: Partial<Member> = {
        googleVerifiedEmail: verifiedEmail,
        googleVerifiedAt: nowIso,
      };
      const updated = StorageService.updateMember(currentUser.accId, updates);
      await FirestoreService.updateMember(currentUser.accId, updates).catch(() => {});
      if (updated) onUpdateUser(updated);
      else onUpdateUser({ ...currentUser, ...updates });
      showToast(`✓ Google 2FA सत्यापन पूर्ण (${verifiedEmail})!`, 'success');
    } catch (err: unknown) {
      const code = typeof err === 'object' && err && 'code' in err ? String((err as { code?: string }).code) : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        showToast('Google सत्यापन पॉपअप बंद किया गया।', 'info');
      } else if (code === 'auth/unauthorized-domain') {
        showToast('इस डोमेन के लिए Google 2FA सक्षम नहीं है। पासवर्ड व सुरक्षा प्रश्न सक्रिय हैं।', 'warning');
      } else {
        showToast('Google साइन-इन सत्यापन अभी उपलब्ध नहीं है या पॉपअप ब्लॉक है।', 'warning');
      }
    } finally {
      setIsGoogleVerifying(false);
    }
  };

  // Daily Self Work Manual Modal State
  const [showDailyWorkManualModal, setShowDailyWorkManualModal] = useState(false);
  const [copiedScriptId, setCopiedScriptId] = useState<string | null>(null);

  // Ad-Free Video Player State in Academy
  const [currentLessonIdx, setCurrentLessonIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [videoCurrentTime, setVideoCurrentTime] = useState(135);
  const [videoDuration, setVideoDuration] = useState(840);
  const [isMuted, setIsMuted] = useState(false);
  const [showCertificateModal, setShowCertificateModal] = useState(false);
  const [completedLessons, setCompletedLessons] = useState<number[]>(() =>
    Array.isArray(currentUser.academyCompletedLessons)
      ? currentUser.academyCompletedLessons.filter((n): n is number => typeof n === 'number' && n >= 0)
      : []
  );

  useEffect(() => {
    if (Array.isArray(currentUser.academyCompletedLessons)) {
      setCompletedLessons(
        currentUser.academyCompletedLessons.filter((n): n is number => typeof n === 'number' && n >= 0)
      );
    }
  }, [currentUser.academyCompletedLessons, currentUser.accId]);

  // Profile Customization State (Photo, Link, Personal QR, Privacy)
  const [editFullName, setEditFullName] = useState<string>(currentUser.fullName || '');
  const [editUsername, setEditUsername] = useState<string>(currentUser.username || '');
  const [editMobile, setEditMobile] = useState<string>(currentUser.mobile || '');
  const [editWhatsapp, setEditWhatsapp] = useState<string>(currentUser.whatsapp || '');
  const [editTelegram, setEditTelegram] = useState<string>(currentUser.telegram || '');
  const [editEmail, setEditEmail] = useState<string>(currentUser.email || '');
  const [editQualification, setEditQualification] = useState<string>(currentUser.qualification || 'Graduate');
  const [editState, setEditState] = useState<string>(currentUser.state || '');
  const [editCity, setEditCity] = useState<string>(currentUser.city || '');
  const [editPincode, setEditPincode] = useState<string>(currentUser.pincode || '');
  const [editAddress, setEditAddress] = useState<string>(currentUser.address || '');
  const [profileViewMode, setProfileViewMode] = useState<'form' | 'audit_history'>('form');

  const [profileAvatar, setProfileAvatar] = useState<string>(currentUser.avatarUrl || '');
  const [profileLinkInput, setProfileLinkInput] = useState<string>(currentUser.profileLink || '');
  const [personalQrInput, setPersonalQrInput] = useState<string>(currentUser.personalQrUrl || '');
  const [privacySettings, setPrivacySettings] = useState<PrivacySettings>(
    currentUser.privacySettings || {
      showFullNamePublic: true,
      showUsername: true,
      showUserAccIdPublic: true,
      showMobile: false,
      showWhatsapp: false,
      showEmail: false,
      showCity: false,
      showProfileLink: false,
      showPersonalQr: false,
      showReferralBonusPublic: false,
      showJoiningDatePublic: false,
    }
  );
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSaveSuccess, setProfileSaveSuccess] = useState('');
  const [profileSaveError, setProfileSaveError] = useState('');

  // Payout Address State (Self or Parents)
  const [payoutHolderRelation, setPayoutHolderRelation] = useState<'Self' | 'Father' | 'Mother' | 'Guardian'>(
    (currentUser.payoutDetails?.holderRelation as any) || 'Self'
  );
  const [payoutHolderName, setPayoutHolderName] = useState<string>(
    currentUser.payoutDetails?.holderName || currentUser.fullName || ''
  );
  const [payoutMethod, setPayoutMethod] = useState<'UPI' | 'BANK' | 'BOTH'>(
    currentUser.payoutDetails?.payoutMethod || 'UPI'
  );
  const [payoutUpiId, setPayoutUpiId] = useState<string>(currentUser.payoutDetails?.upiId || '');
  const [payoutBankName, setPayoutBankName] = useState<string>(currentUser.payoutDetails?.bankName || '');
  const [payoutAccountNumber, setPayoutAccountNumber] = useState<string>(currentUser.payoutDetails?.accountNumber || '');
  const [payoutIfsc, setPayoutIfsc] = useState<string>(currentUser.payoutDetails?.ifsc || '');

  // Image Cropper Modal State (WhatsApp DP & QR Customizer)
  const [cropperSrc, setCropperSrc] = useState<string | null>(null);
  const [cropperShape, setCropperShape] = useState<CropShape>('circle');
  const [cropperTarget, setCropperTarget] = useState<'avatar' | 'personalQr'>('avatar');
  const [cropperTitle, setCropperTitle] = useState<string>('WhatsApp DP क्रॉप व कस्टमाइज़ करें');

  // Keep state synced with currentUser updates
  useEffect(() => {
    if (currentUser.fullName) setEditFullName(currentUser.fullName);
    setEditUsername(currentUser.username || '');
    if (currentUser.mobile) setEditMobile(currentUser.mobile);
    if (currentUser.whatsapp) setEditWhatsapp(currentUser.whatsapp);
    setEditTelegram(currentUser.telegram || '');
    if (currentUser.email) setEditEmail(currentUser.email);
    if (currentUser.qualification) setEditQualification(currentUser.qualification);
    if (currentUser.state) setEditState(currentUser.state);
    if (currentUser.city) setEditCity(currentUser.city);
    if (currentUser.pincode) setEditPincode(currentUser.pincode);
    if (currentUser.address) setEditAddress(currentUser.address);

    if (currentUser.avatarUrl) setProfileAvatar(currentUser.avatarUrl);
    if (currentUser.profileLink) setProfileLinkInput(currentUser.profileLink);
    if (currentUser.personalQrUrl) setPersonalQrInput(currentUser.personalQrUrl);
    if (currentUser.privacySettings) {
      setPrivacySettings(currentUser.privacySettings);
    }
    if (currentUser.payoutDetails) {
      if (currentUser.payoutDetails.holderRelation) {
        setPayoutHolderRelation(currentUser.payoutDetails.holderRelation as any);
      }
      if (currentUser.payoutDetails.holderName) {
        setPayoutHolderName(currentUser.payoutDetails.holderName);
      }
      if (currentUser.payoutDetails.payoutMethod) {
        setPayoutMethod(currentUser.payoutDetails.payoutMethod);
      }
      if (currentUser.payoutDetails.upiId) {
        setPayoutUpiId(currentUser.payoutDetails.upiId);
      }
      if (currentUser.payoutDetails.bankName) {
        setPayoutBankName(currentUser.payoutDetails.bankName);
      }
      if (currentUser.payoutDetails.accountNumber) {
        setPayoutAccountNumber(currentUser.payoutDetails.accountNumber);
      }
      if (currentUser.payoutDetails.ifsc) {
        setPayoutIfsc(currentUser.payoutDetails.ifsc);
      }
    }
  }, [
    currentUser.fullName,
    currentUser.username,
    currentUser.mobile,
    currentUser.whatsapp,
    currentUser.email,
    currentUser.qualification,
    currentUser.state,
    currentUser.city,
    currentUser.pincode,
    currentUser.address,
    currentUser.avatarUrl,
    currentUser.profileLink,
    currentUser.personalQrUrl,
    currentUser.privacySettings,
    currentUser.payoutDetails,
  ]);

  const handleAvatarFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        setCropperSrc(reader.result as string);
        setCropperShape('circle');
        setCropperTarget('avatar');
        setCropperTitle('व्हाट्सएप स्टाइल प्रोफाइल DP क्रॉप व एडजस्ट करें');
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    }
  };

  const handlePersonalQrFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        setCropperSrc(reader.result as string);
        setCropperShape('square');
        setCropperTarget('personalQr');
        setCropperTitle('पर्सनल QR कोड को चौकोर फ्रेम में सही सेट करें');
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    }
  };

  const handleReopenAvatarCropper = () => {
    const current = profileAvatar || currentUser.avatarUrl;
    if (current) {
      setCropperSrc(current);
      setCropperShape('circle');
      setCropperTarget('avatar');
      setCropperTitle('प्रोफाइल DP पुनः एडजस्ट / क्रॉप करें');
    }
  };

  const handleReopenQrCropper = () => {
    const current = personalQrInput || currentUser.personalQrUrl;
    if (current) {
      setCropperSrc(current);
      setCropperShape('square');
      setCropperTarget('personalQr');
      setCropperTitle('पर्सनल QR कोड पुनः एडजस्ट / क्रॉप करें');
    }
  };

  const handleCropperComplete = async (croppedBase64: string) => {
    if (cropperTarget === 'avatar') {
      setProfileAvatar(croppedBase64);
      // Auto-save avatar directly to Firestore & local storage
      try {
        const updated = StorageService.updateMember(currentUser.accId, { avatarUrl: croppedBase64 });
        if (updated) onUpdateUser(updated);
        setProfileSaveSuccess('✓ प्रोफाइल DP सफलतापूर्वक WhatsApp स्टाइल में सेट हो गई!');
        setTimeout(() => setProfileSaveSuccess(''), 3500);
      } catch (err) {
        console.warn('Error saving avatar:', err);
      }
    } else if (cropperTarget === 'personalQr') {
      setPersonalQrInput(croppedBase64);
      // Auto-save personal QR as well
      try {
        const updated = StorageService.updateMember(currentUser.accId, { personalQrUrl: croppedBase64 });
        if (updated) onUpdateUser(updated);
        setProfileSaveSuccess('✓ पर्सनल QR कोड सफलतापूर्वक सेट हो गया!');
        setTimeout(() => setProfileSaveSuccess(''), 3500);
      } catch (err) {
        console.warn('Error saving personal QR:', err);
      }
    }
    setCropperSrc(null);
  };

  const handleUpdateProfileAvatar = async (e: React.ChangeEvent<HTMLInputElement>) => {
    handleAvatarFileSelected(e);
  };

  const handleUpdatePersonalQr = async (e: React.ChangeEvent<HTMLInputElement>) => {
    handlePersonalQrFileSelected(e);
  };

  const handleSaveProfileSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    setProfileSaveSuccess('');
    setProfileSaveError('');

    try {
      // Validate mobile numbers
      const cleanMobile = editMobile.replace(/[^0-9]/g, '');
      if (cleanMobile.length > 0 && cleanMobile.length < 10) {
        setProfileSaveError('कृपया मान्य 10-अंकों का मोबाइल नंबर दर्ज करें।');
        setIsSavingProfile(false);
        return;
      }

      const cleanWhatsapp = editWhatsapp.replace(/[^0-9]/g, '');
      if (cleanWhatsapp.length > 0 && cleanWhatsapp.length < 10) {
        setProfileSaveError('कृपया मान्य 10-अंकों का व्हाट्सएप नंबर दर्ज करें।');
        setIsSavingProfile(false);
        return;
      }

      // Unique @username validation
      const cleanUsername = editUsername
        .trim()
        .replace(/^@+/, '')
        .replace(/[^a-zA-Z0-9_.-]/g, '')
        .slice(0, 32);
      if (cleanUsername) {
        if (cleanUsername.length < 3) {
          setProfileSaveError('यूज़रनेम कम से कम 3 अक्षरों का होना चाहिए।');
          setIsSavingProfile(false);
          return;
        }
        const lower = cleanUsername.toLowerCase();
        const takenLocally = StorageService.getMembers().some(
          (m) =>
            m.accId !== currentUser.accId &&
            (m.usernameLower || m.username || '').trim().toLowerCase() === lower
        );
        if (takenLocally) {
          setProfileSaveError(`@${cleanUsername} पहले से किसी अन्य सदस्य के पास है। कृपया नया यूज़रनेम चुनें।`);
          setIsSavingProfile(false);
          return;
        }
        const availableInCloud = await FirestoreService.isUsernameAvailable(cleanUsername, currentUser.accId);
        if (!availableInCloud) {
          setProfileSaveError(`@${cleanUsername} पहले से रजिस्टर्ड है। कृपया दूसरा यूज़रनेम चुनें।`);
          setIsSavingProfile(false);
          return;
        }
      }

      // Track individual field changes for Admin Audit Log
      const changes: ProfileFieldChange[] = [];

      const checkFieldChange = (field: string, fieldLabel: string, oldVal?: string, newVal?: string) => {
        const o = (oldVal || '').trim();
        const n = (newVal || '').trim();
        if (o !== n) {
          changes.push({
            field,
            fieldLabel,
            oldValue: o || '(खाली / Not Set)',
            newValue: n || '(हटाया गया / Removed)',
          });
        }
      };

      checkFieldChange('fullName', 'पूरा नाम (Full Name)', currentUser.fullName, editFullName);
      checkFieldChange('username', 'यूनिक यूज़रनेम (@Username)', currentUser.username, cleanUsername);
      checkFieldChange('mobile', 'मोबाइल नंबर (Mobile Number)', currentUser.mobile, editMobile);
      checkFieldChange('whatsapp', 'व्हाट्सएप नंबर (WhatsApp Number)', currentUser.whatsapp, editWhatsapp);
      checkFieldChange('telegram', 'टेलीग्राम लिंक / यूज़रनेम (Telegram)', currentUser.telegram, editTelegram);
      checkFieldChange('email', 'ईमेल आईडी (Email ID)', currentUser.email, editEmail);
      checkFieldChange('qualification', 'योग्यता (Qualification)', currentUser.qualification, editQualification);
      checkFieldChange('state', 'राज्य (State)', currentUser.state, editState);
      checkFieldChange('city', 'शहर (City)', currentUser.city, editCity);
      checkFieldChange('pincode', 'पिनकोड (Pincode)', currentUser.pincode, editPincode);
      checkFieldChange('address', 'पूरा पता (Full Address)', currentUser.address, editAddress);
      checkFieldChange('profileLink', 'पर्सनल प्रोफाइल लिंक (Profile Link)', currentUser.profileLink, profileLinkInput);
      checkFieldChange('payoutUpiId', 'पेआउट UPI आईडी (Payout UPI)', currentUser.payoutDetails?.upiId, payoutUpiId);
      checkFieldChange('payoutHolderName', 'खाताधारक का नाम (Beneficiary Name)', currentUser.payoutDetails?.holderName, payoutHolderName);
      checkFieldChange('payoutBankName', 'बैंक का नाम (Bank Name)', currentUser.payoutDetails?.bankName, payoutBankName);
      checkFieldChange('payoutAccountNumber', 'बैंक खाता संख्या (Account No.)', currentUser.payoutDetails?.accountNumber, payoutAccountNumber);
      checkFieldChange('payoutIfsc', 'IFSC कोड (IFSC Code)', currentUser.payoutDetails?.ifsc, payoutIfsc);

      // Check avatar or QR changes
      if ((profileAvatar || '') !== (currentUser.avatarUrl || '')) {
        changes.push({
          field: 'avatarUrl',
          fieldLabel: 'प्रोफाइल फोटो (Profile DP)',
          oldValue: currentUser.avatarUrl ? 'पुरानी फोटो सेट थी' : 'कोई फोटो नहीं थी',
          newValue: profileAvatar ? 'नई प्रोफाइल फोटो सेट की गई' : 'फोटो हटाई गई',
        });
      }

      if ((personalQrInput || '') !== (currentUser.personalQrUrl || '')) {
        changes.push({
          field: 'personalQrUrl',
          fieldLabel: 'पर्सनल QR कोड इमेज (Personal QR)',
          oldValue: currentUser.personalQrUrl ? 'पुराना QR कोड था' : 'कोई QR कोड नहीं था',
          newValue: personalQrInput ? 'नया QR कोड सेट किया गया' : 'QR कोड हटाया गया',
        });
      }

      let newAuditLog: ProfileEditAuditLog | null = null;
      if (changes.length > 0) {
        newAuditLog = {
          id: `audit-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
          accId: currentUser.accId,
          memberName: editFullName.trim() || currentUser.fullName,
          timestamp: new Date().toISOString(),
          changes: changes,
        };
        StorageService.saveAuditLog(newAuditLog);
      }

      const existingHistory = currentUser.editHistory || [];
      const updatedHistory = newAuditLog ? [newAuditLog, ...existingHistory] : existingHistory;

      const updates: Partial<Member> = {
        fullName: editFullName.trim() || currentUser.fullName,
        ...(cleanUsername ? { username: cleanUsername, usernameLower: cleanUsername.toLowerCase() } : {}),
        mobile: editMobile.trim() || currentUser.mobile,
        whatsapp: editWhatsapp.trim() || currentUser.whatsapp,
        telegram: editTelegram.trim() || undefined,
        email: editEmail.trim(),
        qualification: editQualification.trim(),
        state: editState.trim(),
        city: editCity.trim(),
        pincode: editPincode.trim(),
        address: editAddress.trim(),
        avatarUrl: profileAvatar || undefined,
        profileLink: profileLinkInput.trim() || undefined,
        personalQrUrl: personalQrInput || undefined,
        privacySettings: privacySettings,
        payoutDetails: {
          holderRelation: payoutHolderRelation,
          holderName: payoutHolderName.trim() || editFullName.trim() || currentUser.fullName,
          payoutMethod: payoutMethod,
          upiId: payoutUpiId.trim() || undefined,
          bankName: payoutBankName.trim() || undefined,
          accountNumber: payoutAccountNumber.trim() || undefined,
          ifsc: payoutIfsc.trim().toUpperCase() || undefined,
          updatedAt: new Date().toISOString(),
        },
        editHistory: updatedHistory,
        lastEditedAt: new Date().toISOString(),
      };

      const updated = StorageService.updateMember(currentUser.accId, updates);

      if (updated) {
        onUpdateUser(updated);
        if (changes.length > 0) {
          setProfileSaveSuccess(
            `✓ प्रोफाइल सफलतापूर्वक अपडेट हो गई! (${changes.length} बदलाव सुरक्षित किए गए और एडमिन रिकॉर्ड में दर्ज हो गए हैं)`
          );
        } else {
          setProfileSaveSuccess('✓ आपकी प्रोफाइल सेटिंग्स सुरक्षित हैं।');
        }
        setTimeout(() => setProfileSaveSuccess(''), 4500);
      }
    } catch (err) {
      console.warn('Error saving profile:', err);
      setProfileSaveError('प्रोफाइल अपडेट करने में त्रुटि आई। कृपया पुनः प्रयास करें।');
    } finally {
      setIsSavingProfile(false);
    }
  };

  // Passbook & Withdrawal Modal State
  const [showWithdrawModal, setShowWithdrawModal] = useState(false);
  const [withdrawModalTab, setWithdrawModalTab] = useState<'passbook' | 'request'>('passbook');
  const [passbookFilter, setPassbookFilter] = useState<'ALL' | 'CREDIT' | 'DEBIT'>('ALL');
  const [passbookEntries, setPassbookEntries] = useState<PassbookEntry[]>(() =>
    StorageService.getPassbookEntries(currentUser.accId)
  );
  const [withdrawAmount, setWithdrawAmount] = useState<number>(Math.min(Number(currentUser.walletBalance || 0), 500));
  const [withdrawUpi, setWithdrawUpi] = useState('');
  const [withdrawMsg, setWithdrawMsg] = useState('');
  const [withdrawError, setWithdrawError] = useState('');

  // Passbook ledger summary calculations
  const totalAddedAmount = passbookEntries
    .filter((e) => e.type === 'CREDIT' && e.status === 'COMPLETED')
    .reduce((sum, e) => sum + e.amount, 0);

  const totalWithdrawnAmount = passbookEntries
    .filter((e) => e.type === 'DEBIT' && e.status === 'COMPLETED')
    .reduce((sum, e) => sum + e.amount, 0);

  const filteredPassbookEntries = passbookEntries.filter((e) => {
    if (passbookFilter === 'CREDIT') return e.type === 'CREDIT';
    if (passbookFilter === 'DEBIT') return e.type === 'DEBIT';
    return true;
  });

  // SWIS Income Milestone Calculations
  const swisMilestones = [
    { target: 50, label: 'स्टार्टर सेवर', badge: 'Tier 1' },
    { target: 150, label: 'सिल्वर सेवर', badge: 'Tier 2' },
    { target: 300, label: 'गोल्ड अचीवर', badge: 'Tier 3' },
    { target: 500, label: 'प्लैटिनम क्लब', badge: 'Tier 4' },
    { target: 1000, label: 'डायमंड क्लब', badge: 'Tier 5' },
    { target: 2500, label: 'क्राउन मास्टर', badge: 'Tier 6' },
  ];
  const currentSwisEarnings = Number(currentUser.swisEarnings || 0);
  const nextSwisMilestone = swisMilestones.find((m) => m.target > currentSwisEarnings) || swisMilestones[swisMilestones.length - 1];
  const prevSwisTarget = swisMilestones[swisMilestones.indexOf(nextSwisMilestone) - 1]?.target || 0;
  const swisProgressPercent = Math.min(
    100,
    Math.max(
      currentSwisEarnings > 0 ? 5 : 0,
      Math.round(((currentSwisEarnings - prevSwisTarget) / (nextSwisMilestone.target - prevSwisTarget)) * 100)
    )
  );
  const swisRemaining = Math.max(0, Number((nextSwisMilestone.target - currentSwisEarnings).toFixed(2)));

  // TWIS Income Milestone Calculations
  const twisMilestones = [
    { count: 2, earnings: 300, label: 'लागत वसूल हीरो (Break-even)', badge: 'Level 1', perk: 'फीस पूरी वापस + ₹51 शुद्ध लाभ' },
    { count: 5, earnings: 750, label: 'स्टार प्रमोटर', badge: 'Level 2', perk: '₹750 डायरेक्ट पेआउट' },
    { count: 10, earnings: 1500, label: 'ब्रॉन्ज लीडर', badge: 'Level 3', perk: '₹1,500 डायरेक्ट पेआउट' },
    { count: 25, earnings: 3750, label: 'सिल्वर मेंटर', badge: 'Level 4', perk: '₹3,750 डायरेक्ट पेआउट' },
    { count: 50, earnings: 7500, label: 'गोल्ड एम्बेसडर', badge: 'Level 5', perk: '₹7,500 डायरेक्ट पेआउट' },
    { count: 100, earnings: 15000, label: 'क्राउन डायरेक्टर', badge: 'Level 6', perk: '₹15,000 डायरेक्ट पेआउट' },
  ];
  const currentTwisCount = Number(currentUser.referralsCount || 0);
  const currentTwisEarnings = Number(currentUser.twisEarnings || (currentTwisCount * 150));
  const nextTwisMilestone = twisMilestones.find((m) => m.count > currentTwisCount) || twisMilestones[twisMilestones.length - 1];
  const prevTwisCount = twisMilestones[twisMilestones.indexOf(nextTwisMilestone) - 1]?.count || 0;
  const twisProgressPercent = Math.min(
    100,
    Math.max(
      currentTwisCount > 0 ? 5 : 0,
      Math.round(((currentTwisCount - prevTwisCount) / (nextTwisMilestone.count - prevTwisCount)) * 100)
    )
  );
  const twisRemainingCount = Math.max(0, nextTwisMilestone.count - currentTwisCount);
  const twisRemainingEarnings = twisRemainingCount * 150;

  // Referrals & Masked Privacy Modal State
  const [showReferralsPrivacyModal, setShowReferralsPrivacyModal] = useState(false);
  const [referralModalTab, setReferralModalTab] = useState<'members' | 'chart' | 'privacy'>('members');
  const [maskingEnabled, setMaskingEnabled] = useState(true);
  const [isSavingPrivacy, setIsSavingPrivacy] = useState(false);
  const [privacySaveSuccessMsg, setPrivacySaveSuccessMsg] = useState('');

  // Privacy masking helpers
  const maskUserId = (id: string) => {
    if (!id || id.length <= 6) return id;
    const start = id.slice(0, 6);
    const end = id.slice(-2);
    return `${start}****${end}`;
  };

  const maskName = (name: string) => {
    if (!name) return 'सदस्य';
    const parts = name.trim().split(/\s+/);
    return parts.map((p) => (p.length > 2 ? `${p[0]}***` : p)).join(' ');
  };

  const handleSavePrivacyDirect = async (updated: PrivacySettings) => {
    setIsSavingPrivacy(true);
    setPrivacySaveSuccessMsg('');
    try {
      const localUpdated = StorageService.updateMember(currentUser.accId, { privacySettings: updated });
      if (localUpdated) onUpdateUser(localUpdated);
      setPrivacySettings(updated);
      setPrivacySaveSuccessMsg('✓ आपकी प्राइवेसी सेटिंग्स सफलतापूर्वक सुरक्षित हो गई हैं!');
      setTimeout(() => setPrivacySaveSuccessMsg(''), 3500);
    } catch (e) {
      console.warn('Error saving privacy settings:', e);
    } finally {
      setIsSavingPrivacy(false);
    }
  };

  // Real-time Firestore subscription for this member
  useEffect(() => {
    const unsubscribe = FirestoreService.subscribeToSingleMember(currentUser.accId, (cloudUser) => {
      if (cloudUser) {
        // If status changed from pending to verified, show celebration!
        if (currentUser.status === 'pending' && cloudUser.status === 'verified') {
          try {
            confetti({
              particleCount: 150,
              spread: 80,
              origin: { y: 0.5 },
            });
          } catch {
            // ignore
          }
        }
        StorageService.setCurrentUser(cloudUser);
        onUpdateUser(cloudUser);
      }
    });

    return () => {
      unsubscribe();
    };
  }, [currentUser.accId, currentUser.status]);

  // Manual Check Live Status from Firestore
  const handleCheckStatus = async () => {
    setIsCheckingStatus(true);
    setStatusCheckMsg('');
    try {
      const fresh = await FirestoreService.findMemberByMobileOrEmail(currentUser.accId);
      if (fresh) {
        StorageService.setCurrentUser(fresh);
        onUpdateUser(fresh);
        if (fresh.status === 'verified') {
          setStatusCheckMsg('🎉 बधाई हो! आपका खाता एडमिन द्वारा सत्यापित (VERIFIED) कर दिया गया है!');
          try {
            confetti({ particleCount: 100, spread: 70, origin: { y: 0.6 } });
          } catch {}
        } else if (fresh.status === 'rejected') {
          setStatusCheckMsg('⚠️ खाता सत्यापन अस्वीकृत हुआ है। कृपया विवरण जांचें।');
        } else {
          setStatusCheckMsg('⏳ सत्यापन प्रक्रियाधीन है। एडमिन द्वारा UTR और रसीद का मिलान किया जा रहा है।');
        }
      } else {
        setStatusCheckMsg('क्लाउड से डेटा प्राप्त नहीं हुआ। कृपया पुनः प्रयास करें।');
      }
    } catch (e) {
      setStatusCheckMsg('क्लाउड कनेक्शन त्रुटि।');
    } finally {
      setIsCheckingStatus(false);
      setTimeout(() => setStatusCheckMsg(''), 5000);
    }
  };

  // Referrals calculation - include direct sponsored members & seed data for full visibility
  const allStoredReferrals = StorageService.getReferrals();
  const allMembers = StorageService.getMembers();

  const directSponsoredMembers = allMembers.filter(
    (m) =>
      m.accId && currentUser.accId &&
      m.accId.toUpperCase() !== currentUser.accId.toUpperCase() &&
      ((m.sponsorId && currentUser.accId && String(m.sponsorId).trim().toUpperCase() === String(currentUser.accId).trim().toUpperCase()) ||
        (currentUser.mobile && m.sponsorId && String(m.sponsorId).trim() === String(currentUser.mobile).trim()))
  );

  const existingRefMap = new Map<string, ReferralRecord>();
  allStoredReferrals
    .filter((r) => r.referrerAccId.toUpperCase() === currentUser.accId.toUpperCase())
    .forEach((r) => existingRefMap.set(r.referredAccId.toUpperCase(), r));

  directSponsoredMembers.forEach((m) => {
    if (!existingRefMap.has(m.accId.toUpperCase())) {
      existingRefMap.set(m.accId.toUpperCase(), {
        id: `ref-${m.accId}`,
        referrerAccId: currentUser.accId,
        referredAccId: m.accId,
        referredName: m.fullName,
        plan: m.plan,
        bonusAmount: 150,
        status: 'credited',
        date: m.paymentDate || m.createdAt?.split('T')[0] || '2026-10-02',
      });
    }
  });

  const referrals = Array.from(existingRefMap.values());

  // Download Recharge Guide as formatted HTML/PDF file
  const handleDownloadRechargeGuide = () => {
    const html = `<!DOCTYPE html>
<html lang="hi">
<head>
<meta charset="utf-8">
<title>ACC - 3.30% रिचार्ज कमीशन गाइड (${currentUser.accId})</title>
<style>
body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 30px; color: #1e293b; background: #fff; line-height: 1.6; max-width: 800px; margin: auto; }
.header { border-bottom: 3px solid #2874f0; padding-bottom: 16px; margin-bottom: 24px; }
.logo { font-size: 22px; font-weight: 900; color: #2874f0; }
.badge { background: #dcfce7; color: #166534; font-weight: bold; padding: 4px 10px; border-radius: 4px; font-size: 13px; display: inline-block; }
table { width: 100%; border-collapse: collapse; margin: 18px 0; }
th, td { border: 1px solid #cbd5e1; padding: 10px; text-align: left; font-size: 13px; }
th { background: #f1f5f9; font-weight: bold; }
.highlight { background: #fef9c3; font-weight: bold; }
.footer { margin-top: 40px; padding-top: 15px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; text-align: center; }
</style>
</head>
<body>
<div class="header">
  <div class="logo">ACHIEVERS CLUB COMMUNITY (ACC)</div>
  <h2>📱 3.30% फिक्स्ड रिचार्ज कमीशन सम्पूर्ण गाइड व ऑपरेटर चार्ट</h2>
  <span class="badge">SWIS • SELF WORKING INCOME SYSTEM</span>
  <p style="margin-top: 8px; color: #64748b; font-size: 12px;">विद्यार्थी: <strong>${currentUser.fullName} (${currentUser.accId})</strong></p>
</div>

<h3>1. सभी टेलीकॉम एवं DTH ऑपरेटरों पर 3.30% फिक्स्ड कमीशन</h3>
<table>
  <tr><th>ऑपरेटर सेवा</th><th>कमीशन दर</th><th>₹299 मासिक रिचार्ज</th><th>₹749 त्रैमासिक रिचार्ज</th><th>₹2999 वार्षिक रिचार्ज</th></tr>
  <tr class="highlight"><td>Jio Prepaid & Postpaid</td><td>3.30% फिक्स्ड</td><td>₹9.86 कमीशन</td><td>₹24.71 कमीशन</td><td>₹98.96 कमीशन</td></tr>
  <tr class="highlight"><td>Airtel Prepaid & Postpaid</td><td>3.30% फिक्स्ड</td><td>₹9.86 कमीशन</td><td>₹24.71 कमीशन</td><td>₹98.96 कमीशन</td></tr>
  <tr class="highlight"><td>Vi (Vodafone Idea)</td><td>3.30% फिक्स्ड</td><td>₹9.86 कमीशन</td><td>₹24.71 कमीशन</td><td>₹98.96 कमीशन</td></tr>
  <tr class="highlight"><td>BSNL Prepaid & Postpaid</td><td>3.30% फिक्स्ड</td><td>₹9.86 कमीशन</td><td>₹24.71 कमीशन</td><td>₹98.96 कमीशन</td></tr>
  <tr class="highlight"><td>DTH (Tata Play, Dish TV, Sun, D2H)</td><td>3.30% फिक्स्ड</td><td>₹9.86 (₹299)</td><td>₹24.71 (₹749)</td><td>-</td></tr>
</table>

<h3>2. Google Pay / PhonePe vs ACC Real App का अंतर</h3>
<table>
  <tr><th>फीचर</th><th>PhonePe / Google Pay</th><th>ACC Real App</th></tr>
  <tr><td>अतिरिक्त सुविधा शुल्क</td><td>₹2 से ₹3 अतिरिक्त कटते हैं</td><td>₹0.00 (शून्य एक्स्ट्रा चार्ज)</td></tr>
  <tr><td>रिचार्ज कमीशन</td><td>शून्य (₹0.00)</td><td>3.30% सीधा आपके वॉलेट में तुरंत जमा</td></tr>
  <tr><td>दैनिक कमाई निकासी</td><td>लागू नहीं</td><td>सीधे UPI द्वारा बैंक खाते में तुरंत निकासी</td></tr>
</table>

<h3>3. रिचार्ज करने की 5-स्टेप सरल विधि</h3>
<ol>
  <li><strong>स्टेप 1:</strong> ACC अधिकृत Android ऐप खोलें और अपनी 🆔 <strong>${currentUser.accId}</strong> से लॉगिन करें।</li>
  <li><strong>स्टेप 2:</strong> 'Recharge & Bill' विकल्प चुनें एवं ग्राहक/दोस्त का 10-अंकों का मोबाइल नंबर दर्ज करें।</li>
  <li><strong>स्टेप 3:</strong> ऑपरेटर व सर्कल स्वतः चयनित होगा, प्लान चुनें (उदा. ₹299 या ₹749)।</li>
  <li><strong>स्टेप 4:</strong> किसी भी UPI ऐप (GPay/PhonePe/Paytm) से सुरक्षित भुगतान करें।</li>
  <li><strong>स्टेप 5:</strong> रिचार्ज सफल होते ही 3.30% कमीशन आपके वॉलेट में तुरंत जमा हो जाएगा।</li>
</ol>

<div class="footer">
  Achievers Club Community • Helpline: +91 8877490845 • www.achieversclub.in<br>
  Start Young, Retire Young • Zero Investment Work Portal
</div>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ACC_3.30_Recharge_Commission_Guide_${currentUser.accId}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Download Daily Work Manual as formatted HTML/PDF file
  const handleDownloadDailyWorkManual = () => {
    const html = `<!DOCTYPE html>
<html lang="hi">
<head>
<meta charset="utf-8">
<title>ACC - डेली 15-30 मिनट मोबाइल वर्क मैनुअल (${currentUser.accId})</title>
<style>
body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 30px; color: #1e293b; background: #fff; line-height: 1.6; max-width: 800px; margin: auto; }
.header { border-bottom: 3px solid #16a34a; padding-bottom: 16px; margin-bottom: 24px; }
.logo { font-size: 22px; font-weight: 900; color: #16a34a; }
.badge { background: #e0e7ff; color: #3730a3; font-weight: bold; padding: 4px 10px; border-radius: 4px; font-size: 13px; display: inline-block; }
.routine-box { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; padding: 14px; margin: 12px 0; }
.time-badge { background: #2874f0; color: #fff; font-weight: bold; padding: 2px 8px; border-radius: 4px; font-size: 12px; }
.script-box { background: #eef2ff; border-left: 4px solid #4f46e5; padding: 12px; margin: 10px 0; font-size: 12px; border-radius: 0 6px 6px 0; }
.footer { margin-top: 40px; padding-top: 15px; border-top: 1px solid #e2e8f0; font-size: 11px; color: #64748b; text-align: center; }
</style>
</head>
<body>
<div class="header">
  <div class="logo">ACHIEVERS CLUB COMMUNITY (ACC)</div>
  <h2>💼 डेली सेल्फ वर्क मैनुअल (15-30 मिनट दैनिक मोबाइल ब्लूप्रिंट)</h2>
  <span class="badge">STUDENT POCKET MONEY BLUEPRINT • ₹300-₹1500 DAILY</span>
  <p style="margin-top: 8px; color: #64748b; font-size: 12px;">विद्यार्थी: <strong>${currentUser.fullName} (${currentUser.accId})</strong></p>
</div>

<h3>📅 दैनिक 3-टाइम रूटीन (15-30 मिनट दैनिक ब्लूप्रिंट)</h3>

<div class="routine-box">
  <span class="time-badge">सुबह 8:00 AM - 8:15 AM (15 मिनट)</span>
  <h4>1. स्टेटस अपडेट व दिन की शुरुआत</h4>
  <ul>
    <li>WhatsApp स्टेटस पर SWIS रिचार्ज बचत या TWIS ₹150 अर्निंग प्रूफ पोस्टर लगाएं।</li>
    <li>अपने कॉलेज/कोचिंग ग्रुप्स में अपना रेफरल लिंक (www.achieversclub.in/?sponsor=${currentUser.accId}) शेयर करें।</li>
  </ul>
</div>

<div class="routine-box">
  <span class="time-badge">दोपहर 1:00 PM - 1:10 PM (10 मिनट)</span>
  <h4>2. कॉलेज लंच ब्रेक - रिस्पॉन्स व क्वेरी समाधान</h4>
  <ul>
    <li>जिन दोस्तों ने स्टेटस देखकर पूछा "यह क्या है?", उन्हें रेडी-मेड 3-लाइन स्क्रिप्ट भेजें।</li>
    <li>उन्हें बताएं कि वे अपने फोन के रिचार्ज पर 3.30% बचा सकते हैं और दोस्तों को रेफर करके ₹150 कमा सकते हैं।</li>
  </ul>
</div>

<div class="routine-box">
  <span class="time-badge">रात 8:00 PM - 8:15 PM (15 मिनट)</span>
  <h4>3. एक्टिवेशन फॉलो-अप एवं वॉलेट निकासी</h4>
  <ul>
    <li>दिलचस्पी रखने वाले दोस्तों को अपनी Sponsor ID: <strong>${currentUser.accId}</strong> से ₹249 एक्टिवेशन पूरा कराएं।</li>
    <li>प्रति एक्टिवेशन ₹150 बोनस तुरंत वॉलेट में चेक करें और UPI द्वारा बैंक में निकालें।</li>
  </ul>
</div>

<h3>📢 3 रेडी-मेड वायरल मैसेज स्क्रिप्ट्स</h3>
<div class="script-box">
  <strong>स्क्रिप्ट 1 (कॉलेज दोस्तों के लिए):</strong><br>
  "नमस्ते भाई! मैं कॉलेज के साथ अपने फोन से 15-20 मिनट काम करके अपनी पॉकेट मनी कमा रहा हूँ। PhonePe/GPay के एक्स्ट्रा चार्ज से बचकर रिचार्ज पर 3.30% कमीशन मिलता है और हर दोस्त को जोड़ने पर सीधा ₹150 बैंक में आता है। तू भी देख ले: www.achieversclub.in/?sponsor=${currentUser.accId} (Sponsor ID: ${currentUser.accId})"
</div>

<div class="script-box">
  <strong>स्क्रिप्ट 2 (रिचार्ज डिस्काउंट के लिए - परिवार व पड़ोसी):</strong><br>
  "नमस्ते! अगर आप अपने घर के Jio, Airtel, Vi या BSNL का रिचार्ज कराते हैं, तो PhonePe या GPay के ₹2-₹3 एक्स्ट्रा चार्ज मत दीजिए। ACC पर सीधा 3.30% कैशबैक मिलता है। मुझसे करवाएं या खुद अपनी ID बना लें: www.achieversclub.in/?sponsor=${currentUser.accId}"
</div>

<div class="footer">
  Achievers Club Community • Start Young, Retire Young • www.achieversclub.in
</div>
</body>
</html>`;
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `ACC_Daily_Work_Manual_${currentUser.accId}.html`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyLink = () => {
    const link = `${getAppBaseUrl()}/?sponsor=${currentUser.accId}`;
    navigator.clipboard.writeText(link);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleCopyId = () => {
    navigator.clipboard.writeText(currentUser.accId);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const handleShareWhatsApp = () => {
    const link = `${getAppBaseUrl()}/?sponsor=${currentUser.accId}`;
    const text = encodeURIComponent(
      `नमस्ते! मैंने Achievers Club Community (ACC) जॉइन किया है जहाँ मोबाइल रिचार्ज पर 3.30% फिक्स्ड कमीशन और हर रेफरल पर ₹150 डायरेक्ट इनकम मिलती है।\n\nमेरी Sponsor ID: ${currentUser.accId}\nजॉइन करने का लिंक:\n${link}\n\nStart Young, Retire Young! 🔥`
    );
    openExternalUrl(`https://api.whatsapp.com/send?text=${text}`);
  };

  const handleRequestWithdrawal = (e: React.FormEvent) => {
    e.preventDefault();
    setWithdrawError('');
    setWithdrawMsg('');

    if (currentUser.status !== 'verified') {
      setWithdrawError('केवल एडमिन द्वारा सत्यापित सदस्य ही निकासी कर सकते हैं।');
      return;
    }

    if (withdrawAmount < 100) {
      setWithdrawError('न्यूनतम निकासी राशि ₹100 है।');
      return;
    }
    if (withdrawAmount > currentUser.walletBalance) {
      setWithdrawError('वॉलेट में पर्याप्त बैलेंस नहीं है!');
      return;
    }
    if (!withdrawUpi.trim() || !withdrawUpi.includes('@')) {
      setWithdrawError('कृपया मान्य UPI ID दर्ज करें (उदा. yourname@okaxis)');
      return;
    }

    const res = StorageService.requestWithdrawal({
      accId: currentUser.accId,
      memberName: currentUser.fullName,
      amount: withdrawAmount,
      method: 'UPI',
      upiId: withdrawUpi.trim(),
    });

    if ('error' in res) {
      setWithdrawError(res.error);
    } else {
      setWithdrawMsg('✓ निकासी अनुरोध सफलतापूर्वक सबमिट हो गया! राशि पासबुक लेजर में दर्ज हो गई है।');
      const updated = StorageService.getMembers().find((m) => m.accId === currentUser.accId);
      if (updated) onUpdateUser(updated);

      setPassbookEntries(StorageService.getPassbookEntries(currentUser.accId));

      setTimeout(() => {
        setWithdrawModalTab('passbook');
        setWithdrawMsg('');
      }, 1500);
    }
  };

  // =========================================================================
  // VIEW 1: LOCKED / PENDING VERIFICATION SCREEN
  // If user has not been approved by admin, they cannot access the operations
  // =========================================================================
  if (currentUser.status === 'pending') {
    return (
      <div className="max-w-4xl mx-auto space-y-6 animate-fadeIn py-2">
        {/* Main Status Header */}
        <div className="bg-gradient-to-r from-amber-500 via-amber-600 to-yellow-600 text-white rounded-2xl p-6 sm:p-8 shadow-lg relative overflow-hidden">
          <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                {currentUser.avatarUrl ? (
                  <img
                    src={currentUser.avatarUrl}
                    alt={currentUser.fullName}
                    className="w-16 h-16 rounded-2xl object-cover border-2 border-white/50 shadow-md"
                  />
                ) : (
                  <div className="w-16 h-16 rounded-2xl bg-white/20 backdrop-blur-xs text-white flex items-center justify-center font-black text-2xl shadow-inner border border-white/30">
                    <User className="w-8 h-8 text-amber-100" />
                  </div>
                )}
                <label
                  className="absolute -bottom-1 -right-1 bg-white hover:bg-slate-100 text-amber-900 p-1.5 rounded-full shadow-md cursor-pointer border border-amber-300 transition"
                  title="प्रोफाइल फोटो अपलोड करें / बदलें"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <input type="file" accept="image/*" onChange={handleUpdateProfileAvatar} className="hidden" />
                </label>
              </div>
              <div>
                <span className="text-[11px] font-black uppercase tracking-widest bg-amber-950/40 text-amber-200 px-3 py-1 rounded-full border border-amber-300/30 inline-block mb-1.5">
                  सुरक्षा लॉक • सत्यापन प्रक्रियाधीन
                </span>
                <h2 className="text-xl sm:text-2xl font-black font-display text-white">
                  नमस्ते, {currentUser.fullName}
                </h2>
                <div className="flex items-center gap-2 mt-1">
                  <span className="text-xs text-amber-100">आपकी यूनिक 🆔:</span>
                  <span className="font-mono-acc font-black text-white text-sm bg-black/30 px-2.5 py-0.5 rounded border border-white/30">
                    {currentUser.accId}
                  </span>
                  <button
                    onClick={handleCopyId}
                    className="text-amber-200 hover:text-white p-1 transition"
                    title="Copy Member ID"
                  >
                    {copiedId ? <CheckCircle2 className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4" />}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2 w-full md:w-auto">
              <button
                onClick={handleCheckStatus}
                disabled={isCheckingStatus}
                className="px-4 py-2.5 bg-white hover:bg-slate-50 text-amber-900 font-bold text-xs rounded-lg shadow-md flex items-center justify-center gap-2 transition disabled:opacity-75 cursor-pointer"
              >
                <RefreshCw className={`w-4 h-4 ${isCheckingStatus ? 'animate-spin text-amber-700' : ''}`} />
                <span>{isCheckingStatus ? 'जांच हो रही है...' : '🔄 स्थिति चेक करें'}</span>
              </button>
              {onNavigateToClub && (
                <button
                  type="button"
                  onClick={onNavigateToClub}
                  className="px-4 py-2.5 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 text-white font-black text-xs rounded-lg shadow-md flex items-center justify-center gap-1.5 transition cursor-pointer"
                >
                  <Gamepad2 className="w-4 h-4 text-yellow-300" />
                  <span>🎮 WePlay पार्टी व गेम्स खोलें</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {statusCheckMsg && (
          <div className="p-3.5 bg-blue-50 border border-blue-200 text-[#2874f0] text-xs font-bold rounded-xl flex items-center gap-2 animate-fadeIn shadow-xs">
            <Clock className="w-4 h-4 shrink-0" />
            <span>{statusCheckMsg}</span>
          </div>
        )}

        {/* 4-Step Verification Timeline */}
        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs space-y-4">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2 border-b border-gray-100 pb-3">
            <ShieldCheck className="w-4 h-4 text-[#2874f0]" />
            <span>खाता सक्रियता व सत्यापन प्रगति (Account Verification Flow)</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl space-y-1">
              <div className="flex items-center gap-1.5 text-emerald-700 font-bold text-xs">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>चरण 1: रजिस्ट्रेशन</span>
              </div>
              <p className="text-[11px] text-slate-600">व्यक्तिगत जानकारी पूर्ण</p>
            </div>

            <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl space-y-1">
              <div className="flex items-center gap-1.5 text-emerald-700 font-bold text-xs">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>चरण 2: ₹249 भुगतान</span>
              </div>
              <p className="text-[11px] text-slate-600">UTR: {currentUser.utrNumber}</p>
            </div>

            <div className="p-3.5 bg-amber-50 border-2 border-amber-400 rounded-xl space-y-1 shadow-xs animate-pulse">
              <div className="flex items-center gap-1.5 text-amber-800 font-black text-xs">
                <Clock className="w-4 h-4 shrink-0" />
                <span>चरण 3: एडमिन सत्यापन</span>
              </div>
              <p className="text-[11px] text-amber-900 font-semibold">स्क्रीनशॉट जांच जारी ⏳</p>
            </div>

            <div className="p-3.5 bg-slate-50 border border-gray-200 rounded-xl space-y-1 opacity-75">
              <div className="flex items-center gap-1.5 text-slate-500 font-bold text-xs">
                <Lock className="w-4 h-4 shrink-0" />
                <span>चरण 4: पूर्ण एक्सेस</span>
              </div>
              <p className="text-[11px] text-slate-500">डैशबोर्ड, किट व Real App</p>
            </div>
          </div>

          <div className="bg-amber-50/70 border border-amber-200 rounded-xl p-4 text-xs text-slate-700 space-y-2">
            <p className="font-semibold text-amber-950">
              📌 महत्वपूर्ण सूचना (Security Notice):
            </p>
            <p className="leading-relaxed">
              अचीवर्स क्लब कम्युनिटी में उच्च सुरक्षा बनाए रखने के लिए, जब तक एडमिन द्वारा आपके <strong>₹249 One-Time Joining Charge</strong> और <strong>12-अंकों के UTR नंबर</strong> का मिलान बैंक स्टेटमेंट से नहीं हो जाता, आपका डैशबोर्ड सुरक्षित रूप से लॉक रहेगा।
            </p>
            <p className="leading-relaxed text-slate-600">
              जैसे ही एडमिन पैनल से आपका खाता स्वीकृत होगा, आपका यह डैशबोर्ड अपने आप अनलॉक हो जाएगा और आपको Real App Link व डिजिटल आईडी कार्ड डाउनलोड की पूरी सुविधा मिल जाएगी।
            </p>
          </div>
        </div>

        {/* Registered Details & Uploaded Screenshot Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* User Details */}
          <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4 shadow-xs">
            <h4 className="text-sm font-black text-slate-900 flex items-center gap-2 border-b border-gray-100 pb-3">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>आपके द्वारा सबमिट किया गया विवरण</span>
            </h4>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg">
                <span className="text-slate-500">सदस्य का नाम:</span>
                <span className="font-bold text-slate-900">{currentUser.fullName}</span>
              </div>

              <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg">
                <span className="text-slate-500">पंजीकृत मोबाइल:</span>
                <span className="font-mono-acc font-bold text-slate-900">{currentUser.mobile}</span>
              </div>

              <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg">
                <span className="text-slate-500">सिस्टम प्लान:</span>
                <span className="font-bold text-emerald-700">{currentUser.plan} Plan</span>
              </div>

              <div className="flex items-center justify-between p-2.5 bg-slate-50 rounded-lg">
                <span className="text-slate-500">Sponsor ID:</span>
                <span className="font-mono-acc font-semibold text-slate-800">{currentUser.sponsorId}</span>
              </div>

              <div className="flex items-center justify-between p-2.5 bg-blue-50 border border-blue-200 rounded-lg">
                <span className="text-[#2874f0] font-semibold">UPI UTR नंबर:</span>
                <span className="font-mono-acc font-black text-[#2874f0]">{currentUser.utrNumber}</span>
              </div>
            </div>
          </div>

          {/* Screenshot Preview */}
          <div className="bg-white border border-gray-200 rounded-2xl p-6 space-y-4 shadow-xs flex flex-col justify-between">
            <div>
              <h4 className="text-sm font-black text-slate-900 flex items-center gap-2 border-b border-gray-100 pb-3">
                <CreditCard className="w-4 h-4 text-[#2874f0]" />
                <span>अपलोड की गई पेमेंट रसीद (Payment Receipt)</span>
              </h4>

              {currentUser.paymentScreenshotUrl ? (
                <div className="mt-3 text-center space-y-2">
                  <div className="max-h-56 overflow-hidden rounded-xl border border-gray-200 bg-slate-50 p-2 inline-block shadow-xs">
                    <img
                      src={currentUser.paymentScreenshotUrl}
                      alt="Uploaded Payment Receipt"
                      className="max-h-48 rounded object-contain mx-auto"
                    />
                  </div>
                  <span className="text-[11px] text-emerald-700 font-bold block flex items-center justify-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> स्क्रीनशॉट सुरक्षित रूप से जमा है
                  </span>
                </div>
              ) : (
                <div className="p-6 text-center text-xs text-amber-700 bg-amber-50 rounded-xl mt-3">
                  रसीद लोड हो रही है...
                </div>
              )}
            </div>

            {/* Fast Track WhatsApp & Telegram Buttons */}
            <div className="pt-4 border-t border-gray-100 space-y-2">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <a
                  href={`https://api.whatsapp.com/send?phone=${(siteConfig.whatsappNumber || '+91 8877490845').replace(/[^0-9]/g, '')}&text=${encodeURIComponent(
                    `नमस्ते एडमिन! मैंने Achievers Club Community में ₹249 का रजिस्ट्रेशन किया है।\n\n🆔 Member ID: ${currentUser.accId}\n👤 Name: ${currentUser.fullName}\n📱 Mobile: ${currentUser.mobile}\n💼 Plan: ${currentUser.plan}\n💳 UTR Number: ${currentUser.utrNumber}\n\nकृपया मेरा खाता वेरीफाई करके Real App Link व डैशबोर्ड अनलॉक करें। धन्यवाद!`
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-md transition"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>WhatsApp पर वेरीफाई करवाएं</span>
                </a>

                <a
                  href={siteConfig.telegramLink || 'https://t.me/NEWUSERHELPLINE'}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 bg-[#229ED9] hover:bg-[#1a85b9] text-white font-bold text-xs rounded-xl flex items-center justify-center gap-2 shadow-md transition"
                >
                  <Send className="w-4 h-4" />
                  <span>Telegram सपोर्ट (@NEWUSERHELPLINE)</span>
                </a>
              </div>

              <div className="text-center pt-1 text-[11px] text-slate-500">
                Full Support Desk: <a href={`mailto:${siteConfig.officialEmail || 'newuserhelpline@gmail.com'}`} className="text-[#2874f0] font-bold underline">{siteConfig.officialEmail || 'newuserhelpline@gmail.com'}</a>
              </div>
            </div>
          </div>
        </div>

        {/* WhatsApp Style DP / QR Image Cropper Modal */}
        {cropperSrc && (
          <ImageCropperModal
            imageSrc={cropperSrc}
            initialShape={cropperShape}
            title={cropperTitle}
            subtitle={
              cropperShape === 'circle'
                ? 'WhatsApp DP की तरह फोटो को ड्रैग, ज़ूम और रोटेट करके सही फ्रेम में सेट करें'
                : 'QR कोड को सही चौकोर फ्रेम में ड्रैग और ज़ूम करके एडजस्ट करें'
            }
            onCropComplete={handleCropperComplete}
            onCancel={() => setCropperSrc(null)}
          />
        )}
      </div>
    );
  }

  // =========================================================================
  // VIEW 2: REJECTED SCREEN
  // =========================================================================
  if (currentUser.status === 'rejected') {
    return (
      <div className="max-w-2xl mx-auto space-y-6 animate-fadeIn py-6">
        <div className="bg-red-50 border-2 border-red-300 rounded-2xl p-6 sm:p-8 text-center space-y-4 shadow-sm">
          <div className="w-16 h-16 rounded-full bg-red-100 text-red-600 mx-auto flex items-center justify-center border-2 border-red-300">
            <AlertCircle className="w-8 h-8" />
          </div>

          <div>
            <span className="text-xs font-bold text-red-700 uppercase tracking-widest bg-red-100 px-3 py-1 rounded-full">
              सत्यापन अस्वीकृत (Verification Rejected)
            </span>
            <h2 className="text-xl font-black font-display text-slate-900 mt-2">
              आपके आवेदन को अस्वीकृत किया गया है
            </h2>
          </div>

          <div className="bg-white p-4 rounded-xl border border-red-200 text-left space-y-1.5 shadow-xs">
            <span className="text-xs font-bold text-red-800 block">एडमिन द्वारा दिया गया कारण:</span>
            <p className="text-xs text-slate-800 font-semibold leading-relaxed">
              {currentUser.rejectionReason || 'अमान्य UTR नंबर अथवा भुगतान स्क्रीनशॉट की पुष्टि नहीं हो सकी।'}
            </p>
          </div>

          <p className="text-xs text-slate-600 leading-relaxed max-w-md mx-auto">
            यदि आपने सही ₹249 का भुगतान किया है, तो कृपया नीचे दिए गए व्हाट्सएप लिंक पर अपनी पेमेंट रसीद पुनः भेजें ताकि एडमिन मैन्युअल रूप से जांच करके आपका खाता सक्रिय कर सकें।
          </p>

          <a
            href={`https://api.whatsapp.com/send?phone=918877490845&text=${encodeURIComponent(
              `नमस्ते एडमिन, मेरी 🆔 ${currentUser.accId} (UTR: ${currentUser.utrNumber}) का सत्यापन अस्वीकृत हुआ है। कृपया मेरी पेमेंट रसीद की पुनः जांच करें।`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-md transition"
          >
            <MessageCircle className="w-4 h-4" />
            <span>WhatsApp सहायता (+91 8877490845)</span>
          </a>
        </div>
      </div>
    );
  }

  // =========================================================================
  // VIEW 3: FULL VERIFIED OPERATIONAL DASHBOARD (WePlay Default + ACC Earning Hub)
  // Only accessible when status === 'verified'
  // =========================================================================
  return (
    <div className="max-w-6xl w-full mx-auto flex-1 min-h-0 flex flex-col gap-1.5 sm:gap-2 animate-fadeIn overflow-hidden">
      {/* Unified Symmetric 8-Tile Post-Login Command Grid (Identical 2x4 on Mobile, 1x8 on Desktop) */}
      <div className="bg-white/95 backdrop-blur-md rounded-2xl border border-slate-200 p-1.5 sm:p-2 shadow-sm shrink-0">
        <div className="grid grid-cols-4 sm:grid-cols-8 gap-1 sm:gap-1.5">
          <button
            type="button"
            onClick={() => setDashboardMode('weplay')}
            className={`py-1.5 px-1 rounded-xl text-[9.5px] sm:text-[11px] font-black flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 transition cursor-pointer min-w-0 ${
              dashboardMode === 'weplay'
                ? 'bg-gradient-to-r from-violet-600 via-fuchsia-600 to-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-full">क्लब & गेम्स</span>
          </button>

          <button
            type="button"
            onClick={() => setDashboardMode('moments')}
            className={`py-1.5 px-1 rounded-xl text-[9.5px] sm:text-[11px] font-black flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 transition cursor-pointer min-w-0 ${
              dashboardMode === 'moments'
                ? 'bg-gradient-to-r from-sky-600 to-blue-700 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-full">मोमेंट्स</span>
          </button>

          <button
            type="button"
            onClick={() => setDashboardMode('earning')}
            className={`py-1.5 px-1 rounded-xl text-[9.5px] sm:text-[11px] font-black flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 transition cursor-pointer min-w-0 ${
              dashboardMode === 'earning'
                ? 'bg-gradient-to-r from-[#2874f0] to-indigo-700 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <Briefcase className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-full">₹{(Number(currentUser.walletBalance) || 0).toFixed(0)} हब</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDashboardMode('earning');
              handleSelectTab('profile', false);
            }}
            className="py-1.5 px-1 rounded-xl bg-orange-50 hover:bg-orange-100 text-orange-700 border border-orange-200 text-[9.5px] sm:text-[11px] font-black flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 transition cursor-pointer min-w-0"
          >
            <Edit3 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-full">प्रोफाइल</span>
          </button>

          <button
            type="button"
            onClick={() => (onNavigateToChat ? onNavigateToChat() : handleSelectTab('support_chat'))}
            className="py-1.5 px-1 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 text-[9.5px] sm:text-[11px] font-black flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 transition cursor-pointer min-w-0"
          >
            <Users className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-full">फ्रेंड्स/चैट</span>
          </button>

          <button
            type="button"
            onClick={() => (onOpenBgCustomizer ? onOpenBgCustomizer() : setDashboardMode('earning'))}
            className="py-1.5 px-1 rounded-xl bg-fuchsia-50 hover:bg-fuchsia-100 text-fuchsia-700 border border-fuchsia-200 text-[9.5px] sm:text-[11px] font-black flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 transition cursor-pointer min-w-0"
          >
            <Palette className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-full">थीम / BG</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (onNavigateToAddMember) onNavigateToAddMember();
              else setShowAddMemberModal(true);
            }}
            className="py-1.5 px-1 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[9.5px] sm:text-[11px] font-black flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 transition cursor-pointer shadow-xs min-w-0"
          >
            <UserPlus className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-full">सदस्य जोड़ें</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setDashboardMode('earning');
              handleSelectTab('idcard');
            }}
            className="py-1.5 px-1 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[9.5px] sm:text-[11px] font-black flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 transition cursor-pointer min-w-0"
          >
            <CreditCard className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate max-w-full">डिजिटल ID</span>
          </button>
        </div>
      </div>

      {/* Compact Daily Attendance & Streak Reward Bar */}
      <DailyAttendanceCard currentUser={currentUser} compactStrip={true} />

      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
      {dashboardMode === 'weplay' ? (
        <PartyClubAndGamesHub
          currentUser={currentUser}
          onGoToLogin={() => {}}
          onGoToRegister={() => (onNavigateToAddMember ? onNavigateToAddMember() : setShowAddMemberModal(true))}
          embeddedInDashboard={true}
          unreadNotifications={unreadAdminCount}
          walletBalance={currentUser.walletBalance}
          onOpenNotifications={() => setShowNotificationModal(true)}
          onOpenWallet={() => {
            setWithdrawModalTab('passbook');
            setShowWithdrawModal(true);
          }}
          onOpenEarningHub={() => setDashboardMode('earning')}
          onOpenDigitalId={() => {
            setDashboardMode('earning');
            handleSelectTab('idcard');
          }}
          onOpen3DFrames={() => {
            setFramePreview(currentUser.avatarFrame || 'acc_dancing_circle');
            setShowFrameModal(true);
          }}
        />
      ) : dashboardMode === 'moments' ? (
        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar">
          <MomentsFeed currentUser={currentUser} />
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar space-y-2.5 sm:space-y-3 pr-0.5">
      {/* Top Welcome Bar - Radiant Rainbow Theme Banner (100% Crisp Font, Golden Glow & Zero Blur) */}
      <div className="profile-rainbow-banner text-white rounded-2xl p-3 sm:p-5 shadow-2xl relative overflow-hidden space-y-3 subpixel-antialiased">
        {/* Crisp Gradient Highlight (No GPU blur overlays) */}
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-400 via-rose-500 to-[#2481cc]" />

        {/* Official ACC Background Watermark */}
        <div className="absolute right-4 top-1/2 -translate-y-1/2 w-48 h-48 pointer-events-none select-none z-0 opacity-15">
          <AccLogo watermark size="custom" className="w-full h-full" />
        </div>

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          {/* Left: 3D Avatar + User Details with Rainbow Glow */}
          <div className="flex items-center gap-4 min-w-0 w-full md:w-auto">
            {/* 3D Animated Live Avatar Frame Container */}
            <div className="relative shrink-0 flex flex-col items-center">
              <AvatarWith3DFrame
                avatarUrl={currentUser.avatarUrl}
                name={currentUser.fullName}
                frame={currentUser.avatarFrame || 'acc_dancing_circle'}
                size="lg"
                onClick={() => {
                  setFramePreview(currentUser.avatarFrame || 'acc_dancing_circle');
                  setShowFrameModal(true);
                }}
                className="cursor-pointer hover:scale-105 transition-transform"
              />

              {/* Action Buttons Below / On Avatar */}
              <div className="flex items-center gap-1.5 mt-2">
                <button
                  type="button"
                  onClick={() => {
                    setFramePreview(currentUser.avatarFrame || 'acc_dancing_circle');
                    setShowFrameModal(true);
                  }}
                  className="px-2.5 py-0.5 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-[10px] rounded-full shadow-[0_2px_0_#9a3412] active:translate-y-0.5 active:shadow-none flex items-center gap-1 transition cursor-pointer"
                  title="3D लाइव फ्रेम बदलें (ACC 3D नाचता हुआ रिंग, Medallion, Fire, etc.)"
                >
                  <Sparkles className="w-2.5 h-2.5 text-slate-950" />
                  <span>3D फ्रेम</span>
                </button>

                <label
                  className="bg-[#2481cc] hover:bg-[#1f73b6] text-white p-1 rounded-full shadow-md border border-white/20 transition cursor-pointer"
                  title="प्रोफाइल DP बदलें व क्रॉप करें"
                >
                  <Camera className="w-3 h-3" />
                  <input type="file" accept="image/*" onChange={handleAvatarFileSelected} className="hidden" />
                </label>
              </div>
            </div>

            {/* User Meta & Rainbow Glowing Details */}
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[10px] font-bold text-emerald-300 bg-emerald-950/80 border border-emerald-500/50 px-2 py-0.5 rounded-full flex items-center gap-1 shadow-xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span>ऑनलाइन • ACC GAMING INDIA Profile</span>
                </span>
                <span className="text-[10px] font-mono-acc text-sky-200 bg-[#2481cc]/30 border border-[#2481cc]/40 px-2 py-0.5 rounded-full">
                  @{currentUser.username || (currentUser.telegram ? currentUser.telegram.replace('@', '') : currentUser.fullName.toLowerCase().replace(/\s+/g, '_'))}
                </span>
                <span className="text-[10px] text-amber-300 bg-amber-950/80 border border-amber-500/50 px-2 py-0.5 rounded-full flex items-center gap-1 font-bold shadow-xs">
                  <span>👁️ {currentUser.profileViews || 0} व्यूज</span>
                </span>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl sm:text-2xl md:text-3xl font-black tracking-wide text-gold-solid drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)] break-words">
                  {currentUser.fullName}
                </h2>
                <span className="text-[10px] sm:text-xs text-sky-200 bg-[#2481cc]/25 px-2 py-0.5 rounded font-bold border border-[#2481cc]/40 break-words leading-tight">
                  {currentUser.qualification || 'छात्र सदस्य'}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-xs pt-0.5">
                <span className="text-slate-200 text-[11px] font-bold">यूनिक 🆔:</span>
                <span className="font-mono-acc font-black text-xs sm:text-sm px-3 py-0.5 rounded-md id-badge-rainbow text-gold-solid tracking-wider select-all shadow-md">
                  {currentUser.accId}
                </span>
                <button
                  type="button"
                  onClick={handleCopyId}
                  className="text-amber-300 hover:text-white p-1 rounded hover:bg-white/10 transition cursor-pointer"
                  title="Copy ID"
                >
                  {copiedId ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" /> : <Copy className="w-3.5 h-3.5" />}
                </button>
                <span className="text-white/40">|</span>
                <span className="text-[10px] sm:text-[11px] font-black text-emerald-300 bg-emerald-950/90 px-2 py-0.5 rounded border border-emerald-400/50 flex items-center gap-1 shadow-xs">
                  <CheckCircle2 className="w-3 h-3 shrink-0" /> {currentUser.plan === 'GAMING' ? '🎮 FREE GAMING (सक्रिय ✓)' : `${currentUser.plan} Plan (सत्यापित ✓)`}
                </span>
              </div>
            </div>
          </div>

          {/* Right: 3D Notification System & Quick Action Buttons */}
          <div className="flex flex-col sm:flex-row md:flex-col gap-2 w-full md:w-auto shrink-0">
            {/* Real App Status */}
            <div className="bg-black/40 backdrop-blur-xs border border-white/20 rounded-xl p-2.5 sm:p-3 flex items-center justify-between gap-3 shadow-md">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 bg-emerald-500 text-white shadow-xs">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <span className="text-[10px] text-sky-200 uppercase font-bold tracking-wider block">Real App स्थिति</span>
                  <span className="text-xs font-bold text-emerald-300 break-words block leading-tight">
                    सक्रिय (Verified ✓)
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleSelectTab('applink')}
                className="px-3 py-1 bg-[#2481cc] hover:bg-[#1d6fae] text-white rounded-lg text-[11px] font-bold border border-white/20 transition cursor-pointer shrink-0 shadow-[0_2px_0_#0f4c75] active:translate-y-0.5 active:shadow-none"
              >
                App Link
              </button>
            </div>

            {/* Quick 3D Action Buttons Bar with English Labels & Live Count - Clean 2x2 Grid on Mobile */}
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 w-full">
              {/* 3D Notification Alert Button with Exact Message Count */}
              <button
                type="button"
                onClick={() => setShowNotificationModal(true)}
                className="relative flex-1 sm:flex-none px-2.5 sm:px-3.5 py-1.5 bg-gradient-to-b from-[#e11d48] via-[#be123c] to-[#9f1239] hover:from-[#f43f5e] hover:to-[#be123c] text-white rounded-lg text-[10.5px] sm:text-[11px] font-black shadow-[0_2.5px_0_#4c0519] active:translate-y-0.5 active:shadow-none flex items-center justify-center gap-1 sm:gap-1.5 transition cursor-pointer whitespace-nowrap border border-white/20"
                title="Admin Messages & Live Notifications"
              >
                <Bell className={`w-3.5 h-3.5 ${unreadAdminCount > 0 ? 'animate-bounce text-amber-300' : 'text-white'}`} />
                <span>Notifications</span>
                <span className={`font-black text-[9px] sm:text-[10px] px-1.5 sm:px-2 py-0.2 rounded-full shadow-xs ${
                  unreadAdminCount > 0
                    ? 'bg-amber-400 text-slate-950 ring-2 ring-amber-300 animate-pulse'
                    : 'bg-emerald-950/80 text-emerald-300 border border-emerald-400/50'
                }`}>
                  {unreadAdminCount > 0 ? `${unreadAdminCount} New` : '0 New'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setFramePreview(currentUser.avatarFrame || 'acc_dancing_circle');
                  setShowFrameModal(true);
                }}
                className="flex-1 sm:flex-none px-2.5 sm:px-3 py-1.5 bg-gradient-to-b from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-slate-950 rounded-lg text-[10.5px] sm:text-[11px] font-black shadow-[0_2.5px_0_#9a3412] active:translate-y-0.5 active:shadow-none flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap border border-white/20"
                title="Customize 3D Live Profile Frame"
              >
                <Sparkles className="w-3.5 h-3.5 text-slate-950" />
                <span>3D Frames</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (onNavigateToChat) {
                    onNavigateToChat();
                  } else {
                    handleSelectTab('support_chat');
                  }
                }}
                className="flex-1 sm:flex-none px-2.5 sm:px-3 py-1.5 bg-gradient-to-r from-amber-500 via-orange-500 to-amber-600 hover:brightness-110 text-slate-950 rounded-lg text-[10.5px] sm:text-[11px] font-black shadow-[0_2.5px_0_#9a3412] active:translate-y-0.5 active:shadow-none flex items-center justify-center gap-1 sm:gap-1.5 transition cursor-pointer whitespace-nowrap border border-yellow-200"
                title="ACC MEMBER CHAT सोशल एवं सहायता केंद्र"
              >
                <MessageCircle className="w-3.5 h-3.5 text-slate-950" />
                <span>ACC MEMBER CHAT</span>
                <span className="font-black text-[9px] sm:text-[10px] px-1 sm:px-1.5 py-0.2 rounded-full bg-slate-950 text-amber-300 shadow-xs">
                  लाइव
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleSelectTab('idcard')}
                className="flex-1 sm:flex-none px-2.5 sm:px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-[10.5px] sm:text-[11px] font-bold border border-white/20 shadow-[0_2px_0_#1e293b] active:translate-y-0.5 active:shadow-none flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap"
                title="View & Download Digital ID Card"
              >
                <CreditCard className="w-3.5 h-3.5 text-amber-400" />
                <span>Digital ID</span>
              </button>

              {onNavigateToClub && (
                <button
                  type="button"
                  onClick={onNavigateToClub}
                  className="col-span-2 sm:col-span-1 sm:flex-none px-2.5 sm:px-3 py-1.5 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 text-white rounded-lg text-[10.5px] sm:text-[11px] font-black border border-violet-300/40 shadow-[0_2.5px_0_#4c1d95] active:translate-y-0.5 active:shadow-none flex items-center justify-center gap-1.5 transition cursor-pointer whitespace-nowrap"
                  title="पार्टी क्लब, लाइव वॉइस रूम, मल्टीप्लेयर गेम्स व प्लेयर लेवल हब"
                >
                  <Gamepad2 className="w-3.5 h-3.5 text-yellow-300" />
                  <span>पार्टी क्लब & गेम्स</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 4 Clean High-Visibility Metric Cards - 2 Columns on Mobile for Clean Compact Look */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
        {/* Card 1: Activation Status */}
        <div className="bg-white border border-gray-200 rounded-xl p-2.5 sm:p-4 shadow-xs flex flex-col justify-between">
          <div>
            <span className="text-[10px] sm:text-[11px] text-slate-500 block font-bold uppercase tracking-wider">🆔 एक्टिवेशन स्थिति</span>
            <span className="font-bold text-xs sm:text-sm text-emerald-700 flex items-center gap-1 mt-1 break-words">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" /> {currentUser.plan === 'GAMING' ? '🎮 FREE GAMING ✓ (₹0)' : '₹249 PAID ✓'}
            </span>
          </div>
          <div className="mt-2 pt-1.5 border-t border-gray-100 flex items-center justify-between text-[9.5px] sm:text-[10px] text-slate-500 font-mono-acc">
            <span className="break-all">
              {currentUser.plan === 'GAMING' ? 'FREE CLUB PASS (NO UTR)' : `UTR: ${currentUser.utrNumber ? currentUser.utrNumber.slice(-8) : 'N/A'}`}
            </span>
            {currentUser.utrNumber && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(currentUser.utrNumber);
                  showToast('UTR कॉपी हो गया: ' + currentUser.utrNumber, 'success');
                }}
                className="text-[#2874f0] hover:underline shrink-0 p-0.5"
                title="UTR कॉपी करें"
              >
                <Copy className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>

        {/* Card 2: Wallet Balance & Passbook */}
        <div className="bg-white border border-gray-200 rounded-xl p-2.5 sm:p-4 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between gap-1">
            <span className="text-[10px] sm:text-[11px] text-slate-500 font-bold uppercase tracking-wider">👛 वॉलेट बैलेंस</span>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setWithdrawModalTab('passbook');
                  setShowWithdrawModal(true);
                }}
                className="text-[9.5px] sm:text-[10px] font-bold text-emerald-800 bg-emerald-50 hover:bg-emerald-100 px-1.5 py-0.5 rounded border border-emerald-300 flex items-center gap-0.5 transition cursor-pointer"
                title="डिजिटल पासबुक देखें"
              >
                <BookOpen className="w-2.5 h-2.5 text-emerald-700" />
                <span>पासबुक</span>
              </button>
            </div>
          </div>
          <span className="font-mono-acc font-black text-xl sm:text-2xl text-emerald-600 block mt-1 tabular-nums break-words">
            ₹{(Number(currentUser.walletBalance) || 0).toFixed(2)}
          </span>
          <div className="flex items-center justify-between text-[9.5px] sm:text-[10px] text-slate-500 mt-1 pt-1.5 border-t border-gray-100">
            <span>निकासी योग्य शेष</span>
            <button
              type="button"
              onClick={() => {
                setWithdrawModalTab('request');
                setShowWithdrawModal(true);
              }}
              className="text-[#2874f0] font-black hover:underline shrink-0 flex items-center"
            >
              निकासी →
            </button>
          </div>
        </div>

        {/* Card 3: TWIS Referral Income */}
        <div className="bg-white border border-gray-200 rounded-xl p-2.5 sm:p-4 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-1">
              <span className="text-[10px] sm:text-[11px] text-slate-500 font-bold uppercase tracking-wider">👥 TWIS रेफरल</span>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAddMemberModal(true)}
                  className="text-[9.5px] sm:text-[10px] font-bold text-white flex items-center gap-0.5 bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 px-1.5 py-0.5 rounded shadow-xs transition cursor-pointer"
                  title="अपने नीचे नया सदस्य जोड़ें"
                >
                  <UserPlus className="w-2.5 h-2.5" />
                  <span>➕ जोड़ें</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setReferralModalTab('members');
                    setShowReferralsPrivacyModal(true);
                  }}
                  className="text-[9.5px] sm:text-[10px] font-bold text-[#2874f0] hover:text-[#1258c7] flex items-center gap-0.5 bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200 transition cursor-pointer"
                  title="रेफरल सदस्य देखें"
                >
                  <Eye className="w-2.5 h-2.5" />
                  <span>सदस्य</span>
                </button>
              </div>
            </div>
            <span className="font-mono-acc font-black text-xl sm:text-2xl text-[#2874f0] block mt-1 tabular-nums break-words">
              ₹{currentTwisEarnings.toFixed(2)}
            </span>
          </div>

          <div className="flex items-center justify-between mt-2 pt-1.5 border-t border-gray-100 text-[9.5px] sm:text-[10px]">
            <span className="text-slate-600 font-medium">{currentTwisCount} सक्रिय छात्र</span>
            <button
              type="button"
              onClick={() => {
                setReferralModalTab('privacy');
                setShowReferralsPrivacyModal(true);
              }}
              className="text-emerald-700 font-bold flex items-center gap-0.5 shrink-0"
              title="प्राइवेसी सेटिंग्स"
            >
              <span>⚙️ प्राइवेसी</span>
            </button>
          </div>
        </div>

        {/* Card 4: Sponsor Info with Rainbow Glow */}
        <div className="bg-white border-2 border-amber-200/80 rounded-xl p-2.5 sm:p-4 shadow-sm flex flex-col justify-between">
          <div>
            <span className="text-[10px] sm:text-[11px] text-slate-600 block font-bold uppercase tracking-wider">🤝 Sponsor विवरण</span>
            <span className="font-black text-xs sm:text-sm block mt-1 text-slate-900 font-display break-words">
              {currentUser.sponsorName || 'ACC Core Team'}
            </span>
          </div>
          <div className="mt-2 pt-1.5 border-t border-gray-100 flex items-center justify-between text-[9.5px] sm:text-[10px] gap-1">
            <span className="font-mono-acc font-black text-[10.5px] px-1.5 py-0.2 rounded id-badge-rainbow text-gold-solid tracking-wider break-all">
              {currentUser.sponsorId || 'ACC-ADMIN'}
            </span>
            <button
              type="button"
              onClick={() => handleSelectTab('twis')}
              className="text-[#2874f0] hover:text-[#1258c7] font-bold hover:underline shrink-0"
            >
              नेटवर्क →
            </button>
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* SWIS & TWIS LIVE ACTIVATION STATUS & ANIMATED INCOME MILESTONES HUB       */}
      {/* Clean, Attractive & Zero-Cutoff on Every Mobile Screen Size              */}
      {/* ========================================================================= */}
      <div className="bg-gradient-to-r from-slate-950 via-[#101c2e] to-slate-950 border-2 border-blue-400/40 rounded-2xl p-3 sm:p-5 shadow-xl text-white space-y-3 relative overflow-hidden select-none">
        {/* Subtle Watermark */}
        <div className="absolute right-0 -bottom-8 w-40 h-40 opacity-5 pointer-events-none">
          <AccLogo watermark size="custom" className="w-full h-full" />
        </div>

        {/* Top Header with Live System Status Badges */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-2.5 relative z-10">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-gradient-to-tr from-amber-400 to-amber-500 text-slate-950 flex items-center justify-center font-black shadow-md shrink-0">
              <Award className="w-4 h-4 text-slate-950" />
            </div>
            <div>
              <h3 className="text-xs sm:text-sm md:text-base font-black text-white flex items-center gap-1.5 flex-wrap">
                <span>SWIS व TWIS एक्टिवेशन व लाइव माइलस्टोन प्रगति</span>
                <span className="text-[9px] sm:text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 px-1.5 py-0.2 rounded-full font-bold">
                  ● Live Active
                </span>
              </h3>
              <p className="text-[10px] sm:text-[11px] text-slate-300">
                अगली आय उपलब्धि (Next Milestone) व कमीशन स्तर अनलॉक करने का रियल-टाइम ट्रैकर
              </p>
            </div>
          </div>

          {/* Dual Live Activation Status Badges */}
          <div className="flex items-center gap-1.5 shrink-0 flex-wrap">
            <div className="flex items-center gap-1 bg-emerald-950/80 border border-emerald-400/50 text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-lg shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping shrink-0" />
              <span>SWIS: <strong>सक्रिय ✓</strong> (3.30%)</span>
            </div>
            <div className="flex items-center gap-1 bg-indigo-950/80 border border-indigo-400/50 text-indigo-300 text-[10px] font-bold px-2 py-0.5 rounded-lg shadow-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400 animate-ping shrink-0" />
              <span>TWIS: <strong>सक्रिय ✓</strong> (₹150)</span>
            </div>
          </div>
        </div>

        {/* 2-Column Responsive Milestone Progress Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 relative z-10">
          {/* Card 1: SWIS 3.30% Cashback Animated Milestone */}
          <div className="bg-slate-900/90 rounded-xl p-3 sm:p-3.5 border border-emerald-500/40 shadow-inner flex flex-col justify-between space-y-2.5 animate-pulse-glow-swis">
            <div className="flex items-start justify-between gap-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-400 flex items-center justify-center shrink-0">
                  <Zap className="w-3.5 h-3.5 fill-emerald-400" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="font-bold text-xs text-white">SWIS रिचार्ज कैशबैक</span>
                    <span className="text-[9px] bg-emerald-500 text-slate-950 font-black px-1.5 py-0.2 rounded">
                      3.30% फिक्स
                    </span>
                  </div>
                  <span className="text-[9.5px] text-emerald-200 block break-words leading-tight">
                    Self Work Income System • मोबाइल & DTH रिचार्ज
                  </span>
                </div>
              </div>
              <span className="text-[9.5px] font-black bg-emerald-950 text-emerald-300 border border-emerald-500/40 px-1.5 py-0.5 rounded-md shrink-0">
                {nextSwisMilestone.badge}
              </span>
            </div>

            {/* Income Progress Stats */}
            <div className="space-y-1">
              <div className="flex items-baseline justify-between text-[10.5px] sm:text-[11px] gap-1 flex-wrap">
                <span className="text-slate-300">
                  वर्तमान: <strong className="text-emerald-400 font-mono-acc font-black text-xs">₹{currentSwisEarnings.toFixed(2)}</strong> ({currentUser.rechargesCount || 0} रिचार्ज)
                </span>
                <span className="text-amber-300 font-bold">
                  लक्ष्य: ₹{nextSwisMilestone.target} ({nextSwisMilestone.label})
                </span>
              </div>

              {/* Animated Glowing Progress Bar with Continuous Shimmer */}
              <div className="relative w-full h-3.5 sm:h-4 bg-slate-950 rounded-full p-0.5 border border-emerald-500/30 overflow-hidden shadow-inner">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-400 transition-all duration-1000 ease-out relative overflow-hidden shadow-[0_0_10px_rgba(16,185,129,0.8)]"
                  style={{ width: `${Math.max(5, swisProgressPercent)}%` }}
                >
                  {/* Moving shimmer highlight */}
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/50 to-transparent w-full h-full animate-progress-shimmer" />
                </div>
              </div>

              {/* Progress Detail Footer */}
              <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5 gap-1 flex-wrap">
                <span className="text-emerald-300 font-bold">
                  {swisProgressPercent}% पूर्ण
                </span>
                <span className="text-amber-200">
                  अगले स्तर हेतु <strong>₹{swisRemaining.toFixed(2)} शेष</strong>
                </span>
              </div>
            </div>

            {/* Action to Boost SWIS */}
            <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-1.5">
              <span className="text-[9.5px] text-slate-400">
                ⚡ 3.30% वॉलेट में तुरंत जमा
              </span>
              <button
                type="button"
                onClick={() => handleSelectTab('swis')}
                className="px-2.5 py-1 bg-gradient-to-b from-emerald-500 to-teal-700 hover:from-emerald-400 hover:to-teal-600 text-white font-black text-[10.5px] rounded-lg shadow-sm active:translate-y-0.5 transition cursor-pointer flex items-center gap-1 shrink-0"
              >
                <span>रिचार्ज करें</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
          </div>

          {/* Card 2: TWIS ₹150 Referral Animated Milestone */}
          <div className="bg-slate-900/90 rounded-xl p-3 sm:p-3.5 border border-indigo-500/40 shadow-inner flex flex-col justify-between space-y-2.5 animate-pulse-glow-twis">
            <div className="flex items-start justify-between gap-1.5">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-indigo-500/20 border border-indigo-400/40 text-indigo-400 flex items-center justify-center shrink-0">
                  <Users className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1 flex-wrap">
                    <span className="font-bold text-xs text-white">TWIS टीम रेफरल अर्निंग</span>
                    <span className="text-[9px] bg-indigo-500 text-white font-black px-1.5 py-0.2 rounded">
                      ₹150 प्रति छात्र
                    </span>
                  </div>
                  <span className="text-[9.5px] text-indigo-200 block break-words leading-tight">
                    Team Work Income System • 2 पर ₹300 (फीस वापस)
                  </span>
                </div>
              </div>
              <span className="text-[9.5px] font-black bg-indigo-950 text-indigo-300 border border-indigo-500/40 px-1.5 py-0.5 rounded-md shrink-0">
                {nextTwisMilestone.badge}
              </span>
            </div>

            {/* Income Progress Stats */}
            <div className="space-y-1">
              <div className="flex items-baseline justify-between text-[10.5px] sm:text-[11px] gap-1 flex-wrap">
                <span className="text-slate-300">
                  अर्निंग: <strong className="text-indigo-400 font-mono-acc font-black text-xs">₹{currentTwisEarnings.toFixed(2)}</strong> ({currentTwisCount} छात्र)
                </span>
                <span className="text-yellow-300 font-bold">
                  लक्ष्य: {nextTwisMilestone.count} छात्र (₹{nextTwisMilestone.earnings})
                </span>
              </div>

              {/* Animated Glowing Progress Bar with Continuous Shimmer */}
              <div className="relative w-full h-3.5 sm:h-4 bg-slate-950 rounded-full p-0.5 border border-indigo-500/30 overflow-hidden shadow-inner">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-blue-500 via-indigo-500 to-purple-500 transition-all duration-1000 ease-out relative overflow-hidden shadow-[0_0_10px_rgba(99,102,241,0.8)]"
                  style={{ width: `${Math.max(5, twisProgressPercent)}%` }}
                >
                  {/* Moving shimmer highlight */}
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/50 to-transparent w-full h-full animate-progress-shimmer" />
                </div>
              </div>

              {/* Progress Detail Footer */}
              <div className="flex items-center justify-between text-[10px] text-slate-400 pt-0.5 gap-1 flex-wrap">
                <span className="text-indigo-300 font-bold">
                  {twisProgressPercent}% • {nextTwisMilestone.label}
                </span>
                <span className="text-yellow-200">
                  {twisRemainingCount > 0 ? (
                    <>सिर्फ <strong>{twisRemainingCount} रेफरल शेष</strong> (+₹{twisRemainingEarnings})</>
                  ) : (
                    <strong className="text-emerald-400">उपलब्धि पूर्ण ✓</strong>
                  )}
                </span>
              </div>
            </div>

            {/* Action to Boost TWIS */}
            <div className="pt-2 border-t border-white/10 flex items-center justify-between gap-1.5">
              <span className="text-[9.5px] text-slate-400">
                👥 ₹150 सीधा आपके बैंक/UPI खाते में
              </span>
              <button
                type="button"
                onClick={() => handleSelectTab('twis')}
                className="px-2.5 py-1 bg-gradient-to-b from-indigo-600 to-blue-700 hover:from-indigo-500 hover:to-blue-600 text-white font-black text-[10.5px] rounded-lg shadow-sm active:translate-y-0.5 transition cursor-pointer flex items-center gap-1 shrink-0"
              >
                <span>रेफर करें</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Redesigned 3D Dashboard Menu System (Flawless on Mobile, Tablet & Desktop) */}
      <div className="bg-white border border-gray-200 rounded-xl p-2.5 sm:p-3 shadow-md space-y-2.5">
        <div className="flex items-center justify-between px-1.5 pt-0.5 border-b border-gray-100 pb-2">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-[#2874f0] animate-pulse"></div>
            <span className="text-xs font-black uppercase tracking-wider text-slate-900">
              डैशबोर्ड मुख्य 3D सेवाएं (Services & Tools)
            </span>
          </div>
          <span className="text-[10px] sm:text-[11px] text-[#2874f0] font-bold bg-blue-50 px-2 sm:px-2.5 py-0.5 rounded-full border border-blue-200">
            {activeTab === 'applink' && '📱 Official App (APK)'}
            {activeTab === 'passbook' && '📘 Digital Passbook'}
            {activeTab === 'kit' && '📚 Training Kit'}
            {activeTab === 'twis' && '👥 TWIS Referral (₹150)'}
            {activeTab === 'swis' && '⚡ SWIS Recharge (3.3%)'}
            {activeTab === 'idcard' && '🪪 Digital ID Card'}
            {activeTab === 'profile' && '✏️ Edit Profile'}
            {activeTab === 'support_chat' && '💬 Support Chat Desk'}
            {activeTab === 'courses' && '🎓 Student Academy'}
            {activeTab === 'moments' && '📱 Moments Feed'}
          </span>
        </div>

        {/* 10 Complete 3D Tactile Buttons Grid — Symmetric 5x2 on Mobile, 10x1 on Desktop */}
        <div className="grid grid-cols-5 lg:grid-cols-10 gap-1 sm:gap-1.5 bg-slate-100/80 p-1 sm:p-1.5 rounded-xl w-full max-w-full">
          {/* Button 1: Official App */}
          <button
            type="button"
            onClick={() => handleSelectTab('applink')}
            className={`min-h-[40px] p-1 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 text-xs font-black rounded-lg transition-all cursor-pointer text-center ${
              activeTab === 'applink'
                ? 'bg-gradient-to-b from-[#2874f0] to-[#1258c7] text-white shadow-[0_3px_0_#093b8f] ring-2 ring-[#2874f0]/50 translate-y-0.5'
                : 'bg-white text-slate-800 hover:text-[#2874f0] hover:bg-blue-50 border border-blue-200/80 shadow-[0_3px_0_#cbd5e1] active:translate-y-0.5 active:shadow-none'
            }`}
            title="Official App Delivery Portal (Pop-up Window)"
          >
            <Smartphone className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${activeTab === 'applink' ? 'text-white' : 'text-[#2874f0]'}`} />
            <span className="text-[10px] sm:text-xs font-black leading-tight text-center break-words max-w-full">Official App</span>
          </button>

          {/* Button 2: TWIS */}
          <button
            type="button"
            onClick={() => handleSelectTab('twis')}
            className={`min-h-[40px] p-1 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 text-xs font-black rounded-lg transition-all cursor-pointer text-center ${
              activeTab === 'twis'
                ? 'bg-gradient-to-b from-indigo-600 to-indigo-800 text-white shadow-[0_3px_0_#312e81] ring-2 ring-indigo-500/50 translate-y-0.5'
                : 'bg-white text-slate-800 hover:text-indigo-600 hover:bg-indigo-50 border border-indigo-200/80 shadow-[0_3px_0_#cbd5e1] active:translate-y-0.5 active:shadow-none'
            }`}
            title="TWIS Referral System ₹150 (Pop-up Window)"
          >
            <Users className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${activeTab === 'twis' ? 'text-white' : 'text-indigo-600'}`} />
            <span className="text-[10px] sm:text-xs font-black leading-tight text-center break-words max-w-full">TWIS (₹150)</span>
          </button>

          {/* Button 3: SWIS */}
          <button
            type="button"
            onClick={() => handleSelectTab('swis')}
            className={`min-h-[40px] p-1 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 text-xs font-black rounded-lg transition-all cursor-pointer text-center ${
              activeTab === 'swis'
                ? 'bg-gradient-to-b from-emerald-600 to-emerald-800 text-white shadow-[0_3px_0_#064e3b] ring-2 ring-emerald-500/50 translate-y-0.5'
                : 'bg-white text-slate-800 hover:text-emerald-700 hover:bg-emerald-50 border border-emerald-200/80 shadow-[0_3px_0_#cbd5e1] active:translate-y-0.5 active:shadow-none'
            }`}
            title="SWIS Recharge Cashback 3.3% (Pop-up Window)"
          >
            <Zap className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${activeTab === 'swis' ? 'text-white' : 'text-emerald-600'}`} />
            <span className="text-[10px] sm:text-xs font-black leading-tight text-center break-words max-w-full">SWIS (3.3%)</span>
          </button>

          {/* Button 4: Passbook */}
          <button
            type="button"
            onClick={() => handleSelectTab('passbook')}
            className={`min-h-[40px] p-1 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 text-xs font-black rounded-lg transition-all cursor-pointer text-center ${
              activeTab === 'passbook'
                ? 'bg-gradient-to-b from-blue-600 to-blue-800 text-white shadow-[0_3px_0_#1e3a8a] ring-2 ring-blue-500/50 translate-y-0.5'
                : 'bg-white text-slate-800 hover:text-blue-700 hover:bg-blue-50 border border-blue-200/80 shadow-[0_3px_0_#cbd5e1] active:translate-y-0.5 active:shadow-none'
            }`}
            title="Digital Passbook & Payment History (Pop-up Window)"
          >
            <BookOpen className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${activeTab === 'passbook' ? 'text-white' : 'text-blue-600'}`} />
            <span className="text-[10px] sm:text-xs font-black leading-tight text-center break-words max-w-full">Passbook</span>
          </button>

          {/* Button 5: Digital ID */}
          <button
            type="button"
            onClick={() => handleSelectTab('idcard')}
            className={`min-h-[40px] p-1 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 text-xs font-black rounded-lg transition-all cursor-pointer text-center ${
              activeTab === 'idcard'
                ? 'bg-gradient-to-b from-amber-500 to-amber-700 text-slate-950 shadow-[0_3px_0_#78350f] ring-2 ring-amber-400/50 translate-y-0.5'
                : 'bg-white text-slate-800 hover:text-amber-800 hover:bg-amber-50 border border-amber-200/80 shadow-[0_3px_0_#cbd5e1] active:translate-y-0.5 active:shadow-none'
            }`}
            title="Digital ID Card (Pop-up Window)"
          >
            <CreditCard className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${activeTab === 'idcard' ? 'text-slate-950' : 'text-amber-600'}`} />
            <span className="text-[10px] sm:text-xs font-black leading-tight text-center break-words max-w-full">Digital ID</span>
          </button>

          {/* Button 6: Edit Profile */}
          <button
            type="button"
            onClick={() => handleSelectTab('profile')}
            className={`min-h-[40px] p-1 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 text-xs font-black rounded-lg transition-all cursor-pointer text-center ${
              activeTab === 'profile'
                ? 'bg-gradient-to-b from-[#fb641b] to-[#c2410c] text-white shadow-[0_3px_0_#7c2d12] ring-2 ring-[#fb641b]/50 translate-y-0.5'
                : 'bg-white text-slate-800 hover:text-[#fb641b] hover:bg-orange-50 border border-orange-200/80 shadow-[0_3px_0_#cbd5e1] active:translate-y-0.5 active:shadow-none'
            }`}
            title="Edit Profile & Account Settings (Pop-up Window)"
          >
            <Edit3 className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${activeTab === 'profile' ? 'text-white' : 'text-[#fb641b]'}`} />
            <span className="text-[10px] sm:text-xs font-black leading-tight text-center break-words max-w-full">Edit Profile</span>
          </button>

          {/* Button 7: Support Chat with Live Message Count */}
          <button
            type="button"
            onClick={() => handleSelectTab('support_chat')}
            className={`min-h-[40px] p-1 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 text-xs font-black rounded-lg transition-all cursor-pointer text-center ${
              activeTab === 'support_chat'
                ? 'bg-gradient-to-b from-[#229ed9] to-[#0077b3] text-white shadow-[0_3px_0_#004d73] ring-2 ring-[#229ed9]/50 translate-y-0.5'
                : 'bg-white text-slate-800 hover:text-[#229ed9] hover:bg-sky-50 border border-sky-200/80 shadow-[0_3px_0_#cbd5e1] active:translate-y-0.5 active:shadow-none'
            }`}
            title="Admin Support Chat Desk (Pop-up Window)"
          >
            <div className="flex items-center gap-1">
              <MessageCircle className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${activeTab === 'support_chat' ? 'text-white' : 'text-[#229ed9]'}`} />
              <span className={`px-1.5 py-0.2 rounded-full text-[9px] font-black shadow-xs ${
                unreadAdminCount > 0
                  ? 'bg-rose-500 text-white ring-1 ring-white/50 animate-pulse'
                  : 'bg-slate-200 text-slate-700'
              }`}>
                {unreadAdminCount}
              </span>
            </div>
            <span className="text-[10px] sm:text-xs font-black leading-tight text-center break-words max-w-full">Support Chat</span>
          </button>

          {/* Button 8: Training Kit */}
          <button
            type="button"
            onClick={() => handleSelectTab('kit')}
            className={`min-h-[40px] p-1 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 text-xs font-black rounded-lg transition-all cursor-pointer text-center ${
              activeTab === 'kit'
                ? 'bg-gradient-to-b from-teal-600 to-teal-800 text-white shadow-[0_3px_0_#134e4a] ring-2 ring-teal-500/50 translate-y-0.5'
                : 'bg-white text-slate-800 hover:text-teal-700 hover:bg-teal-50 border border-teal-200/80 shadow-[0_3px_0_#cbd5e1] active:translate-y-0.5 active:shadow-none'
            }`}
            title="Training Kit & Materials (Pop-up Window)"
          >
            <BookOpen className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${activeTab === 'kit' ? 'text-white' : 'text-teal-600'}`} />
            <span className="text-[10px] sm:text-xs font-black leading-tight text-center break-words max-w-full">Training Kit</span>
          </button>

          {/* Button 9: Student Academy */}
          <button
            type="button"
            onClick={() => handleSelectTab('courses')}
            className={`min-h-[40px] p-1 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 text-xs font-black rounded-lg transition-all cursor-pointer text-center ${
              activeTab === 'courses'
                ? 'bg-gradient-to-b from-purple-600 to-purple-800 text-white shadow-[0_3px_0_#581c87] ring-2 ring-purple-500/50 translate-y-0.5'
                : 'bg-white text-slate-800 hover:text-purple-700 hover:bg-purple-50 border border-purple-200/80 shadow-[0_3px_0_#cbd5e1] active:translate-y-0.5 active:shadow-none'
            }`}
            title="Student Academy & Certification (Pop-up Window)"
          >
            <GraduationCap className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${activeTab === 'courses' ? 'text-white' : 'text-purple-600'}`} />
            <span className="text-[10px] sm:text-xs font-black leading-tight text-center break-words max-w-full">Academy</span>
          </button>

          {/* Button 10: Moments (Facebook-style Post Feed) */}
          <button
            type="button"
            onClick={() => handleSelectTab('moments')}
            className={`min-h-[40px] p-1 flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1 text-xs font-black rounded-lg transition-all cursor-pointer text-center ${
              activeTab === 'moments'
                ? 'bg-gradient-to-b from-sky-600 to-blue-800 text-white shadow-[0_3px_0_#1e3a8a] ring-2 ring-sky-500/50 translate-y-0.5'
                : 'bg-white text-slate-800 hover:text-sky-700 hover:bg-sky-50 border border-sky-200/80 shadow-[0_3px_0_#cbd5e1] active:translate-y-0.5 active:shadow-none'
            }`}
            title="Moments & Social Posts Feed"
          >
            <Sparkles className={`w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0 ${activeTab === 'moments' ? 'text-white' : 'text-sky-600'}`} />
            <span className="text-[10px] sm:text-xs font-black leading-tight text-center break-words max-w-full">Moments</span>
          </button>
        </div>
      </div>

      {/* Target Content Area - Scroll Destination */}
      <div ref={tabContentRef} id="dashboard-tab-content" className="scroll-mt-28 sm:scroll-mt-36 space-y-6">
        {/* TAB 1: Real App Link / Personal Referral Link Section */}
        {activeTab === 'applink' && (() => {
          const personalReferralLink = `${getAppBaseUrl('https://achieversclub.in')}/?sponsor=${currentUser.accId}`;
          const assignedAppLink = (currentUser.realAppLink || '').trim();
          const hasAdminRealAppLink = Boolean(
            currentUser.realAppLinkApproved &&
              assignedAppLink &&
              assignedAppLink !== 'https://achieversclub.in/download/acc-official-v2.apk'
          );

          return (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 bg-white border border-gray-200 rounded-xl p-5 sm:p-6 space-y-4 shadow-xs">
            <div className="border-b border-gray-100 pb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-[#2874f0]" />
                <span>
                  {hasAdminRealAppLink
                    ? 'Real Application डिलीवरी पोर्टल (Admin Verified Link)'
                    : 'आपका ऑफिशियल रेफरल व ऐप लिंक पोर्टल'}
                </span>
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {hasAdminRealAppLink
                  ? 'एडमिन द्वारा आपका व्यक्तिगत Real App Link अपडेट व सक्रिय कर दिया गया है।'
                  : 'जब तक एडमिन आपका कस्टम Real App Link शेयर नहीं करते, तब तक डिफ़ॉल्ट रूप से आपका अपना रेफरल लिंक यहाँ सक्रिय रहता है।'}
              </p>
            </div>

            <div className="space-y-4">
              {hasAdminRealAppLink ? (
                <div className="bg-green-50 border border-green-200 rounded-lg p-4 text-xs space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-bold text-emerald-800 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Admin द्वारा भेजा गया Real App Link सक्रिय है:
                    </span>
                    <span className="text-[10px] bg-green-200 text-emerald-900 font-mono-acc px-2 py-0.5 rounded font-bold">
                      ADMIN ASSIGNED
                    </span>
                  </div>

                  {/* User's Sponsor ID Information Box */}
                  <div className="bg-white/95 border border-green-300 rounded-lg p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 shadow-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-[#2874f0]" />
                        <span>आपकी स्पॉन्सर 🆔:</span>
                      </span>
                      <span className="font-mono-acc font-black text-xs id-badge-rainbow text-gold-solid px-2.5 py-0.5 rounded shadow-xs">
                        {currentUser.sponsorId || 'ACC249SWISRK01'}
                      </span>
                    </div>
                    <div className="text-[10px] text-slate-500 bg-slate-50 px-2 py-0.5 rounded border border-gray-200">
                      आपकी 🆔: <strong className="font-mono-acc text-slate-800">{currentUser.accId}</strong>
                    </div>
                  </div>

                  {/* App Meta Badges */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                      <span className="bg-blue-100 text-[#2874f0] px-2 py-0.5 rounded border border-blue-200 font-mono-acc">
                        {siteConfig.appVersion || 'v2.4.0 (Latest)'}
                      </span>
                      <span className="bg-slate-100 text-slate-700 px-2 py-0.5 rounded border border-gray-200 font-mono-acc">
                        {siteConfig.appFileSize || '18.5 MB'}
                      </span>
                      <span className="text-emerald-700 font-semibold">Admin द्वारा प्रदत्त</span>
                    </div>
                    <span className="text-[10px] text-slate-500 font-mono-acc">
                      {siteConfig.appName || 'ACC Official Android App'}
                    </span>
                  </div>

                  <div className="p-3 bg-white rounded-lg border border-green-200 font-mono-acc text-[#2874f0] break-all text-xs font-semibold select-all">
                    {assignedAppLink}
                  </div>

                  {siteConfig.appDownloadNotice && (
                    <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-[11px] leading-relaxed">
                      💡 <strong>निर्देश:</strong> {siteConfig.appDownloadNotice}
                    </div>
                  )}

                  <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                    <a
                      href={assignedAppLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 py-3 bg-gradient-to-b from-emerald-600 via-emerald-600 to-emerald-700 hover:from-emerald-500 hover:to-emerald-800 text-white font-black rounded-xl text-center flex items-center justify-center gap-2 transition-all shadow-[0_4px_0_#065f46,0_8px_16px_rgba(16,185,129,0.35)] active:translate-y-0.5 active:shadow-[0_1px_0_#065f46] text-xs sm:text-sm cursor-pointer"
                    >
                      <div className="w-5 h-5 rounded-md bg-white/20 border-t border-white/40 flex items-center justify-center shadow-inner">
                        <Download className="w-3.5 h-3.5 text-white" />
                      </div>
                      <span>सीधे खोलें / डाउनलोड करें (Real App Link)</span>
                    </a>

                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(assignedAppLink);
                        setCopiedAppLink(true);
                        setTimeout(() => setCopiedAppLink(false), 2500);
                      }}
                      className="px-4 py-3 bg-gradient-to-b from-slate-100 to-slate-200 hover:from-slate-200 hover:to-slate-300 border border-gray-300 text-slate-800 font-black rounded-xl flex items-center justify-center gap-1.5 shadow-[0_2px_0_#cbd5e1] active:translate-y-0.5 active:shadow-none transition-all cursor-pointer text-xs"
                    >
                      {copiedAppLink ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5 text-slate-700" />}
                      <span>{copiedAppLink ? 'कॉपी हो गया!' : 'Copy App Link'}</span>
                    </button>
                  </div>

                  {/* Always keep Personal Referral Link visible right below */}
                  <div className="mt-2 pt-3 border-t border-green-200/80 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1">
                        <LinkIcon className="w-3.5 h-3.5 text-[#2874f0]" />
                        <span>आपका पर्सनल रेफरल लिंक (₹150 प्रति रेफर):</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(personalReferralLink);
                          setCopiedLink(true);
                          setTimeout(() => setCopiedLink(false), 2500);
                        }}
                        className="px-2.5 py-1 bg-[#2874f0] hover:bg-[#1258c7] text-white rounded text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedLink ? 'कॉपी!' : 'कॉपी रेफरल'}</span>
                      </button>
                    </div>
                    <div className="p-2 bg-white rounded border border-blue-200 font-mono-acc text-[11px] text-slate-800 break-all select-all">
                      {personalReferralLink}
                    </div>
                  </div>
                </div>
              ) : (
                /* DEFAULT VIEW: Personal Referral Link (No random placeholder APK URL!) */
                <div className="bg-blue-50/80 border-2 border-[#2874f0]/40 rounded-lg p-4 text-xs space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <span className="font-bold text-[#1258c7] flex items-center gap-1.5">
                      <LinkIcon className="w-4 h-4 text-[#2874f0]" /> आपका पर्सनल रेफरल लिंक (Default Active Link):
                    </span>
                    <span className="text-[10px] bg-blue-100 text-[#1258c7] font-mono-acc px-2 py-0.5 rounded font-bold border border-blue-200">
                      MY REFERRAL LINK
                    </span>
                  </div>

                  {/* User's own Sponsor/Member Info */}
                  <div className="bg-white border border-blue-200 rounded-lg p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 shadow-xs">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-[#2874f0]" />
                        <span>आपकी खुद की Sponsor 🆔:</span>
                      </span>
                      <span className="font-mono-acc font-black text-xs id-badge-rainbow text-gold-solid px-2.5 py-0.5 rounded shadow-xs">
                        {currentUser.accId}
                      </span>
                    </div>
                    <span className="text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                      ₹150 प्रति रेफर सक्रिय ✓
                    </span>
                  </div>

                  <div className="p-3 bg-white rounded-lg border-2 border-blue-200 font-mono-acc text-[#2874f0] break-all text-xs font-bold select-all">
                    {personalReferralLink}
                  </div>

                  <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-[11px] leading-relaxed">
                    📱 <strong>Real App Link अपडेट सूचना:</strong> एडमिन द्वारा आपका कस्टम Real App Link शेयर किए जाने पर वह सीधे यहीं दिखाई देगा। तब तक आपका ऑफिशियल रेफरल लिंक सक्रिय है — इसे शेयर करके टीम बढ़ाएं!
                  </div>

                  <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(personalReferralLink);
                        setCopiedLink(true);
                        setTimeout(() => setCopiedLink(false), 2500);
                      }}
                      className="flex-1 py-3 bg-gradient-to-b from-[#2874f0] via-[#1a65dc] to-[#0f4eb8] hover:from-[#367ff5] hover:to-[#1258c7] text-white font-black rounded-xl text-center flex items-center justify-center gap-2 transition-all shadow-[0_4px_0_#0a3782] active:translate-y-0.5 active:shadow-none text-xs sm:text-sm cursor-pointer"
                    >
                      {copiedLink ? <CheckCircle2 className="w-4 h-4 text-emerald-300" /> : <Copy className="w-4 h-4 text-white" />}
                      <span>{copiedLink ? 'रेफरल लिंक कॉपी हो गया!' : 'अपना रेफरल लिंक कॉपी करें'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSelectTab('support_chat')}
                      className="px-4 py-3 bg-white hover:bg-slate-50 border border-blue-300 text-[#1258c7] font-black rounded-xl flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer text-xs"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-[#2874f0]" />
                      <span>Admin से App Link मांगें</span>
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-4">
                {/* Direct Delivery Support Options */}
                <div className="pt-2.5 border-t border-gray-200 space-y-2">
                  <span className="text-[11px] font-bold text-slate-700 block">
                    सपोर्ट व वैकल्पिक ऐप लिंक डिलीवरी माध्यम:
                  </span>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <a
                      href={siteConfig.telegramLink || 'https://t.me/NEWUSERHELPLINE'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 py-2 px-3 bg-gradient-to-b from-[#229ed9] to-[#0088cc] hover:from-[#2eb0ee] hover:to-[#0077b3] text-white font-bold rounded-lg text-center flex items-center justify-center gap-1.5 transition text-xs shadow-xs"
                    >
                      <Send className="w-3.5 h-3.5 text-white" />
                      <span>Telegram पर सहायता</span>
                    </a>

                    <a
                      href={`mailto:${siteConfig.officialEmail || 'newuserhelpline@gmail.com'}?subject=${encodeURIComponent(
                        `Real App Link Help - Member ID: ${currentUser.accId}`
                      )}`}
                      className="flex-1 py-2 px-3 bg-gradient-to-b from-[#2874f0] to-[#1258c7] hover:from-[#367ff5] hover:to-[#0f4eb8] text-white font-bold rounded-lg text-center flex items-center justify-center gap-1.5 transition text-xs shadow-xs"
                    >
                      <Mail className="w-3.5 h-3.5 text-white" />
                      <span>ईमेल सपोर्ट</span>
                    </a>

                    {siteConfig.showWhatsAppSupport === true && (
                      <a
                        href={`https://api.whatsapp.com/send?phone=${(siteConfig.whatsappNumber || '+91 8877490845').replace(/[^0-9]/g, '')}&text=${encodeURIComponent(
                          `नमस्ते एडमिन! मुझे Achievers Club Community (ACC) की ऑफिशियल Real Android APK ऐप लिंक WhatsApp पर चाहिए।\n\n🆔 मेरी Member ID: ${currentUser.accId}\n👤 मेरा नाम: ${currentUser.fullName}\n📱 मोबाइल: ${currentUser.mobile}\n🤝 मेरी Sponsor ID: ${currentUser.sponsorId || 'ACC249SWISRK01'}\n💼 प्लान: ${currentUser.plan}\n💳 UTR Number: ${currentUser.utrNumber}\n\nकृपया मुझे ऑफिशियल Real App APK डाउनलोड लिंक WhatsApp पर भेजें। धन्यवाद!`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-1 py-2 px-3 bg-gradient-to-b from-[#25D366] to-[#128C7E] hover:from-[#2be66f] hover:to-[#0f7267] text-white font-bold rounded-lg text-center flex items-center justify-center gap-1.5 transition text-xs shadow-xs"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-white" />
                        <span>WhatsApp पर मंगाएं</span>
                      </a>
                    )}
                  </div>
                </div>
              </div>

              <div className="bg-slate-50 border border-gray-200 p-4 rounded-lg text-xs space-y-2">
                <span className="font-bold text-slate-800 block">ऐप में उपलब्ध मुख्य सेवाएं:</span>
                <ul className="space-y-1.5 text-slate-600 list-disc list-inside">
                  <li>SWIS डायरेक्ट मोबाइल रिचार्ज एवं डीटीएच सेवाएं (3.30% फिक्स्ड कमीशन)</li>
                  <li>बिजली, गैस सिलेंडर, पानी एवं फास्टैग बिल भुगतान</li>
                  <li>TWIS टीम नेटवर्क ट्रैकिंग एवं दैनिक पेआउट रिकॉर्ड</li>
                </ul>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-white border border-gray-200 rounded-xl p-5 sm:p-6 space-y-4 shadow-xs">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#2874f0]" />
              <span>विद्यार्थी खाता व सुरक्षा विवरण</span>
            </h4>

            <div className="space-y-2.5 text-xs">
              <div className="bg-[#f1f2f4] p-3 rounded-lg border border-gray-200">
                <span className="text-slate-500 block">पंजीकृत नाम:</span>
                <span className="text-slate-900 font-bold text-sm">{currentUser.fullName}</span>
              </div>

              <div className="bg-[#f1f2f4] p-3 rounded-lg border border-gray-200">
                <span className="text-slate-500 block">पंजीकृत मोबाइल:</span>
                <span className="text-slate-900 font-mono-acc font-semibold">{currentUser.mobile}</span>
              </div>

              <div className="bg-[#f1f2f4] p-3 rounded-lg border border-gray-200">
                <span className="text-slate-500 block">पेमेंट UTR संदर्भ:</span>
                <span className="font-mono-acc text-[#2874f0] font-bold">{currentUser.utrNumber}</span>
                <span className="text-[10px] text-slate-500 block mt-0.5">UPI ID: 8877490845@spicepay (Vikas Kumar)</span>
              </div>

              <div className="bg-[#f1f2f4] p-3 rounded-lg border border-gray-200">
                <span className="text-slate-500 block">सिस्टम प्लान:</span>
                <span className="text-emerald-700 font-bold">{currentUser.plan} System (Verified)</span>
              </div>
            </div>
          </div>
        </div>
          );
        })()}

      {/* TAB 2: MY PLAN KIT (Customized based on SWIS vs TWIS) */}
      {activeTab === 'kit' && (
        <div className="space-y-6">
          <div className="bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-6 sm:p-8 shadow-md border border-indigo-500/20">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-black uppercase tracking-widest bg-indigo-500/30 text-indigo-300 px-3 py-1 rounded-full border border-indigo-400/30 inline-block mb-2">
                  आधिकारिक किट व रिसोर्स हब • {currentUser.plan} PLAN
                </span>
                <h3 className="text-2xl font-black font-display text-white">
                  {currentUser.plan === 'GAMING'
                    ? '🎮 फ्री गेमिंग, पार्टी क्लब व लेवल ग्रोथ किट'
                    : currentUser.plan === 'SWIS'
                    ? 'SWIS सेल्फ रिचार्ज एवं डेली वर्क स्टार्टर किट'
                    : 'TWIS टीम लीडरशिप एवं सोशल मीडिया प्रो किट'}
                </h3>
                <p className="text-xs text-indigo-200 mt-1 max-w-xl leading-relaxed">
                  {currentUser.plan === 'GAMING'
                    ? 'बिना किसी शुल्क (₹0 FREE) के लाइव वॉइस रूम, 4 मल्टीप्लेयर गेम्स, डेली स्पिन व प्लेयर लीडरबोर्ड का पूरा आनंद लें।'
                    : currentUser.plan === 'SWIS'
                    ? 'अपनी 3.30% फिक्स्ड कमीशन इनकम शुरू करने के लिए संपूर्ण ऑपरेटर गाइड, डेली टास्क मैनुअल और कमीशन चार्ट।'
                    : '100 छात्रों की टीम बनाने और हर रेफरल पर ₹150 डायरेक्ट अर्निंग के लिए रेडी-टू-यूज़ पोस्टर्स, स्टेटस किट और प्रेजेंटेशन।'}
                </p>
              </div>

              <div className="bg-indigo-900/60 p-4 rounded-xl border border-indigo-400/30 text-center shrink-0 w-full sm:w-auto">
                <span className="text-[10px] text-indigo-300 block font-semibold">एक्सेस स्थिति</span>
                <span className="font-mono-acc font-black text-xl text-emerald-400">UNLOCKED ✓</span>
                <span className="text-[10px] text-slate-300 block mt-0.5">
                  {currentUser.plan === 'GAMING' ? '₹0 फ्री गेमिंग पास' : 'लाइफटाइम फ्री अपडेट्स'}
                </span>
              </div>
            </div>
          </div>

          {/* Plan Specific Kit Cards */}
          {currentUser.plan === 'GAMING' ? (
            <div className="bg-white border border-violet-200 rounded-xl p-6 shadow-xs flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="space-y-1.5">
                <span className="inline-block text-[10px] font-black uppercase bg-violet-100 text-violet-800 px-2.5 py-0.5 rounded">
                  🎮 FREE GAMING ACCOUNT (₹0)
                </span>
                <h4 className="text-base font-black text-slate-900">
                  पार्टी क्लब, लाइव वॉइस रूम, 4 गेम्स & XP लेवल सिस्टम अनलॉक है!
                </h4>
                <p className="text-xs text-slate-600">
                  आपका अकाउंट 100% फ्री गेमिंग पास के साथ सक्रिय है। ऊपर दिए बटन से सीधे गेमिंग व पार्टी क्लब खोलें।
                </p>
              </div>
              {onNavigateToClub && (
                <button
                  type="button"
                  onClick={onNavigateToClub}
                  className="px-5 py-3 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 text-white font-black text-xs rounded-xl shadow-md flex items-center gap-2 shrink-0 cursor-pointer"
                >
                  <Gamepad2 className="w-4 h-4 text-yellow-300" />
                  <span>पार्टी क्लब & गेम्स खोलें</span>
                </button>
              )}
            </div>
          ) : currentUser.plan === 'SWIS' ? (
            /* SWIS KIT */
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-lg bg-green-50 text-emerald-600 flex items-center justify-center font-bold mb-3 border border-green-200">
                    <Zap className="w-5 h-5" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">3.30% रिचार्ज कमीशन गाइड</h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Jio, Airtel, Vi, BSNL एवं DTH रिचार्ज पर सीधा 3.30% कमीशन प्राप्त करने की विस्तृत विधि।
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setShowRechargeGuideModal(true)}
                    className="flex-1 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-sm flex items-center justify-center gap-1.5 transition shadow-xs"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>कमीशन गाइड देखें व समझें</span>
                  </button>
                  <button
                    onClick={handleDownloadRechargeGuide}
                    className="p-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded-sm font-bold text-xs flex items-center justify-center transition"
                    title="गाइड PDF / फाइल डाउनलोड करें"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-lg bg-blue-50 text-[#2874f0] flex items-center justify-center font-bold mb-3 border border-blue-200">
                    <FileText className="w-5 h-5" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">डेली सेल्फ वर्क मैनुअल</h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    रोजाना 15-30 मिनट मोबाइल वर्क करके अतिरिक्त दैनिक आय अर्जित करने का व्यवस्थित ब्लूप्रिंट।
                  </p>
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setShowDailyWorkManualModal(true)}
                    className="flex-1 py-2 bg-[#2874f0] hover:bg-[#1258c7] text-white font-bold text-xs rounded-sm flex items-center justify-center gap-1.5 transition shadow-xs"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>वर्क मैनुअल खोलें</span>
                  </button>
                  <button
                    onClick={handleDownloadDailyWorkManual}
                    className="p-2 bg-blue-50 hover:bg-blue-100 text-[#2874f0] border border-blue-200 rounded-sm font-bold text-xs flex items-center justify-center transition"
                    title="वर्क मैनुअल PDF / फाइल डाउनलोड करें"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center font-bold mb-3 border border-purple-200">
                    <MessageCircle className="w-5 h-5" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">SWIS मेंटरशिप व हेल्पलाइन</h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    रिचार्ज फेल्योर, ऑपरेटर पेंडिंग या कमीशन संबंधी प्रश्नों के लिए आधिकारिक WhatsApp हेल्पडेस्क।
                  </p>
                </div>
                <a
                  href="https://api.whatsapp.com/send?phone=918877490845&text=Namaste%20ACC%20Support%2C%20mujhe%20SWIS%20Recharge%20kit%20me%20help%20chahiye."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-sm flex items-center justify-center gap-1.5 transition text-center shadow-xs"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-emerald-400" />
                  <span>हेल्पलाइन से जुड़ें</span>
                </a>
              </div>
            </div>
          ) : (
            /* TWIS KIT */
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-lg bg-blue-50 text-[#2874f0] flex items-center justify-center font-bold mb-3 border border-blue-200">
                    <TrendingUp className="w-5 h-5" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">₹150 डायरेक्ट इनकम रोडमैप</h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    अपने कॉलेज व सर्किल के 10-50 दोस्तों को जोड़कर रोजाना ₹500 - ₹1500 कमाने की सिद्ध तकनीक।
                  </p>
                </div>
                <button
                  onClick={() => downloadTwisLeadershipRoadmap(currentUser.fullName, currentUser.accId)}
                  className="w-full py-2 bg-[#2874f0] hover:bg-[#1258c7] text-white font-bold text-xs rounded-sm flex items-center justify-center gap-1.5 transition shadow-xs"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>लीडरशिप गाइड डाउनलोड</span>
                </button>
              </div>

              <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold mb-3 border border-emerald-200">
                    <Share2 className="w-5 h-5" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">WhatsApp स्टेटस व प्रमोशन किट</h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    बने-बनाए हिंदी एवं अंग्रेजी स्टेटस पोस्टर्स, अर्निंग प्रूफ टेक्स्ट और स्टोरी टेम्प्लेट्स।
                  </p>
                </div>
                <button
                  onClick={handleShareWhatsApp}
                  className="w-full py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-sm flex items-center justify-center gap-1.5 transition shadow-xs"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>WhatsApp पर शेयर करें</span>
                </button>
              </div>

              <div className="bg-white border border-gray-200 rounded-xl p-5 space-y-3 shadow-xs flex flex-col justify-between">
                <div>
                  <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-600 flex items-center justify-center font-bold mb-3 border border-amber-200">
                    <Users className="w-5 h-5" />
                  </div>
                  <h4 className="text-sm font-bold text-slate-900">डाउनलाइन मैनेजमेंट टूल्स</h4>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    अपनी टीम के सभी छात्रों का संपर्क, एक्टिवेशन स्थिति और दैनिक पेआउट ट्रैक करने के लिए डैशबोर्ड।
                  </p>
                </div>
                <button
                  onClick={() => setActiveTab('twis')}
                  className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-sm flex items-center justify-center gap-1.5 transition shadow-xs"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>टीम हब खोलें</span>
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 3: TWIS Refer & Earn Portal */}
      {activeTab === 'twis' && (
        <div className="space-y-6">
          {/* Referral Banner */}
          <div className="bg-gradient-to-r from-[#2874f0] via-[#1c52b8] to-[#124296] text-white rounded-xl p-6 sm:p-7 shadow-sm border border-blue-400/20">
            <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold text-[#ffe500] uppercase tracking-widest bg-blue-900/50 px-2.5 py-0.5 rounded border border-blue-300/30">
                  TEAM WORKING INCOME SYSTEM (TWIS)
                </span>
                <h3 className="text-xl sm:text-2xl font-black font-display text-white mt-2">
                  हर सफल स्टूडेंट रेफरल पर निश्चित ₹150 डायरेक्ट इनकम
                </h3>
                <p className="text-xs text-blue-100 mt-1 max-w-xl leading-relaxed">
                  कॉलेज व कोचिंग के दोस्तों को ACC से जोड़ें। जब भी कोई आपकी Sponsor ID <strong>{currentUser.accId}</strong> से अपनी 🆔 एक्टिवेट करेगा, आपको सीधा ₹150 तुरंत मिलेगा!
                </p>
              </div>

              <div className="bg-white text-slate-900 p-4 rounded-lg text-center shrink-0 w-full sm:w-auto shadow-md">
                <span className="text-[10px] text-slate-500 block font-semibold">कुल रेफरल अर्निंग</span>
                <span className="font-mono-acc font-black text-2xl sm:text-3xl text-[#2874f0] tabular-nums">
                  ₹{(Number(currentUser.twisEarnings) || 0).toFixed(2)}
                </span>
                <span className="text-[11px] text-slate-600 block mt-0.5">
                  ({currentUser.referralsCount} छात्र जुड़े)
                </span>
              </div>
            </div>

            {/* Invite Links Bar */}
            <div className="mt-5 pt-4 border-t border-blue-400/30 flex flex-col sm:flex-row items-center gap-3">
              <div className="w-full bg-white text-slate-800 border border-gray-200 rounded-sm px-3 py-2 flex items-center justify-between text-xs">
                <span className="text-slate-600 break-all mr-2 font-mono-acc">
                  {getAppBaseUrl()}/?sponsor={currentUser.accId}
                </span>
                <button
                  onClick={handleCopyLink}
                  className="px-3 py-1 bg-slate-100 hover:bg-slate-200 text-[#2874f0] font-bold rounded-sm shrink-0 transition"
                >
                  {copiedLink ? 'कॉपी हो गया!' : 'Copy Link'}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowAddMemberModal(true)}
                className="w-full sm:w-auto px-4 py-2.5 bg-gradient-to-r from-orange-500 to-amber-600 hover:from-orange-600 hover:to-amber-700 text-white font-black text-xs rounded-sm shrink-0 flex items-center justify-center gap-2 transition shadow-md cursor-pointer"
              >
                <UserPlus className="w-4 h-4 text-yellow-200" />
                <span>➕ अपने नीचे नया सदस्य जोड़ें</span>
              </button>

              <button
                onClick={handleShareWhatsApp}
                className="w-full sm:w-auto px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-sm shrink-0 flex items-center justify-center gap-2 transition shadow-sm"
              >
                <Share2 className="w-4 h-4" />
                <span>WhatsApp पर शेयर करें</span>
              </button>
            </div>
          </div>

          {/* 30-Day Referral Trend Chart using Recharts */}
          <ReferralTrendChart referrals={referrals} />

          {/* Real Team Members List - Clean White Card */}
          <div className="bg-white border border-gray-200 rounded-xl p-5 sm:p-6 space-y-4 shadow-xs">
            <h4 className="text-sm font-bold text-slate-900 flex items-center justify-between border-b border-gray-100 pb-3">
              <span>आपकी टीम के डायरेक्ट सदस्य (Direct Student Team)</span>
              <span className="text-xs text-slate-500">{referrals.length} सदस्य</span>
            </h4>

            {referrals.length === 0 ? (
              <div className="text-center py-10 bg-[#f1f2f4] rounded-lg border border-gray-200 p-6 space-y-3">
                <Users className="w-10 h-10 text-slate-400 mx-auto" />
                <p className="text-xs text-slate-600 max-w-sm mx-auto">
                  आपकी टीम में अभी तक कोई सदस्य नहीं जुड़ा है। 
                  ऊपर दिए गए रेफरल लिंक को अपने कॉलेज और WhatsApp ग्रुप्स में शेयर करके पहला ₹150 कमाएं!
                </p>
                <button
                  onClick={handleShareWhatsApp}
                  className="inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-sm transition shadow-sm"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>अभी दोस्तों को इनवाइट करें</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {referrals.map((r) => (
                  <div
                    key={r.id}
                    className="bg-slate-50 border border-gray-200 rounded-lg p-3.5 text-xs space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-slate-900 break-words leading-tight">{r.referredName}</span>
                      <span className="text-emerald-700 font-bold font-mono-acc shrink-0">+₹{r.bonusAmount}</span>
                    </div>
                    <p className="font-mono-acc text-[#2874f0] text-[11px] font-semibold">{r.referredAccId}</p>
                    <div className="flex items-center justify-between text-[10px] text-slate-500 pt-1 border-t border-gray-200">
                      <span>प्लान: {r.plan}</span>
                      <span>{r.date}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 6: Comprehensive Profile Edit & Audit History Portal */}
      {activeTab === 'profile' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 animate-fadeIn">
          <div className="lg:col-span-7 bg-white border border-gray-200 rounded-xl p-5 sm:p-6 space-y-5 shadow-xs">
            {/* Header & Sub-Tabs */}
            <div className="border-b border-gray-100 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Edit3 className="w-5 h-5 text-[#fb641b]" />
                  <span>मेरी प्रोफाइल व व्यक्तिगत विवरण (Edit Profile)</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  आप अपना नाम, मोबाइल, पता, योग्यता व बैंक विवरण कभी भी अपडेट कर सकते हैं।
                </p>
              </div>

              {/* Sub-view switcher */}
              <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-lg shrink-0">
                <button
                  type="button"
                  onClick={() => setProfileViewMode('form')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    profileViewMode === 'form'
                      ? 'bg-white text-[#2874f0] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>एडिट फॉर्म</span>
                </button>
                <button
                  type="button"
                  onClick={() => setProfileViewMode('audit_history')}
                  className={`px-3 py-1.5 rounded-md text-xs font-bold transition flex items-center gap-1.5 cursor-pointer ${
                    profileViewMode === 'audit_history'
                      ? 'bg-white text-emerald-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <History className="w-3.5 h-3.5" />
                  <span>अपडेट हिस्ट्री ({currentUser.editHistory?.length || 0})</span>
                </button>
              </div>
            </div>

            {profileSaveSuccess && (
              <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs rounded-sm flex items-center gap-2 animate-fadeIn shadow-xs font-semibold">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>{profileSaveSuccess}</span>
              </div>
            )}

            {profileSaveError && (
              <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-sm flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
                <span>{profileSaveError}</span>
              </div>
            )}

            {profileViewMode === 'form' ? (
              <div className="space-y-4">
                {/* 🔐 Google Sign-In Optional 2FA Security Badge */}
                <div className="p-3.5 bg-gradient-to-r from-emerald-50 to-teal-50 border border-emerald-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-black text-emerald-950">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span>Google ईमेल 2FA सुरक्षा बैज (Optional Security)</span>
                    </div>
                    {currentUser.googleVerifiedEmail ? (
                      <p className="text-[11px] text-emerald-800 font-semibold truncate">
                        ✓ सत्यापित Google खाता: <span className="font-mono">{currentUser.googleVerifiedEmail}</span>
                      </p>
                    ) : (
                      <p className="text-[11px] text-slate-600">
                        अपने ACC खाते की अतिरिक्त सुरक्षा हेतु अपना Google ईमेल लिंक व सत्यापित करें।
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={isGoogleVerifying}
                    onClick={handleGoogleVerify2FA}
                    className={`px-3 py-2 rounded-lg text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer transition shrink-0 ${
                      currentUser.googleVerifiedEmail
                        ? 'bg-white text-emerald-700 border border-emerald-300 hover:bg-emerald-50'
                        : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>
                      {isGoogleVerifying
                        ? 'सत्यापित हो रहा है...'
                        : currentUser.googleVerifiedEmail
                        ? 'Google खाता बदलें'
                        : 'Google से सत्यापित करें'}
                    </span>
                  </button>
                </div>

              <form onSubmit={handleSaveProfileSettings} className="space-y-4">
                {/* 🔒 LOCKED IDENTIFIERS NOTICE BANNER */}
                <div className="p-3.5 bg-amber-50/80 border border-amber-300 rounded-xl space-y-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 text-amber-950 font-bold text-xs">
                      <Lock className="w-3.5 h-3.5 text-amber-700" />
                      <span>सिस्टम सुरक्षित एवं स्थायी विवरण (Locked Identifiers - Non-Editable)</span>
                    </div>
                    <span className="text-[10px] font-bold bg-amber-200 text-amber-950 px-2 py-0.5 rounded-full border border-amber-300">
                      🔒 स्थायी लॉक
                    </span>
                  </div>
                  <p className="text-[11px] text-amber-800 leading-relaxed">
                    सुरक्षा एवं कानूनी पारदर्शिता हेतु आपकी <strong>Unique ACC ID</strong> और <strong>Sponsor ID</strong> स्थायी हैं और इन्हें बदला नहीं जा सकता। बाकी सभी व्यक्तिगत व संपर्क विवरण आप अपनी सुविधानुसार नीचे कभी भी अपडेट कर सकते हैं।
                  </p>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-xs">
                    <div className="bg-white p-2 rounded-lg border border-amber-200">
                      <span className="text-[10px] text-slate-500 font-medium block">आपकी Unique ACC ID:</span>
                      <div className="flex items-center justify-between mt-0.5">
                        <span className="font-mono-acc font-black text-slate-900 text-xs">{currentUser.accId}</span>
                        <Lock className="w-3 h-3 text-slate-400" />
                      </div>
                    </div>

                    <div className="bg-white p-2 rounded-lg border border-amber-200">
                      <span className="text-[10px] text-slate-500 font-medium block">Sponsor ID:</span>
                      <div className="flex items-center justify-between mt-0.5">
                        <span className="font-mono-acc font-black text-slate-900 text-xs">{currentUser.sponsorId || 'ACC-ADMIN'}</span>
                        <Lock className="w-3 h-3 text-slate-400" />
                      </div>
                    </div>

                    <div className="bg-white p-2 rounded-lg border border-amber-200">
                      <span className="text-[10px] text-slate-500 font-medium block">सक्रिय प्लान:</span>
                      <div className="flex items-center justify-between mt-0.5">
                        <span className="font-bold text-[#2874f0] text-xs">{currentUser.plan} प्लान (₹249)</span>
                        <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                      </div>
                    </div>
                  </div>
                </div>

                {/* SECTION 1: PRIMARY PERSONAL DETAILS */}
                <div className="p-3.5 bg-slate-50 border border-gray-200 rounded-xl space-y-2.5">
                  <div className="flex items-center gap-1.5 border-b border-gray-200 pb-1.5">
                    <User className="w-3.5 h-3.5 text-[#2874f0]" />
                    <h4 className="text-xs font-bold text-slate-900">1. व्यक्तिगत विवरण (Personal Details)</h4>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 mb-1">
                        पूरा नाम (Full Name) <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="text"
                        value={editFullName}
                        onChange={(e) => setEditFullName(e.target.value)}
                        placeholder="उदा. Rahul Kumar"
                        required
                        className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs text-slate-900 font-semibold focus:outline-none focus:border-[#2874f0] focus:ring-1 focus:ring-[#2874f0]"
                      />
                      <span className="text-[10px] text-slate-500 mt-0.5 block">यह नाम आपके डिजिटल आईडी कार्ड पर दिखेगा</span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 mb-1 flex items-center gap-1">
                        <AtSign className="w-3 h-3 text-indigo-600" />
                        <span>यूनिक यूज़रनेम (@Username)</span>
                      </label>
                      <input
                        type="text"
                        value={editUsername}
                        onChange={(e) => setEditUsername(e.target.value.replace(/[^a-zA-Z0-9_.-]/g, '').slice(0, 32))}
                        placeholder="उदा. rahul_acc249"
                        className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs font-mono-acc text-slate-900 font-semibold focus:outline-none focus:border-[#2874f0] focus:ring-1 focus:ring-[#2874f0]"
                      />
                      <span className="text-[10px] text-slate-500 mt-0.5 block">हर सदस्य के लिए 100% यूनिक पब्लिक हैंडल</span>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 mb-1">
                        शैक्षणिक योग्यता (Qualification)
                      </label>
                      <select
                        value={editQualification}
                        onChange={(e) => setEditQualification(e.target.value)}
                        className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs text-slate-900 font-semibold focus:outline-none focus:border-[#2874f0]"
                      >
                        <option value="10th Pass">10वीं पास (10th Pass)</option>
                        <option value="12th Pass">12वीं पास (12th Pass)</option>
                        <option value="Undergraduate">कॉलेज छात्र (Undergraduate)</option>
                        <option value="Graduate">स्नातक (Graduate)</option>
                        <option value="Post Graduate">परास्नातक (Post Graduate)</option>
                        <option value="Diploma / ITI">डिप्लोमा / आईटीआई</option>
                        <option value="Other">अन्य (Other)</option>
                      </select>
                    </div>
                  </div>
                </div>

                {/* SECTION 2: CONTACT DETAILS */}
                <div className="p-3.5 bg-slate-50 border border-gray-200 rounded-xl space-y-2.5">
                  <div className="flex items-center gap-1.5 border-b border-gray-200 pb-1.5">
                    <Phone className="w-3.5 h-3.5 text-emerald-600" />
                    <h4 className="text-xs font-bold text-slate-900">2. संपर्क विवरण (Contact Details)</h4>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 mb-1">
                        मोबाइल नंबर (Calling Mobile) <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="tel"
                        value={editMobile}
                        onChange={(e) => setEditMobile(e.target.value.replace(/[^0-9]/g, ''))}
                        maxLength={10}
                        placeholder="10 अंक"
                        required
                        className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs font-mono-acc text-slate-900 focus:outline-none focus:border-[#2874f0]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 mb-1">
                        व्हाट्सएप नंबर (WhatsApp Number) <span className="text-red-500">*</span>
                      </label>
                      <input
                        type="tel"
                        value={editWhatsapp}
                        onChange={(e) => setEditWhatsapp(e.target.value.replace(/[^0-9]/g, ''))}
                        maxLength={10}
                        placeholder="10 अंक"
                        required
                        className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs font-mono-acc text-slate-900 focus:outline-none focus:border-[#2874f0]"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1">
                        <label className="block text-[11px] font-bold text-slate-800 flex items-center gap-1">
                          <Send className="w-3 h-3 text-sky-500" />
                          <span>टेलीग्राम (Telegram)</span>
                        </label>
                        <span className="text-[9.5px] text-emerald-700 bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-200">
                          वैकल्पिक
                        </span>
                      </div>
                      <input
                        type="text"
                        value={editTelegram}
                        onChange={(e) => setEditTelegram(e.target.value)}
                        placeholder="उदा. @username या लिंक"
                        className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#2874f0]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 mb-1">
                        ईमेल आईडी (Email Address)
                      </label>
                      <input
                        type="email"
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        placeholder="उदा. name@gmail.com"
                        className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#2874f0]"
                      />
                    </div>
                  </div>
                </div>

                {/* SECTION 3: LOCATION & ADDRESS */}
                <div className="p-3.5 bg-slate-50 border border-gray-200 rounded-xl space-y-2.5">
                  <div className="flex items-center gap-1.5 border-b border-gray-200 pb-1.5">
                    <MapPin className="w-3.5 h-3.5 text-rose-600" />
                    <h4 className="text-xs font-bold text-slate-900">3. आवासीय पता व स्थान (Address & Location)</h4>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 mb-1">राज्य (State)</label>
                      <input
                        type="text"
                        value={editState}
                        onChange={(e) => setEditState(e.target.value)}
                        placeholder="उदा. Madhya Pradesh"
                        className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#2874f0]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 mb-1">शहर / जिला (City)</label>
                      <input
                        type="text"
                        value={editCity}
                        onChange={(e) => setEditCity(e.target.value)}
                        placeholder="उदा. Indore"
                        className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#2874f0]"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-800 mb-1">पिनकोड (Pincode)</label>
                      <input
                        type="text"
                        value={editPincode}
                        onChange={(e) => setEditPincode(e.target.value.replace(/[^0-9]/g, ''))}
                        maxLength={6}
                        placeholder="6 अंक (उदा. 452001)"
                        className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs font-mono-acc text-slate-900 focus:outline-none focus:border-[#2874f0]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-800 mb-1">पूरा पता (Full Address)</label>
                    <textarea
                      rows={2}
                      value={editAddress}
                      onChange={(e) => setEditAddress(e.target.value)}
                      placeholder="मकान नंबर, वार्ड, कॉलोनी या गांव/कस्बा"
                      className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#2874f0]"
                    />
                  </div>
                </div>

                {/* Profile Photo Uploader */}
                <div className="p-4 bg-slate-50 border border-gray-200 rounded-xl flex flex-col sm:flex-row items-center gap-4">
                <div className="relative shrink-0">
                  <div className="w-24 h-24 rounded-full bg-slate-200 border-3 border-[#2874f0] flex items-center justify-center overflow-hidden shadow-sm">
                    {profileAvatar ? (
                      <img src={profileAvatar} alt="Profile preview" className="w-full h-full object-cover" />
                    ) : (
                      <User className="w-12 h-12 text-slate-400" />
                    )}
                  </div>
                  {profileAvatar && (
                    <button
                      type="button"
                      onClick={() => setProfileAvatar('')}
                      className="absolute -top-1 -right-1 bg-red-600 hover:bg-red-700 text-white p-1 rounded-full shadow-xs"
                      title="फोटो हटाएं"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="text-center sm:text-left flex-1 space-y-1">
                  <label className="block text-xs font-bold text-slate-900">
                    डिजिटल ID कार्ड प्रोफाइल फोटो (Passport Photo)
                  </label>
                  <p className="text-[11px] text-slate-500">
                    यह फोटो आपके ऑफिशियल ACC डिजिटल आईडी कार्ड और डैशबोर्ड हेडर पर लाइव दिखेगी।
                  </p>
                  <div className="pt-1.5 flex flex-wrap gap-2 justify-center sm:justify-start">
                    <label className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-[#2874f0] hover:bg-[#1258c7] text-white font-bold text-xs rounded-sm cursor-pointer shadow-xs transition">
                      <Camera className="w-3.5 h-3.5" />
                      <span>{profileAvatar ? 'फोटो बदलें' : '📷 फोटो अपलोड करें'}</span>
                      <input type="file" accept="image/*" onChange={handleAvatarFileSelected} className="hidden" />
                    </label>
                    {profileAvatar && (
                      <>
                        <button
                          type="button"
                          onClick={handleReopenAvatarCropper}
                          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs rounded-sm border border-emerald-300 shadow-xs transition"
                          title="WhatsApp DP की तरह फोटो को ज़ूम और ड्रैग करके एडजस्ट करें"
                        >
                          <Crop className="w-3.5 h-3.5 text-emerald-600" />
                          <span>✂️ DP क्रॉप / एडजस्ट करें</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setProfileAvatar('')}
                          className="px-3 py-1.5 bg-red-50 hover:bg-red-100 text-red-600 font-bold text-xs rounded-sm border border-red-200 transition"
                        >
                          फोटो हटाएं
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Profile Address / Link */}
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  पर्सनल प्रोफाइल लिंक / सोशल मीडिया URL (Profile Address / Link)
                </label>
                <div className="relative">
                  <Globe className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                  <input
                    type="url"
                    value={profileLinkInput}
                    onChange={(e) => setProfileLinkInput(e.target.value)}
                    placeholder="उदा. https://instagram.com/your_username या https://myportfolio.com"
                    className="w-full bg-white border border-gray-300 rounded-sm pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#2874f0]"
                  />
                </div>
                <span className="text-[11px] text-slate-500 mt-1 block">
                  यह लिंक आपके डिजिटल आईडी कार्ड पर एक क्लिक करने योग्य बटन की तरह प्रदर्शित होगा।
                </span>
              </div>

              {/* Personal QR Code Uploader */}
              <div className="p-4 bg-purple-50/50 border border-purple-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-purple-900">
                    पर्सनल QR कोड इमेज (UPI पेमेंट QR या WhatsApp डायरेक्ट QR)
                  </label>
                  {personalQrInput && (
                    <span className="text-[10px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 font-bold">
                      QR सेट है ✓
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600">
                  यदि आप आईडी कार्ड पर अपना व्यक्तिगत QR कोड (जैसे PhonePe/GPay QR या WhatsApp QR) दिखाना चाहते हैं तो यहाँ अपलोड करें।
                </p>

                <div className="flex items-center gap-3 pt-1">
                  {personalQrInput && (
                    <img
                      src={personalQrInput}
                      alt="Personal QR preview"
                      className="w-14 h-14 object-contain rounded bg-white p-1 border border-purple-300 shadow-xs shrink-0"
                    />
                  )}
                  <div className="flex flex-wrap gap-2">
                    <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-purple-300 hover:border-purple-500 text-purple-800 font-bold text-xs rounded-sm cursor-pointer shadow-xs transition">
                      <QrCode className="w-3.5 h-3.5 text-purple-600" />
                      <span>{personalQrInput ? 'QR बदलें' : 'QR कोड अपलोड करें'}</span>
                      <input type="file" accept="image/*" onChange={handlePersonalQrFileSelected} className="hidden" />
                    </label>
                    {personalQrInput && (
                      <>
                        <button
                          type="button"
                          onClick={handleReopenQrCropper}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs rounded-sm border border-emerald-300 shadow-xs transition"
                          title="QR कोड को चौकोर फ्रेम में सही सेट करें"
                        >
                          <Crop className="w-3.5 h-3.5 text-emerald-600" />
                          <span>✂️ QR क्रॉप करें</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPersonalQrInput('')}
                          className="px-2.5 py-1.5 bg-red-50 text-red-600 font-bold text-xs rounded-sm border border-red-200"
                        >
                          हटाएं
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>

              {/* Privacy & Visibility Settings (Sponsor ID Card) */}
              <div className="p-4 bg-indigo-50/50 border border-indigo-200 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-indigo-700" />
                    <label className="block text-xs font-bold text-indigo-950">
                      स्पॉन्सर कार्ड प्राइवेसी सेटिंग्स (Privacy & Visibility)
                    </label>
                  </div>
                  <span className="text-[10px] text-indigo-700 bg-white px-2 py-0.5 rounded border border-indigo-200 font-bold">
                    सुरक्षा नियंत्रण
                  </span>
                </div>
                <p className="text-[11px] text-slate-600">
                  जब कोई नया व्यक्ति आपके रेफरल लिंक से आपके स्पॉन्सर आईडी कार्ड को देखता है, तो आप अपनी क्या जानकारी दिखाना या छुपाना चाहते हैं:
                </p>

                <div className="space-y-2 pt-1 text-xs">
                  {/* Mobile Privacy Toggle */}
                  <div className="flex items-center justify-between p-2.5 bg-white rounded-lg border border-indigo-100">
                    <div>
                      <span className="font-bold text-slate-800 block text-[11.5px]">
                        पर्सनल मोबाइल नंबर दिखाएं (Show Mobile)
                      </span>
                      <span className="text-[10.5px] text-slate-500">
                        {privacySettings.showMobile
                          ? '🟢 सार्वजनिक: स्पॉन्सर कार्ड पर आपका पूरा नंबर दिखेगा'
                          : '🔒 सुरक्षित (अनुशंसित): नंबर 98••••••12 के रूप में छुपा रहेगा'}
                      </span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(privacySettings.showMobile)}
                        onChange={(e) => setPrivacySettings({ ...privacySettings, showMobile: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-8 h-4 bg-gray-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-600"></div>
                    </label>
                  </div>

                  {/* WhatsApp Direct Chat Toggle */}
                  <div className="flex items-center justify-between p-2.5 bg-white rounded-lg border border-indigo-100">
                    <div>
                      <span className="font-bold text-slate-800 block text-[11.5px]">
                        व्हाट्सएप डायरेक्ट चैट लिंक (Show WhatsApp)
                      </span>
                      <span className="text-[10.5px] text-slate-500">
                        {privacySettings.showWhatsapp
                          ? '🟢 चालू: विजिटर्स सीधे आपसे WhatsApp चैट कर सकेंगे'
                          : '🔒 बंद: पर्सनल नंबर छुपा रहेगा'}
                      </span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(privacySettings.showWhatsapp)}
                        onChange={(e) => setPrivacySettings({ ...privacySettings, showWhatsapp: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-8 h-4 bg-gray-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-600"></div>
                    </label>
                  </div>

                  {/* Email Privacy Toggle */}
                  <div className="flex items-center justify-between p-2.5 bg-white rounded-lg border border-indigo-100">
                    <div>
                      <span className="font-bold text-slate-800 block text-[11.5px]">
                        ईमेल पता दिखाएं (Show Email)
                      </span>
                      <span className="text-[10.5px] text-slate-500">
                        {privacySettings.showEmail ? '🟢 चालू: ईमेल प्रदर्शित होगा' : '🔒 बंद: ईमेल सुरक्षित रहेगा'}
                      </span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(privacySettings.showEmail)}
                        onChange={(e) => setPrivacySettings({ ...privacySettings, showEmail: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-8 h-4 bg-gray-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-600"></div>
                    </label>
                  </div>

                  {/* City & State Privacy Toggle */}
                  <div className="flex items-center justify-between p-2.5 bg-white rounded-lg border border-indigo-100">
                    <div>
                      <span className="font-bold text-slate-800 block text-[11.5px]">
                        शहर व राज्य दिखाएं (Show City/State)
                      </span>
                      <span className="text-[10.5px] text-slate-500">
                        {privacySettings.showCity === true ? '🟢 चालू: शहर व राज्य दिखेगा' : '🔒 बंद: केवल "भारत (India)" दिखेगा'}
                      </span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={privacySettings.showCity === true}
                        onChange={(e) => setPrivacySettings({ ...privacySettings, showCity: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-8 h-4 bg-gray-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-600"></div>
                    </label>
                  </div>

                  {/* Personal QR on Sponsor Card Toggle */}
                  <div className="flex items-center justify-between p-2.5 bg-white rounded-lg border border-indigo-100">
                    <div>
                      <span className="font-bold text-slate-800 block text-[11.5px]">
                        स्पॉन्सर कार्ड पर पर्सनल QR दिखाएं (Personal QR on Sponsor Card)
                      </span>
                      <span className="text-[10.5px] text-slate-500">
                        {privacySettings.showPersonalQr ? '🟢 चालू: पर्सनल QR दिखेगा' : '🔒 बंद (सुरक्षित): हमेशा ऑफिशियल रेफरल QR ही दिखेगा'}
                      </span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={Boolean(privacySettings.showPersonalQr)}
                        onChange={(e) => setPrivacySettings({ ...privacySettings, showPersonalQr: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-8 h-4 bg-gray-300 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-600"></div>
                    </label>
                  </div>
                </div>
              </div>

              {/* Payment Address & Bank/UPI Details (Self or Parents) */}
              <div className="p-4 bg-emerald-50/50 border border-emerald-200 rounded-xl space-y-3.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wallet className="w-4 h-4 text-emerald-700" />
                    <label className="block text-xs font-bold text-emerald-950">
                      पेआउट बैंक व UPI पता (दैनिक कमाई निकासी हेतु - खुद का या माता/पिता का खाता)
                    </label>
                  </div>
                  <span className="text-[10px] text-emerald-800 bg-white px-2 py-0.5 rounded border border-emerald-200 font-bold">
                    पेआउट सुरक्षा
                  </span>
                </div>
                <p className="text-[11px] text-slate-600">
                  आपकी दैनिक <strong>SWIS 3.30% रिचार्ज कमीशन</strong> एवं <strong>TWIS ₹150 रेफरल आय</strong> सीधे इसी पते/खाते में भेजी जाती है। यदि आपके पास खुद का बैंक या UPI नहीं है, तो माता-पिता का खाता उपयोग करें।
                </p>

                {/* Relation Selector */}
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-bold text-slate-800">
                    खाता धारक का संबंध (Account Holder):
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                    {[
                      { id: 'Self', label: '👦 खुद का खाता' },
                      { id: 'Father', label: '👨 पिताजी का खाता' },
                      { id: 'Mother', label: '👩 माताजी का खाता' },
                      { id: 'Guardian', label: '🛡️ अभिभावक / परिजन' },
                    ].map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setPayoutHolderRelation(item.id as any)}
                        className={`p-2 rounded-lg border text-center transition font-semibold ${
                          payoutHolderRelation === item.id
                            ? 'bg-emerald-100/70 border-emerald-600 text-emerald-900 font-bold shadow-xs'
                            : 'bg-white border-gray-200 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      खाता धारक का नाम (Beneficiary Name)
                    </label>
                    <input
                      type="text"
                      value={payoutHolderName}
                      onChange={(e) => setPayoutHolderName(e.target.value)}
                      placeholder="उदा. रमेश कुमार / आपका नाम"
                      className="w-full bg-white border border-gray-300 rounded-sm px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-700 mb-1">
                      पेआउट UPI ID (Google Pay / PhonePe / Paytm)
                    </label>
                    <input
                      type="text"
                      value={payoutUpiId}
                      onChange={(e) => setPayoutUpiId(e.target.value.replace(/\s/g, ''))}
                      placeholder="उदा. 9876543210@paytm या name@oksbi"
                      className="w-full bg-white border border-gray-300 rounded-sm px-3 py-2 text-xs font-mono-acc text-slate-900 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                {/* Bank Account Details */}
                <div className="bg-white p-3 rounded-lg border border-emerald-200/80 space-y-2">
                  <span className="text-[11px] font-bold text-slate-800 flex items-center gap-1">
                    <Building2 className="w-3.5 h-3.5 text-[#2874f0]" /> बैंक खाता विवरण (वैकल्पिक / Optional)
                  </span>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs">
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-0.5">बैंक का नाम</label>
                      <input
                        type="text"
                        value={payoutBankName}
                        onChange={(e) => setPayoutBankName(e.target.value)}
                        placeholder="उदा. SBI / PNB / HDFC"
                        className="w-full bg-slate-50 border border-gray-200 rounded-sm px-2.5 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-0.5">खाता संख्या (A/C No.)</label>
                      <input
                        type="text"
                        value={payoutAccountNumber}
                        onChange={(e) => setPayoutAccountNumber(e.target.value.replace(/\s/g, ''))}
                        placeholder="उदा. 39182910291"
                        className="w-full bg-slate-50 border border-gray-200 rounded-sm px-2.5 py-1.5 text-xs font-mono-acc text-slate-900 focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-500 mb-0.5">IFSC कोड</label>
                      <input
                        type="text"
                        value={payoutIfsc}
                        onChange={(e) => setPayoutIfsc(e.target.value.toUpperCase().replace(/\s/g, ''))}
                        placeholder="उदा. SBIN0001234"
                        className="w-full bg-slate-50 border border-gray-200 rounded-sm px-2.5 py-1.5 text-xs font-mono-acc text-slate-900 focus:outline-none focus:border-emerald-600"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Save and Reset Buttons */}
              <div className="pt-2 flex flex-col sm:flex-row items-center gap-2.5">
                <button
                  type="submit"
                  disabled={isSavingProfile}
                  className="w-full sm:flex-1 py-3 bg-[#fb641b] hover:bg-[#e85a14] text-white font-bold text-xs rounded-lg shadow-md flex items-center justify-center gap-2 transition disabled:opacity-50 cursor-pointer"
                >
                  {isSavingProfile ? (
                    <span>सहेज रहे हैं...</span>
                  ) : (
                    <>
                      <Save className="w-4 h-4" />
                      <span>💾 सभी प्रोफाइल बदलाव सहेजें (Save Profile Changes)</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setEditFullName(currentUser.fullName || '');
                    setEditMobile(currentUser.mobile || '');
                    setEditWhatsapp(currentUser.whatsapp || '');
                    setEditTelegram(currentUser.telegram || '');
                    setEditEmail(currentUser.email || '');
                    setEditQualification(currentUser.qualification || 'Graduate');
                    setEditState(currentUser.state || '');
                    setEditCity(currentUser.city || '');
                    setEditPincode(currentUser.pincode || '');
                    setEditAddress(currentUser.address || '');
                    setProfileAvatar(currentUser.avatarUrl || '');
                    setProfileLinkInput(currentUser.profileLink || '');
                    setPersonalQrInput(currentUser.personalQrUrl || '');
                    setProfileSaveSuccess('फॉर्म रीसेट कर दिया गया।');
                    setTimeout(() => setProfileSaveSuccess(''), 2500);
                  }}
                  className="w-full sm:w-auto px-4 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg border border-gray-200 transition cursor-pointer"
                >
                  🔄 रीसेट
                </button>
              </div>
            </form>
              </div>
            ) : (
              /* MY EDIT HISTORY AUDIT LOG VIEW */
              <div className="space-y-4">
                <div className="flex items-center justify-between bg-blue-50/60 p-3 rounded-lg border border-blue-200">
                  <div className="flex items-center gap-2">
                    <History className="w-4 h-4 text-[#2874f0]" />
                    <span className="text-xs font-bold text-slate-800">
                      मेरी प्रोफाइल अपडेट हिस्ट्री (My Profile Edit Log)
                    </span>
                  </div>
                  <span className="text-[11px] font-bold text-[#2874f0] bg-white px-2 py-0.5 rounded border border-blue-200">
                    कुल {currentUser.editHistory?.length || 0} बार अपडेट किया गया
                  </span>
                </div>

                {(!currentUser.editHistory || currentUser.editHistory.length === 0) ? (
                  <div className="text-center py-10 bg-slate-50 rounded-xl border border-dashed border-gray-200 space-y-2">
                    <History className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="text-xs font-bold text-slate-600">
                      अभी तक आपने कोई प्रोफाइल विवरण अपडेट नहीं किया है।
                    </p>
                    <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                      जब भी आप अपना नाम, मोबाइल, पता, या बैंक विवरण बदलेंगे, यहाँ पुराना और नया विवरण तारीख के साथ दिखाई देगा।
                    </p>
                    <button
                      type="button"
                      onClick={() => setProfileViewMode('form')}
                      className="mt-2 px-3.5 py-1.5 bg-[#2874f0] text-white font-bold text-xs rounded-lg transition cursor-pointer"
                    >
                      प्रोफाइल एडिट करें
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {currentUser.editHistory.map((log, idx) => (
                      <div key={log.id || idx} className="bg-white border border-gray-200 rounded-xl p-3.5 shadow-xs space-y-2.5">
                        <div className="flex items-center justify-between border-b border-gray-100 pb-2 text-xs">
                          <div className="flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                            <span className="font-bold text-slate-800">अपडेट सेशन #{currentUser.editHistory!.length - idx}</span>
                          </div>
                          <span className="text-[11px] text-slate-500 flex items-center gap-1 font-mono-acc">
                            <Clock className="w-3 h-3 text-slate-400" />
                            {new Date(log.timestamp).toLocaleString('hi-IN')}
                          </span>
                        </div>

                        <div className="overflow-x-auto">
                          <table className="w-full text-[11px] text-left border-collapse">
                            <thead>
                              <tr className="bg-slate-50 text-slate-600 border-b border-gray-200">
                                <th className="py-1 px-2 font-bold">फ़ील्ड नाम</th>
                                <th className="py-1 px-2 font-bold text-red-700">पुराना मान (Old Value)</th>
                                <th className="py-1 px-2 font-bold text-emerald-700">नया मान (New Value)</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                              {log.changes.map((change, cIdx) => (
                                <tr key={cIdx} className="hover:bg-slate-50/50">
                                  <td className="py-1.5 px-2 font-semibold text-slate-800">{change.fieldLabel}</td>
                                  <td className="py-1.5 px-2 font-mono text-red-600 bg-red-50/40 rounded line-through">
                                    {change.oldValue}
                                  </td>
                                  <td className="py-1.5 px-2 font-mono text-emerald-700 font-bold bg-emerald-50/40 rounded">
                                    {change.newValue}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* RIGHT: Live ID Card Preview with Photo & Link */}
          <div className="lg:col-span-5 space-y-3">
            <div className="bg-white border border-gray-200 rounded-xl p-4 shadow-xs sticky top-20">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-slate-800 uppercase tracking-wider block">
                  लाइव डिजिटल 🆔 कार्ड प्रिव्यू (Live Preview)
                </span>
                <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold">
                  रियल-टाइम सिंक ✓
                </span>
              </div>
              <p className="text-[11px] text-slate-500 mb-3">
                जैसे ही आप अपना नाम, फोटो या शहर अपडेट करेंगे, आपका यह स्टूडेंट पहचान पत्र तुरंत नए विवरण के साथ अपडेट हो जाएगा:
              </p>
              <DigitalIdCard
                member={{
                  ...currentUser,
                  fullName: editFullName || currentUser.fullName,
                  mobile: editMobile || currentUser.mobile,
                  whatsapp: editWhatsapp || currentUser.whatsapp,
                  email: editEmail || currentUser.email,
                  city: editCity || currentUser.city,
                  state: editState || currentUser.state,
                  avatarUrl: profileAvatar || currentUser.avatarUrl,
                  profileLink: profileLinkInput || currentUser.profileLink,
                  personalQrUrl: personalQrInput || currentUser.personalQrUrl,
                  privacySettings: privacySettings,
                }}
                onUpdateMember={onUpdateUser}
              />
            </div>
          </div>
        </div>
      )}
      {activeTab === 'swis' && (
        <div className="space-y-6">
          <div className="bg-white border border-gray-200 rounded-xl p-6 sm:p-7 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs font-bold text-emerald-700 uppercase tracking-widest bg-green-50 px-2 py-0.5 rounded border border-green-200">
                  SELF WORKING INCOME SYSTEM (SWIS)
                </span>
                <h3 className="text-xl sm:text-2xl font-black font-display text-slate-900 mt-2">
                  सभी मोबाइल रिचार्ज पर 3.30% फिक्स्ड कमीशन
                </h3>
                <p className="text-xs text-slate-600 mt-1 max-w-xl">
                  Google Pay या PhonePe के अतिरिक्त चार्जेस से बचें। ACC Real App में आपको प्रत्येक रिचार्ज पर 3.30% कमीशन सीधा मिलता है।
                </p>
              </div>
              <div className="bg-green-50 p-4 rounded-lg border border-green-200 text-center shrink-0 w-full sm:w-auto">
                <span className="text-[10px] text-slate-600 block font-semibold">SWIS फिक्स्ड रेट</span>
                <span className="font-mono-acc font-black text-2xl text-emerald-700">3.30%</span>
                <span className="text-[10px] text-slate-600 block mt-0.5">सभी टेलीकॉम ऑपरेटर</span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
              <div className="bg-[#f1f2f4] p-3.5 rounded-lg border border-gray-200">
                <span className="text-slate-600 text-xs block">₹299 मासिक रिचार्ज पर</span>
                <strong className="text-emerald-700 font-mono-acc text-sm block mt-1">₹9.86 कमीशन</strong>
                <span className="text-[10px] text-slate-500">10 रिचार्ज = ₹98.60 बचत</span>
              </div>
              <div className="bg-[#f1f2f4] p-3.5 rounded-lg border border-gray-200">
                <span className="text-slate-600 text-xs block">₹749 त्रैमासिक रिचार्ज पर</span>
                <strong className="text-emerald-700 font-mono-acc text-sm block mt-1">₹24.71 कमीशन</strong>
                <span className="text-[10px] text-slate-500">10 रिचार्ज = ₹247.10 बचत</span>
              </div>
              <div className="bg-[#f1f2f4] p-3.5 rounded-lg border border-gray-200">
                <span className="text-slate-600 text-xs block">₹2999 वार्षिक रिचार्ज पर</span>
                <strong className="text-emerald-700 font-mono-acc text-sm block mt-1">₹98.96 कमीशन</strong>
                <span className="text-[10px] text-slate-500">सीधा वॉलेट में तुरंत जमा</span>
              </div>
            </div>
          </div>

          <SwisRechargeDesk
            currentUser={currentUser}
            onUpdateUser={onUpdateUser}
            onOpenVerification={() => handleSelectTab('profile')}
          />
        </div>
      )}

      {/* TAB 5: Digital ACC ID Card */}
      {activeTab === 'idcard' && (
        <DigitalIdCard member={currentUser} onUpdateMember={onUpdateUser} />
      )}

      {/* TAB 6: विद्यार्थी स्किल अकेडमी (Real Ad-Free Video System & 2 Student Referral Breakdown) */}
      {activeTab === 'courses' && (() => {
        const academyCourses =
          siteConfig.academyCourses && siteConfig.academyCourses.length > 0
            ? siteConfig.academyCourses
            : DEFAULT_ACADEMY_COURSES;
        const safeLessonIdx = Math.min(currentLessonIdx, academyCourses.length - 1);
        const activeCourse = academyCourses[safeLessonIdx] || DEFAULT_ACADEMY_COURSES[0];

        const resolvePlayerSource = (rawUrl: string): { kind: 'youtube' | 'video'; src: string } => {
          const trimmed = (rawUrl || '').trim();
          const defaultYt = `https://www.youtube.com/embed/ZK4EKBuybqw?autoplay=${isPlaying ? '1' : '0'}&rel=0&modestbranding=1&controls=1`;
          if (!trimmed) return { kind: 'youtube', src: defaultYt };
          try {
            const parsed = new URL(trimmed);
            if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
              return { kind: 'youtube', src: defaultYt };
            }
            const host = parsed.hostname.toLowerCase();
            if (host.includes('youtu.be')) {
              const id = parsed.pathname.replace('/', '').slice(0, 11);
              if (id) {
                return {
                  kind: 'youtube',
                  src: `https://www.youtube.com/embed/${encodeURIComponent(id)}?autoplay=${isPlaying ? '1' : '0'}&rel=0&modestbranding=1&controls=1`,
                };
              }
            }
            if (host.includes('youtube.com')) {
              const v = parsed.searchParams.get('v');
              if (v) {
                return {
                  kind: 'youtube',
                  src: `https://www.youtube.com/embed/${encodeURIComponent(v.slice(0, 11))}?autoplay=${isPlaying ? '1' : '0'}&rel=0&modestbranding=1&controls=1`,
                };
              }
              const parts = parsed.pathname.split('/').filter(Boolean);
              const markerIdx = parts.findIndex((p) => p === 'embed' || p === 'shorts');
              if (markerIdx >= 0 && parts[markerIdx + 1]) {
                return {
                  kind: 'youtube',
                  src: `https://www.youtube.com/embed/${encodeURIComponent(parts[markerIdx + 1].slice(0, 11))}?autoplay=${isPlaying ? '1' : '0'}&rel=0&modestbranding=1&controls=1`,
                };
              }
            }
            if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(parsed.pathname)) {
              return { kind: 'video', src: parsed.toString() };
            }
            return { kind: 'youtube', src: defaultYt };
          } catch {
            return { kind: 'youtube', src: defaultYt };
          }
        };

        const playerSource = resolvePlayerSource(activeCourse.videoUrl);
        const completedCount = completedLessons.filter((idx) => idx >= 0 && idx < academyCourses.length).length;
        const progressPercent = Math.round((completedCount / academyCourses.length) * 100);

        return (
        <div className="space-y-6 animate-fadeIn">
          {/* Header Banner */}
          <div className="bg-gradient-to-r from-blue-900 via-indigo-950 to-slate-900 text-white rounded-2xl p-5 sm:p-6 shadow-md border border-indigo-500/30 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-2 flex-wrap">
                <span className="text-[11px] font-black uppercase tracking-widest bg-emerald-500/20 text-emerald-300 px-3 py-1 rounded-full border border-emerald-400/30">
                  REAL VIDEO MASTERCLASS • 100% AD-FREE WINDOW
                </span>
                <span className="text-[11px] font-bold text-yellow-300 bg-yellow-400/20 px-2.5 py-0.5 rounded border border-yellow-300/30">
                  START YOUNG, RETIRE YOUNG
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-black font-display text-white">
                विद्यार्थी डिजिटल स्किल अकेडमी
              </h2>
              <p className="text-xs text-indigo-200 mt-1 max-w-xl leading-relaxed">
                कॉलेज की पढ़ाई के साथ-साथ हाई-पेइंग स्किल्स सीखें: 3.30% रिचार्ज सिस्टम, ₹150 रेफरल लीडरशिप, सोशल मीडिया मार्केटिंग और पर्सनल ब्रांडिंग।
              </p>
            </div>

            <div className="flex items-center gap-3 shrink-0">
              <button
                onClick={() => setShowCertificateModal(true)}
                className="px-4 py-2.5 bg-[#fb641b] hover:bg-[#e85a14] text-white font-bold rounded-lg text-xs shadow-md flex items-center gap-1.5 transition cursor-pointer"
              >
                <Award className="w-4 h-4 text-yellow-300" />
                <span>सर्टिफिकेट प्राप्त करें ({completedCount}/{academyCourses.length})</span>
              </button>
            </div>
          </div>

          {/* REAL AD-FREE VIDEO PLAYER WINDOW */}
          <div className="bg-slate-950 rounded-2xl overflow-hidden border border-slate-800 shadow-2xl space-y-0">
            {/* Player Top Meta Bar */}
            <div className="bg-slate-900/90 px-3 sm:px-4 py-2 sm:py-2.5 border-b border-slate-800 flex items-center justify-between gap-2 text-xs text-slate-300">
              <div className="flex items-center gap-2 min-w-0 flex-1">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse shrink-0" />
                <span className="font-bold text-white text-[11px] sm:text-[12px] break-words leading-tight">
                  {activeCourse.title}
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px]">
                <span className="bg-emerald-950 text-emerald-400 border border-emerald-800 px-2 py-0.5 rounded font-bold">
                  ✓ {activeCourse.duration}
                </span>
                <span className="hidden sm:inline bg-slate-800 px-2 py-0.5 rounded text-slate-300 font-semibold">
                  {activeCourse.category}
                </span>
              </div>
            </div>

            {/* Video Container (Interactive Ad-Free Video Stream) */}
            <div className="relative aspect-video w-full bg-black flex items-center justify-center overflow-hidden group">
              {playerSource.kind === 'video' ? (
                <video
                  key={playerSource.src}
                  src={playerSource.src}
                  controls
                  autoPlay={isPlaying}
                  className="w-full h-full object-contain"
                />
              ) : (
                <iframe
                  key={playerSource.src}
                  src={playerSource.src}
                  title={activeCourse.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              )}
            </div>

            {/* Lesson description */}
            {activeCourse.description && (
              <div className="bg-slate-900/70 px-4 py-2 text-[11px] text-slate-300 border-t border-slate-800">
                {activeCourse.description}
              </div>
            )}

            {/* Video Control Bar & Speed Selector */}
            <div className="bg-slate-900 p-3 sm:p-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs text-white">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setIsPlaying(!isPlaying)}
                  className="w-9 h-9 rounded-lg bg-[#2874f0] hover:bg-blue-600 text-white flex items-center justify-center transition shadow-sm cursor-pointer"
                  title={isPlaying ? 'रोकें' : 'चलाएं'}
                >
                  {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 fill-white" />}
                </button>

                <div className="space-y-0.5">
                  <span className="text-[11px] text-slate-400 block font-semibold">
                    प्रोग्रेस: {completedCount}/{academyCourses.length} कक्षाएं पूर्ण ({progressPercent}%)
                  </span>
                  <div className="w-32 sm:w-48 h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-500 rounded-full transition-all"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Speed Buttons */}
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-400 font-semibold hidden sm:inline">स्पीड:</span>
                {[1, 1.25, 1.5, 2].map((s) => (
                  <button
                    key={s}
                    onClick={() => setPlaybackSpeed(s)}
                    className={`px-2 py-1 rounded text-[11px] font-mono font-bold transition ${
                      playbackSpeed === s
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                    }`}
                  >
                    {s}x
                  </button>
                ))}

                <button
                  onClick={() => {
                    if (!completedLessons.includes(safeLessonIdx)) {
                      const next = [...completedLessons, safeLessonIdx];
                      setCompletedLessons(next);
                      const updated = StorageService.updateMember(currentUser.accId, {
                        academyCompletedLessons: next,
                      });
                      if (updated) onUpdateUser(updated);
                    }
                    showToast('✓ यह क्लास पूर्ण चिह्नित कर दी गई है!', 'success');
                  }}
                  className="ml-2 px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold flex items-center gap-1 shadow-xs transition cursor-pointer"
                >
                  <CheckCircle className="w-3.5 h-3.5" />
                  <span>{completedLessons.includes(safeLessonIdx) ? 'पूर्ण चिह्नित ✓' : 'क्लास पूर्ण ✓'}</span>
                </button>
              </div>
            </div>
          </div>

          {/* 5 Video Modules Playlist Selector */}
          <div className="bg-white border border-gray-200 rounded-xl p-4 sm:p-5 space-y-3 shadow-xs">
            <h3 className="text-sm font-bold text-slate-900 flex items-center justify-between border-b border-gray-100 pb-2.5">
              <span className="flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#2874f0]" />
                <span>अकेडमी वीडियो पाठ्यक्रम (Curated {academyCourses.length} Modules)</span>
              </span>
              <span className="text-xs text-slate-500">क्लिक करके क्लास बदलें</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-5 gap-2.5">
              {academyCourses.map((m, idx) => (
                <button
                  key={m.id || idx}
                  onClick={() => {
                    setCurrentLessonIdx(idx);
                    setIsPlaying(true);
                  }}
                  className={`p-3 rounded-lg text-left transition border flex flex-col justify-between cursor-pointer ${
                    safeLessonIdx === idx
                      ? 'bg-blue-50 border-blue-400 text-blue-900 shadow-xs'
                      : 'bg-slate-50 border-gray-200 hover:bg-slate-100 text-slate-800'
                  }`}
                >
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#2874f0] block">
                      MODULE 0{idx + 1} • {m.category}
                    </span>
                    <strong className="text-xs block leading-snug line-clamp-2">{m.title}</strong>
                  </div>
                  <div className="mt-2 pt-1 border-t border-gray-200/60 flex items-center justify-between text-[10px] text-slate-500">
                    <span>{m.duration}</span>
                    {completedLessons.includes(idx) ? (
                      <span className="text-emerald-700 font-bold">पूर्ण ✓</span>
                    ) : (
                      <span className="text-blue-600 font-semibold">देखें ▶</span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* DYNAMIC & PRIVACY-PROTECTED STUDENT REFERRAL SYSTEM */}
          {referrals.length === 0 ? (
            <div className="bg-gradient-to-r from-blue-900 via-indigo-950 to-slate-900 border border-blue-500/30 rounded-2xl p-6 text-white space-y-4 shadow-lg">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-indigo-500/30 pb-3">
                <div>
                  <span className="text-[11px] font-bold text-yellow-300 uppercase tracking-widest bg-yellow-400/20 px-2.5 py-0.5 rounded border border-yellow-300/30 inline-block mb-1">
                    🔒 FULL PRIVACY SHIELD • AUTHORIZED SPONSOR RECORD
                  </span>
                  <h3 className="text-base sm:text-lg font-black text-white">
                    👥 आपके रेफरल से जुड़े विद्यार्थी (Direct Referral Students Record)
                  </h3>
                  <p className="text-xs text-indigo-200 mt-0.5">
                    केवल आपकी स्पॉन्सर 🆔 (<strong className="text-yellow-300 font-mono-acc">{currentUser.accId}</strong>) से पंजीकृत विद्यार्थियों का आधिकारिक रिकॉर्ड
                  </p>
                </div>
                <div className="bg-white/10 px-3 py-2 rounded-xl border border-white/20 text-center shrink-0">
                  <span className="text-[10px] text-slate-300 block">कुल रेफरल अर्निंग</span>
                  <span className="font-mono-acc font-black text-2xl text-emerald-400">₹0.00</span>
                  <span className="text-[10px] text-slate-300 block">0 छात्र जुड़े</span>
                </div>
              </div>

              <div className="bg-white/95 text-slate-900 rounded-xl p-6 border border-white/20 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-blue-100 text-[#2874f0] flex items-center justify-center mx-auto shadow-xs">
                  <Users className="w-6 h-6" />
                </div>
                <h4 className="text-sm font-bold text-slate-900">
                  वर्तमान में आपकी स्पॉन्सर 🆔 से कोई नया विद्यार्थी पंजीकृत नहीं है
                </h4>
                <p className="text-xs text-slate-600 max-w-lg mx-auto leading-relaxed">
                  जब कोई विद्यार्थी आपकी आधिकारिक स्पॉन्सर 🆔 <strong className="font-mono-acc text-[#2874f0]">{currentUser.accId}</strong> का उपयोग करके ₹249 से एक्टिवेशन करेगा, 
                  तो उसका <strong>यूज़र 🆔</strong>, <strong>प्लान</strong> और <strong>ज्वाइनिंग तिथि</strong> यहाँ पूर्ण गोपनीयता के साथ स्वतः प्रदर्शित होगी।
                </p>
                <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                  <button
                    onClick={handleCopyLink}
                    className="px-4 py-2 bg-[#2874f0] hover:bg-[#1258c7] text-white font-bold text-xs rounded-sm shadow-xs flex items-center gap-1.5 transition"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copiedLink ? 'लिंक कॉपी हो गया!' : 'अपना रेफरल लिंक कॉपी करें'}</span>
                  </button>
                  <button
                    onClick={handleShareWhatsApp}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-sm shadow-xs flex items-center gap-1.5 transition"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    <span>WhatsApp पर इनवाइट करें</span>
                  </button>
                </div>
                <div className="pt-3 border-t border-gray-100 text-[11px] text-slate-500 flex items-center justify-center gap-1.5 font-medium">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  <span>प्राइवेसी गारंटी: किसी भी अन्य सदस्य का स्पॉन्सर या निजी संपर्क डेटा आपको या अन्य किसी को कभी नहीं दिखेगा।</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-gradient-to-r from-blue-900 via-indigo-950 to-slate-900 border border-blue-500/30 rounded-2xl p-5 text-white space-y-4 shadow-lg">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-indigo-500/30 pb-3">
                <div>
                  <span className="text-[11px] font-bold text-yellow-300 uppercase tracking-widest bg-yellow-400/20 px-2.5 py-0.5 rounded border border-yellow-300/30 inline-block mb-1">
                    🔒 FULL PRIVACY SHIELD • VERIFIED SPONSOR RECORD ({referrals.length} DIRECT STUDENT{referrals.length > 1 ? 'S' : ''})
                  </span>
                  <h3 className="text-base sm:text-lg font-black text-white">
                    👥 आपके द्वारा स्पॉन्सर किए गए {referrals.length} विद्यार्थी (Direct Referral Students Record)
                  </h3>
                  <p className="text-xs text-indigo-200 mt-0.5">
                    सुरक्षा नीति: केवल आपकी स्पॉन्सर 🆔 (<strong className="text-yellow-300 font-mono-acc">{currentUser.accId}</strong>) से जुड़े विद्यार्थियों का आधिकारिक रिकॉर्ड
                  </p>
                </div>
                <div className="bg-white/10 px-3 py-2 rounded-xl border border-white/20 text-center shrink-0">
                  <span className="text-[10px] text-slate-300 block">कुल रेफरल अर्निंग</span>
                  <span className="font-mono-acc font-black text-2xl text-emerald-400">
                    ₹{(referrals.length * 150).toFixed(2)}
                  </span>
                  <span className="text-[10px] text-slate-300 block">
                    {referrals.length} छात्र × ₹150
                  </span>
                </div>
              </div>

              {referrals.map((r, idx) => (
                <div
                  key={r.id || idx}
                  className={`bg-white/98 text-slate-900 rounded-xl p-4 sm:p-5 border-2 shadow-md space-y-3 ${
                    idx === 0
                      ? 'border-blue-400'
                      : idx === 1
                      ? 'border-indigo-400'
                      : 'border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between border-b border-gray-200 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-7 h-7 rounded-full text-white font-black text-xs flex items-center justify-center shadow-xs ${
                          idx === 0 ? 'bg-[#2874f0]' : idx === 1 ? 'bg-indigo-600' : 'bg-slate-700'
                        }`}
                      >
                        {idx + 1}
                      </span>
                      <div>
                        <span className="text-xs font-black text-slate-900 uppercase tracking-wide block">
                          {idx === 0
                            ? 'ऊपर (कार्ड 1) • प्रथम छात्र विवरण'
                            : idx === 1
                            ? 'नीचे (कार्ड 2) • द्वितीय छात्र विवरण'
                            : `छात्र विवरण (कार्ड ${idx + 1})`}
                        </span>
                        <span className="text-[11px] text-slate-500">
                          Direct Student Referral Details
                        </span>
                      </div>
                    </div>
                    <span className="bg-emerald-100 text-emerald-800 text-xs font-bold px-2.5 py-1 rounded-full border border-emerald-300 flex items-center gap-1 shadow-xs">
                      <Check className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{r.status === 'credited' ? 'सक्रिय व सत्यापित (Active)' : 'प्रक्रियाधीन (Pending)'}</span>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    {/* 1. Kisne Join Kiya */}
                    <div className="bg-slate-50 p-3 rounded-lg border border-gray-200 space-y-0.5">
                      <span className="text-[10px] text-slate-500 font-bold block uppercase tracking-wider">
                        👤 किसने ज्वाइन किया (Joined By):
                      </span>
                      <strong className="text-slate-900 text-sm block break-words">{r.referredName}</strong>
                      <span className="text-[11px] text-emerald-700 font-semibold block">अधिकृत पंजीकृत विद्यार्थी</span>
                    </div>

                    {/* 2. Kya User ID Hai */}
                    <div className="bg-blue-50/70 p-3 rounded-lg border border-blue-200 space-y-0.5">
                      <span className="text-[10px] text-blue-900 font-bold block uppercase tracking-wider">
                        🆔 क्या यूजर 🆔 है (User ID):
                      </span>
                      <span className="font-mono-acc font-black text-[#2874f0] text-sm block">
                        {r.referredAccId}
                      </span>
                      <span className="text-[11px] text-slate-500 block">Unique Registered ID</span>
                    </div>

                    {/* 3. Kya Join Kiya */}
                    <div className="bg-emerald-50/70 p-3 rounded-lg border border-emerald-200 space-y-0.5">
                      <span className="text-[10px] text-emerald-900 font-bold block uppercase tracking-wider">
                        📦 क्या ज्वाइन किया (Plan Joined):
                      </span>
                      <strong className="text-emerald-800 text-xs block font-bold">
                        {r.plan === 'GAMING'
                          ? '🎮 Free Gaming (₹0)'
                          : r.plan === 'SWIS'
                          ? 'SWIS System (3.30% रिचार्ज कमीशन)'
                          : r.plan === 'TWIS'
                          ? 'TWIS System (टीम रेफरल ₹150/दोस्त)'
                          : `${r.plan} System`}
                      </strong>
                      <span className="text-[11px] text-emerald-700 block">
                        {r.plan === 'GAMING' ? '₹0 फ्री गेमिंग पंजीकरण' : '₹249 एक्टिवेशन चार्ज चुकता'}
                      </span>
                    </div>

                    {/* 4. Kab Join Kiya */}
                    <div className="bg-amber-50/70 p-3 rounded-lg border border-amber-200 space-y-0.5">
                      <span className="text-[10px] text-amber-900 font-bold block uppercase tracking-wider">
                        📅 कब ज्वाइन किया (Join Date & Time):
                      </span>
                      <strong className="text-slate-900 text-xs block font-mono-acc break-words">
                        {r.date}
                      </strong>
                      <span className="text-[11px] text-emerald-700 font-bold block">
                        +₹{r.bonusAmount || 150} रेफरल बोनस वॉलेट में प्राप्त ✓
                      </span>
                    </div>
                  </div>

                  {/* 100% Privacy Protection System - No leak of contact address or personal phone links */}
                  <div className="pt-2 border-t border-gray-100 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-1.5 text-xs text-slate-500">
                    <span className="flex items-center gap-1.5 text-[11px] text-slate-600 font-medium">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>🔒 पूर्ण गोपनीयता सुरक्षित: सुरक्षा नीति के तहत संपर्क नंबर व निवास पता निजी व गोपनीय है।</span>
                    </span>
                    <span className="text-[11px] text-blue-700 font-semibold bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                      ✓ अधिकृत स्पॉन्सर: {currentUser.accId}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Quick CTA to Promotion & Branding Hub */}
          <div className="bg-gradient-to-r from-amber-50 to-orange-50 border border-amber-300 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row items-center justify-between gap-4 shadow-xs">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-200 text-amber-800 flex items-center justify-center shrink-0">
                <Megaphone className="w-5 h-5 text-amber-700 animate-pulse" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-sm">
                  ACC पोस्टर स्टाइल विजिटिंग कार्ड व पोस्टर्स
                </h4>
                <p className="text-xs text-slate-600 mt-0.5">
                  अपने नाम और स्पॉन्सर 🆔 <strong>{currentUser.accId}</strong> के साथ रंगीन प्रचार पोस्टर व कार्ड डाउनलोड करें।
                </p>
              </div>
            </div>

            <button
              onClick={() => {
                if (onNavigateToPromotions) onNavigateToPromotions();
                else setActiveTab('profile');
              }}
              className="px-5 py-2.5 bg-[#fb641b] hover:bg-[#e85a14] text-white font-bold text-xs rounded-sm shadow-md shrink-0 flex items-center gap-1.5 transition"
            >
              <Megaphone className="w-4 h-4 text-yellow-300" />
              <span>🎨 विजिटिंग कार्ड व पोस्टर हब खोलें</span>
            </button>
          </div>
        </div>
        );
      })()}

      {/* TAB: PRIVATE ADMIN SUPPORT CHAT (Direct 1-on-1 Helpdesk) */}
      {activeTab === 'support_chat' && (
        <div className="bg-white border-2 border-sky-300 rounded-2xl p-4 sm:p-6 shadow-md space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 border-b border-gray-100 pb-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#229ed9] to-[#0088cc] text-white flex items-center justify-center font-bold shadow-sm">
                <MessageCircle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base sm:text-lg font-black text-slate-900 flex items-center gap-2">
                  <span>💬 एडमिन हेल्पडेस्क चैट (Private Support Desk)</span>
                  <span className="text-[10px] bg-sky-100 text-[#0088cc] border border-sky-300 px-2 py-0.5 rounded-full font-bold">
                    100% प्राइवेट
                  </span>
                </h3>
                <p className="text-xs text-slate-500">
                  यहाँ आप एडमिन को सीधे संदेश, लिंक, फोटो या सवाल भेज सकते हैं और एडमिन द्वारा भेजे गए संदेश व वीडियो देख सकते हैं।
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full font-bold flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                <span>एडमिन ऑनलाइन</span>
              </span>
            </div>
          </div>

          <PrivateChatBox
            userAccId={currentUser.accId}
            currentUserRole="user"
            currentUserName={currentUser.fullName}
            currentUserAccId={currentUser.accId}
            currentUser={currentUser}
          />
        </div>
      )}

      {/* TAB 9: PASSBOOK & FINANCIAL STATEMENT (डिजिटल पासबुक) */}
      {activeTab === 'passbook' && (
        <div className="bg-white border border-gray-200 rounded-xl p-3 sm:p-5 shadow-sm space-y-4 sm:space-y-5 animate-fadeIn">
          {/* Bank-Grade Official Certified Passbook Certificate Header */}
          <div className="relative overflow-hidden rounded-xl border-2 border-blue-600 bg-gradient-to-br from-[#0c2340] via-[#123962] to-[#1c52b8] text-white p-3.5 sm:p-5 shadow-md">
            {/* Background Bank Seal Watermark */}
            <div className="absolute -right-8 -bottom-8 opacity-10 pointer-events-none text-white select-none">
              <BookOpen className="w-48 h-48" />
            </div>

            <div className="relative z-10 space-y-3">
              {/* Top Row: Bank Identity & Seal */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/15 pb-2.5">
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 rounded-lg bg-white/15 border border-white/30 flex items-center justify-center shrink-0 shadow-inner">
                    <BookOpen className="w-5 h-5 text-yellow-300" />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-black tracking-widest text-yellow-300 uppercase">
                        ACHIEVERS CLUB INDIA DIGITAL CORE
                      </span>
                      <span className="text-[9px] bg-emerald-500/30 text-emerald-200 border border-emerald-400/40 px-1.5 py-0.2 rounded font-bold">
                        ✓ 100% वास्तविक लेजर
                      </span>
                    </div>
                    <h3 className="text-sm sm:text-base font-black text-white leading-tight">
                      आधिकारिक सदस्य डिजिटल पासबुक (Official Passbook Statement)
                    </h3>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 self-start sm:self-auto">
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="px-2.5 py-1 bg-white/15 hover:bg-white/25 border border-white/20 text-white text-[11px] font-bold rounded-lg flex items-center gap-1 transition cursor-pointer"
                    title="पासबुक स्टेटमेंट प्रिंट करें"
                  >
                    <Printer className="w-3 h-3 text-yellow-300" />
                    <span>प्रिंट</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setWithdrawModalTab('request');
                      setShowWithdrawModal(true);
                    }}
                    className="px-3 py-1 bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white text-[11px] font-black rounded-lg shadow-sm flex items-center gap-1 transition cursor-pointer"
                  >
                    <ArrowUpRight className="w-3 h-3" />
                    <span>निकासी अनुरोध</span>
                  </button>
                </div>
              </div>

              {/* Passbook Front Leaf: Member Account Particulars */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 sm:gap-3 text-[11px]">
                <div className="bg-white/10 rounded-lg p-2 border border-white/10">
                  <span className="text-[9.5px] text-blue-200 block uppercase font-bold tracking-wider">
                    खाताधारक नाम
                  </span>
                  <span className="font-bold text-white text-xs block break-words leading-tight mt-0.5" title={currentUser.fullName}>
                    {currentUser.fullName}
                  </span>
                  <span className="text-[9px] text-slate-300 block">अधिकृत पंजीकृत सदस्य</span>
                </div>

                <div className="bg-white/10 rounded-lg p-2 border border-white/10">
                  <span className="text-[9.5px] text-blue-200 block uppercase font-bold tracking-wider">
                    खाता क्रमांक (ACC ID)
                  </span>
                  <span className="font-mono-acc font-black text-yellow-300 text-xs block mt-0.5">
                    {currentUser.accId}
                  </span>
                  <span className="text-[9px] text-slate-300 block">IFSC: ACCB0000249</span>
                </div>

                <div className="bg-white/10 rounded-lg p-2 border border-white/10">
                  <span className="text-[9.5px] text-blue-200 block uppercase font-bold tracking-wider">
                    सक्रिय इनकम प्लान
                  </span>
                  <span className="font-bold text-emerald-300 text-xs block mt-0.5">
                    {currentUser.plan} सिस्टम (SWIS / TWIS)
                  </span>
                  <span className="text-[9px] text-slate-300 block">लाइफटाइम वैलिडिटी</span>
                </div>

                <div className="bg-white/10 rounded-lg p-2 border border-white/10">
                  <span className="text-[9.5px] text-blue-200 block uppercase font-bold tracking-wider">
                    भुगतान UPI / खाता
                  </span>
                  <span className="font-mono-acc font-bold text-white text-[10px] sm:text-[10.5px] block break-all leading-tight mt-0.5" title={currentUser.payoutDetails?.upiId || 'विवरण जोड़े'}>
                    {currentUser.payoutDetails?.upiId || 'अपडेट नहीं'}
                  </span>
                  <span className="text-[9px] text-emerald-300 block">✓ सत्यापित निकासी माध्यम</span>
                </div>
              </div>
            </div>
          </div>

          {/* 3 Real-time Financial Ledger Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3">
            {/* Total Credits */}
            <div className="bg-gradient-to-br from-emerald-50 to-green-100/60 border border-emerald-200 rounded-xl p-3 sm:p-3.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-black text-emerald-900 uppercase tracking-wider">
                  🟢 कुल जमा (Total Added)
                </span>
                <div className="w-6 h-6 rounded-md bg-emerald-600 text-white flex items-center justify-center shadow-2xs">
                  <TrendingUp className="w-3.5 h-3.5" />
                </div>
              </div>
              <span className="font-mono-acc font-black text-xl sm:text-2xl text-emerald-700 block mt-1.5 tabular-nums">
                +₹{totalAddedAmount.toFixed(2)}
              </span>
              <span className="text-[10px] text-emerald-800 font-medium block mt-0.5">
                SWIS 3.30% रिचार्ज कमीशन व TWIS ₹150 रेफरल बोनस
              </span>
            </div>

            {/* Total Debits */}
            <div className="bg-gradient-to-br from-rose-50 to-red-100/60 border border-rose-200 rounded-xl p-3 sm:p-3.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-black text-rose-900 uppercase tracking-wider">
                  🔴 कुल निकासी (Total Withdrawn)
                </span>
                <div className="w-6 h-6 rounded-md bg-rose-600 text-white flex items-center justify-center shadow-2xs">
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </div>
              </div>
              <span className="font-mono-acc font-black text-xl sm:text-2xl text-rose-700 block mt-1.5 tabular-nums">
                -₹{totalWithdrawnAmount.toFixed(2)}
              </span>
              <span className="text-[10px] text-rose-800 font-medium block mt-0.5">
                स्वीकृत एवं बैंक/UPI में प्रेषित कुल निकासी
              </span>
            </div>

            {/* Live Wallet Balance */}
            <div className="bg-gradient-to-br from-blue-50 to-indigo-100/60 border border-blue-200 rounded-xl p-3 sm:p-3.5 shadow-2xs">
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-black text-blue-900 uppercase tracking-wider">
                  💳 वर्तमान शुद्ध शेष (Live Balance)
                </span>
                <div className="w-6 h-6 rounded-md bg-[#2874f0] text-white flex items-center justify-center shadow-2xs">
                  <Wallet className="w-3.5 h-3.5" />
                </div>
              </div>
              <span className="font-mono-acc font-black text-xl sm:text-2xl text-[#2874f0] block mt-1.5 tabular-nums">
                ₹{(Number(currentUser.walletBalance) || 0).toFixed(2)}
              </span>
              <span className="text-[10px] text-blue-800 font-medium block mt-0.5">
                तत्काल निकासी योग्य शुद्ध उपलब्ध राशि
              </span>
            </div>
          </div>

          {/* Filter Pills */}
          <div className="flex items-center justify-between gap-2 flex-wrap border-b border-gray-100 pb-2.5">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPassbookFilter('ALL')}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition cursor-pointer ${
                  passbookFilter === 'ALL'
                    ? 'bg-[#2874f0] text-white shadow-2xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                सभी प्रविष्टियां ({passbookEntries.length})
              </button>
              <button
                type="button"
                onClick={() => setPassbookFilter('CREDIT')}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition cursor-pointer flex items-center gap-1 ${
                  passbookFilter === 'CREDIT'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border border-emerald-200'
                }`}
              >
                <span>🟢 जमा (+)</span>
                <span className="text-[10px] opacity-90 font-mono">
                  ({passbookEntries.filter((e) => e.type === 'CREDIT').length})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setPassbookFilter('DEBIT')}
                className={`px-2.5 py-1 text-[11px] font-bold rounded-lg transition cursor-pointer flex items-center gap-1 ${
                  passbookFilter === 'DEBIT'
                    ? 'bg-rose-600 text-white shadow-2xs'
                    : 'bg-rose-50 text-rose-800 hover:bg-rose-100 border border-rose-200'
                }`}
              >
                <span>🔴 निकासी (-)</span>
                <span className="text-[10px] opacity-90 font-mono">
                  ({passbookEntries.filter((e) => e.type === 'DEBIT').length})
                </span>
              </button>
            </div>

            <span className="text-[10.5px] text-slate-500 font-mono-acc">
              दिखाई गई प्रविष्टियां: <strong className="text-slate-800">{filteredPassbookEntries.length}</strong>
            </span>
          </div>

          {/* Real Passbook Entries: Responsive Mobile Cards + Desktop Table */}
          {filteredPassbookEntries.length === 0 ? (
            /* Authentic Zero Fake Empty State */
            <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-xl p-5 text-center space-y-3">
              <div className="w-12 h-12 rounded-full bg-blue-100 text-[#2874f0] flex items-center justify-center mx-auto shadow-inner">
                <ShieldCheck className="w-6 h-6 text-[#2874f0]" />
              </div>
              <div className="max-w-md mx-auto space-y-1">
                <h4 className="font-bold text-slate-900 text-sm">
                  खाता सक्रिय है • अभी तक कोई लेनदेन दर्ज नहीं हुआ है
                </h4>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  यह एक <strong>100% वास्तविक लेजर पासबुक</strong> है जिसमें कोई भी कृत्रिम या फ़ेक एंट्री नहीं दिखाई जाती। जैसे ही आप पहला मोबाइल/DTH रिचार्ज करेंगे या किसी नए साथी को रेफर करेंगे, कमीशन रियल-टाइम में यहाँ स्वतः दर्ज हो जाएगा।
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 pt-1 flex-wrap">
                <button
                  type="button"
                  onClick={() => setActiveTab('swis')}
                  className="px-3.5 py-1.5 bg-[#2874f0] hover:bg-blue-700 text-white text-xs font-bold rounded-lg shadow-sm flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Zap className="w-3.5 h-3.5 text-yellow-300" />
                  <span>⚡ SWIS रिचार्ज करें (3.30% कमीशन)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('twis')}
                  className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm flex items-center gap-1.5 transition cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5" />
                  <span>👥 TWIS रेफर करें (₹150 बोनस)</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Mobile Card View (< md) for crystal-clear readability without horizontal overflow */}
              <div className="block md:hidden space-y-2.5">
                {filteredPassbookEntries.map((entry) => (
                  <div
                    key={entry.id}
                    className="bg-white border border-gray-200 rounded-xl p-3 shadow-2xs space-y-2 hover:border-blue-300 transition"
                  >
                    <div className="flex items-start justify-between gap-2 border-b border-gray-100 pb-2">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              entry.type === 'CREDIT' ? 'bg-emerald-500' : 'bg-rose-500'
                            }`}
                          />
                          <span className="font-bold text-xs text-slate-900 leading-snug">{entry.title}</span>
                        </div>
                        <p className="text-[10px] text-slate-500">{entry.description}</p>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className={`font-mono-acc font-black text-sm block ${
                            entry.type === 'CREDIT' ? 'text-emerald-600' : 'text-rose-600'
                          }`}
                        >
                          {entry.type === 'CREDIT' ? '+' : '-'}₹{entry.amount.toFixed(2)}
                        </span>
                        <span
                          className={`text-[9px] font-bold uppercase ${
                            entry.type === 'CREDIT' ? 'text-emerald-700' : 'text-rose-700'
                          }`}
                        >
                          {entry.type === 'CREDIT' ? 'जमा (Credit)' : 'निकासी (Debit)'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[10px] text-slate-500 pt-0.5">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-acc">
                          {new Date(entry.timestamp).toLocaleDateString('hi-IN', {
                            day: 'numeric',
                            month: 'short',
                          })}{' '}
                          •{' '}
                          {new Date(entry.timestamp).toLocaleTimeString('hi-IN', {
                            hour: '2-digit',
                            minute: '2-digit',
                            hour12: true,
                          })}
                        </span>
                        {entry.referenceId && (
                          <span className="font-mono-acc bg-slate-100 px-1.5 py-0.2 rounded text-slate-600 border border-slate-200">
                            {entry.referenceId}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        <span className="font-mono-acc font-bold text-slate-700 bg-slate-50 px-1.5 py-0.5 rounded border border-slate-200">
                          शेष: ₹{entry.balanceAfter.toFixed(2)}
                        </span>
                        {entry.status === 'COMPLETED' ? (
                          <span className="text-emerald-700 font-bold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                            ✓ सफ़ल
                          </span>
                        ) : entry.status === 'PENDING' ? (
                          <span className="text-amber-700 font-bold bg-amber-50 px-1.5 py-0.5 rounded border border-amber-200">
                            ⏳ लंबित
                          </span>
                        ) : (
                          <span className="text-rose-700 font-bold bg-rose-50 px-1.5 py-0.5 rounded border border-rose-200">
                            ✕ अस्वीकृत
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Desktop Table View (>= md) */}
              <div className="hidden md:block overflow-x-auto border border-gray-200 rounded-xl shadow-2xs">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-[#f8f9fa] text-slate-700 border-b border-gray-200 font-bold uppercase tracking-wider text-[10.5px]">
                      <th className="py-2.5 px-3">दिनांक व समय</th>
                      <th className="py-2.5 px-3">विवरण एवं श्रेणी</th>
                      <th className="py-2.5 px-3">संदर्भ / UTR ID</th>
                      <th className="py-2.5 px-3 text-right">प्रकार व राशि</th>
                      <th className="py-2.5 px-3 text-right">लेनदेन बाद शेष</th>
                      <th className="py-2.5 px-3 text-center">स्थिति</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 bg-white">
                    {filteredPassbookEntries.map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-50 transition">
                        <td className="py-2.5 px-3 text-slate-600 font-mono-acc whitespace-nowrap text-[11px]">
                          <div>
                            {new Date(entry.timestamp).toLocaleDateString('hi-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {new Date(entry.timestamp).toLocaleTimeString('hi-IN', {
                              hour: '2-digit',
                              minute: '2-digit',
                              hour12: true,
                            })}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-bold text-slate-900 flex items-center gap-1.5">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                entry.type === 'CREDIT' ? 'bg-emerald-500' : 'bg-rose-500'
                              }`}
                            />
                            <span>{entry.title}</span>
                          </div>
                          <p className="text-[10.5px] text-slate-500 mt-0.5">{entry.description}</p>
                        </td>
                        <td className="py-2.5 px-3 font-mono-acc text-[11px] text-slate-600 whitespace-nowrap">
                          {entry.referenceId ? (
                            <div className="flex items-center gap-1">
                              <span>{entry.referenceId}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(entry.referenceId!);
                                  showToast('रेफरेंस ID कॉपी हो गई: ' + entry.referenceId, 'success');
                                }}
                                className="text-slate-400 hover:text-[#2874f0] p-0.5"
                                title="कॉपी करें"
                              >
                                <Copy className="w-3 h-3" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-acc whitespace-nowrap">
                          <span
                            className={`font-black text-sm ${
                              entry.type === 'CREDIT' ? 'text-emerald-600' : 'text-rose-600'
                            }`}
                          >
                            {entry.type === 'CREDIT' ? '+' : '-'}₹{entry.amount.toFixed(2)}
                          </span>
                          <span
                            className={`block text-[9px] font-bold uppercase tracking-wider ${
                              entry.type === 'CREDIT' ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {entry.type === 'CREDIT' ? 'जमा (Credit)' : 'निकासी (Debit)'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono-acc font-bold text-slate-800 text-[11.5px] whitespace-nowrap">
                          ₹{entry.balanceAfter.toFixed(2)}
                        </td>
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          {entry.status === 'COMPLETED' ? (
                            <span className="inline-flex items-center gap-1 text-[10px] bg-emerald-50 text-emerald-700 px-2 py-0.5 rounded font-bold border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3" /> सफ़ल
                            </span>
                          ) : entry.status === 'PENDING' ? (
                            <span className="inline-flex items-center gap-1 text-[10px] bg-amber-50 text-amber-800 px-2 py-0.5 rounded font-bold border border-amber-200">
                              <Clock className="w-3 h-3" /> लंबित
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[10px] bg-rose-50 text-rose-700 px-2 py-0.5 rounded font-bold border border-rose-200">
                              <AlertCircle className="w-3 h-3" /> अस्वीकृत
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </div>
      )}

      {/* TAB 10: MOMENTS (FACEBOOK-STYLE SOCIAL POST FEED) */}
      {activeTab === 'moments' && <MomentsFeed currentUser={currentUser} />}
      </div>
        </div>
      )}
      </div>

      {/* ========================================================================= */}
      {/* COMPLETE PASSBOOK & WITHDRAWAL HUB MODAL (डिजिटल पासबुक एवं निकासी केंद्र) */}
      {/* ========================================================================= */}
      {showWithdrawModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fadeIn overflow-y-auto">
          <div className="w-full max-w-3xl bg-white border border-gray-200 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col animate-scaleUp text-slate-900">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#2874f0] via-[#1c52b8] to-[#124296] text-white p-4 sm:p-5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/20 border border-white/30 flex items-center justify-center text-white shrink-0">
                  <BookOpen className="w-5 h-5 text-yellow-300" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-white leading-tight">
                    डिजिटल पासबुक एवं वॉलेट निकासी (Digital Passbook)
                  </h3>
                  <p className="text-xs text-blue-100 flex items-center gap-1.5 mt-0.5">
                    <span>खाता: {currentUser.fullName}</span>
                    <span>•</span>
                    <span className="font-mono">{currentUser.accId}</span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowWithdrawModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white text-base transition cursor-pointer"
                title="बंद करें"
              >
                ✕
              </button>
            </div>

            {/* Modal Subtabs Switcher */}
            <div className="flex items-center border-b border-gray-200 bg-slate-50 px-4 pt-2 gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setWithdrawModalTab('passbook')}
                className={`py-2 px-3 text-xs font-bold rounded-t-lg transition border-b-2 flex items-center gap-1.5 cursor-pointer ${
                  withdrawModalTab === 'passbook'
                    ? 'bg-white text-[#2874f0] border-[#2874f0] shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 border-transparent'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>📖 पासबुक लेजर ({passbookEntries.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setWithdrawModalTab('request')}
                className={`py-2 px-3 text-xs font-bold rounded-t-lg transition border-b-2 flex items-center gap-1.5 cursor-pointer ${
                  withdrawModalTab === 'request'
                    ? 'bg-white text-[#2874f0] border-[#2874f0] shadow-2xs'
                    : 'text-slate-600 hover:text-slate-900 border-transparent'
                }`}
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>💸 नई निकासी का अनुरोध</span>
                <span className="bg-emerald-100 text-emerald-800 text-[10px] font-mono px-1.5 py-0.2 rounded-full font-bold">
                  ₹{(Number(currentUser.walletBalance) || 0).toFixed(2)}
                </span>
              </button>
            </div>

            {/* Modal Scrollable Body */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-5 text-xs flex-1">
              {/* TAB 1: PASSBOOK LEDGER */}
              {withdrawModalTab === 'passbook' && (
                <div className="space-y-3.5">
                  {/* Mini Official Passbook Header */}
                  <div className="rounded-xl border border-blue-600/60 bg-gradient-to-r from-[#0c2340] to-[#1a4a8d] text-white p-3 shadow-xs">
                    <div className="flex items-center justify-between gap-2 border-b border-white/10 pb-2">
                      <div className="flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-yellow-300 shrink-0" />
                        <div>
                          <span className="text-[9.5px] font-black tracking-wider text-yellow-300 uppercase block">
                            ACC DIGITAL PASSBOOK • IFSC: ACCB0000249
                          </span>
                          <span className="text-xs font-bold text-white block">
                            खाता: {currentUser.fullName} ({currentUser.accId})
                          </span>
                        </div>
                      </div>
                      <span className="text-[9px] bg-emerald-500/30 text-emerald-200 border border-emerald-400/40 px-1.5 py-0.2 rounded font-bold shrink-0">
                        ✓ 100% वास्तविक लेजर
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2 text-[10px] pt-2">
                      <div>
                        <span className="text-blue-200 block">सक्रिय प्लान:</span>
                        <strong className="text-emerald-300 font-bold">{currentUser.plan} सिस्टम</strong>
                      </div>
                      <div>
                        <span className="text-blue-200 block">UPI / निकासी खाता:</span>
                        <strong className="text-white font-mono-acc break-all leading-tight block">{currentUser.payoutDetails?.upiId || 'अपडेट नहीं'}</strong>
                      </div>
                    </div>
                  </div>

                  {/* Summary Metric Cards */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5 shadow-2xs">
                      <span className="text-[10px] font-black text-emerald-800 uppercase tracking-wider block">
                        🟢 कुल जमा (Credits)
                      </span>
                      <span className="font-mono-acc font-black text-lg text-emerald-700 block mt-0.5">
                        +₹{totalAddedAmount.toFixed(2)}
                      </span>
                      <span className="text-[9px] text-emerald-800 block mt-0.5">रिचार्ज कमीशन व रेफरल बोनस</span>
                    </div>

                    <div className="bg-rose-50 border border-rose-200 rounded-xl p-2.5 shadow-2xs">
                      <span className="text-[10px] font-black text-rose-800 uppercase tracking-wider block">
                        🔴 कुल निकासी (Debits)
                      </span>
                      <span className="font-mono-acc font-black text-lg text-rose-700 block mt-0.5">
                        -₹{totalWithdrawnAmount.toFixed(2)}
                      </span>
                      <span className="text-[9px] text-rose-800 block mt-0.5">स्वीकृत UPI/बैंक ट्रांसफर</span>
                    </div>

                    <div className="bg-blue-50 border border-blue-200 rounded-xl p-2.5 shadow-2xs">
                      <span className="text-[10px] font-black text-blue-900 uppercase tracking-wider block">
                        💳 वर्तमान शुद्ध बैलेंस
                      </span>
                      <span className="font-mono-acc font-black text-lg text-[#2874f0] block mt-0.5">
                        ₹{(Number(currentUser.walletBalance) || 0).toFixed(2)}
                      </span>
                      <span className="text-[9px] text-blue-800 block mt-0.5">तुरंत निकासी योग्य शेष</span>
                    </div>
                  </div>

                  {/* Filter pills & Print Button */}
                  <div className="flex items-center justify-between gap-2 flex-wrap border-b border-gray-100 pb-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPassbookFilter('ALL')}
                        className={`px-2.5 py-1 text-[10.5px] font-bold rounded-lg transition cursor-pointer ${
                          passbookFilter === 'ALL'
                            ? 'bg-[#2874f0] text-white shadow-2xs'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        सभी ({passbookEntries.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setPassbookFilter('CREDIT')}
                        className={`px-2 py-1 text-[10.5px] font-bold rounded-lg transition cursor-pointer ${
                          passbookFilter === 'CREDIT'
                            ? 'bg-emerald-600 text-white shadow-2xs'
                            : 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                        }`}
                      >
                        🟢 जमा ({passbookEntries.filter((e) => e.type === 'CREDIT').length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setPassbookFilter('DEBIT')}
                        className={`px-2 py-1 text-[10.5px] font-bold rounded-lg transition cursor-pointer ${
                          passbookFilter === 'DEBIT'
                            ? 'bg-rose-600 text-white shadow-2xs'
                            : 'bg-rose-50 text-rose-800 border border-rose-200'
                        }`}
                      >
                        🔴 निकासी ({passbookEntries.filter((e) => e.type === 'DEBIT').length})
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md font-bold text-[10.5px] flex items-center gap-1 transition"
                      >
                        <Printer className="w-3 h-3" />
                        <span>प्रिंट</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setWithdrawModalTab('request')}
                        className="px-2.5 py-1 bg-[#2874f0] hover:bg-blue-700 text-white rounded-md font-bold text-[10.5px] flex items-center gap-1 transition shadow-xs"
                      >
                        <ArrowUpRight className="w-3 h-3" />
                        <span>निकासी फॉर्म</span>
                      </button>
                    </div>
                  </div>

                  {/* Real Entries or Authentic Zero Fake Empty State */}
                  {filteredPassbookEntries.length === 0 ? (
                    <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-xl p-4 text-center space-y-2.5">
                      <div className="w-10 h-10 rounded-full bg-blue-100 text-[#2874f0] flex items-center justify-center mx-auto">
                        <ShieldCheck className="w-5 h-5 text-[#2874f0]" />
                      </div>
                      <div className="space-y-0.5">
                        <strong className="text-slate-900 text-xs block">खाता सक्रिय है • कोई फ़ेक प्रविष्टि नहीं</strong>
                        <p className="text-[10.5px] text-slate-500 leading-relaxed max-w-sm mx-auto">
                          जैसे ही आप पहला SWIS रिचार्ज या TWIS रेफरल करेंगे, वह वास्तविक प्रविष्टि यहाँ तुरंत दर्ज होगी।
                        </p>
                      </div>
                      <div className="flex items-center justify-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setShowWithdrawModal(false);
                            setActiveTab('swis');
                          }}
                          className="px-3 py-1 bg-[#2874f0] hover:bg-blue-700 text-white text-[11px] font-bold rounded-lg shadow-2xs flex items-center gap-1 transition"
                        >
                          <Zap className="w-3 h-3 text-yellow-300" />
                          <span>रिचार्ज करें (3.30%)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setShowWithdrawModal(false);
                            setActiveTab('twis');
                          }}
                          className="px-3 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold rounded-lg shadow-2xs flex items-center gap-1 transition"
                        >
                          <Users className="w-3 h-3" />
                          <span>रेफर करें (₹150)</span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      {/* Mobile Cards View */}
                      <div className="block md:hidden space-y-2">
                        {filteredPassbookEntries.map((e) => (
                          <div
                            key={e.id}
                            className="bg-white border border-gray-200 rounded-lg p-2.5 shadow-2xs space-y-1.5"
                          >
                            <div className="flex items-start justify-between gap-1.5 border-b border-gray-100 pb-1.5">
                              <div>
                                <span className="font-bold text-slate-900 text-[11px] block">{e.title}</span>
                                <span className="text-[9.5px] text-slate-500">{e.description}</span>
                              </div>
                              <div className="text-right shrink-0">
                                <span
                                  className={`font-mono-acc font-black text-xs block ${
                                    e.type === 'CREDIT' ? 'text-emerald-600' : 'text-rose-600'
                                  }`}
                                >
                                  {e.type === 'CREDIT' ? '+' : '-'}₹{e.amount.toFixed(2)}
                                </span>
                                <span className="text-[8.5px] text-slate-400 font-bold uppercase">
                                  {e.type === 'CREDIT' ? 'जमा' : 'निकासी'}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center justify-between text-[9.5px] text-slate-500">
                              <span className="font-mono-acc">
                                {new Date(e.timestamp).toLocaleDateString('hi-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                })}{' '}
                                • {e.referenceId || '-'}
                              </span>
                              <div className="flex items-center gap-1">
                                <span className="font-mono-acc font-bold text-slate-700 bg-slate-50 px-1 py-0.2 rounded border border-slate-200">
                                  शेष: ₹{e.balanceAfter.toFixed(2)}
                                </span>
                                <span
                                  className={`px-1 py-0.2 rounded font-bold ${
                                    e.status === 'COMPLETED'
                                      ? 'text-emerald-700 bg-emerald-50'
                                      : e.status === 'PENDING'
                                      ? 'text-amber-700 bg-amber-50'
                                      : 'text-rose-700 bg-rose-50'
                                  }`}
                                >
                                  {e.status === 'COMPLETED' ? '✓ सफ़ल' : e.status === 'PENDING' ? '⏳ लंबित' : '✕ अस्वीकृत'}
                                </span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* Desktop Table View */}
                      <div className="hidden md:block overflow-x-auto border border-gray-200 rounded-xl">
                        <table className="w-full text-left border-collapse text-xs">
                          <thead>
                            <tr className="bg-[#f8f9fa] text-slate-700 border-b border-gray-200 font-bold uppercase text-[10px]">
                              <th className="py-2 px-2.5">दिनांक</th>
                              <th className="py-2 px-2.5">विवरण</th>
                              <th className="py-2 px-2.5">रेफरेंस UTR</th>
                              <th className="py-2 px-2.5 text-right">राशि</th>
                              <th className="py-2 px-2.5 text-right">शेष राशि</th>
                              <th className="py-2 px-2.5 text-center">स्थिति</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-100 bg-white">
                            {filteredPassbookEntries.map((e) => (
                              <tr key={e.id} className="hover:bg-slate-50">
                                <td className="py-2 px-2.5 font-mono-acc text-[10.5px] whitespace-nowrap text-slate-600">
                                  {new Date(e.timestamp).toLocaleDateString('hi-IN', {
                                    day: 'numeric',
                                    month: 'short',
                                    year: 'numeric',
                                  })}
                                </td>
                                <td className="py-2 px-2.5">
                                  <strong className="text-slate-900 block text-[11px]">{e.title}</strong>
                                  <span className="text-[10px] text-slate-500">{e.description}</span>
                                </td>
                                <td className="py-2 px-2.5 font-mono-acc text-[10px] text-slate-500 whitespace-nowrap">
                                  {e.referenceId || '-'}
                                </td>
                                <td className="py-2 px-2.5 text-right font-mono-acc whitespace-nowrap">
                                  <span
                                    className={`font-black text-xs ${
                                      e.type === 'CREDIT' ? 'text-emerald-600' : 'text-rose-600'
                                    }`}
                                  >
                                    {e.type === 'CREDIT' ? '+' : '-'}₹{e.amount.toFixed(2)}
                                  </span>
                                </td>
                                <td className="py-2 px-2.5 text-right font-mono-acc font-bold text-slate-800 text-[11px] whitespace-nowrap">
                                  ₹{e.balanceAfter.toFixed(2)}
                                </td>
                                <td className="py-2 px-2.5 text-center whitespace-nowrap">
                                  {e.status === 'COMPLETED' ? (
                                    <span className="text-[9.5px] bg-emerald-50 text-emerald-700 px-1.5 py-0.2 rounded font-bold border border-emerald-200">
                                      सफ़ल
                                    </span>
                                  ) : e.status === 'PENDING' ? (
                                    <span className="text-[9.5px] bg-amber-50 text-amber-800 px-1.5 py-0.2 rounded font-bold border border-amber-200">
                                      लंबित
                                    </span>
                                  ) : (
                                    <span className="text-[9.5px] bg-rose-50 text-rose-700 px-1.5 py-0.2 rounded font-bold border border-rose-200">
                                      अस्वीकृत
                                    </span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </>
                  )}
                </div>
              )}

              {/* TAB 2: REQUEST WITHDRAWAL FORM */}
              {withdrawModalTab === 'request' && (
                <form onSubmit={handleRequestWithdrawal} className="space-y-4">
                  <div className="bg-[#f1f2f4] p-3 rounded-lg border border-gray-200 flex items-center justify-between">
                    <div>
                      <span className="text-slate-600 block text-[11px]">उपलब्ध निकासी बैलेंस:</span>
                      <span className="font-mono-acc font-black text-2xl text-emerald-700 tabular-nums">
                        ₹{(Number(currentUser.walletBalance) || 0).toFixed(2)}
                      </span>
                    </div>
                    <span className="text-[10.5px] bg-white border border-gray-200 text-slate-700 px-2 py-1 rounded font-bold">
                      न्यूनतम निकासी: ₹100
                    </span>
                  </div>

                  {/* Registered Payout Account Badge */}
                  {currentUser.payoutDetails && (
                    <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-emerald-950 flex items-center gap-1">
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600" />
                          <span>
                            {currentUser.payoutDetails.holderRelation === 'Father'
                              ? '👨 पंजीकृत खाता: पिताजी का खाता'
                              : currentUser.payoutDetails.holderRelation === 'Mother'
                              ? '👩 पंजीकृत खाता: माताजी का खाता'
                              : currentUser.payoutDetails.holderRelation === 'Guardian'
                              ? '🛡️ पंजीकृत खाता: अभिभावक का खाता'
                              : '👦 पंजीकृत खाता: खुद का खाता'}
                          </span>
                        </span>
                        {currentUser.payoutDetails.upiId && withdrawUpi !== currentUser.payoutDetails.upiId && (
                          <button
                            type="button"
                            onClick={() => setWithdrawUpi(currentUser.payoutDetails!.upiId!)}
                            className="text-[10px] bg-white border border-emerald-300 text-emerald-800 font-bold px-2 py-0.5 rounded shadow-xs"
                          >
                            पंजीकृत UPI भरें
                          </button>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-700">
                        लाभार्थी: <strong>{currentUser.payoutDetails.holderName}</strong>
                        {currentUser.payoutDetails.upiId && (
                          <span className="font-mono-acc ml-1 text-emerald-800 font-semibold">
                            ({currentUser.payoutDetails.upiId})
                          </span>
                        )}
                      </div>
                    </div>
                  )}

                  <div>
                    <label className="block text-slate-800 font-semibold mb-1">
                      निकासी राशि (₹) *
                    </label>
                    <input
                      type="number"
                      min="100"
                      max={currentUser.walletBalance}
                      value={withdrawAmount}
                      onChange={(e) => setWithdrawAmount(Number(e.target.value))}
                      className="w-full bg-white border border-gray-300 rounded-md px-3 py-2 text-slate-900 font-mono-acc text-sm focus:border-[#2874f0] focus:ring-1 focus:ring-[#2874f0] outline-none"
                      required
                    />
                    <div className="flex items-center gap-1.5 mt-2">
                      {[100, 200, 500, 1000].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setWithdrawAmount(Math.min(currentUser.walletBalance, amt))}
                          className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-mono-acc font-bold rounded"
                        >
                          ₹{amt}
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setWithdrawAmount(Number(currentUser.walletBalance || 0))}
                        className="px-2.5 py-1 bg-blue-50 hover:bg-blue-100 text-[#2874f0] text-[11px] font-mono-acc font-bold rounded"
                      >
                        पूरा बैलेंस (₹{(Number(currentUser.walletBalance) || 0).toFixed(0)})
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-slate-800 font-semibold mb-1">
                      आपकी UPI ID (जिसमें पैसे प्राप्त करने हैं) *
                    </label>
                    <input
                      type="text"
                      placeholder="उदा: 8877490845@paytm या yourname@oksbi"
                      value={withdrawUpi}
                      onChange={(e) => setWithdrawUpi(e.target.value)}
                      className="w-full bg-white border border-gray-300 rounded-md px-3 py-2 text-slate-900 font-mono-acc text-xs focus:border-[#2874f0] focus:ring-1 focus:ring-[#2874f0] outline-none"
                      required
                    />
                  </div>

                  {withdrawError && (
                    <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-lg text-xs flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{withdrawError}</span>
                    </div>
                  )}

                  {withdrawMsg && (
                    <div className="p-3 bg-green-50 border border-green-200 text-emerald-800 rounded-lg text-xs flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{withdrawMsg}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setWithdrawModalTab('passbook')}
                      className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-lg transition"
                    >
                      वापस पासबुक देखें
                    </button>
                    <button
                      type="submit"
                      disabled={currentUser.walletBalance < 100}
                      className="flex-1 py-2.5 bg-[#fb641b] hover:bg-[#e85a14] text-white font-bold rounded-lg transition disabled:opacity-50 shadow-sm"
                    >
                      निकासी सबमिट करें
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* REFERRALS TEAM & MASKED PRIVACY CONTROL MODAL */}
      {/* ========================================================================= */}
      {showReferralsPrivacyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fadeIn overflow-y-auto">
          <div className="w-full max-w-3xl bg-white border border-gray-200 rounded-2xl shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col animate-scaleUp text-slate-900">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#2874f0] via-[#1c52b8] to-[#124296] text-white p-4 sm:p-5 flex items-center justify-between shrink-0">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-white/20 border border-white/30 flex items-center justify-center text-white shrink-0">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-white leading-tight">
                    रेफरल सदस्य विवरण एवं प्राइवेसी कंट्रोल हब
                  </h3>
                  <p className="text-xs text-blue-100 flex items-center gap-1.5 mt-0.5">
                    <span>स्पॉन्सर 🆔:</span>
                    <strong className="text-yellow-300 font-mono-acc">{currentUser.accId}</strong>
                    <span>•</span>
                    <span className="flex items-center gap-1 text-emerald-300 font-bold">
                      <ShieldCheck className="w-3.5 h-3.5" /> 100% मास्क्ड प्राइवेसी सुरक्षित
                    </span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowReferralsPrivacyModal(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-base font-bold transition shrink-0"
              >
                ✕
              </button>
            </div>

            {/* Modal Navigation Tabs */}
            <div className="bg-slate-100 border-b border-gray-200 p-2 flex items-center gap-2 shrink-0 overflow-x-auto no-scrollbar">
              <button
                type="button"
                onClick={() => setReferralModalTab('members')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                  referralModalTab === 'members'
                    ? 'bg-[#2874f0] text-white shadow-xs'
                    : 'bg-white text-slate-700 hover:bg-slate-200 border border-gray-200'
                }`}
              >
                <Users className="w-4 h-4" />
                <span>1. मेरे रेफरल छात्र ({referrals.length})</span>
              </button>

              <button
                type="button"
                onClick={() => setReferralModalTab('chart')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                  referralModalTab === 'chart'
                    ? 'bg-[#2874f0] text-white shadow-xs'
                    : 'bg-white text-slate-700 hover:bg-slate-200 border border-gray-200'
                }`}
              >
                <TrendingUp className="w-4 h-4" />
                <span>2. 📈 30-दिन ट्रेंड चार्ट</span>
              </button>

              <button
                type="button"
                onClick={() => setReferralModalTab('privacy')}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition whitespace-nowrap cursor-pointer ${
                  referralModalTab === 'privacy'
                    ? 'bg-[#2874f0] text-white shadow-xs'
                    : 'bg-white text-slate-700 hover:bg-slate-200 border border-gray-200'
                }`}
              >
                <Lock className="w-4 h-4" />
                <span>3. प्राइवेसी सेटिंग्स</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-6 overflow-y-auto space-y-4 flex-1 text-xs">
              {privacySaveSuccessMsg && (
                <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-lg text-emerald-900 font-bold flex items-center gap-2 animate-fadeIn shadow-xs">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>{privacySaveSuccessMsg}</span>
                </div>
              )}

              {/* TAB 1: MEMBERS LIST WITH MASKED PRIVACY */}
              {referralModalTab === 'members' && (
                <div className="space-y-4">
                  {/* Security Notice & Live Masking Toggle */}
                  <div className="bg-blue-50/70 border border-blue-200 rounded-xl p-3.5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-[#2874f0] shrink-0" />
                      <div>
                        <span className="font-bold text-slate-900 block">
                          डेटा प्राइवेसी व सुरक्षा एन्क्रिप्शन सक्रिय
                        </span>
                        <span className="text-[11px] text-slate-600 block">
                          केवल <strong>User ID</strong>, <strong>Name</strong>, <strong>Joining Date</strong> व <strong>Plan Name</strong> मान्य है। व्यक्तिगत मोबाइल व पता पूर्णतः सुरक्षित व निजी है।
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => setMaskingEnabled(!maskingEnabled)}
                      className={`px-3 py-1.5 rounded-lg font-bold text-[11px] flex items-center gap-1.5 transition shrink-0 cursor-pointer ${
                        maskingEnabled
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'bg-slate-200 text-slate-800 hover:bg-slate-300'
                      }`}
                    >
                      {maskingEnabled ? <Lock className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{maskingEnabled ? 'मास्किंग: सक्रिय (ON)' : 'मास्किंग: सामान्य'}</span>
                    </button>
                  </div>

                  {referrals.length === 0 ? (
                    <div className="p-8 text-center bg-slate-50 border border-gray-200 rounded-xl space-y-2">
                      <Users className="w-10 h-10 text-slate-400 mx-auto" />
                      <h4 className="font-bold text-slate-800 text-sm">
                        वर्तमान में आपकी स्पॉन्सर 🆔 से कोई सदस्य नहीं जुड़ा है
                      </h4>
                      <p className="text-slate-500 max-w-md mx-auto text-[11px]">
                        जब भी कोई साथी आपकी स्पॉन्सर 🆔 ({currentUser.accId}) से जुड़ेगा, तो केवल उसका अधिकृत <strong>यूजर 🆔, नाम, प्लान और तारीख</strong> यहाँ दिखेगा।
                      </p>
                      <button
                        type="button"
                        onClick={handleShareWhatsApp}
                        className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-lg shadow-xs transition"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>रेफरल लिंक WhatsApp पर शेयर करें</span>
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex items-center justify-between text-slate-600 font-semibold px-1">
                        <span>कुल डायरेक्ट टीम सदस्य: <strong>{referrals.length}</strong></span>
                        <span className="text-emerald-700 font-bold font-mono-acc">
                          कुल आय: ₹{(referrals.length * 150).toFixed(2)}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-2.5">
                        {referrals.map((r, idx) => {
                          const displayId =
                            maskingEnabled && privacySettings.showUserAccIdPublic === false
                              ? maskUserId(r.referredAccId)
                              : r.referredAccId;
                          const displayName =
                            maskingEnabled && privacySettings.showFullNamePublic === false
                              ? maskName(r.referredName)
                              : r.referredName;
                          const displayDate =
                            privacySettings.showJoiningDatePublic === true
                              ? r.date
                              : (r.date.split(' ')[0] || r.date);
                          const displayBonus =
                            privacySettings.showReferralBonusPublic === true
                              ? `+₹${r.bonusAmount || 150}.00`
                              : '₹*** (सुरक्षित)';

                          return (
                            <div
                              key={r.id || idx}
                              className="bg-white border-2 border-slate-200 hover:border-blue-400 rounded-xl p-3.5 shadow-xs transition space-y-2.5"
                            >
                              <div className="flex items-center justify-between border-b border-gray-100 pb-2">
                                <div className="flex items-center gap-2">
                                  <span className="w-6 h-6 rounded-full bg-[#2874f0] text-white font-black text-[11px] flex items-center justify-center shadow-xs">
                                    {idx + 1}
                                  </span>
                                  <div>
                                    <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                                      <span>{displayName}</span>
                                      <span className="bg-blue-50 text-[#2874f0] font-mono-acc font-black text-xs px-2 py-0.5 rounded border border-blue-200">
                                        🆔 {displayId}
                                      </span>
                                    </h4>
                                  </div>
                                </div>

                                <span className="bg-emerald-50 text-emerald-800 text-[11px] font-bold px-2 py-0.5 rounded-full border border-emerald-200 flex items-center gap-1">
                                  <Check className="w-3 h-3 text-emerald-600" />
                                  <span>सत्यापित ✓</span>
                                </span>
                              </div>

                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                                <div className="bg-slate-50 p-2 rounded-lg border border-gray-200">
                                  <span className="text-slate-500 block">📦 प्लान नाम:</span>
                                  <strong className="text-slate-900 font-bold block mt-0.5">
                                    {r.plan === 'GAMING' ? '🎮 FREE GAMING (₹0)' : r.plan === 'SWIS' ? 'SWIS (3.30% रिचार्ज)' : 'TWIS (₹150 रेफरल)'}
                                  </strong>
                                </div>

                                <div className="bg-slate-50 p-2 rounded-lg border border-gray-200">
                                  <span className="text-slate-500 block">📅 ज्वाइनिंग तिथि:</span>
                                  <strong className="text-slate-900 font-mono-acc block mt-0.5">
                                    {displayDate}
                                  </strong>
                                </div>

                                <div className="bg-emerald-50/70 p-2 rounded-lg border border-emerald-200">
                                  <span className="text-emerald-800 block">💰 रेफरल बोनस:</span>
                                  <strong className="text-emerald-700 font-mono-acc font-black block mt-0.5">
                                    {displayBonus}
                                  </strong>
                                </div>

                                <div className="bg-purple-50/70 p-2 rounded-lg border border-purple-200">
                                  <span className="text-purple-800 block">🔒 प्राइवेसी शील्ड:</span>
                                  <span className="text-purple-900 font-bold flex items-center gap-1 mt-0.5">
                                    <Lock className="w-3 h-3 text-purple-700" />
                                    <span>फोन व पता निजी</span>
                                  </span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: 30-DAY REFERRAL TREND CHART USING RECHARTS */}
              {referralModalTab === 'chart' && (
                <div className="space-y-4">
                  <ReferralTrendChart referrals={referrals} />
                </div>
              )}

              {/* TAB 3: PRIVACY SELECTION CONTROLS (PUBLIC vs PRIVATE) */}
              {referralModalTab === 'privacy' && (
                <div className="space-y-4">
                  <div className="bg-gradient-to-r from-indigo-50 to-purple-50 border border-indigo-200 rounded-xl p-4 space-y-1">
                    <h4 className="font-bold text-indigo-950 text-sm flex items-center gap-2">
                      <Lock className="w-4 h-4 text-indigo-600" />
                      <span>आप स्वयं चुनें कि क्या पब्लिक रखना है और क्या प्राइवेट:</span>
                    </h4>
                    <p className="text-[11px] text-slate-600">
                      नीचे दिए गए विकल्पों से आप अपनी डिजिटल प्रोफाइल, कार्ड एवं रेफरल नेटवर्क में अपने डेटा की विजिबिलिटी को पूरी स्वतंत्रता से नियंत्रित कर सकते हैं।
                    </p>
                  </div>

                  <div className="space-y-3">
                    {/* 1. User ID Public/Private */}
                    <div className="bg-white border border-gray-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                      <div>
                        <strong className="text-slate-900 block text-xs">
                          1. यूजर 🆔 विजिबिलिटी (User ID Visibility)
                        </strong>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          पब्लिक रखने पर पूरी 🆔 ({currentUser.accId}) दिखेगी, प्राइवेट रखने पर मास्क होगी ({maskUserId(currentUser.accId)})।
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const updated = { ...privacySettings, showUserAccIdPublic: true };
                            handleSavePrivacyDirect(updated);
                          }}
                          className={`px-3 py-1.5 rounded-lg font-bold text-xs transition cursor-pointer ${
                            privacySettings.showUserAccIdPublic !== false
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          🌐 पब्लिक (दिखाएं)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = { ...privacySettings, showUserAccIdPublic: false };
                            handleSavePrivacyDirect(updated);
                          }}
                          className={`px-3 py-1.5 rounded-lg font-bold text-xs transition cursor-pointer ${
                            privacySettings.showUserAccIdPublic === false
                              ? 'bg-purple-700 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          🔒 प्राइवेट (मास्क)
                        </button>
                      </div>
                    </div>

                    {/* 2. Full Name Public/Private */}
                    <div className="bg-white border border-gray-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                      <div>
                        <strong className="text-slate-900 block text-xs">
                          2. सदस्य नाम विजिबिलिटी (Full Name Visibility)
                        </strong>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          पब्लिक रखने पर पूरा नाम ({currentUser.fullName}) दिखेगा, प्राइवेट रखने पर संक्षिप्त ({maskName(currentUser.fullName)}) दिखेगा।
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const updated = { ...privacySettings, showFullNamePublic: true };
                            handleSavePrivacyDirect(updated);
                          }}
                          className={`px-3 py-1.5 rounded-lg font-bold text-xs transition cursor-pointer ${
                            privacySettings.showFullNamePublic !== false
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          🌐 पब्लिक (दिखाएं)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = { ...privacySettings, showFullNamePublic: false };
                            handleSavePrivacyDirect(updated);
                          }}
                          className={`px-3 py-1.5 rounded-lg font-bold text-xs transition cursor-pointer ${
                            privacySettings.showFullNamePublic === false
                              ? 'bg-purple-700 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          🔒 प्राइवेट (मास्क)
                        </button>
                      </div>
                    </div>

                    {/* 3. Referral Bonus Public/Private */}
                    <div className="bg-white border border-gray-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                      <div>
                        <strong className="text-slate-900 block text-xs">
                          3. रेफरल बोनस आय (Referral Bonus Visibility)
                        </strong>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          पब्लिक रखने पर अर्जित बोनस राशि दिखेगी, प्राइवेट रखने पर सुरक्षित चिन्ह (₹***) रहेगा।
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const updated = { ...privacySettings, showReferralBonusPublic: true };
                            handleSavePrivacyDirect(updated);
                          }}
                          className={`px-3 py-1.5 rounded-lg font-bold text-xs transition cursor-pointer ${
                            privacySettings.showReferralBonusPublic === true
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          🌐 पब्लिक (दिखाएं)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = { ...privacySettings, showReferralBonusPublic: false };
                            handleSavePrivacyDirect(updated);
                          }}
                          className={`px-3 py-1.5 rounded-lg font-bold text-xs transition cursor-pointer ${
                            privacySettings.showReferralBonusPublic !== true
                              ? 'bg-purple-700 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          🔒 प्राइवेट (छुपाएं)
                        </button>
                      </div>
                    </div>

                    {/* 4. Joining Date Public/Private */}
                    <div className="bg-white border border-gray-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                      <div>
                        <strong className="text-slate-900 block text-xs">
                          4. ज्वाइनिंग तिथि (Joining Date Visibility)
                        </strong>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          पब्लिक रखने पर सटीक समय व तारीख दिखेगी, प्राइवेट रखने पर केवल माह व वर्ष दिखेगा।
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const updated = { ...privacySettings, showJoiningDatePublic: true };
                            handleSavePrivacyDirect(updated);
                          }}
                          className={`px-3 py-1.5 rounded-lg font-bold text-xs transition cursor-pointer ${
                            privacySettings.showJoiningDatePublic === true
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          🌐 पब्लिक (दिखाएं)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = { ...privacySettings, showJoiningDatePublic: false };
                            handleSavePrivacyDirect(updated);
                          }}
                          className={`px-3 py-1.5 rounded-lg font-bold text-xs transition cursor-pointer ${
                            privacySettings.showJoiningDatePublic !== true
                              ? 'bg-purple-700 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          🔒 प्राइवेट (छुपाएं)
                        </button>
                      </div>
                    </div>

                    {/* 5. Mobile Number on ID Card */}
                    <div className="bg-white border border-gray-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                      <div>
                        <strong className="text-slate-900 block text-xs">
                          5. मोबाइल नंबर प्राइवेसी (Mobile Number Privacy)
                        </strong>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          पब्लिक रखने पर पूर्ण नंबर दिखेगा, प्राइवेट रखने पर मास्क रहेगा ({String(currentUser.mobile || '').slice(0, 5)}***** )।
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const updated = { ...privacySettings, showMobile: true };
                            handleSavePrivacyDirect(updated);
                          }}
                          className={`px-3 py-1.5 rounded-lg font-bold text-xs transition cursor-pointer ${
                            privacySettings.showMobile === true
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          🌐 पब्लिक (दिखाएं)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = { ...privacySettings, showMobile: false };
                            handleSavePrivacyDirect(updated);
                          }}
                          className={`px-3 py-1.5 rounded-lg font-bold text-xs transition cursor-pointer ${
                            !privacySettings.showMobile
                              ? 'bg-purple-700 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          🔒 प्राइवेट (मास्क)
                        </button>
                      </div>
                    </div>

                    {/* 6. WhatsApp Button on Card */}
                    <div className="bg-white border border-gray-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                      <div>
                        <strong className="text-slate-900 block text-xs">
                          6. WhatsApp डायरेक्ट चैट बटन (WhatsApp Direct Chat)
                        </strong>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          पब्लिक रखने पर आपका व्हाट्सएप बटन सक्रिय रहेगा, प्राइवेट रखने पर लॉक/छुपा रहेगा।
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const updated = { ...privacySettings, showWhatsapp: true };
                            handleSavePrivacyDirect(updated);
                          }}
                          className={`px-3 py-1.5 rounded-lg font-bold text-xs transition cursor-pointer ${
                            privacySettings.showWhatsapp === true
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          🌐 पब्लिक (दिखाएं)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = { ...privacySettings, showWhatsapp: false };
                            handleSavePrivacyDirect(updated);
                          }}
                          className={`px-3 py-1.5 rounded-lg font-bold text-xs transition cursor-pointer ${
                            !privacySettings.showWhatsapp
                              ? 'bg-purple-700 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          🔒 प्राइवेट (छुपाएं)
                        </button>
                      </div>
                    </div>

                    {/* 7. City / Location Privacy */}
                    <div className="bg-white border border-gray-200 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
                      <div>
                        <strong className="text-slate-900 block text-xs">
                          7. शहर व निवास स्थान (City / Location Privacy)
                        </strong>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          पब्लिक रखने पर शहर व राज्य दिखेगा, प्राइवेट रखने पर पूर्णतः गुप्त रहेगा।
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            const updated = { ...privacySettings, showCity: true };
                            handleSavePrivacyDirect(updated);
                          }}
                          className={`px-3 py-1.5 rounded-lg font-bold text-xs transition cursor-pointer ${
                            privacySettings.showCity === true
                              ? 'bg-emerald-600 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          🌐 पब्लिक (दिखाएं)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const updated = { ...privacySettings, showCity: false };
                            handleSavePrivacyDirect(updated);
                          }}
                          className={`px-3 py-1.5 rounded-lg font-bold text-xs transition cursor-pointer ${
                            privacySettings.showCity !== true
                              ? 'bg-purple-700 text-white shadow-xs'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          🔒 प्राइवेट (छुपाएं)
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="bg-slate-50 border-t border-gray-200 p-3 sm:p-4 flex items-center justify-between gap-3 shrink-0">
              <span className="text-[11px] text-slate-500 flex items-center gap-1">
                <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>सुरक्षा गारंटी: आपकी चयनित प्राइवेसी सेटिंग्स तत्काल प्रभाव से लागू हैं।</span>
              </span>

              <button
                type="button"
                onClick={() => setShowReferralsPrivacyModal(false)}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-lg transition shadow-xs cursor-pointer"
              >
                पूर्ण / बंद करें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* WhatsApp Style DP / QR Image Cropper Modal */}
      {cropperSrc && (
        <ImageCropperModal
          imageSrc={cropperSrc}
          initialShape={cropperShape}
          title={cropperTitle}
          subtitle={
            cropperShape === 'circle'
              ? 'WhatsApp DP की तरह फोटो को ड्रैग, ज़ूम और रोटेट करके सही फ्रेम में सेट करें'
              : 'QR कोड को सही चौकोर फ्रेम में ड्रैग और ज़ूम करके एडजस्ट करें'
          }
          onCropComplete={handleCropperComplete}
          onCancel={() => setCropperSrc(null)}
        />
      )}

      {/* ========================================================================= */}
      {/* 3.30% RECHARGE COMMISSION GUIDE COMPLETE MODAL */}
      {/* ========================================================================= */}
      {showRechargeGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fadeIn overflow-y-auto">
          <div className="w-full max-w-2xl bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto text-slate-800">
            {/* Header */}
            <div className="flex items-start justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-green-50 text-emerald-600 flex items-center justify-center font-bold border border-green-200 shrink-0">
                  <Zap className="w-5 h-5 text-emerald-600" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900">
                    3.30% रिचार्ज कमीशन गाइड (SWIS System)
                  </h3>
                  <p className="text-xs text-slate-500">
                    Jio, Airtel, Vi, BSNL एवं DTH रिचार्ज पर सीधा 3.30% कमीशन प्राप्त करने की विस्तृत विधि
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadRechargeGuide}
                  className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded text-xs font-bold flex items-center gap-1 transition"
                  title="PDF / फाइल डाउनलोड करें"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">डाउनलोड</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowRechargeGuideModal(false)}
                  className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-700 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Live Interactive Commission Calculator */}
            <div className="bg-gradient-to-r from-emerald-50 via-green-50 to-emerald-50 p-4 rounded-xl border border-emerald-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                  <Calculator className="w-4 h-4 text-emerald-600" />
                  <span>लाइव रिचार्ज कमीशन कैलकुलेटर (Live Calculator):</span>
                </span>
                <span className="text-[11px] font-bold text-emerald-800 bg-white px-2 py-0.5 rounded border border-emerald-200">
                  फिक्स्ड दर: 3.30%
                </span>
              </div>

              <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
                <div className="w-full sm:w-2/3">
                  <label className="text-[10px] text-slate-500 block mb-1">रिचार्ज राशि दर्ज करें या चुनें (₹):</label>
                  <input
                    type="number"
                    value={rechargeCalcAmount}
                    onChange={(e) => setRechargeCalcAmount(Math.max(10, Number(e.target.value) || 0))}
                    className="w-full bg-white border border-gray-300 rounded px-3 py-1.5 text-sm font-bold text-slate-900 font-mono-acc focus:outline-none focus:border-emerald-600"
                    placeholder="उदा. 299, 749, 2999"
                  />
                  <div className="flex gap-1.5 mt-2 flex-wrap">
                    {[199, 299, 349, 666, 749, 859, 1999, 2999].map((amt) => (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => setRechargeCalcAmount(amt)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold font-mono transition ${
                          rechargeCalcAmount === amt
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white border border-gray-200 hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        ₹{amt}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="w-full sm:w-1/3 bg-white p-3 rounded-xl border border-emerald-300 text-center shadow-xs">
                  <span className="text-[10px] text-slate-500 block">आपको मिलने वाला कमीशन</span>
                  <span className="font-mono-acc font-black text-2xl text-emerald-700 block">
                    ₹{((rechargeCalcAmount * 3.3) / 100).toFixed(2)}
                  </span>
                  <span className="text-[9px] text-emerald-800 font-bold block mt-0.5">
                    सीधा वॉलेट में तुरंत जमा ✓
                  </span>
                </div>
              </div>
            </div>

            {/* Operator Commission Table */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-900">ऑपरेटर अनुसार 3.30% फिक्स्ड कमीशन तालिका</h4>
              <div className="overflow-x-auto border border-gray-200 rounded-lg">
                <table className="w-full text-xs text-left">
                  <thead className="bg-[#f1f2f4] text-slate-800 font-bold">
                    <tr>
                      <th className="p-2.5">ऑपरेटर</th>
                      <th className="p-2.5">कमीशन</th>
                      <th className="p-2.5">₹299 मासिक</th>
                      <th className="p-2.5">₹749 त्रैमासिक</th>
                      <th className="p-2.5">₹2999 वार्षिक</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100 font-sans">
                    <tr className="hover:bg-slate-50">
                      <td className="p-2.5 font-bold text-slate-900">Jio Prepaid & Postpaid</td>
                      <td className="p-2.5 font-bold text-emerald-700">3.30%</td>
                      <td className="p-2.5 font-mono">₹9.86</td>
                      <td className="p-2.5 font-mono">₹24.71</td>
                      <td className="p-2.5 font-mono">₹98.96</td>
                    </tr>
                    <tr className="hover:bg-slate-50">
                      <td className="p-2.5 font-bold text-slate-900">Airtel Prepaid & Postpaid</td>
                      <td className="p-2.5 font-bold text-emerald-700">3.30%</td>
                      <td className="p-2.5 font-mono">₹9.86</td>
                      <td className="p-2.5 font-mono">₹24.71</td>
                      <td className="p-2.5 font-mono">₹98.96</td>
                    </tr>
                    <tr className="hover:bg-slate-50">
                      <td className="p-2.5 font-bold text-slate-900">Vi (Vodafone Idea)</td>
                      <td className="p-2.5 font-bold text-emerald-700">3.30%</td>
                      <td className="p-2.5 font-mono">₹9.86</td>
                      <td className="p-2.5 font-mono">₹24.71</td>
                      <td className="p-2.5 font-mono">₹98.96</td>
                    </tr>
                    <tr className="hover:bg-slate-50">
                      <td className="p-2.5 font-bold text-slate-900">BSNL Prepaid & Postpaid</td>
                      <td className="p-2.5 font-bold text-emerald-700">3.30%</td>
                      <td className="p-2.5 font-mono">₹9.86</td>
                      <td className="p-2.5 font-mono">₹24.71</td>
                      <td className="p-2.5 font-mono">₹98.96</td>
                    </tr>
                    <tr className="hover:bg-slate-50">
                      <td className="p-2.5 font-bold text-slate-900">DTH (Tata Play, Dish, Sun, D2H)</td>
                      <td className="p-2.5 font-bold text-emerald-700">3.30%</td>
                      <td className="p-2.5 font-mono">₹9.86 (₹300)</td>
                      <td className="p-2.5 font-mono">₹24.75 (₹750)</td>
                      <td className="p-2.5 font-mono">-</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Comparison with PhonePe / Google Pay */}
            <div className="bg-amber-50/60 p-3.5 rounded-xl border border-amber-200 text-xs space-y-1.5">
              <span className="font-bold text-amber-950 block">⚡ PhonePe / Google Pay vs ACC Real App का अंतर:</span>
              <ul className="space-y-1 text-slate-700 list-disc list-inside">
                <li>
                  <strong>PhonePe / Google Pay:</strong> ₹2 से ₹3 प्रति रिचार्ज का सुविधा शुल्क (Platform Fee) आपके खाते से काटते हैं।
                </li>
                <li>
                  <strong>ACC Real App:</strong> ₹0 एक्स्ट्रा चार्ज + <strong>3.30% शुद्ध कमीशन</strong> सीधा आपके वॉलेट में तुरंत जमा होता है!
                </li>
                <li>
                  यदि आप महीने में 20 रिचार्ज करते हैं, तो आप PhonePe के ₹60 बचाते हैं और ACC पर ₹200+ अतिरिक्त कमीशन कमाते हैं।
                </li>
              </ul>
            </div>

            {/* 5-Step Instructions */}
            <div className="bg-slate-50 p-3.5 rounded-xl border border-gray-200 text-xs space-y-1.5">
              <span className="font-bold text-slate-900 block">📲 रिचार्ज करने की 5-स्टेप सरल विधि:</span>
              <ol className="space-y-1 text-slate-700 list-decimal list-inside font-medium">
                <li>ACC आधिकारिक Android ऐप में अपनी 🆔 <strong>{currentUser.accId}</strong> से लॉगिन करें।</li>
                <li>'Recharge & Bill' विकल्प पर क्लिक कर ग्राहक का 10-अंकों का मोबाइल नंबर दर्ज करें।</li>
                <li>प्लान चुनें (उदा. ₹299, ₹749 या ₹2999)।</li>
                <li>UPI द्वारा सुरक्षित भुगतान पूरा करें।</li>
                <li>3.30% कमीशन सीधा आपके वॉलेट में तुरंत जमा हो जाएगा, जिसे कभी भी बैंक में निकाल सकते हैं।</li>
              </ol>
            </div>

            {/* Modal Actions */}
            <div className="pt-2 border-t border-gray-100 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleDownloadRechargeGuide}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 transition shadow-xs"
              >
                <Download className="w-4 h-4" />
                <span>कमीशन गाइड फाइल डाउनलोड करें</span>
              </button>
              <button
                type="button"
                onClick={() => setShowRechargeGuideModal(false)}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg transition"
              >
                बंद करें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* DAILY SELF WORK MANUAL COMPLETE MODAL */}
      {/* ========================================================================= */}
      {showDailyWorkManualModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fadeIn overflow-y-auto">
          <div className="w-full max-w-2xl bg-white border border-gray-200 rounded-2xl p-5 sm:p-6 shadow-2xl space-y-4 max-h-[92vh] overflow-y-auto text-slate-800">
            {/* Header */}
            <div className="flex items-start justify-between border-b border-gray-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-[#2874f0] flex items-center justify-center font-bold border border-blue-200 shrink-0">
                  <FileText className="w-5 h-5 text-[#2874f0]" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-slate-900">
                    डेली सेल्फ वर्क मैनुअल (15-30 मिनट दैनिक ब्लूप्रिंट)
                  </h3>
                  <p className="text-xs text-slate-500">
                    रोजाना 15-30 मिनट मोबाइल वर्क करके अतिरिक्त दैनिक आय अर्जित करने का व्यवस्थित ब्लूप्रिंट
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleDownloadDailyWorkManual}
                  className="px-2.5 py-1.5 bg-blue-50 hover:bg-blue-100 text-[#2874f0] border border-blue-200 rounded text-xs font-bold flex items-center gap-1 transition"
                  title="PDF / फाइल डाउनलोड करें"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">डाउनलोड</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowDailyWorkManualModal(false)}
                  className="p-1 hover:bg-slate-100 rounded text-slate-400 hover:text-slate-700 transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* 3-Time Daily Blueprint */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-slate-900">📅 दैनिक 3-टाइम रूटीन (The 15-30 Minute Blueprint)</h4>

              <div className="space-y-2.5">
                {/* 1. Morning */}
                <div className="bg-slate-50 p-3 rounded-xl border border-gray-200 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#2874f0]" />
                      <span>1. सुबह 8:00 AM - 8:15 AM (15 मिनट): स्टेटस अपडेट व दिन की शुरुआत</span>
                    </span>
                    <span className="text-[10px] bg-blue-100 text-[#2874f0] font-bold px-2 py-0.5 rounded font-mono">
                      MORNING
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    WhatsApp स्टेटस पर ACC का रिचार्ज डिस्काउंट पोस्टर या TWIS ₹150 अर्निंग प्रूफ लगाएं। अपने कॉलेज/कोचिंग ग्रुप्स में अपना रेफरल लिंक और स्पॉन्सर 🆔 शेयर करें।
                  </p>
                </div>

                {/* 2. Afternoon */}
                <div className="bg-slate-50 p-3 rounded-xl border border-gray-200 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-amber-600" />
                      <span>2. दोपहर 1:00 PM - 1:10 PM (10 मिनट): कॉलेज ब्रेक - रिस्पॉन्स व क्वेरी समाधान</span>
                    </span>
                    <span className="text-[10px] bg-amber-100 text-amber-900 font-bold px-2 py-0.5 rounded font-mono">
                      AFTERNOON
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    जिन दोस्तों ने स्टेटस देखकर पूछा "यह क्या है?", उन्हें रेडी-मेड 3-लाइन मैसेज भेजें। उन्हें बताएं कि वे अपने फोन के रिचार्ज पर 3.30% बचा सकते हैं और दोस्तों को रेफर करके ₹150 कमा सकते हैं।
                  </p>
                </div>

                {/* 3. Night */}
                <div className="bg-slate-50 p-3 rounded-xl border border-gray-200 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-900 text-xs flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-emerald-600" />
                      <span>3. रात 8:00 PM - 8:15 PM (15 मिनट): एक्टिवेशन फॉलो-अप एवं वॉलेट निकासी</span>
                    </span>
                    <span className="text-[10px] bg-emerald-100 text-emerald-900 font-bold px-2 py-0.5 rounded font-mono">
                      NIGHT
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">
                    दिलचस्पी रखने वाले दोस्तों को अपनी Sponsor ID: <strong>{currentUser.accId}</strong> से ₹249 एक्टिवेशन पूरा कराएं। प्रति एक्टिवेशन ₹150 बोनस तुरंत वॉलेट में चेक करें और UPI द्वारा बैंक में निकालें।
                  </p>
                </div>
              </div>
            </div>

            {/* Ready-Made Viral Message Scripts */}
            <div className="space-y-2.5">
              <h4 className="text-xs font-bold text-slate-900">📢 2 रेडी-मेड वायरल मैसेज स्क्रिप्ट्स (एक क्लिक में कॉपी करें)</h4>

              {/* Script 1 */}
              <div className="bg-blue-50/70 p-3 rounded-xl border border-blue-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-[#2874f0] text-xs">स्क्रिप्ट 1 (कॉलेज दोस्तों के लिए):</span>
                  <button
                    type="button"
                    onClick={() => {
                      const msg = `नमस्ते भाई! मैं कॉलेज के साथ अपने फोन से 15-20 मिनट काम करके अपनी पॉकेट मनी कमा रहा हूँ। PhonePe/GPay के एक्स्ट्रा चार्ज से बचकर रिचार्ज पर 3.30% कमीशन मिलता है और हर दोस्त को जोड़ने पर सीधा ₹150 बैंक में आता है। तू भी देख ले: ${getAppBaseUrl()}/?sponsor=${currentUser.accId} (Sponsor ID: ${currentUser.accId})`;
                      navigator.clipboard.writeText(msg);
                      setCopiedScriptId('script1');
                      setTimeout(() => setCopiedScriptId(null), 2500);
                    }}
                    className="px-2.5 py-1 bg-white hover:bg-blue-100 text-[#2874f0] border border-blue-300 rounded text-[11px] font-bold flex items-center gap-1 shadow-xs transition"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copiedScriptId === 'script1' ? 'कॉपी हो गया ✓' : 'कॉपी करें'}</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-700 leading-relaxed bg-white/80 p-2 rounded border border-blue-100 font-medium">
                  "नमस्ते भाई! मैं कॉलेज के साथ अपने फोन से 15-20 मिनट काम करके अपनी पॉकेट मनी कमा रहा हूँ। PhonePe/GPay के एक्स्ट्रा चार्ज से बचकर रिचार्ज पर 3.30% कमीशन मिलता है और हर दोस्त को जोड़ने पर सीधा ₹150 बैंक में आता है। तू भी देख ले: {getAppBaseUrl()}/?sponsor={currentUser.accId} (Sponsor ID: {currentUser.accId})"
                </p>
              </div>

              {/* Script 2 */}
              <div className="bg-emerald-50/70 p-3 rounded-xl border border-emerald-200 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-emerald-800 text-xs">स्क्रिप्ट 2 (रिचार्ज डिस्काउंट - परिवार व पड़ोसी):</span>
                  <button
                    type="button"
                    onClick={() => {
                      const msg = `नमस्ते! अगर आप अपने घर के Jio, Airtel, Vi या BSNL का रिचार्ज कराते हैं, तो PhonePe या GPay के ₹2-₹3 एक्स्ट्रा चार्ज मत दीजिए। ACC पर सीधा 3.30% कैशबैक मिलता है। मुझसे करवाएं या खुद अपनी ID बना लें: ${getAppBaseUrl()}/?sponsor=${currentUser.accId}`;
                      navigator.clipboard.writeText(msg);
                      setCopiedScriptId('script2');
                      setTimeout(() => setCopiedScriptId(null), 2500);
                    }}
                    className="px-2.5 py-1 bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-300 rounded text-[11px] font-bold flex items-center gap-1 shadow-xs transition"
                  >
                    <Copy className="w-3 h-3" />
                    <span>{copiedScriptId === 'script2' ? 'कॉपी हो गया ✓' : 'कॉपी करें'}</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-700 leading-relaxed bg-white/80 p-2 rounded border border-emerald-100 font-medium">
                  "नमस्ते! अगर आप अपने घर के Jio, Airtel, Vi या BSNL का रिचार्ज कराते हैं, तो PhonePe या GPay के ₹2-₹3 एक्स्ट्रा चार्ज मत दीजिए। ACC पर सीधा 3.30% कैशबैक मिलता है। मुझसे करवाएं या खुद अपनी ID बना लें: {getAppBaseUrl()}/?sponsor={currentUser.accId}"
                </p>
              </div>
            </div>

            {/* Modal Actions */}
            <div className="pt-2 border-t border-gray-100 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleDownloadDailyWorkManual}
                className="flex-1 py-2.5 bg-[#2874f0] hover:bg-[#1258c7] text-white font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 transition shadow-xs"
              >
                <Download className="w-4 h-4" />
                <span>वर्क मैनुअल फाइल डाउनलोड करें</span>
              </button>
              <button
                type="button"
                onClick={() => setShowDailyWorkManualModal(false)}
                className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg transition"
              >
                बंद करें
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* CERTIFICATE OF COMPLETION MODAL */}
      {/* ========================================================================= */}
      {showCertificateModal && (() => {
        const totalModules = (siteConfig.academyCourses && siteConfig.academyCourses.length > 0
          ? siteConfig.academyCourses
          : DEFAULT_ACADEMY_COURSES).length;
        const doneCount = completedLessons.filter((i) => i >= 0 && i < totalModules).length;
        const allDone = doneCount >= totalModules;
        return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fadeIn overflow-y-auto">
          <div className="w-full max-w-lg bg-white border-4 border-[#2874f0] rounded-2xl p-6 shadow-2xl space-y-4 text-center text-slate-800 animate-scaleUp">
            <div className="w-16 h-16 rounded-full bg-yellow-100 border-2 border-yellow-400 text-yellow-600 flex items-center justify-center mx-auto shadow-md">
              <Award className="w-9 h-9" />
            </div>

            <span className="text-[11px] font-black uppercase tracking-widest text-[#2874f0] block">
              CERTIFICATE OF COMPLETION • ACC SKILL ACADEMY
            </span>

            <h3 className="text-xl font-black text-slate-900 font-display">
              प्रमाणित विद्यार्थी कौशल प्रमाणपत्र
            </h3>

            <p className="text-xs text-slate-600">यह प्रमाणित किया जाता है कि</p>

            <div className="py-2 border-y border-dashed border-gray-300">
              <h2 className="text-lg font-black text-[#2874f0]">{currentUser.fullName}</h2>
              <span className="font-mono-acc font-bold text-xs text-slate-700">Member ID: {currentUser.accId}</span>
            </div>

            {allDone ? (
              <p className="text-xs text-slate-600 leading-relaxed">
                ने <strong>Achievers Club Community (ACC) विद्यार्थी डिजिटल स्किल अकेडमी</strong> के सभी {totalModules} मॉड्यूल्स (SWIS 3.30% रिचार्ज सिस्टम, TWIS ₹150 रेफरल लीडरशिप, सोशल मीडिया मार्केटिंग एवं पर्सनल ब्रांडिंग) को सफलतापूर्वक पूर्ण किया है।
              </p>
            ) : (
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
                प्रमाणपत्र डाउनलोड/प्रिंट करने के लिए कृपया पहले सभी {totalModules} क्लासेस देखकर &quot;क्लास पूर्ण ✓&quot; दबाएं (अभी {doneCount}/{totalModules} पूर्ण हैं)।
              </div>
            )}

            <div className="pt-3 flex gap-2">
              <button
                type="button"
                disabled={!allDone}
                onClick={() => {
                  window.print();
                }}
                className="flex-1 py-2.5 bg-[#2874f0] hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold text-xs rounded-lg flex items-center justify-center gap-1.5 transition shadow-sm cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>सर्टिफिकेट प्रिंट / सहेजें</span>
              </button>
              <button
                type="button"
                onClick={() => setShowCertificateModal(false)}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold text-xs rounded-lg transition cursor-pointer"
              >
                बंद करें
              </button>
            </div>
          </div>
        </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* 3D LIVE AVATAR FRAME SELECTION MODAL (Profile + Frame Live Studio)       */}
      {/* ========================================================================= */}
      {showFrameModal && (() => {
        const selectedFrameInfo = AVATAR_FRAMES.find((f) => f.id === framePreview) || AVATAR_FRAMES[0];
        const isAlreadyActive = (currentUser.avatarFrame || 'acc_dancing_circle') === framePreview;
        const filteredFrames = AVATAR_FRAMES.filter((f) => frameCategory === 'all' || f.category === frameCategory);

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-md animate-fadeIn">
            <div className="w-full max-w-4xl max-h-[92dvh] flex flex-col overflow-hidden bg-gradient-to-b from-slate-900 via-slate-950 to-black border-2 border-amber-400/60 rounded-2xl sm:rounded-3xl shadow-[0_0_60px_rgba(245,158,11,0.35)] text-white animate-scaleUp">
              {/* Top Modal Header (Pinned) */}
              <div className="shrink-0 flex items-center justify-between gap-3 px-4 sm:px-6 py-3 sm:py-4 border-b border-white/10 bg-slate-950/90">
                <div className="min-w-0 flex items-center gap-3">
                  <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-gradient-to-tr from-amber-400 to-orange-500 text-slate-950 flex items-center justify-center font-black shadow-md shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-sm sm:text-lg font-black text-white truncate">
                      प्रोफाइल 3D लाइव फ्रेम स्टूडियो
                    </h3>
                    <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                      {AVATAR_FRAMES.length} डिज़ाइन · फ्रेम चुनें, अपनी प्रोफाइल पर लाइव प्रीव्यू देखें और सेव करें
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setShowFrameModal(false)}
                  aria-label="बंद करें"
                  className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center transition cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {frameSuccessMsg && (
                <div className="shrink-0 mx-4 sm:mx-6 mt-3 p-2.5 bg-emerald-500/20 border border-emerald-400 text-emerald-200 text-xs font-bold rounded-xl flex items-center gap-2 animate-fadeIn">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{frameSuccessMsg}</span>
                </div>
              )}

              {/* Split Body: Pinned Profile+Frame Live Preview + Scrollable Frame Catalog */}
              <div className="flex-1 min-h-0 flex flex-col md:grid md:grid-cols-12 overflow-hidden">
                {/* LEFT / TOP PINNED STAGE: User Profile Card with Live Selected Frame */}
                <div className="shrink-0 md:col-span-5 relative overflow-hidden border-b md:border-b-0 md:border-r border-white/10 bg-gradient-to-br from-[#0f172a] via-[#131d38] to-[#090d1a] p-3.5 sm:p-5 flex flex-row md:flex-col items-center justify-center gap-4 md:gap-3 text-left md:text-center">
                  {/* Dynamic Spotlight Glow Behind Selected Frame */}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute w-56 h-56 rounded-full bg-gradient-to-tr ${selectedFrameInfo.gradientClass} opacity-25 blur-3xl transition-all duration-300`}
                  />

                  {/* Live Profile Avatar Wearing Selected Frame */}
                  <div className="relative z-10 py-2 sm:py-4 px-2 shrink-0 flex items-center justify-center">
                    <AvatarWith3DFrame
                      avatarUrl={currentUser.avatarUrl}
                      name={currentUser.fullName}
                      frame={framePreview}
                      size="xl"
                    />
                  </div>

                  {/* Live Profile Identity + Selected Frame Details */}
                  <div className="relative z-10 min-w-0 flex-1 md:flex-none md:w-full space-y-1.5">
                    <div className="text-[10.5px] font-bold tracking-wide text-amber-300 uppercase">
                      {isAlreadyActive ? 'वर्तमान सक्रिय प्रोफाइल फ्रेम' : 'लाइव प्रोफाइल प्रीव्यू'}
                    </div>

                    <h4 className="text-sm sm:text-base font-black text-white truncate">
                      {currentUser.fullName}
                    </h4>

                    <p className="text-[11px] font-mono tabular-nums text-sky-200 truncate">
                      {currentUser.accId} · {currentUser.plan} Plan
                    </p>

                    <div className="pt-1.5 border-t border-white/10">
                      <p className="text-xs sm:text-sm font-black text-amber-300 truncate">
                        {selectedFrameInfo.icon} {selectedFrameInfo.name}
                      </p>
                      <p className="text-[11px] text-slate-300 leading-snug line-clamp-2 mt-0.5">
                        {selectedFrameInfo.description}
                      </p>
                    </div>
                  </div>
                </div>

                {/* RIGHT / BOTTOM: Category Filter + Scrollable Live Frame Cards */}
                <div className="flex-1 min-h-0 md:col-span-7 flex flex-col overflow-hidden bg-slate-950/60">
                  {/* Category Tabs */}
                  <div className="shrink-0 px-3 sm:px-4 pt-3 pb-2 border-b border-white/10 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                    {[
                      { id: 'all', label: `सभी (${AVATAR_FRAMES.length})` },
                      { id: 'acc', label: `ACC स्पेशल (${AVATAR_FRAMES.filter((f) => f.category === 'acc').length})` },
                      { id: 'vip', label: `रॉयल VIP (${AVATAR_FRAMES.filter((f) => f.category === 'vip').length})` },
                      { id: 'elements', label: `3D एलिमेंट्स (${AVATAR_FRAMES.filter((f) => f.category === 'elements').length})` },
                      { id: 'classic', label: `क्लासिक (${AVATAR_FRAMES.filter((f) => f.category === 'classic').length})` },
                    ].map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setFrameCategory(cat.id as 'all' | 'acc' | 'elements' | 'vip' | 'classic')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition cursor-pointer ${
                          frameCategory === cat.id
                            ? 'bg-amber-400 text-slate-950 font-black shadow-sm'
                            : 'bg-white/10 hover:bg-white/15 text-slate-200'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>

                  {/* Frame Options Grid with Live User Photo Mini-Previews */}
                  <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 grid grid-cols-2 sm:grid-cols-3 gap-2.5 sm:gap-3 overscroll-contain">
                    {filteredFrames.map((f) => {
                      const isSelected = framePreview === f.id;
                      const isCurrent = (currentUser.avatarFrame || 'acc_dancing_circle') === f.id;
                      return (
                        <button
                          key={f.id}
                          type="button"
                          onClick={() => setFramePreview(f.id)}
                          className={`group relative p-3 rounded-2xl border text-center transition-all duration-200 cursor-pointer flex flex-col items-center justify-between gap-2 ${
                            isSelected
                              ? 'border-amber-400 bg-gradient-to-b from-amber-500/25 to-orange-500/10 shadow-[0_0_24px_rgba(245,158,11,0.45)] ring-2 ring-amber-400/70 scale-[1.01]'
                              : 'border-white/10 bg-white/[0.04] hover:bg-white/[0.09] hover:border-white/25'
                          }`}
                        >
                          {/* Live Mini Avatar Preview Inside Every Card */}
                          <div className="py-2 flex items-center justify-center overflow-visible">
                            <AvatarWith3DFrame
                              avatarUrl={currentUser.avatarUrl}
                              name={currentUser.fullName}
                              frame={f.id}
                              size="sm"
                              showBadge={false}
                              lite={!isSelected}
                            />
                          </div>

                          <div className="w-full min-w-0 space-y-0.5">
                            <strong className="text-[11px] sm:text-xs font-black text-white block truncate">
                              {f.name}
                            </strong>
                            <p className="text-[10px] text-slate-300 leading-tight line-clamp-2">
                              {f.desc || f.description}
                            </p>
                          </div>

                          <div className="w-full pt-1.5 border-t border-white/10 text-[10px] flex items-center justify-between gap-1">
                            <span className="text-amber-300 font-bold truncate">
                              {isCurrent ? '✓ प्रोफाइल पर सेट' : f.badge}
                            </span>
                            <span className={`shrink-0 font-black ${isSelected ? 'text-amber-400' : 'text-slate-400 group-hover:text-white'}`}>
                              {isSelected ? '✓ चयनित' : 'प्रीव्यू'}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Always-Visible Sticky Bottom Save Footer */}
              <div className="shrink-0 px-4 sm:px-6 py-3 bg-slate-950 border-t border-amber-400/30 flex items-center justify-between gap-3">
                <div className="min-w-0 flex-1 hidden sm:block">
                  <p className="text-xs font-bold text-white truncate">
                    चयनित: <span className="text-amber-300">{selectedFrameInfo.name}</span>
                  </p>
                  <p className="text-[11px] text-slate-400 truncate">
                    सेव करते ही यह फ्रेम आपकी प्रोफाइल, चैट और ID कार्ड पर अपडेट हो जाएगा
                  </p>
                </div>

                <div className="flex items-center justify-end gap-2.5 w-full sm:w-auto shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowFrameModal(false)}
                    className="px-4 py-2.5 bg-white/10 hover:bg-white/20 text-slate-200 font-bold text-xs rounded-xl transition cursor-pointer whitespace-nowrap shrink-0"
                  >
                    रद्द करें
                  </button>

                  <button
                    type="button"
                    disabled={isSavingFrame}
                    onClick={() => handleSelectAndSaveFrame(framePreview)}
                    className="flex-1 sm:flex-none px-5 sm:px-6 py-2.5 bg-gradient-to-r from-amber-400 via-orange-500 to-amber-500 hover:from-amber-300 hover:to-orange-400 text-slate-950 font-black text-xs sm:text-sm rounded-xl shadow-[0_4px_18px_rgba(245,158,11,0.55)] flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-50 border-t border-white/50 whitespace-nowrap shrink-0"
                  >
                    {isSavingFrame ? (
                      <span className="flex items-center gap-1.5">
                        <div className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                        <span>सेव हो रहा है...</span>
                      </span>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4 text-slate-950 shrink-0" />
                        <span>✓ प्रोफाइल में सेव करें</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* 3D User Notifications & Admin Alerts Modal */}
      {showNotificationModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs animate-fadeIn">
          <div className="bg-[#17212b] text-white border-2 border-[#2481cc]/60 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl flex flex-col max-h-[90vh]">
            {/* Modal Header */}
            <div className="bg-gradient-to-r from-[#17212b] via-[#202b36] to-[#0e1621] p-4 sm:p-5 border-b border-[#2481cc]/40 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-rose-600 to-amber-500 flex items-center justify-center shadow-md">
                  <Bell className="w-5 h-5 text-white animate-bounce" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-white flex items-center gap-2">
                    <span>एडमिन संदेश व सूचनाएं</span>
                    {unreadAdminCount > 0 && (
                      <span className="text-[10px] bg-rose-500 text-white px-2 py-0.5 rounded-full font-black animate-pulse">
                        {unreadAdminCount} नया
                      </span>
                    )}
                  </h3>
                  <p className="text-xs text-sky-200">ACC केंद्रीय सहायता कक्ष से सीधे प्राप्त संदेश</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowNotificationModal(false)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white transition cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Notification Items List */}
            <div className="p-4 overflow-y-auto space-y-3 flex-1 min-h-[200px]">
              {adminIncomingMessages.length === 0 ? (
                <div className="text-center py-10 px-4 space-y-3">
                  <div className="w-14 h-14 mx-auto rounded-full bg-white/5 border border-white/10 flex items-center justify-center text-slate-400">
                    <Bell className="w-7 h-7 text-slate-400" />
                  </div>
                  <h4 className="text-sm font-bold text-white">फिलहाल कोई नया एडमिन संदेश नहीं है</h4>
                  <p className="text-xs text-slate-400 max-w-sm mx-auto">
                    यदि आपको किसी भी सेवा या एक्टिवेशन से संबंधित कोई प्रश्न है, तो सीधे एडमिन से चैट करें।
                  </p>
                  <button
                    type="button"
                    onClick={handleOpenChatFromNotification}
                    className="mt-2 px-4 py-2 bg-gradient-to-b from-[#229ed9] to-[#0088cc] hover:from-[#2eb0ee] hover:to-[#0077b3] text-white text-xs font-black rounded-lg shadow-[0_3px_0_#005580] active:translate-y-0.5 active:shadow-none inline-flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <MessageCircle className="w-4 h-4" />
                    <span>💬 एडमिन को नया मैसेज भेजें</span>
                  </button>
                </div>
              ) : (
                adminIncomingMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`p-3.5 rounded-xl border transition-all ${
                      !msg.isRead
                        ? 'bg-[#2481cc]/15 border-[#2481cc] shadow-md ring-1 ring-[#2481cc]/40'
                        : 'bg-white/5 border-white/10 hover:bg-white/10'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                        <span className="text-xs font-bold text-sky-200">केंद्रीय एडमिन (ACC Support)</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        {!msg.isRead && (
                          <span className="text-[9px] bg-rose-500 text-white font-black px-1.5 py-0.5 rounded-full">
                            नया सन्देश
                          </span>
                        )}
                        <span className="text-[10px] text-slate-400 font-mono">
                          {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>

                    <p className="text-xs sm:text-sm text-slate-100 font-medium whitespace-pre-wrap leading-relaxed">
                      {msg.text}
                    </p>

                    <div className="mt-3 pt-2 border-t border-white/10 flex items-center justify-between">
                      <span className="text-[10px] text-slate-400">
                        {new Date(msg.timestamp).toLocaleDateString('hi-IN', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })}
                      </span>

                      <button
                        type="button"
                        onClick={handleOpenChatFromNotification}
                        className="px-3 py-1 bg-gradient-to-b from-[#229ed9] to-[#0088cc] hover:from-[#2eb0ee] hover:to-[#0077b3] text-white text-[11px] font-black rounded-lg shadow-[0_2px_0_#005580] active:translate-y-0.5 active:shadow-none inline-flex items-center gap-1 transition cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>💬 चैट खोलें व उत्तर दें</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-3 bg-[#111922] border-t border-white/10 flex items-center justify-between gap-2">
              {unreadAdminCount > 0 ? (
                <button
                  type="button"
                  onClick={handleMarkAllUserNotificationsRead}
                  className="text-xs text-sky-300 hover:text-white font-bold transition cursor-pointer"
                >
                  ✓ सभी को पढ़ा हुआ मार्क करें
                </button>
              ) : (
                <span className="text-xs text-slate-400">सभी सूचनाएं अप-टू-डेट हैं</span>
              )}

              <button
                type="button"
                onClick={handleOpenChatFromNotification}
                className="px-4 py-2 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 text-xs font-black rounded-xl shadow-md transition cursor-pointer flex items-center gap-1.5"
              >
                <MessageCircle className="w-3.5 h-3.5" />
                <span>लाइव चैट बॉक्स खोलें</span>
              </button>
            </div>
          </div>
        </div>
      )}
      {/* SPONSOR DIRECT ENROLLMENT MODAL */}
      {showAddMemberModal && (
        <div className="fixed inset-0 z-[80] flex items-center justify-center p-3 bg-black/75 backdrop-blur-xs animate-fadeIn overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-2xl w-full overflow-hidden shadow-2xl my-auto max-h-[90vh] overflow-y-auto">
            <div className="p-3 bg-slate-900 flex justify-between items-center text-white px-5">
              <span className="text-xs font-bold flex items-center gap-2 text-amber-300">
                <UserPlus className="w-4 h-4" />
                <span>अपने नीचे नया सदस्य जोड़ें (Sponsor: {currentUser.accId})</span>
              </span>
              <button
                type="button"
                onClick={() => setShowAddMemberModal(false)}
                className="text-slate-400 hover:text-white text-xs p-1"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <SponsorRegisterMemberModal
              currentUser={currentUser}
              onSuccess={() => {
                const updated = StorageService.getMembers().find((m) => m.accId === currentUser.accId);
                if (updated) onUpdateUser(updated);
              }}
              onClose={() => setShowAddMemberModal(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
};
