import { Member } from '../types';

/**
 * Universal Privacy & Masking Utilities for ACC Profiles & Digital ID Cards
 * Strict Default Rule:
 * - On public / sponsor views, ONLY Full Name, User ID (accId), and @Username are CLEAR by default.
 * - ALL other details (Profile Pic, Mobile, WhatsApp, Email, Sponsor ID, City/State, Profile Link,
 *   Personal QR, Joining Date, Referral Bonus) remain HIDDEN/MASKED by default unless the user
 *   explicitly enables them in Privacy Controls.
 */

export function maskPhone(phone?: string | number): string {
  const clean = String(phone || '').replace(/\D/g, '');
  if (clean.length < 4) return '+91 98••••••10';
  const start = clean.slice(0, 2);
  const end = clean.slice(-2);
  return `+91 ${start}••••••${end}`;
}

export function maskEmail(email?: string): string {
  if (!email || !email.includes('@')) return '•••••@•••.in';
  const [local, domain] = email.split('@');
  if (local.length <= 2) {
    return `${local[0] || 'm'}••••@${domain}`;
  }
  return `${local.slice(0, 2)}••••@${domain}`;
}

export function maskName(fullName?: string): string {
  if (!fullName) return 'सदस्य';
  const parts = fullName.trim().split(/\s+/);
  return parts
    .map((p) => {
      if (p.length <= 2) return p;
      return `${p[0]}${'*'.repeat(Math.min(4, p.length - 1))}`;
    })
    .join(' ');
}

export function maskSponsorId(sponsorId?: string): string {
  if (!sponsorId) return 'ACC••••••';
  const clean = sponsorId.trim();
  if (clean.length <= 6) return `${clean.slice(0, 3)}***`;
  return `${clean.slice(0, 6)}••••`;
}

export function maskUsername(username?: string): string {
  if (!username) return '@user••••';
  const clean = username.startsWith('@') ? username.slice(1) : username;
  if (clean.length <= 3) return `@${clean[0]}••••`;
  return `@${clean.slice(0, 2)}••••`;
}

export function maskUserId(accId?: string): string {
  if (!accId) return 'ACC••••••';
  const clean = accId.trim();
  if (clean.length <= 6) return clean;
  return `${clean.slice(0, 6)}••••${clean.slice(-2)}`;
}

/**
 * Returns formatted member display properties based on their PrivacySettings.
 * Default public visibility:
 *  - displayName: CLEAR unless showFullNamePublic === false
 *  - displayAccId: CLEAR unless showUserAccIdPublic === false
 *  - displayUsername: CLEAR unless showUsername === false
 *  - All other fields: MASKED/HIDDEN by default unless explicitly === true
 */
export function getMemberPrivacyDisplay(member: Member, isViewerSelf: boolean = false) {
  const p = member.privacySettings || {};

  // 1. Profile Picture (DEFAULT: HIDDEN for public unless showProfilePic === true)
  const isProfilePicPublic = p.showProfilePic === true;
  const avatarUrl = isViewerSelf || isProfilePicPublic ? member.avatarUrl : undefined;

  // 2. Full Name (DEFAULT: CLEAR unless showFullNamePublic === false)
  const isNamePublic = p.showFullNamePublic !== false;
  const displayName = isViewerSelf || isNamePublic ? member.fullName : maskName(member.fullName);

  // 3. Username (DEFAULT: CLEAR unless showUsername === false)
  const isUsernamePublic = p.showUsername !== false;
  const rawUsername = (member.username || member.accId).replace(/^@/, '');
  const displayUsername = isViewerSelf || isUsernamePublic ? `@${rawUsername}` : maskUsername(rawUsername);

  // 4. ACC User ID (DEFAULT: CLEAR unless showUserAccIdPublic === false)
  const isAccIdPublic = p.showUserAccIdPublic !== false;
  const displayAccId = isViewerSelf || isAccIdPublic ? member.accId : maskUserId(member.accId);

  // 5. Mobile (DEFAULT: MASKED unless showMobile === true)
  const isMobilePublic = p.showMobile === true;
  const displayMobile = isViewerSelf || isMobilePublic ? `+91 ${member.mobile}` : maskPhone(member.mobile);

  // 6. WhatsApp (DEFAULT: HIDDEN unless showWhatsapp === true)
  const isWhatsappPublic = p.showWhatsapp === true;

  // 7. Email (DEFAULT: MASKED unless showEmail === true)
  const isEmailPublic = p.showEmail === true;
  const displayEmail = isViewerSelf || isEmailPublic ? member.email : maskEmail(member.email);

  // 8. Sponsor ID & Sponsor Name (DEFAULT: MASKED unless showSponsorId === true)
  const isSponsorPublic = p.showSponsorId === true;
  const displaySponsorId =
    isViewerSelf || isSponsorPublic ? (member.sponsorId || 'ACC249ADMIN01') : maskSponsorId(member.sponsorId);
  const displaySponsorName =
    isViewerSelf || isSponsorPublic ? (member.sponsorName || 'ACC Sponsor') : maskName(member.sponsorName || 'ACC Sponsor');

  // 9. City / State (DEFAULT: HIDDEN unless showCity === true)
  const isCityPublic = p.showCity === true;
  const displayLocation =
    isViewerSelf || isCityPublic
      ? `${member.city || 'भारत'}${member.state ? `, ${member.state}` : ''}`
      : '🔒 गोपनीय (सुरक्षित)';

  // 10. Profile Link (DEFAULT: HIDDEN unless showProfileLink === true)
  const isProfileLinkPublic = p.showProfileLink === true;
  const displayProfileLink = isViewerSelf || isProfileLinkPublic ? member.profileLink : undefined;

  // 11. Personal QR (DEFAULT: HIDDEN unless showPersonalQr === true)
  const isPersonalQrPublic = p.showPersonalQr === true;

  // 12. Joining / Payment Date (DEFAULT: HIDDEN unless showJoiningDatePublic === true)
  const isJoiningDatePublic = p.showJoiningDatePublic === true;
  const displayJoiningDate =
    isViewerSelf || isJoiningDatePublic ? (member.paymentDate || member.createdAt?.slice(0, 10) || 'सत्यापित') : '🔒 गोपनीय';

  // 13. Referral Bonus (DEFAULT: HIDDEN unless showReferralBonusPublic === true)
  const isReferralBonusPublic = p.showReferralBonusPublic === true;

  return {
    isProfilePicPublic,
    avatarUrl,
    isNamePublic,
    displayName,
    isUsernamePublic,
    displayUsername,
    isAccIdPublic,
    displayAccId,
    isMobilePublic,
    displayMobile,
    isWhatsappPublic,
    isEmailPublic,
    displayEmail,
    isSponsorPublic,
    displaySponsorId,
    displaySponsorName,
    isCityPublic,
    displayLocation,
    isProfileLinkPublic,
    displayProfileLink,
    isPersonalQrPublic,
    isJoiningDatePublic,
    displayJoiningDate,
    isReferralBonusPublic,
  };
}

/**
 * Compatibility wrapper for sponsor/public views where `isPublicMaskedView = true`
 * enforces strict masking (only fullName, accId, username clear by default) and exposes `showAvatar`.
 */
export function getPrivacySafeDisplay(member: Member, isPublicMaskedView: boolean = true) {
  const res = getMemberPrivacyDisplay(member, !isPublicMaskedView);
  return {
    ...res,
    showAvatar: !isPublicMaskedView || res.isProfilePicPublic,
  };
}

