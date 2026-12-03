import { useSyncExternalStore } from 'react';
import { createClient, type Session, type SupabaseClient, type User } from '@supabase/supabase-js';

export const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || '').trim();
export const SUPABASE_ANON_KEY = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '').trim();
export const AUTH_EVENT = 'zenn-auth-updated';
const AUTH_CACHE_KEY = 'zenn_auth_user_cache_v1';

export type AuthUserSummary = {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string;
  provider: string;
};

let memoryCachedUser: AuthUserSummary | null | undefined = undefined;

export function loadCachedUser(): AuthUserSummary | null {
  if (typeof window === 'undefined') return null;
  if (memoryCachedUser !== undefined) return memoryCachedUser;
  try {
    const raw = localStorage.getItem(AUTH_CACHE_KEY);
    if (!raw) {
      memoryCachedUser = null;
      return null;
    }
    const parsed = JSON.parse(raw) as Partial<AuthUserSummary>;
    if (!parsed || !parsed.id) {
      memoryCachedUser = null;
      return null;
    }
    memoryCachedUser = {
      id: String(parsed.id),
      email: String(parsed.email || ''),
      displayName: String(parsed.displayName || 'Player'),
      avatarUrl: String(parsed.avatarUrl || ''),
      provider: String(parsed.provider || 'email'),
    };
    return memoryCachedUser;
  } catch {
    return null;
  }
}

export function saveCachedUser(user: AuthUserSummary | null): void {
  memoryCachedUser = user;
  if (typeof window === 'undefined') return;
  try {
    if (user) {
      localStorage.setItem(AUTH_CACHE_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(AUTH_CACHE_KEY);
    }
  } catch {
    // ignore storage quota errors
  }
}

let cachedClient: SupabaseClient | null = null;

export function isSupabaseConfigured(): boolean {
  return Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);
}

export function getSupabaseClient(): SupabaseClient | null {
  if (typeof window === 'undefined' || !isSupabaseConfigured()) return null;
  if (!cachedClient) {
    cachedClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    });
  }
  return cachedClient;
}

export async function hasVerifiedAdultAccess(): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    const { data: sessionData } = await client.auth.getSession();
    const userId = sessionData.session?.user?.id;
    if (!userId) return false;
    const { data, error } = await client
      .from('profiles')
      .select('age_verified_at')
      .eq('id', userId)
      .maybeSingle();
    return !error && Boolean(data?.age_verified_at);
  } catch {
    return false;
  }
}

export async function confirmAdultAccess(): Promise<{ error: string | null }> {
  const client = getSupabaseClient();
  if (!client) return { error: 'Supabase belum dikonfigurasi.' };
  try {
    const { data, error } = await client.rpc('confirm_adult_access');
    if (error) return { error: error.message };
    if (!data) return { error: 'Konfirmasi usia tidak berhasil disimpan.' };
    return { error: null };
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Konfirmasi usia gagal.' };
  }
}

export function toUserSummary(user: User | null): AuthUserSummary | null {
  if (!user) return null;
  const meta = (user.user_metadata || {}) as Record<string, unknown>;
  const appMeta = (user.app_metadata || {}) as Record<string, unknown>;
  const displayName = String(
    meta.full_name ||
      meta.name ||
      (user.email ? user.email.split('@')[0] : '') ||
      'Player',
  ).trim();
  const avatarUrl = String(meta.avatar_url || meta.picture || '').trim();
  const provider = String(appMeta.provider || 'email');
  return {
    id: user.id,
    email: user.email || '',
    displayName,
    avatarUrl,
    provider,
  };
}

export function formatSupabaseError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err || 'Terjadi kesalahan autentikasi.');
  const lower = raw.toLowerCase();
  if (
    lower.includes('failed to fetch') ||
    lower.includes('fetcherror') ||
    lower.includes('err_name_not_resolved') ||
    lower.includes('network')
  ) {
    return 'Server Supabase tidak dapat dijangkau — pastikan project Supabase sudah di-Restore (tidak sedang Paused) dan koneksi aktif.';
  }
  if (lower.includes('invalid login credentials')) {
    return 'Email atau password salah.';
  }
  if (lower.includes('email not confirmed')) {
    return 'Email belum dikonfirmasi. Cek inbox/spam kamu terlebih dahulu.';
  }
  if (lower.includes('user already registered')) {
    return 'Email ini sudah terdaftar. Silakan pindah ke tab Sign In.';
  }
  if (lower.includes('provider is not enabled')) {
    return 'Login Google belum diaktifkan di Supabase Dashboard (Authentication -> Providers -> Google).';
  }
  return raw;
}

