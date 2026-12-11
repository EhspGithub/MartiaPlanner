/**
 * MartiaPlanner — Cloud Infrastructure Configuration Layer
 *
 * Strictly separates technical backend configuration (Supabase / Firebase)
 * from the end-user Cloud Workspace UX.
 *
 * Security Invariants:
 * 1. ONLY public client configuration (Supabase Project URL + Publishable/Anon Key,
 *    or Firebase public web config) may ever reside in client code or storage.
 * 2. Service Role keys (`service_role`, `sb_secret_`) and Firebase Admin credentials
 *    are strictly rejected and NEVER stored or bundled.
 * 3. OAuth / Email confirmation redirect URLs only use verified http(s) origins,
 *    preventing broken redirects on file://, Tauri Desktop, or Android WebView.
 */

import firebaseConfigJson from '../../firebase-applet-config.json';
import { safeGetItem, safeSetItem, safeRemoveItem } from '../utils/safeStorage.ts';

export type CloudProviderType = 'firebase' | 'supabase';

const CLOUD_PROVIDER_STORAGE_KEY = 'martia_cloud_provider_v1';
const SUPABASE_URL_STORAGE_KEY = 'martia_supabase_url_v1';
const SUPABASE_ANON_KEY_STORAGE_KEY = 'martia_supabase_anon_key_v1';
const PUBLIC_APP_URL_STORAGE_KEY = 'martia_public_app_url_v1';

export interface FirebaseClientConfig {
  projectId: string;
  appId: string;
  apiKey: string;
  authDomain: string;
  firestoreDatabaseId: string;
  storageBucket: string;
  messagingSenderId: string;
  measurementId?: string;
  oAuthClientId?: string;
}

export interface CloudInfrastructureSnapshot {
  activeProvider: CloudProviderType;
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseSource: 'env' | 'runtime_admin' | 'none';
  isSupabaseReady: boolean;
  isFirebaseReady: boolean;
  isActiveProviderReady: boolean;
  firebaseMetadata: {
    projectId: string;
    firestoreDatabaseId: string;
    authDomain: string;
  };
  publicAppUrl: string;
  canUsePopupOAuth: boolean;
  runtimeEnvironment: 'web_https' | 'web_localhost' | 'tauri_or_webview' | 'singlefile_local';
}

function readViteEnv(key: string): string {
  try {
    const val = (import.meta as any)?.env?.[key];
    return typeof val === 'string' ? val.trim() : '';
  } catch {
    return '';
  }
}

export function normalizeSupabaseUrl(raw: string): string {
  return raw.trim().replace(/\/+$/, '');
}

export function extractSupabaseProjectRef(supabaseUrl: string): string | null {
  const match = supabaseUrl.trim().match(/^https?:\/\/([a-z0-9-]+)\.supabase\.(co|in)/i);
  return match ? match[1] : null;
}

/**
 * Rejects Supabase Service Role / Secret keys by prefix AND Base64URL JWT role decode.
 */
export function isSupabaseServiceRoleKey(rawKey: string): boolean {
  const cleanKey = rawKey.trim();
  const lower = cleanKey.toLowerCase();
  if (lower.startsWith('sb_secret_') || lower.includes('service_role')) {
    return true;
  }
  const parts = cleanKey.split('.');
  if (parts.length === 3 && parts[1]) {
    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
      const decoded =
        typeof atob === 'function'
          ? atob(padded)
          : Buffer.from(padded, 'base64').toString('utf8');
      const payload = JSON.parse(decoded);
      if (String(payload?.role || '').toLowerCase() === 'service_role') {
        return true;
      }
    } catch {
      // Non-JWT publishable key (e.g. sb_publishable_...) — allowed
    }
  }
  return false;
}

