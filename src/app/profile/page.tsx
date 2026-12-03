'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import styles from './ProfilePage.module.css';
import { homeCoverImages } from '../components/storyAssets';
import {
  buildPersonaSummary,
  DEFAULT_AI_SETTINGS,
  getLanguageLabel,
  LANGUAGE_OPTIONS,
  loadAiSettings,
  saveAiSettings,
  SETTINGS_EVENT,
  STORY_PREFERENCE_LABELS,
  type AiSettings,
  type ChatProfile,
  type StoryPreference,
  type ThemePreference,
} from '../lib/storyEngine';
import { ui, useAppLanguage } from '../lib/i18n';
import { isAppHydrated } from '../lib/clientHydration';
import {
  AUTH_EVENT,
  confirmAdultAccess,
  getCurrentUser,
  hasVerifiedAdultAccess,
  loadCachedUser,
  signOutUser,
  type AuthUserSummary,
} from '../lib/supabaseClient';
import { syncCloudOnLogin } from '../lib/cloudSync';

type PanelKey =
  | 'chat-profiles'
  | 'story-preference'
  | 'chat-display'
  | 'ai-engine'
  | 'language'
  | 'theme'
  | 'notice'
  | 'faq'
  | 'contact'
  | 'terms'
  | 'about';

const MODEL_PRESETS = [
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash',
  'gemini-3-flash-preview',
  'openrouter/free',
  'FAST-COMBO',
];

const RANDOM_PROFILES: Array<Omit<ChatProfile, 'id'>> = [
  {
    name: 'Zenn',
    gender: 'Male',
    personality: 'Tenang, cerdik, sedikit misterius tapi perhatian',
    appearance: 'Rambut hitam rapi, jaket gelap, tatapan tajam',
    occupation: 'Analis investigasi freelance',
    likes: 'Kopi hitam, hujan malam, teka-teki',
    dislikes: 'Kebohongan, keramaian yang bising',
    skills: 'Membaca ekspresi, negosiasi cepat',
  },
  {
    name: 'Sora',
    gender: 'Female',
    personality: 'Berani, ekspresif, cepat tanggap di situasi genting',
    appearance: 'Mata cokelat hangat, gaya kasual modern',
    occupation: 'Fotografer dokumenter',
    likes: 'Rooftop senja, musik indie',
    dislikes: 'Terlalu diatur',
    skills: 'Observasi detail, refleks cepat',
  },
  {
    name: 'Kai',
    gender: 'Non-binary',
    personality: 'Sarkastik di luar tapi sangat setia kawan',
    appearance: 'Gaya androgini chic dengan anting perak',
    occupation: 'Desainer karakter game',
    likes: 'Arcade tengah malam, teh matcha',
    dislikes: 'Janji palsu',
    skills: 'Strategi & humor pencerah suasana',
  },
];

const EXTRA_FIELDS: Array<{ key: keyof ChatProfile; label: string; placeholder: string }> = [
  { key: 'personality', label: 'Personality', placeholder: 'Mis. Tenang, jenaka, protektif...' },
  { key: 'appearance', label: 'Appearance', placeholder: 'Mis. Jaket kulit gelap, tatapan teduh...' },
  { key: 'likes', label: 'Likes', placeholder: 'Mis. Kopi hitam, malam tenang...' },
  { key: 'dislikes', label: 'Dislikes', placeholder: 'Mis. Dikhianati, suara berisik...' },
  { key: 'occupation', label: 'Occupation / role', placeholder: 'Mis. Detektif, mahasiswa, CEO...' },
  { key: 'skills', label: 'Skills / abilities', placeholder: 'Mis. Negosiasi, bela diri, musik...' },
];

const NOTICES = [
  {
    id: 'n1',
    date: '03/12/2026',
    title: '[Update] Halaman Profile & Chat Display Baru ✨',
    body: 'Split-pane Profile sekarang mendukung Chat profiles kustom, Chat / Novel display mode live, pilihan 24 bahasa, Display theme (System/Light/Dark), dan sinkronisasi otomatis ke akun.',
  },
  {
    id: 'n2',
    date: '02/12/2026',
    title: '[Feature] Login Google & Cloud Sync Aktif',
    body: 'Masuk dengan Google atau Email untuk menyimpan semua sesi cerita, skor afeksi, dan pengaturan persona secara otomatis lintas perangkat.',
  },
  {
    id: 'n3',
    date: '02/12/2026',
    title: '[Update] 21 Rak Cerita & Detail Preview Modal',
    body: 'Jelajahi 21 kategori cerita dari The New Arrivals sampai Into the Fantasy Romance, lengkap dengan tab About & Sample chat sebelum memulai.',
  },
  {
    id: 'n4',
    date: '01/12/2026',
    title: '[Engine] Rotasi 11-Key Gemini & Gambar Pollinations Flux',
    body: 'Server AI menggunakan Gemini 3 Flash dengan rotasi key otomatis dan fallback OpenRouter agar percakapan tetap lancar.',
  },
];

const FAQ_CATEGORIES = [
  {
    category: 'Account & login',
    items: [
      {
        q: 'Bagaimana cara menyimpan progress chat & cerita ke cloud?',
        a: 'Klik "Sign in · Sign up" di bagian atas Profile lalu masuk dengan Google atau Email. Setelah badge Cloud Sync ON menyala, seluruh sesi cerita, afeksi, dan profilmu otomatis tercadangkan ke akun Supabase.',
      },
      {
        q: 'Apakah progress sebelum login akan hilang setelah Sign In?',
        a: 'Tidak. Saat kamu login pertama kali, sistem otomatis memigrasikan riwayat chat lokal dari browser kamu ke akun cloud.',
      },
    ],
  },
  {
    category: 'Stories & conversations',
    items: [
      {
        q: 'Apa fungsi Story preference di Profile?',
        a: 'Memilih Female characters, Male characters, atau All akan langsung memfilter dan mengurutkan banner hero serta rak cerita di Home dan Discovery sesuai seleramu.',
      },
      {
        q: 'Bagaimana cara membuat cerita atau karakter kustom sendiri?',
        a: 'Buka menu Chat (/story-sessions/), lalu klik "+ Create Custom Story" untuk menulis judul, premis, dan aturan dunia sesuai imajinasimu.',
      },
    ],
  },
  {
    category: 'Chat display & AI Engine',
    items: [
      {
        q: 'Apa bedanya Display style Chat dan Novel?',
        a: 'Mode Chat menampilkan percakapan bergaya gelembung interaktif (Nama: "Dialog"), sedangkan mode Novel merender narasi lebar penuh bergaya buku/novel dengan kotak dialog di bawah nama karakter.',
      },
      {
        q: 'Kenapa jawaban AI kadang memakai offline fallback?',
        a: 'Itu muncul jika endpoint AI eksternal sedang mencapai limit sementara. Kamu bisa membuka menu "AI Engine" di Profile untuk mengganti Model ID preset atau memasukkan endpoint/API key kustom.',
      },
    ],
  },
  {
    category: 'Privacy & safety',
    items: [
      {
        q: 'Apa kegunaan Safe Mode dan kenapa perlu login untuk mematikannya?',
        a: 'Safe Mode menjaga narasi tetap ramah untuk semua usia. Untuk mematikan Safe Mode (Mode 21+), kamu perlu masuk terlebih dahulu sebagai verifikasi akun.',
      },
    ],
  },
];

