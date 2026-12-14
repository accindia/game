export type PlanType = 'SWIS' | 'TWIS' | 'COMBO' | 'GAMING';

export type UserRole = 'member' | 'admin';

export type VerificationStatus = 'verified' | 'pending' | 'rejected';

export interface PrivacySettings {
  showProfilePic?: boolean; // If false, profile picture is private (masked with default avatar)
  showFullNamePublic?: boolean; // If false, full name is masked (e.g. R**** K****)
  showMobile?: boolean; // If false (default), mobile number is masked (+91 88••••••45)
  showEmail?: boolean; // If false, email is masked (e.g. ra****@gmail.com)
  showSponsorId?: boolean; // If false, sponsor ID is masked (e.g. ACC249****)
  showUsername?: boolean; // If false, username is masked / hidden
  showCity?: boolean; // If false, address/city is hidden
  showWhatsapp?: boolean; // If false, whatsapp contact button is hidden/masked
  showProfileLink?: boolean; // Whether custom profile link is public
  showPersonalQr?: boolean; // Whether personal QR is shown on sponsor card
  showReferralBonusPublic?: boolean; // If false, bonus amount is masked
  showJoiningDatePublic?: boolean; // If false, exact joining date is masked
  showUserAccIdPublic?: boolean; // User ID public indicator
}

export interface PaymentAccountDetails {
  holderRelation: 'Self' | 'Father' | 'Mother' | 'Guardian' | string;
  holderName: string;
  payoutMethod: 'UPI' | 'BANK' | 'BOTH';
  upiId?: string;
  bankName?: string;
  accountNumber?: string;
  ifsc?: string;
  updatedAt?: string;
}

export interface ProfileFieldChange {
  field: string;
  fieldLabel: string;
  oldValue: string;
  newValue: string;
}

export interface ProfileEditAuditLog {
  id: string;
  accId: string;
  memberName: string;
  timestamp: string;
  changes: ProfileFieldChange[];
}

export type AvatarFrameType =
  | 'acc_medallion'
  | 'acc_dancing_circle'
  | 'acc_spinning_text'
  | 'acc_diwali_deepak'
  | 'acc_royal_chakra'
  | 'tiranga_chakra'
  | 'fire'
  | 'royal_gold'
  | 'neon_cyber'
  | 'water'
  | 'work_hard'
  | 'acc_bharat_ratna'
  | 'acc_golden_phoenix'
  | 'acc_galaxy_supernova'
  | 'acc_tricolor_warrior'
  | 'acc_emerald_dragon'
  | 'acc_ruby_emperor'
  | 'acc_cyber_matrix'
  | 'acc_solar_flare'
  | 'acc_kohinoor_diamond'
  | 'acc_shivaji_bhagwa'
  | 'acc_quantum_vortex'
  | 'acc_maharaja_peacock'
  | 'acc_crypto_gold_blockchain'
  | 'acc_thunder_lord'
  | 'none';

export interface OriginalRegistrationData {
  submittedAt: string;
  registeredAt?: string;
  fullName: string;
  mobile: string;
  email: string;
  password?: string;
  qualification: string;
  address: string;
  city: string;
  state: string;
  pincode: string;
  plan: PlanType;
  sponsorId: string;
  sponsorName?: string;
  utrNumber: string;
  paymentDate: string;
  paymentScreenshotUrl?: string;
  screenshotUrl?: string;
  activationCharge: number;
}

export interface PrivateMessage {
  id: string;
  userAccId: string; // Conversation identifier (the student's ACC ID, channel key, or group_ID)
  recipientAccId?: string; // Target recipient (Sponsor ID, Member ID, group ID or 'ADMIN')
  recipientName?: string;
  chatType?: 'admin' | 'sponsor' | 'member' | 'group'; // 'admin' = Helpdesk, 'sponsor' = Direct Sponsor, 'member' = Direct Member, 'group' = Group
  groupId?: string;
  senderRole: 'admin' | 'user';
  senderAccId: string;
  senderName: string;
  senderAvatar?: string;
  text: string;
  mediaType?: 'text' | 'image' | 'video' | 'link';
  mediaUrl?: string;
  mediaCaption?: string;
  attachmentType?: 'image' | 'video' | 'link';
  attachmentUrl?: string;
  linkUrl?: string;
  linkTitle?: string;
  videoUrl?: string;
  timestamp: string;
  isRead?: boolean;
}

export interface Friendship {
  id: string;
  user1AccId: string;
  user2AccId: string;
  status: 'pending' | 'accepted' | 'declined';
  requesterAccId: string;
  createdAt: string;
  acceptedAt?: string;
}

