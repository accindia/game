import 'dotenv/config';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fs from 'node:fs';
import crypto from 'node:crypto';
import net from 'node:net';
import http from 'node:http';
import { createGamesRouter, attachGamesWebSocket } from './server/gamesEngine.js';
import { createVoiceRouter, attachVoiceWebSocket } from './server/voiceEngine.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const BASE_DIR = path.resolve(__dirname);
const STATE_FILE = path.resolve(BASE_DIR, '.acc-server-state.json');

// Verify resolved path stays within project directory
if (!STATE_FILE.startsWith(BASE_DIR + path.sep)) {
  throw new Error('Invalid state file boundary');
}

interface ServerPersistedState {
  adminPasscodeHash: string | null;
  claimedAt: string | null;
  rewardLedger: Record<
    string,
    {
      lastAttendanceDate?: string;
      lastSpinDate?: string;
      lastPopupShownDate?: string;
      streakDays?: number;
      lastMysteryCoins?: number;
      hourlyGameWins?: number[];
    }
  >;
}

const WEEKLY_REWARD_SCHEDULE = [
  { day: 1, coins: 15, xp: 20, label: 'Day 1', isMysteryGift: false },
  { day: 2, coins: 20, xp: 25, label: 'Day 2', isMysteryGift: false },
  { day: 3, coins: 25, xp: 30, label: 'Day 3', isMysteryGift: false },
  { day: 4, coins: 30, xp: 40, label: 'Day 4', isMysteryGift: false },
  { day: 5, coins: 35, xp: 50, label: 'Day 5', isMysteryGift: false },
  { day: 6, coins: 40, xp: 60, label: 'Day 6', isMysteryGift: false },
  { day: 7, coins: 75, xp: 120, label: 'Day 7', isMysteryGift: true },
] as const;

const MYSTERY_GIFT_COIN_POOL = [60, 75, 90, 100, 125, 150];

function resolveDateKey(raw?: unknown): string {
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    return raw.trim();
  }
  return new Date().toISOString().slice(0, 10);
}

function getPreviousDateKey(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() - 1);
  return dt.toISOString().slice(0, 10);
}

function computeWeeklyStatus(
  userLedger: ServerPersistedState['rewardLedger'][string] | undefined,
  dateKey: string
) {
  const ledger = userLedger || {};
  const yesterdayKey = getPreviousDateKey(dateKey);
  const claimedToday = ledger.lastAttendanceDate === dateKey;
  const isStreakAlive =
    ledger.lastAttendanceDate === dateKey || ledger.lastAttendanceDate === yesterdayKey;
  const savedStreak = isStreakAlive ? Math.max(1, Number(ledger.streakDays || 1)) : 0;
  const nextStreak = claimedToday
    ? Math.max(1, savedStreak)
    : ledger.lastAttendanceDate === yesterdayKey
    ? Math.max(1, savedStreak) + 1
    : 1;
  const currentCycleDay = ((nextStreak - 1) % 7) + 1;
  const completedDays = claimedToday ? currentCycleDay : (nextStreak - 1) % 7;
  const shouldShowPopup = !claimedToday && ledger.lastPopupShownDate !== dateKey;

  return {
    dateKey,
    claimedToday,
    shouldShowPopup,
    streakDays: claimedToday ? Math.max(1, savedStreak) : savedStreak,
    nextStreak,
    currentCycleDay,
    completedDays,
    lastClaimDate: ledger.lastAttendanceDate || null,
    lastPopupShownDate: ledger.lastPopupShownDate || null,
    lastMysteryCoins: ledger.lastMysteryCoins || null,
    rewards: WEEKLY_REWARD_SCHEDULE,
  };
}

interface OtpChallengeRecord {
  id: string;
  target: string;
  otpHash: string;
  salt: string;
  expiresAt: number;
  attempts: number;
}

const SESSION_SIGNING_KEY = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const otpStore = new Map<string, OtpChallengeRecord>();
const revokedAdminTokens = new Set<string>();
let cachedGoogleCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

function readFirebaseProjectId(): string {
  try {
    const cfgPath = path.resolve(BASE_DIR, 'firebase-applet-config.json');
    if (cfgPath.startsWith(BASE_DIR + path.sep) && fs.existsSync(cfgPath)) {
      const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { projectId?: string };
      return String(parsed.projectId || '').trim();
    }
  } catch {
    // ignore
  }
  return '';
}

