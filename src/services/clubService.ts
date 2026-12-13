import {
  collection,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  setDoc,
  updateDoc,
  query,
  where,
  limit,
} from 'firebase/firestore';
import { db } from './firebase';
import {
  handleFirestoreError,
  isFirestorePermissionError,
  isFirestoreQuotaError,
  markFirestoreWritePaused,
  OperationType,
} from './firestore';
import {
  AvatarFrameType,
  DailyVoiceActivityStatus,
  Member,
  MultiplayerGameMatch,
  PartyRoom,
  PartyRoomMessage,
  PlayerProfile,
  VoiceSignal,
} from '../types';
import { apiUrl, getCachedBackendAvailability, isJsonResponse, markBackendUnavailable } from '../utils/apiBase';

const PLAYER_PROFILES_COL = 'player_profiles';
const PARTY_ROOMS_COL = 'party_rooms';
const PARTY_MESSAGES_COL = 'party_messages';
const VOICE_SIGNALS_COL = 'voice_signals';
const GAME_MATCHES_COL = 'game_matches';

const MEMORY_PROFILE_CACHE = new Map<string, PlayerProfile>();
const PROFILE_LISTENERS = new Map<string, Set<(profile: PlayerProfile) => void>>();

function sanitizeId(raw: string): string {
  const cleaned = String(raw || 'item').trim().replace(/[^a-zA-Z0-9_\-]/g, '_');
  return cleaned.length >= 2 ? cleaned.slice(0, 128) : `id_${cleaned}`;
}

export function getXpThresholdForLevel(level: number): number {
  return Math.max(150, level * 150);
}

export function computeLevelInfo(totalXp: number): {
  level: number;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
  rankTitle: string;
} {
  let xpLeft = Math.max(0, Math.floor(totalXp));
  let level = 1;
  while (xpLeft >= getXpThresholdForLevel(level) && level < 500) {
    xpLeft -= getXpThresholdForLevel(level);
    level += 1;
  }
  const nextLevelXp = getXpThresholdForLevel(level);
  const progressPct = Math.min(100, Math.round((xpLeft / nextLevelXp) * 100));

  let rankTitle = 'नवांकुर (Rookie)';
  if (level >= 30) rankTitle = 'रॉयल लीजेंड (Royal Legend)';
  else if (level >= 20) rankTitle = 'क्लब सम्राट (Grand Master)';
  else if (level >= 12) rankTitle = 'क्लब कमांडर (Commander)';
  else if (level >= 7) rankTitle = 'पार्टी चैंपियन (Champion)';
  else if (level >= 3) rankTitle = 'राइज़िंग स्टार (Rising Star)';

  return { level, currentLevelXp: xpLeft, nextLevelXp, progressPct, rankTitle };
}

export const BADGE_CATALOG: Record<string, { label: string; emoji: string; desc: string }> = {
  welcome_star: { label: 'क्लब मेंबर', emoji: '🌟', desc: 'ACC क्लब में पहली बार प्रवेश' },
  first_win: { label: 'पहली जीत', emoji: '🏆', desc: 'मल्टीप्लेयर गेम में पहली जीत' },
  game_champ: { label: 'गेम चैंपियन', emoji: '🎮', desc: '5+ मल्टीप्लेयर गेम्स जीते' },
  voice_host: { label: 'वॉइस होस्ट', emoji: '🎙️', desc: 'पार्टी क्लब रूम होस्ट किया' },
  gift_giver: { label: 'दिलदार साथी', emoji: '🎁', desc: 'क्लब में वर्चुअल गिफ्ट भेजा' },
  streak_hero: { label: 'डेली हीरो', emoji: '🔥', desc: '3+ दिन लगातार चेक-इन' },
  level_5: { label: 'लेवल 5 स्टार', emoji: '⚡', desc: 'प्लेयर लेवल 5 तक पहुँचे' },
  level_10: { label: 'लेवल 10 VIP', emoji: '👑', desc: 'प्लेयर लेवल 10 तक पहुँचे' },
  coin_tycoon: { label: 'कॉइन टाइकून', emoji: '🪙', desc: 'WePlay कॉइन स्टोर से अनलॉक किया गया' },
  party_star: { label: 'पार्टी सुपरस्टार', emoji: '🪩', desc: 'लाइव पार्टी क्लब VIP सितारा' },
  vip_patron: { label: 'रॉयल पैट्रन', emoji: '💎', desc: 'ACC क्लब VIP प्रीमियम बैज' },
};

export interface CoinShopItem {
  id: string;
  category: 'frame' | 'badge' | 'effect';
  name: string;
  desc: string;
  emoji: string;
  price: number;
  value: string;
  gradient: string;
}

export const COIN_SHOP_ITEMS: CoinShopItem[] = [
  {
    id: 'frame:royal_gold',
    category: 'frame',
    name: 'रॉयल गोल्ड 3D फ्रेम',
    desc: 'प्रोफाइल व ID कार्ड पर शाही सुनहरा 3D घेरा',
    emoji: '👑',
    price: 120,
    value: 'royal_gold',
    gradient: 'from-amber-400 to-yellow-600',
  },
  {
    id: 'frame:neon_cyber',
    category: 'frame',
    name: 'नियॉन साइबर 3D फ्रेम',
    desc: 'चमकता हुआ फ्यूचरिस्टिक गेमिंग रिंग फ्रेम',
    emoji: '⚡',
    price: 180,
    value: 'neon_cyber',
    gradient: 'from-cyan-500 to-blue-600',
  },
  {
    id: 'frame:acc_kohinoor_diamond',
    category: 'frame',
    name: 'कोहिनूर डायमंड 3D फ्रेम',
    desc: 'दुर्लभ हीरे जैसी चमक वाला प्रीमियम फ्रेम',
    emoji: '💎',
    price: 350,
    value: 'acc_kohinoor_diamond',
    gradient: 'from-sky-400 to-indigo-600',
  },
  {
    id: 'frame:acc_galaxy_supernova',
    category: 'frame',
    name: 'गैलेक्सी सुपरनोवा 3D फ्रेम',
    desc: 'ब्रह्मांडीय 3D ऑरा के साथ VIP अवतार लुक',
    emoji: '🌌',
    price: 450,
    value: 'acc_galaxy_supernova',
    gradient: 'from-violet-600 to-fuchsia-600',
  },
  {
    id: 'badge:coin_tycoon',
    category: 'badge',
    name: 'कॉइन टाइकून बैज',
    desc: 'ग्रोथ कार्ड व रैंकिंग पर 🪙 टाइकून बैज दिखाएं',
    emoji: '🪙',
    price: 150,
    value: 'coin_tycoon',
    gradient: 'from-amber-500 to-orange-600',
  },
  {
    id: 'badge:party_star',
    category: 'badge',
    name: 'पार्टी सुपरस्टार बैज',
    desc: 'वॉइस रूम व लीडरबोर्ड के लिए खास स्टार बैज',
    emoji: '🪩',
    price: 200,
    value: 'party_star',
    gradient: 'from-fuchsia-500 to-rose-600',
  },
  {
    id: 'badge:vip_patron',
    category: 'badge',
    name: 'रॉयल क्लब पैट्रन बैज',
    desc: 'सुपर VIP मेंबर्स का प्रतिष्ठित डायमंड बैज',
    emoji: '🏅',
    price: 400,
    value: 'vip_patron',
    gradient: 'from-emerald-500 to-teal-700',
  },
  {
    id: 'effect:starlight',
    category: 'effect',
    name: 'स्टारलाइट रूम एंट्री',
    desc: 'पार्टी रूम में प्रवेश पर चमकता स्टारलाइट एंट्री टैग',
    emoji: '✨',
    price: 160,
    value: 'starlight',
    gradient: 'from-indigo-500 to-purple-600',
  },
  {
    id: 'effect:fire_entry',
    category: 'effect',
    name: 'फायर स्पार्क VIP एंट्री',
    desc: 'धमाकेदार गोल्डन-फायर रूम एंट्री इफ़ेक्ट',
    emoji: '🔥',
    price: 240,
    value: 'fire_entry',
    gradient: 'from-orange-500 to-rose-600',
  },
  {
    id: 'effect:royal_confetti',
    category: 'effect',
    name: 'रॉयल कन्फ़ेटी VIP एंट्री',
    desc: 'हर लॉबी प्रवेश पर कन्फ़ेटी उत्सव प्रभाव',
    emoji: '🎉',
    price: 320,
    value: 'royal_confetti',
    gradient: 'from-emerald-500 to-cyan-600',
  },
];

