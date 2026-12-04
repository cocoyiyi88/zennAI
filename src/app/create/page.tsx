'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import styles from './CreateStory.module.css';
import {
  ART_STYLE_OPTIONS,
  deleteOcFromLibrary,
  generateAiImage,
  makeSessionId,
  normalizeCharacterSpec,
  saveOcToLibrary,
  seedSessionMemoryFromCharacters,
  seedSessionRelationships,
  upsertSession,
  useOcLibrary,
  useStorySessions,
  type ArtStyleId,
  type CharacterGender,
  type OcCharacter,
  type StoryCharacterSpec,
  type StoryContentMode,
  type StorySession,
} from '../lib/storyEngine';
import { ui, useAppLanguage } from '../lib/i18n';
import {
  AUTH_EVENT,
  getCurrentUser,
  hasVerifiedAdultAccess,
  useCachedAuthUser,
} from '../lib/supabaseClient';

const COVER_PRESETS = [
  { id: 'rainy-inn', labelEn: 'Rainy Night', labelId: 'Malam Hujan', image: '/story-art/100472982375274654.jpg' },
  { id: 'modern-noir', labelEn: 'City Noir', labelId: 'Kota Modern', image: '/story-art/98878081535600418.jpg' },
  { id: 'romance-warm', labelEn: 'Sweet Romance', labelId: 'Romansa Manis', image: '/story-art/100796011848408326.jpg' },
  { id: 'fantasy-knight', labelEn: 'Fantasy', labelId: 'Fantasi', image: '/story-art/100350457209165448.jpg' },
  { id: 'royal-drama', labelEn: 'Royal Court', labelId: 'Kerajaan', image: '/story-art/95146266626935497.jpg' },
  { id: 'survival-action', labelEn: 'Thriller', labelId: 'Aksi Thriller', image: '/story-art/93264883029645731.jpg' },
] as const;

const TRAIT_PRESETS: readonly { value: string; labelId: string; labelEn: string }[] = [
  { value: 'Tsundere', labelId: 'Tsundere', labelEn: 'Tsundere' },
  { value: 'Dingin', labelId: 'Dingin', labelEn: 'Cold' },
  { value: 'Protektif', labelId: 'Protektif', labelEn: 'Protective' },
  { value: 'Sarkastik', labelId: 'Sarkastik', labelEn: 'Sarcastic' },
  { value: 'Lembut', labelId: 'Lembut', labelEn: 'Gentle' },
  { value: 'Misterius', labelId: 'Misterius', labelEn: 'Mysterious' },
  { value: 'Posesif', labelId: 'Posesif', labelEn: 'Possessive' },
  { value: 'Ceria', labelId: 'Ceria', labelEn: 'Cheerful' },
  { value: 'Cerdik', labelId: 'Cerdik', labelEn: 'Cunning' },
  { value: 'Setia', labelId: 'Setia', labelEn: 'Loyal' },
];

type StarterPreset = {
  labelId: string;
  labelEn: string;
  coverIndex: number;
  titleId: string;
  titleEn: string;
  settingId: string;
  settingEn: string;
  descId: string;
  descEn: string;
  promptId: string;
  promptEn: string;
  charName: string;
  charGender: CharacterGender;
  charAge: string;
  charTraits: string[];
  charAppearanceId: string;
  charAppearanceEn: string;
  charRoleId: string;
  charRoleEn: string;
  charDetailsId: string;
  charDetailsEn: string;
  charSpeechId: string;
  charSpeechEn: string;
  charQuoteId: string;
  charQuoteEn: string;
  charRelation: string;
  charAttitude: string;
  charSecretId: string;
  charSecretEn: string;
};

