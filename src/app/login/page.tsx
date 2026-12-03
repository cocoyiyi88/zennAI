'use client';

import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import styles from './LoginPage.module.css';
import { allStories } from '../components/StoryCatalog';
import { ui, useAppLanguage } from '../lib/i18n';
import { useIsClient } from '../lib/clientHydration';
import {
  AUTH_EVENT,
  formatSupabaseError,
  getCurrentUser,
  isSupabaseConfigured,
  signInWithEmail,
  signInWithGoogle,
  signOutUser,
  signUpWithEmail,
  type AuthUserSummary,
} from '../lib/supabaseClient';
import { syncCloudOnLogin } from '../lib/cloudSync';

function GoogleIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.3 0 6.08-1.09 8.1-2.96l-3.88-3.05c-1.1.74-2.51 1.18-4.22 1.18-3.24 0-5.99-2.19-6.97-5.13H1.02v3.14C3.03 21.17 7.18 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.03 14.04A7.18 7.18 0 0 1 4.65 12c0-.71.13-1.4.38-2.04V6.82H1.02A11.98 11.98 0 0 0 0 12c0 1.94.46 3.77 1.02 5.18l4.01-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.8 0 3.41.62 4.68 1.84l3.51-3.51C18.07 1.19 15.3 0 12 0 7.18 0 3.03 2.83 1.02 6.82l4.01 3.14c.98-2.94 3.73-5.21 6.97-5.21Z"
      />
    </svg>
  );
}

