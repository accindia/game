import React, { useState, useEffect } from 'react';
import confetti from 'canvas-confetti';
import {
  User,
  Phone,
  Mail,
  GraduationCap,
  MapPin,
  CheckCircle2,
  AlertCircle,
  Copy,
  ArrowRight,
  ArrowLeft,
  Sparkles,
  CreditCard,
  ShieldCheck,
  Upload,
  ExternalLink,
  Share2,
  Camera,
  Globe,
  QrCode,
  Trash2,
  Crop,
  LogIn,
  MessageCircle,
  LayoutDashboard,
  Wallet,
  Building2,
  Users,
  Smartphone,
  Send,
  Gamepad2,
  Coins,
  Radio,
} from 'lucide-react';
import { Member, PlanType, SiteConfig } from '../types';
import { StorageService, generateAccId, generateUniqueUsername, normalizeUsername } from '../services/storage';
import { FirestoreService } from '../services/firestore';
import { ClubService } from '../services/clubService';
import { compressImage } from '../utils/imageCompressor';
import { UpiQrCode } from './UpiQrCode';
import { OfficialPaymentSystem } from './OfficialPaymentSystem';
import { ImageCropperModal, CropShape } from './ImageCropperModal';
import { AccLogo } from '../assets/logo';
import { hashPassword } from '../utils/passwordCrypto';
import { apiUrl, getCachedBackendAvailability, isJsonResponse } from '../utils/apiBase';
import { ensureMemberFirebaseAuth } from '../utils/firebaseAuthLink';

interface RegistrationModalProps {
  onSuccess: (newMember: Member) => void;
  onGoToClub?: (newMember: Member) => void;
  onCancel?: () => void;
  onGoToLogin: () => void;
  defaultMode?: 'free_gaming' | 'paid_member';
  initialSponsorId?: string;
}