export interface ChatGroup {
  id: string;
  name: string;
  description?: string;
  avatarUrl?: string;
  creatorAccId: string;
  creatorName: string;
  members: Array<{ accId: string; name: string; role: 'admin' | 'member'; joinedAt: string }>;
  createdAt: string;
  lastMessageAt?: string;
  lastMessageText?: string;
  isLocked?: boolean;
}

export interface ProfileVisitorRecord {
  visitorAccId: string;
  visitorName: string;
  visitorAvatar?: string;
  visitedAt: string;
}

export interface SocialNotification {
  id: string;
  recipientAccId: string;
  senderAccId: string;
  senderName: string;
  senderAvatar?: string;
  type: 'message' | 'friend_request' | 'friend_accept' | 'profile_view' | 'group_invite';
  title: string;
  body: string;
  timestamp: string;
  isRead: boolean;
  linkAction?: {
    type: 'open_chat' | 'view_profile' | 'open_group';
    targetId: string;
  };
}

export interface Member {
  id: string;
  accId: string; // e.g. ACC249SWISRK01 or ACC249TWISRK01
  fullName: string;
  mobile: string;
  whatsapp: string;
  telegram?: string; // e.g. @username or https://t.me/username (optional, not required)
  email: string;
  qualification: string;
  state: string;
  city: string;
  pincode: string;
  address: string;
  plan: PlanType;
  sponsorName: string;
  sponsorId: string;
  activationCharge: number; // 249
  utrNumber: string;
  paymentScreenshotUrl?: string;
  screenshotUrl?: string;
  paymentDate: string;
  status: VerificationStatus;
  isActive: boolean;
  role: UserRole;
  walletBalance: number;
  totalEarnings: number;
  swisEarnings: number;
  twisEarnings: number;
  rechargesCount: number;
  referralsCount: number;
  createdAt: string;
  avatarUrl?: string;
  profileLink?: string;
  personalQrUrl?: string;
  password?: string;
  securityQuestion?: string;
  securityAnswer?: string;
  verifiedAt?: string;
  realAppLink?: string;
  realAppLinkApproved?: boolean;
  rejectionReason?: string;
  privacySettings?: PrivacySettings;
  payoutDetails?: PaymentAccountDetails;
  sponsorCommissionStatus?: 'pending' | 'paid';
  sponsorCommissionPaidAt?: string;
  sponsorCommissionUtr?: string;
  sponsorCommissionAmount?: number;
  editHistory?: ProfileEditAuditLog[];
  lastEditedAt?: string;
  avatarFrame?: AvatarFrameType;
  avatarFrameActive?: boolean;
  telegramUsername?: string;
  originalFormData?: OriginalRegistrationData;
  mustUpdatePassword?: boolean; // When registered by sponsor, must change password on first login
  isRegisteredBySponsor?: boolean; // Whether downline was enrolled directly by sponsor
  registeredBySponsorId?: string; // The sponsor who registered this user
  registeredBySponsorName?: string;
  passwordUpdatedAt?: string;
  username?: string; // @username for ACC CHAT & HELP profile lookup
  usernameLower?: string; // Lowercase normalized unique username index
  activeSessionId?: string; // Multi-device protection session identifier
  lastLoginAt?: string;
  lastLoginDevice?: string;
  profileViews?: number; // Total number of times profile was viewed
  profileVisitors?: ProfileVisitorRecord[]; // Recent visitors
  bio?: string; // Custom user bio/status
  coverPhotoUrl?: string; // Profile header cover
  chatMuted?: boolean; // Whether chat is muted
  ownerUid?: string; // Firebase Auth UID linked to this member (non-Google Email/Pass or Anonymous)
  uiPreferences?: UserUiPreferences; // Cross-device synced screen backgrounds, theme, active room
  academyCompletedLessons?: number[]; // Cross-device synced academy progress
}

export interface MemberPrivateProfile {
  accId: string;
  ownerUid?: string;
  mobile: string;
  whatsapp?: string;
  email: string;
  utrNumber?: string;
  paymentScreenshotUrl?: string;
  payoutDetails?: PaymentAccountDetails;
  walletBalance: number;
  totalEarnings: number;
  swisEarnings: number;
  twisEarnings: number;
  updatedAt: string;
}

export type ServiceType = 
  | 'Mobile Prepaid'
  | 'Mobile Postpaid'
  | 'DTH Recharge'
  | 'Electricity Bill'
  | 'Fastag Recharge'
  | 'Gas Cylinder'
  | 'Water Bill'
  | 'Broadband';