function loadServerState(): ServerPersistedState {
  try {
    if (fs.existsSync(STATE_FILE)) {
      const raw = fs.readFileSync(STATE_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<ServerPersistedState>;
      return {
        adminPasscodeHash: typeof parsed.adminPasscodeHash === 'string' ? parsed.adminPasscodeHash : null,
        claimedAt: typeof parsed.claimedAt === 'string' ? parsed.claimedAt : null,
        rewardLedger:
          parsed.rewardLedger && typeof parsed.rewardLedger === 'object' ? parsed.rewardLedger : {},
      };
    }
  } catch {
    // fallback to clean state
  }
  return { adminPasscodeHash: null, claimedAt: null, rewardLedger: {} };
}

function saveServerState(state: ServerPersistedState): void {
  try {
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), { mode: 0o600 });
  } catch {
    // non-fatal on read-only containers
  }
}

function hashSecretScrypt(secret: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(secret, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function verifySecretScrypt(secret: string, storedHash: string): boolean {
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexDigest] = parts;
  const derived = crypto.scryptSync(secret, salt, 64);
  const expected = Buffer.from(hexDigest, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function safeTimingEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function signAdminBearerToken(subject: string, ttlMs = 8 * 3600 * 1000): string {
  const jti = crypto.randomBytes(12).toString('hex');
  const payload = Buffer.from(
    JSON.stringify({ sub: subject, role: 'admin', jti, exp: Date.now() + ttlMs }),
    'utf-8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SIGNING_KEY).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyAdminBearerToken(token: string): { sub: string; jti: string; exp: number } | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payloadB64, sigB64] = parts;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SIGNING_KEY)
      .update(payloadB64)
      .digest('base64url');
    if (!safeTimingEqualStrings(sigB64, expectedSig)) return null;
    const decoded = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as {
      sub?: string;
      role?: string;
      jti?: string;
      exp?: number;
    };
    if (
      decoded.role !== 'admin' ||
      !decoded.sub ||
      !decoded.jti ||
      typeof decoded.exp !== 'number' ||
      decoded.exp < Date.now()
    ) {
      return null;
    }
    if (revokedAdminTokens.has(decoded.jti)) return null;
    return { sub: decoded.sub, jti: decoded.jti, exp: decoded.exp };
  } catch {
    return null;
  }
}

function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = String(req.headers.authorization || '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const verified = token ? verifyAdminBearerToken(token) : null;
  if (!verified) {
    res.status(401).json({ ok: false, error: 'अनधिकृत अनुरोध: कृपया पहले एडमिन लॉगिन करें।' });
    return;
  }
  (req as Request & { adminSession?: { sub: string; jti: string } }).adminSession = verified;
  next();
}

function isPrivateOrLoopbackHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (lower === 'localhost' || lower.endsWith('.local') || lower === 'metadata.google.internal') {
    return true;
  }
  const ipVer = net.isIP(hostname);
  if (ipVer === 4) {
    const octets = hostname.split('.').map((n) => parseInt(n, 10));
    if (octets[0] === 10 || octets[0] === 127 || octets[0] === 0) return true;
    if (octets[0] === 169 && octets[1] === 254) return true;
    if (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) return true;
    if (octets[0] === 192 && octets[1] === 168) return true;
  }
  if (ipVer === 6 && (lower === '::1' || lower.startsWith('fc') || lower.startsWith('fd') || lower.startsWith('fe80'))) {
    return true;
  }
  return false;
}

function validateOutboundHttpsUrl(rawUrl: string): URL | null {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return null;
    if (!parsed.hostname || isPrivateOrLoopbackHost(parsed.hostname)) return null;
    return parsed;
  } catch {
    return null;
  }
}

async function fetchGoogleSecureTokenCerts(): Promise<Record<string, string>> {
  if (cachedGoogleCerts && cachedGoogleCerts.expiresAt > Date.now()) {
    return cachedGoogleCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com'
  );
  if (!resp.ok) {
    throw new Error('Failed to load Google public certificates');
  }
  const certs = (await resp.json()) as Record<string, string>;
  cachedGoogleCerts = { certs, expiresAt: Date.now() + 3600 * 1000 };
  return certs;
}

async function verifyFirebaseGoogleIdToken(
  idToken: string
): Promise<{ email: string; emailVerified: boolean; uid: string } | null> {
  const projectId = readFirebaseProjectId();
  if (!projectId) return null;
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf-8')) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== 'RS256' || !header.kid) return null;

  const certs = await fetchGoogleSecureTokenCerts();
  const certPem = certs[header.kid];
  if (!certPem) return null;

  const signingInput = Buffer.from(`${headerB64}.${payloadB64}`, 'utf-8');
  const signature = Buffer.from(sigB64, 'base64url');
  const isValidSig = crypto.verify('RSA-SHA256', signingInput, certPem, signature);
  if (!isValidSig) return null;

  const claims = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf-8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
  };
  const nowSec = Math.floor(Date.now() / 1000);
  if (
    claims.aud !== projectId ||
    claims.iss !== `https://securetoken.google.com/${projectId}` ||
    !claims.sub ||
    typeof claims.exp !== 'number' ||
    claims.exp < nowSec ||
    typeof claims.iat !== 'number' ||
    claims.iat > nowSec + 300
  ) {
    return null;
  }
  return {
    email: String(claims.email || '').toLowerCase(),
    emailVerified: Boolean(claims.email_verified),
    uid: claims.sub,
  };
}