const STARTER_PRESETS: readonly StarterPreset[] = [
  {
    labelId: 'Rooftop Tengah Malam',
    labelEn: 'Midnight Rooftop',
    coverIndex: 1,
    titleId: 'Pengakuan di Rooftop Tengah Malam',
    titleEn: 'Midnight Rooftop Confession',
    settingId: 'Penthouse apartemen Jakarta Selatan pukul 23:30, hujan deras dan lampu kota temaram.',
    settingEn: 'A glass penthouse rooftop at 11:30 PM, pouring rain and blurred neon city lights.',
    descId: 'Bertemu rival lamamu sendirian di atap gedung ketika lift mendadak mati.',
    descEn: 'Meeting your long-time rival alone on the rooftop when the elevator locks down.',
    promptId: 'Ketegangan emosional slow-burn, dialog tajam, status card melacak kejujuran.',
    promptEn: 'Slow-burn psychological tension, sharp banter, status card tracking honesty.',
    charName: 'Rania',
    charGender: 'Female',
    charAge: '26',
    charTraits: ['Dingin', 'Protektif', 'Tsundere'],
    charAppearanceId: 'Rambut hitam basah sebahu, blazer hitam formal agak basah hujan, tatapan tajam.',
    charAppearanceEn: 'Shoulder-length dark hair damp from rain, fitted black blazer, sharp amber gaze.',
    charRoleId: 'Rival kantor',
    charRoleEn: 'Work rival',
    charDetailsId: 'Selalu bersaing ketat di ruang rapat, tapi diam-diam menjaga namamu di belakang.',
    charDetailsEn: 'Fierce competitor in every boardroom who secretly shields your reputation.',
    charSpeechId: 'Singkat, sarkastik, memanggil dengan nada menantang tapi cepat perhatian.',
    charSpeechEn: 'Sharp, dry wit with clipped sentences that drop their guard under pressure.',
    charQuoteId: 'Lift ini mati bukan salahku. Sekarang ikut aku ke dalam sebelum kamu kedinginan.',
    charQuoteEn: 'The elevator breaking down wasn’t my fault. Step inside before you freeze.',
    charRelation: 'Rival',
    charAttitude: 'cold',
    charSecretId: 'Diam-diam menunda rapat esok hari supaya proyek tim kamu lolos lebih dulu.',
    charSecretEn: 'Secretly delayed tomorrow’s review so your team’s proposal passes first.',
  },
  {
    labelId: 'Kereta Hujan Terakhir',
    labelEn: 'Last Rain Train',
    coverIndex: 0,
    titleId: 'Misteri Gerbong Malam',
    titleEn: 'Last Train Mystery',
    settingId: 'Kereta ekspres tengah malam melintasi pegunungan berkabut, gerbong VIP bernuansa kayu hangat.',
    settingEn: 'An express overnight train cutting through misty mountains, warm vintage VIP cabin.',
    descId: 'Penumpang di sebelahmu menyembunyikan koper terkunci dan mengetahui namamu.',
    descEn: 'The passenger across from you hides a locked case and somehow knows your name.',
    promptId: 'Suasana misteri intim, petunjuk tersembunyi di setiap dialog.',
    promptEn: 'Atmospheric mystery with subtle tension and clues hidden in dialogue.',
    charName: 'Kenzo',
    charGender: 'Male',
    charAge: '28',
    charTraits: ['Misterius', 'Cerdik', 'Dingin'],
    charAppearanceId: 'Jas panjang abu-abu arang, rambut gelap sedikit berantakan, kacamata tipis perak.',
    charAppearanceEn: 'Charcoal long overcoat, dark windswept hair, thin silver-rimmed glasses.',
    charRoleId: 'Orang asing misterius',
    charRoleEn: 'Mysterious stranger',
    charDetailsId: 'Berbicara tenang dan selalu selangkah lebih maju membaca situasi di gerbong.',
    charDetailsEn: 'Calm measured voice who always reads one step ahead.',
    charSpeechId: 'Pelan, terukur, penuh teka-teki namun sopan.',
    charSpeechEn: 'Quiet, deliberate, polite yet laced with hidden meaning.',
    charQuoteId: 'Kereta ini tidak pernah terlambat. Kecuali memang ada seseorang yang sengaja mengulur waktu.',
    charQuoteEn: 'This train is never late. Unless someone specifically bought us extra time.',
    charRelation: 'Stranger',
    charAttitude: 'wary',
    charSecretId: 'Koper terkuncinya berisi dokumen identitas lamamu yang hilang lima tahun lalu.',
    charSecretEn: 'His locked briefcase holds identity papers from five years ago bearing your name.',
  },
  {
    labelId: 'Akademi Sihir Kerajaan',
    labelEn: 'Royal Magic Academy',
    coverIndex: 3,
    titleId: 'Sumpah di Akademi Astra',
    titleEn: 'Oath at Astra Academy',
    settingId: 'Perpustakaan menara tua saat gerhana bulan perak, lilin melayang menyinari rak buku kuno.',
    settingEn: 'An ancient tower library during a silver lunar eclipse, floating candles along tall shelves.',
    descId: 'Kamu dipasangkan dalam ujian berpasangan bersama penyihir peringkat satu yang paling sulit didekati.',
    descEn: 'Paired for the final trial with the academy’s untouchable top-ranked mage.',
    promptId: 'Petualangan fantasi romantis dengan sihir kontrak dan status afeksi.',
    promptEn: 'Romantic fantasy adventure featuring spellbound vows and affection tracking.',
    charName: 'Seraphine',
    charGender: 'Female',
    charAge: '21',
    charTraits: ['Tsundere', 'Setia', 'Lembut'],
    charAppearanceId: 'Rambut perak panjang berkilau, jubah akademi biru tua berlapis emas, mata ungu muda.',
    charAppearanceEn: 'Long flowing silver hair, navy academy cloak with gold trim, pale violet eyes.',
    charRoleId: 'Partner ujian / Putri bangsawan',
    charRoleEn: 'Trial partner / Noble heir',
    charDetailsId: 'Tegas dan perfeksionis di depan umum, namun mudah gugup saat berdua saja.',
    charDetailsEn: 'Stern exterior that falters in quiet moments when no one else is watching.',
    charSpeechId: 'Anggun formal gaya bangsawan, suaranya melembut tiap salah tingkah.',
    charSpeechEn: 'Refined noble etiquette that softens whenever flustered.',
    charQuoteId: 'Jangan salah paham... aku memilihmu murni demi nilai ujian, bukan karena alasan lain.',
    charQuoteEn: 'Do not misunderstand... I chose you strictly for the exam score, nothing more.',
    charRelation: 'Partner',
    charAttitude: 'wary',
    charSecretId: 'Sudah lama meminta dekan menukar pasangan ujiannya agar bisa satu tim denganmu.',
    charSecretEn: 'Quietly petitioned the dean weeks ago to swap partners just to pair with you.',
  },
];