export interface RechargeTransaction {
  id: string;
  accId: string;
  serviceType: ServiceType;
  operator: string;
  accountNumber: string; // phone number / consumer ID / ca number
  amount: number;
  commissionRate: number; // default 3.30%
  commissionEarned: number;
  status: 'SUCCESS' | 'PENDING' | 'FAILED';
  timestamp: string;
  referenceId: string;
}

export interface ReferralRecord {
  id: string;
  referrerAccId: string;
  referredAccId: string;
  referredName: string;
  plan: PlanType;
  bonusAmount: number; // ₹150
  status: 'credited' | 'pending';
  date: string;
}

export interface WithdrawalRequest {
  id: string;
  accId: string;
  memberName: string;
  amount: number;
  method: 'UPI' | 'BANK';
  upiId?: string;
  bankDetails?: {
    accountNumber: string;
    ifsc: string;
    bankName: string;
    holderName: string;
  };
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: string;
  processedAt?: string;
  notes?: string;
}

export type PassbookCategory =
  | 'RECHARGE_COMMISSION'
  | 'REFERRAL_BONUS'
  | 'WITHDRAWAL'
  | 'ADMIN_CREDIT'
  | 'ADMIN_DEBIT'
  | 'WELCOME_BONUS'
  | 'INCENTIVE'
  | 'REFUND';

export interface PassbookEntry {
  id: string;
  accId: string;
  memberName: string;
  type: 'CREDIT' | 'DEBIT';
  category: PassbookCategory;
  title: string;
  description: string;
  amount: number;
  balanceAfter: number;
  timestamp: string;
  status: 'COMPLETED' | 'PENDING' | 'REJECTED';
  referenceId?: string;
  payoutMethod?: string;
}

export interface CourseLesson {
  id: string;
  title: string;
  duration: string;
  category: string;
  videoUrl: string;
  description: string;
  isUnlocked: boolean;
}

export type ActiveWindow = 
  | 'home'
  | 'video'
  | 'register'
  | 'login'
  | 'dashboard'
  | 'admin'
  | 'idcard'
  | 'plans'
  | 'calculator'
  | 'promotions'
  | 'services'
  | 'about'
  | 'privacy'
  | 'disclaimer'
  | 'terms'
  | 'contact'
  | 'faq'
  | 'guidelines'
  | 'refer'
  | 'add-member'
  | 'chat'
  | 'club'
  | 'profile'
  | 'moments';

export interface AppServiceItem {
  id: string;
  title: string;
  category: 'RECHARGE' | 'REFERRAL' | 'COMMUNITY' | 'UTILITY' | 'EXTRA';
  description: string;
  commissionOrEarning: string; // e.g. "3.30% Fixed" or "₹150 Instant"
  badgeText?: string; // e.g. "HOT", "ACTIVE", "NEW"
  iconName?: string; // e.g. "Zap", "Users", "Phone", "Shield", "CreditCard", "Wallet", "Sparkles", "Gift", "Award"
  actionText: string; // e.g. "ज्वाइन करें", "रिचार्ज करें"
  actionLink?: string; // e.g. "register" | "calculator" | external URL
  isActive: boolean;
  createdAt: string;
}

export interface PromotionalPoster {
  id: string;
  title: string;
  subtitle?: string;
  imageUrl?: string;
  ctaText?: string;
  ctaLink?: string;
  badge?: string;
  isActive: boolean;
  createdAt: string;
  festivalDate?: string; // YYYY-MM-DD of associated festival
  expiresAt?: string; // YYYY-MM-DD after which poster auto-hides
}

export interface HomeSliderPhoto {
  id: string;
  imageUrl: string;
  title?: string;
  subtitle?: string;
  category?: 'celebration' | 'offer' | 'announcement' | 'income' | 'service' | 'idcard' | 'festive' | 'general';
  actionUrl?: string; // e.g. 'register', 'idcard', 'video', 'calculator', or external link
  actionLabel?: string;
  congratulationEffect?: boolean; // celebration confetti burst
  order?: number;
  isActive?: boolean;
  createdAt?: string;
}

export interface CelebrationPopupItem {
  id: string;
  imageUrl?: string;
  title: string;
  message: string;
  badgeText?: string;
  actionUrl?: string;
  actionLabel?: string;
  enableCelebrationEffect?: boolean;
  createdAt?: string;
  festivalDate?: string; // YYYY-MM-DD if festival-tied
}