const SHOP_ITEM_PRICES: Record<string, { price: number; category: string }> = {
  'frame:royal_gold': { price: 120, category: 'frame' },
  'frame:neon_cyber': { price: 180, category: 'frame' },
  'frame:acc_kohinoor_diamond': { price: 350, category: 'frame' },
  'frame:acc_galaxy_supernova': { price: 450, category: 'frame' },
  'badge:coin_tycoon': { price: 150, category: 'badge' },
  'badge:party_star': { price: 200, category: 'badge' },
  'badge:vip_patron': { price: 400, category: 'badge' },
  'effect:starlight': { price: 160, category: 'effect' },
  'effect:fire_entry': { price: 240, category: 'effect' },
  'effect:royal_confetti': { price: 320, category: 'effect' },
};

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const port = parseInt(process.env.PORT || '3000', 10);

  const allowedOrigins = new Set<string>([
    'https://accindia.github.io',
    'http://localhost:3000',
    'https://localhost:3000',
    'http://127.0.0.1:3000',
  ]);
  const envAppUrl = (process.env.APP_URL || '').trim();
  if (envAppUrl) {
    try {
      allowedOrigins.add(new URL(envAppUrl).origin);
    } catch {
      // ignore invalid APP_URL
    }
  }

  app.use((req: Request, res: Response, next: NextFunction) => {
    const origin = String(req.headers.origin || '').trim();
    if (origin && allowedOrigins.has(origin)) {
      res.setHeader('Access-Control-Allow-Origin', origin);
      res.setHeader('Vary', 'Origin');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    }
    if (req.method === 'OPTIONS') {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  // Health checks
  app.get('/healthz', (_req: Request, res: Response) => {
    res.status(200).send('OK');
  });

  app.get('/_health', (_req: Request, res: Response) => {
    res.status(200).send('OK');
  });

  // Safe server capability check (returns booleans only, never exposes secret keys)
  app.get('/api/health', (_req: Request, res: Response) => {
    const state = loadServerState();
    const hasEnvPasscode = Boolean((process.env.ADMIN_PASSCODE || '').trim());
    const hasClaimedPasscode = Boolean(state.adminPasscodeHash);
    res.json({
      ok: true,
      integrations: {
        adminAuthConfigured: hasEnvPasscode || hasClaimedPasscode,
        adminNeedsSetup: !hasEnvPasscode && !hasClaimedPasscode,
        adminEnvControlled: hasEnvPasscode,
        adminGoogleOwnerConfigured: Boolean((process.env.ADMIN_OWNER_EMAIL || 'igc3483@gmail.com').trim()),
        razorpayConfigured: Boolean(
          (process.env.RAZORPAY_KEY_ID || '').trim() && (process.env.RAZORPAY_KEY_SECRET || '').trim()
        ),
        razorpayKeyId: (process.env.RAZORPAY_KEY_ID || '').trim() || undefined,
        bbpsConfigured: Boolean(
          validateOutboundHttpsUrl(process.env.BBPS_API_URL || '') && (process.env.BBPS_API_KEY || '').trim()
        ),
        emailOtpConfigured: Boolean((process.env.RESEND_API_KEY || '').trim()),
      },
    });
  });

  // =========================================================================
  // SERVER-SIDE ADMIN AUTHENTICATION (First-Run Claim + Env + Google Token)
  // =========================================================================
  app.get('/api/admin/status', (req: Request, res: Response) => {
    const state = loadServerState();
    const envPass = (process.env.ADMIN_PASSCODE || '').trim();
    const authHeader = String(req.headers.authorization || '');
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const session = token ? verifyAdminBearerToken(token) : null;

    res.json({
      ok: true,
      authenticated: Boolean(session),
      needsFirstRunSetup: !envPass && !state.adminPasscodeHash,
      envControlled: Boolean(envPass),
      googleLoginAllowed: Boolean((process.env.ADMIN_OWNER_EMAIL || 'igc3483@gmail.com').trim()),
    });
  });

  // Atomic one-time first-run setup when ADMIN_PASSCODE env is unset and no hash exists
  app.post('/api/admin/claim', (req: Request, res: Response) => {
    const envPass = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPass) {
      res.status(409).json({
        ok: false,
        error: 'सर्वर Secrets में ADMIN_PASSCODE पहले से सेट है। कृपया उसी पासवर्ड से लॉगिन करें।',
      });
      return;
    }
    const state = loadServerState();
    if (state.adminPasscodeHash) {
      res.status(409).json({
        ok: false,
        error: 'एडमिन पासवर्ड पहले से सेट किया जा चुका है। कृपया लॉगिन करें।',
      });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 6 || passcode.length > 128) {
      res.status(400).json({ ok: false, error: 'सुरक्षित एडमिन पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।' });
      return;
    }

    state.adminPasscodeHash = hashSecretScrypt(passcode);
    state.claimedAt = new Date().toISOString();
    saveServerState(state);

    const token = signAdminBearerToken('admin-root');
    res.json({ ok: true, token });
  });

  app.post('/api/admin/login', (req: Request, res: Response) => {
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (!passcode || passcode.length > 128) {
      res.status(400).json({ ok: false, error: 'कृपया वैध एडमिन पासवर्ड दर्ज करें।' });
      return;
    }

    const envPass = (process.env.ADMIN_PASSCODE || '').trim();
    const state = loadServerState();

    if (envPass) {
      if (!safeTimingEqualStrings(passcode, envPass)) {
        res.status(401).json({ ok: false, error: 'अमान्य एडमिन पासवर्ड! पहुँच अस्वीकृत।' });
        return;
      }
      res.json({ ok: true, token: signAdminBearerToken('admin-env') });
      return;
    }

    if (!state.adminPasscodeHash) {
      res.status(428).json({
        ok: false,
        needsFirstRunSetup: true,
        error: 'पहली बार एडमिन पासवर्ड सेट करना आवश्यक है।',
      });
      return;
    }

    if (!verifySecretScrypt(passcode, state.adminPasscodeHash)) {
      res.status(401).json({ ok: false, error: 'अमान्य एडमिन पासवर्ड! पहुँच अस्वीकृत।' });
      return;
    }

    res.json({ ok: true, token: signAdminBearerToken('admin-root') });
  });

  app.post('/api/admin/google-login', async (req: Request, res: Response) => {
    const allowedOwner = (process.env.ADMIN_OWNER_EMAIL || 'igc3483@gmail.com').trim().toLowerCase();
    if (!allowedOwner) {
      res.status(403).json({
        ok: false,
        error: 'सर्वर पर ADMIN_OWNER_EMAIL सेट नहीं है। कृपया एडमिन पासवर्ड से लॉगिन करें।',
      });
      return;
    }

    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    if (!idToken) {
      res.status(400).json({ ok: false, error: 'Google ID टोकन आवश्यक है।' });
      return;
    }

    try {
      const verified = await verifyFirebaseGoogleIdToken(idToken);
      if (!verified || !verified.emailVerified || verified.email !== allowedOwner) {
        res.status(403).json({
          ok: false,
          error: 'यह Google ईमेल अधिकृत एडमिन खाते से मेल नहीं खाता।',
        });
        return;
      }
      res.json({ ok: true, token: signAdminBearerToken(verified.email), email: verified.email });
    } catch {
      res.status(401).json({ ok: false, error: 'Google टोकन सत्यापन विफल रहा।' });
    }
  });

  app.post('/api/admin/change-password', requireAdminAuth, (req: Request, res: Response) => {
    const envPass = (process.env.ADMIN_PASSCODE || '').trim();
    if (envPass) {
      res.status(400).json({
        ok: false,
        error: 'ADMIN_PASSCODE सर्वर Secrets से नियंत्रित है; इसे AI Studio Secrets पैनल से बदलें।',
      });
      return;
    }

    const currentPasscode =
      typeof req.body?.currentPasscode === 'string' ? req.body.currentPasscode.trim() : '';
    const newPasscode = typeof req.body?.newPasscode === 'string' ? req.body.newPasscode.trim() : '';
    if (newPasscode.length < 6 || newPasscode.length > 128) {
      res.status(400).json({ ok: false, error: 'नया पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।' });
      return;
    }

    const state = loadServerState();
    if (!state.adminPasscodeHash || !verifySecretScrypt(currentPasscode, state.adminPasscodeHash)) {
      res.status(401).json({ ok: false, error: 'वर्तमान एडमिन पासवर्ड गलत है!' });
      return;
    }

    state.adminPasscodeHash = hashSecretScrypt(newPasscode);
    saveServerState(state);
    res.json({ ok: true });
  });

  app.post('/api/admin/logout', (req: Request, res: Response) => {
    const authHeader = String(req.headers.authorization || '');
    const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const verified = token ? verifyAdminBearerToken(token) : null;
    if (verified) {
      revokedAdminTokens.add(verified.jti);
    }
    res.json({ ok: true });
  });

  // =========================================================================
  // SERVER-SIDE OTP GENERATION, OPTIONAL EMAIL DISPATCH & VERIFICATION
  // =========================================================================
  app.post('/api/otp/send', async (req: Request, res: Response) => {
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().slice(0, 64) : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const channel = req.body?.channel === 'email' ? 'email' : 'whatsapp';
    if (!accId) {
      res.status(400).json({ ok: false, error: 'ACC ID आवश्यक है।' });
      return;
    }

    const otp = String(crypto.randomInt(100000, 1000000));
    const salt = crypto.randomBytes(12).toString('hex');
    const otpHash = crypto.createHash('sha256').update(`${salt}:${otp}`).digest('hex');
    const challengeId = `otp_${crypto.randomBytes(10).toString('hex')}`;

    otpStore.set(challengeId, {
      id: challengeId,
      target: accId.toUpperCase(),
      otpHash,
      salt,
      expiresAt: Date.now() + 10 * 60 * 1000,
      attempts: 0,
    });

    // Clean expired entries lazily
    const now = Date.now();
    for (const [k, v] of otpStore.entries()) {
      if (v.expiresAt < now) otpStore.delete(k);
    }

    const resendKey = (process.env.RESEND_API_KEY || '').trim();
    const fromEmail = (process.env.OTP_FROM_EMAIL || '').trim() || 'ACC Security <onboarding@resend.dev>';

    if (channel === 'email' && resendKey && email && email.includes('@')) {
      try {
        const mailResp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [email],
            subject: 'ACC खाता रिकवरी सुरक्षा कोड (OTP)',
            text: `नमस्ते, आपके ACC खाता (${accId}) का पासवर्ड रीसेट OTP कोड है: ${otp} (10 मिनट के लिए मान्य)। कृपया इसे किसी से साझा न करें।`,
          }),
        });
        if (!mailResp.ok) {
          res.status(502).json({ ok: false, error: 'ईमेल OTP भेजने में त्रुटि हुई।' });
          return;
        }
        res.json({ ok: true, challengeId, delivery: 'email' });
        return;
      } catch {
        res.status(502).json({ ok: false, error: 'ईमेल OTP गेटवे से संपर्क नहीं हो सका।' });
        return;
      }
    }

    // WhatsApp prefilled recovery fallback when automated email/SMS API isn't configured
    res.json({
      ok: true,
      challengeId,
      delivery: 'whatsapp_fallback',
      waDraftOtp: otp,
    });
  });

  app.post('/api/otp/verify', (req: Request, res: Response) => {
    const challengeId = typeof req.body?.challengeId === 'string' ? req.body.challengeId.trim() : '';
    const otp = typeof req.body?.otp === 'string' ? req.body.otp.trim() : '';
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().toUpperCase() : '';

    const rec = otpStore.get(challengeId);
    if (!rec || rec.target !== accId) {
      res.status(400).json({ ok: false, error: 'OTP सत्र अमान्य या समाप्त हो गया है। कृपया पुनः OTP प्राप्त करें।' });
      return;
    }
    if (rec.expiresAt < Date.now()) {
      otpStore.delete(challengeId);
      res.status(400).json({ ok: false, error: 'OTP की समय-सीमा (10 मिनट) समाप्त हो गई है।' });
      return;
    }
    if (rec.attempts >= 5) {
      otpStore.delete(challengeId);
      res.status(429).json({ ok: false, error: 'अधिक गलत प्रयास। कृपया नया OTP अनुरोध करें।' });
      return;
    }

    rec.attempts += 1;
    const candidateHash = crypto.createHash('sha256').update(`${rec.salt}:${otp}`).digest('hex');
    if (!safeTimingEqualStrings(candidateHash, rec.otpHash)) {
      res.status(401).json({
        ok: false,
        error: `गलत OTP कोड! शेष प्रयास: ${Math.max(0, 5 - rec.attempts)}`,
      });
      return;
    }

    otpStore.delete(challengeId);
    res.json({ ok: true, verified: true });
  });

  // =========================================================================
  // RAZORPAY SERVER-SIDE ORDER CREATION & SIGNATURE VERIFICATION
  // =========================================================================
  app.post('/api/payments/create-order', async (req: Request, res: Response) => {
    const keyId = (process.env.RAZORPAY_KEY_ID || '').trim();
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
    if (!keyId || !keySecret) {
      res.json({ ok: true, configured: false });
      return;
    }

    const amountInr = Math.max(1, Math.min(100000, Number(req.body?.amount || 249)));
    const receipt =
      typeof req.body?.receipt === 'string' && req.body.receipt.trim()
        ? req.body.receipt.trim().slice(0, 40)
        : `acc_${Date.now()}`;

    try {
      const authToken = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const rzpResp = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: Math.round(amountInr * 100),
          currency: 'INR',
          receipt,
        }),
      });
      const rzpData = (await rzpResp.json()) as { id?: string; amount?: number; currency?: string; error?: { description?: string } };
      if (!rzpResp.ok || !rzpData.id) {
        res.status(502).json({
          ok: false,
          configured: true,
          error: rzpData.error?.description || 'Razorpay ऑर्डर बनाने में समस्या आई।',
        });
        return;
      }
      res.json({
        ok: true,
        configured: true,
        keyId,
        orderId: rzpData.id,
        amount: rzpData.amount,
        currency: rzpData.currency || 'INR',
      });
    } catch {
      res.status(502).json({ ok: false, configured: true, error: 'Razorpay सर्वर से संपर्क नहीं हो सका।' });
    }
  });

  app.post('/api/payments/verify-signature', (req: Request, res: Response) => {
    const keySecret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
    if (!keySecret) {
      res.status(400).json({ ok: false, error: 'Razorpay सर्वर कुंजी कॉन्फ़िगर नहीं है।' });
      return;
    }
    const orderId = typeof req.body?.razorpay_order_id === 'string' ? req.body.razorpay_order_id.trim() : '';
    const paymentId = typeof req.body?.razorpay_payment_id === 'string' ? req.body.razorpay_payment_id.trim() : '';
    const signature = typeof req.body?.razorpay_signature === 'string' ? req.body.razorpay_signature.trim() : '';

    if (!orderId || !paymentId || !signature) {
      res.status(400).json({ ok: false, error: 'अपूर्ण Razorpay भुगतान विवरण।' });
      return;
    }

    const expected = crypto
      .createHmac('sha256', keySecret)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');

    if (!safeTimingEqualStrings(expected, signature)) {
      res.status(400).json({ ok: false, error: 'भुगतान हस्ताक्षर सत्यापन विफल रहा।' });
      return;
    }
    res.json({ ok: true, verified: true, paymentId, orderId });
  });

  // =========================================================================
  // BBPS / TELECOM RECHARGE API PROXY (WITH SSRF PROTECTION)
  // =========================================================================
  app.post('/api/recharge/dispatch', async (req: Request, res: Response) => {
    const bbpsUrlRaw = (process.env.BBPS_API_URL || '').trim();
    const bbpsKey = (process.env.BBPS_API_KEY || '').trim();
    const validatedUrl = bbpsUrlRaw ? validateOutboundHttpsUrl(bbpsUrlRaw) : null;

    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().slice(0, 64) : '';
    const serviceType = typeof req.body?.serviceType === 'string' ? req.body.serviceType.trim().slice(0, 64) : '';
    const operator = typeof req.body?.operator === 'string' ? req.body.operator.trim().slice(0, 80) : '';
    const accountNumber =
      typeof req.body?.accountNumber === 'string' ? req.body.accountNumber.trim().slice(0, 32) : '';
    const amount = Number(req.body?.amount || 0);

    if (!accId || !operator || !accountNumber || !Number.isFinite(amount) || amount < 10 || amount > 50000) {
      res.status(400).json({ ok: false, error: 'अमान्य रिचार्ज विवरण।' });
      return;
    }

    if (!validatedUrl || !bbpsKey) {
      res.json({
        ok: true,
        configured: false,
        mode: 'ledger_only',
        referenceId: `ACC${Date.now().toString().slice(-8)}`,
      });
      return;
    }

    try {
      const apiResp = await fetch(validatedUrl.toString(), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${bbpsKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          accId,
          serviceType,
          operator,
          accountNumber,
          amount,
          clientRef: `SWIS-${Date.now()}`,
        }),
      });
      const data = (await apiResp.json().catch(() => ({}))) as {
        transactionId?: string;
        referenceId?: string;
        status?: string;
        message?: string;
      };
      if (!apiResp.ok) {
        res.status(502).json({
          ok: false,
          configured: true,
          error: data.message || 'BBPS ऑपरेटर API से रिचार्ज विफल रहा।',
        });
        return;
      }
      res.json({
        ok: true,
        configured: true,
        mode: 'live_bbps',
        referenceId: data.referenceId || data.transactionId || `BBPS${Date.now().toString().slice(-8)}`,
      });
    } catch {
      res.status(502).json({
        ok: false,
        configured: true,
        error: 'BBPS API सर्वर तक पहुँच नहीं हो सकी।',
      });
    }
  });

  // =========================================================================
  // SERVER-VALIDATED WEEKLY REWARDS, GAME, ATTENDANCE, SPIN & COIN SHOP API
  // =========================================================================
  app.get('/api/club/weekly-rewards', (req: Request, res: Response) => {
    const accId = typeof req.query?.accId === 'string' ? req.query.accId.trim().toUpperCase().slice(0, 64) : '';
    if (!accId || accId.length < 3) {
      res.status(400).json({ ok: false, error: 'अमान्य ACC ID।' });
      return;
    }
    const dateKey = resolveDateKey(req.query?.dateKey);
    const explicitLogin = req.query?.explicitLogin === '1';
    const state = loadServerState();
    const status = computeWeeklyStatus(state.rewardLedger[accId], dateKey);
    res.json({
      ok: true,
      accId,
      ...status,
      shouldShowPopup: status.claimedToday ? false : explicitLogin ? true : status.shouldShowPopup,
    });
  });

  app.post('/api/club/weekly-rewards/dismiss', (req: Request, res: Response) => {
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().toUpperCase().slice(0, 64) : '';
    if (!accId || accId.length < 3) {
      res.status(400).json({ ok: false, error: 'अमान्य ACC ID।' });
      return;
    }
    const dateKey = resolveDateKey(req.body?.dateKey);
    const state = loadServerState();
    const userLedger = state.rewardLedger[accId] || {};
    userLedger.lastPopupShownDate = dateKey;
    state.rewardLedger[accId] = userLedger;
    saveServerState(state);
    res.json({ ok: true, accId, dateKey, shouldShowPopup: false });
  });

  app.post('/api/club/weekly-rewards/claim', (req: Request, res: Response) => {
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().toUpperCase().slice(0, 64) : '';
    if (!accId || accId.length < 3) {
      res.status(400).json({ ok: false, approved: false, error: 'अमान्य ACC ID।' });
      return;
    }
    const dateKey = resolveDateKey(req.body?.dateKey);
    const yesterdayKey = getPreviousDateKey(dateKey);
    const clientLastClaim =
      typeof req.body?.lastClaimDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.lastClaimDate.trim())
        ? req.body.lastClaimDate.trim()
        : '';
    const expectedStreak = Number(req.body?.expectedStreak || 0);
    const state = loadServerState();
    const userLedger = state.rewardLedger[accId] || {};
    if (!userLedger.lastAttendanceDate && clientLastClaim === yesterdayKey && expectedStreak >= 2 && expectedStreak <= 3650) {
      userLedger.lastAttendanceDate = clientLastClaim;
      userLedger.streakDays = expectedStreak - 1;
    }
    const status = computeWeeklyStatus(userLedger, dateKey);

    if (status.claimedToday) {
      res.status(409).json({
        ok: false,
        approved: false,
        alreadyClaimed: true,
        error: 'आज का Weekly Reward पहले ही Claim हो चुका है। कल फिर आएं!',
        ...status,
      });
      return;
    }

    const scheduleItem = WEEKLY_REWARD_SCHEDULE[status.currentCycleDay - 1] || WEEKLY_REWARD_SCHEDULE[0];
    const mysteryCoins = scheduleItem.isMysteryGift
      ? MYSTERY_GIFT_COIN_POOL[crypto.randomInt(0, MYSTERY_GIFT_COIN_POOL.length)]
      : scheduleItem.coins;

    userLedger.lastAttendanceDate = dateKey;
    userLedger.lastPopupShownDate = dateKey;
    userLedger.streakDays = status.nextStreak;
    if (scheduleItem.isMysteryGift) {
      userLedger.lastMysteryCoins = mysteryCoins;
    }
    state.rewardLedger[accId] = userLedger;
    saveServerState(state);

    const updatedStatus = computeWeeklyStatus(userLedger, dateKey);
    res.json({
      ok: true,
      approved: true,
      alreadyClaimed: false,
      day: scheduleItem.day,
      coinsAwarded: mysteryCoins,
      xpAwarded: scheduleItem.xp,
      isMysteryGift: scheduleItem.isMysteryGift,
      ...updatedStatus,
    });
  });

  app.post('/api/club/claim-reward', (req: Request, res: Response) => {
    const accId = typeof req.body?.accId === 'string' ? req.body.accId.trim().toUpperCase().slice(0, 64) : '';
    const action = typeof req.body?.action === 'string' ? req.body.action : '';
    if (!accId || accId.length < 3) {
      res.status(400).json({ ok: false, error: 'अमान्य ACC ID।' });
      return;
    }

    const state = loadServerState();
    const userLedger = state.rewardLedger[accId] || {};
    const todayKey = resolveDateKey(req.body?.dateKey);

    if (action === 'daily_attendance') {
      const status = computeWeeklyStatus(userLedger, todayKey);
      if (status.claimedToday) {
        res.status(409).json({ ok: false, approved: false, error: 'आज की उपस्थिति पहले ही दर्ज हो चुकी है।' });
        return;
      }
      const scheduleItem = WEEKLY_REWARD_SCHEDULE[status.currentCycleDay - 1] || WEEKLY_REWARD_SCHEDULE[0];
      const mysteryCoins = scheduleItem.isMysteryGift
        ? MYSTERY_GIFT_COIN_POOL[crypto.randomInt(0, MYSTERY_GIFT_COIN_POOL.length)]
        : scheduleItem.coins;
      userLedger.lastAttendanceDate = todayKey;
      userLedger.lastPopupShownDate = todayKey;
      userLedger.streakDays = status.nextStreak;
      if (scheduleItem.isMysteryGift) {
        userLedger.lastMysteryCoins = mysteryCoins;
      }
      state.rewardLedger[accId] = userLedger;
      saveServerState(state);
      res.json({
        ok: true,
        approved: true,
        day: scheduleItem.day,
        coinsAwarded: mysteryCoins,
        xpAwarded: scheduleItem.xp,
        isMysteryGift: scheduleItem.isMysteryGift,
        streakDays: status.nextStreak,
      });
      return;
    }

    if (action === 'daily_spin') {
      if (userLedger.lastSpinDate === todayKey) {
        res.status(409).json({ ok: false, approved: false, error: 'आज का डेली स्पिन पहले ही उपयोग किया जा चुका है।' });
        return;
      }
      userLedger.lastSpinDate = todayKey;
      state.rewardLedger[accId] = userLedger;
      saveServerState(state);
      res.json({ ok: true, approved: true });
      return;
    }

    if (action === 'game_win' || action === 'xp_coins') {
      const xpDelta = Number(req.body?.xpDelta || 0);
      const coinsDelta = Number(req.body?.coinsDelta || 0);
      if (!Number.isFinite(xpDelta) || !Number.isFinite(coinsDelta) || xpDelta < 0 || coinsDelta < 0 || xpDelta > 250 || coinsDelta > 300) {
        res.status(400).json({ ok: false, approved: false, error: 'रिवॉर्ड सीमा (XP/Coins Limit) से अधिक अनुरोध अस्वीकृत।' });
        return;
      }
      const oneHourAgo = Date.now() - 3600 * 1000;
      const recent = (userLedger.hourlyGameWins || []).filter((ts) => ts > oneHourAgo);
      if (recent.length >= 25) {
        res.status(429).json({ ok: false, approved: false, error: 'प्रति घंटा रिवॉर्ड सीमा पूर्ण हो गई है। कुछ देर बाद खेलें।' });
        return;
      }
      recent.push(Date.now());
      userLedger.hourlyGameWins = recent;
      state.rewardLedger[accId] = userLedger;
      saveServerState(state);
      res.json({ ok: true, approved: true });
      return;
    }

    if (action === 'coin_shop_purchase') {
      const itemId = typeof req.body?.itemId === 'string' ? req.body.itemId.trim() : '';
      const catalogItem = SHOP_ITEM_PRICES[itemId];
      if (!catalogItem) {
        res.status(400).json({ ok: false, approved: false, error: 'अमान्य कॉइन स्टोर आइटम।' });
        return;
      }
      res.json({ ok: true, approved: true, verifiedPrice: catalogItem.price });
      return;
    }

    res.status(400).json({ ok: false, approved: false, error: 'अमान्य रिवॉर्ड क्रिया।' });
  });

  // =========================================================================
  // LIVE MULTI-USER MULTIPLAYER GAMES & VOICE ROOMS API + WEBSOCKET (/ws/games & /ws/voice)
  // =========================================================================
  app.use('/api/games', createGamesRouter());
  attachGamesWebSocket(httpServer);
  app.use('/api/voice', createVoiceRouter());
  attachVoiceWebSocket(httpServer);

  // =========================================================================
  // VITE MIDDLEWARE (DEV) OR STATIC BUNDLE (PROD)
  // =========================================================================
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const hmrDisabled = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: !hmrDisabled,
        watch: hmrDisabled ? null : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(BASE_DIR, 'dist');
    const docsPath = path.resolve(BASE_DIR, 'docs');
    const staticPath = fs.existsSync(distPath) ? distPath : docsPath;

    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
    }
    if (fs.existsSync(docsPath)) {
      app.use('/docs', express.static(docsPath));
    }

    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.resolve(staticPath, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(200).send('Achievers Club Community is starting...');
      }
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Server startup failed:', err);
  process.exit(1);
});
