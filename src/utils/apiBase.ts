import { StorageService } from '../services/storage';

const API_BASE_STORAGE_KEY = 'acc_api_base_url';

let cachedHealth: { base: string; ok: boolean; checkedAt: number } | null = null;

export function normalizeApiBaseUrl(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    const isLocal =
      parsed.hostname === 'localhost' ||
      parsed.hostname === '127.0.0.1';
    if (parsed.protocol !== 'https:' && !(parsed.protocol === 'http:' && isLocal)) {
      return '';
    }
    return parsed.origin;
  } catch {
    return '';
  }
}

export function getApiBaseUrl(): string {
  try {
    if (typeof window !== 'undefined') {
      const localOverride = normalizeApiBaseUrl(window.localStorage.getItem(API_BASE_STORAGE_KEY));
      if (localOverride) return localOverride;
    }
  } catch {
    // ignore storage access issues
  }
  try {
    const cfgBase = normalizeApiBaseUrl(StorageService.getSiteConfig()?.liveApiBaseUrl);
    if (cfgBase) return cfgBase;
  } catch {
    // ignore
  }
  const envBase = normalizeApiBaseUrl(
    (import.meta as unknown as { env?: Record<string, string | undefined> })?.env?.VITE_API_BASE_URL
  );
  return envBase;
}

export function setApiBaseUrl(rawUrl: string): string {
  const normalized = normalizeApiBaseUrl(rawUrl);
  try {
    if (typeof window !== 'undefined') {
      if (normalized) {
        window.localStorage.setItem(API_BASE_STORAGE_KEY, normalized);
      } else {
        window.localStorage.removeItem(API_BASE_STORAGE_KEY);
      }
    }
  } catch {
    // ignore
  }
  cachedHealth = null;
  return normalized;
}

export function isStaticHostingEnvironment(): boolean {
  if (typeof window === 'undefined') return false;
  const host = window.location.hostname.toLowerCase();
  return host.endsWith('.github.io') || host.endsWith('.netlify.app') || host.endsWith('.vercel.app') || host.endsWith('.pages.dev');
}

export function apiUrl(path: string): string {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const base = getApiBaseUrl();
  return base ? `${base}${cleanPath}` : cleanPath;
}

export function wsUrl(path: string): string | null {
  if (typeof window === 'undefined' || typeof WebSocket === 'undefined') return null;
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  const base = getApiBaseUrl();
  if (base) {
    try {
      const parsed = new URL(base);
      const wsProto = parsed.protocol === 'https:' ? 'wss:' : 'ws:';
      return `${wsProto}//${parsed.host}${cleanPath}`;
    } catch {
      return null;
    }
  }
  if (isStaticHostingEnvironment()) {
    return null;
  }
  const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return `${wsProto}//${window.location.host}${cleanPath}`;
}

export function isJsonResponse(resp: Response | null | undefined): boolean {
  if (!resp) return false;
  const ct = (resp.headers.get('content-type') || '').toLowerCase();
  return ct.includes('application/json');
}

export async function probeBackendHealth(force = false): Promise<boolean> {
  if (typeof fetch !== 'function') return false;
  const base = getApiBaseUrl();
  if (!base && isStaticHostingEnvironment()) {
    cachedHealth = { base: '', ok: false, checkedAt: Date.now() };
    return false;
  }
  if (!force && cachedHealth && cachedHealth.base === base && Date.now() - cachedHealth.checkedAt < 60_000) {
    return cachedHealth.ok;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const resp = await fetch(apiUrl('/api/health'), { signal: controller.signal });
    clearTimeout(timer);
    if (resp.ok && isJsonResponse(resp)) {
      const data = (await resp.json().catch(() => null)) as { ok?: boolean } | null;
      const ok = Boolean(data?.ok);
      cachedHealth = { base, ok, checkedAt: Date.now() };
      return ok;
    }
    cachedHealth = { base, ok: false, checkedAt: Date.now() };
    return false;
  } catch {
    cachedHealth = { base, ok: false, checkedAt: Date.now() };
    return false;
  }
}

export function getCachedBackendAvailability(): boolean | null {
  const base = getApiBaseUrl();
  if (!base && isStaticHostingEnvironment()) return false;
  if (cachedHealth && cachedHealth.base === base) return cachedHealth.ok;
  return null;
}

export function markBackendUnavailable(): void {
  cachedHealth = { base: getApiBaseUrl(), ok: false, checkedAt: Date.now() };
}