export interface SiteConfig {
  helplinePhone: string; // e.g. "+91 8877490845"
  whatsappNumber: string; // e.g. "+91 8877490845"
  officialEmail: string; // e.g. "newuserhelpline@gmail.com"
  officialAddress: string; // e.g. "Indore, Madhya Pradesh (452001)"
  websiteUrl: string; // e.g. "www.achieversclub.in"
  telegramLink?: string;
  adminSignatoryName: string; // e.g. "Vikas Kumar"
  adminSignatoryTitle: string; // e.g. "Chief Community Administrator"
  activationFee: number; // 249
  upiId: string; // e.g. "8877490845@spicepay"
  upiReceiverName: string; // e.g. "Vikas Kumar"
  announcementMarquee: string; // Scrolling ticker
  showHelplineCallButton: boolean;
  showHelplineWhatsAppButton: boolean;
  showCallButton?: boolean;
  showWhatsAppButton?: boolean;
  showWhatsAppSupport?: boolean; // When false (default), WhatsApp is removed; admin enables via Admin Panel
  showTelegramSupport?: boolean; // When true (default), Telegram is active
  showEmailSupport?: boolean; // When true (default), Email is active
  showCallSupport?: boolean; // Calling support toggle
  // App Download & Real App Delivery Settings
  appDownloadUrl?: string; // e.g. "https://achieversclub.in/download/acc-official-v2.apk"
  showAppDownload?: boolean; // When true (default), shows App Download portal/badges
  appName?: string; // e.g. "Achievers Club Community (ACC) Official Android APK"
  appVersion?: string; // e.g. "v2.4.0 (Latest)"
  appFileSize?: string; // e.g. "18.5 MB"
  autoGrantAppLinkOnVerification?: boolean; // When true (default), automatically grants real app link upon member verification
  appDownloadNotice?: string; // User installation guidelines and tips
  services: AppServiceItem[];
  promotionalPosters: PromotionalPoster[];
  homeSliderPhotos?: HomeSliderPhoto[]; // Up to 7 photos for home popup slider
  popupDisplayTarget?: 'home' | 'all' | 'dashboard' | 'visitors' | 'disabled'; // Where popup displays
  enableCelebrationEffect?: boolean; // Celebration confetti effect toggle
  // Dedicated Celebration Popup System (Connected to 2nd Studio Button in Admin Panel)
  celebrationPopups?: CelebrationPopupItem[];
  celebrationPopupTarget?: 'home' | 'all' | 'dashboard' | 'visitors' | 'disabled';
  celebrationAutoRealTimeFestival?: boolean; // Only auto-show popup when no manual item exists AND today is a real-time festival
  configUpdatedAt?: string; // ISO timestamp for resolving local IndexedDB vs cloud snapshot precedence
  // Optional Admin-configured WebRTC TURN Relay for Voice Rooms behind strict NAT/symmetric firewalls
  webrtcTurnUrl?: string;
  webrtcTurnUsername?: string;
  webrtcTurnCredential?: string;
  // Optional Admin-configured Live Backend API Base URL for static GitHub Pages deployments
  liveApiBaseUrl?: string;
  // Student Academy 5-Module Editable Course Playlist
  academyCourses?: CourseLesson[];
}

// ============================================================================
// PARTY CLUB, VOICE ROOMS, MULTIPLAYER GAMES & LIVE PLAYER GROWTH SYSTEM
// ============================================================================

export interface PlayerProfile {
  accId: string;
  fullName: string;
  avatarUrl?: string;
  avatarFrame?: AvatarFrameType;
  xp: number;
  level: number;
  coins: number;
  wins: number;
  gamesPlayed: number;
  giftsSent: number;
  giftsReceived: number;
  voiceMinutes: number;
  streakDays: number;
  lastDailyClaimAt?: string;
  lastSpinAt?: string;
  attendanceHistory?: string[];
  rankTitle: string;
  badges: string[];
  unlockedItems?: string[];
  activeEntryEffect?: string;
  updatedAt: string;
}

export type PartyRoomCategory = 'party' | 'music' | 'gaming' | 'study' | 'comedy';

export interface PartySeat {
  seatIndex: number;
  accId: string | null;
  fullName: string | null;
  avatarUrl?: string | null;
  avatarFrame?: AvatarFrameType;
  level?: number;
  isMuted: boolean;
  isSpeaking?: boolean;
  joinedAt?: string;
}

export interface PartyListener {
  accId: string;
  fullName: string;
  level: number;
  joinedAt: string;
}

