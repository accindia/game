const HASH_PREFIX = 'sha256$';

export function isPasswordHashed(stored?: string | null): boolean {
  return Boolean(stored && typeof stored === 'string' && stored.startsWith(HASH_PREFIX));
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function generateSaltHex(byteLength = 8): string {
  const arr = new Uint8Array(byteLength);
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(arr);
  } else {
    for (let i = 0; i < arr.length; i++) {
      arr[i] = Math.floor(Math.random() * 256);
    }
  }
  return bytesToHex(arr);
}

// Pure-JS SHA-256 fallback only when Web Crypto subtle is unavailable (e.g. non-secure context)
function fallbackSha256Hex(ascii: string): string {
  const rightRotate = (value: number, amount: number) => (value >>> amount) | (value << (32 - amount));
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = '';
  const words: number[] = [];
  const asciiBitLength = ascii.length * 8;

  const hash: number[] = [];
  const k: number[] = [];
  let primeCounter = 0;
  const isComposite: Record<number, boolean> = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = true;
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }

  let padded = ascii + '\x80';
  while ((padded.length % 64) - 56) padded += '\x00';
  for (let i = 0; i < padded.length; i++) {
    const j = padded.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;

  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash.unshift((temp1 + temp2) | 0);
      hash.pop();
      hash[4] = (hash[4] + temp1) | 0;
    }
    for (let i = 0; i < 8; i++) {
      hash[i] = (hash[i] + oldHash[i]) | 0;
    }
  }

  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? '0' : '') + b.toString(16);
    }
  }
  return result;
}

async function sha256Hex(input: string): Promise<string> {
  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    const encoded = new TextEncoder().encode(input);
    const digest = await crypto.subtle.digest('SHA-256', encoded);
    return bytesToHex(new Uint8Array(digest));
  }
  const utf8 = unescape(encodeURIComponent(input));
  return fallbackSha256Hex(utf8);
}

function timingSafeStringEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function hashPassword(plainPassword: string): Promise<string> {
  const clean = plainPassword.trim();
  if (!clean) return '';
  if (isPasswordHashed(clean)) return clean;
  const salt = generateSaltHex(8);
  const digest = await sha256Hex(`${salt}:${clean}`);
  return `${HASH_PREFIX}${salt}$${digest}`;
}

export async function verifyPassword(
  enteredPlain: string,
  storedValue?: string | null
): Promise<{ matched: boolean; needsUpgrade: boolean }> {
  if (!storedValue || !storedValue.trim()) {
    return { matched: true, needsUpgrade: false };
  }
  const cleanEntered = enteredPlain.trim();
  const cleanStored = storedValue.trim();

  if (cleanStored.startsWith(HASH_PREFIX)) {
    const body = cleanStored.slice(HASH_PREFIX.length);
    const sepIdx = body.indexOf('$');
    if (sepIdx <= 0) return { matched: false, needsUpgrade: false };
    const salt = body.slice(0, sepIdx);
    const expectedHex = body.slice(sepIdx + 1);
    const candidateHex = await sha256Hex(`${salt}:${cleanEntered}`);
    return {
      matched: timingSafeStringEqual(candidateHex, expectedHex),
      needsUpgrade: false,
    };
  }

  // Backward-compatible legacy plaintext verification + auto-upgrade flag
  const matched = timingSafeStringEqual(cleanEntered, cleanStored);
  return { matched, needsUpgrade: matched };
}

export function getDisplayablePasswordForAdmin(stored?: string | null): string {
  if (!stored) return 'ACC@123';
  if (isPasswordHashed(stored)) return '🔒 SHA-256 एन्क्रिप्टेड';
  return stored;
}

const ADMIN_PBKDF2_PREFIX = 'pbkdf2$100000$';

export function generateSyncNonce(): string {
  return generateSaltHex(12);
}

export async function deriveAdminProofDigest(plainPasscode: string): Promise<string> {
  const clean = plainPasscode.trim();
  return sha256Hex(`acc_admin_proof_v1:${clean}`);
}

export async function hashAdminVaultPasscode(plainPasscode: string): Promise<string> {
  const clean = plainPasscode.trim();
  if (!clean) return '';
  const saltHex = generateSaltHex(16);

  if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
    try {
      const enc = new TextEncoder();
      const keyMaterial = await crypto.subtle.importKey(
        'raw',
        enc.encode(clean),
        { name: 'PBKDF2' },
        false,
        ['deriveBits']
      );
      const saltBytes = new Uint8Array(
        saltHex.match(/.{1,2}/g)!.map((byte) => parseInt(byte, 16))
      );
      const derivedBits = await crypto.subtle.deriveBits(
        {
          name: 'PBKDF2',
          salt: saltBytes,
          iterations: 100000,
          hash: 'SHA-256',
        },
        keyMaterial,
        256
      );
      const digestHex = bytesToHex(new Uint8Array(derivedBits));
      return `${ADMIN_PBKDF2_PREFIX}${saltHex}$${digestHex}`;
    } catch {
      // Fall through to multi-round SHA-256 fallback only if SubtleCrypto PBKDF2 fails
    }
  }

  let acc = await sha256Hex(`${saltHex}:${clean}`);
  for (let i = 0; i < 200; i++) {
    acc = await sha256Hex(`${saltHex}:${acc}`);
  }
  return `${ADMIN_PBKDF2_PREFIX}${saltHex}$${acc}`;
}

export async function verifyAdminVaultPasscode(
  enteredPlain: string,
  storedHash?: string | null
): Promise<boolean> {
  if (!storedHash || !enteredPlain.trim()) return false;
  const clean = enteredPlain.trim();
  const trimmedStored = storedHash.trim();

  if (trimmedStored.startsWith(ADMIN_PBKDF2_PREFIX)) {
    const body = trimmedStored.slice(ADMIN_PBKDF2_PREFIX.length);
    const sepIdx = body.indexOf('$');
    if (sepIdx <= 0) return false;
    const saltHex = body.slice(0, sepIdx);
    const expectedHex = body.slice(sepIdx + 1);
    if (!saltHex || !expectedHex) return false;

    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      try {
        const enc = new TextEncoder();
        const keyMaterial = await crypto.subtle.importKey(
          'raw',
          enc.encode(clean),
          { name: 'PBKDF2' },
          false,
          ['deriveBits']
        );
        const saltBytes = new Uint8Array(
          saltHex.match(/.{1,2}/g)!.map((byte) => parseInt(byte, 16))
        );
        const derivedBits = await crypto.subtle.deriveBits(
          {
            name: 'PBKDF2',
            salt: saltBytes,
            iterations: 100000,
            hash: 'SHA-256',
          },
          keyMaterial,
          256
        );
        const candidateHex = bytesToHex(new Uint8Array(derivedBits));
        return timingSafeStringEqual(candidateHex, expectedHex);
      } catch {
        // fallback below
      }
    }

    let acc = await sha256Hex(`${saltHex}:${clean}`);
    for (let i = 0; i < 200; i++) {
      acc = await sha256Hex(`${saltHex}:${acc}`);
    }
    return timingSafeStringEqual(acc, expectedHex);
  }

  const res = await verifyPassword(clean, trimmedStored);
  return res.matched;
}