export const PARTY_GIFTS = [
  { id: 'rose', name: 'गुलाब (Rose)', emoji: '🌹', coins: 10, xp: 15 },
  { id: 'chai', name: 'मसाला चाय', emoji: '☕', coins: 25, xp: 35 },
  { id: 'fire', name: 'सुपर फायर', emoji: '🔥', coins: 50, xp: 70 },
  { id: 'crown', name: 'रॉयल क्राउन', emoji: '👑', coins: 100, xp: 150 },
  { id: 'trophy', name: 'डायमंड ट्रॉफी', emoji: '🏆', coins: 250, xp: 380 },
];

export interface DailyAttendanceReward {
  day: number;
  coins: number;
  xp: number;
  label: string;
  isMilestone?: boolean;
}

export const DAILY_ATTENDANCE_REWARDS: DailyAttendanceReward[] = [
  { day: 1, coins: 15, xp: 20, label: 'Day 1' },
  { day: 2, coins: 20, xp: 25, label: 'Day 2' },
  { day: 3, coins: 25, xp: 30, label: 'Day 3' },
  { day: 4, coins: 30, xp: 40, label: 'Day 4' },
  { day: 5, coins: 35, xp: 50, label: 'Day 5' },
  { day: 6, coins: 40, xp: 60, label: 'Day 6' },
  { day: 7, coins: 75, xp: 120, label: 'Mystery Gift', isMilestone: true },
];

export interface WeeklyRewardsStatus {
  accId: string;
  dateKey: string;
  claimedToday: boolean;
  shouldShowPopup: boolean;
  streakDays: number;
  currentCycleDay: number;
  completedDays: number;
  lastClaimDate: string | null;
  lastMysteryCoins: number | null;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayLocalDateKey(now: Date = new Date()): string {
  const prev = new Date(now);
  prev.setDate(prev.getDate() - 1);
  return getLocalDateKey(prev);
}

export function getMsUntilNextLocalMidnight(now: Date = new Date()): number {
  const nextMidnight = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() + 1,
    0,
    0,
    0,
    250
  );
  return Math.max(500, nextMidnight.getTime() - now.getTime());
}

export function extractLocalDateKey(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return getLocalDateKey(parsed);
  }
  return trimmed.slice(0, 10);
}

export function hasClaimedAttendanceToday(profile: PlayerProfile | null): boolean {
  if (!profile?.lastDailyClaimAt) return false;
  const todayLocal = getLocalDateKey();
  return extractLocalDateKey(profile.lastDailyClaimAt) === todayLocal;
}

