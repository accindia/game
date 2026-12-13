import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInAnonymously,
  updatePassword,
} from 'firebase/auth';
import { doc, setDoc } from 'firebase/firestore';
import { auth, db } from '../services/firebase';

export const FIREBASE_PROVIDERS_CONSOLE_URL =
  'https://console.firebase.google.com/project/gen-lang-client-0523377943/authentication/providers';

const ADMIN_OPERATORS_COL = 'admin_operators';

let emailProviderDisabled = false;
let anonProviderDisabled = false;
let adminSessionUid: string | null = null;

function sanitizeEmailHandle(rawId: string): string {
  const cleaned = String(rawId || 'member')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]/g, '_');
  return cleaned.length >= 2 ? cleaned.slice(0, 64) : `acc_${cleaned || 'user'}`;
}

export function getMemberAuthEmail(accId: string): string {
  return `acc_${sanitizeEmailHandle(accId)}@members.accindia.local`;
}

export function getAdminAuthEmail(): string {
  return 'admin_vault@accindia.local';
}

export function toFirebaseAuthPassword(rawPassword: string): string {
  const base = String(rawPassword || '').trim() || 'AccDefault2026';
  return `ACC#${base}#2026Auth!`;
}

function getAuthErrorCode(err: unknown): string {
  if (!err || typeof err !== 'object') return '';
  const code = (err as { code?: unknown }).code;
  return typeof code === 'string' ? code.toLowerCase() : '';
}

export function getFirebaseAuthDiagnostics() {
  return {
    currentUid: auth.currentUser?.uid ?? null,
    isAnonymous: Boolean(auth.currentUser?.isAnonymous),
    adminSessionUid,
    emailProviderDisabled,
    anonProviderDisabled,
    providersUrl: FIREBASE_PROVIDERS_CONSOLE_URL,
  };
}

export function isAdminAuthActive(): boolean {
  return Boolean(adminSessionUid && auth.currentUser?.uid === adminSessionUid);
}

export function clearAdminOperatorLocalMarker(): void {
  adminSessionUid = null;
}

async function signInAnonymouslySafe(): Promise<{
  uid: string | null;
  providerDisabled: boolean;
}> {
  if (auth.currentUser?.uid) {
    return { uid: auth.currentUser.uid, providerDisabled: false };
  }
  try {
    const cred = await signInAnonymously(auth);
    anonProviderDisabled = false;
    return { uid: cred.user.uid, providerDisabled: false };
  } catch (err) {
    const code = getAuthErrorCode(err);
    if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
      anonProviderDisabled = true;
      return { uid: null, providerDisabled: true };
    }
    return { uid: auth.currentUser?.uid ?? null, providerDisabled: anonProviderDisabled };
  }
}

export async function ensureAnonymousSessionIfUnauthenticated(): Promise<string | null> {
  if (auth.currentUser?.uid) return auth.currentUser.uid;
  const res = await signInAnonymouslySafe();
  return res.uid;
}

/**
 * Links a member account to a persistent Firebase Auth UID without any Google Sign-In.
 * Uses deterministic synthetic Email/Password (per ACC ID) with Anonymous Auth fallback.
 */
export async function ensureMemberFirebaseAuth(
  accId: string,
  rawPassword: string
): Promise<{ uid: string | null; providerDisabled: boolean; isAnonymous: boolean }> {
  const email = getMemberAuthEmail(accId);
  const fbPass = toFirebaseAuthPassword(rawPassword);

  if (auth.currentUser && (auth.currentUser.email || '').toLowerCase() === email.toLowerCase()) {
    adminSessionUid = null;
    return {
      uid: auth.currentUser.uid,
      providerDisabled: false,
      isAnonymous: false,
    };
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, email, fbPass);
    emailProviderDisabled = false;
    adminSessionUid = null;
    return { uid: cred.user.uid, providerDisabled: false, isAnonymous: false };
  } catch (signInErr) {
    const code = getAuthErrorCode(signInErr);
    if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
      emailProviderDisabled = true;
      const anon = await signInAnonymouslySafe();
      adminSessionUid = null;
      return {
        uid: anon.uid,
        providerDisabled: anon.providerDisabled,
        isAnonymous: Boolean(anon.uid),
      };
    }

    if (
      code === 'auth/user-not-found' ||
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/invalid-login-credentials'
    ) {
      try {
        const created = await createUserWithEmailAndPassword(auth, email, fbPass);
        emailProviderDisabled = false;
        adminSessionUid = null;
        return { uid: created.user.uid, providerDisabled: false, isAnonymous: false };
      } catch (createErr) {
        const createCode = getAuthErrorCode(createErr);
        if (createCode === 'auth/operation-not-allowed' || createCode === 'auth/admin-restricted-operation') {
          emailProviderDisabled = true;
        }
        // If email already existed with an older/changed password, bind a real Auth UID via anonymous session
        const anon = await signInAnonymouslySafe();
        adminSessionUid = null;
        return {
          uid: anon.uid,
          providerDisabled: emailProviderDisabled && anon.providerDisabled,
          isAnonymous: Boolean(anon.uid),
        };
      }
    }

    const anon = await signInAnonymouslySafe();
    adminSessionUid = null;
    return {
      uid: anon.uid,
      providerDisabled: emailProviderDisabled && anon.providerDisabled,
      isAnonymous: Boolean(anon.uid),
    };
  }
}