export default function LoginPage() {
  const lang = useAppLanguage();
  const isClient = useIsClient();
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [user, setUser] = useState<AuthUserSummary | null>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const nextPath = useMemo(() => {
    if (!isClient) return '/profile/';
    const next = new URLSearchParams(window.location.search).get('next');
    return next && next.startsWith('/') && !next.startsWith('//') ? next : '/profile/';
  }, [isClient]);

  const configured = isSupabaseConfigured();

  const masonryColumns = useMemo(() => {
    const sample = allStories.slice(0, 24);
    const cols: typeof sample[] = [[], [], [], []];
    sample.forEach((story, idx) => {
      cols[idx % 4].push(story);
    });
    return cols;
  }, []);

  useEffect(() => {
    const refresh = () => {
      void getCurrentUser().then((u) => {
        setUser(u);
        setReady(true);
      });
    };
    refresh();
    window.addEventListener(AUTH_EVENT, refresh);
    return () => window.removeEventListener(AUTH_EVENT, refresh);
  }, []);

  const handleGoogle = async () => {
    if (!configured || busy) return;
    setErrorMsg('');
    setSuccessMsg('');
    setBusy(true);
    try {
      await signInWithGoogle(nextPath);
    } catch (err) {
      setErrorMsg(formatSupabaseError(err));
      setBusy(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configured || busy) return;
    setErrorMsg('');
    setSuccessMsg('');
    setBusy(true);

    try {
      if (mode === 'signin') {
        const loggedUser = await signInWithEmail(email, password);
        setUser(loggedUser);
        const synced = await syncCloudOnLogin();
        setSuccessMsg(
          `Berhasil masuk! ${synced.syncedSessions} sesi cerita tersinkron ke cloud.`,
        );
        window.setTimeout(() => {
          window.location.assign(nextPath);
        }, 700);
      } else {
        const res = await signUpWithEmail(email, password, displayName);
        if (res.needsEmailConfirmation) {
          setSuccessMsg(
            'Akun berhasil dibuat! Cek inbox/spam email kamu untuk klik link konfirmasi, lalu Sign In.',
          );
        } else {
          setUser(res.user);
          const synced = await syncCloudOnLogin();
          setSuccessMsg(
            `Akun aktif & ${synced.syncedSessions} sesi tersinkron! Mengalihkan...`,
          );
          window.setTimeout(() => {
            window.location.assign(nextPath);
          }, 700);
        }
      }
    } catch (err) {
      setErrorMsg(formatSupabaseError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleManualSync = async () => {
    setBusy(true);
    setErrorMsg('');
    setSuccessMsg('');
    try {
      const res = await syncCloudOnLogin();
      setSuccessMsg(`Sinkronisasi selesai (${res.syncedSessions} sesi cerita tersimpan di cloud).`);
    } catch (err) {
      setErrorMsg(formatSupabaseError(err));
    } finally {
      setBusy(false);
    }
  };

  const handleSignOut = async () => {
    setBusy(true);
    await signOutUser();
    setUser(null);
    setSuccessMsg('Kamu sudah Sign Out. Progress lokal tetap aman di browser.');
    setBusy(false);
  };

  return (
    <div className={styles.splitShell}>
      {/* Left Diagonal Cover Masonry Wall */}
      <div className={styles.masonrySide} aria-hidden="true">
        <Link href="/" className={styles.backFloating} aria-label="Back to home">
          ‹
        </Link>
        <div className={styles.masonryWall}>
          {masonryColumns.map((col, colIdx) => (
            <div key={colIdx} className={styles.masonryCol}>
              {col.map((story) => (
                <div key={story.title} className={styles.masonryTile}>
                  <img src={story.image} alt="" loading="lazy" />
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className={styles.masonryVignette} />
      </div>

      {/* Right Sign-In Column */}
      <section className={styles.authPanel} aria-label="Account authentication">
        <div className={styles.authInner}>
          <div className={styles.brandRow}>
            <img
              className={styles.brandMark}
              src="https://bagelchat.ai/icons/logo-app.png"
              alt="zennAI"
              width="32"
              height="32"
            />
            <span className={styles.brandText}>zennAI</span>
          </div>

          <h1 className={styles.authTitle}>{user ? ui(lang, 'loginAccountSyncTitle') : ui(lang, 'signIn')}</h1>
          <p className={styles.authSub}>
            {user
              ? ui(lang, 'loginAccountSyncedSub')
              : ui(lang, 'loginSub')}
          </p>

          {!configured && (
            <div className={styles.alertInfo}>
              Cloud Login belum aktif di environment build ini (`NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY`). Mode Guest lokal tetap bisa dipakai.
            </div>
          )}

          {ready && user ? (
            <div className={styles.accountCard}>
              <div className={styles.accountTop}>
                <img
                  className={styles.avatar}
                  src={user.avatarUrl || 'https://bagelchat.ai/icons/logo-app.png'}
                  alt={user.displayName}
                />
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 700, fontSize: 15, color: '#fff' }}>{user.displayName}</div>
                  <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.62)', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {user.email}
                  </div>
                  <span className={styles.badge}>{ui(lang, 'cloudSyncOn')} · {user.provider}</span>
                </div>
              </div>

              <div className={styles.accountActions}>
                <button
                  type="button"
                  className={styles.submitBtn}
                  onClick={() => void handleManualSync()}
                  disabled={busy}
                >
                  {busy ? ui(lang, 'loginSyncingBtn') : ui(lang, 'loginSyncNowBtn')}
                </button>
                <Link className={styles.ghostBtn} href="/story-sessions/">
                  {ui(lang, 'loginOpenChats')}
                </Link>
                <button
                  type="button"
                  className={styles.ghostBtn}
                  onClick={() => void handleSignOut()}
                  disabled={busy}
                >
                  {ui(lang, 'signOut')}
                </button>
              </div>
            </div>
          ) : (
            <>
              <div className={styles.promoBanner}>
                <span>✨</span>
                <span>{ui(lang, 'loginPromo')}</span>
              </div>

              <button
                type="button"
                className={styles.googleBtn}
                onClick={() => void handleGoogle()}
                disabled={!configured || busy}
              >
                <GoogleIcon />
                <span>{busy ? ui(lang, 'loginConnecting') : ui(lang, 'loginGoogleBtn')}</span>
              </button>

              <button
                type="button"
                className={styles.moreOptionsBtn}
                aria-expanded={showEmailForm}
                onClick={() => setShowEmailForm((prev) => !prev)}
              >
                <span>{ui(lang, 'loginMoreOptions')}</span>
                <span aria-hidden="true">{showEmailForm ? '▴' : '▾'}</span>
              </button>

              {showEmailForm && (
                <div className={styles.emailDrawer}>
                  <div className={styles.tabs} role="tablist" aria-label="Auth mode">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === 'signin'}
                      className={`${styles.tabBtn} ${mode === 'signin' ? styles.tabActive : ''}`}
                      onClick={() => {
                        setMode('signin');
                        setErrorMsg('');
                        setSuccessMsg('');
                      }}
                    >
                      {ui(lang, 'signIn')}
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={mode === 'signup'}
                      className={`${styles.tabBtn} ${mode === 'signup' ? styles.tabActive : ''}`}
                      onClick={() => {
                        setMode('signup');
                        setErrorMsg('');
                        setSuccessMsg('');
                      }}
                    >
                      {ui(lang, 'loginSignUpTab')}
                    </button>
                  </div>

                  <form className={styles.form} onSubmit={(e) => void handleSubmit(e)}>
                    {mode === 'signup' && (
                      <label className={styles.field}>
                        <span>Nama Tampilan / Player (opsional)</span>
                        <input
                          className={styles.input}
                          type="text"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="Zenn"
                          disabled={!configured || busy}
                        />
                      </label>
                    )}

                    <label className={styles.field}>
                      <span>Email</span>
                      <input
                        className={styles.input}
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="nama@email.com"
                        disabled={!configured || busy}
                      />
                    </label>

                    <label className={styles.field}>
                      <span>Password</span>
                      <input
                        className={styles.input}
                        type="password"
                        required
                        minLength={6}
                        autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder={lang === 'id' ? 'Minimal 6 karakter' : 'Minimum 6 characters'}
                        disabled={!configured || busy}
                      />
                    </label>

                    <button type="submit" className={styles.submitBtn} disabled={!configured || busy}>
                      {busy
                        ? (lang === 'id' ? 'Memproses...' : 'Processing...')
                        : mode === 'signin'
                          ? (lang === 'id' ? 'Masuk dengan Email' : 'Sign In with Email')
                          : (lang === 'id' ? 'Buat Akun Baru' : 'Create New Account')}
                    </button>
                  </form>
                </div>
              )}
            </>
          )}

          {errorMsg && <div className={styles.alertError} role="alert">{errorMsg}</div>}
          {successMsg && <div className={styles.alertSuccess} role="status">{successMsg}</div>}

          <div className={styles.footerLinks}>
            <Link className={styles.guestLink} href="/">
              {ui(lang, 'loginGuestContinue')}
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