export function emitAuthChanged(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(AUTH_EVENT));
  }
}

let cachedAuthSnapshotRaw: string | null | undefined = undefined;
let cachedAuthSnapshotVal: AuthUserSummary | null = null;

function subscribeAuthStore(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onChange = () => callback();
  window.addEventListener(AUTH_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(AUTH_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

function getAuthSnapshot(): AuthUserSummary | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = localStorage.getItem(AUTH_CACHE_KEY);
    if (raw === cachedAuthSnapshotRaw) return cachedAuthSnapshotVal;
    cachedAuthSnapshotRaw = raw;
    memoryCachedUser = undefined;
    cachedAuthSnapshotVal = loadCachedUser();
    return cachedAuthSnapshotVal;
  } catch {
    return null;
  }
}

export function useCachedAuthUser(): AuthUserSummary | null {
  return useSyncExternalStore(
    subscribeAuthStore,
    getAuthSnapshot,
    () => null,
  );
}

export async function getCurrentSession(): Promise<Session | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { data } = await client.auth.getSession();
    return data.session || null;
  } catch {
    return null;
  }
}

export async function getCurrentUser(): Promise<AuthUserSummary | null> {
  const client = getSupabaseClient();
  if (!client) return loadCachedUser();
  try {
    const { data, error } = await client.auth.getSession();
    if (error) return loadCachedUser();
    const summary = toUserSummary(data.session?.user ?? null);
    saveCachedUser(summary);
    return summary;
  } catch {
    return loadCachedUser();
  }
}

export async function signInWithGoogle(nextPath?: string): Promise<void> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase belum dikonfigurasi di environment website ini.');
  }
  const safeNext = nextPath && nextPath.startsWith('/') && !nextPath.startsWith('//') ? nextPath : '';
  const redirectTo = `${window.location.origin}/auth/callback/${safeNext ? `?next=${encodeURIComponent(safeNext)}` : ''}`;
  const { error } = await client.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      queryParams: {
        prompt: 'select_account',
      },
    },
  });
  if (error) {
    throw new Error(formatSupabaseError(error));
  }
}

export async function signInWithEmail(email: string, password: string): Promise<AuthUserSummary | null> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase belum dikonfigurasi di environment website ini.');
  }
  const { data, error } = await client.auth.signInWithPassword({
    email: email.trim(),
    password,
  });
  if (error) {
    throw new Error(formatSupabaseError(error));
  }
  const summary = toUserSummary(data.user);
  saveCachedUser(summary);
  emitAuthChanged();
  return summary;
}

export async function signUpWithEmail(
  email: string,
  password: string,
  displayName?: string,
): Promise<{ user: AuthUserSummary | null; needsEmailConfirmation: boolean }> {
  const client = getSupabaseClient();
  if (!client) {
    throw new Error('Supabase belum dikonfigurasi di environment website ini.');
  }
  const cleanName = (displayName || '').trim();
  const { data, error } = await client.auth.signUp({
    email: email.trim(),
    password,
    options: {
      emailRedirectTo: `${window.location.origin}/auth/callback/`,
      data: cleanName ? { full_name: cleanName } : undefined,
    },
  });
  if (error) {
    throw new Error(formatSupabaseError(error));
  }
  const summary = toUserSummary(data.user);
  if (data.session) {
    saveCachedUser(summary);
    emitAuthChanged();
  }
  return {
    user: summary,
    needsEmailConfirmation: !data.session,
  };
}

export async function signOutUser(): Promise<void> {
  const client = getSupabaseClient();
  saveCachedUser(null);
  if (!client) {
    emitAuthChanged();
    return;
  }
  try {
    await client.auth.signOut();
  } finally {
    emitAuthChanged();
  }
}