export interface PartyRoom {
  id: string;
  title: string;
  topic: string;
  category: PartyRoomCategory;
  hostAccId: string;
  hostName: string;
  hostAvatar?: string;
  themeGradient: string;
  wallpaperId?: string;
  cinemaVideoUrl?: string;
  cinemaPlaying?: boolean;
  cinemaSeconds?: number;
  cinemaUpdatedAt?: string;
  roomMode?: 'stage' | 'heart' | 'celebration' | 'cinema';
  seats: PartySeat[];
  listeners: PartyListener[];
  isActive: boolean;
  isLocked?: boolean;
  activeMusicMood?: 'chill' | 'bollywood' | 'lofi' | 'party' | 'none';
  activeGameMatchId?: string | null;
  activeGameType?: MultiplayerGameType | null;
  micRequests?: { accId: string; fullName: string }[];
  totalGiftsCoins: number;
  createdAt: string;
  updatedAt: string;
}

export interface PartyRoomMessage {
  id: string;
  roomId: string;
  senderAccId: string;
  senderName: string;
  senderLevel: number;
  type: 'chat' | 'gift' | 'system' | 'reaction';
  text: string;
  giftName?: string;
  giftEmoji?: string;
  giftCoins?: number;
  targetAccId?: string;
  timestamp: string;
}

export interface VoiceSignal {
  id: string;
  roomId: string;
  fromAccId: string;
  toAccId: string;
  type: 'offer' | 'answer' | 'ice' | 'peer-ready';
  payload: string;
  createdAt: string;
}

export interface DailyVoiceActivityStatus {
  accId: string;
  dateKey: string;
  voiceSeconds: number;
  goalSeconds: number;
  goalMinutes: number;
  progressPct: number;
  goalMet: boolean;
  claimedToday: boolean;
  bonusCoins: number;
  bonusXp: number;
}

export type MultiplayerGameType =
  | 'tictactoe'
  | 'ludo_sprint'
  | 'quiz_battle'
  | 'number_clash'
  | 'whos_spy'
  | 'lucky_bingo'
  | 'draw_guess'
  | 'mic_grab';

export type GameRoomVariant =
  | MultiplayerGameType
  | 'space_werewolf'
  | 'crazy_alpaca'
  | 'jackaroo';

export type GameRoomThemeId =
  | 'royal_navy'
  | 'emerald_felt'
  | 'neon_cyber'
  | 'sunset_gold'
  | 'cosmic_space'
  | 'cherry_studio';

export interface CustomGameRoomDesign {
  roomTitle?: string;
  themeId: GameRoomThemeId;
  privacy: 'public' | 'private';
  inviteCode?: string;
  maxPlayers: number;
  entryCoins: number;
  rounds: number;
  allowBots: boolean;
  customRuleTag?: string;
}

export interface MultiplayerGamePlayer {
  accId: string;
  fullName: string;
  level: number;
  score: number;
  position: number;
  ready: boolean;
  avatarUrl?: string;
}

export interface MatchChatMessage {
  id: string;
  accId: string;
  name: string;
  text: string;
  timestamp: string;
}

export interface MultiplayerGameMatch {
  id: string;
  gameType: MultiplayerGameType;
  title: string;
  hostAccId: string;
  hostName: string;
  status: 'waiting' | 'playing' | 'finished';
  maxPlayers: number;
  entryCoins: number;
  prizeXp: number;
  prizeCoins: number;
  players: MultiplayerGamePlayer[];
  currentTurnAccId: string;
  boardState: string;
  winnerAccId?: string;
  round: number;
  chat?: MatchChatMessage[];
  createdAt: string;
  updatedAt: string;
}

export type ScreenKey =
  | 'home'
  | 'sponsor'
  | 'dashboard'
  | 'chat'
  | 'club'
  | 'idcard'
  | 'refer'
  | 'add-member'
  | 'profile'
  | 'calculator'
  | 'video'
  | 'moments';

export type ScreenBackgroundMode = 'preset' | 'live' | 'custom_image' | 'custom_url';

export interface ScreenBackgroundConfig {
  mode: ScreenBackgroundMode;
  value: string;
  overlayOpacity?: number;
}

export interface UserUiPreferences {
  screenBackgrounds?: Partial<Record<ScreenKey, ScreenBackgroundConfig>>;
  accentTheme?: string;
  activePartyRoomId?: string;
  compactView?: boolean;
  lastWeeklyPopupDate?: string;
  updatedAt?: string;
}

export interface MomentComment {
  id: string;
  accId: string;
  name: string;
  text: string;
  createdAt: string;
}

export interface MomentPost {
  id: string;
  authorAccId: string;
  authorName: string;
  authorUsername?: string;
  authorAvatar?: string;
  authorAvatarFrame?: AvatarFrameType;
  text: string;
  imageUrl?: string;
  feeling?: string;
  visibility: 'public' | 'friends';
  likes: string[];
  comments: MomentComment[];
  createdAt: string;
}