export function getFirebaseClientConfig(): FirebaseClientConfig {
  return {
    projectId: readViteEnv('VITE_FIREBASE_PROJECT_ID') || firebaseConfigJson.projectId || '',
    appId: readViteEnv('VITE_FIREBASE_APP_ID') || firebaseConfigJson.appId || '',
    apiKey: readViteEnv('VITE_FIREBASE_API_KEY') || firebaseConfigJson.apiKey || '',
    authDomain: readViteEnv('VITE_FIREBASE_AUTH_DOMAIN') || firebaseConfigJson.authDomain || '',
    firestoreDatabaseId:
      readViteEnv('VITE_FIREBASE_DATABASE_ID') || firebaseConfigJson.firestoreDatabaseId || '(default)',
    storageBucket: readViteEnv('VITE_FIREBASE_STORAGE_BUCKET') || firebaseConfigJson.storageBucket || '',
    messagingSenderId:
      readViteEnv('VITE_FIREBASE_MESSAGING_SENDER_ID') || firebaseConfigJson.messagingSenderId || '',
    measurementId: readViteEnv('VITE_FIREBASE_MEASUREMENT_ID') || firebaseConfigJson.measurementId || '',
    oAuthClientId: readViteEnv('VITE_FIREBASE_OAUTH_CLIENT_ID') || firebaseConfigJson.oAuthClientId || '',
  };
}

export function isFirebaseConfigReady(cfg: FirebaseClientConfig = getFirebaseClientConfig()): boolean {
  return Boolean(cfg.projectId && cfg.apiKey && cfg.appId);
}

export function getConfiguredSupabaseCredentials(): {
  url: string;
  anonKey: string;
  source: 'env' | 'runtime_admin' | 'none';
} {
  const envUrl = normalizeSupabaseUrl(readViteEnv('VITE_SUPABASE_URL'));
  const envKey = readViteEnv('VITE_SUPABASE_ANON_KEY');

  const storedUrl =
    typeof window !== 'undefined' ? normalizeSupabaseUrl(safeGetItem(SUPABASE_URL_STORAGE_KEY) || '') : '';
  const storedKey =
    typeof window !== 'undefined' ? (safeGetItem(SUPABASE_ANON_KEY_STORAGE_KEY) || '').trim() : '';

  if (storedUrl && storedKey && !isSupabaseServiceRoleKey(storedKey)) {
    return { url: storedUrl, anonKey: storedKey, source: 'runtime_admin' };
  }
  if (envUrl && envKey && !isSupabaseServiceRoleKey(envKey)) {
    return { url: envUrl, anonKey: envKey, source: 'env' };
  }
  return { url: storedUrl || envUrl, anonKey: storedKey || envKey, source: 'none' };
}

export function getConfiguredCloudProvider(): CloudProviderType {
  if (typeof window !== 'undefined') {
    const stored = safeGetItem(CLOUD_PROVIDER_STORAGE_KEY);
    if (stored === 'supabase' || stored === 'firebase') return stored;
  }
  const envProvider = readViteEnv('VITE_CLOUD_PROVIDER').toLowerCase();
  if (envProvider === 'supabase') return 'supabase';
  if (envProvider === 'firebase') return 'firebase';

  // Auto-select configured provider if only Supabase env credentials were supplied
  const sb = getConfiguredSupabaseCredentials();
  if (sb.source === 'env' && sb.url && sb.anonKey) {
    return 'supabase';
  }
  return 'firebase';
}

export function saveConfiguredCloudProvider(provider: CloudProviderType): void {
  safeSetItem(CLOUD_PROVIDER_STORAGE_KEY, provider);
}

export function saveSupabaseInfrastructureConfig(url: string, anonKey: string): { ok: boolean; error?: string } {
  const cleanUrl = normalizeSupabaseUrl(url);
  const cleanKey = anonKey.trim();
  if (!cleanUrl || !cleanKey) {
    return { ok: false, error: 'آدرس پروژه و کلید عمومی (Publishable / Anon Key) الزامی است.' };
  }
  if (!/^https:\/\/[a-z0-9.-]+/i.test(cleanUrl)) {
    return { ok: false, error: 'آدرس پروژه Supabase باید با https:// آغاز شود.' };
  }
  if (isSupabaseServiceRoleKey(cleanKey)) {
    return {
      ok: false,
      error:
        'هشدار امنیتی: هرگز از Service Role Key یا Secret Key در کلاینت استفاده نکنید! فقط Publishable / Anon Key مجاز است.',
    };
  }
  safeSetItem(SUPABASE_URL_STORAGE_KEY, cleanUrl);
  safeSetItem(SUPABASE_ANON_KEY_STORAGE_KEY, cleanKey);
  return { ok: true };
}

