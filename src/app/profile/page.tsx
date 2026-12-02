'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import styles from './ProfilePage.module.css';
import {
  DEFAULT_AI_SETTINGS,
  loadAiSettings,
  saveAiSettings,
  SETTINGS_EVENT,
  STORY_PREFERENCE_LABELS,
  type AiSettings,
} from '../lib/storyEngine';
import {
  AUTH_EVENT,
  getCurrentUser,
  loadCachedUser,
  signOutUser,
  type AuthUserSummary,
} from '../lib/supabaseClient';
import { syncCloudOnLogin } from '../lib/cloudSync';

type SettingItem = [string, string, string];
const groups: { title: string; items: SettingItem[] }[] = [
  { title: 'Chat', items: [['♙', 'Chat profiles', 'Persona & Bio'], ['♡', 'Story preference', 'All'], ['☷', 'Chat display', 'AI Engine & Images']] },
  { title: 'App', items: [['◎', 'Language', 'System default'], ['◉', 'Display theme', 'Dark']] },
  { title: 'Support', items: [['⚑', 'Notice', ''], ['?', 'FAQ', ''], ['♧', 'Contact Us', ''], ['▤', 'Terms & Policies', '']] },
];

const MODEL_PRESETS = [
  'gemini-3-flash-preview',
  'gemini-3.1-flash-lite',
  'openrouter/free',
  'FAST-COMBO',
];