export const RegistrationModal: React.FC<RegistrationModalProps> = ({
  onSuccess,
  onGoToClub,
  onCancel,
  onGoToLogin,
  defaultMode = 'free_gaming',
  initialSponsorId,
}) => {
  const [regMode, setRegMode] = useState<'free_gaming' | 'paid_member'>(defaultMode);
  const [step, setStep] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [createdMember, setCreatedMember] = useState<Member | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<'idle' | 'synced' | 'queued'>('idle');
  const [cloudSyncError, setCloudSyncError] = useState<string>('');
  const [isRetryingCloudSync, setIsRetryingCloudSync] = useState(false);
  const [copiedId, setCopiedId] = useState(false);
  const siteConfig: SiteConfig = StorageService.getSiteConfig();

  // Form State
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [mobile, setMobile] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [sameAsMobile, setSameAsMobile] = useState(true);
  const [telegram, setTelegram] = useState('');
  const [email, setEmail] = useState('');
  const [qualification, setQualification] = useState('Graduate');
  const [state, setState] = useState('Madhya Pradesh');
  const [city, setCity] = useState('');
  const [pincode, setPincode] = useState('');
  const [address, setAddress] = useState('');
  const [accountPassword, setAccountPassword] = useState('');
  const [securityAnswer, setSecurityAnswer] = useState('');

  // Digital ID Card Profile Photo, Link & Personal QR
  const [avatarUrl, setAvatarUrl] = useState<string>('');
  const [profileLink, setProfileLink] = useState('');
  const [personalQrUrl, setPersonalQrUrl] = useState<string>('');

  // Image Cropper Modal State (WhatsApp DP & QR crop/customizer)
  const [cropperSrc, setCropperSrc] = useState<string | null>(null);
  const [cropperShape, setCropperShape] = useState<CropShape>('circle');
  const [cropperTarget, setCropperTarget] = useState<'avatar' | 'personalQr'>('avatar');
  const [cropperTitle, setCropperTitle] = useState<string>('WhatsApp DP क्रॉप व कस्टमाइज़ करें');

  // Plan Selection
  const [plan, setPlan] = useState<PlanType>('SWIS');

  // Sponsor Info
  const [sponsorName, setSponsorName] = useState('Rahul Kumar');
  const [sponsorId, setSponsorId] = useState('ACC249SWISRK01');
  const [sponsorVerified, setSponsorVerified] = useState(true);

  // Payment Info
  const [utrNumber, setUtrNumber] = useState('');
  const [paymentScreenshotUrl, setPaymentScreenshotUrl] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState('');
  const [razorpayConfigured, setRazorpayConfigured] = useState(false);
  const [isProcessingRazorpay, setIsProcessingRazorpay] = useState(false);
  const [razorpayVerifiedPaymentId, setRazorpayVerifiedPaymentId] = useState<string | null>(null);

  useEffect(() => {
    if (getCachedBackendAvailability() === false) return;
    fetch(apiUrl('/api/health'))
      .then((r) => (r.ok && isJsonResponse(r) ? r.json() : null))
      .then((d) => {
        if (d?.integrations?.razorpayConfigured) {
          setRazorpayConfigured(true);
        }
      })
      .catch(() => {});
  }, []);

  // Payment Address / Bank & UPI Details for Daily Payouts (Self or Parents)
  const [payoutHolderRelation, setPayoutHolderRelation] = useState<'Self' | 'Father' | 'Mother' | 'Guardian'>('Self');
  const [payoutHolderName, setPayoutHolderName] = useState('');
  const [payoutMethod, setPayoutMethod] = useState<'UPI' | 'BANK' | 'BOTH'>('UPI');
  const [payoutUpiId, setPayoutUpiId] = useState('');
  const [payoutBankName, setPayoutBankName] = useState('');
  const [payoutAccountNumber, setPayoutAccountNumber] = useState('');
  const [payoutIfsc, setPayoutIfsc] = useState('');

  // Automatically read ?sponsor or ?ref parameter from URL or prop
  React.useEffect(() => {
    try {
      let urlSponsor = initialSponsorId || '';
      if (!urlSponsor && typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        urlSponsor = params.get('sponsor') || params.get('ref') || '';
      }
      if (urlSponsor && urlSponsor.trim()) {
        const clean = urlSponsor.trim();
        setSponsorId(clean);
        const members = StorageService.getMembers();
        const found = members.find((m) => m.accId.toUpperCase() === clean.toUpperCase());
        if (found) {
          setSponsorName(found.fullName);
          setSponsorVerified(true);
        }
      }
    } catch {
      // ignore
    }
  }, [initialSponsorId]);

  React.useEffect(() => {
    setRegMode(defaultMode);
  }, [defaultMode]);

  const handleVerifySponsor = async () => {
    const clean = sponsorId.trim().toUpperCase();
    if (!clean) {
      setSponsorVerified(false);
      setSponsorName('');
      setErrorMessage('कृपया स्पॉन्सर 🆔 दर्ज करें');
      return;
    }

    if (clean === 'ACC249SWISADMIN01' || clean === 'ACC249SWISADMIN') {
      setSponsorName('Achievers Club Official Team');
      setSponsorVerified(true);
      setErrorMessage('');
      return;
    }

    const members = StorageService.getMembers();
    let found = members.find(m => m.accId.toUpperCase() === clean);
    if (!found) {
      try {
        const cloudMembers = await FirestoreService.getMembers();
        found = cloudMembers.find(m => m.accId.toUpperCase() === clean);
      } catch (err) {
        console.warn('Firestore sponsor verify err:', err);
      }
    }

    if (found) {
      setSponsorName(found.fullName);
      setSponsorVerified(true);
      setErrorMessage('');
    } else {
      setSponsorVerified(false);
      setSponsorName('');
      setErrorMessage(`❌ अमान्य स्पॉन्सर 🆔! "${clean}" सिस्टम में मौजूद नहीं है। कृपया सही स्पॉन्सर 🆔 दर्ज करें या नीचे "कंपनी डायरेक्ट" चुनें।`);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      try {
        // Compress image before saving to prevent Firestore 1MB document limit error
        const compressed = await compressImage(file, 900, 900, 0.72);
        setPaymentScreenshotUrl(compressed);
        setErrorMessage('');
      } catch (err) {
        console.warn('Compression fallback to base64 reader:', err);
        const reader = new FileReader();
        reader.onloadend = () => {
          setPaymentScreenshotUrl(reader.result as string);
        };
        reader.readAsDataURL(file);
      }
    }
  };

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
    if (avatarUrl) {
      setCropperSrc(avatarUrl);
      setCropperShape('circle');
      setCropperTarget('avatar');
      setCropperTitle('प्रोफाइल DP पुनः एडजस्ट / क्रॉप करें');
    }
  };

  const handleReopenQrCropper = () => {
    if (personalQrUrl) {
      setCropperSrc(personalQrUrl);
      setCropperShape('square');
      setCropperTarget('personalQr');
      setCropperTitle('पर्सनल QR कोड पुनः एडजस्ट / क्रॉप करें');
    }
  };

  const handleCropperComplete = (croppedBase64: string) => {
    if (cropperTarget === 'avatar') {
      setAvatarUrl(croppedBase64);
    } else if (cropperTarget === 'personalQr') {
      setPersonalQrUrl(croppedBase64);
    }
    setCropperSrc(null);
    setErrorMessage('');
  };

  const validateStep1 = () => {
    if (!fullName.trim()) {
      setErrorMessage('कृपया अपना पूरा नाम दर्ज करें (Full Name)');
      return false;
    }
    const cleanUsername = normalizeUsername(username);
    if (cleanUsername.length < 3 || cleanUsername.length > 20) {
      setErrorMessage('कृपया 3 से 20 अक्षरों का यूनिक @यूज़रनेम चुनें (केवल a-z, 0-9, _)');
      return false;
    }
    if (!StorageService.isUsernameAvailableLocal(cleanUsername)) {
      setErrorMessage(`⚠️ यूज़रनेम @${cleanUsername} पहले से किसी अन्य सदस्य के पास है! कृपया दूसरा चुनें।`);
      return false;
    }
    if (!mobile.trim() || mobile.trim().length < 10) {
      setErrorMessage('कृपया मान्य 10 अंकों का मोबाइल नंबर दर्ज करें');
      return false;
    }
    if (!email.trim() || !email.includes('@')) {
      setErrorMessage('कृपया मान्य ईमेल आईडी दर्ज करें');
      return false;
    }
    if (!city.trim()) {
      setErrorMessage('कृपया अपने शहर / जिले का नाम दर्ज करें');
      return false;
    }
    if (!accountPassword.trim() || accountPassword.trim().length < 4) {
      setErrorMessage('आईडी की वास्तविक सुरक्षा के लिए कम से कम 4 अक्षरों का खाता पासवर्ड बनाएं');
      return false;
    }
    if (!securityAnswer.trim()) {
      setErrorMessage('पासवर्ड रिकवरी के लिए सुरक्षा उत्तर (पसंदीदा शहर / स्कूल) दर्ज करें');
      return false;
    }

    // Pre-check duplicate in local storage
    const local = StorageService.getMembers();
    if (local.some((m) => m.mobile.trim() === mobile.trim())) {
      setErrorMessage(`⚠️ यह मोबाइल नंबर (${mobile}) पहले से पंजीकृत है! कृपया लॉगिन करें।`);
      return false;
    }
    if (local.some((m) => m.email.trim().toLowerCase() === email.trim().toLowerCase())) {
      setErrorMessage(`⚠️ यह ईमेल आईडी (${email}) पहले से पंजीकृत है! कृपया दूसरा ईमेल दर्ज करें।`);
      return false;
    }

    setErrorMessage('');
    return true;
  };

  const validateStep2 = async () => {
    const clean = sponsorId.trim().toUpperCase();
    if (!clean || clean.length < 4) {
      setErrorMessage('कृपया मान्य स्पॉन्सर 🆔 दर्ज करें या नीचे "कंपनी डायरेक्ट" विकल्प चुनें');
      return false;
    }

    if (clean === 'ACC249SWISADMIN01' || clean === 'ACC249SWISADMIN') {
      setErrorMessage('');
      return true;
    }

    const members = StorageService.getMembers();
    let found = members.find(m => m.accId.toUpperCase() === clean);
    if (!found) {
      try {
        const cloudMembers = await FirestoreService.getMembers();
        if (cloudMembers.length > 0) {
          const merged = StorageService.mergeMembersWithCloud(cloudMembers, true);
          found = merged.find(m => m.accId.toUpperCase() === clean);
        }
      } catch {
        // ignore
      }
    }
    if (!found) {
      setSponsorVerified(false);
      setErrorMessage(`❌ अमान्य स्पॉन्सर 🆔! "${clean}" सिस्टम में मौजूद नहीं है। गलत या मनगढ़ंत स्पॉन्सर अस्वीकृत है। कृपया सही स्पॉन्सर 🆔 दर्ज करें या "कंपनी डायरेक्ट" चुनें।`);
      return false;
    }

    setSponsorName(found.fullName);
    setSponsorVerified(true);
    setErrorMessage('');
    return true;
  };

  const validateStep3 = () => {
    // Validate payout account address
    if (payoutMethod === 'UPI' || payoutMethod === 'BOTH') {
      if (payoutUpiId.trim() && !payoutUpiId.includes('@')) {
        setErrorMessage('कृपया मान्य UPI ID दर्ज करें (उदा. mobile@paytm या name@oksbi)');
        return false;
      }
    }
    if (payoutMethod === 'BANK') {
      if (!payoutAccountNumber.trim() || payoutAccountNumber.trim().length < 6) {
        setErrorMessage('कृपया बैंक खाता संख्या (Account Number) दर्ज करें');
        return false;
      }
    }
    setErrorMessage('');
    return true;
  };

  const validateStep4 = () => {
    if (!utrNumber.trim() || utrNumber.trim().length < 6) {
      setErrorMessage('कृपया 12 अंकों का UPI UTR / Transaction ID दर्ज करें');
      return false;
    }
    const isVerifiedRazorpay =
      Boolean(razorpayVerifiedPaymentId) && utrNumber.trim() === razorpayVerifiedPaymentId;
    if (!isVerifiedRazorpay && !paymentScreenshotUrl) {
      setErrorMessage('⚠️ भुगतान का स्क्रीनशॉट रसीद (Payment Screenshot) अपलोड करना अनिवार्य है! इसके बिना एडमिन सत्यापन नहीं हो सकता।');
      return false;
    }
    setErrorMessage('');
    return true;
  };

  const handleRazorpayCheckout = async () => {
    if (isProcessingRazorpay) return;
    setErrorMessage('');
    if (getCachedBackendAvailability() === false) {
      setErrorMessage('ऑनलाइन भुगतान गेटवे अभी उपलब्ध नहीं है। कृपया नीचे UPI QR का उपयोग करें।');
      return;
    }
    setIsProcessingRazorpay(true);

    try {
      const fee = siteConfig.activationFee || 249;
      const orderResp = await fetch(apiUrl('/api/payments/create-order'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ amount: fee, receipt: `acc_${Date.now()}` }),
      });
      if (orderResp.status === 404 || !isJsonResponse(orderResp)) {
        setErrorMessage('ऑनलाइन भुगतान गेटवे अभी उपलब्ध नहीं है। कृपया नीचे UPI QR का उपयोग करें।');
        setIsProcessingRazorpay(false);
        return;
      }
      const orderData = await orderResp.json().catch(() => ({}));
      if (!orderResp.ok || !orderData.configured || !orderData.orderId || !orderData.keyId) {
        setErrorMessage(orderData.error || 'ऑनलाइन भुगतान गेटवे अभी उपलब्ध नहीं है। कृपया नीचे UPI QR का उपयोग करें।');
        setIsProcessingRazorpay(false);
        return;
      }

      const loadRazorpayScript = () =>
        new Promise<boolean>((resolve) => {
          if ((window as unknown as { Razorpay?: unknown }).Razorpay) {
            resolve(true);
            return;
          }
          const script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.async = true;
          script.onload = () => resolve(true);
          script.onerror = () => resolve(false);
          document.body.appendChild(script);
        });

      const loaded = await loadRazorpayScript();
      const RazorpayCtor = (window as unknown as { Razorpay?: new (opts: Record<string, unknown>) => { open: () => void } }).Razorpay;
      if (!loaded || !RazorpayCtor) {
        setErrorMessage('Razorpay चेकआउट स्क्रिप्ट लोड नहीं हो सकी। कृपया मैन्युअल UPI QR से भुगतान करें।');
        setIsProcessingRazorpay(false);
        return;
      }

      const rzp = new RazorpayCtor({
        key: orderData.keyId,
        amount: orderData.amount,
        currency: orderData.currency || 'INR',
        name: 'Achievers Club Community',
        description: `ACC Membership Activation (₹${fee})`,
        order_id: orderData.orderId,
        prefill: {
          name: fullName.trim(),
          email: email.trim(),
          contact: mobile.trim(),
        },
        handler: async (response: {
          razorpay_order_id?: string;
          razorpay_payment_id?: string;
          razorpay_signature?: string;
        }) => {
          try {
            const verifyResp = await fetch(apiUrl('/api/payments/verify-signature'), {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify(response),
            });
            const verifyData = isJsonResponse(verifyResp) ? await verifyResp.json().catch(() => ({})) : {};
            if (verifyResp.ok && verifyData.verified && verifyData.paymentId) {
              setRazorpayVerifiedPaymentId(verifyData.paymentId);
              setUtrNumber(verifyData.paymentId);
              setErrorMessage('');
            } else {
              setErrorMessage(verifyData.error || 'Razorpay भुगतान सत्यापन विफल रहा।');
            }
          } catch {
            setErrorMessage('भुगतान सत्यापन के दौरान सर्वर त्रुटि हुई।');
          } finally {
            setIsProcessingRazorpay(false);
          }
        },
        modal: {
          ondismiss: () => setIsProcessingRazorpay(false),
        },
      });
      rzp.open();
    } catch {
      setErrorMessage('Razorpay ऑर्डर शुरू करने में समस्या आई।');
      setIsProcessingRazorpay(false);
    }
  };

  const handleNext = async () => {
    if (step === 1 && !validateStep1()) return;
    if (step === 2 && !(await validateStep2())) return;
    if (step === 3 && !validateStep3()) return;
    setErrorMessage('');
    setStep(step + 1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep4()) return;

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      // Fetch & merge latest Firestore members BEFORE duplicate checks and ACC ID generation
      let existingMembers = StorageService.getMembers();
      try {
        const cloudMembers = await FirestoreService.getMembers();
        if (cloudMembers.length > 0) {
          existingMembers = StorageService.mergeMembersWithCloud(cloudMembers, true);
        }
      } catch {
        // continue with local list if temporarily offline
      }

      const cleanMobile = mobile.trim().slice(0, 24);
      const cleanWhatsapp = (sameAsMobile ? cleanMobile : (whatsapp.trim() || cleanMobile)).slice(0, 24);
      const cleanEmail = email.trim().toLowerCase();
      const cleanUtr = utrNumber.trim();
      const cleanUsername = normalizeUsername(username) || generateUniqueUsername(fullName, existingMembers);

      // 1. High-Security Check: Duplicate Mobile, Email, UTR & Username in Firestore and Local
      const dupCheck = await FirestoreService.checkDuplicate(cleanMobile, cleanEmail, cleanUtr, cleanUsername);
      if (dupCheck.isDuplicate) {
        setErrorMessage(dupCheck.reason || 'यह विवरण पहले से पंजीकृत है!');
        setIsSubmitting(false);
        return;
      }

      if (existingMembers.some((m) => normalizeUsername(m.usernameLower || m.username || '') === cleanUsername)) {
        setErrorMessage(`⚠️ यूज़रनेम @${cleanUsername} पहले से किसी सदस्य के पास है! कृपया दूसरा चुनें।`);
        setIsSubmitting(false);
        return;
      }
      if (existingMembers.some((m) => (m.mobile || '').trim() === cleanMobile)) {
        setErrorMessage(`⚠️ यह मोबाइल नंबर (${cleanMobile}) पहले से पंजीकृत है! कृपया लॉगिन करें।`);
        setIsSubmitting(false);
        return;
      }
      if (existingMembers.some((m) => (m.email || '').trim().toLowerCase() === cleanEmail.toLowerCase())) {
        setErrorMessage(`⚠️ यह ईमेल (${cleanEmail}) पहले से पंजीकृत है!`);
        setIsSubmitting(false);
        return;
      }
      if (existingMembers.some((m) => (m.utrNumber || '').trim() === cleanUtr)) {
        setErrorMessage(`⚠️ यह 12-अंकों का UPI UTR (${cleanUtr}) पहले से उपयोग किया जा चुका है!`);
        setIsSubmitting(false);
        return;
      }

      // 2. Generate Strictly Unique ASCII ACC ID across Cloud + Local
      const initialAccId = generateAccId(fullName, plan, existingMembers);
      const newAccId = await FirestoreService.findAvailableAccId(initialAccId, (takenIds) =>
        generateAccId(fullName, plan, [
          ...existingMembers,
          ...takenIds.map((id) => ({ accId: id } as Member)),
        ])
      );
      const authLink = await ensureMemberFirebaseAuth(newAccId, accountPassword.trim() || cleanMobile);

      const newMember: Member = {
        id: `mem-${Date.now()}`,
        accId: newAccId,
        ...(authLink.uid ? { ownerUid: authLink.uid } : {}),
        username: cleanUsername,
        usernameLower: cleanUsername,
        fullName: fullName.trim(),
        mobile: cleanMobile,
        whatsapp: cleanWhatsapp,
        telegram: telegram.trim() || undefined,
        email: cleanEmail,
        qualification,
        state,
        city: city.trim(),
        pincode: pincode.trim(),
        address: address.trim(),
        plan,
        sponsorName: sponsorName.trim() || 'Achievers Core Team',
        sponsorId: sponsorId.trim() || 'ACC249SWISRK01',
        activationCharge: 249,
        utrNumber: cleanUtr,
        paymentScreenshotUrl: paymentScreenshotUrl,
        paymentDate: new Date().toISOString().split('T')[0],
        status: 'pending', // Pending until admin verifies ₹249 & screenshot
        isActive: true,
        role: 'member',
        walletBalance: 0,
        totalEarnings: 0,
        swisEarnings: 0,
        twisEarnings: 0,
        rechargesCount: 0,
        referralsCount: 0,
        createdAt: new Date().toISOString(),
        avatarUrl: avatarUrl || undefined,
        profileLink: profileLink.trim() || undefined,
        personalQrUrl: personalQrUrl || undefined,
        password: accountPassword.trim() ? await hashPassword(accountPassword.trim()) : '',
        securityQuestion: 'आपकी पहली स्कूल या पसंदीदा शहर क्या है?',
        securityAnswer: securityAnswer.trim().toLowerCase(),
        realAppLinkApproved: false,
        privacySettings: {
          showProfilePic: false,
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
        payoutDetails: {
          holderRelation: payoutHolderRelation,
          holderName: payoutHolderName.trim() || fullName.trim(),
          payoutMethod: payoutMethod,
          upiId: payoutUpiId.trim() || undefined,
          bankName: payoutBankName.trim() || undefined,
          accountNumber: payoutAccountNumber.trim() || undefined,
          ifsc: payoutIfsc.trim().toUpperCase() || undefined,
          updatedAt: new Date().toISOString(),
        },
        originalFormData: {
          submittedAt: new Date().toISOString(),
          fullName: fullName.trim(),
          mobile: cleanMobile,
          email: cleanEmail,
          qualification,
          address: address.trim(),
          city: city.trim(),
          state,
          pincode: pincode.trim(),
          plan,
          sponsorId: sponsorId.trim() || 'ACC249SWISRK01',
          sponsorName: sponsorName.trim() || 'Achievers Core Team',
          utrNumber: cleanUtr,
          paymentDate: new Date().toISOString().split('T')[0],
          // Keep canonical screenshot only on member.paymentScreenshotUrl to avoid doubling payload
          paymentScreenshotUrl: '',
          activationCharge: 249,
        },
      };

      // 3. Save new member to local cache & Firestore with explicit confirmation
      const saveRes = await StorageService.addMemberWithCloudStatus(newMember);
      StorageService.setCurrentUser(saveRes.member, true);
      setCloudSyncStatus(saveRes.cloudSaved ? 'synced' : 'queued');
      setCloudSyncError(saveRes.cloudError || '');
      setCreatedMember(saveRes.member);
      setIsSubmitting(false);

      try {
        confetti({
          particleCount: 100,
          spread: 70,
          origin: { y: 0.6 },
        });
      } catch {
        // confetti fallback
      }
    } catch (error) {
      console.error('Registration submission error:', error);
      setErrorMessage('पंजीकरण सबमिट करने में समस्या आई। कृपया पुनः प्रयास करें।');
      setIsSubmitting(false);
    }
  };

  // Free Gaming User Instant Registration (₹0 Free • Instant Active GMACC ID)
  const handleFreeGamingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateStep1()) return;

    setIsSubmitting(true);
    setErrorMessage('');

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
        // continue with local list if offline
      }

      const cleanMobile = mobile.trim().slice(0, 24);
      const cleanWhatsapp = (sameAsMobile ? cleanMobile : (whatsapp.trim() || cleanMobile)).slice(0, 24);
      const cleanEmail = email.trim().toLowerCase();
      const cleanUsername = normalizeUsername(username) || generateUniqueUsername(fullName, existingMembers);

      const dupCheck = await FirestoreService.checkDuplicate(cleanMobile, cleanEmail, '', cleanUsername);
      if (dupCheck.isDuplicate) {
        setErrorMessage(dupCheck.reason || 'यह मोबाइल, ईमेल या यूज़रनेम पहले से पंजीकृत है!');
        setIsSubmitting(false);
        return;
      }

      if (existingMembers.some((m) => normalizeUsername(m.usernameLower || m.username || '') === cleanUsername)) {
        setErrorMessage(`⚠️ यूज़रनेम @${cleanUsername} पहले से उपयोग में है! कृपया दूसरा चुनें।`);
        setIsSubmitting(false);
        return;
      }
      if (existingMembers.some((m) => (m.mobile || '').trim() === cleanMobile)) {
        setErrorMessage(`⚠️ यह मोबाइल नंबर (${cleanMobile}) पहले से पंजीकृत है! कृपया लॉगिन करें।`);
        setIsSubmitting(false);
        return;
      }
      if (existingMembers.some((m) => (m.email || '').trim().toLowerCase() === cleanEmail.toLowerCase())) {
        setErrorMessage(`⚠️ यह ईमेल (${cleanEmail}) पहले से पंजीकृत है!`);
        setIsSubmitting(false);
        return;
      }

      const initialAccId = generateAccId(fullName, 'GAMING', existingMembers);
      const newAccId = await FirestoreService.findAvailableAccId(initialAccId, (takenIds) =>
        generateAccId(fullName, 'GAMING', [
          ...existingMembers,
          ...takenIds.map((id) => ({ accId: id } as Member)),
        ])
      );
      const authLink = await ensureMemberFirebaseAuth(newAccId, accountPassword.trim() || cleanMobile);
      const todayDate = new Date().toISOString().split('T')[0];
      const nowIso = new Date().toISOString();

      const newGamingMember: Member = {
        id: `mem-${Date.now()}`,
        accId: newAccId,
        ...(authLink.uid ? { ownerUid: authLink.uid } : {}),
        username: cleanUsername,
        usernameLower: cleanUsername,
        fullName: fullName.trim(),
        mobile: cleanMobile,
        whatsapp: cleanWhatsapp,
        telegram: telegram.trim() || undefined,
        email: cleanEmail,
        qualification: qualification || 'Gaming Player',
        state: state.trim() || 'India',
        city: city.trim(),
        pincode: pincode.trim(),
        address: address.trim(),
        plan: 'GAMING',
        sponsorName: 'ACC Gaming Club (FREE)',
        sponsorId: '',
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
        avatarUrl: avatarUrl || undefined,
        profileLink: profileLink.trim() || undefined,
        password: accountPassword.trim() ? await hashPassword(accountPassword.trim()) : '',
        securityQuestion: 'आपकी पहली स्कूल या पसंदीदा शहर क्या है?',
        securityAnswer: securityAnswer.trim().toLowerCase(),
        realAppLinkApproved: false,
        privacySettings: {
          showProfilePic: false,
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
          fullName: fullName.trim(),
          mobile: cleanMobile,
          email: cleanEmail,
          qualification: qualification || 'Gaming Player',
          address: address.trim(),
          city: city.trim(),
          state: state.trim() || 'India',
          pincode: pincode.trim(),
          plan: 'GAMING',
          sponsorId: '',
          sponsorName: 'ACC Gaming Club (FREE)',
          utrNumber: '',
          paymentDate: todayDate,
          paymentScreenshotUrl: '',
          activationCharge: 0,
        },
      };

      const saveRes = await StorageService.addMemberWithCloudStatus(newGamingMember);
      ClubService.cacheProfile(ClubService.buildDefaultProfile(saveRes.member));
      ClubService.getOrCreatePlayerProfile(saveRes.member).catch((clubErr) => {
        console.warn('Free Gaming PlayerProfile init warning:', clubErr);
      });
      StorageService.setCurrentUser(saveRes.member, true);
      setCloudSyncStatus(saveRes.cloudSaved ? 'synced' : 'queued');
      setCloudSyncError(saveRes.cloudError || '');
      setCreatedMember(saveRes.member);
      setIsSubmitting(false);
    } catch (error) {
      console.error('Free gaming registration error:', error);
      setErrorMessage('फ्री गेमिंग अकाउंट बनाने में समस्या आई। कृपया पुनः प्रयास करें।');
      setIsSubmitting(false);
    }
  };

  const handleRetryCloudSync = async () => {
    if (!createdMember || isRetryingCloudSync) return;
    setIsRetryingCloudSync(true);
    setCloudSyncError('');
    try {
      FirestoreService.clearQuotaPauseForRetry();
      const res = await FirestoreService.saveMemberDetailed(createdMember);
      if (res.ok) {
        setCloudSyncStatus('synced');
        setCloudSyncError('');
      } else {
        const flushRes = await FirestoreService.flushPendingSyncQueue();
        if (flushRes.flushed > 0 && flushRes.remaining === 0) {
          setCloudSyncStatus('synced');
          setCloudSyncError('');
        } else if (res.reason) {
          setCloudSyncError(res.reason);
        }
      }
    } finally {
      setIsRetryingCloudSync(false);
    }
  };

  const handleCopyId = () => {
    if (createdMember) {
      navigator.clipboard.writeText(createdMember.accId);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    }
  };

  // SUCCESS SCREEN
  if (createdMember) {
    return (
      <div className="max-w-2xl mx-auto space-y-6 text-center py-4 animate-fadeIn">
        {/* Animated Rainbow Halo Ring with 3D ACC INDIA Emblem */}
        <div className="relative inline-block mx-auto">
          <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-full rainbow-halo-ring p-1 flex items-center justify-center shadow-lg mx-auto">
            <div className="w-full h-full rounded-full bg-gradient-to-b from-slate-900 via-[#0a1a3e] to-[#040e24] p-1.5 flex items-center justify-center overflow-hidden border border-white/20">
              <AccLogo size="custom" className="w-full h-full drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)]" />
            </div>
          </div>
          <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-gradient-to-r from-orange-500 via-white to-emerald-600 text-slate-950 font-black text-[9px] px-2 py-0.5 rounded-full shadow-md border border-white whitespace-nowrap flex items-center gap-1">
            <span>🇮🇳</span> ACC INDIA
          </div>
        </div>

        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-800 uppercase tracking-widest bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            रजिस्ट्रेशन सफलतापूर्वक पूर्ण हुआ!
          </span>
          <h2 className="text-2xl font-black font-display text-slate-900 mt-2">
            Welcome to Achievers Club Community 🔥
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            बधाई हो <strong className="text-[#2874f0]">{createdMember.fullName}</strong>! आपकी 🆔 सक्रिय हो चुकी है।
          </p>
        </div>

        {/* Highlighted Unique ACC ID Card */}
        <div className="bg-white border-2 border-[#2874f0] rounded-xl p-5 text-left shadow-lg relative">
          <div className="flex items-center justify-between border-b border-gray-100 pb-3 mb-3">
            <div>
              <span className="text-[10px] text-[#2874f0] font-bold uppercase tracking-wider block">
                आपकी आधिकारिक यूनिक ACC 🆔
              </span>
              <span className="font-mono-acc font-black text-2xl text-[#2874f0] tracking-wider">
                {createdMember.accId}
              </span>
            </div>
            <button
              onClick={handleCopyId}
              className="flex items-center gap-1 text-xs bg-[#2874f0] hover:bg-[#1258c7] text-white font-bold px-3 py-1.5 rounded-sm transition shadow-sm"
            >
              {copiedId ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedId ? 'कॉपी हो गया' : 'Copy ID'}</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
            <div className="bg-slate-50 p-2.5 rounded border border-gray-200">
              <span className="text-slate-500 text-[10px] block">सिस्टम प्लान</span>
              <span className="font-bold text-slate-900">
                {createdMember.plan === 'GAMING'
                  ? '🎮 फ्री गेमिंग (GAMING)'
                  : createdMember.plan === 'SWIS'
                  ? 'SWIS (3.30% रिचार्ज)'
                  : 'TWIS (₹150 रेफर)'}
              </span>
            </div>
            <div className="bg-slate-50 p-2.5 rounded border border-gray-200">
              <span className="text-slate-500 text-[10px] block">सक्रियता शुल्क</span>
              <span className="font-bold text-emerald-700">
                {createdMember.plan === 'GAMING' ? '₹0 FREE (तुरंत सक्रिय ✓)' : '₹249 PAID'}
              </span>
            </div>
            <div className="bg-slate-50 p-2.5 rounded border border-gray-200">
              <span className="text-slate-500 text-[10px] block">
                {createdMember.plan === 'GAMING' ? 'क्लब & गेम्स एक्सेस' : 'Real App Link स्थिति'}
              </span>
              <span className={`font-bold ${createdMember.plan === 'GAMING' ? 'text-violet-700' : 'text-amber-700'}`}>
                {createdMember.plan === 'GAMING' ? 'UNLOCKED ✓ (LVL 1 · 0 Coins)' : 'वेरिफिकेशन के बाद'}
              </span>
            </div>
            {createdMember.payoutDetails && (
              <div className="bg-slate-50 p-2.5 rounded border border-gray-200 col-span-2 sm:col-span-3">
                <span className="text-slate-500 text-[10px] block">पंजीकृत पेआउट खाता (Daily Payout Address):</span>
                <span className="font-bold text-slate-800 text-xs">
                  {createdMember.payoutDetails.holderRelation === 'Father'
                    ? '👨 पिताजी का खाता: '
                    : createdMember.payoutDetails.holderRelation === 'Mother'
                    ? '👩 माताजी का खाता: '
                    : createdMember.payoutDetails.holderRelation === 'Guardian'
                    ? '🛡️ अभिभावक का खाता: '
                    : '👦 खुद का खाता: '}
                  {createdMember.payoutDetails.holderName} · {createdMember.payoutDetails.upiId || createdMember.payoutDetails.accountNumber || 'UPI / Bank पंजीकृत'}
                </span>
              </div>
            )}
          </div>

          {cloudSyncStatus === 'synced' ? (
            <div className="mt-3 p-3 bg-emerald-50 rounded-lg border border-emerald-200 text-xs text-emerald-900 space-y-1">
              <p className="flex items-center gap-1.5 font-bold text-emerald-800">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>✓ आपका रिकॉर्ड Admin Panel व क्लाउड डेटाबेस में लाइव पहुंच गया है!</span>
              </p>
              <p className="text-emerald-700">
                {createdMember.plan === 'GAMING'
                  ? 'आपका फ्री गेमिंग अकाउंट तुरंत सक्रिय हो गया है! अब आप बिना किसी शुल्क के पार्टी क्लब, लाइव वॉइस रूम और मल्टीप्लेयर गेम्स खेल सकते हैं।'
                  : 'वेरीफिकेशन के बाद आपके डैशबोर्ड में डिफ़ॉल्ट रूप से आपका पर्सनल रेफरल लिंक रहेगा और एडमिन आपका कस्टम Real App Link सीधे शेयर करेंगे।'}
              </p>
            </div>
          ) : (
            <div className="mt-3 p-3 bg-amber-50 rounded-lg border border-amber-300 text-xs text-amber-900 space-y-2">
              <p className="font-bold">
                ⏳ आपका फॉर्म लोकल डिवाइस में सुरक्षित सेव है — Admin क्लाउड सर्वर पर भेजना बाकी है!
              </p>
              {cloudSyncError && (
                <p className="text-[11px] text-red-700 bg-white/80 p-2 rounded border border-red-200 font-mono">
                  कारण: {cloudSyncError}
                </p>
              )}
              <button
                type="button"
                onClick={handleRetryCloudSync}
                disabled={isRetryingCloudSync}
                className="px-3.5 py-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-black rounded-lg text-xs shadow-xs transition cursor-pointer disabled:opacity-60"
              >
                {isRetryingCloudSync ? 'क्लाउड पर भेजा जा रहा है...' : '🔄 Admin Server पर अभी सिंक करें'}
              </button>
            </div>
          )}
        </div>

        {/* Next Actions */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2 flex-wrap">
          {createdMember.plan === 'GAMING' && (
            <button
              type="button"
              onClick={() => (onGoToClub ? onGoToClub(createdMember) : onSuccess(createdMember))}
              className="w-full sm:w-auto px-7 py-3.5 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 text-white font-black rounded-xl shadow-lg active:translate-y-0.5 flex items-center justify-center gap-2.5 transition cursor-pointer"
            >
              <Gamepad2 className="w-5 h-5 text-yellow-300" />
              <span>🎮 पार्टी क्लब, वॉइस रूम & गेम्स खोलें</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={() => onSuccess(createdMember)}
            className="w-full sm:w-auto px-7 py-3.5 btn-rainbow-theme btn-rainbow-sheen text-white font-black rounded-xl shadow-[0_8px_24px_rgba(255,0,122,0.35),0_4px_12px_rgba(37,99,235,0.35)] hover:shadow-[0_12px_32px_rgba(255,0,122,0.5),0_6px_16px_rgba(37,99,235,0.45)] active:translate-y-0.5 flex items-center justify-center gap-2.5 transition cursor-pointer border-t border-white/40"
          >
            <LayoutDashboard className="w-4 h-4 drop-shadow" />
            <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">डैशबोर्ड एवं डिजिटल ID कार्ड खोलें</span>
            <ArrowRight className="w-4 h-4 drop-shadow" />
          </button>

          {createdMember.plan !== 'GAMING' && (
            <a
              href={`https://api.whatsapp.com/send?phone=${(siteConfig.whatsappNumber || '+91 8877490845').replace(/[^0-9]/g, '')}&text=Namaste%20Admin%2C%20maine%20Achievers%20Club%20Community%20me%20register%20kiya%20hai.%20Meri%20ACC%20ID%3A%20${encodeURIComponent(createdMember.accId)}%2C%20Name%3A%20${encodeURIComponent(createdMember.fullName)}%2C%20UTR%3A%20${encodeURIComponent(createdMember.utrNumber)}.%20Kripya%20verify%20karke%20Real%20App%20Link%20send%20karein.`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto px-5 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-bold rounded-sm shadow flex items-center justify-center gap-2 transition text-xs"
            >
              <MessageCircle className="w-4 h-4" />
              <span>WhatsApp पर UTR भेजें</span>
            </a>
          )}

          <a
            href={siteConfig.telegramLink || 'https://t.me/NEWUSERHELPLINE'}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full sm:w-auto px-5 py-3 bg-[#229ED9] hover:bg-[#1a85b9] text-white font-bold rounded-sm shadow flex items-center justify-center gap-2 transition text-xs"
          >
            <Send className="w-4 h-4" />
            <span>Telegram हेल्पडेस्क (@NEWUSERHELPLINE)</span>
          </a>
        </div>

        {/* Support Helpdesk Notice */}
        <div className="bg-slate-50 border border-gray-200 rounded-lg p-3 text-xs text-slate-600 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>📧 <strong>Full Support Desk:</strong> <a href={`mailto:${siteConfig.officialEmail || 'newuserhelpline@gmail.com'}`} className="text-[#2874f0] font-bold underline">{siteConfig.officialEmail || 'newuserhelpline@gmail.com'}</a></span>
          <span>✈️ <strong>Telegram:</strong> <a href={siteConfig.telegramLink || 'https://t.me/NEWUSERHELPLINE'} target="_blank" rel="noopener noreferrer" className="text-sky-600 font-bold underline">https://t.me/NEWUSERHELPLINE</a></span>
        </div>
      </div>
    );
  }

  // STEP BY STEP FORM
  return (
    <div className="max-w-2xl mx-auto space-y-6">
      {/* Top Title & Step Indicator Card */}
      <div className="rainbow-glow-card bg-white overflow-hidden rounded-2xl p-5 sm:p-6 shadow-[0_10px_35px_-5px_rgba(0,0,0,0.1)] border border-slate-200 text-center">
        <div className="h-1.5 -mx-5 sm:-mx-6 -mt-5 sm:-mt-6 mb-4 bg-gradient-to-r from-[#2874f0] via-indigo-500 to-amber-500" />
        {/* Animated Rainbow Halo Ring with 3D ACC INDIA Emblem */}
        <div className="relative inline-block mx-auto mb-3">
          <div className="w-20 h-20 sm:w-24 sm:h-24 rounded-full rainbow-halo-ring p-1 flex items-center justify-center shadow-lg mx-auto">
            <div className="w-full h-full rounded-full bg-gradient-to-b from-slate-900 via-[#0a1a3e] to-[#040e24] p-1.5 flex items-center justify-center overflow-hidden border border-white/20">
              <AccLogo size="custom" className="w-full h-full drop-shadow-[0_4px_12px_rgba(0,0,0,0.6)]" />
            </div>
          </div>
          <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-gradient-to-r from-orange-500 via-white to-emerald-600 text-slate-950 font-black text-[9px] px-2 py-0.5 rounded-full shadow-md border border-white whitespace-nowrap flex items-center gap-1">
            <span>🇮🇳</span> ACC INDIA
          </div>
        </div>

        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-violet-50 border border-violet-200/70 text-violet-700 font-black text-[10px] uppercase tracking-wider mb-1 shadow-xs">
            <ShieldCheck className="w-3 h-3 text-violet-600" />
            <span>ACC GAMING INDIA · Official Gaming Portal</span>
          </span>
          <h2 className="text-xl sm:text-2xl font-black font-display text-slate-900 tracking-tight">
            {regMode === 'free_gaming'
              ? '🎮 ACC GAMING INDIA फ्री रजिस्ट्रेशन (₹0 FREE)'
              : '💼 SWIS / TWIS अर्निंग मेंबरशिप (accindia.github.io)'}
          </h2>
          <p className="text-xs text-slate-500 mt-1 max-w-md mx-auto">
            {regMode === 'free_gaming'
              ? 'केवल गेमिंग यूज़र के लिए फ्री 🆔 — 0 Coins से शुरुआत और रोज़ Weekly Rewards जीतें'
              : 'SWIS (3.30% कमीशन) व TWIS (₹150 रेफरल) ज्वाइन करने के लिए कृपया असली प्लेटफॉर्म accindia.github.io पर जाएं'}
          </p>
        </div>

        {/* Gaming Primary + SWIS/TWIS Real Platform Redirect Notice */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mt-4 text-left">
          <button
            type="button"
            onClick={() => {
              setRegMode('free_gaming');
              setErrorMessage('');
            }}
            className={`p-3 rounded-xl border-2 transition cursor-pointer flex items-start gap-3 ${
              regMode === 'free_gaming'
                ? 'bg-gradient-to-br from-violet-50 to-fuchsia-50 border-violet-600 shadow-sm'
                : 'bg-slate-50 border-slate-200 hover:border-violet-300'
            }`}
          >
            <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
              regMode === 'free_gaming' ? 'bg-violet-600 text-white' : 'bg-violet-100 text-violet-700'
            }`}>
              <Gamepad2 className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1 flex-wrap">
                <span className="text-xs font-black text-slate-900">🎮 फ्री गेमिंग अकाउंट</span>
                <span className="text-[10px] font-black px-2 py-0.5 rounded bg-emerald-600 text-white">
                  ₹0 FREE
                </span>
              </div>
              <p className="text-[11px] text-slate-600 mt-0.5 leading-snug">
                सिर्फ गेमिंग यूज़र के लिए — लाइव वॉइस रूम, Who&apos;s the Spy, Ludo, Bingo व डेली Weekly Rewards!
              </p>
            </div>
          </button>

          <a
            href="https://accindia.github.io"
            target="_blank"
            rel="noopener noreferrer"
            className="p-3 rounded-xl border-2 border-amber-300 bg-gradient-to-br from-amber-50 to-orange-50 hover:from-amber-100 hover:to-orange-100 transition flex items-start gap-3 shadow-xs"
          >
            <div className="w-9 h-9 rounded-lg bg-gradient-to-b from-amber-500 to-orange-600 text-white flex items-center justify-center shrink-0">
              <ExternalLink className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1 flex-wrap">
                <span className="text-xs font-black text-slate-900">💼 SWIS / TWIS ज्वाइन करें</span>
                <span className="text-[10px] font-black px-2 py-0.5 rounded bg-slate-900 text-amber-300">
                  असली प्लेटफॉर्म ↗
                </span>
              </div>
              <p className="text-[11px] text-slate-700 mt-0.5 leading-snug">
                SWIS या TWIS में शामिल होने के लिए असली प्लेटफॉर्म <strong className="text-blue-700 underline">accindia.github.io</strong> पर जाएं।
              </p>
            </div>
          </a>
        </div>

        {/* Step Indicator - Shown for Paid 4-Step Flow; Instant 1-Step Banner for Free Gaming */}
        {regMode === 'paid_member' ? (
          <div className="flex items-center justify-start sm:justify-center gap-1.5 sm:gap-2 mt-4 overflow-x-auto no-scrollbar pb-1">
            {[1, 2, 3, 4].map((s) => (
              <div
                key={s}
                className={`flex items-center gap-1.5 text-[11px] sm:text-xs font-bold px-3 py-1.5 rounded-xl transition-all shrink-0 ${
                  step === s
                    ? 'btn-rainbow-theme text-white shadow-md font-black'
                    : step > s
                    ? 'bg-emerald-50 text-emerald-800 border border-emerald-300 font-bold'
                    : 'bg-slate-100 text-slate-500 border border-slate-200'
                }`}
              >
                <span className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] ${step === s ? 'bg-white/30 text-white' : step > s ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'}`}>
                  {step > s ? '✓' : s}
                </span>
                <span className="sm:hidden">{s === 1 ? 'विवरण' : s === 2 ? 'सिस्टम' : s === 3 ? 'पेआउट' : 'पेमेंट'}</span>
                <span className="hidden sm:inline">{s === 1 ? 'व्यक्तिगत जानकारी' : s === 2 ? 'सिस्टम व स्पॉन्सर' : s === 3 ? 'पेआउट खाता (UPI / Bank)' : '₹249 भुगतान एवं UTR'}</span>
              </div>
            ))}
          </div>
        ) : (
          <div className="mt-4 bg-gradient-to-r from-emerald-50 via-violet-50 to-fuchsia-50 border border-emerald-200 rounded-xl p-3 flex flex-wrap items-center justify-center gap-3 text-xs text-slate-800">
            <span className="inline-flex items-center gap-1 font-bold text-emerald-800">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> ₹0 जॉइनिंग फीस
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-violet-800">
              <Radio className="w-3.5 h-3.5 text-violet-600" /> लाइव वॉइस रूम & पार्टी
            </span>
            <span className="inline-flex items-center gap-1 font-bold text-amber-800">
              <Coins className="w-3.5 h-3.5 text-amber-600" /> 0 Coins स्टार्ट + डेली Weekly Rewards
            </span>
          </div>
        )}
      </div>

      {errorMessage && (
        <div className="mb-4 p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-sm flex items-center gap-2 animate-shake">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
          <span>{errorMessage}</span>
        </div>
      )}

      {regMode === 'free_gaming' ? (
        <form onSubmit={handleFreeGamingSubmit} className="space-y-4 animate-fadeIn">
          {/* Profile Photo for Gaming Avatar */}
          <div className="bg-slate-50 border border-gray-200 rounded-xl p-4 flex flex-col sm:flex-row items-center gap-4">
            <div className="relative">
              <div className="w-20 h-20 rounded-full bg-slate-200 border-2 border-violet-600 flex items-center justify-center overflow-hidden shadow-xs shrink-0">
                {avatarUrl ? (
                  <img src={avatarUrl} alt="Preview" className="w-full h-full object-cover" />
                ) : (
                  <Gamepad2 className="w-9 h-9 text-violet-500" />
                )}
              </div>
              {avatarUrl && (
                <button
                  type="button"
                  onClick={() => setAvatarUrl('')}
                  className="absolute -top-1 -right-1 bg-red-600 hover:bg-red-700 text-white p-1 rounded-full shadow-xs"
                  title="फोटो हटाएं"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              )}
            </div>

            <div className="text-center sm:text-left flex-1 space-y-1">
              <label className="block text-xs font-bold text-slate-900">
                गेमिंग प्रोफाइल फोटो (Avatar DP) - वैकल्पिक
              </label>
              <p className="text-[11px] text-slate-500">
                पार्टी रूम व मल्टीप्लेयर गेम्स में दिखने वाली अपनी प्रोफाइल फोटो चुनें।
              </p>
              <div className="pt-1 flex flex-wrap gap-2 justify-center sm:justify-start">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-300 hover:border-violet-600 text-violet-700 font-bold text-xs rounded-sm cursor-pointer shadow-xs transition">
                  <Camera className="w-3.5 h-3.5" />
                  <span>{avatarUrl ? 'फोटो बदलें' : '📷 फोटो चुनें (Upload DP)'}</span>
                  <input type="file" accept="image/*" onChange={handleAvatarFileSelected} className="hidden" />
                </label>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={handleReopenAvatarCropper}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs rounded-sm border border-emerald-300 shadow-xs transition"
                  >
                    <Crop className="w-3.5 h-3.5 text-emerald-600" />
                    <span>✂️ DP क्रॉप करें</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                प्लेयर का पूरा नाम (Full Name / Gamer Name) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => {
                    const val = e.target.value;
                    setFullName(val);
                    if (!username && val.trim().length >= 3) {
                      setUsername(generateUniqueUsername(val, StorageService.getMembers()));
                    }
                  }}
                  placeholder="उदा. Rahul Kumar"
                  className="w-full bg-white border border-gray-300 rounded-sm pl-9 pr-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-violet-600 focus:ring-1 focus:ring-violet-600"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                यूनिक @यूज़रनेम (Unique Username) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <span className="absolute left-3 top-2 text-slate-500 font-bold text-sm">@</span>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(normalizeUsername(e.target.value))}
                  placeholder="rahul_kumar99"
                  maxLength={20}
                  className="w-full bg-white border border-gray-300 rounded-sm pl-7 pr-3 py-2 text-sm font-mono-acc text-slate-900 focus:outline-none focus:border-violet-600 focus:ring-1 focus:ring-violet-600"
                  required
                />
              </div>
              {normalizeUsername(username).length >= 3 && (
                <span className={`text-[10.5px] font-bold block mt-0.5 ${
                  StorageService.isUsernameAvailableLocal(username) ? 'text-emerald-700' : 'text-red-600'
                }`}>
                  {StorageService.isUsernameAvailableLocal(username)
                    ? `✓ @${normalizeUsername(username)} उपलब्ध है`
                    : `✗ @${normalizeUsername(username)} पहले से लिया जा चुका है`}
                </span>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                मोबाइल नंबर (Mobile Number) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Phone className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <input
                  type="tel"
                  maxLength={10}
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                  placeholder="10 अंकों का मोबाइल नंबर"
                  className="w-full bg-white border border-gray-300 rounded-sm pl-9 pr-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-violet-600 focus:ring-1 focus:ring-violet-600"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                ईमेल आईडी (E-Mail Address) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  className="w-full bg-white border border-gray-300 rounded-sm pl-9 pr-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-violet-600 focus:ring-1 focus:ring-violet-600"
                  required
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                शहर / जिला (City) <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <MapPin className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="उदा. Indore / Jaipur"
                  className="w-full bg-white border border-gray-300 rounded-sm pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-violet-600"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                राज्य (State)
              </label>
              <input
                type="text"
                value={state}
                onChange={(e) => setState(e.target.value)}
                placeholder="उदा. Madhya Pradesh"
                className="w-full bg-white border border-gray-300 rounded-sm px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-violet-600"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#f1f2f4] p-3.5 rounded-lg border border-gray-200">
            <div>
              <label className="block text-xs font-bold text-slate-900 mb-1">
                खाता पासवर्ड बनाएं <span className="text-red-600 font-bold">* अनिवार्य</span>
              </label>
              <input
                type="password"
                value={accountPassword}
                onChange={(e) => setAccountPassword(e.target.value)}
                placeholder="कम से कम 4 अक्षरों का पासवर्ड"
                className="w-full bg-white border border-gray-300 rounded-sm px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-violet-600"
                required
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-900 mb-1">
                सुरक्षा उत्तर (रिकवरी के लिए शहर / स्कूल) <span className="text-red-600 font-bold">* अनिवार्य</span>
              </label>
              <input
                type="text"
                value={securityAnswer}
                onChange={(e) => setSecurityAnswer(e.target.value)}
                placeholder="उदा. Indore या School Name"
                className="w-full bg-white border border-gray-300 rounded-sm px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-violet-600"
                required
              />
            </div>
          </div>

          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-3 text-xs text-emerald-900 flex items-center justify-between flex-wrap gap-2">
            <span>
              <strong>पंजीकरण शुल्क: ₹0 (100% फ्री)</strong> · कोई UPI पेमेंट या UTR की आवश्यकता नहीं!
            </span>
            <span className="px-2 py-0.5 rounded bg-emerald-600 text-white font-black text-[10px]">
              INSTANT ACTIVE
            </span>
          </div>

          <div className="flex justify-end pt-1">
            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full sm:w-auto px-8 py-3.5 bg-gradient-to-r from-violet-600 via-fuchsia-600 to-indigo-600 hover:brightness-110 text-white font-black rounded-xl shadow-lg active:translate-y-0.5 flex items-center justify-center gap-2.5 transition disabled:opacity-50 cursor-pointer text-sm sm:text-base"
            >
              {isSubmitting ? (
                <span className="flex items-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>फ्री गेमिंग आईडी बन रही है...</span>
                </span>
              ) : (
                <>
                  <Gamepad2 className="w-5 h-5 text-yellow-300" />
                  <span>🎮 फ्री गेमिंग अकाउंट बनाएं (₹0 Free Register)</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </form>
      ) : (
      <form onSubmit={handleSubmit}>
        {/* STEP 1: Personal Details */}
        {step === 1 && (
          <div className="space-y-4 animate-fadeIn">
            {/* Profile Picture Uploader for Digital ID Card */}
            <div className="bg-slate-50 border border-gray-200 rounded-xl p-4 flex flex-col sm:flex-row items-center gap-4">
              <div className="relative">
                <div className="w-20 h-20 rounded-full bg-slate-200 border-2 border-[#2874f0] flex items-center justify-center overflow-hidden shadow-xs shrink-0">
                  {avatarUrl ? (
                    <img src={avatarUrl} alt="Preview" className="w-full h-full object-cover" />
                  ) : (
                    <User className="w-10 h-10 text-slate-400" />
                  )}
                </div>
                {avatarUrl && (
                  <button
                    type="button"
                    onClick={() => setAvatarUrl('')}
                    className="absolute -top-1 -right-1 bg-red-600 hover:bg-red-700 text-white p-1 rounded-full shadow-xs"
                    title="फोटो हटाएं"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                )}
              </div>

              <div className="text-center sm:text-left flex-1 space-y-1">
                <label className="block text-xs font-bold text-slate-900">
                  डिजिटल ID कार्ड हेतु प्रोफाइल फोटो (Passport Photo) - वैकल्पिक
                </label>
                <p className="text-[11px] text-slate-500">
                  अपनी पासपोर्ट या आकर्षक फोटो अपलोड करें। WhatsApp की तरह मनपसंद साइज व फ्रेम में एडजस्ट कर सकते हैं।
                </p>
                <div className="pt-1 flex flex-wrap gap-2 justify-center sm:justify-start">
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-gray-300 hover:border-[#2874f0] text-[#2874f0] font-bold text-xs rounded-sm cursor-pointer shadow-xs transition">
                    <Camera className="w-3.5 h-3.5" />
                    <span>{avatarUrl ? 'फोटो बदलें' : '📷 फोटो चुनें (Upload Photo)'}</span>
                    <input type="file" accept="image/*" onChange={handleAvatarFileSelected} className="hidden" />
                  </label>
                  {avatarUrl && (
                    <button
                      type="button"
                      onClick={handleReopenAvatarCropper}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs rounded-sm border border-emerald-300 shadow-xs transition"
                      title="WhatsApp DP की तरह फोटो को ज़ूम और ड्रैग करके एडजस्ट करें"
                    >
                      <Crop className="w-3.5 h-3.5 text-emerald-600" />
                      <span>✂️ DP क्रॉप / एडजस्ट करें</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  पूरा नाम (Full Name) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <User className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => {
                      const val = e.target.value;
                      setFullName(val);
                      if (!username && val.trim().length >= 3) {
                        setUsername(generateUniqueUsername(val, StorageService.getMembers()));
                      }
                    }}
                    placeholder="उदा. Rahul Kumar / Santosh Patidar"
                    className="w-full bg-white border border-gray-300 rounded-sm pl-9 pr-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#2874f0] focus:ring-1 focus:ring-[#2874f0]"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  यूनिक @यूज़रनेम (Unique Username) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-2 text-slate-500 font-bold text-sm">@</span>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(normalizeUsername(e.target.value))}
                    placeholder="rahul_patidar"
                    maxLength={20}
                    className="w-full bg-white border border-gray-300 rounded-sm pl-7 pr-3 py-2 text-sm font-mono-acc text-slate-900 focus:outline-none focus:border-[#2874f0] focus:ring-1 focus:ring-[#2874f0]"
                    required
                  />
                </div>
                {normalizeUsername(username).length >= 3 && (
                  <span className={`text-[10.5px] font-bold block mt-0.5 ${
                    StorageService.isUsernameAvailableLocal(username) ? 'text-emerald-700' : 'text-red-600'
                  }`}>
                    {StorageService.isUsernameAvailableLocal(username)
                      ? `✓ @${normalizeUsername(username)} उपलब्ध है`
                      : `✗ @${normalizeUsername(username)} पहले से उपयोग में है`}
                  </span>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  मोबाइल नंबर (Mobile Number) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Phone className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                  <input
                    type="tel"
                    maxLength={10}
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value.replace(/\D/g, ''))}
                    placeholder="10 अंकों का मोबाइल नंबर"
                    className="w-full bg-white border border-gray-300 rounded-sm pl-9 pr-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#2874f0] focus:ring-1 focus:ring-[#2874f0]"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  ईमेल आईडी (E-Mail Address) <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="name@gmail.com"
                    className="w-full bg-white border border-gray-300 rounded-sm pl-9 pr-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#2874f0] focus:ring-1 focus:ring-[#2874f0]"
                    required
                  />
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-800">
                  WhatsApp नंबर
                </label>
                <label className="flex items-center gap-1.5 text-xs text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={sameAsMobile}
                    onChange={(e) => setSameAsMobile(e.target.checked)}
                    className="rounded text-[#2874f0] focus:ring-0"
                  />
                  <span>मोबाइल नंबर के समान ही है</span>
                </label>
              </div>
              {!sameAsMobile && (
                <input
                  type="tel"
                  maxLength={10}
                  value={whatsapp}
                  onChange={(e) => setWhatsapp(e.target.value.replace(/\D/g, ''))}
                  placeholder="व्हाट्सएप नंबर दर्ज करें"
                  className="w-full bg-white border border-gray-300 rounded-sm px-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#2874f0]"
                />
              )}
            </div>

            {/* Optional Telegram ID/Link - Not Required */}
            <div className="bg-sky-50/50 border border-sky-100 rounded-lg p-3">
              <div className="flex items-center justify-between mb-1.5 flex-wrap gap-1">
                <label className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                  <Send className="w-3.5 h-3.5 text-sky-500" />
                  <span>टेलीग्राम यूज़रनेम / लिंक (Telegram Username / Link)</span>
                </label>
                <span className="text-[10px] font-semibold text-emerald-800 bg-emerald-100/80 px-2 py-0.5 rounded border border-emerald-300">
                  वैकल्पिक (Optional - भरना अनिवार्य नहीं है)
                </span>
              </div>
              <div className="relative">
                <Send className="w-4 h-4 absolute left-3 top-3 text-sky-400" />
                <input
                  type="text"
                  value={telegram}
                  onChange={(e) => setTelegram(e.target.value)}
                  placeholder="उदा. @username या https://t.me/username (वैकल्पिक)"
                  className="w-full bg-white border border-gray-300 rounded-sm pl-9 pr-3 py-2 text-sm text-slate-900 focus:outline-none focus:border-[#2874f0] focus:ring-1 focus:ring-[#2874f0]"
                />
              </div>
              <p className="text-[11px] text-slate-500 mt-1">
                यदि आपके पास टेलीग्राम अकाउंट है तो आप यहाँ जोड़ सकते हैं। यह भरना अनिवार्य नहीं है, आप इसे खाली भी छोड़ सकते हैं।
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  योग्यता / क्लास (Degree)
                </label>
                <select
                  value={qualification}
                  onChange={(e) => setQualification(e.target.value)}
                  className="w-full bg-white border border-gray-300 rounded-sm px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#2874f0]"
                >
                  <option value="10th / 12th Student">10वीं / 12वीं छात्र</option>
                  <option value="Undergraduate (College)">कॉलेज छात्र (UG)</option>
                  <option value="Graduate">स्नातक (Graduate)</option>
                  <option value="Post Graduate">पोस्ट ग्रेजुएट (PG)</option>
                  <option value="Diploma / ITI">डिप्लोमा / ITI</option>
                  <option value="Job Seeker / Other">अन्य</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  राज्य (State)
                </label>
                <input
                  type="text"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  placeholder="उदा. Madhya Pradesh"
                  className="w-full bg-white border border-gray-300 rounded-sm px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#2874f0]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-800 mb-1">
                  शहर / जिला <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="उदा. Indore / Bhopal"
                  className="w-full bg-white border border-gray-300 rounded-sm px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#2874f0]"
                  required
                />
              </div>
            </div>

            {/* Optional Personal Profile Link & Personal QR */}
            <div className="p-3.5 bg-slate-50 rounded-xl border border-gray-200 space-y-3">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#2874f0]" />
                <span className="text-xs font-bold text-slate-900">
                  ID कार्ड पर पर्सनल लिंक व QR कोड (वैकल्पिक / Optional)
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    पर्सनल प्रोफाइल लिंक (Website / Instagram / Portfolio)
                  </label>
                  <div className="relative">
                    <Globe className="w-3.5 h-3.5 absolute left-3 top-2.5 text-slate-400" />
                    <input
                      type="url"
                      value={profileLink}
                      onChange={(e) => setProfileLink(e.target.value)}
                      placeholder="https://instagram.com/yourname"
                      className="w-full bg-white border border-gray-300 rounded-sm pl-8 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#2874f0]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">
                    पर्सनल QR कोड इमेज (UPI / WhatsApp QR)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="flex-1 min-w-[140px] flex items-center justify-center gap-1.5 px-3 py-2 bg-white border border-gray-300 hover:border-[#2874f0] text-slate-700 font-bold text-xs rounded-sm cursor-pointer shadow-xs transition">
                      <QrCode className="w-3.5 h-3.5 text-[#2874f0]" />
                      <span className="truncate">{personalQrUrl ? 'QR बदलें' : 'QR इमेज चुनें'}</span>
                      <input type="file" accept="image/*" onChange={handlePersonalQrFileSelected} className="hidden" />
                    </label>
                    {personalQrUrl && (
                      <>
                        <button
                          type="button"
                          onClick={handleReopenQrCropper}
                          className="px-2.5 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-bold text-xs rounded-sm border border-emerald-300 transition flex items-center gap-1"
                          title="QR कोड को चौकोर फ्रेम में सही सेट करें"
                        >
                          <Crop className="w-3.5 h-3.5 text-emerald-600" />
                          <span>✂️ क्रॉप करें</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setPersonalQrUrl('')}
                          className="p-2 bg-red-50 hover:bg-red-100 text-red-600 rounded border border-red-200 transition"
                          title="हटाएं"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Password & Security Question */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#f1f2f4] p-3.5 rounded-lg border border-gray-200">
              <div>
                <label className="block text-xs font-bold text-slate-900 mb-1">
                  खाता पासवर्ड बनाएं <span className="text-[#fb641b] font-bold">* अनिवार्य</span>
                </label>
                <input
                  type="password"
                  value={accountPassword}
                  onChange={(e) => setAccountPassword(e.target.value)}
                  placeholder="कम से कम 4 अक्षरों का पासवर्ड"
                  className="w-full bg-white border border-gray-300 rounded-sm px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#2874f0]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-900 mb-1">
                  सुरक्षा उत्तर (रिकवरी के लिए शहर / स्कूल) <span className="text-[#fb641b] font-bold">* अनिवार्य</span>
                </label>
                <input
                  type="text"
                  value={securityAnswer}
                  onChange={(e) => setSecurityAnswer(e.target.value)}
                  placeholder="उदा. Indore या School Name"
                  className="w-full bg-white border border-gray-300 rounded-sm px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#2874f0]"
                  required
                />
              </div>
            </div>

            <div className="flex justify-end pt-3">
              <button
                type="button"
                onClick={handleNext}
                className="px-7 py-3 btn-rainbow-theme btn-rainbow-sheen text-white font-black rounded-xl flex items-center gap-2.5 shadow-[0_4px_16px_rgba(255,0,122,0.35)] hover:shadow-[0_6px_20px_rgba(255,0,122,0.45)] active:translate-y-0.5 transition cursor-pointer border-t border-white/40 text-sm"
              >
                <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">आगे बढ़ें (Choose System)</span>
                <ArrowRight className="w-4 h-4 drop-shadow" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: Plan Selection & Sponsor Details */}
        {step === 2 && (
          <div className="space-y-5 animate-fadeIn">
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-2">
                ACC सिस्टम प्लान चुनें (Select Working Model) <span className="text-red-500">*</span>
              </label>
              
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* SWIS Card */}
                <div
                  onClick={() => setPlan('SWIS')}
                  className={`p-4 rounded-lg border-2 cursor-pointer transition relative ${
                    plan === 'SWIS'
                      ? 'bg-blue-50/50 border-[#2874f0] shadow-sm'
                      : 'bg-white border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-sm text-[#2874f0]">
                      SELF WORK INCOME SYSTEM (SWIS)
                    </span>
                    <span className="text-[10px] font-bold bg-green-100 text-emerald-800 px-2 py-0.5 rounded">
                      3.30% FIXED
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed mb-2">
                    रिचार्ज और बिल पेमेंट सर्विसेज। अपने, परिवार या दोस्तों के रिचार्ज पर हर बार <strong>3.30% निश्चित कमीशन</strong> प्राप्त करें।
                  </p>
                  <div className="text-[11px] text-slate-500 space-y-0.5 border-t border-gray-100 pt-2">
                    <p>✓ Zero platform fee (Google Pay/PhonePe से बेहतर)</p>
                    <p>✓ मोबाइल, DTH, बिजली बिल, फास्टैग, गैस बिल</p>
                    <p>✓ 🆔 कोड फॉर्मेट: <strong>SWACC + Initials + 01 (उदा. SWACCRK01)</strong></p>
                  </div>
                </div>

                {/* TWIS Card */}
                <div
                  onClick={() => setPlan('TWIS')}
                  className={`p-4 rounded-lg border-2 cursor-pointer transition relative ${
                    plan === 'TWIS'
                      ? 'bg-blue-50/50 border-[#2874f0] shadow-sm'
                      : 'bg-white border-gray-200 hover:border-gray-300'
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-bold text-sm text-[#2874f0]">
                      TEAM WORK INCOME SYSTEM (TWIS)
                    </span>
                    <span className="text-[10px] font-bold bg-blue-100 text-[#2874f0] px-2 py-0.5 rounded">
                      ₹150 / REFER
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed mb-2">
                    टीम वर्क की ताकत! हर डायरेक्ट रेफरल पर <strong>₹150 निश्चित इनकम</strong>। टीम से अनलिमिटेड अर्निंग का मौका।
                  </p>
                  <div className="text-[11px] text-slate-500 space-y-0.5 border-t border-gray-100 pt-2">
                    <p>✓ हर सफल रजिस्ट्रेशन पर सीधा ₹150 वॉलेट में</p>
                    <p>✓ पर्सनल मेंटरशिप और सोशल मीडिया ट्रेनिंग</p>
                    <p>✓ 🆔 कोड फॉर्मेट: <strong>TWACC + Initials + 01 (उदा. TWACCRK01)</strong></p>
                  </div>
                </div>
              </div>
            </div>

            {/* Sponsor Verification Section */}
            <div className="bg-[#f1f2f4] border border-gray-200 rounded-lg p-4">
              <div className="flex items-center gap-2 mb-3">
                <ShieldCheck className="w-4 h-4 text-[#2874f0]" />
                <h4 className="text-xs font-bold text-slate-900">
                  स्पॉन्सर विवरण (Sponsor Details Verification)
                </h4>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Sponsor ID <span className="text-red-500">*</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={sponsorId}
                      onChange={(e) => setSponsorId(e.target.value.toUpperCase())}
                      placeholder="उदा. ACC249SWISRK01"
                      className="w-full bg-white border border-gray-300 rounded-sm px-3 py-2 text-xs text-[#2874f0] font-mono-acc font-bold focus:outline-none focus:border-[#2874f0]"
                    />
                    <button
                      type="button"
                      onClick={handleVerifySponsor}
                      className="px-3 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold rounded-sm shrink-0 flex items-center gap-1"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-[#2874f0]" />
                      <span>सत्यापित</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Sponsor Name
                  </label>
                  <div className="flex items-center justify-between bg-white border border-gray-200 rounded-sm px-3 py-2 text-xs">
                    <span className="text-slate-900 font-bold">{sponsorName || 'Rahul Kumar'}</span>
                    {sponsorVerified && (
                      <span className="text-[10px] text-emerald-800 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200 flex items-center gap-1 font-bold">
                        <CheckCircle2 className="w-3 h-3 text-emerald-600" /> सत्यापित
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Company Direct Option if user has no sponsor */}
              <div className="mt-3 pt-2.5 border-t border-slate-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
                <span className="text-[11px] text-slate-600 font-semibold">
                  यदि आपके पास कोई स्पॉन्सर 🆔 नहीं है:
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setSponsorId('ACC249SWISADMIN01');
                    setSponsorName('Achievers Club Official Team');
                    setSponsorVerified(true);
                    setErrorMessage('');
                  }}
                  className="px-3 py-1 bg-white hover:bg-blue-50 text-[#2874f0] border border-[#2874f0]/40 rounded text-xs font-bold flex items-center gap-1 transition cursor-pointer shadow-2xs"
                >
                  <Building2 className="w-3.5 h-3.5 text-[#2874f0]" />
                  <span>कंपनी डायरेक्ट ₹249 चुनें (बिना स्पॉन्सर)</span>
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3">
              <button
                type="button"
                onClick={() => setStep(1)}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-2 transition cursor-pointer border border-slate-200"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>पिछला पृष्ठ</span>
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="px-6 py-3 btn-rainbow-theme btn-rainbow-sheen text-white font-black rounded-xl flex items-center gap-2.5 shadow-[0_4px_16px_rgba(255,0,122,0.35)] hover:shadow-[0_6px_20px_rgba(255,0,122,0.45)] active:translate-y-0.5 transition cursor-pointer border-t border-white/40 text-xs sm:text-sm"
              >
                <Wallet className="w-4 h-4 drop-shadow" />
                <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">पेआउट खाता विवरण पर जाएं (Next)</span>
                <ArrowRight className="w-4 h-4 drop-shadow" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: Payment Address / Bank & UPI Details (Self or Parents) */}
        {step === 3 && (
          <div className="space-y-4 animate-fadeIn">
            {/* Student & Parents Assurance Banner */}
            <div className="bg-gradient-to-r from-blue-50 to-indigo-50 border border-blue-200 rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-2 text-indigo-950 font-bold text-xs sm:text-sm">
                <Wallet className="w-4 h-4 text-[#2874f0]" />
                <span>पेआउट प्राप्ति हेतु बैंक खाता अथवा UPI विवरण (Payment Address)</span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">
                दैनिक <strong>SWIS 3.30% रिचार्ज कमीशन</strong> और <strong>TWIS ₹150 डायरेक्ट रेफरल इनकम</strong> सीधा इसी पते/खाते में भेजी जाएगी।
              </p>
              <div className="bg-white/95 border border-blue-300 rounded-lg p-2.5 flex items-start gap-2.5 text-[11px] text-blue-900 font-medium">
                <span className="text-lg leading-none shrink-0">👨‍👩‍👦</span>
                <div>
                  <strong className="text-indigo-900 block font-bold">माता-पिता का अकाउंट उपयोग करने की विशेष सुविधा:</strong>
                  यदि विद्यार्थी के पास अपना खुद का बैंक खाता या UPI नहीं है, तो वे निसंकोच अपने <strong>माताजी या पिताजी का बैंक खाता या UPI</strong> दर्ज कर सकते हैं। यह 100% मान्य और सुरक्षित है।
                </div>
              </div>
            </div>

            {/* Account Relation Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-800">
                खाता किसके नाम पर है? (Account Holder Relation) <span className="text-red-500">*</span>
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: 'Self', label: '👦 खुद का खाता', sub: 'Self Account' },
                  { id: 'Father', label: '👨 पिताजी का खाता', sub: 'Father Account' },
                  { id: 'Mother', label: '👩 माताजी का खाता', sub: 'Mother Account' },
                  { id: 'Guardian', label: '🛡️ अभिभावक / परिजन', sub: 'Guardian' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setPayoutHolderRelation(item.id as any)}
                    className={`p-2.5 rounded-lg border text-left transition flex flex-col justify-between ${
                      payoutHolderRelation === item.id
                        ? 'bg-blue-50 border-[#2874f0] text-[#2874f0] font-bold shadow-xs'
                        : 'bg-white border-gray-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span className="text-xs font-bold">{item.label}</span>
                    <span className="text-[10px] text-slate-500">{item.sub}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Beneficiary Name */}
            <div>
              <label className="block text-xs font-bold text-slate-800 mb-1">
                खाता धारक का पूरा नाम (Beneficiary Name as per Bank/UPI)
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
                <input
                  type="text"
                  value={payoutHolderName}
                  onChange={(e) => setPayoutHolderName(e.target.value)}
                  placeholder={
                    payoutHolderRelation === 'Father'
                      ? 'पिताजी का नाम (उदा. रमेश कुमार)'
                      : payoutHolderRelation === 'Mother'
                      ? 'माताजी का नाम (उदा. सुनीता देवी)'
                      : 'खाता धारक का नाम (उदा. राहुल कुमार)'
                  }
                  className="w-full bg-white border border-gray-300 rounded-sm pl-9 pr-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#2874f0]"
                />
              </div>
              <span className="text-[11px] text-slate-500 mt-1 block">
                खाली छोड़ने पर आपका पंजीकृत नाम ({fullName || 'विद्यार्थी'}) उपयोग किया जाएगा।
              </span>
            </div>

            {/* Payout Method Selector */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-slate-800">
                पेआउट प्राप्ति का माध्यम चुनें (Preferred Payment Option) <span className="text-red-500">*</span>
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'UPI', label: '📱 UPI ID', sub: 'GPay/PhonePe/Paytm' },
                  { id: 'BANK', label: '🏦 बैंक खाता', sub: 'A/C Number & IFSC' },
                  { id: 'BOTH', label: '⚡ दोनों (Both)', sub: 'UPI व बैंक दोनों' },
                ].map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setPayoutMethod(m.id as any)}
                    className={`p-2.5 rounded-lg border text-center transition ${
                      payoutMethod === m.id
                        ? 'bg-blue-50 border-[#2874f0] text-[#2874f0] font-bold shadow-xs'
                        : 'bg-white border-gray-200 hover:bg-slate-50 text-slate-700'
                    }`}
                  >
                    <span className="text-xs font-bold block">{m.label}</span>
                    <span className="text-[10px] text-slate-500 block mt-0.5">{m.sub}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* UPI ID Details */}
            {(payoutMethod === 'UPI' || payoutMethod === 'BOTH') && (
              <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-3.5 space-y-2">
                <label className="block text-xs font-bold text-emerald-950 flex items-center justify-between">
                  <span>UPI ID / VPA (Google Pay, PhonePe, Paytm, BHIM)</span>
                  <span className="text-[10px] text-emerald-700 bg-white px-2 py-0.5 rounded border border-emerald-200 font-bold">
                    त्वरित पेआउट
                  </span>
                </label>
                <div className="relative">
                  <Smartphone className="w-4 h-4 absolute left-3 top-2.5 text-emerald-600" />
                  <input
                    type="text"
                    value={payoutUpiId}
                    onChange={(e) => setPayoutUpiId(e.target.value.replace(/\s/g, ''))}
                    placeholder="उदा. 9876543210@paytm या name@oksbi"
                    className="w-full bg-white border border-emerald-300 rounded-sm pl-9 pr-3 py-2 text-xs font-mono-acc text-slate-900 font-semibold focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <span className="text-[11px] text-slate-600 block">
                  दैनिक कमीशन सीधे इसी UPI खाते में स्वतः क्रेडिट किया जा सकेगा।
                </span>
              </div>
            )}

            {/* Bank Account Details */}
            {(payoutMethod === 'BANK' || payoutMethod === 'BOTH') && (
              <div className="bg-slate-50 border border-gray-200 rounded-xl p-3.5 space-y-3">
                <label className="block text-xs font-bold text-slate-900 flex items-center gap-1.5">
                  <Building2 className="w-3.5 h-3.5 text-[#2874f0]" />
                  <span>बैंक खाता विवरण (Bank Account Details)</span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      बैंक का नाम (Bank Name)
                    </label>
                    <input
                      type="text"
                      value={payoutBankName}
                      onChange={(e) => setPayoutBankName(e.target.value)}
                      placeholder="उदा. State Bank of India"
                      className="w-full bg-white border border-gray-300 rounded-sm px-3 py-2 text-xs text-slate-900 focus:outline-none focus:border-[#2874f0]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      खाता संख्या (A/C No.)
                    </label>
                    <input
                      type="text"
                      value={payoutAccountNumber}
                      onChange={(e) => setPayoutAccountNumber(e.target.value.replace(/\s/g, ''))}
                      placeholder="उदा. 39182910291"
                      className="w-full bg-white border border-gray-300 rounded-sm px-3 py-2 text-xs font-mono-acc text-slate-900 focus:outline-none focus:border-[#2874f0]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      IFSC कोड
                    </label>
                    <input
                      type="text"
                      value={payoutIfsc}
                      onChange={(e) => setPayoutIfsc(e.target.value.toUpperCase().replace(/\s/g, ''))}
                      placeholder="उदा. SBIN0001234"
                      className="w-full bg-white border border-gray-300 rounded-sm px-3 py-2 text-xs font-mono-acc text-slate-900 focus:outline-none focus:border-[#2874f0]"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-3">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-2 transition cursor-pointer border border-slate-200"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>पिछला पृष्ठ</span>
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="px-6 py-3 btn-rainbow-theme btn-rainbow-sheen text-white font-black rounded-xl flex items-center gap-2.5 shadow-[0_4px_16px_rgba(255,0,122,0.35)] hover:shadow-[0_6px_20px_rgba(255,0,122,0.45)] active:translate-y-0.5 transition cursor-pointer border-t border-white/40 text-xs sm:text-sm"
              >
                <CreditCard className="w-4 h-4 drop-shadow" />
                <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">₹249 भुगतान पर जाएं (Next)</span>
                <ArrowRight className="w-4 h-4 drop-shadow" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: Official Payment System with QR Code, Optional Razorpay Checkout & Proof */}
        {step === 4 && (
          <div className="space-y-5 animate-fadeIn">
            {razorpayConfigured && (
              <div className="bg-gradient-to-r from-indigo-900 via-blue-900 to-slate-900 text-white rounded-2xl p-4 border border-blue-400/40 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300">
                    INSTANT ONLINE CHECKOUT • VERIFIED GATEWAY
                  </span>
                  <h4 className="text-sm font-black text-white">
                    {razorpayVerifiedPaymentId
                      ? `✅ Razorpay भुगतान सत्यापित (${razorpayVerifiedPaymentId})`
                      : `💳 Razorpay से तुरंत ₹${siteConfig.activationFee || 249} भुगतान करें`}
                  </h4>
                  <p className="text-[11px] text-blue-100">
                    {razorpayVerifiedPaymentId
                      ? 'ऑनलाइन भुगतान सत्यापित हो चुका है। नीचे "आईडी एक्टिवेट करें" दबाएं।'
                      : 'UPI / कार्ड / नेटबैंकिंग से तुरंत भुगतान करें — UTR स्वतः भर जाएगा और स्क्रीनशॉट की आवश्यकता नहीं होगी।'}
                  </p>
                </div>

                {!razorpayVerifiedPaymentId && (
                  <button
                    type="button"
                    disabled={isProcessingRazorpay}
                    onClick={handleRazorpayCheckout}
                    className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-slate-950 font-black text-xs rounded-xl shadow flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition"
                  >
                    <CreditCard className="w-4 h-4" />
                    <span>{isProcessingRazorpay ? 'प्रक्रिया जारी...' : `₹${siteConfig.activationFee || 249} Pay Now`}</span>
                  </button>
                )}
              </div>
            )}

            <OfficialPaymentSystem
              upiId={siteConfig.upiId || '8877490845@spicepay'}
              payeeName={siteConfig.upiReceiverName || 'Vikas Kumar'}
              amount={siteConfig.activationFee || 249}
              note="ACC Activation"
              utrNumber={utrNumber}
              onUtrChange={(val) => setUtrNumber(val)}
              paymentScreenshotUrl={paymentScreenshotUrl}
              onScreenshotUpload={handleFileUpload}
              onRemoveScreenshot={() => setPaymentScreenshotUrl('')}
            />

            {errorMessage && (
              <div className="p-3 bg-red-50 border-2 border-red-300 text-red-800 text-xs rounded-lg flex items-center gap-2 font-bold shadow-xs animate-shake">
                <AlertCircle className="w-4 h-4 shrink-0 text-red-600" />
                <span>{errorMessage}</span>
              </div>
            )}

            <div className="flex items-center justify-between pt-3">
              <button
                type="button"
                onClick={() => setStep(3)}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center gap-2 transition cursor-pointer border border-slate-200"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>पिछला पृष्ठ</span>
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="px-8 py-3.5 btn-rainbow-theme btn-rainbow-sheen text-white font-black rounded-xl shadow-[0_8px_24px_rgba(255,0,122,0.4),0_4px_12px_rgba(37,99,235,0.4)] hover:shadow-[0_12px_32px_rgba(255,0,122,0.55),0_6px_16px_rgba(37,99,235,0.5)] active:translate-y-0.5 flex items-center gap-2.5 transition disabled:opacity-50 cursor-pointer border-t border-white/40 text-sm sm:text-base select-none"
              >
                {isSubmitting ? (
                  <span className="flex items-center gap-2 drop-shadow">
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>आईडी बन रही है...</span>
                  </span>
                ) : (
                  <>
                    <Sparkles className="w-5 h-5 text-amber-300 drop-shadow" />
                    <span className="drop-shadow-[0_1.5px_3px_rgba(0,0,0,0.6)] font-black">
                      आईडी एक्टिवेट करें (Submit)
                    </span>
                    <ArrowRight className="w-4 h-4 drop-shadow" />
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </form>
      )}

      {/* Already Registered helper */}
      <div className="mt-6 text-center border-t border-slate-200 pt-4">
        <p className="text-xs text-slate-600 flex items-center justify-center gap-2 flex-wrap">
          <span className="font-medium">पहले से पंजीकृत हैं?</span>
          <button
            onClick={onGoToLogin}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-premium-login text-white font-black text-xs shadow-md active:translate-y-0.5 transition cursor-pointer border-t border-white/30 group"
          >
            <LogIn className="w-3.5 h-3.5 text-cyan-200" />
            <span className="drop-shadow-[0_1px_2px_rgba(0,0,0,0.6)]">यहां क्लिक करके लॉगिन करें</span>
            <ArrowRight className="w-3 h-3 text-cyan-200" />
          </button>
        </p>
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
              : 'QR कोड को सही चौकोर फ्रेम में ड्रैग और ज़ूम करके एडजस्ट करें ताकि आसानी से स्कैन हो सके'
          }
          onCropComplete={handleCropperComplete}
          onCancel={() => setCropperSrc(null)}
        />
      )}
    </div>
  );
};
