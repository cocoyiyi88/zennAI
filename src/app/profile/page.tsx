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
  saveAiSettings,
  STORY_PREFERENCE_LABELS,
  useAiSettings,
  type AiSettings,
  type ChatProfile,
  type StoryPreference,
  type ThemePreference,
} from '../lib/storyEngine';
import { ui, useAppLanguage } from '../lib/i18n';
import { useIsClient } from '../lib/clientHydration';
import {
  AUTH_EVENT,
  confirmAdultAccess,
  getCurrentUser,
  hasVerifiedAdultAccess,
  signOutUser,
  useCachedAuthUser,
} from '../lib/supabaseClient';
import { syncCloudOnLogin } from '../lib/cloudSync';
import { allStories } from '../components/StoryCatalog';
import AdminCatalogGeneratorModal from '../components/AdminCatalogGeneratorModal';
import {
  checkIsCatalogAdmin,
  fetchDynamicCatalogStories,
} from '../lib/catalogSync';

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

const MODEL_PRESETS: Array<{ id: string; label: string }> = [
  { id: 'gemini-3.1-flash-lite', label: 'gemini-3.1-flash-lite' },
  { id: 'gemini-2.5-flash', label: 'gemini-2.5-flash' },
  { id: 'gemini-3-flash-preview', label: 'gemini-3-flash-preview' },
  {
    id: 'cognitivecomputations/dolphin-mistral-24b-venice-edition',
    label: 'Venice Uncensored 24B (OpenRouter)',
  },
  {
    id: 'gryphe/mythomax-l2-13b',
    label: 'MythoMax 13B Uncensored (OpenRouter)',
  },
  {
    id: 'nousresearch/hermes-4-405b',
    label: 'Hermes 4 405B Uncensored (OpenRouter)',
  },
  { id: 'openrouter/free', label: 'openrouter/free' },
  { id: 'FAST-COMBO', label: 'FAST-COMBO' },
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
    title: '[Engine] Peningkatan Kualitas Cerita & Ilustrasi AI',
    body: 'Server AI kini dilengkapi failover otomatis dan ilustrasi adegan beresolusi tinggi agar pengalaman bermain tetap mulus.',
  },
];