export function clearRuntimeSupabaseConfig(): void {
  safeRemoveItem(SUPABASE_URL_STORAGE_KEY);
  safeRemoveItem(SUPABASE_ANON_KEY_STORAGE_KEY);
}

export function detectRuntimeEnvironment(): CloudInfrastructureSnapshot['runtimeEnvironment'] {
  if (typeof window === 'undefined' || !window.location) return 'web_localhost';
  const proto = window.location.protocol || '';
  const host = (window.location.hostname || '').toLowerCase();
  const isTauri =
    Boolean((window as any).__TAURI_INTERNALS__) ||
    proto === 'tauri:' ||
    host === 'tauri.localhost' ||
    host.endsWith('.tauri.localhost');
  if (isTauri) return 'tauri_or_webview';
  if (proto === 'file:' || Boolean((window as any).__MARTIA_SINGLEFILE_MODE__)) {
    return 'singlefile_local';
  }
  if (host === 'localhost' || host === '127.0.0.1') {
    return 'web_localhost';
  }
  return 'web_https';
}

export function canUsePopupOAuth(): boolean {
  const env = detectRuntimeEnvironment();
  return env === 'web_https' || env === 'web_localhost';
}

export function savePublicAppUrl(url: string): void {
  const clean = url.trim().replace(/\/+$/, '');
  if (!clean) {
    safeRemoveItem(PUBLIC_APP_URL_STORAGE_KEY);
    return;
  }
  if (/^https?:\/\/[^/\s]+/i.test(clean)) {
    safeSetItem(PUBLIC_APP_URL_STORAGE_KEY, clean);
  }
}

/**
 * Returns a valid http(s) redirect URL for Supabase Email confirmation & OAuth callbacks.
 * Never returns file://, tauri://, or "null" origins so confirmation links never break.
 */
export function getSafePublicRedirectUrl(): string | undefined {
  const stored = typeof window !== 'undefined' ? (safeGetItem(PUBLIC_APP_URL_STORAGE_KEY) || '').trim() : '';
  if (stored && /^https?:\/\/[^/\s]+/i.test(stored)) {
    return stored;
  }
  const envUrl = readViteEnv('VITE_PUBLIC_APP_URL') || readViteEnv('APP_URL');
  if (envUrl && /^https?:\/\/[^/\s]+/i.test(envUrl)) {
    return envUrl.replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location) {
    const proto = window.location.protocol || '';
    const host = (window.location.hostname || '').toLowerCase();
    const isRealWebOrigin =
      (proto === 'https:' || proto === 'http:') &&
      host !== 'tauri.localhost' &&
      !host.endsWith('.tauri.localhost');
    if (isRealWebOrigin && window.location.origin && window.location.origin !== 'null') {
      const cleanPath =
        window.location.pathname && window.location.pathname !== '/'
          ? window.location.pathname.replace(/\/index\.html$/i, '/')
          : '/';
      return `${window.location.origin}${cleanPath}`;
    }
  }
  return undefined;
}

export function getCloudInfrastructureSnapshot(): CloudInfrastructureSnapshot {
  const fb = getFirebaseClientConfig();
  const sb = getConfiguredSupabaseCredentials();
  const activeProvider = getConfiguredCloudProvider();
  const isSupabaseReady = Boolean(sb.url && sb.anonKey && !isSupabaseServiceRoleKey(sb.anonKey));
  const isFirebaseReady = isFirebaseConfigReady(fb);
  const env = detectRuntimeEnvironment();

  return {
    activeProvider,
    supabaseUrl: sb.url,
    supabaseAnonKey: sb.anonKey,
    supabaseSource: sb.source,
    isSupabaseReady,
    isFirebaseReady,
    isActiveProviderReady: activeProvider === 'supabase' ? isSupabaseReady : isFirebaseReady,
    firebaseMetadata: {
      projectId: fb.projectId,
      firestoreDatabaseId: fb.firestoreDatabaseId,
      authDomain: fb.authDomain,
    },
    publicAppUrl: getSafePublicRedirectUrl() || '',
    canUsePopupOAuth: env === 'web_https' || env === 'web_localhost',
    runtimeEnvironment: env,
  };
}