export async function updateMemberFirebaseAuthPassword(
  accId: string,
  newRawPassword: string
): Promise<boolean> {
  const email = getMemberAuthEmail(accId);
  const fbPass = toFirebaseAuthPassword(newRawPassword);
  try {
    if (auth.currentUser && (auth.currentUser.email || '').toLowerCase() === email.toLowerCase()) {
      await updatePassword(auth.currentUser, fbPass);
      return true;
    }
    const res = await ensureMemberFirebaseAuth(accId, newRawPassword);
    return Boolean(res.uid);
  } catch {
    return false;
  }
}

export async function ensureAdminAuthUidOnly(plainPasscode: string): Promise<{
  uid: string | null;
  providerDisabled: boolean;
}> {
  const adminEmail = getAdminAuthEmail();
  const fbAdminPass = toFirebaseAuthPassword(`ADMIN#${plainPasscode}`);

  if (auth.currentUser && (auth.currentUser.email || '').toLowerCase() === adminEmail) {
    adminSessionUid = auth.currentUser.uid;
    return { uid: auth.currentUser.uid, providerDisabled: false };
  }

  try {
    const cred = await signInWithEmailAndPassword(auth, adminEmail, fbAdminPass);
    emailProviderDisabled = false;
    adminSessionUid = cred.user.uid;
    return { uid: cred.user.uid, providerDisabled: false };
  } catch (err) {
    const code = getAuthErrorCode(err);
    if (code === 'auth/operation-not-allowed' || code === 'auth/admin-restricted-operation') {
      emailProviderDisabled = true;
      const anon = await signInAnonymouslySafe();
      if (anon.uid) adminSessionUid = anon.uid;
      return { uid: anon.uid, providerDisabled: anon.providerDisabled };
    }

    if (
      code === 'auth/user-not-found' ||
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/invalid-login-credentials'
    ) {
      try {
        const created = await createUserWithEmailAndPassword(auth, adminEmail, fbAdminPass);
        emailProviderDisabled = false;
        adminSessionUid = created.user.uid;
        return { uid: created.user.uid, providerDisabled: false };
      } catch (createErr) {
        const cCode = getAuthErrorCode(createErr);
        if (cCode === 'auth/operation-not-allowed' || cCode === 'auth/admin-restricted-operation') {
          emailProviderDisabled = true;
        }
        const anon = await signInAnonymouslySafe();
        if (anon.uid) adminSessionUid = anon.uid;
        return {
          uid: anon.uid,
          providerDisabled: emailProviderDisabled && anon.providerDisabled,
        };
      }
    }

    const anon = await signInAnonymouslySafe();
    if (anon.uid) adminSessionUid = anon.uid;
    return {
      uid: anon.uid,
      providerDisabled: emailProviderDisabled && anon.providerDisabled,
    };
  }
}

export async function claimAdminOperatorRecord(
  uid: string,
  proofDigest: string
): Promise<boolean> {
  if (!uid || !proofDigest) return false;
  try {
    await setDoc(doc(db, ADMIN_OPERATORS_COL, uid), {
      uid,
      proofDigest,
      grantedAt: new Date().toISOString(),
    });
    adminSessionUid = uid;
    return true;
  } catch (err) {
    console.warn('Could not claim admin_operators record:', err);
    return false;
  }
}

/**
 * Authenticates Admin into Firebase Auth (without Google Sign-In) and binds
 * /admin_operators/{uid} whose proofDigest is verified server-side against /admin_vault_proof/vault.
 */
export async function ensureAdminFirebaseSession(
  plainPasscode: string,
  proofDigest: string
): Promise<{ uid: string | null; operatorClaimed: boolean; providerDisabled: boolean }> {
  const authRes = await ensureAdminAuthUidOnly(plainPasscode);
  if (!authRes.uid) {
    return { uid: null, operatorClaimed: false, providerDisabled: authRes.providerDisabled };
  }
  const claimed = await claimAdminOperatorRecord(authRes.uid, proofDigest);
  return {
    uid: authRes.uid,
    operatorClaimed: claimed,
    providerDisabled: authRes.providerDisabled,
  };
}

export async function syncAdminFirebaseAuthPassword(
  newPlainPasscode: string,
  newProofDigest: string
): Promise<boolean> {
  try {
    const adminEmail = getAdminAuthEmail();
    const fbAdminPass = toFirebaseAuthPassword(`ADMIN#${newPlainPasscode}`);
    if (auth.currentUser && (auth.currentUser.email || '').toLowerCase() === adminEmail) {
      await updatePassword(auth.currentUser, fbAdminPass).catch(() => {});
    }
    const uid = auth.currentUser?.uid;
    if (!uid) return false;
    return await claimAdminOperatorRecord(uid, newProofDigest);
  } catch {
    return false;
  }
}