async function verifyClubRewardWithServer(payload: {
  accId: string;
  action: 'daily_attendance' | 'daily_spin' | 'xp_coins' | 'coin_shop_purchase';
  xpDelta?: number;
  coinsDelta?: number;
  itemId?: string;
  dateKey?: string;
}): Promise<{ approved: boolean; error?: string; verifiedPrice?: number }> {
  if (typeof fetch !== 'function' || getCachedBackendAvailability() === false) return { approved: true };
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch(apiUrl('/api/club/claim-reward'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (resp.status === 404 || !isJsonResponse(resp)) {
      markBackendUnavailable();
      return { approved: true };
    }
    const data = (await resp.json().catch(() => ({}))) as {
      approved?: boolean;
      error?: string;
      verifiedPrice?: number;
    };
    if (resp.status >= 400 && resp.status < 500) {
      return { approved: false, error: data.error || 'रिवॉर्ड अनुरोध अस्वीकृत।' };
    }
    if (resp.ok && data.approved === false) {
      return { approved: false, error: data.error };
    }
    return { approved: true, verifiedPrice: data.verifiedPrice };
  } catch {
    // Offline or unreachable backend gracefully degrades to local enforcement
    return { approved: true };
  }
}

export const ClubService = {
  buildDefaultProfile(member: Member): PlayerProfile {
    return {
      accId: sanitizeId(member.accId),
      fullName: (member.fullName || 'Member').slice(0, 120),
      avatarUrl: member.avatarUrl || '',
      avatarFrame: member.avatarFrame || 'acc_medallion',
      xp: 0,
      level: 1,
      coins: 0,
      wins: 0,
      gamesPlayed: 0,
      giftsSent: 0,
      giftsReceived: 0,
      voiceMinutes: 0,
      streakDays: 0,
      attendanceHistory: [],
      rankTitle: 'नवांकुर (Rookie)',
      badges: ['welcome_star'],
      unlockedItems: [],
      activeEntryEffect: 'none',
      updatedAt: new Date().toISOString(),
    };
  },

  getCachedProfile(accId: string): PlayerProfile | null {
    const key = sanitizeId(accId);
    const mem = MEMORY_PROFILE_CACHE.get(key);
    if (mem) return mem;
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(`acc_player_profile_${key}`);
        if (raw) {
          const parsed = JSON.parse(raw) as PlayerProfile;
          if (parsed && parsed.accId) {
            MEMORY_PROFILE_CACHE.set(key, parsed);
            return parsed;
          }
        }
      } catch {
        // ignore storage parse failure
      }
    }
    return null;
  },

  cacheProfile(profile: PlayerProfile): void {
    const key = sanitizeId(profile.accId);
    MEMORY_PROFILE_CACHE.set(key, profile);
    if (typeof window !== 'undefined') {
      try {
        const compact: PlayerProfile =
          profile.avatarUrl && profile.avatarUrl.length > 50000
            ? { ...profile, avatarUrl: '' }
            : profile;
        window.localStorage.setItem(`acc_player_profile_${key}`, JSON.stringify(compact));
      } catch {
        // ignore quota errors
      }
    }
    const listeners = PROFILE_LISTENERS.get(key);
    if (listeners) {
      listeners.forEach((cb) => {
        try {
          cb(profile);
        } catch {
          // ignore
        }
      });
    }
  },

  async getOrCreatePlayerProfile(member: Member): Promise<PlayerProfile> {
    const docId = sanitizeId(member.accId);
    const local = this.getCachedProfile(docId);
    try {
      const snap = await Promise.race([
        getDoc(doc(db, PLAYER_PROFILES_COL, docId)),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500)),
      ]);
      if (snap && snap.exists()) {
        const data = snap.data() as PlayerProfile;
        if (local) {
          const localClaimKey = extractLocalDateKey(local.lastDailyClaimAt);
          const cloudClaimKey = extractLocalDateKey(data.lastDailyClaimAt);
          const localNewerClaim =
            Boolean(localClaimKey) && (!cloudClaimKey || localClaimKey > cloudClaimKey);
          const localUpdatedMs = local.updatedAt ? Date.parse(local.updatedAt) || 0 : 0;
          const cloudUpdatedMs = data.updatedAt ? Date.parse(data.updatedAt) || 0 : 0;
          if (localNewerClaim || (localUpdatedMs > cloudUpdatedMs && hasClaimedAttendanceToday(local) && !hasClaimedAttendanceToday(data))) {
            const merged: PlayerProfile = {
              ...data,
              xp: Math.max(data.xp || 0, local.xp || 0),
              coins: Math.max(data.coins || 0, local.coins || 0),
              streakDays: local.streakDays,
              lastDailyClaimAt: local.lastDailyClaimAt,
              attendanceHistory: Array.from(
                new Set([...(data.attendanceHistory || []), ...(local.attendanceHistory || [])])
              ).slice(-45),
              badges: Array.from(new Set([...(data.badges || []), ...(local.badges || [])])).slice(0, 30),
            };
            this.cacheProfile(merged);
            return merged;
          }
        }
        this.cacheProfile(data);
        return data;
      }
      if (local) return local;
      const initial = this.buildDefaultProfile(member);
      const clean = JSON.parse(JSON.stringify(initial)) as PlayerProfile;
      if (clean.avatarUrl && clean.avatarUrl.length > 300000) clean.avatarUrl = '';
      this.cacheProfile(clean);
      setDoc(doc(db, PLAYER_PROFILES_COL, docId), clean).catch((err) => {
        if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
      });
      return clean;
    } catch (err) {
      if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
      else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.GET, `${PLAYER_PROFILES_COL}/${docId}`);
      const fallback = local || this.buildDefaultProfile(member);
      this.cacheProfile(fallback);
      return fallback;
    }
  },

  subscribeToPlayerProfile(accId: string, onUpdate: (profile: PlayerProfile) => void): () => void {
    const docId = sanitizeId(accId);
    let setForUser = PROFILE_LISTENERS.get(docId);
    if (!setForUser) {
      setForUser = new Set();
      PROFILE_LISTENERS.set(docId, setForUser);
    }
    setForUser.add(onUpdate);

    const cached = MEMORY_PROFILE_CACHE.get(docId);
    if (cached) {
      onUpdate(cached);
    }

    const unsubSnap = onSnapshot(
      doc(db, PLAYER_PROFILES_COL, docId),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as PlayerProfile;
          this.cacheProfile(data);
        }
      },
      (err) => {
        if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
        else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.GET, `${PLAYER_PROFILES_COL}/${docId}`);
      }
    );

    return () => {
      setForUser?.delete(onUpdate);
      unsubSnap();
    };
  },

  async savePlayerProfile(profile: PlayerProfile): Promise<PlayerProfile> {
    const docId = sanitizeId(profile.accId);
    const levelInfo = computeLevelInfo(profile.xp);
    const badges = Array.from(new Set(profile.badges || ['welcome_star'])).slice(0, 30);
    if (profile.wins >= 1 && !badges.includes('first_win')) badges.push('first_win');
    if (profile.wins >= 5 && !badges.includes('game_champ')) badges.push('game_champ');
    if (profile.giftsSent >= 1 && !badges.includes('gift_giver')) badges.push('gift_giver');
    if (profile.streakDays >= 3 && !badges.includes('streak_hero')) badges.push('streak_hero');
    if (levelInfo.level >= 5 && !badges.includes('level_5')) badges.push('level_5');
    if (levelInfo.level >= 10 && !badges.includes('level_10')) badges.push('level_10');

    const updated: PlayerProfile = {
      ...profile,
      accId: docId,
      fullName: (profile.fullName || 'Member').slice(0, 120),
      level: levelInfo.level,
      rankTitle: levelInfo.rankTitle,
      badges: badges.slice(0, 30),
      coins: Math.max(0, Math.round(profile.coins)),
      xp: Math.max(0, Math.round(profile.xp)),
      updatedAt: new Date().toISOString(),
    };
    if (updated.avatarUrl && updated.avatarUrl.length > 300000) {
      updated.avatarUrl = '';
    }
    this.cacheProfile(updated);

    try {
      await Promise.race([
        setDoc(doc(db, PLAYER_PROFILES_COL, docId), JSON.parse(JSON.stringify(updated)), { merge: true }),
        new Promise<void>((resolve) => setTimeout(resolve, 2500)),
      ]);
    } catch (err) {
      if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
      else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.WRITE, `${PLAYER_PROFILES_COL}/${docId}`);
    }
    return updated;
  },

  async awardXpAndCoins(
    member: Member,
    xpDelta: number,
    coinsDelta: number,
    statIncrements?: Partial<Pick<PlayerProfile, 'wins' | 'gamesPlayed' | 'giftsSent' | 'giftsReceived' | 'voiceMinutes'>>,
    unlockBadge?: string
  ): Promise<{ profile: PlayerProfile; leveledUp: boolean }> {
    const current = await this.getOrCreatePlayerProfile(member);
    if (xpDelta > 0 || coinsDelta > 0) {
      const check = await verifyClubRewardWithServer({
        accId: current.accId,
        action: 'xp_coins',
        xpDelta: Math.max(0, Math.round(xpDelta)),
        coinsDelta: Math.max(0, Math.round(coinsDelta)),
      });
      if (!check.approved) {
        return { profile: current, leveledUp: false };
      }
    }

    const prevLevel = current.level;
    const nextBadges = [...(current.badges || ['welcome_star'])];
    if (unlockBadge && !nextBadges.includes(unlockBadge)) nextBadges.push(unlockBadge);

    const nextProfile: PlayerProfile = {
      ...current,
      fullName: member.fullName || current.fullName,
      xp: Math.max(0, current.xp + xpDelta),
      coins: Math.max(0, current.coins + coinsDelta),
      wins: current.wins + (statIncrements?.wins || 0),
      gamesPlayed: current.gamesPlayed + (statIncrements?.gamesPlayed || 0),
      giftsSent: current.giftsSent + (statIncrements?.giftsSent || 0),
      giftsReceived: current.giftsReceived + (statIncrements?.giftsReceived || 0),
      voiceMinutes: current.voiceMinutes + (statIncrements?.voiceMinutes || 0),
      badges: nextBadges,
    };

    const saved = await this.savePlayerProfile(nextProfile);
    return { profile: saved, leveledUp: saved.level > prevLevel };
  },

  async fetchWeeklyRewardsStatus(
    accId: string,
    existingProfile?: PlayerProfile | null,
    explicitLogin: boolean = false
  ): Promise<WeeklyRewardsStatus> {
    const cleanId = sanitizeId(accId).toUpperCase();
    const dateKey = getLocalDateKey();
    const yesterdayKey = getYesterdayLocalDateKey();

    const computeLocalFallback = (): WeeklyRewardsStatus => {
      const profile = existingProfile || this.getCachedProfile(cleanId);
      const claimedToday = hasClaimedAttendanceToday(profile);
      const lastClaimKey = extractLocalDateKey(profile?.lastDailyClaimAt);
      const isStreakAlive = Boolean(profile?.lastDailyClaimAt && (lastClaimKey === dateKey || lastClaimKey === yesterdayKey));
      const streakDays = isStreakAlive ? Math.max(1, profile?.streakDays || 1) : 0;
      const nextStreak = claimedToday ? Math.max(1, streakDays) : lastClaimKey === yesterdayKey ? Math.max(1, streakDays) + 1 : 1;
      const currentCycleDay = ((nextStreak - 1) % 7) + 1;
      const completedDays = claimedToday ? currentCycleDay : (nextStreak - 1) % 7;
      return {
        accId: cleanId,
        dateKey,
        claimedToday,
        shouldShowPopup: !claimedToday,
        streakDays,
        currentCycleDay,
        completedDays,
        lastClaimDate: lastClaimKey || null,
        lastMysteryCoins: null,
      };
    };

    if (typeof fetch !== 'function' || getCachedBackendAvailability() === false) {
      return computeLocalFallback();
    }

    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      const query = new URLSearchParams({
        accId: cleanId,
        dateKey,
        ...(explicitLogin ? { explicitLogin: '1' } : {}),
      });
      const resp = await fetch(apiUrl(`/api/club/weekly-rewards?${query.toString()}`), { signal: controller.signal });
      clearTimeout(timer);
      if (resp.status === 404 || !isJsonResponse(resp)) {
        markBackendUnavailable();
        return computeLocalFallback();
      }
      if (resp.ok) {
        const data = (await resp.json()) as Partial<WeeklyRewardsStatus> & { ok?: boolean };
        if (data.ok) {
          const localFallback = computeLocalFallback();
          const claimedToday = Boolean(data.claimedToday || localFallback.claimedToday);
          const serverStreak = Number(data.streakDays || 0);
          const preferProfileStreak = localFallback.streakDays > serverStreak;
          const resolvedStreak = Math.max(serverStreak, localFallback.streakDays);
          const resolvedCycleDay = preferProfileStreak
            ? localFallback.currentCycleDay
            : Number(data.currentCycleDay || localFallback.currentCycleDay || 1);
          const resolvedCompletedDays = claimedToday
            ? resolvedCycleDay
            : preferProfileStreak
            ? localFallback.completedDays
            : Number(data.completedDays ?? localFallback.completedDays ?? 0);
          return {
            accId: cleanId,
            dateKey,
            claimedToday,
            shouldShowPopup: !claimedToday && (explicitLogin || Boolean(data.shouldShowPopup)),
            streakDays: resolvedStreak,
            currentCycleDay: resolvedCycleDay,
            completedDays: resolvedCompletedDays,
            lastClaimDate: localFallback.lastClaimDate || data.lastClaimDate || null,
            lastMysteryCoins: data.lastMysteryCoins ?? null,
          };
        }
      }
    } catch {
      // Fallback smoothly to profile status
    }
    return computeLocalFallback();
  },

  async dismissWeeklyPopupToday(accId: string): Promise<void> {
    const cleanId = sanitizeId(accId).toUpperCase();
    const dateKey = getLocalDateKey();
    if (typeof fetch !== 'function' || getCachedBackendAvailability() === false) return;
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 2500);
      await fetch(apiUrl('/api/club/weekly-rewards/dismiss'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accId: cleanId, dateKey }),
        signal: controller.signal,
      });
      clearTimeout(timer);
    } catch {
      // ignore offline
    }
  },

  async claimWeeklyReward(member: Member): Promise<{
    profile: PlayerProfile;
    alreadyClaimed: boolean;
    reward: DailyAttendanceReward | null;
    coinsAwarded: number;
    xpAwarded: number;
    isMysteryGift: boolean;
    leveledUp: boolean;
    error?: string;
  }> {
    const current = await this.getOrCreatePlayerProfile(member);
    if (hasClaimedAttendanceToday(current)) {
      return {
        profile: current,
        alreadyClaimed: true,
        reward: null,
        coinsAwarded: 0,
        xpAwarded: 0,
        isMysteryGift: false,
        leveledUp: false,
      };
    }

    const todayKey = getLocalDateKey();
    const yesterdayKey = getYesterdayLocalDateKey();

    const lastClaimKey = extractLocalDateKey(current.lastDailyClaimAt);

    const continuedStreak = lastClaimKey === yesterdayKey;
    let nextStreak = continuedStreak ? Math.max(1, current.streakDays || 0) + 1 : 1;
    let cycleIndex = (nextStreak - 1) % DAILY_ATTENDANCE_REWARDS.length;
    const baseReward = DAILY_ATTENDANCE_REWARDS[cycleIndex];
    let coinsAwarded = baseReward.coins;
    let xpAwarded = baseReward.xp;
    let isMysteryGift = Boolean(baseReward.isMilestone);
    let rewardDay = baseReward.day;

    if (typeof fetch === 'function' && getCachedBackendAvailability() !== false) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 4000);
        const resp = await fetch(apiUrl('/api/club/weekly-rewards/claim'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            accId: current.accId,
            dateKey: todayKey,
            expectedStreak: nextStreak,
            lastClaimDate: lastClaimKey || undefined,
          }),
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (resp.status === 404 || !isJsonResponse(resp)) {
          markBackendUnavailable();
          if (isMysteryGift) {
            const pool = [60, 75, 90, 100, 125, 150];
            coinsAwarded = pool[Math.floor(Math.random() * pool.length)];
          }
        } else {
          const data = (await resp.json().catch(() => ({}))) as {
            approved?: boolean;
            alreadyClaimed?: boolean;
            day?: number;
            coinsAwarded?: number;
            xpAwarded?: number;
            isMysteryGift?: boolean;
            streakDays?: number;
            error?: string;
          };
          if (resp.status === 409 || data.alreadyClaimed || data.approved === false) {
            const synced = await this.savePlayerProfile({
              ...current,
              lastDailyClaimAt: current.lastDailyClaimAt || new Date().toISOString(),
              attendanceHistory: Array.from(new Set([...(current.attendanceHistory || []), todayKey])).slice(-45),
            });
            return {
              profile: synced,
              alreadyClaimed: true,
              reward: null,
              coinsAwarded: 0,
              xpAwarded: 0,
              isMysteryGift: false,
              leveledUp: false,
              error: data.error,
            };
          }
          if (resp.ok && data.approved) {
            const serverStreak = Number(data.streakDays || 0);
            if (serverStreak >= nextStreak) {
              if (typeof data.coinsAwarded === 'number') coinsAwarded = data.coinsAwarded;
              if (typeof data.xpAwarded === 'number') xpAwarded = data.xpAwarded;
              if (typeof data.day === 'number') {
                rewardDay = data.day;
                cycleIndex = Math.max(0, Math.min(DAILY_ATTENDANCE_REWARDS.length - 1, rewardDay - 1));
              }
              nextStreak = serverStreak;
              isMysteryGift = Boolean(data.isMysteryGift);
            } else if (isMysteryGift) {
              const pool = [60, 75, 90, 100, 125, 150];
              coinsAwarded = pool[Math.floor(Math.random() * pool.length)];
            }
          }
        }
      } catch {
        // Offline / fallback uses computed reward
        if (isMysteryGift) {
          const pool = [60, 75, 90, 100, 125, 150];
          coinsAwarded = pool[Math.floor(Math.random() * pool.length)];
        }
      }
    } else if (isMysteryGift) {
      const pool = [60, 75, 90, 100, 125, 150];
      coinsAwarded = pool[Math.floor(Math.random() * pool.length)];
    }

    const prevLevel = current.level;
    const history = Array.from(new Set([...(current.attendanceHistory || []), todayKey])).slice(-45);
    const nextBadges = [...(current.badges || ['welcome_star'])];
    if (nextStreak >= 3 && !nextBadges.includes('streak_hero')) {
      nextBadges.push('streak_hero');
    }

    const resolvedReward: DailyAttendanceReward = {
      ...DAILY_ATTENDANCE_REWARDS[cycleIndex],
      day: rewardDay,
      coins: coinsAwarded,
      xp: xpAwarded,
    };

    const saved = await this.savePlayerProfile({
      ...current,
      fullName: member.fullName || current.fullName,
      xp: current.xp + xpAwarded,
      coins: current.coins + coinsAwarded,
      streakDays: nextStreak,
      lastDailyClaimAt: new Date().toISOString(),
      attendanceHistory: history,
      badges: nextBadges,
    });

    return {
      profile: saved,
      alreadyClaimed: false,
      reward: resolvedReward,
      coinsAwarded,
      xpAwarded,
      isMysteryGift,
      leveledUp: saved.level > prevLevel,
    };
  },

  async claimDailyAttendance(member: Member): Promise<{
    profile: PlayerProfile;
    alreadyClaimed: boolean;
    reward: DailyAttendanceReward | null;
    leveledUp: boolean;
  }> {
    const res = await this.claimWeeklyReward(member);
    return {
      profile: res.profile,
      alreadyClaimed: res.alreadyClaimed,
      reward: res.reward,
      leveledUp: res.leveledUp,
    };
  },

  async claimDailySpinReward(
    member: Member,
    xpDelta: number,
    coinsDelta: number
  ): Promise<{ profile: PlayerProfile; approved: boolean; error?: string }> {
    const current = await this.getOrCreatePlayerProfile(member);
    const guard = await verifyClubRewardWithServer({
      accId: current.accId,
      action: 'daily_spin',
    });
    if (!guard.approved) {
      return { profile: current, approved: false, error: guard.error };
    }
    const saved = await this.savePlayerProfile({
      ...current,
      xp: current.xp + Math.max(0, Math.min(250, Math.round(xpDelta))),
      coins: current.coins + Math.max(0, Math.min(300, Math.round(coinsDelta))),
      lastSpinAt: new Date().toISOString(),
    });
    return { profile: saved, approved: true };
  },

  async fetchDailyVoiceActivity(accId: string): Promise<DailyVoiceActivityStatus> {
    const cleanId = sanitizeId(accId).toUpperCase();
    const dateKey = getLocalDateKey();
    const storageKey = `acc_daily_voice_${cleanId}_${dateKey}`;

    const buildStatus = (voiceSeconds: number, claimedToday: boolean): DailyVoiceActivityStatus => {
      const goalSeconds = 1800;
      const clamped = Math.max(0, Math.round(voiceSeconds));
      return {
        accId: cleanId,
        dateKey,
        voiceSeconds: clamped,
        goalSeconds,
        goalMinutes: 30,
        progressPct: Math.min(100, Math.round((clamped / goalSeconds) * 100)),
        goalMet: clamped >= goalSeconds,
        claimedToday,
        bonusCoins: 50,
        bonusXp: 60,
      };
    };

    let localSec = 0;
    let localClaimed = false;
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem(storageKey) : null;
      if (raw) {
        const parsed = JSON.parse(raw) as { seconds?: number; claimed?: boolean };
        localSec = Math.max(0, Number(parsed.seconds || 0));
        localClaimed = Boolean(parsed.claimed);
      }
    } catch {}

    if (typeof fetch === 'function' && getCachedBackendAvailability() !== false) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3000);
        const resp = await fetch(
          apiUrl(`/api/voice/daily-activity?accId=${encodeURIComponent(cleanId)}&dateKey=${encodeURIComponent(dateKey)}`),
          { signal: controller.signal }
        );
        clearTimeout(timer);
        if (resp.status === 404 || !isJsonResponse(resp)) {
          markBackendUnavailable();
        } else if (resp.ok) {
          const data = (await resp.json()) as Partial<DailyVoiceActivityStatus> & { ok?: boolean };
          if (data.ok) {
            const merged = buildStatus(
              Math.max(Number(data.voiceSeconds || 0), localSec),
              Boolean(data.claimedToday || localClaimed)
            );
            try {
              window.localStorage.setItem(
                storageKey,
                JSON.stringify({ seconds: merged.voiceSeconds, claimed: merged.claimedToday })
              );
            } catch {}
            return merged;
          }
        }
      } catch {}
    }

    return buildStatus(localSec, localClaimed);
  },

  async recordDailyVoiceHeartbeat(
    accId: string,
    roomId: string,
    deltaSeconds: number = 15
  ): Promise<DailyVoiceActivityStatus> {
    const cleanId = sanitizeId(accId).toUpperCase();
    const dateKey = getLocalDateKey();
    const storageKey = `acc_daily_voice_${cleanId}_${dateKey}`;
    const safeDelta = Math.max(1, Math.min(35, Math.round(deltaSeconds)));

    let localSec = 0;
    let localClaimed = false;
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem(storageKey) : null;
      if (raw) {
        const parsed = JSON.parse(raw) as { seconds?: number; claimed?: boolean };
        localSec = Math.max(0, Number(parsed.seconds || 0));
        localClaimed = Boolean(parsed.claimed);
      }
    } catch {}

    let nextSeconds = Math.min(86400, localSec + safeDelta);
    let nextClaimed = localClaimed;

    if (typeof fetch === 'function' && getCachedBackendAvailability() !== false) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3000);
        const resp = await fetch(apiUrl('/api/voice/daily-activity/heartbeat'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accId: cleanId, roomId, dateKey, deltaSeconds: safeDelta }),
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (resp.status === 404 || !isJsonResponse(resp)) {
          markBackendUnavailable();
        } else if (resp.ok) {
          const data = (await resp.json()) as Partial<DailyVoiceActivityStatus> & { ok?: boolean };
          if (data.ok) {
            nextSeconds = Math.max(Number(data.voiceSeconds || 0), nextSeconds);
            nextClaimed = Boolean(data.claimedToday || nextClaimed);
          }
        }
      } catch {}
    }

    const goalSeconds = 1800;
    const status: DailyVoiceActivityStatus = {
      accId: cleanId,
      dateKey,
      voiceSeconds: nextSeconds,
      goalSeconds,
      goalMinutes: 30,
      progressPct: Math.min(100, Math.round((nextSeconds / goalSeconds) * 100)),
      goalMet: nextSeconds >= goalSeconds,
      claimedToday: nextClaimed,
      bonusCoins: 50,
      bonusXp: 60,
    };

    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({ seconds: status.voiceSeconds, claimed: status.claimedToday })
      );
      window.dispatchEvent(new CustomEvent('acc:voice-activity-updated', { detail: status }));
    } catch {}

    return status;
  },

  async claimDailyVoiceBonus(member: Member): Promise<{
    approved: boolean;
    alreadyClaimed?: boolean;
    coinsAwarded: number;
    xpAwarded: number;
    profile: PlayerProfile;
    status: DailyVoiceActivityStatus;
    error?: string;
  }> {
    const cleanId = sanitizeId(member.accId).toUpperCase();
    const dateKey = getLocalDateKey();
    const storageKey = `acc_daily_voice_${cleanId}_${dateKey}`;
    const currentProfile = await this.getOrCreatePlayerProfile(member);
    const currentStatus = await this.fetchDailyVoiceActivity(cleanId);

    if (currentStatus.claimedToday) {
      return {
        approved: false,
        alreadyClaimed: true,
        coinsAwarded: 0,
        xpAwarded: 0,
        profile: currentProfile,
        status: currentStatus,
        error: 'आज का Daily Voice Activity रिवॉर्ड पहले ही Claim हो चुका है!',
      };
    }

    let coinsAwarded = 50;
    let xpAwarded = 60;
    let verifiedStatus = currentStatus;

    if (typeof fetch === 'function' && getCachedBackendAvailability() !== false) {
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        const resp = await fetch(apiUrl('/api/voice/daily-activity/claim'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ accId: cleanId, dateKey }),
          signal: controller.signal,
        });
        clearTimeout(timer);
        if (resp.status === 404 || !isJsonResponse(resp)) {
          markBackendUnavailable();
          if (!currentStatus.goalMet) {
            return {
              approved: false,
              coinsAwarded: 0,
              xpAwarded: 0,
              profile: currentProfile,
              status: currentStatus,
              error: '30 मिनट पूरे होने के बाद ही कॉइन्स Claim कर सकते हैं।',
            };
          }
        } else {
          const data = (await resp.json().catch(() => ({}))) as {
            approved?: boolean;
            alreadyClaimed?: boolean;
            coinsAwarded?: number;
            xpAwarded?: number;
            status?: DailyVoiceActivityStatus;
            error?: string;
          };
          if (!resp.ok || data.approved === false) {
            return {
              approved: false,
              alreadyClaimed: Boolean(data.alreadyClaimed),
              coinsAwarded: 0,
              xpAwarded: 0,
              profile: currentProfile,
              status: data.status || currentStatus,
              error: data.error || '30 मिनट पूरे होने के बाद ही कॉइन्स Claim कर सकते हैं।',
            };
          }
          if (typeof data.coinsAwarded === 'number') coinsAwarded = data.coinsAwarded;
          if (typeof data.xpAwarded === 'number') xpAwarded = data.xpAwarded;
          if (data.status) verifiedStatus = data.status;
        }
      } catch {
        if (!currentStatus.goalMet) {
          return {
            approved: false,
            coinsAwarded: 0,
            xpAwarded: 0,
            profile: currentProfile,
            status: currentStatus,
            error: '30 मिनट पूरे होने के बाद ही कॉइन्स Claim कर सकते हैं।',
          };
        }
      }
    } else if (!currentStatus.goalMet) {
      return {
        approved: false,
        coinsAwarded: 0,
        xpAwarded: 0,
        profile: currentProfile,
        status: currentStatus,
        error: '30 मिनट पूरे होने के बाद ही कॉइन्स Claim कर सकते हैं।',
      };
    }

    const updatedStatus: DailyVoiceActivityStatus = {
      ...verifiedStatus,
      claimedToday: true,
      goalMet: true,
      progressPct: 100,
    };

    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({ seconds: Math.max(1800, updatedStatus.voiceSeconds), claimed: true })
      );
      window.dispatchEvent(new CustomEvent('acc:voice-activity-updated', { detail: updatedStatus }));
    } catch {}

    const rewardRes = await this.awardXpAndCoins(
      member,
      xpAwarded,
      coinsAwarded,
      { voiceMinutes: 30 },
      'voice_host'
    );

    return {
      approved: true,
      alreadyClaimed: false,
      coinsAwarded,
      xpAwarded,
      profile: rewardRes.profile,
      status: updatedStatus,
    };
  },

  async purchaseCoinShopItem(
    member: Member,
    itemId: string
  ): Promise<{
    ok: boolean;
    alreadyOwned?: boolean;
    insufficientCoins?: boolean;
    equippedFrame?: AvatarFrameType;
    profile: PlayerProfile;
    item?: CoinShopItem;
  }> {
    const item = COIN_SHOP_ITEMS.find((x) => x.id === itemId);
    const current = await this.getOrCreatePlayerProfile(member);
    if (!item) {
      return { ok: false, profile: current };
    }

    const priceCheck = await verifyClubRewardWithServer({
      accId: current.accId,
      action: 'coin_shop_purchase',
      itemId: item.id,
    });
    if (!priceCheck.approved) {
      return { ok: false, profile: current, item };
    }
    const verifiedPrice = typeof priceCheck.verifiedPrice === 'number' ? priceCheck.verifiedPrice : item.price;

    const unlocked = new Set<string>(current.unlockedItems || []);
    const isOwned = unlocked.has(item.id) || (item.category === 'badge' && (current.badges || []).includes(item.value));

    if (!isOwned && current.coins < verifiedPrice) {
      return { ok: false, insufficientCoins: true, profile: current, item };
    }

    const nextCoins = isOwned ? current.coins : Math.max(0, current.coins - verifiedPrice);
    unlocked.add(item.id);

    const nextBadges = [...(current.badges || ['welcome_star'])];
    if (item.category === 'badge' && !nextBadges.includes(item.value)) {
      nextBadges.push(item.value);
    }

    const nextFrame: AvatarFrameType =
      item.category === 'frame' ? (item.value as AvatarFrameType) : current.avatarFrame || member.avatarFrame || 'acc_medallion';

    const nextEntryEffect = item.category === 'effect' ? item.value : current.activeEntryEffect || 'none';

    const saved = await this.savePlayerProfile({
      ...current,
      fullName: member.fullName || current.fullName,
      coins: nextCoins,
      badges: nextBadges,
      unlockedItems: Array.from(unlocked).slice(0, 40),
      avatarFrame: nextFrame,
      activeEntryEffect: nextEntryEffect,
    });

    return {
      ok: true,
      alreadyOwned: isOwned,
      equippedFrame: item.category === 'frame' ? (item.value as AvatarFrameType) : undefined,
      profile: saved,
      item,
    };
  },

  async creditOtherPlayerGift(targetAccId: string, targetName: string, xpBonus: number, coinBonus: number): Promise<void> {
    const docId = sanitizeId(targetAccId);
    try {
      const ref = doc(db, PLAYER_PROFILES_COL, docId);
      const snap = await getDoc(ref);
      if (snap.exists()) {
        const cur = snap.data() as PlayerProfile;
        const info = computeLevelInfo(cur.xp + xpBonus);
        await updateDoc(ref, {
          xp: cur.xp + xpBonus,
          level: info.level,
          rankTitle: info.rankTitle,
          coins: cur.coins + coinBonus,
          giftsReceived: (cur.giftsReceived || 0) + 1,
          updatedAt: new Date().toISOString(),
        });
      } else {
        const info = computeLevelInfo(xpBonus);
        const fresh: PlayerProfile = {
          accId: docId,
          fullName: (targetName || 'Member').slice(0, 120),
          xp: xpBonus,
          level: info.level,
          coins: coinBonus,
          wins: 0,
          gamesPlayed: 0,
          giftsSent: 0,
          giftsReceived: 1,
          voiceMinutes: 0,
          streakDays: 0,
          rankTitle: info.rankTitle,
          badges: ['welcome_star'],
          updatedAt: new Date().toISOString(),
        };
        await setDoc(ref, fresh);
      }
    } catch (err) {
      if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
      else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.WRITE, `${PLAYER_PROFILES_COL}/${docId}`);
    }
  },

  subscribeToLeaderboard(onUpdate: (profiles: PlayerProfile[]) => void): () => void {
    return onSnapshot(
      query(collection(db, PLAYER_PROFILES_COL), limit(150)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as PlayerProfile)
          .sort((a, b) => (b.xp || 0) - (a.xp || 0))
          .slice(0, 50);
        onUpdate(list);
      },
      (err) => {
        if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
        else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.LIST, PLAYER_PROFILES_COL);
      }
    );
  },

  // =========================================================================
  // PARTY CLUB & VOICE ROOMS
  // =========================================================================
  subscribeToPartyRooms(onUpdate: (rooms: PartyRoom[]) => void): () => void {
    return onSnapshot(
      query(collection(db, PARTY_ROOMS_COL), limit(60)),
      (snap) => {
        const rooms = snap.docs
          .map((d) => d.data() as PartyRoom)
          .filter((r) => r.isActive)
          .sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime());
        onUpdate(rooms);
      },
      (err) => {
        if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
        else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.LIST, PARTY_ROOMS_COL);
      }
    );
  },

  async savePartyRoom(room: PartyRoom): Promise<boolean> {
    const docId = sanitizeId(room.id);
    const clean = JSON.parse(JSON.stringify({
      ...room,
      id: docId,
      title: (room.title || 'ACC Party Room').slice(0, 120),
      topic: (room.topic || '').slice(0, 240),
      hostName: (room.hostName || 'Host').slice(0, 120),
      hostAvatar: room.hostAvatar && room.hostAvatar.length > 300000 ? '' : room.hostAvatar || '',
      wallpaperId: (room.wallpaperId || 'castle_night').slice(0, 64),
      cinemaVideoUrl: (room.cinemaVideoUrl || '').slice(0, 480),
      cinemaPlaying: Boolean(room.cinemaPlaying),
      cinemaSeconds: Math.max(0, Math.min(86400, Math.round(Number(room.cinemaSeconds || 0)))),
      cinemaUpdatedAt: room.cinemaUpdatedAt ? String(room.cinemaUpdatedAt).slice(0, 64) : undefined,
      roomMode: room.roomMode || 'stage',
      seats: (room.seats || []).slice(0, 8).map((s) => ({
        ...s,
        avatarUrl: s.avatarUrl && s.avatarUrl.length > 120000 ? '' : s.avatarUrl || null,
      })),
      listeners: (room.listeners || []).slice(0, 100),
      updatedAt: new Date().toISOString(),
    }));
    try {
      await setDoc(doc(db, PARTY_ROOMS_COL, docId), clean, { merge: true });
      return true;
    } catch (err) {
      if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
      else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.WRITE, `${PARTY_ROOMS_COL}/${docId}`);
      return false;
    }
  },

  subscribeToAllPartyRooms(onUpdate: (rooms: PartyRoom[]) => void): () => void {
    return onSnapshot(
      query(collection(db, PARTY_ROOMS_COL), limit(100)),
      (snap) => {
        const rooms = snap.docs
          .map((d) => d.data() as PartyRoom)
          .sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime());
        onUpdate(rooms);
      },
      (err) => {
        if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
        else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.LIST, PARTY_ROOMS_COL);
      }
    );
  },

  subscribeToAllPlayerProfiles(onUpdate: (profiles: PlayerProfile[]) => void): () => void {
    return onSnapshot(
      query(collection(db, PLAYER_PROFILES_COL), limit(150)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as PlayerProfile)
          .sort((a, b) => (b.xp || 0) - (a.xp || 0));
        onUpdate(list);
      },
      (err) => {
        if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
        else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.LIST, PLAYER_PROFILES_COL);
      }
    );
  },

  async adminToggleRoomLock(room: PartyRoom, isLocked: boolean): Promise<boolean> {
    return this.savePartyRoom({ ...room, isLocked });
  },

  async adminClosePartyRoom(room: PartyRoom): Promise<boolean> {
    return this.savePartyRoom({ ...room, isActive: false });
  },

  async adminReopenPartyRoom(room: PartyRoom): Promise<boolean> {
    return this.savePartyRoom({ ...room, isActive: true });
  },

  async adminFinishGameMatch(match: MultiplayerGameMatch, winnerAccId?: string): Promise<boolean> {
    return this.saveGameMatch({
      ...match,
      status: 'finished',
      winnerAccId: winnerAccId || match.winnerAccId || match.hostAccId,
      updatedAt: new Date().toISOString(),
    });
  },

  async adminUpdatePlayerProfile(
    profile: PlayerProfile,
    updates: Partial<Pick<PlayerProfile, 'coins' | 'xp' | 'wins' | 'gamesPlayed' | 'streakDays'>>
  ): Promise<PlayerProfile> {
    const merged: PlayerProfile = {
      ...profile,
      coins: updates.coins !== undefined ? Math.max(0, Math.round(updates.coins)) : profile.coins,
      xp: updates.xp !== undefined ? Math.max(0, Math.round(updates.xp)) : profile.xp,
      wins: updates.wins !== undefined ? Math.max(0, Math.round(updates.wins)) : profile.wins,
      gamesPlayed: updates.gamesPlayed !== undefined ? Math.max(0, Math.round(updates.gamesPlayed)) : profile.gamesPlayed,
      streakDays: updates.streakDays !== undefined ? Math.max(0, Math.round(updates.streakDays)) : profile.streakDays,
    };
    return this.savePlayerProfile(merged);
  },

  async cleanupStaleClubData(maxAgeHours = 24): Promise<{ closedRooms: number; finishedMatches: number }> {
    const cutoff = Date.now() - maxAgeHours * 3600 * 1000;
    let closedRooms = 0;
    let finishedMatches = 0;
    try {
      const [roomSnap, matchSnap] = await Promise.all([
        getDocs(query(collection(db, PARTY_ROOMS_COL), limit(100))),
        getDocs(query(collection(db, GAME_MATCHES_COL), limit(100))),
      ]);
      for (const d of roomSnap.docs) {
        const r = d.data() as PartyRoom;
        const ts = Date.parse(r.updatedAt || r.createdAt || '');
        const occupiedSeats = (r.seats || []).filter((s) => Boolean(s.accId)).length;
        const listenerCount = (r.listeners || []).length;
        if (r.isActive && Number.isFinite(ts) && ts < cutoff && occupiedSeats <= 1 && listenerCount === 0) {
          const ok = await this.savePartyRoom({ ...r, isActive: false });
          if (ok) closedRooms += 1;
        }
      }
      for (const d of matchSnap.docs) {
        const m = d.data() as MultiplayerGameMatch;
        const ts = Date.parse(m.updatedAt || m.createdAt || '');
        if (m.status === 'waiting' && Number.isFinite(ts) && ts < cutoff) {
          const ok = await this.saveGameMatch({ ...m, status: 'finished' });
          if (ok) finishedMatches += 1;
        }
      }
    } catch (err) {
      if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
    }
    return { closedRooms, finishedMatches };
  },

  subscribeToPartyMessages(roomId: string, onUpdate: (messages: PartyRoomMessage[]) => void): () => void {
    const safeRoomId = sanitizeId(roomId);
    const q = query(collection(db, PARTY_MESSAGES_COL), where('roomId', '==', safeRoomId), limit(150));
    return onSnapshot(
      q,
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as PartyRoomMessage)
          .sort((a, b) => new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime())
          .slice(-80);
        onUpdate(list);
      },
      (err) => {
        if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
        else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.LIST, PARTY_MESSAGES_COL);
      }
    );
  },

  async sendPartyMessage(msg: PartyRoomMessage): Promise<boolean> {
    const docId = sanitizeId(msg.id);
    const clean = JSON.parse(JSON.stringify({
      ...msg,
      id: docId,
      roomId: sanitizeId(msg.roomId),
      text: (msg.text || '').slice(0, 1000),
      senderName: (msg.senderName || 'Member').slice(0, 120),
    }));
    try {
      await setDoc(doc(db, PARTY_MESSAGES_COL, docId), clean);
      return true;
    } catch (err) {
      if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
      else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.WRITE, `${PARTY_MESSAGES_COL}/${docId}`);
      return false;
    }
  },

  // =========================================================================
  // WEBRTC VOICE SIGNALING (FIRESTORE)
  // =========================================================================
  async sendVoiceSignal(signal: VoiceSignal): Promise<void> {
    const docId = sanitizeId(signal.id);
    try {
      await setDoc(doc(db, VOICE_SIGNALS_COL, docId), {
        ...signal,
        id: docId,
        roomId: sanitizeId(signal.roomId),
        payload: signal.payload.slice(0, 19500),
      });
    } catch (err) {
      if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
      else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.WRITE, `${VOICE_SIGNALS_COL}/${docId}`);
    }
  },

  subscribeToVoiceSignals(
    roomId: string,
    myAccId: string,
    onSignal: (signal: VoiceSignal) => void
  ): () => void {
    const safeRoomId = sanitizeId(roomId);
    const safeMyId = sanitizeId(myAccId);
    const seen = new Set<string>();
    const cutoffMs = Date.now() - 120000; // ignore stale signals older than 2 minutes
    const q = query(
      collection(db, VOICE_SIGNALS_COL),
      where('roomId', '==', safeRoomId),
      where('toAccId', '==', safeMyId),
      limit(100)
    );
    return onSnapshot(
      q,
      (snap) => {
        snap.docChanges().forEach((change) => {
          if (change.type === 'added') {
            const sig = change.doc.data() as VoiceSignal;
            if (!seen.has(sig.id)) {
              seen.add(sig.id);
              const ts = Date.parse(sig.createdAt || '');
              if (!Number.isFinite(ts) || ts >= cutoffMs) {
                onSignal(sig);
              }
            }
          }
        });
      },
      (err) => {
        if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
        else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.LIST, VOICE_SIGNALS_COL);
      }
    );
  },

  // =========================================================================
  // MULTIPLAYER GAMES
  // =========================================================================
  subscribeToGameMatches(onUpdate: (matches: MultiplayerGameMatch[]) => void): () => void {
    return onSnapshot(
      query(collection(db, GAME_MATCHES_COL), limit(80)),
      (snap) => {
        const list = snap.docs
          .map((d) => d.data() as MultiplayerGameMatch)
          .sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime())
          .slice(0, 40);
        onUpdate(list);
      },
      (err) => {
        if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
        else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.LIST, GAME_MATCHES_COL);
      }
    );
  },

  async saveGameMatch(match: MultiplayerGameMatch): Promise<boolean> {
    const docId = sanitizeId(match.id);
    const clean = JSON.parse(JSON.stringify({
      ...match,
      id: docId,
      title: (match.title || 'ACC Match').slice(0, 120),
      hostName: (match.hostName || 'Host').slice(0, 120),
      players: (match.players || []).slice(0, 4).map((p) => ({
        ...p,
        avatarUrl: p.avatarUrl && p.avatarUrl.length > 100000 ? '' : p.avatarUrl || '',
      })),
      boardState: (match.boardState || '{}').slice(0, 14500),
      updatedAt: new Date().toISOString(),
    }));
    try {
      await setDoc(doc(db, GAME_MATCHES_COL, docId), clean, { merge: true });
      return true;
    } catch (err) {
      if (isFirestoreQuotaError(err)) markFirestoreWritePaused(err);
      else if (isFirestorePermissionError(err)) handleFirestoreError(err, OperationType.WRITE, `${GAME_MATCHES_COL}/${docId}`);
      return false;
    }
  },

  async fetchTopPlayersOnce(): Promise<PlayerProfile[]> {
    try {
      const snap = await getDocs(query(collection(db, PLAYER_PROFILES_COL), limit(150)));
      return snap.docs
        .map((d) => d.data() as PlayerProfile)
        .sort((a, b) => (b.xp || 0) - (a.xp || 0))
        .slice(0, 20);
    } catch {
      return [];
    }
  },
};