function MenuIcon({ name }: { name: string }) {
  const props = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (name) {
    case 'profiles':
      return <svg {...props}><circle cx="12" cy="8" r="4" /><path d="M5 20a7 7 0 0 1 14 0" /></svg>;
    case 'safe':
      return <svg {...props}><path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6l7-3z" /><path d="m9.5 12 1.8 1.8 3.5-3.8" /></svg>;
    case 'pref':
      return <svg {...props}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></svg>;
    case 'display':
      return <svg {...props}><line x1="4" y1="7" x2="20" y2="7" /><circle cx="9" cy="7" r="2" fill="currentColor" /><line x1="4" y1="12" x2="20" y2="12" /><circle cx="15" cy="12" r="2" fill="currentColor" /><line x1="4" y1="17" x2="20" y2="17" /><circle cx="11" cy="17" r="2" fill="currentColor" /></svg>;
    case 'ai':
      return <svg {...props}><rect x="5" y="5" width="14" height="14" rx="3" /><path d="M9 9h6v6H9z" /><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3" /></svg>;
    case 'lang':
      return <svg {...props}><circle cx="12" cy="12" r="9" /><ellipse cx="12" cy="12" rx="4" ry="9" /><line x1="3" y1="12" x2="21" y2="12" /></svg>;
    case 'theme':
      return <svg {...props}><circle cx="13.5" cy="6.5" r=".5" fill="currentColor" /><circle cx="17.5" cy="10.5" r=".5" fill="currentColor" /><circle cx="8.5" cy="7.5" r=".5" fill="currentColor" /><circle cx="6.5" cy="12.5" r=".5" fill="currentColor" /><path d="M12 2a10 10 0 0 0 0 20 2 2 0 0 0 2-2v-.5a2 2 0 0 1 2-2h1.5a4.5 4.5 0 0 0 4.5-4.5C22 6.6 17.5 2 12 2z" /></svg>;
    case 'notice':
      return <svg {...props}><path d="m3 11 18-5v12L3 14v-3z" /><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6" /></svg>;
    case 'faq':
      return <svg {...props}><circle cx="12" cy="12" r="9" /><path d="M9.5 9a2.5 2.5 0 0 1 5 .5c0 1.8-2.5 2.2-2.5 3.5" /><circle cx="12" cy="17" r=".6" fill="currentColor" /></svg>;
    case 'contact':
      return <svg {...props}><path d="M4 12a8 8 0 0 1 16 0" /><rect x="3" y="12" width="4" height="6" rx="1.5" /><rect x="17" y="12" width="4" height="6" rx="1.5" /></svg>;
    case 'terms':
      return <svg {...props}><path d="M7 3h7l5 5v13H7z" /><path d="M14 3v5h5M10 13h6M10 17h6" /></svg>;
    default:
      return <svg {...props}><circle cx="12" cy="12" r="9" /><line x1="12" y1="11" x2="12" y2="16" /><circle cx="12" cy="8" r=".7" fill="currentColor" /></svg>;
  }
}