export default function CreateStoryPage() {
  const router = useRouter();
  const lang = useAppLanguage();
  const sessions = useStorySessions();
  const ocLibrary = useOcLibrary();
  const authUser = useCachedAuthUser();

  const [authResolved, setAuthResolved] = useState(false);
  const [title, setTitle] = useState('');
  const [setting, setSetting] = useState('');
  const [desc, setDesc] = useState('');
  const [characters, setCharacters] = useState<StoryCharacterSpec[]>([
    { name: '', role: '', details: '' },
  ]);
  const [ocPickerOpen, setOcPickerOpen] = useState(false);
  const [generatingOcIdx, setGeneratingOcIdx] = useState<number | null>(null);
  const [advancedOpenMap, setAdvancedOpenMap] = useState<Record<number, boolean>>({});
  const [worldPrompt, setWorldPrompt] = useState('');
  const [contentMode, setContentMode] = useState<StoryContentMode>('safe');
  const [coverIdx, setCoverIdx] = useState(0);
  const [artStyle, setArtStyle] = useState<ArtStyleId>('manhwa');
  const [aiCoverUrl, setAiCoverUrl] = useState<string | null>(null);
  const [generatingCover, setGeneratingCover] = useState(false);
  const [autoGenerateCover, setAutoGenerateCover] = useState(true);
  const [adultVerified, setAdultVerified] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [titleError, setTitleError] = useState('');

  const titleInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    const syncAuthAndAdult = () => {
      void getCurrentUser().finally(() => {
        if (active) setAuthResolved(true);
      });
      void hasVerifiedAdultAccess().then((ok) => {
        if (active) setAdultVerified(ok);
      });
    };
    syncAuthAndAdult();
    window.addEventListener(AUTH_EVENT, syncAuthAndAdult);
    return () => {
      active = false;
      window.removeEventListener(AUTH_EVENT, syncAuthAndAdult);
    };
  }, [authUser?.id]);

  const updateCharacter = (idx: number, patch: Partial<StoryCharacterSpec>) => {
    setCharacters((prev) => prev.map((item, cIdx) => (cIdx === idx ? { ...item, ...patch } : item)));
  };

  const toggleCharacterTrait = (idx: number, trait: string) => {
    setCharacters((prev) =>
      prev.map((item, cIdx) => {
        if (cIdx !== idx) return item;
        const current = item.traits || [];
        if (current.includes(trait)) {
          return { ...item, traits: current.filter((t) => t !== trait) };
        }
        if (current.length >= 4) return item;
        return { ...item, traits: [...current, trait] };
      }),
    );
  };

  const applyStarterPreset = (preset: StarterPreset) => {
    const useId = lang === 'id';
    setTitle(useId ? preset.titleId : preset.titleEn);
    setSetting(useId ? preset.settingId : preset.settingEn);
    setDesc(useId ? preset.descId : preset.descEn);
    setWorldPrompt(useId ? preset.promptId : preset.promptEn);
    setCharacters([
      {
        name: preset.charName,
        gender: preset.charGender,
        age: preset.charAge,
        traits: preset.charTraits,
        appearance: useId ? preset.charAppearanceId : preset.charAppearanceEn,
        role: useId ? preset.charRoleId : preset.charRoleEn,
        details: useId ? preset.charDetailsId : preset.charDetailsEn,
        speechStyle: useId ? preset.charSpeechId : preset.charSpeechEn,
        sampleQuote: useId ? preset.charQuoteId : preset.charQuoteEn,
        initialRelation: preset.charRelation,
        initialAttitude: preset.charAttitude,
        secretOrGoal: useId ? preset.charSecretId : preset.charSecretEn,
      },
    ]);
    setCoverIdx(preset.coverIndex);
    setAiCoverUrl(null);
    setTitleError('');
  };

  const resetForm = () => {
    setTitle('');
    setSetting('');
    setDesc('');
    setCharacters([{ name: '', role: '', details: '' }]);
    setAdvancedOpenMap({});
    setWorldPrompt('');
    setContentMode('safe');
    setCoverIdx(0);
    setAiCoverUrl(null);
    setTitleError('');
  };

  const buildCoverPrompt = (mode: StoryContentMode) => {
    const preset = COVER_PRESETS[coverIdx] || COVER_PRESETS[0];
    const leadChar = characters.find((c) => c.name.trim() || c.details.trim() || c.appearance?.trim());
    const charSummary = leadChar
      ? [
          leadChar.name.trim(),
          [leadChar.gender, leadChar.age].filter(Boolean).join(', '),
          leadChar.role?.trim(),
          leadChar.appearance?.trim(),
          leadChar.details.trim(),
        ]
          .filter(Boolean)
          .join(', ')
      : '';
    return [
      title.trim() ? `Story title: "${title.trim()}"` : '',
      setting.trim() ? `Setting: ${setting.trim()}` : '',
      desc.trim() ? `Concept: ${desc.trim()}` : '',
      charSummary ? `Main character: ${charSummary}` : '',
      `Visual theme mood: ${preset.labelEn}`,
      mode === 'mature21' ? 'dramatic candlelit romantic mood' : 'atmospheric anime webtoon book cover',
    ]
      .filter(Boolean)
      .join('. ')
      .slice(0, 760);
  };

  const handleGenerateCover = async () => {
    if (generatingCover || submitting) return;
    const hasInput =
      Boolean(title.trim() || setting.trim() || desc.trim()) ||
      characters.some((c) => Boolean(c.name.trim() || c.details.trim()));
    if (!hasInput) {
      setTitleError(ui(lang, 'titleRequiredError'));
      titleInputRef.current?.focus();
      return;
    }
    setTitleError('');
    setGeneratingCover(true);
    try {
      const adultAllowed = contentMode !== 'mature21' || await hasVerifiedAdultAccess();
      const finalMode: StoryContentMode = adultAllowed ? contentMode : 'safe';
      const generated = await generateAiImage({
        prompt: buildCoverPrompt(finalMode),
        kind: 'cover',
        safe: finalMode !== 'mature21',
        artStyle,
      });
      if (generated?.imageDataUrl) {
        setAiCoverUrl(generated.imageDataUrl);
        window.dispatchEvent(
          new CustomEvent('site-notice', { detail: ui(lang, 'aiCoverReadyNotice') }),
        );
      } else {
        window.dispatchEvent(
          new CustomEvent('site-notice', { detail: ui(lang, 'aiCoverFallbackNotice') }),
        );
      }
    } finally {
      setGeneratingCover(false);
    }
  };

  const handleSelectMature = async () => {
    if (await hasVerifiedAdultAccess()) {
      setAdultVerified(true);
      setContentMode('mature21');
      return;
    }
    setContentMode('safe');
    window.dispatchEvent(
      new CustomEvent('site-notice', { detail: ui(lang, 'adultAccessNeeded') }),
    );
  };

  const handleApplyOc = (oc: OcCharacter) => {
    const spec: StoryCharacterSpec = normalizeCharacterSpec(oc);
    setCharacters((prev) => {
      const emptyIdx = prev.findIndex((c) => !c.name.trim() && !c.details.trim() && !c.appearance?.trim());
      if (emptyIdx >= 0) {
        return prev.map((item, idx) => (idx === emptyIdx ? spec : item));
      }
      if (prev.length < 4) {
        return [...prev, spec];
      }
      return [...prev.slice(0, 3), spec];
    });
    setOcPickerOpen(false);
  };

  const handleSaveCharacterToOc = (char: StoryCharacterSpec) => {
    if (!authUser) {
      window.dispatchEvent(new CustomEvent('site-notice', { detail: ui(lang, 'loginRequiredShortNotice') }));
      return;
    }
    if (!char.name.trim() && !char.details.trim() && !char.appearance?.trim()) return;
    const spec = normalizeCharacterSpec(char);
    saveOcToLibrary({
      ...spec,
      ownerId: authUser.id,
      name: spec.name || 'OC',
    });
    window.dispatchEvent(new CustomEvent('site-notice', { detail: ui(lang, 'savedToOcNotice') }));
  };

  const handleGenerateOcAvatar = async (idx: number) => {
    const char = characters[idx];
    if (!char || generatingOcIdx !== null || submitting) return;
    if (!char.name.trim() && !char.details.trim() && !char.appearance?.trim()) return;
    setGeneratingOcIdx(idx);
    try {
      const prompt = [
        char.name.trim() ? `Character portrait: ${char.name.trim()}` : 'Anime character portrait',
        [char.gender, char.age].filter(Boolean).join(', '),
        char.role?.trim() ? `Role: ${char.role.trim()}` : '',
        char.appearance?.trim() || '',
        char.traits && char.traits.length > 0 ? `Vibe: ${char.traits.join(', ')}` : '',
        char.details.trim(),
        'clean anime webtoon close-up character portrait, centered face, detailed eyes',
      ]
        .filter(Boolean)
        .join('. ')
        .slice(0, 760);
      const generated = await generateAiImage({ prompt, kind: 'cover', safe: true });
      if (generated?.imageDataUrl) {
        updateCharacter(idx, { avatarUrl: generated.imageDataUrl });
        window.dispatchEvent(new CustomEvent('site-notice', { detail: ui(lang, 'ocAvatarReadyNotice') }));
      } else {
        window.dispatchEvent(new CustomEvent('site-notice', { detail: ui(lang, 'aiCoverFallbackNotice') }));
      }
    } finally {
      setGeneratingOcIdx(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authUser) {
      window.dispatchEvent(new CustomEvent('site-notice', { detail: ui(lang, 'loginRequiredShortNotice') }));
      router.push('/login/?next=/create/');
      return;
    }
    const cleanTitle = title.trim();
    if (!cleanTitle) {
      setTitleError(ui(lang, 'titleRequiredError'));
      titleInputRef.current?.focus();
      return;
    }
    if (submitting || generatingCover) return;
    setSubmitting(true);

    try {
      const adultAllowed = contentMode !== 'mature21' || await hasVerifiedAdultAccess();
      const finalMode: StoryContentMode = adultAllowed ? contentMode : 'safe';
      if (!adultAllowed) {
        setContentMode('safe');
        window.dispatchEvent(
          new CustomEvent('site-notice', { detail: ui(lang, 'adultAccessNeeded') }),
        );
      }

      const cleanSetting = setting.trim();
      const cleanDesc =
        desc.trim() ||
        cleanSetting ||
        (lang === 'id' ? 'Cerita interaktif kustom buatanmu.' : 'Custom interactive AI story.');

      const cleanedCharacters = characters
        .map((c) => normalizeCharacterSpec(c))
        .filter((c) => c.name || c.details || c.appearance);

      let chosenCover = aiCoverUrl || COVER_PRESETS[coverIdx]?.image || COVER_PRESETS[0].image;
      if (!aiCoverUrl && autoGenerateCover) {
        const generated = await generateAiImage({
          prompt: buildCoverPrompt(finalMode),
          kind: 'cover',
          safe: finalMode !== 'mature21',
          artStyle,
        });
        if (generated?.imageDataUrl) {
          chosenCover = generated.imageDataUrl;
          setAiCoverUrl(generated.imageDataUrl);
        } else {
          window.dispatchEvent(
            new CustomEvent('site-notice', { detail: ui(lang, 'aiCoverFallbackNotice') }),
          );
        }
      }

      const fresh: StorySession = {
        id: `${makeSessionId(cleanTitle)}-${Date.now().toString(36)}`,
        title: cleanTitle,
        description: cleanDesc,
        coverImage: chosenCover,
        ownerId: authUser.id,
        artStyle,
        storySetting: cleanSetting || undefined,
        characters: cleanedCharacters.length > 0 ? cleanedCharacters : undefined,
        relationships: seedSessionRelationships(cleanedCharacters, 15),
        memoryVault: seedSessionMemoryFromCharacters(cleanedCharacters, lang === 'id'),
        unlockedEndings: [],
        customPrompt: worldPrompt.trim() || undefined,
        contentMode: finalMode,
        messages: [],
        turns: 0,
        affection: 15,
        favorite: false,
        updatedAt: Date.now(),
      };

      upsertSession(fresh);
      window.dispatchEvent(new CustomEvent<string>('zenn-open-session', { detail: fresh.id }));
      router.push(`/story-sessions/?id=${encodeURIComponent(fresh.id)}&autostart=1`);
    } catch {
      setSubmitting(false);
    }
  };

  const activeCover = COVER_PRESETS[coverIdx] || COVER_PRESETS[0];
  const hasCharacterFilled = characters.some((c) => c.name.trim() || c.details.trim());
  const namedCharacters = characters.filter((c) => c.name.trim());

  return (
    <div className={styles.studioWrap}>
      <div className={styles.studioBackdropGlow} aria-hidden="true" />

      <header className={styles.studioHeader}>
        <div>
          <span className={styles.eyebrow}>{ui(lang, 'studioEyebrow')}</span>
          <h1 id="studio-heading" className={styles.studioTitle}>
            {ui(lang, 'createOwnStory')}
          </h1>
          <p className={styles.studioSubtitle}>{ui(lang, 'createStorySubtitle')}</p>
        </div>

        <div className={styles.headerActions}>
          <Link href="/" className={styles.headerGhostBtn}>
            ← {ui(lang, 'backToHome')}
          </Link>
          {sessions.length > 0 && (
            <Link href="/story-sessions/" className={styles.headerGhostBtn}>
              {ui(lang, 'chat')} ({sessions.length})
            </Link>
          )}
        </div>
      </header>

      {!authResolved ? (
        <div className={styles.loginGateCard}>
          <p className={styles.previewSub}>{ui(lang, 'loading')}</p>
        </div>
      ) : !authUser ? (
        <section className={styles.loginGateCard} aria-label={ui(lang, 'studioLoginRequiredTitle')}>
          <span className={styles.eyebrow}>{ui(lang, 'studioEyebrow')}</span>
          <h2 className={styles.loginGateTitle}>{ui(lang, 'studioLoginRequiredTitle')}</h2>
          <p className={styles.loginGateDesc}>{ui(lang, 'studioLoginRequiredDesc')}</p>
          <div className={styles.loginGateActions}>
            <Link href="/login/?next=/create/" className={styles.btnPrimary}>
              {ui(lang, 'loginToContinueBtn')}
            </Link>
            <Link href="/" className={styles.btnGhost}>
              {ui(lang, 'backToHome')}
            </Link>
          </div>
        </section>
      ) : (
      <div className={styles.studioGrid}>
        <form
          className={styles.formColumn}
          aria-labelledby="studio-heading"
          noValidate
          onSubmit={(e) => void handleSubmit(e)}
        >
          <div className={styles.starterBar}>
            <div className={styles.starterHead}>
              <span>{ui(lang, 'starterTemplatesLabel')}</span>
              <button type="button" className={styles.clearBtn} onClick={resetForm}>
                {ui(lang, 'clearTemplateBtn')}
              </button>
            </div>
            <div className={styles.starterChips}>
              {STARTER_PRESETS.map((preset) => (
                <button
                  key={preset.titleEn}
                  type="button"
                  className={styles.starterChip}
                  onClick={() => applyStarterPreset(preset)}
                >
                  {lang === 'id' ? preset.labelId : preset.labelEn}
                </button>
              ))}
            </div>
          </div>

          {/* Section 1: World & Premise */}
          <fieldset className={styles.sectionCard}>
            <legend className={styles.sectionLegend}>{ui(lang, 'createSectionWorld')}</legend>

            <div className={styles.fieldGroup}>
              <label htmlFor="new-story-title" className={styles.fieldLabel}>
                {ui(lang, 'storyTitleLabel')} <span className={styles.requiredMark} aria-hidden="true">*</span>
              </label>
              <input
                ref={titleInputRef}
                id="new-story-title"
                name="title"
                className={styles.input}
                placeholder={ui(lang, 'storyTitlePlaceholder')}
                value={title}
                aria-invalid={Boolean(titleError)}
                aria-describedby={titleError ? 'story-title-error' : undefined}
                required
                onChange={(e) => {
                  setTitle(e.target.value);
                  if (titleError && e.target.value.trim()) setTitleError('');
                }}
              />
              {titleError && (
                <p id="story-title-error" className={styles.fieldError} role="alert">
                  {titleError}
                </p>
              )}
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="new-story-setting" className={styles.fieldLabel}>
                {ui(lang, 'storySettingLabel')}
              </label>
              <textarea
                id="new-story-setting"
                name="setting"
                className={styles.textarea}
                rows={2}
                placeholder={ui(lang, 'storySettingPlaceholder')}
                value={setting}
                onChange={(e) => setSetting(e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="new-story-desc" className={styles.fieldLabel}>
                {ui(lang, 'premiseLabel')}
              </label>
              <textarea
                id="new-story-desc"
                name="premise"
                className={styles.textarea}
                rows={2}
                placeholder={ui(lang, 'premisePlaceholder')}
                value={desc}
                onChange={(e) => setDesc(e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <label htmlFor="new-story-prompt" className={styles.fieldLabel}>
                {ui(lang, 'worldRulesLabel')}
              </label>
              <textarea
                id="new-story-prompt"
                name="worldPrompt"
                className={styles.textarea}
                rows={2}
                placeholder={ui(lang, 'worldRulesPlaceholder')}
                value={worldPrompt}
                onChange={(e) => setWorldPrompt(e.target.value)}
              />
            </div>

            <div className={styles.fieldGroup}>
              <span className={styles.fieldLabel}>{ui(lang, 'coverThemeLabel')}</span>
              <div className={styles.coverPresetRow} role="radiogroup" aria-label={ui(lang, 'coverThemeLabel')}>
                {COVER_PRESETS.map((preset, idx) => (
                  <button
                    key={preset.id}
                    type="button"
                    role="radio"
                    aria-checked={coverIdx === idx}
                    className={`${styles.coverPresetBtn} ${coverIdx === idx ? styles.coverPresetActive : ''}`}
                    onClick={() => {
                      setCoverIdx(idx);
                      setAiCoverUrl(null);
                    }}
                  >
                    <img
                      className={styles.coverPresetThumb}
                      src={preset.image}
                      alt=""
                      width="120"
                      height="180"
                    />
                    <span>{lang === 'id' ? preset.labelId : preset.labelEn}</span>
                  </button>
                ))}
              </div>
              <div className={styles.fieldGroup}>
                <span className={styles.fieldLabel}>
                  {lang === 'id'
                    ? 'Gaya Gambar (Cover & Ilustrasi Adegan)'
                    : 'Art Style (Cover & Scene Illustrations)'}
                </span>
                <div className={styles.traitChips}>
                  {ART_STYLE_OPTIONS.map((opt) => {
                    const active = artStyle === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        aria-pressed={active}
                        className={`${styles.traitChip} ${active ? styles.traitChipActive : ''}`}
                        onClick={() => {
                          setArtStyle(opt.id);
                          setAiCoverUrl(null);
                        }}
                      >
                        {active ? '✓ ' : ''}{opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className={styles.aiCoverControls}>
                <button
                  type="button"
                  className={styles.aiGenerateBtn}
                  disabled={generatingCover || submitting}
                  onClick={() => void handleGenerateCover()}
                >
                  <span aria-hidden="true">✨</span>
                  <span>
                    {generatingCover ? ui(lang, 'generatingAiCoverBtn') : ui(lang, 'generateAiCoverBtn')}
                  </span>
                </button>
                {aiCoverUrl && (
                  <button
                    type="button"
                    className={styles.aiResetCoverBtn}
                    onClick={() => setAiCoverUrl(null)}
                  >
                    {ui(lang, 'resetCoverPresetBtn')}
                  </button>
                )}
              </div>
              <label className={styles.aiAutoToggle}>
                <input
                  type="checkbox"
                  checked={autoGenerateCover}
                  onChange={(e) => setAutoGenerateCover(e.target.checked)}
                />
                <span>{ui(lang, 'autoAiCoverToggle')}</span>
              </label>
            </div>
          </fieldset>

          {/* Section 2: Characters */}
          <fieldset className={styles.sectionCard}>
            <legend className={styles.sectionLegend}>{ui(lang, 'createSectionCharacters')}</legend>

            <div className={styles.sectionTopBar}>
              <span className={styles.previewSub}>{ui(lang, 'charactersSectionLabel')}</span>
              <div className={styles.charSectionActions}>
                <button
                  type="button"
                  className={styles.ocToggleBtn}
                  aria-expanded={ocPickerOpen}
                  onClick={() => setOcPickerOpen((prev) => !prev)}
                >
                  ✦ {ui(lang, 'ocLibraryBtn')} ({ocLibrary.length})
                </button>
                {characters.length < 4 && (
                  <button
                    type="button"
                    className={styles.addCharBtn}
                    onClick={() =>
                      setCharacters((prev) => [...prev, { name: '', role: '', details: '' }])
                    }
                  >
                    {ui(lang, 'addCharacterBtn')}
                  </button>
                )}
              </div>
            </div>

            {ocPickerOpen && (
              <div className={styles.ocLibraryDrawer}>
                <div className={styles.ocDrawerHead}>
                  <strong>{ui(lang, 'ocLibraryTitle')}</strong>
                  <button
                    type="button"
                    className={styles.charRemoveBtn}
                    onClick={() => setOcPickerOpen(false)}
                    aria-label={ui(lang, 'closeLabel')}
                  >
                    ×
                  </button>
                </div>
                {ocLibrary.length === 0 ? (
                  <p className={styles.ocEmptyText}>{ui(lang, 'ocLibraryEmpty')}</p>
                ) : (
                  <div className={styles.ocGrid}>
                    {ocLibrary.map((oc) => (
                      <div key={oc.id} className={styles.ocItem}>
                        <div className={styles.ocItemHead}>
                          {oc.avatarUrl && (
                            <img className={styles.ocAvatar} src={oc.avatarUrl} alt={oc.name} />
                          )}
                          <div className={styles.ocMeta}>
                            <strong>{oc.name}</strong>
                            {oc.role && <span>{oc.role}</span>}
                          </div>
                        </div>
                        {oc.details && <p className={styles.ocDetailsPreview}>{oc.details}</p>}
                        <div className={styles.ocItemActions}>
                          <button
                            type="button"
                            className={styles.ocUseBtn}
                            onClick={() => handleApplyOc(oc)}
                          >
                            {ui(lang, 'useOcBtn')}
                          </button>
                          <button
                            type="button"
                            className={styles.ocDeleteBtn}
                            onClick={() => deleteOcFromLibrary(oc.id)}
                          >
                            {ui(lang, 'deleteOcBtn')}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            <div className={styles.charList}>
              {characters.map((char, idx) => (
                <div key={idx} className={styles.charCard}>
                  <div className={styles.charCardTop}>
                    <span className={styles.charTitleBadge}>
                      {char.avatarUrl && (
                        <img className={styles.charInlineAvatar} src={char.avatarUrl} alt={char.name} />
                      )}
                      <span>{ui(lang, 'characterPrefix')} #{idx + 1}</span>
                    </span>
                    {characters.length > 1 && (
                      <button
                        type="button"
                        className={styles.charRemoveBtn}
                        aria-label={`${ui(lang, 'removeCharacter')} #${idx + 1}`}
                        onClick={() =>
                          setCharacters((prev) => prev.filter((_, cIdx) => cIdx !== idx))
                        }
                      >
                        ×
                      </button>
                    )}
                  </div>
                  <div className={styles.charRowGrid}>
                    <input
                      className={styles.input}
                      aria-label={`${ui(lang, 'characterNamePlaceholder')} #${idx + 1}`}
                      placeholder={ui(lang, 'characterNamePlaceholder')}
                      value={char.name}
                      onChange={(e) => updateCharacter(idx, { name: e.target.value })}
                    />
                    <input
                      className={styles.input}
                      aria-label={`${ui(lang, 'characterRolePlaceholder')} #${idx + 1}`}
                      placeholder={ui(lang, 'characterRolePlaceholder')}
                      value={char.role || ''}
                      onChange={(e) => updateCharacter(idx, { role: e.target.value })}
                    />
                  </div>
                  <div className={styles.charRowGrid}>
                    <select
                      className={styles.input}
                      aria-label={`${ui(lang, 'characterGenderLabel')} #${idx + 1}`}
                      value={char.gender || ''}
                      onChange={(e) => updateCharacter(idx, { gender: e.target.value as CharacterGender })}
                    >
                      <option value="">{ui(lang, 'characterGenderUnspecified')}</option>
                      <option value="Female">{ui(lang, 'characterGenderFemale')}</option>
                      <option value="Male">{ui(lang, 'characterGenderMale')}</option>
                      <option value="Non-binary">{ui(lang, 'characterGenderNonBinary')}</option>
                    </select>
                    <input
                      className={styles.input}
                      aria-label={`${ui(lang, 'characterAgePlaceholder')} #${idx + 1}`}
                      placeholder={ui(lang, 'characterAgePlaceholder')}
                      value={char.age || ''}
                      onChange={(e) => updateCharacter(idx, { age: e.target.value })}
                    />
                  </div>
                  <div className={styles.traitChipGroup}>
                    <span className={styles.traitLabel}>{ui(lang, 'characterTraitsLabel')}</span>
                    <div className={styles.traitChipRow}>
                      {TRAIT_PRESETS.map((tr) => {
                        const selected = Boolean(char.traits?.includes(tr.value));
                        return (
                          <button
                            key={tr.value}
                            type="button"
                            aria-pressed={selected}
                            className={`${styles.traitChip} ${selected ? styles.traitChipActive : ''}`}
                            onClick={() => toggleCharacterTrait(idx, tr.value)}
                          >
                            {lang === 'id' ? tr.labelId : tr.labelEn}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <textarea
                    className={styles.textarea}
                    rows={2}
                    aria-label={`${ui(lang, 'characterAppearancePlaceholder')} #${idx + 1}`}
                    placeholder={ui(lang, 'characterAppearancePlaceholder')}
                    value={char.appearance || ''}
                    onChange={(e) => updateCharacter(idx, { appearance: e.target.value })}
                  />
                  <textarea
                    className={styles.textarea}
                    rows={2}
                    aria-label={`${ui(lang, 'characterDetailsPlaceholder')} #${idx + 1}`}
                    placeholder={ui(lang, 'characterDetailsPlaceholder')}
                    value={char.details}
                    onChange={(e) => updateCharacter(idx, { details: e.target.value })}
                  />
                  <button
                    type="button"
                    className={styles.charAdvancedBtn}
                    aria-expanded={Boolean(advancedOpenMap[idx])}
                    onClick={() =>
                      setAdvancedOpenMap((prev) => ({ ...prev, [idx]: !prev[idx] }))
                    }
                  >
                    <span>
                      ⚙ {ui(lang, 'characterAdvancedToggle')}
                      {(char.speechStyle || char.sampleQuote || char.initialRelation || char.secretOrGoal) ? ' ●' : ''}
                    </span>
                    <span aria-hidden="true">{advancedOpenMap[idx] ? '▲' : '▼'}</span>
                  </button>
                  {advancedOpenMap[idx] && (
                    <div className={styles.charAdvancedPanel}>
                      <div className={styles.charRowGrid}>
                        <div className={styles.subField}>
                          <span className={styles.subFieldLabel}>{ui(lang, 'characterInitialRelationLabel')}</span>
                          <select
                            className={styles.input}
                            value={char.initialRelation || ''}
                            onChange={(e) => updateCharacter(idx, { initialRelation: e.target.value })}
                          >
                            <option value="">{ui(lang, 'characterGenderUnspecified')}</option>
                            <option value="Stranger">{ui(lang, 'characterRelationStranger')}</option>
                            <option value="Rival">{ui(lang, 'characterRelationRival')}</option>
                            <option value="Friend">{ui(lang, 'characterRelationFriend')}</option>
                            <option value="Ex">{ui(lang, 'characterRelationEx')}</option>
                            <option value="Boss">{ui(lang, 'characterRelationBoss')}</option>
                            <option value="Partner">{ui(lang, 'characterRelationPartner')}</option>
                          </select>
                        </div>
                        <div className={styles.subField}>
                          <span className={styles.subFieldLabel}>{ui(lang, 'characterInitialAttitudeLabel')}</span>
                          <select
                            className={styles.input}
                            value={char.initialAttitude || ''}
                            onChange={(e) => updateCharacter(idx, { initialAttitude: e.target.value })}
                          >
                            <option value="">{ui(lang, 'characterGenderUnspecified')}</option>
                            <option value="wary">{ui(lang, 'attitudeWary')}</option>
                            <option value="warm">{ui(lang, 'attitudeWarm')}</option>
                            <option value="cold">{ui(lang, 'attitudeCold')}</option>
                            <option value="flirty">{ui(lang, 'attitudeFlirty')}</option>
                            <option value="hostile">{ui(lang, 'attitudeHostile')}</option>
                          </select>
                        </div>
                      </div>
                      <input
                        className={styles.input}
                        aria-label={`${ui(lang, 'characterSpeechPlaceholder')} #${idx + 1}`}
                        placeholder={ui(lang, 'characterSpeechPlaceholder')}
                        value={char.speechStyle || ''}
                        onChange={(e) => updateCharacter(idx, { speechStyle: e.target.value })}
                      />
                      <input
                        className={styles.input}
                        aria-label={`${ui(lang, 'characterQuotePlaceholder')} #${idx + 1}`}
                        placeholder={ui(lang, 'characterQuotePlaceholder')}
                        value={char.sampleQuote || ''}
                        onChange={(e) => updateCharacter(idx, { sampleQuote: e.target.value })}
                      />
                      <textarea
                        className={styles.textarea}
                        rows={2}
                        aria-label={`${ui(lang, 'characterSecretPlaceholder')} #${idx + 1}`}
                        placeholder={ui(lang, 'characterSecretPlaceholder')}
                        value={char.secretOrGoal || ''}
                        onChange={(e) => updateCharacter(idx, { secretOrGoal: e.target.value })}
                      />
                    </div>
                  )}
                  <div className={styles.charFooterActions}>
                    <button
                      type="button"
                      className={styles.ocActionMiniBtn}
                      disabled={generatingOcIdx !== null || (!char.name.trim() && !char.details.trim() && !char.appearance?.trim())}
                      onClick={() => void handleGenerateOcAvatar(idx)}
                    >
                      ✨ {generatingOcIdx === idx ? ui(lang, 'generatingOcAvatarBtn') : ui(lang, 'generateOcAvatarBtn')}
                    </button>
                    <button
                      type="button"
                      className={styles.ocActionMiniBtn}
                      disabled={!char.name.trim() && !char.details.trim() && !char.appearance?.trim()}
                      onClick={() => handleSaveCharacterToOc(char)}
                    >
                      ＋ {ui(lang, 'saveToOcLibraryBtn')}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </fieldset>

          {/* Section 3: Content Mode */}
          <fieldset className={styles.sectionCard}>
            <legend className={styles.sectionLegend}>{ui(lang, 'createSectionSafety')}</legend>

            <div className={styles.contentModeGrid} role="radiogroup" aria-label={ui(lang, 'contentRatingLabel')}>
              <button
                type="button"
                role="radio"
                aria-checked={contentMode === 'safe'}
                className={`${styles.contentModeCard} ${contentMode === 'safe' ? styles.contentModeSafeActive : ''}`}
                onClick={() => setContentMode('safe')}
              >
                <div className={styles.contentModeTop}>
                  <span
                    className={`${styles.checkBoxIcon} ${contentMode === 'safe' ? styles.checkBoxChecked : ''}`}
                    aria-hidden="true"
                  >
                    {contentMode === 'safe' ? '✓' : ''}
                  </span>
                  <span className={styles.modeBadgeSafe}>SFW</span>
                </div>
                <strong className={styles.modeTitle}>{ui(lang, 'safeModeOptionTitle')}</strong>
                <span className={styles.modeDesc}>{ui(lang, 'safeModeOptionDesc')}</span>
              </button>

              <button
                type="button"
                role="radio"
                aria-checked={contentMode === 'mature21'}
                className={`${styles.contentModeCard} ${contentMode === 'mature21' ? styles.contentModeMatureActive : ''}`}
                onClick={() => void handleSelectMature()}
              >
                <div className={styles.contentModeTop}>
                  <span
                    className={`${styles.checkBoxIcon} ${contentMode === 'mature21' ? styles.checkBoxCheckedMature : ''}`}
                    aria-hidden="true"
                  >
                    {contentMode === 'mature21' ? '✓' : ''}
                  </span>
                  <span className={styles.modeBadgeMature}>21+</span>
                </div>
                <strong className={styles.modeTitle}>{ui(lang, 'matureOptionTitle')}</strong>
                <span className={styles.modeDesc}>{ui(lang, 'matureOptionDesc')}</span>
              </button>
            </div>

            {!adultVerified && (
              <div className={styles.verifyCallout}>
                <span>{ui(lang, 'adultAccessNeeded')}</span>
                <Link href="/profile/" className={styles.verifyLink}>
                  {ui(lang, 'verifyAdultInProfile')} →
                </Link>
              </div>
            )}
          </fieldset>

          <div className={styles.actionFooter}>
            <Link href="/" className={styles.btnGhost}>
              {ui(lang, 'cancel')}
            </Link>
            <button type="submit" className={styles.btnPrimary} disabled={submitting || generatingCover}>
              {submitting ? ui(lang, 'creatingStory') : ui(lang, 'generateAndStart')}
            </button>
          </div>
        </form>

        {/* Right Sticky Column: Live Story Card Preview */}
        <aside className={styles.previewColumn} aria-label={ui(lang, 'livePreviewTitle')}>
          <div className={styles.previewShell}>
            <div className={styles.previewHead}>
              <h2 className={styles.previewHeading}>{ui(lang, 'livePreviewTitle')}</h2>
              <p className={styles.previewSub}>{ui(lang, 'livePreviewSubtitle')}</p>
            </div>

            <div className={styles.previewCard} aria-busy={generatingCover}>
              <img
                className={styles.previewImg}
                src={aiCoverUrl || activeCover.image}
                alt={title.trim() || ui(lang, 'untitledStoryPreview')}
              />
              <div className={styles.previewScrim} aria-hidden="true" />
              <div className={styles.previewTopBadges}>
                <span className={contentMode === 'mature21' ? styles.modeBadgeMature : styles.modeBadgeSafe}>
                  {contentMode === 'mature21' ? '21+ Mature' : 'Safe Mode'}
                </span>
                <span className={aiCoverUrl ? styles.aiCoverChip : styles.previewCharChip}>
                  {aiCoverUrl
                    ? `✨ ${ui(lang, 'aiCoverBadge')}`
                    : lang === 'id'
                      ? activeCover.labelId
                      : activeCover.labelEn}
                </span>
              </div>
              <div className={styles.previewOverlay}>
                <h3 className={styles.previewTitle}>
                  {title.trim() || ui(lang, 'untitledStoryPreview')}
                </h3>
                <p className={styles.previewSetting}>
                  {desc.trim() || setting.trim() || ui(lang, 'defaultSettingPreview')}
                </p>
                {namedCharacters.length > 0 && (
                  <div className={styles.previewCharChips}>
                    {namedCharacters.slice(0, 4).map((ch, idx) => (
                      <span key={`${ch.name}-${idx}`} className={styles.previewCharChip}>
                        {ch.name}{ch.role ? ` · ${ch.role}` : ''}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className={styles.checklistCard}>
            <h3 className={styles.checklistTitle}>{ui(lang, 'readyChecklistTitle')}</h3>
            <ul className={styles.checklistList}>
              <li className={`${styles.checkItem} ${title.trim() ? styles.checkItemDone : ''}`}>
                <span aria-hidden="true">{title.trim() ? '✓' : '○'}</span>
                <span>{ui(lang, 'checklistTitleItem')}</span>
              </li>
              <li className={`${styles.checkItem} ${(setting.trim() || desc.trim()) ? styles.checkItemDone : ''}`}>
                <span aria-hidden="true">{(setting.trim() || desc.trim()) ? '✓' : '○'}</span>
                <span>{ui(lang, 'checklistSettingItem')}</span>
              </li>
              <li className={`${styles.checkItem} ${hasCharacterFilled ? styles.checkItemDone : ''}`}>
                <span aria-hidden="true">{hasCharacterFilled ? '✓' : '○'}</span>
                <span>{ui(lang, 'checklistCharacterItem')}</span>
              </li>
            </ul>
          </div>
        </aside>
      </div>
      )}
    </div>
  );
}