export default function ProfilePage() {
  const [settings, setSettings] = useState<AiSettings>(DEFAULT_AI_SETTINGS);
  const [hydrated, setHydrated] = useState(false);
  const [activeTab, setActiveTab] = useState<'persona' | 'ai'>('ai');
  const [activeGroup, setActiveGroup] = useState<string>('Chat');
  const [authUser, setAuthUser] = useState<AuthUserSummary | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);

  useEffect(() => {
    const refreshSettings = () => setSettings(loadAiSettings());
    const refreshAuth = () => {
      void getCurrentUser().then((u) => setAuthUser(u));
    };
    setAuthUser(loadCachedUser());
    refreshSettings();
    setHydrated(true);
    refreshAuth();
    window.addEventListener(SETTINGS_EVENT, refreshSettings);
    window.addEventListener(AUTH_EVENT, refreshAuth);
    return () => {
      window.removeEventListener(SETTINGS_EVENT, refreshSettings);
      window.removeEventListener(AUTH_EVENT, refreshAuth);
    };
  }, []);

  const notify = (label: string) =>
    window.dispatchEvent(new CustomEvent('site-notice', { detail: label }));

  const handleSyncNow = async () => {
    setSyncBusy(true);
    const res = await syncCloudOnLogin();
    setSyncBusy(false);
    notify(`Cloud sync selesai (${res.syncedSessions} sesi).`);
  };

  const handleSignOut = async () => {
    await signOutUser();
    setAuthUser(null);
    notify('Berhasil Sign Out (mode Guest lokal aktif).');
  };

  const updateAndSave = (patch: Partial<AiSettings>, toast?: string) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    saveAiSettings(next);
    if (toast) notify(toast);
  };

  return <div className={`width profile-page ${styles.profilePage}`}>
    <h1 className="title">Profile</h1>
    <nav className={`profile-nav ${styles.profileNav}`} aria-label="Profile sections">{groups.map((group) => <a key={group.title} href={`#profile-${group.title.toLowerCase()}`} aria-current={activeGroup === group.title ? 'page' : undefined} onClick={() => setActiveGroup(group.title)}>{group.title}</a>)}</nav>
    <main className={`profile-grid ${styles.profileGrid}`}>
      <section className="profile-panel">
        <div className="signin">
          {!hydrated ? (
            <div className={styles.signinRow} style={{ minHeight: 74, opacity: 0.5 }}>
              <span>Memuat akun...</span>
            </div>
          ) : authUser ? (
            <>
              <div className={styles.signinRow}>
                <div className={styles.signinMeta}>
                  <img
                    className={styles.signinAvatar}
                    src={authUser.avatarUrl || 'https://bagelchat.ai/icons/logo-app.png'}
                    alt={authUser.displayName}
                    width="36"
                    height="36"
                  />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, color: '#fff', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {authUser.displayName}
                    </div>
                    <div style={{ fontSize: 11.5, color: '#ffffff8f', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {authUser.email}
                    </div>
                  </div>
                </div>
                <span style={{ padding: '3px 9px', borderRadius: 999, background: '#22c55e24', color: '#86efac', fontSize: 11, fontWeight: 600, whiteSpace: 'nowrap' }}>
                  Cloud Sync ON
                </span>
              </div>
              <div className={styles.signinActions}>
                <button
                  type="button"
                  className={styles.actionGhost}
                  onClick={() => void handleSyncNow()}
                  disabled={syncBusy}
                >
                  {syncBusy ? 'Syncing...' : 'Sync Now'}
                </button>
                <Link className={styles.actionPrimary} href="/story-sessions/">
                  Open Chats
                </Link>
                <button
                  type="button"
                  className={styles.actionDanger}
                  onClick={() => void handleSignOut()}
                >
                  Sign Out
                </button>
              </div>
            </>
          ) : (
            <>
              <div className={styles.signinRow}>
                <div className={styles.signinMeta}>
                  <img className={styles.signinAvatar} src="https://bagelchat.ai/icons/logo-app.png" alt="zennAI" width="36" height="36" />
                  <div>
                    <div style={{ fontWeight: 700, color: '#fff' }}>Guest Mode ({settings.personaName})</div>
                    <div style={{ fontSize: 11.5, color: '#ffffff8f' }}>Progress hanya tersimpan di browser ini</div>
                  </div>
                </div>
              </div>
              <div className={styles.signinActions}>
                <Link className={styles.actionPrimary} href="/login/">
                  Sign In / Google
                </Link>
                <Link className={styles.actionGhost} href="/story-sessions/">
                  Open Chats
                </Link>
              </div>
            </>
          )}
        </div>
        {groups.map((group) => <section className={`group group-${group.title.toLowerCase()}`} id={`profile-${group.title.toLowerCase()}`} key={group.title}>
          <h2>{group.title}</h2>
          <ul className={`setting-list ${group.title === 'Chat' ? 'chat-settings' : ''}`}>
            {group.items.map(([icon, label, value]) => {
              const displayValue = label === 'Story preference'
                ? STORY_PREFERENCE_LABELS[settings.storyPreference ?? 2]
                : value;
              return <li key={label}><button className="setting" onClick={() => {
              if (label === 'Story preference') window.dispatchEvent(new Event('open-preferences'));
              else if (label === 'Chat profiles') setActiveTab('persona');
              else if (label === 'Chat display') setActiveTab('ai');
              else notify(`${label}: zennAI dark edition active.`);
            }}>
              <span className="setting-icon" aria-hidden="true">{icon}</span><span className="setting-copy">{label}{displayValue && <small>{displayValue}</small>}</span><span className="end">›</span>
            </button></li>;
            })}
            {group.title === 'Chat' && <li><button className="setting" onClick={() => updateAndSave({ safeMode: !settings.safeMode }, !settings.safeMode ? 'Safe Mode ON' : 'Safe Mode OFF (21+)')}><span className="setting-icon" aria-hidden="true">♧</span><span className="setting-copy">Safe Mode</span><span className="toggle" role="switch" aria-checked={settings.safeMode} aria-label="Safe Mode"/></button></li>}
          </ul>
        </section>)}
      </section>
      <aside className="profile-right" role="complementary" style={{ color: '#fff' }}>
        <div style={{ background: '#202024', border: '1px solid #ffffff1a', borderRadius: 16, padding: 22 }}>
          <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <button
              type="button"
              onClick={() => setActiveTab('ai')}
              style={{
                padding: '8px 14px',
                borderRadius: 10,
                border: '1px solid #ffffff1a',
                background: activeTab === 'ai' ? '#4f46e5' : '#ffffff0f',
                color: '#fff',
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              AI Engine &amp; Images
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('persona')}
              style={{
                padding: '8px 14px',
                borderRadius: 10,
                border: '1px solid #ffffff1a',
                background: activeTab === 'persona' ? '#4f46e5' : '#ffffff0f',
                color: '#fff',
                fontSize: 13,
                cursor: 'pointer',
              }}
            >
              Player Persona
            </button>
          </div>

          {activeTab === 'ai' ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveAiSettings(settings);
                notify('AI settings saved!');
              }}
              style={{ display: 'grid', gap: 12 }}
            >
              <h2 style={{ margin: 0, fontSize: 16 }}>AI Story &amp; Image Backend</h2>
              <p style={{ margin: 0, fontSize: 12, color: '#ffffff9e', lineHeight: 1.5 }}>
                Kosongkan Endpoint &amp; API Key untuk langsung memakai proxy server Vercel (/api/ai — rotasi otomatis 11 key Gemini + fallback OpenRouter). Untuk lokal, isi misal http://localhost:20128/v1.
              </p>

              <label style={{ display: 'grid', gap: 6, fontSize: 12 }}>
                <span>Model ID</span>
                <input
                  value={settings.model}
                  onChange={(e) => setSettings({ ...settings, model: e.target.value })}
                  placeholder="gemini-3-flash-preview"
                  style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #ffffff1a', background: '#0b0b0c', color: '#fff', fontSize: 13 }}
                />
                <div className={styles.presetRow}>
                  {MODEL_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      className={`${styles.presetBtn} ${settings.model === preset ? styles.presetBtnActive : ''}`}
                      onClick={() => updateAndSave({ model: preset }, `Model: ${preset}`)}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </label>

              <label style={{ display: 'grid', gap: 6, fontSize: 12 }}>
                <span>Custom Endpoint (opsional)</span>
                <input
                  value={settings.endpoint}
                  onChange={(e) => setSettings({ ...settings, endpoint: e.target.value })}
                  placeholder="Kosong = Vercel /api/ai (atau http://localhost:20128/v1)"
                  style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #ffffff1a', background: '#0b0b0c', color: '#fff', fontSize: 13 }}
                />
              </label>

              <label style={{ display: 'grid', gap: 6, fontSize: 12 }}>
                <span>Custom API Key (opsional)</span>
                <input
                  type="password"
                  value={settings.apiKey}
                  onChange={(e) => setSettings({ ...settings, apiKey: e.target.value })}
                  placeholder="Kosong = pakai key server Vercel"
                  style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #ffffff1a', background: '#0b0b0c', color: '#fff', fontSize: 13 }}
                />
              </label>

              <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={settings.imageGen}
                  onChange={(e) => updateAndSave({ imageGen: e.target.checked })}
                />
                <span>Generate scene illustrations with AI (Pollinations Flux)</span>
              </label>

              <div style={{ display: 'flex', gap: 10, marginTop: 4 }}>
                <button type="submit" className="primary" style={{ padding: '10px 16px', borderRadius: 10, border: 0, cursor: 'pointer' }}>
                  Save Settings
                </button>
                <button
                  type="button"
                  onClick={() => updateAndSave(DEFAULT_AI_SETTINGS, 'Reset to default settings')}
                  style={{ padding: '10px 14px', borderRadius: 10, border: '1px solid #ffffff1a', background: 'transparent', color: '#ffffff9e', cursor: 'pointer' }}
                >
                  Reset
                </button>
              </div>
            </form>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveAiSettings(settings);
                notify('Persona saved!');
              }}
              style={{ display: 'grid', gap: 12 }}
            >
              <h2 style={{ margin: 0, fontSize: 16 }}>Player Persona</h2>
              <label style={{ display: 'grid', gap: 6, fontSize: 12 }}>
                <span>Your Name in Stories</span>
                <input
                  value={settings.personaName}
                  onChange={(e) => setSettings({ ...settings, personaName: e.target.value })}
                  style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #ffffff1a', background: '#0b0b0c', color: '#fff', fontSize: 13 }}
                />
              </label>
              <label style={{ display: 'grid', gap: 6, fontSize: 12 }}>
                <span>Personality / Bio</span>
                <textarea
                  rows={3}
                  value={settings.personaBio}
                  onChange={(e) => setSettings({ ...settings, personaBio: e.target.value })}
                  style={{ padding: '10px 12px', borderRadius: 10, border: '1px solid #ffffff1a', background: '#0b0b0c', color: '#fff', fontSize: 13, resize: 'vertical' }}
                />
              </label>
              <div>
                <button type="submit" className="primary" style={{ padding: '10px 16px', borderRadius: 10, border: 0, cursor: 'pointer' }}>
                  Save Persona
                </button>
              </div>
            </form>
          )}
        </div>
      </aside>
    </main>
  </div>;
}