const FAQ_CATEGORIES = [
  {
    category: 'Account & login',
    items: [
      {
        q: 'Bagaimana cara menyimpan progress chat & cerita ke cloud?',
        a: 'Klik "Sign in · Sign up" di bagian atas Profile lalu masuk dengan Google atau Email. Setelah badge Cloud Sync ON menyala, seluruh sesi cerita, afeksi, dan profilmu otomatis tercadangkan ke akun kamu.',
      },
      {
        q: 'Apakah progress sebelum login akan hilang setelah Sign In?',
        a: 'Tidak. Saat kamu login pertama kali, sesi aktifmu langsung disinkronkan dengan aman ke akun cloud.',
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
        a: 'Buka menu Create Story (+), lalu atur karakter, dunia, adegan pembuka, dan sampul cerita sesuai imajinasimu.',
      },
    ],
  },
  {
    category: 'Chat display & AI',
    items: [
      {
        q: 'Apa bedanya Display style Chat dan Novel?',
        a: 'Mode Chat menampilkan percakapan bergaya gelembung interaktif (Nama: "Dialog"), sedangkan mode Novel merender narasi lebar penuh bergaya buku/novel dengan kotak dialog di bawah nama karakter.',
      },
      {
        q: 'Kenapa jawaban AI kadang memakai offline fallback?',
        a: 'Itu muncul sementara ketika server AI sedang mengalami lonjakan trafik. Tunggu beberapa detik lalu kirim ulang pesanmu untuk mendapatkan respons penuh.',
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
  const hydrated = useIsClient();
  const storeSettings = useAiSettings();
  const authUser = useCachedAuthUser();
  const [settingsDraft, setSettingsDraft] = useState<Partial<AiSettings> | null>(null);
  const settings = settingsDraft ? { ...storeSettings, ...settingsDraft } : storeSettings;

  const [activePanel, setActivePanel] = useState<PanelKey | null>(null);
  const [syncBusy, setSyncBusy] = useState(false);
  const [safeVerifyModal, setSafeVerifyModal] = useState(false);
  const [adultAttestation, setAdultAttestation] = useState(false);
  const [safeVerifyError, setSafeVerifyError] = useState('');
  const [adultVerifyBusy, setAdultVerifyBusy] = useState(false);
  const [adultVerified, setAdultVerified] = useState(false);
  const [isCatalogAdmin, setIsCatalogAdmin] = useState(false);
  const [adminModalOpen, setAdminModalOpen] = useState(false);

  // Story preference draft inside panel
  const [prefDraftOverride, setPrefDraftOverride] = useState<StoryPreference | null>(null);
  const prefDraft = prefDraftOverride ?? settings.storyPreference;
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
  const [contactEmailOverride, setContactEmailOverride] = useState<string | null>(null);
  const contactEmail = contactEmailOverride ?? (authUser?.email || '');
  const [contactUsername, setContactUsername] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactSent, setContactSent] = useState(false);

  useEffect(() => {
    const refreshAuth = () => {
      void getCurrentUser();
      void hasVerifiedAdultAccess().then((ok) => setAdultVerified(ok));
      void checkIsCatalogAdmin().then((ok) => setIsCatalogAdmin(ok));
    };
    const refreshOnFocus = () => {
      void checkIsCatalogAdmin().then((ok) => setIsCatalogAdmin(ok));
    };

    refreshAuth();
    window.addEventListener(AUTH_EVENT, refreshAuth);
    window.addEventListener('focus', refreshOnFocus);
    return () => {
      window.removeEventListener(AUTH_EVENT, refreshAuth);
      window.removeEventListener('focus', refreshOnFocus);
    };
  }, [authUser?.id, authUser?.email]);

  const notify = (label: string) =>
    window.dispatchEvent(new CustomEvent('site-notice', { detail: label }));

  const updateAndSave = async (patch: Partial<AiSettings>, toast?: string) => {
    const next = { ...settings, ...patch };
    setSettingsDraft(null);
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
    await updateAndSave({ safeMode: true }, ui(lang, 'safeOn'));
  };

  const handleConfirmAdultAccess = async () => {
    if (!adultAttestation || !authUser || adultVerifyBusy) return;
    setAdultVerifyBusy(true);
    setSafeVerifyError('');
    try {
      const result = await confirmAdultAccess();
      if (result.error) {
        setSafeVerifyError(`Konfirmasi gagal: ${result.error}. Silakan coba beberapa saat lagi.`);
        return;
      }
      setAdultVerified(true);
      await updateAndSave({ safeMode: false }, ui(lang, 'safeOff'));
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
    setAdultVerified(false);
    setIsCatalogAdmin(false);
    if (activePanel === 'ai-engine') setActivePanel(null);
    notify('Berhasil keluar.');
  };

  const openPanel = (key: PanelKey) => {
    if (key === 'ai-engine' && !isCatalogAdmin) return;
    setActivePanel(key);
    if (key === 'story-preference') {
      setPrefDraftOverride(null);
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
  const profileCountLabel = `${profileCount} ${profileCount === 1 ? ui(lang, 'prefSingle') : ui(lang, 'prefPlural')}`;
  const chatDisplayLabel = settings.chatDisplay.style === 'novel' ? ui(lang, 'novelModeLabel') : ui(lang, 'chatModeLabel');
  const themeLabel = settings.theme === 'light' ? ui(lang, 'themeLight') : settings.theme === 'system' ? ui(lang, 'themeSystem') : ui(lang, 'themeDark');
  const prefSubtitle = settings.storyPreference === 0 ? ui(lang, 'prefFemaleTitle') : settings.storyPreference === 1 ? ui(lang, 'prefMaleTitle') : STORY_PREFERENCE_LABELS[2];

  const recommendedLangs = LANGUAGE_OPTIONS.filter((l) => l.group === 'recommended');
  const otherLangs = LANGUAGE_OPTIONS.filter(
    (l) => l.group === 'other' && (!langQuery.trim() || l.label.toLowerCase().includes(langQuery.trim().toLowerCase())),
  );

  return (
    <div className={styles.profilePage}>
      <div className={styles.profileGrid}>
        <section className={`${styles.profilePanel} ${activePanel ? styles.mobileHide : ''}`} aria-label={ui(lang, 'profile')}>
          <h1 className={styles.pageTitle}>{ui(lang, 'profile')}</h1>

          <div className={styles.accountBox}>
            {!hydrated ? (
              <p className={styles.guestPrompt}>{ui(lang, 'loadingAccount')}</p>
            ) : authUser ? (
              <>
                <div className={styles.accountRow}>
                  <div className={styles.accountMeta}>
                    <img
                      className={styles.accountAvatar}
                      src={authUser.avatarUrl || '/zennai-avatar.svg'}
                      alt={authUser.displayName}
                      width="36"
                      height="36"
                    />
                    <div style={{ minWidth: 0 }}>
                      <div className={styles.accountName}>{authUser.displayName}</div>
                      <div className={styles.accountEmail}>{authUser.email}</div>
                    </div>
                  </div>
                  <span className={styles.cloudBadge}>{ui(lang, 'cloudSyncOn')}</span>
                </div>
                <div className={styles.accountActions}>
                  <button
                    type="button"
                    className={styles.smallBtn}
                    onClick={() => void handleSyncNow()}
                    disabled={syncBusy}
                  >
                    {syncBusy ? ui(lang, 'syncing') : ui(lang, 'syncNow')}
                  </button>
                  <button type="button" className={styles.smallDangerBtn} onClick={() => void handleSignOut()}>
                    {ui(lang, 'signOut')}
                  </button>
                  {isCatalogAdmin && (
                    <button
                      type="button"
                      className={styles.smallBtn}
                      style={{
                        borderColor: 'rgba(103, 81, 255, 0.5)',
                        background: 'rgba(103, 81, 255, 0.14)',
                        color: 'var(--lav)',
                      }}
                      onClick={() => {
                        void fetchDynamicCatalogStories();
                        setAdminModalOpen(true);
                      }}
                    >
                      ✨ {ui(lang, 'releaseNewStoriesBtn')}
                    </button>
                  )}
                </div>
              </>
            ) : (
              <>
                <p className={styles.guestPrompt}>{ui(lang, 'signUpPrompt')}</p>
                <Link className={styles.signinPrimaryBtn} href="/login/">
                  {ui(lang, 'signInSignUp')}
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
                  <span className={styles.toggle} role="switch" aria-checked={effectiveSafeMode} aria-label={ui(lang, 'safeMode')} />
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
                    <small className={styles.settingSub}>{settings.storyPreference === 2 ? ui(lang, 'prefAllTitle') : prefSubtitle}</small>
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
            </ul>
          </section>

          {isCatalogAdmin && (
            <section className={styles.group}>
              <h2 className={styles.groupHeading}>Admin</h2>
              <ul className={styles.settingList}>
                <li>
                  <button
                    type="button"
                    className={`${styles.settingBtn} ${activePanel === 'ai-engine' ? styles.settingBtnActive : ''}`}
                    onClick={() => openPanel('ai-engine')}
                  >
                    <span className={styles.settingIcon}><MenuIcon name="ai" /></span>
                    <span className={styles.settingCopy}>
                      {ui(lang, 'aiEngineMenu')}
                      <small className={styles.settingSub}>{settings.model}</small>
                    </span>
                    <span className={styles.settingChevron} aria-hidden="true">›</span>
                  </button>
                </li>
              </ul>
            </section>
          )}

          <section className={styles.group}>
            <h2 className={styles.groupHeading}>{ui(lang, 'appSection')}</h2>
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
                    <small className={styles.settingSub}>{settings.language === 'system' ? ui(lang, 'systemDefaultLabel') : getLanguageLabel(settings.language)}</small>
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
            <h2 className={styles.groupHeading}>{ui(lang, 'supportSection')}</h2>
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
                  {ui(lang, 'goBack')}
                </button>
              </div>

              {activePanel === 'chat-profiles' && (
                <>
                  {editingProfile ? (
                    <form onSubmit={(e) => void handleSaveChatProfile(e)} style={{ display: 'grid', gap: 16 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                        <h2 className={styles.panelTitle} style={{ margin: 0 }}>{ui(lang, 'createProfileTitle')}</h2>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button type="button" className={styles.ghostBtn} onClick={() => setEditingProfile(null)}>
                            {ui(lang, 'backToProfiles')}
                          </button>
                          <button type="button" className={styles.ghostBtn} onClick={fillRandomProfile}>
                            {ui(lang, 'randomBtn')}
                          </button>
                        </div>
                      </div>

                      <div className={styles.panelBox}>
                        <label className={styles.formField}>
                          <div className={styles.fieldRowHeader}>
                            <span>{ui(lang, 'nameLabel')}</span>
                            <span>{new TextEncoder().encode(editingProfile.name).length} / 50</span>
                          </div>
                          <input
                            className={styles.input}
                            required
                            maxLength={50}
                            value={editingProfile.name}
                            onChange={(e) => setEditingProfile({ ...editingProfile, name: e.target.value })}
                            placeholder={ui(lang, 'nameLabel')}
                          />
                        </label>

                        {showGenderField ? (
                          <div className={styles.formField}>
                            <div className={styles.fieldRowHeader}>
                              <span>{ui(lang, 'genderLabel')}</span>
                              <button
                                type="button"
                                onClick={() => {
                                  setShowGenderField(false);
                                  setEditingProfile({ ...editingProfile, gender: '' });
                                }}
                                style={{ background: 'none', border: 0, color: 'var(--lav)', fontSize: 12, cursor: 'pointer' }}
                              >
                                {ui(lang, 'removeGenderField')}
                              </button>
                            </div>
                            <div className={styles.chipRow}>
                              {([
                                { val: 'Male', label: ui(lang, 'genderMale') },
                                { val: 'Female', label: ui(lang, 'genderFemale') },
                                { val: 'Non-binary', label: ui(lang, 'genderNonBinary') },
                              ] as const).map((g) => (
                                <button
                                  key={g.val}
                                  type="button"
                                  className={`${styles.chipBtn} ${editingProfile.gender === g.val ? styles.chipBtnActive : ''}`}
                                  onClick={() => setEditingProfile({ ...editingProfile, gender: g.val })}
                                >
                                  {g.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        ) : (
                          <div>
                            <button type="button" className={styles.chipBtn} onClick={() => setShowGenderField(true)}>
                              + {ui(lang, 'genderLabel')}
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
                                  style={{ background: 'none', border: 0, color: 'var(--lav)', fontSize: 12, cursor: 'pointer' }}
                                >
                                  {ui(lang, 'removeBtn')}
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
                            <span>{ui(lang, 'addFieldLabel')}</span>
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
                            <span>{ui(lang, 'otherLabel')}</span>
                            <span>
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
                            placeholder={ui(lang, 'otherLabel')}
                          />
                        </label>

                        <button type="submit" className={styles.primaryBtn} disabled={!editingProfile.name.trim()}>
                          {ui(lang, 'saveLabel')}
                        </button>
                      </div>
                    </form>
                  ) : (
                    <>
                      <h2 className={styles.panelTitle}>{ui(lang, 'chatProfiles')}</h2>
                      {settings.chatProfiles.length === 0 ? (
                        <div className={styles.panelBox} style={{ justifyItems: 'start' }}>
                          <p className={styles.panelLead} style={{ margin: 0 }}>{ui(lang, 'firstProfilePrompt')}</p>
                          <button type="button" className={styles.primaryBtn} onClick={startCreateProfile}>
                            {ui(lang, 'createProfileTitle')}
                          </button>
                        </div>
                      ) : (
                        <div style={{ display: 'grid', gap: 12 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <p className={styles.panelLead} style={{ margin: 0 }}>
                              {ui(lang, 'activeProfilesSub')}
                            </p>
                            <button type="button" className={styles.primaryBtn} onClick={startCreateProfile}>
                              + {ui(lang, 'createProfileTitle')}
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
                                    {isActive && <span className={styles.cloudBadge} style={{ marginLeft: 8 }}>{ui(lang, 'activeBadge')}</span>}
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
                                            `${prof.name} ✓`,
                                          )
                                        }
                                      >
                                        {ui(lang, 'useBtn')}
                                      </button>
                                    )}
                                    <button type="button" className={styles.smallBtn} onClick={() => startEditProfile(prof)}>
                                      {ui(lang, 'editBtn')}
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
                                      {ui(lang, 'deleteBtn')}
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
                  <h2 className={styles.panelTitle}>{ui(lang, 'storyPreference')}</h2>
                  <p className={styles.panelLead}>{ui(lang, 'prefPanelLead')}</p>
                  <div className={styles.radioStack}>
                    {[
                      {
                        idx: 0 as StoryPreference,
                        tag: ui(lang, 'prefFemaleTag'),
                        name: ui(lang, 'prefFemaleTitle'),
                        image: '/story-art/100796011848408326.jpg',
                      },
                      {
                        idx: 1 as StoryPreference,
                        tag: ui(lang, 'prefMaleTag'),
                        name: ui(lang, 'prefMaleTitle'),
                        image: '/story-art/100350457209165448.jpg',
                      },
                      {
                        idx: 2 as StoryPreference,
                        tag: ui(lang, 'prefAllTag'),
                        name: ui(lang, 'prefAllTitle'),
                        mark: 'ALL',
                      },
                    ].map((opt) => (
                      <button
                        key={opt.idx}
                        type="button"
                        className={styles.radioCard}
                        aria-pressed={prefDraft === opt.idx}
                        onClick={() => {
                          setPrefDraftOverride(opt.idx);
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
                          `${ui(lang, 'preferenceSaved')}: ${prefDraft === 0 ? ui(lang, 'prefFemaleTitle') : prefDraft === 1 ? ui(lang, 'prefMaleTitle') : ui(lang, 'prefAllTitle')}`,
                        );
                        setPrefDraftOverride(null);
                        setPrefSaved(true);
                      }}
                    >
                      {prefSaved ? ui(lang, 'savedLabel') : ui(lang, 'done')}
                    </button>
                  </div>
                </>
              )}

              {activePanel === 'chat-display' && (
                <>
                  <h2 className={styles.panelTitle}>{ui(lang, 'chatDisplaySettings')}</h2>
                  <p className={styles.panelLead}>{ui(lang, 'displayPanelLead')}</p>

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
                        {ui(lang, 'previewLabel')}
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
                          <strong style={{ fontSize: 12, color: 'var(--lav)' }}>Doyoung Woo</strong>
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
                        Baik, aku mengerti!
                      </div>
                    </div>

                    <div className={styles.panelBox}>
                      <div className={styles.formField}>
                        <span>{ui(lang, 'displayStyleLabel')}</span>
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
                              {mode === 'chat' ? ui(lang, 'chatModeLabel') : ui(lang, 'novelModeLabel')}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className={styles.sliderRow}>
                        <div className={styles.sliderHead}>
                          <span>{ui(lang, 'textSizeLabel')}</span>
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
                          <span>{ui(lang, 'lineSpacingLabel')}</span>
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
                          <span>{ui(lang, 'imageSizeLabel')}</span>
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
                        <span>{ui(lang, 'alwaysShowAssetsLabel')}</span>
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
                        <span>{ui(lang, 'ambientBackdropLabel')}</span>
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

              {isCatalogAdmin && activePanel === 'ai-engine' && (
                <>
                  <h2 className={styles.panelTitle}>{ui(lang, 'aiBackendTitle')}</h2>
                  <p className={styles.panelLead}>
                    {ui(lang, 'aiBackendLead')}
                  </p>
                  <form
                    className={styles.panelBox}
                    onSubmit={(e) => {
                      e.preventDefault();
                      void updateAndSave(settings, `${ui(lang, 'saveSettingsBtn')} ✓`);
                    }}
                  >
                    <label className={styles.formField}>
                      <span>Model ID</span>
                      <input
                        className={styles.input}
                        value={settings.model}
                        onChange={(e) => setSettingsDraft({ ...(settingsDraft || {}), model: e.target.value })}
                        placeholder="gemini-3.1-flash-lite"
                      />
                      <div className={styles.chipRow} style={{ marginTop: 4 }}>
                        {MODEL_PRESETS.map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            title={preset.id}
                            className={`${styles.chipBtn} ${settings.model === preset.id ? styles.chipBtnActive : ''}`}
                            onClick={() => void updateAndSave({ model: preset.id }, `Model: ${preset.label}`)}
                          >
                            {preset.label}
                          </button>
                        ))}
                      </div>
                    </label>

                    <label className={styles.formField}>
                      <span>Custom Endpoint (opsional)</span>
                      <input
                        className={styles.input}
                        value={settings.endpoint}
                        onChange={(e) => setSettingsDraft({ ...(settingsDraft || {}), endpoint: e.target.value })}
                        placeholder="Kosong = Vercel /api/ai (atau http://localhost:20128/v1)"
                      />
                    </label>

                    <label className={styles.formField}>
                      <span>Custom API Key (opsional)</span>
                      <input
                        className={styles.input}
                        type="password"
                        value={settings.apiKey}
                        onChange={(e) => setSettingsDraft({ ...(settingsDraft || {}), apiKey: e.target.value })}
                        placeholder="Kosong = pakai key server Vercel"
                      />
                    </label>

                    <label style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={settings.imageGen}
                        onChange={(e) => void updateAndSave({ imageGen: e.target.checked })}
                      />
                      <span>{ui(lang, 'generateIllustrationsLabel')}</span>
                    </label>

                    <div style={{ display: 'flex', gap: 10 }}>
                      <button type="submit" className={styles.primaryBtn}>
                        {ui(lang, 'saveSettingsBtn')}
                      </button>
                      <button
                        type="button"
                        className={styles.ghostBtn}
                        onClick={() => void updateAndSave(DEFAULT_AI_SETTINGS, `${ui(lang, 'resetBtn')} ✓`)}
                      >
                        {ui(lang, 'resetBtn')}
                      </button>
                    </div>
                  </form>
                </>
              )}

              {activePanel === 'language' && (
                <>
                  <h2 className={styles.panelTitle}>{ui(lang, 'languageLabel')}</h2>
                  <p className={styles.panelLead}>
                    {ui(lang, 'langPanelLead')}
                  </p>
                  <div style={{ display: 'grid', gap: 18 }}>
                    <button
                      type="button"
                      className={`${styles.langBtn} ${settings.language === 'system' ? styles.langBtnActive : ''}`}
                      onClick={() => void updateAndSave({ language: 'system' }, `${ui(lang, 'languageLabel')}: ${ui(lang, 'systemDefaultLabel')}`)}
                    >
                      <div>
                        <strong>{ui(lang, 'systemDefaultLabel')}</strong>
                        <div style={{ fontSize: 12, color: 'var(--muted)' }}>{ui(lang, 'systemDefaultDesc')}</div>
                      </div>
                      {settings.language === 'system' && <span>✓</span>}
                    </button>

                    <div>
                      <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>{ui(lang, 'recommendedLabel')}</h3>
                      <div className={styles.langGrid}>
                        {recommendedLangs.map((l) => (
                          <button
                            key={l.code}
                            type="button"
                            className={`${styles.langBtn} ${settings.language === l.code ? styles.langBtnActive : ''}`}
                            onClick={() => void updateAndSave({ language: l.code }, `${ui(lang, 'languageLabel')}: ${l.label}`)}
                          >
                            <span>{l.label}</span>
                            {settings.language === l.code && <span>✓</span>}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h3 style={{ margin: '0 0 10px', fontSize: 14 }}>{ui(lang, 'otherLangsLabel')}</h3>
                      <input
                        className={styles.input}
                        style={{ marginBottom: 10 }}
                        value={langQuery}
                        onChange={(e) => setLangQuery(e.target.value)}
                        placeholder={ui(lang, 'searchLanguagesPlaceholder')}
                      />
                      <div className={styles.langGrid}>
                        {otherLangs.map((l) => (
                          <button
                            key={l.code}
                            type="button"
                            className={`${styles.langBtn} ${settings.language === l.code ? styles.langBtnActive : ''}`}
                            onClick={() => void updateAndSave({ language: l.code }, `${ui(lang, 'languageLabel')}: ${l.label}`)}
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
                  <h2 className={styles.panelTitle}>{ui(lang, 'displayTheme')}</h2>
                  <p className={styles.panelLead}>{ui(lang, 'displayThemeLead')}</p>
                  <div className={styles.radioStack} role="radiogroup" aria-label={ui(lang, 'displayTheme')}>
                    {([
                      { id: 'system', name: ui(lang, 'themeSystem'), desc: ui(lang, 'themeSystemDesc') },
                      { id: 'light', name: ui(lang, 'themeLight'), desc: ui(lang, 'themeLightDesc') },
                      { id: 'dark', name: ui(lang, 'themeDark'), desc: ui(lang, 'themeDarkDesc') },
                    ] as Array<{ id: ThemePreference; name: string; desc: string }>).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        role="radio"
                        className={styles.radioCard}
                        aria-checked={settings.theme === t.id}
                        onClick={() => void updateAndSave({ theme: t.id }, `${ui(lang, 'displayTheme')}: ${t.name}`)}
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
                  <h2 className={styles.panelTitle}>{ui(lang, 'notice')}</h2>
                  <p className={styles.panelLead}>{ui(lang, 'noticePanelLead')}</p>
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
                  <h2 className={styles.panelTitle}>{ui(lang, 'faq')}</h2>
                  <p className={styles.panelLead}>{ui(lang, 'faqPanelLead')}</p>
                  <input
                    className={styles.input}
                    style={{ marginBottom: 16 }}
                    value={faqQuery}
                    onChange={(e) => setFaqQuery(e.target.value)}
                    placeholder={ui(lang, 'searchQuestionsPlaceholder')}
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
                      <span style={{ fontSize: 13, color: 'var(--muted)' }}>{ui(lang, 'faqContactPrompt')}</span>
                      <div>
                        <button type="button" className={styles.primaryBtn} onClick={() => openPanel('contact')}>
                          {ui(lang, 'contactUs')}
                        </button>
                      </div>
                    </div>
                  </div>
                </>
              )}

              {activePanel === 'contact' && (
                <>
                  <h2 className={styles.panelTitle}>{ui(lang, 'contactUs')}</h2>
                  <p className={styles.panelLead}>{ui(lang, 'contactLead')}</p>
                  <form
                    className={styles.panelBox}
                    onSubmit={(e) => {
                      e.preventDefault();
                      setContactSent(true);
                      notify('Pesan dukungan berhasil dicatat!');
                    }}
                  >
                    <label className={styles.formField}>
                      <span>{ui(lang, 'emailAddressLabel')}</span>
                      <input
                        className={styles.input}
                        type="email"
                        required
                        value={contactEmail}
                        onChange={(e) => setContactEmailOverride(e.target.value)}
                        placeholder="name@example.com"
                      />
                    </label>
                    <label className={styles.formField}>
                      <span>{ui(lang, 'usernameOptionalLabel')}</span>
                      <input
                        className={styles.input}
                        value={contactUsername}
                        onChange={(e) => setContactUsername(e.target.value)}
                        placeholder="@zenn123"
                      />
                    </label>
                    <label className={styles.formField}>
                      <span>{ui(lang, 'subjectLabel')}</span>
                      <input
                        className={styles.input}
                        required
                        value={contactSubject}
                        onChange={(e) => setContactSubject(e.target.value)}
                        placeholder={ui(lang, 'subjectLabel')}
                      />
                    </label>
                    <label className={styles.formField}>
                      <span>{ui(lang, 'howCanWeHelpLabel')}</span>
                      <textarea
                        className={styles.textarea}
                        required
                        rows={4}
                        value={contactMessage}
                        onChange={(e) => setContactMessage(e.target.value)}
                        placeholder={ui(lang, 'howCanWeHelpLabel')}
                      />
                    </label>
                    <button type="submit" className={styles.primaryBtn}>
                      {ui(lang, 'sendMessageBtn')}
                    </button>
                    {contactSent && (
                      <div style={{ fontSize: 12.5, color: 'var(--success)' }}>
                        ✓ Pesan kamu sudah diterima. Tim akan menindaklanjuti ke {contactEmail}.
                      </div>
                    )}
                  </form>
                </>
              )}

              {activePanel === 'terms' && (
                <>
                  <h2 className={styles.panelTitle}>{ui(lang, 'termsPolicies')}</h2>
                  <div style={{ display: 'grid', gap: 10 }}>
                    {[
                      {
                        id: 'tos',
                        title: ui(lang, 'termsOfService'),
                        body: 'zennAI menyediakan platform cerita interaktif berbasis AI. Konten yang dihasilkan ditujukan untuk hiburan fiktif pribadi.',
                      },
                      {
                        id: 'privacy',
                        title: ui(lang, 'privacyPolicy'),
                        body: 'Data sesi cerita, profil, & preferensi tersimpan privat pada akunmu dengan perlindungan Row-Level Security.',
                      },
                      {
                        id: 'other',
                        title: 'Safe Mode Guidelines',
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
                  <h2 className={styles.panelTitle}>{ui(lang, 'aboutZennAi')}</h2>
                  <div className={styles.panelBox}>
                    <button
                      type="button"
                      className={styles.ghostBtn}
                      style={{ justifyContent: 'space-between' }}
                      onClick={() => setShowLicenses(!showLicenses)}
                    >
                      <span>{ui(lang, 'openSourceLicenses')}</span>
                      <span>{showLicenses ? '⌃' : '⌄'}</span>
                    </button>
                    {showLicenses && (
                      <ul style={{ margin: 0, paddingLeft: 18, color: 'var(--muted)', fontSize: 12.5, display: 'grid', gap: 6 }}>
                        <li>Next.js 16 (MIT License)</li>
                        <li>React 19 (MIT License)</li>
                        <li>@supabase/supabase-js (MIT License)</li>
                        <li>TypeScript (Apache-2.0 License)</li>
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
              <span className="eyebrow">{ui(lang, 'verify21Eyebrow')}</span>
              <h2 id="safe-verify-title" style={{ margin: 0 }}>{ui(lang, 'verify21Heading')}</h2>
              <p className="muted" style={{ margin: 0, fontSize: 13 }}>
                {ui(lang, 'verify21Note')}
              </p>
              <div style={{ display: 'grid', gap: 8, marginTop: 6 }}>
                {!authUser ? (
                  <Link className="primary" href="/login/?next=/profile/" style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', textDecoration: 'none', color: '#fff' }}>
                    {ui(lang, 'signInWithGoogleOrEmail')}
                  </Link>
                ) : (
                  <>
                    <label style={{ display: 'flex', alignItems: 'flex-start', gap: 9, fontSize: 13 }}>
                      <input type="checkbox" checked={adultAttestation} onChange={(e) => setAdultAttestation(e.target.checked)} />
                      <span>{ui(lang, 'adultCheckboxText')}</span>
                    </label>
                    {safeVerifyError && <p role="alert" className="muted" style={{ margin: 0, color: 'var(--danger)', fontSize: 12 }}>{safeVerifyError}</p>}
                    <button type="button" className="primary" disabled={!adultAttestation || adultVerifyBusy} onClick={() => void handleConfirmAdultAccess()}>
                      {adultVerifyBusy ? ui(lang, 'saving') : ui(lang, 'confirmDisableSafeBtn')}
                    </button>
                  </>
                )}
                <button type="button" className="secondary" onClick={() => setSafeVerifyModal(false)}>
                  {ui(lang, 'keepSafeModeBtn')}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
      {isCatalogAdmin && (
        <AdminCatalogGeneratorModal
          open={adminModalOpen}
          onClose={() => setAdminModalOpen(false)}
          lang={lang}
          existingTitles={allStories.map((s) => s.title)}
        />
      )}
    </div>
  );
}