export default function ProfilePage() {
  const lang = useAppLanguage();
  const [settings, setSettings] = useState<AiSettings>(() =>
    isAppHydrated() ? loadAiSettings() : DEFAULT_AI_SETTINGS,
  );
  const [hydrated, setHydrated] = useState(() => isAppHydrated());
  const [authUser, setAuthUser] = useState<AuthUserSummary | null>(() =>
    isAppHydrated() ? loadCachedUser() : null,
  );
  const [activePanel, setActivePanel] = useState<PanelKey | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [safeVerifyModal, setSafeVerifyModal] = useState(false);
  const [adultAttestation, setAdultAttestation] = useState(false);
  const [safeVerifyError, setSafeVerifyError] = useState('');
  const [adultVerifyBusy, setAdultVerifyBusy] = useState(false);
  const [adultVerified, setAdultVerified] = useState(false);

  // Story preference draft inside panel
  const [prefDraft, setPrefDraft] = useState<StoryPreference>(() =>
    isAppHydrated() ? loadAiSettings().storyPreference : 2,
  );
  const [prefSaved, setPrefSaved] = useState(false);

  // Chat profiles editor state
  const [editingProfile, setEditingProfile] = useState<ChatProfile | null>(null);
  const [showGenderField, setShowGenderField] = useState(true);
  const [visibleExtraFields, setVisibleExtraFields] = useState<Array<keyof ChatProfile>>([]);

  // Language search & FAQ search & Notice/Terms accordion
  const [langQuery, setLangQuery] = useState('');
  const [faqQuery, setFaqQuery] = useState('');
  const [openFaq, setOpenFaq] = useState<string>('');
  const [openNotice, setOpenNotice] = useState<string>('n1');
  const [openTerm, setOpenTerm] = useState<string>('tos');
  const [showLicenses, setShowLicenses] = useState(false);

  // Contact form
  const [contactEmail, setContactEmail] = useState(() =>
    isAppHydrated() ? (loadCachedUser()?.email || '') : '',
  );
  const [contactUsername, setContactUsername] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    const refreshSettings = () => {
      const loaded = loadAiSettings();
      setSettings(loaded);
      setPrefDraft(loaded.storyPreference);
    };
    const refreshAuth = () => {
      void getCurrentUser().then((u) => {
        setAuthUser(u);
        if (u?.email) setContactEmail((prev) => prev || u.email);
      });
      void hasVerifiedAdultAccess().then((ok) => setAdultVerified(ok));
    };

    const cached = loadCachedUser();
    setAuthUser(cached);
    if (cached?.email) setContactEmail(cached.email);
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

  const updateAndSave = async (patch: Partial<AiSettings>, toast?: string) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    await saveAiSettings(next);
    if (toast) notify(toast);
  };

  const effectiveSafeMode = settings.safeMode || !adultVerified;

  const handleToggleSafeMode = async () => {
    if (effectiveSafeMode) {
      setAdultAttestation(false);
      setSafeVerifyError('');
      setSafeVerifyModal(true);
      return;
    }
    await updateAndSave({ safeMode: true }, 'Safe Mode ON');
  };

  const handleConfirmAdultAccess = async () => {
    if (!adultAttestation || !authUser || adultVerifyBusy) return;
    setAdultVerifyBusy(true);
    setSafeVerifyError('');
    try {
      const result = await confirmAdultAccess();
      if (result.error) {
        setSafeVerifyError(`Konfirmasi gagal: ${result.error}. Pastikan migration 0005 sudah diterapkan.`);
        return;
      }
      setAdultVerified(true);
      await updateAndSave({ safeMode: false }, 'Safe Mode OFF (21+)');
      setSafeVerifyModal(false);
    } finally {
      setAdultVerifyBusy(false);
    }
  };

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

  const openPanel = (key: PanelKey) => {
    setActivePanel(key);
    if (key === 'story-preference') {
      setPrefDraft(settings.storyPreference);
      setPrefSaved(false);
    }
    if (key === 'chat-profiles') {
      setEditingProfile(null);
    }
  };

  const startCreateProfile = () => {
    setEditingProfile({
      id: `prof-${Date.now().toString(36)}`,
      name: '',
      gender: '',
      personality: '',
      appearance: '',
      likes: '',
      dislikes: '',
      occupation: '',
      skills: '',
      other: '',
    });
    setShowGenderField(true);
    setVisibleExtraFields([]);
  };

  const startEditProfile = (profile: ChatProfile) => {
    setEditingProfile({ ...profile });
    setShowGenderField(Boolean(profile.gender));
    const extras = EXTRA_FIELDS.filter((f) => Boolean(profile[f.key])).map((f) => f.key);
    setVisibleExtraFields(extras);
  };

  const fillRandomProfile = () => {
    const sample = RANDOM_PROFILES[Math.floor(Math.random() * RANDOM_PROFILES.length)];
    setEditingProfile((prev) => ({
      id: prev?.id || `prof-${Date.now().toString(36)}`,
      ...sample,
    }));
    setShowGenderField(true);
    setVisibleExtraFields(['personality', 'appearance', 'occupation', 'likes', 'dislikes', 'skills']);
  };

  const handleSaveChatProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProfile || !editingProfile.name.trim()) return;
    const cleanProfile: ChatProfile = {
      ...editingProfile,
      name: editingProfile.name.trim(),
      gender: showGenderField ? editingProfile.gender : '',
    };
    const others = settings.chatProfiles.filter((p) => p.id !== cleanProfile.id);
    const nextList = [cleanProfile, ...others];
    await updateAndSave(
      {
        chatProfiles: nextList,
        activeProfileId: cleanProfile.id,
        personaName: cleanProfile.name,
        personaBio: buildPersonaSummary(cleanProfile),
      },
      `Chat profile "${cleanProfile.name}" saved!`,
    );
    setEditingProfile(null);
  };

  const profileCount = settings.chatProfiles.length;
  const profileCountLabel = `${profileCount} ${profileCount === 1 ? 'profile' : 'profiles'}`;
  const chatDisplayLabel = settings.chatDisplay.style === 'novel' ? 'Novel' : 'Chat';
  const themeLabel = settings.theme === 'light' ? 'Light' : settings.theme === 'system' ? 'System' : 'Dark';

  const recommendedLangs = LANGUAGE_OPTIONS.filter((l) => l.group === 'recommended');
  const otherLangs = LANGUAGE_OPTIONS.filter(
    (l) => l.group === 'other' && (!langQuery.trim() || l.label.toLowerCase().includes(langQuery.trim().toLowerCase())),
  );

  return (
    <div className={styles.profilePage}>
      <div className={styles.profileGrid}>
        <section className={`${styles.profilePanel} ${activePanel ? styles.mobileHide : ''}`} aria-label="Profile navigation">
          <h1 className={styles.pageTitle}>Profile</h1>

          <div className={styles.accountBox}>
            {!hydrated ? (
              <p className={styles.guestPrompt}>Memuat akun...</p>
            ) : authUser ? (
              <>
                <div className={styles.accountRow}>
                  <div className={styles.accountMeta}>
                    <img
                      className={styles.accountAvatar}
                      src={authUser.avatarUrl || 'https://bagelchat.ai/icons/logo-app.png'}
                      alt={authUser.displayName}
                      width="36"
                      height="36"
                    />
                    <div style={{ minWidth: 0 }}>
                      <div className={styles.accountName}>{authUser.displayName}</div>
                      <div className={styles.accountEmail}>{authUser.email}</div>
                    </div>
                  </div>
                  <span className={styles.cloudBadge}>Cloud Sync ON</span>
                </div>
                <div className={styles.accountActions}>
                  <button
                    type="button"
                    className={styles.smallBtn}
                    onClick={() => void handleSyncNow()}
                    disabled={syncBusy}
                  >
                    {syncBusy ? 'Syncing...' : 'Sync Now'}
                  </button>
                  <button type="button" className={styles.smallDangerBtn} onClick={() => void handleSignOut()}>
                    Sign out
                  </button>
                </div>
              </>
            ) : (
              <>
                <p className={styles.guestPrompt}>Sign up to use more features.</p>
                <Link className={styles.signinPrimaryBtn} href="/login/">
                  Sign in · Sign up
                </Link>
              </>
            )}
          </div>

          <section className={styles.group}>
            <h2 className={styles.groupHeading}>{ui(lang, 'chat')}</h2>
            <ul className={styles.settingList}>
              <li>
                <button
                  type="button"
                  className={`${styles.settingBtn} ${activePanel === 'chat-profiles' ? styles.settingBtnActive : ''}`}
                  onClick={() => openPanel('chat-profiles')}
                >
                  <span className={styles.settingIcon}><MenuIcon name="profiles" /></span>
                  <span className={styles.settingCopy}>
                    {ui(lang, 'chatProfiles')}
                    <small className={styles.settingSub}>{profileCountLabel}</small>
                  </span>
                  <span className={styles.settingChevron} aria-hidden="true">›</span>
                </button>
              </li>
              <li>
                <button type="button" className={styles.settingBtn} onClick={() => void handleToggleSafeMode()}>
                  <span className={styles.settingIcon}><MenuIcon name="safe" /></span>
                  <span className={styles.settingCopy}>{ui(lang, 'safeMode')}</span>
                  <span className={styles.toggle} role="switch" aria-checked={effectiveSafeMode} aria-label="Safe Mode" />
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className={`${styles.settingBtn} ${activePanel === 'story-preference' ? styles.settingBtnActive : ''}`}
                  onClick={() => openPanel('story-preference')}
                >
                  <span className={styles.settingIcon}><MenuIcon name="pref" /></span>
                  <span className={styles.settingCopy}>
                    {ui(lang, 'storyPreference')}
                    <small className={styles.settingSub}>{STORY_PREFERENCE_LABELS[settings.storyPreference ?? 2]}</small>
                  </span>
                  <span className={styles.settingChevron} aria-hidden="true">›</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className={`${styles.settingBtn} ${activePanel === 'chat-display' ? styles.settingBtnActive : ''}`}
                  onClick={() => openPanel('chat-display')}
                >
                  <span className={styles.settingIcon}><MenuIcon name="display" /></span>
                  <span className={styles.settingCopy}>
                    {ui(lang, 'chatDisplay')}
                    <small className={styles.settingSub}>{chatDisplayLabel}</small>
                  </span>
                  <span className={styles.settingChevron} aria-hidden="true">›</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className={`${styles.settingBtn} ${activePanel === 'ai-engine' ? styles.settingBtnActive : ''}`}
                  onClick={() => openPanel('ai-engine')}
                >
                  <span className={styles.settingIcon}><MenuIcon name="ai" /></span>
                  <span className={styles.settingCopy}>
                    AI Engine &amp; Images
                    <small className={styles.settingSub}>{settings.model}</small>
                  </span>
                  <span className={styles.settingChevron} aria-hidden="true">›</span>
                </button>
              </li>
            </ul>
          </section>

          <section className={styles.group}>
            <h2 className={styles.groupHeading}>App</h2>
            <ul className={styles.settingList}>
              <li>
                <button
                  type="button"
                  className={`${styles.settingBtn} ${activePanel === 'language' ? styles.settingBtnActive : ''}`}
                  onClick={() => openPanel('language')}
                >
                  <span className={styles.settingIcon}><MenuIcon name="lang" /></span>
                  <span className={styles.settingCopy}>
                    {ui(lang, 'languageLabel')}
                    <small className={styles.settingSub}>{getLanguageLabel(settings.language)}</small>
                  </span>
                  <span className={styles.settingChevron} aria-hidden="true">›</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className={`${styles.settingBtn} ${activePanel === 'theme' ? styles.settingBtnActive : ''}`}
                  onClick={() => openPanel('theme')}
                >
                  <span className={styles.settingIcon}><MenuIcon name="theme" /></span>
                  <span className={styles.settingCopy}>
                    {ui(lang, 'displayTheme')}
                    <small className={styles.settingSub}>{themeLabel}</small>
                  </span>
                  <span className={styles.settingChevron} aria-hidden="true">›</span>
                </button>
              </li>
            </ul>
          </section>

          <section className={styles.group}>
            <h2 className={styles.groupHeading}>Support</h2>
            <ul className={styles.settingList}>
              <li>
                <button
                  type="button"
                  className={`${styles.settingBtn} ${activePanel === 'notice' ? styles.settingBtnActive : ''}`}
                  onClick={() => openPanel('notice')}
                >
                  <span className={styles.settingIcon}><MenuIcon name="notice" /></span>
                  <span className={styles.settingCopy}>{ui(lang, 'notice')}</span>
                  <span className={styles.settingChevron} aria-hidden="true">›</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className={`${styles.settingBtn} ${activePanel === 'faq' ? styles.settingBtnActive : ''}`}
                  onClick={() => openPanel('faq')}
                >
                  <span className={styles.settingIcon}><MenuIcon name="faq" /></span>
                  <span className={styles.settingCopy}>{ui(lang, 'faq')}</span>
                  <span className={styles.settingChevron} aria-hidden="true">›</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className={`${styles.settingBtn} ${activePanel === 'contact' ? styles.settingBtnActive : ''}`}
                  onClick={() => openPanel('contact')}
                >
                  <span className={styles.settingIcon}><MenuIcon name="contact" /></span>
                  <span className={styles.settingCopy}>{ui(lang, 'contactUs')}</span>
                  <span className={styles.settingChevron} aria-hidden="true">›</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className={`${styles.settingBtn} ${activePanel === 'terms' ? styles.settingBtnActive : ''}`}
                  onClick={() => openPanel('terms')}
                >
                  <span className={styles.settingIcon}><MenuIcon name="terms" /></span>
                  <span className={styles.settingCopy}>{ui(lang, 'termsPolicies')}</span>
                  <span className={styles.settingChevron} aria-hidden="true">›</span>
                </button>
              </li>
              <li>
                <button
                  type="button"
                  className={`${styles.settingBtn} ${activePanel === 'about' ? styles.settingBtnActive : ''}`}
                  onClick={() => openPanel('about')}
                >
                  <span className={styles.settingIcon}><MenuIcon name="about" /></span>
                  <span className={styles.settingCopy}>{ui(lang, 'aboutZennAi')}</span>
                  <span className={styles.settingChevron} aria-hidden="true">›</span>
                </button>
              </li>
            </ul>
          </section>
        </section>

        <aside className={`${styles.profileRight} ${!activePanel ? styles.mobileHide : ''}`} role="complementary">
          {!activePanel ? (
            <div className={styles.emptyPane}>
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M5 3l14 7-6 2-2 6-6-15z" />
                <path d="M16 16l3 3M19 11h3M11 19v3" />
              </svg>
              <p>{ui(lang, 'pickItem')}</p>
            </div>
          ) : (
            <div className={styles.panelWrap}>
              <div className={styles.panelTopBar}>
                <button type="button" className={styles.backBtn} onClick={() => setActivePanel(null)}>
                  ← Go back
                </button>
              </div>

              {activePanel === 'chat-profiles' && (
                <>
                  {editingProfile ? (
                    <form onSubmit={(e) => void handleSaveChatProfile(e)} style={{ display: 'grid', gap: 16 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                        <h2 className={styles.panelTitle} style={{ margin: 0 }}>Create profile</h2>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button type="button" className={styles.ghostBtn} onClick={() => setEditingProfile(null)}>
                            Back to profiles
                          </button>
                          <button type="button" className={styles.ghostBtn} onClick={fillRandomProfile}>
                            Random
                          </button>
                        </div>
                      </div>

                      <div className={styles.panelBox}>
                        <label className={styles.formField}>
                          <div className={styles.fieldRowHeader}>
                            <span>Name</span>
                            <span>{new TextEncoder().encode(editingProfile.name).length} / 50</span>
                          </div>
                          <input
                            className={styles.input}
                            required
                            maxLength={50}
                            value={editingProfile.name}
                            onChange={(e) => setEditingProfile({ ...editingProfile, name: e.target.value })}
                            placeholder="Enter a name, up to 50 UTF-8 bytes."
                          />
                        </label>

                        {showGenderField ? (
                          <div className={styles.formField}>
                            <div className={styles.fieldRowHeader}>
                              <span>Gender</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setShowGenderField(false);
                                  setEditingProfile({ ...editingProfile, gender: '' });
                                }}
                                style={{ background: 'none', border: 0, color: '#a5b4fc', fontSize: 12, cursor: 'pointer' }}
                              >
                                Remove Gender field
                              </button>
                            </div>
                            <div className={styles.chipRow}>
                              {(['Male', 'Female', 'Non-binary'] as const).map((g) => (
                                <button
                                  key={g}
                                  type="button"
                                  className={`${styles.chipBtn} ${editingProfile.gender === g ? styles.chipBtnActive : ''}`}
                                  onClick={() => setEditingProfile({ ...editingProfile, gender: g })}
                                >
                                  {g}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div>
                            <button type="button" className={styles.chipBtn} onClick={() => setShowGenderField(true)}>
                              + Gender
                            </button>
                          </div>
                        )}

                        {visibleExtraFields.map((fieldKey) => {
                          const meta = EXTRA_FIELDS.find((f) => f.key === fieldKey)!;
                          return (
                            <label key={fieldKey} className={styles.formField}>
                              <div className={styles.fieldRowHeader}>
                                <span>{meta.label}</span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setVisibleExtraFields((prev) => prev.filter((k) => k !== fieldKey));
                                    setEditingProfile({ ...editingProfile, [fieldKey]: '' });
                                  }}
                                  style={{ background: 'none', border: 0, color: '#a5b4fc', fontSize: 12, cursor: 'pointer' }}
                                >
                                  Remove
                                </button>
                              </div>
                              <input
                                className={styles.input}
                                value={String(editingProfile[fieldKey] || '')}
                                onChange={(e) => setEditingProfile({ ...editingProfile, [fieldKey]: e.target.value })}
                                placeholder={meta.placeholder}
                              />
                            </label>
                          );
                        })}

                        {EXTRA_FIELDS.some((f) => !visibleExtraFields.includes(f.key)) && (
                          <div className={styles.formField}>
                            <span>Add a field</span>
                            <div className={styles.chipRow}>
                              {EXTRA_FIELDS.filter((f) => !visibleExtraFields.includes(f.key)).map((f) => (
                                <button
                                  key={f.key}
                                  type="button"
                                  className={styles.chipBtn}
                                  onClick={() => setVisibleExtraFields((prev) => [...prev, f.key])}
                                >
                                  + {f.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        )}

                        <label className={styles.formField}>
                          <div className={styles.fieldRowHeader}>
                            <span>Other</span>
                            <span>
                              Total description{' '}
                              {(editingProfile.personality || '').length +
                                (editingProfile.appearance || '').length +
                                (editingProfile.likes || '').length +
                                (editingProfile.dislikes || '').length +
                                (editingProfile.occupation || '').length +
                                (editingProfile.skills || '').length +
                                (editingProfile.other || '').length}
                              /1000
                            </span>
                          </div>
                          <textarea
                            className={styles.textarea}
                            value={editingProfile.other || ''}
                            onChange={(e) => setEditingProfile({ ...editingProfile, other: e.target.value })}
                            placeholder="Add anything else you would like to share."
                          />
                        </label>

                        <button type="submit" className={styles.primaryBtn} disabled={!editingProfile.name.trim()}>
                          Save
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <h2 className={styles.panelTitle}>Chat profiles</h2>
                      {settings.chatProfiles.length === 0 ? (
                        <div className={styles.panelBox} style={{ justifyItems: 'start' }}>
                          <p className={styles.panelLead} style={{ margin: 0 }}>Create your first chat profile.</p>
                          <button type="button" className={styles.primaryBtn} onClick={startCreateProfile}>
                            Create profile
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'grid', gap: 12 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <p className={styles.panelLead} style={{ margin: 0 }}>
                              Pilih persona aktif untuk semua sesi cerita AI kamu.
                            </p>
                            <button type="button" className={styles.primaryBtn} onClick={startCreateProfile}>
                              + Create profile
                            </button>
                          </div>
                          {settings.chatProfiles.map((prof) => {
                            const isActive = settings.activeProfileId === prof.id || (!settings.activeProfileId && settings.chatProfiles[0]?.id === prof.id);
                            return (
                              <div key={prof.id} className={styles.listCard} style={{ borderColor: isActive ? 'var(--purple)' : undefined }}>
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                                  <div>
                                    <strong style={{ fontSize: 15 }}>{prof.name}</strong>
                                    {prof.gender && <span style={{ marginLeft: 8, fontSize: 11.5, color: 'var(--muted)' }}>({prof.gender})</span>}
                                    {isActive && <span className={styles.cloudBadge} style={{ marginLeft: 8 }}>Active</span>}
                                  </div>
                                  <div style={{ display: 'flex', gap: 8 }}>
                                    {!isActive && (
                                      <button
                                        type="button"
                                        className={styles.smallBtn}
                                        onClick={() =>
                                          void updateAndSave(
                                            {
                                              activeProfileId: prof.id,
                                              personaName: prof.name,
                                              personaBio: buildPersonaSummary(prof),
                                            },
                                            `Active profile: ${prof.name}`,
                                          )
                                        }
                                      >
                                        Use
                                      </button>
                                    )}
                                    <button type="button" className={styles.smallBtn} onClick={() => startEditProfile(prof)}>
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      className={styles.smallDangerBtn}
                                      onClick={() => {
                                        const remaining = settings.chatProfiles.filter((p) => p.id !== prof.id);
                                        const nextActive = remaining[0];
                                        void updateAndSave({
                                          chatProfiles: remaining,
                                          activeProfileId: nextActive?.id || '',
                                          personaName: nextActive?.name || DEFAULT_AI_SETTINGS.personaName,
                                          personaBio: nextActive ? buildPersonaSummary(nextActive) : DEFAULT_AI_SETTINGS.personaBio,
                                        });
                                      }}
                                    >
                                      Delete
                                    </button>
                                  </div>
                                </div>
                                <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>{buildPersonaSummary(prof)}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </>
                  )}
                </>
              )}

              {activePanel === 'story-preference' && (
                <>
                  <h2 className={styles.panelTitle}>Story preference</h2>
                  <p className={styles.panelLead}>What stories should we recommend? You can easily change this anytime.</p>
                  <div className={styles.radioStack}>
                    {[
                      {
                        idx: 0 as StoryPreference,
                        tag: 'Popular with male users',
                        name: 'Stories with female characters',
                        image: 'https://bagelchat.ai/illustrations/story-preference-female.jpg',
                      },
                      {
                        idx: 1 as StoryPreference,
                        tag: 'Popular with female users',
                        name: 'Stories with male characters',
                        image: 'https://bagelchat.ai/illustrations/story-preference-male.jpg',
                      },
                      {
                        idx: 2 as StoryPreference,
                        tag: 'Popular with everyone',
                        name: 'Stories anyone can enjoy',
                        mark: 'ALL',
                      },
                    ].map((opt) => (
                      <button
                        key={opt.idx}
                        type="button"
                        className={styles.radioCard}
                        aria-pressed={prefDraft === opt.idx}
                        onClick={() => {
                          setPrefDraft(opt.idx);
                          setPrefSaved(false);
                        }}
                      >
                        <span className={styles.radioAvatar}>
                          {opt.image ? <img src={opt.image} alt="" /> : opt.mark}
                        </span>
                        <span style={{ flex: 1 }}>
                          <small style={{ display: 'block', color: 'var(--muted)', fontSize: 11.5 }}>{opt.tag}</small>
                          <strong style={{ fontSize: 14 }}>{opt.name}</strong>
                        </span>
                        {prefDraft === opt.idx && <span style={{ color: 'var(--purple)', fontWeight: 700 }}>✓</span>}
                      </button>
                    ))}
                  </div>
                  <div style={{ marginTop: 16 }}>
                    <button
                      type="button"
                      className={styles.primaryBtn}
                      disabled={prefDraft === settings.storyPreference && prefSaved}
                      onClick={async () => {
                        await updateAndSave(
                          { storyPreference: prefDraft },
                          `Story preference: ${STORY_PREFERENCE_LABELS[prefDraft]}`,
                        );
                        setPrefSaved(true);
                      }}
                    >
                      {prefSaved ? '✓ Saved' : 'Done'}
                    </button>
                  </div>
                </>
              )}

              {activePanel === 'chat-display' && (
                <>
                  <h2 className={styles.panelTitle}>Chat display settings</h2>
                  <p className={styles.panelLead}>Sesuaikan tampilan obrolan cerita dan lihat pratinjau langsung di bawah ini.</p>

                  <div style={{ display: 'grid', gap: 18 }}>
                    <div
                      className={styles.previewBox}
                      style={{
                        background: settings.chatDisplay.backgroundEffect
                          ? 'radial-gradient(circle at top right, #6751ff29, transparent 60%), var(--panel)'
                          : 'var(--panel)',
                        fontSize: `${12 + settings.chatDisplay.textSize * 1.1}px`,
                        lineHeight: 1.2 + settings.chatDisplay.lineSpacing * 0.16,
                      }}
                    >
                      <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: 0.6 }}>
                        Preview
                      </span>
                      <p style={{ margin: 0, color: 'var(--muted)' }}>
                        Lampu lorong sedikit redup saat pintu ruangan terbuka perlahan.
                      </p>
                      {settings.chatDisplay.style === 'chat' ? (
                        <div>
                          <strong>Doyoung Woo:</strong> &ldquo;Akhirnya kamu datang juga. Sudah kuduga kamu bakal memilih jalan ini.&rdquo;
                        </div>
                      ) : (
                        <div style={{ display: 'grid', gap: 4 }}>
                          <strong style={{ fontSize: 12, color: '#a5b4fc' }}>Doyoung Woo</strong>
                          <div className={styles.previewNovelBubble}>
                            &ldquo;Akhirnya kamu datang juga. Sudah kuduga kamu bakal memilih jalan ini.&rdquo;
                          </div>
                        </div>
                      )}
                      {settings.chatDisplay.alwaysShowAssets && (
                        <img
                          src={homeCoverImages[0]}
                          alt="Example scene preview"
                          style={{
                            width: `${38 + settings.chatDisplay.imageSize * 12}%`,
                            aspectRatio: '16 / 10',
                            objectFit: 'cover',
                            borderRadius: 10,
                            border: '1px solid var(--line)',
                            display: 'block',
                          }}
                        />
                      )}
                      <div style={{ justifySelf: 'end', padding: '7px 12px', borderRadius: 12, background: 'var(--deep)', color: '#fff', fontSize: 13 }}>
                        Oh, I see!
                      </div>
                    </div>

                    <div className={styles.panelBox}>
                      <div className={styles.formField}>
                        <span>Display style</span>
                        <div className={styles.segmented}>
                          {(['chat', 'novel'] as const).map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              className={`${styles.segBtn} ${settings.chatDisplay.style === mode ? styles.segBtnActive : ''}`}
                              onClick={() =>
                                void updateAndSave({
                                  chatDisplay: { ...settings.chatDisplay, style: mode },
                                })
                              }
                            >
                              {mode === 'chat' ? 'Chat' : 'Novel'}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className={styles.sliderRow}>
                        <div className={styles.sliderHead}>
                          <span>Text size</span>
                          <strong>{settings.chatDisplay.textSize}</strong>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={5}
                          value={settings.chatDisplay.textSize}
                          onChange={(e) =>
                            void updateAndSave({
                              chatDisplay: { ...settings.chatDisplay, textSize: Number(e.target.value) },
                            })
                          }
                        />
                      </div>

                      <div className={styles.sliderRow}>
                        <div className={styles.sliderHead}>
                          <span>Line spacing</span>
                          <strong>{settings.chatDisplay.lineSpacing}</strong>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={5}
                          value={settings.chatDisplay.lineSpacing}
                          onChange={(e) =>
                            void updateAndSave({
                              chatDisplay: { ...settings.chatDisplay, lineSpacing: Number(e.target.value) },
                            })
                          }
                        />
                      </div>

                      <div className={styles.sliderRow}>
                        <div className={styles.sliderHead}>
                          <span>Image size</span>
                          <strong>{settings.chatDisplay.imageSize}</strong>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={5}
                          value={settings.chatDisplay.imageSize}
                          onChange={(e) =>
                            void updateAndSave({
                              chatDisplay: { ...settings.chatDisplay, imageSize: Number(e.target.value) },
                            })
                          }
                        />
                      </div>

                      <div className={styles.switchRow}>
                        <span>Always show assets</span>
                        <button
                          type="button"
                          className={styles.toggle}
                          role="switch"
                          aria-checked={settings.chatDisplay.alwaysShowAssets}
                          onClick={() =>
                            void updateAndSave({
                              chatDisplay: {
                                ...settings.chatDisplay,
                                alwaysShowAssets: !settings.chatDisplay.alwaysShowAssets,
                              },
                            })
                          }
                        />
                      </div>

                      <div className={styles.switchRow}>
                        <span>Background effect</span>
                        <button
                          type="button"
                          className={styles.toggle}
                          role="switch"
                          aria-checked={settings.chatDisplay.backgroundEffect}
                          onClick={() =>
                            void updateAndSave({
                              chatDisplay: {
                                ...settings.chatDisplay,
                                backgroundEffect: !settings.chatDisplay.backgroundEffect,
                              },
                            })
                          }
                        />
                      </div>
                    </div>
                  </div>
                </>
              )}

              {activePanel === 'ai-engine' && (
                <>
                  <h2 className={styles.panelTitle}>AI Story &amp; Image Backend</h2>
                  <p className={styles.panelLead}>
                    Kosongkan Endpoint &amp; API Key untuk memakai proxy server Vercel (/api/ai — rotasi otomatis 11 key Gemini + fallback OpenRouter).
                  </p>
                  <form
                    className={styles.panelBox}
                    onSubmit={(e) => {
                      e.preventDefault();
                      void updateAndSave(settings, 'AI settings saved!');
                    }}
                  >
                    <label className={styles.formField}>
                      <span>Model ID</span>
                      <input
                        className={styles.input}
                        value={settings.model}
                        onChange={(e) => setSettings({ ...settings, model: e.target.value })}
                        placeholder="gemini-3.1-flash-lite"
                      />
                      <div className={styles.chipRow} style={{ marginTop: 4 }}>
                        {MODEL_PRESETS.map((preset) => (
                          <button
                            key={preset}
                            type="button"
                            className={`${styles.chipBtn} ${settings.model === preset ? styles.chipBtnActive : ''}`}
                            onClick={() => void updateAndSave({ model: preset }, `Model: ${preset}`)}
                          >
                            {preset}
                          </button>
                        ))}
                      </div>
                    </label>

                    <label className={styles.formField}>
                      <span>Custom Endpoint (opsional)</span>
                      <input
                        className={styles.input}
                        value={settings.endpoint}
                        onChange={(e) => setSettings({ ...settings, endpoint: e.target.value })}
                        placeholder="Kosong = Vercel /api/ai (atau http://localhost:20128/v1)"
                      />
                    </label>

                    <label className={styles.formField}>
                      <span>Custom API Key (opsional)</span>
                      <input
                        className={styles.input}
                        type="password"
                        value={settings.apiKey}
                        onChange={(e) => setSettings({ ...settings, apiKey: e.target.value })}
                        placeholder="Kosong = pakai key server Vercel"
                      />
                    </label>

                    <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={settings.imageGen}
                        onChange={(e) => void updateAndSave({ imageGen: e.target.checked })}
                      />
                      <span>Generate scene illustrations with AI (Pollinations Flux)</span>
                    </label>

                    <div style={{ display: 'flex', gap: 10 }}>
                      <button type="submit" className={styles.primaryBtn}>
                        Save Settings
                      </button>
                      <button
                        type="button"
                        className={styles.ghostBtn}
                        onClick={() => void updateAndSave(DEFAULT_AI_SETTINGS, 'Reset to default settings')}
                      >
                        Reset
                      </button>
                    </div>
                  </form>
                </>
              )}

              {activePanel === 'language' && (
                <>
                  <h2 className={styles.panelTitle}>Language</h2>
                  <p className={styles.panelLead}>
                    Choose your preferred language. Pilihan ini mengatur bahasa respons AI cerita baru yang kamu mulai.
                  </p>
                  <div style={{ display: 'grid', gap: 18 }}>
                    <button
                      type="button"
                      className={`${styles.langBtn} ${settings.language === 'system' ? styles.langBtnActive : ''}`}
                      onClick={() => void updateAndSave({ language: 'system' }, 'Language: System default')}
                    >
                      <div>
                        <strong>System default</strong>
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>Follow your device language settings.</div>
                      </div>
                      {settings.language === 'system' && <span>✓</span>}
                    </button>

                    <div>
                      <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>Recommended</h3>
                      <div className={styles.langGrid}>
                        {recommendedLangs.map((l) => (
                          <button
                            key={l.code}
                            type="button"
                            className={`${styles.langBtn} ${settings.language === l.code ? styles.langBtnActive : ''}`}
                            onClick={() => void updateAndSave({ language: l.code }, `Language: ${l.label}`)}
                          >
                            <span>{l.label}</span>
                            {settings.language === l.code && <span>✓</span>}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>All other languages</h3>
                      <input
                        className={styles.input}
                        style={{ marginBottom: 10 }}
                        value={langQuery}
                        onChange={(e) => setLangQuery(e.target.value)}
                        placeholder="Search languages..."
                      />
                      <div className={styles.langGrid}>
                        {otherLangs.map((l) => (
                          <button
                            key={l.code}
                            type="button"
                            className={`${styles.langBtn} ${settings.language === l.code ? styles.langBtnActive : ''}`}
                            onClick={() => void updateAndSave({ language: l.code }, `Language: ${l.label}`)}
                          >
                            <span>{l.label}</span>
                            {settings.language === l.code && <span>✓</span>}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              )}

              {activePanel === 'theme' && (
                <>
                  <h2 className={styles.panelTitle}>Display theme</h2>
                  <p className={styles.panelLead}>Pilih tema tampilan untuk seluruh antarmuka zennAI.</p>
                  <div className={styles.radioStack}>
                    {([
                      { id: 'system', name: 'System', desc: 'Mengikuti pengaturan tema perangkatmu' },
                      { id: 'light', name: 'Light', desc: 'Tampilan terang yang bersih' },
                      { id: 'dark', name: 'Dark', desc: 'Tampilan gelap nyaman di mata (Default)' },
                    ] as Array<{ id: ThemePreference; name: string; desc: string }>).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        className={styles.radioCard}
                        aria-checked={settings.theme === t.id}
                        onClick={() => void updateAndSave({ theme: t.id }, `Display theme: ${t.name}`)}
                      >
                        <span style={{ flex: 1 }}>
                          <strong style={{ display: 'block', fontSize: 15 }}>{t.name}</strong>
                          <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>{t.desc}</span>
                        </span>
                        {settings.theme === t.id && <span style={{ color: 'var(--purple)', fontWeight: 700 }}>✓</span>}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {activePanel === 'notice' && (
                <>
                  <h2 className={styles.panelTitle}>Notice</h2>
                  <p className={styles.panelLead}>Pengumuman &amp; pembaruan terbaru platform zennAI.</p>
                  <div style={{ display: 'grid', gap: 10 }}>
                    {NOTICES.map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        className={styles.listCard}
                        onClick={() => setOpenNotice(openNotice === n.id ? '' : n.id)}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12 }}>
                          <strong style={{ fontSize: 14 }}>{n.title}</strong>
                          <span style={{ fontSize: 12, color: 'var(--muted)', whiteSpace: 'nowrap' }}>{n.date}</span>
                        </div>
                        {openNotice === n.id && (
                          <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--muted)', lineHeight: 1.5 }}>{n.body}</p>
                        )}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {activePanel === 'faq' && (
                <>
                  <h2 className={styles.panelTitle}>FAQ</h2>
                  <p className={styles.panelLead}>Pertanyaan yang sering diajukan seputar zennAI.</p>
                  <input
                    className={styles.input}
                    style={{ marginBottom: 16 }}
                    value={faqQuery}
                    onChange={(e) => setFaqQuery(e.target.value)}
                    placeholder="Search questions..."
                  />
                  <div style={{ display: 'grid', gap: 18 }}>
                    {FAQ_CATEGORIES.map((cat) => {
                      const matches = cat.items.filter(
                        (item) =>
                          !faqQuery.trim() ||
                          item.q.toLowerCase().includes(faqQuery.trim().toLowerCase()) ||
                          item.a.toLowerCase().includes(faqQuery.trim().toLowerCase()),
                      );
                      if (matches.length === 0) return null;
                      return (
                        <div key={cat.category} style={{ display: 'grid', gap: 8 }}>
                          <h3 style={{ margin: 0, fontSize: 14, color: 'var(--muted)' }}>{cat.category}</h3>
                          {matches.map((item) => (
                            <button
                              key={item.q}
                              type="button"
                              className={styles.listCard}
                              onClick={() => setOpenFaq(openFaq === item.q ? '' : item.q)}
                            >
                              <strong style={{ fontSize: 13.5 }}>{item.q}</strong>
                              {openFaq === item.q && (
                                <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--muted)', lineHeight: 1.5 }}>
                                  {item.a}
                                </p>
                              )}
                            </button>
                          ))}
                        </div>
                      );
                    })}
                    <div className={styles.panelBox}>
                      <span style={{ fontSize: 13, color: 'var(--muted)' }}>If you can&apos;t find your answer, send us a message.</span>
                      <div>
                        <button type="button" className={styles.primaryBtn} onClick={() => openPanel('contact')}>
                          Contact us
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {activePanel === 'contact' && (
                <>
                  <h2 className={styles.panelTitle}>Contact Us</h2>
                  <p className={styles.panelLead}>We&apos;ll reply to the email address you enter.</p>
                  <form
                    className={styles.panelBox}
                    onSubmit={(e) => {
                      e.preventDefault();
                      setContactSent(true);
                      notify('Pesan dukungan berhasil dicatat!');
                    }}
                  >
                    <label className={styles.formField}>
                      <span>Email address</span>
                      <input
                        className={styles.input}
                        type="email"
                        required
                        value={contactEmail}
                        onChange={(e) => setContactEmail(e.target.value)}
                        placeholder="name@example.com"
                      />
                    </label>
                    <label className={styles.formField}>
                      <span>Username (optional)</span>
                      <input
                        className={styles.input}
                        value={contactUsername}
                        onChange={(e) => setContactUsername(e.target.value)}
                        placeholder="@zenn123"
                      />
                    </label>
                    <label className={styles.formField}>
                      <span>Subject</span>
                      <input
                        className={styles.input}
                        required
                        value={contactSubject}
                        onChange={(e) => setContactSubject(e.target.value)}
                        placeholder="Ringkasan singkat pertanyaanmu"
                      />
                    </label>
                    <label className={styles.formField}>
                      <span>How can we help?</span>
                      <textarea
                        className={styles.textarea}
                        required
                        rows={4}
                        value={contactMessage}
                        onChange={(e) => setContactMessage(e.target.value)}
                        placeholder="Jelaskan apa yang terjadi serta perangkat atau browser yang kamu pakai."
                      />
                    </label>
                    <button type="submit" className={styles.primaryBtn}>
                      Send message
                    </button>
                    {contactSent && (
                      <div style={{ fontSize: 12.5, color: '#22c55e' }}>
                        ✓ Pesan kamu sudah diterima. Tim akan menindaklanjuti ke {contactEmail}.
                      </div>
                    )}
                  </form>
                </>
              )}

              {activePanel === 'terms' && (
                <>
                  <h2 className={styles.panelTitle}>Terms &amp; Policies</h2>
                  <div style={{ display: 'grid', gap: 10 }}>
                    {[
                      {
                        id: 'tos',
                        title: 'Terms of Service',
                        body: 'zennAI menyediakan platform cerita interaktif berbasis AI. Konten yang dihasilkan ditujukan untuk hiburan fiktif pribadi.',
                      },
                      {
                        id: 'privacy',
                        title: 'Privacy Policy',
                        body: 'Data sesi cerita & preferensi tersimpan secara privat di browser atau terenkripsi di akun Supabase pribadimu (RLS aktif). API key kustom milikmu tidak pernah dikirim ke database cloud.',
                      },
                      {
                        id: 'other',
                        title: 'Other Policies & Safe Mode Guidelines',
                        body: 'Safe Mode aktif secara default untuk menyaring konten sensitif. Pengguna berusia 21+ yang sudah masuk akun dapat mengatur preferensi sesuai kebijakan komunitas.',
                      },
                    ].map((doc) => (
                      <button
                        key={doc.id}
                        type="button"
                        className={styles.listCard}
                        onClick={() => setOpenTerm(openTerm === doc.id ? '' : doc.id)}
                      >
                        <strong style={{ fontSize: 14 }}>{doc.title}</strong>
                        {openTerm === doc.id && (
                          <p style={{ margin: '6px 0 0', fontSize: 13, color: 'var(--muted)', lineHeight: 1.55 }}>{doc.body}</p>
                        )}
                      </button>
                    ))}
                  </div>
                </>
              )}

              {activePanel === 'about' && (
                <>
                  <h2 className={styles.panelTitle}>About zennAI</h2>
                  <div className={styles.panelBox}>
                    <button
                      type="button"
                      className={styles.ghostBtn}
                      style={{ justifyContent: 'space-between' }}
                      onClick={() => setShowLicenses(!showLicenses)}
                    >
                      <span>Open source licenses</span>
                      <span>{showLicenses ? '⌃' : '⌄'}</span>
                    </button>
                    {showLicenses && (
                      <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--muted)', fontSize: 12.5, display: 'grid', gap: 6 }}>
                        <li>Next.js 16 (MIT License)</li>
                        <li>React 19 (MIT License)</li>
                        <li>@supabase/supabase-js (MIT License)</li>
                        <li>TypeScript (Apache-2.0 License)</li>
                        <li>Pollinations Flux Image Engine</li>
                      </ul>
                    )}
                    <p style={{ margin: 0, fontSize: 12.5, color: 'var(--muted)' }}>
                      © 2026 zennAI · Interactive Story Platform
                    </p>
                  </div>
                </>
              )}
            </div>
          )}
        </aside>
      </div>

      {safeVerifyModal && (
        <div
          className="backdrop"
          role="presentation"
          onClick={(e) => { if (e.target === e.currentTarget) setSafeVerifyModal(false); }}
        >
          <section className="dialog" role="dialog" aria-modal="true" aria-labelledby="safe-verify-title">
            <div className="dialog-body" style={{ display: 'grid', gap: 12 }}>
              <span className="eyebrow">Konfirmasi akses 21+</span>
              <h2 id="safe-verify-title" style={{ margin: 0 }}>Mode dewasa memerlukan akun dan pernyataan usia.</h2>
              <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                Pernyataan ini mencatat waktu konfirmasi pada akun. Ini bukan pemeriksaan identitas.
              </p>
              <div style={{ display: 'grid', gap: 8, marginTop: 6 }}>
                {!authUser ? (
                  <Link className="primary" href="/login/?next=/profile/" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none', color: '#fff' }}>
                    Masuk dengan Google atau Email
                  </Link>
                ) : (
                  <>
                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: 9, fontSize: 13 }}>
                      <input type="checkbox" checked={adultAttestation} onChange={(e) => setAdultAttestation(e.target.checked)} />
                      <span>Saya menyatakan berusia 21 tahun atau lebih dan meminta akses mode dewasa.</span>
                    </label>
                    {safeVerifyError && <p role="alert" className="muted" style={{ margin: 0, color: '#ef4444', fontSize: 12 }}>{safeVerifyError}</p>}
                    <button type="button" className="primary" disabled={!adultAttestation || adultVerifyBusy} onClick={() => void handleConfirmAdultAccess()}>
                      {adultVerifyBusy ? 'Menyimpan...' : 'Konfirmasi dan matikan Safe Mode'}
                    </button>
                  </>
                )}
                <button type="button" className="secondary" onClick={() => setSafeVerifyModal(false)}>
                  Tetap aktifkan Safe Mode
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
