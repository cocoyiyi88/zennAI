import { useSyncExternalStore } from 'react';
import {
  isIndonesian,
  readUiPrefsCookie,
  resolveLanguage,
  setPreferredLanguage,
  writeUiPrefsCookie,
} from './i18n';
import { localizeStoryAsset } from '../components/storyAssetMap';
import { getSupabaseClient, hasVerifiedAdultAccess } from './supabaseClient';

export type StoryPreference = 0 | 1 | 2;

export const STORY_PREFERENCE_LABELS: Record<StoryPreference, string> = {
  0: 'Stories with female characters',
  1: 'Stories with male characters',
  2: 'All',
};

export type ChatProfile = {
  id: string;
  name: string;
  gender?: 'Male' | 'Female' | 'Non-binary' | '';
  personality?: string;
  appearance?: string;
  likes?: string;
  dislikes?: string;
  occupation?: string;
  skills?: string;
  other?: string;
};

export type ChatDisplaySettings = {
  style: 'chat' | 'novel';
  textSize: number;
  lineSpacing: number;
  imageSize: number;
  alwaysShowAssets: boolean;
  backgroundEffect: boolean;
};

export type ThemePreference = 'system' | 'light' | 'dark';

export type AiSettings = {
  personaName: string;
  personaBio: string;
  endpoint: string;
  apiKey: string;
  model: string;
  safeMode: boolean;
  imageGen: boolean;
  storyPreference: StoryPreference;
  chatProfiles: ChatProfile[];
  activeProfileId: string;
  chatDisplay: ChatDisplaySettings;
  language: string;
  theme: ThemePreference;
  updatedAt: number;
};

export const LANGUAGE_OPTIONS: Array<{ code: string; label: string; group: 'recommended' | 'other' }> = [
  { code: 'en', label: 'English', group: 'recommended' },
  { code: 'ko', label: '한국어', group: 'recommended' },
  { code: 'ja', label: '日本語', group: 'recommended' },
  { code: 'zh-Hans', label: '简体中文', group: 'recommended' },
  { code: 'zh-Hant', label: '繁體中文', group: 'recommended' },
  { code: 'es', label: 'Español', group: 'recommended' },
  { code: 'fr', label: 'Français', group: 'recommended' },
  { code: 'de', label: 'Deutsch', group: 'recommended' },
  { code: 'th', label: 'ไทย', group: 'recommended' },
  { code: 'id', label: 'Bahasa Indonesia', group: 'recommended' },
  { code: 'ar', label: 'العربية', group: 'recommended' },
  { code: 'vi', label: 'Tiếng Việt', group: 'recommended' },
  { code: 'pt', label: 'português', group: 'other' },
  { code: 'it', label: 'italiano', group: 'other' },
  { code: 'ru', label: 'русский', group: 'other' },
  { code: 'hi', label: 'हिन्दी', group: 'other' },
  { code: 'ms', label: 'Melayu', group: 'other' },
  { code: 'fil', label: 'Filipino', group: 'other' },
  { code: 'tr', label: 'Türkçe', group: 'other' },
  { code: 'pl', label: 'polski', group: 'other' },
  { code: 'nl', label: 'Nederlands', group: 'other' },
  { code: 'uk', label: 'українська', group: 'other' },
  { code: 'fa', label: 'فارسی', group: 'other' },
  { code: 'bn', label: 'বাংলা', group: 'other' },
];

export function getLanguageLabel(code: string): string {
  if (!code || code === 'system') return 'System default';
  return LANGUAGE_OPTIONS.find((l) => l.code === code)?.label || code;
}

export function buildPersonaSummary(profile: ChatProfile): string {
  const parts = [
    profile.gender ? `Gender: ${profile.gender}` : '',
    profile.occupation ? `Role: ${profile.occupation}` : '',
    profile.personality ? `Personality: ${profile.personality}` : '',
    profile.appearance ? `Appearance: ${profile.appearance}` : '',
    profile.likes ? `Likes: ${profile.likes}` : '',
    profile.dislikes ? `Dislikes: ${profile.dislikes}` : '',
    profile.skills ? `Skills: ${profile.skills}` : '',
    profile.other ? profile.other : '',
  ].filter(Boolean);
  return parts.join('; ') || 'Cerdik, tenang, dan penuh rasa ingin tahu';
}

export type DialogueLine = {
  speaker: string;
  text: string;
};

export type StatusCharacter = {
  emoji?: string;
  name: string;
  stage: string;
  affection: number;
  action: string;
  outfit: string;
  schedule: string;
};

export type StatusCardData = {
  characters: StatusCharacter[];
  environment?: string[];
};

export type ChatMessage = {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  narration?: string;
  dialogues?: DialogueLine[];
  statusCard?: StatusCardData;
  imageUrl?: string;
  imagePrompt?: string;
  suggestions?: string[];
  modelUsed?: string;
  isFallback?: boolean;
  createdAt: number;
};

export type CharacterGender = '' | 'Female' | 'Male' | 'Non-binary';

export type StoryCharacterSpec = {
  name: string;
  role?: string;
  gender?: CharacterGender;
  age?: string;
  traits?: string[];
  appearance?: string;
  details: string;
  speechStyle?: string;
  sampleQuote?: string;
  initialRelation?: string;
  initialAttitude?: string;
  secretOrGoal?: string;
  avatarUrl?: string;
};

export type StoryContentMode = 'safe' | 'mature21';

export type MemoryCategory = 'fact' | 'promise' | 'secret' | 'item';

export type MemoryFact = {
  id: string;
  text: string;
  category: MemoryCategory;
  pinned?: boolean;
  turn?: number;
  updatedAt: number;
};

export type CharacterRelationship = {
  name: string;
  affection: number;
  trust: number;
  tension: number;
  stage: string;
  notes?: string;
  updatedAt: number;
};

export type EndingTier = 'romance' | 'ally' | 'rival' | 'mystery' | 'true';

export type UnlockedEnding = {
  id: string;
  title: string;
  characterName?: string;
  tier: EndingTier;
  summary: string;
  turn: number;
  unlockedAt: number;
};

export type OcCharacter = StoryCharacterSpec & {
  id: string;
  ownerId?: string;
  updatedAt: number;
};

export type ArtStyleId = 'anime' | 'manhwa' | 'donghua' | 'manhua' | 'manga' | 'realistic';

export const ART_STYLE_OPTIONS: ReadonlyArray<{
  id: ArtStyleId;
  label: string;
  hintId: string;
  hintEn: string;
}> = [
  { id: 'manhwa', label: 'Manhwa', hintId: 'Webtoon Korea full-color tajam', hintEn: 'Glossy Korean full-color webtoon' },
  { id: 'anime', label: 'Anime', hintId: 'Animasi Jepang cel-shading modern', hintEn: 'Crisp cel-shaded Japanese anime' },
  { id: 'donghua', label: 'Donghua', hintId: 'Animasi 2.5D/3D fantasi Cina', hintEn: '3D/2.5D Chinese animated fantasy' },
  { id: 'manhua', label: 'Manhua', hintId: 'Komik digital berwarna tinta Cina', hintEn: 'Painterly full-color Chinese comic' },
  { id: 'manga', label: 'Manga', hintId: 'Komik tinta hitam-putih / screentone', hintEn: 'Classic ink & screentone manga' },
  { id: 'realistic', label: 'Realistic', hintId: 'Fotorealistis sinematik ala live-action', hintEn: 'Photorealistic live-action film style' },
];

export function normalizeArtStyleId(raw?: string | null): ArtStyleId | undefined {
  const k = String(raw || '').trim().toLowerCase();
  if (
    k === 'anime' ||
    k === 'manhwa' ||
    k === 'donghua' ||
    k === 'manhua' ||
    k === 'manga' ||
    k === 'realistic'
  ) {
    return k;
  }
  return undefined;
}

export type StorySession = {
  id: string;
  ownerId?: string;
  title: string;
  description: string;
  coverImage: string;
  storySetting?: string;
  characters?: StoryCharacterSpec[];
  artStyle?: ArtStyleId;
  customPrompt?: string;
  contentMode?: StoryContentMode;
  memoryVault?: MemoryFact[];
  relationships?: CharacterRelationship[];
  unlockedEndings?: UnlockedEnding[];
  messages: ChatMessage[];
  turns: number;
  affection: number;
  favorite?: boolean;
  updatedAt: number;
};

export function buildBranchedSession(source: StorySession, messages: ChatMessage[]): StorySession {
  const baseTitle = source.title.replace(/\s*\(Branch.*\)$/, '');
  const now = Date.now();
  return {
    ...source,
    id: `${source.id}-br-${now.toString(36)}`,
    title: `${baseTitle} (Branch)`,
    messages,
    turns: messages.filter((m) => m.role === 'assistant').length,
    favorite: false,
    updatedAt: now,
  };
}

export function isSessionSafeMode(session: StorySession, settings: AiSettings): boolean {
  if (session.contentMode === 'mature21') return false;
  if (session.contentMode === 'safe') return true;
  return settings.safeMode;
}

const LEGACY_APP_KEYS = [
  'zenn_ai_settings_v2',
  'zenn_chat_right_panel_v1',
] as const;
const MAX_AI_MESSAGE_CHARS = 12000;
const MAX_MEMORY_FACTS = 24;
export const SESSIONS_EVENT = 'zenn-sessions-updated';
export const SETTINGS_EVENT = 'zenn-settings-updated';
export const OC_LIBRARY_EVENT = 'zenn-oc-updated';

export const DEFAULT_CHAT_DISPLAY: ChatDisplaySettings = {
  style: 'chat',
  textSize: 3,
  lineSpacing: 3,
  imageSize: 3,
  alwaysShowAssets: true,
  backgroundEffect: true,
};

export const DEFAULT_AI_SETTINGS: AiSettings = {
  personaName: 'Zenn',
  personaBio: 'Cerdik, tenang, dan penuh rasa ingin tahu',
  endpoint: '',
  apiKey: '',
  model: 'gemini-3.1-flash-lite',
  safeMode: true,
  imageGen: false,
  storyPreference: 2,
  chatProfiles: [],
  activeProfileId: '',
  chatDisplay: DEFAULT_CHAT_DISPLAY,
  language: 'system',
  theme: 'dark',
  updatedAt: 0,
};

export function buildStoryChatHref(story: { title: string; description: string; image: string }): string {
  const params = new URLSearchParams({
    title: story.title,
    desc: story.description,
    image: story.image,
  });
  return `/story-sessions/?${params.toString()}`;
}

export async function compressImageDataUrl(
  dataUrl: string,
  targetWidth = 400,
  targetHeight = 600,
  quality = 0.78,
): Promise<string> {
  if (typeof window === 'undefined' || !dataUrl.startsWith('data:image/')) {
    return dataUrl;
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: string) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const timer = window.setTimeout(() => finish(dataUrl), 4000);
    const img = new Image();
    img.onload = () => {
      window.clearTimeout(timer);
      try {
        const canvas = document.createElement('canvas');
        canvas.width = targetWidth;
        canvas.height = targetHeight;
        const ctx = canvas.getContext('2d');
        if (!ctx || !img.naturalWidth || !img.naturalHeight) {
          finish(dataUrl);
          return;
        }
        const scale = Math.max(targetWidth / img.naturalWidth, targetHeight / img.naturalHeight);
        const drawW = img.naturalWidth * scale;
        const drawH = img.naturalHeight * scale;
        const dx = (targetWidth - drawW) / 2;
        const dy = (targetHeight - drawH) / 2;
        ctx.drawImage(img, dx, dy, drawW, drawH);
        const compressed = canvas.toDataURL('image/jpeg', quality);
        finish(compressed.startsWith('data:image/jpeg') ? compressed : dataUrl);
      } catch {
        finish(dataUrl);
      }
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      finish(dataUrl);
    };
    img.src = dataUrl;
  });
}

export async function generateAiImage(params: {
  prompt: string;
  kind?: 'cover' | 'scene';
  safe?: boolean;
  artStyle?: ArtStyleId;
}): Promise<{ imageDataUrl: string; modelUsed: string } | null> {
  if (typeof window === 'undefined') return null;
  const prompt = params.prompt.trim().slice(0, 780);
  if (!prompt) return null;

  const kind = params.kind === 'scene' ? 'scene' : 'cover';
  const requestedSafe = params.safe !== false;
  const hasAdult = requestedSafe ? false : await hasVerifiedAdultAccess();
  const effectiveSafe = requestedSafe || !hasAdult;
  const artStyle = normalizeArtStyleId(params.artStyle) || 'anime';

  try {
    const sessionData = effectiveSafe ? null : (await getSupabaseClient()?.auth.getSession())?.data.session;
    const res = await fetch('/api/image', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(sessionData?.access_token ? { Authorization: `Bearer ${sessionData.access_token}` } : {}),
      },
      body: JSON.stringify({
        prompt,
        kind,
        safe: effectiveSafe,
        artStyle,
      }),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { imageDataUrl?: string; modelUsed?: string };
    if (!data?.imageDataUrl || !data.imageDataUrl.startsWith('data:image/')) return null;

    const compressed =
      kind === 'scene'
        ? await compressImageDataUrl(data.imageDataUrl, 576, 384, 0.76)
        : await compressImageDataUrl(data.imageDataUrl, 400, 600, 0.78);
    return {
      imageDataUrl: compressed,
      modelUsed: data.modelUsed || '@cf/black-forest-labs/flux-2-klein-4b',
    };
  } catch {
    return null;
  }
}

const EMPTY_SESSIONS: StorySession[] = [];
const EMPTY_OC_LIST: OcCharacter[] = [];
let memorySettings: AiSettings = DEFAULT_AI_SETTINGS;
let memorySessions: StorySession[] = EMPTY_SESSIONS;
let memoryOcLibrary: OcCharacter[] = EMPTY_OC_LIST;
let legacyAppKeysCleared = false;

function clearLegacyAppKeysOnce(): void {
  if (legacyAppKeysCleared || typeof window === 'undefined') return;
  legacyAppKeysCleared = true;
  try {
    for (const key of LEGACY_APP_KEYS) {
      window.localStorage?.removeItem(key);
    }
    for (let i = (window.localStorage?.length || 0) - 1; i >= 0; i -= 1) {
      const k = window.localStorage.key?.(i);
      if (k && k.startsWith('zenn_') && k.endsWith('_sessions_v2')) {
        window.localStorage.removeItem(k);
      }
    }
  } catch {
    // ignore storage errors
  }

  const cookiePrefs = readUiPrefsCookie();
  if (
    typeof cookiePrefs.language === 'string' ||
    cookiePrefs.theme === 'light' ||
    cookiePrefs.theme === 'system' ||
    cookiePrefs.theme === 'dark' ||
    (cookiePrefs.chatDisplay && typeof cookiePrefs.chatDisplay === 'object')
  ) {
    memorySettings = normalizeSettings({
      ...memorySettings,
      ...(typeof cookiePrefs.language === 'string' && cookiePrefs.language.trim()
        ? { language: cookiePrefs.language.trim() }
        : {}),
      ...(cookiePrefs.theme === 'light' || cookiePrefs.theme === 'system' || cookiePrefs.theme === 'dark'
        ? { theme: cookiePrefs.theme }
        : {}),
      ...(cookiePrefs.chatDisplay && typeof cookiePrefs.chatDisplay === 'object'
        ? {
            chatDisplay: {
              ...memorySettings.chatDisplay,
              ...(cookiePrefs.chatDisplay as Partial<ChatDisplaySettings>),
            },
          }
        : {}),
      ...(typeof cookiePrefs.updatedAt === 'number' && Number.isFinite(cookiePrefs.updatedAt)
        ? { updatedAt: cookiePrefs.updatedAt }
        : {}),
    });
    setPreferredLanguage(memorySettings.language);
  }
}

function clampMeter(val: unknown, fallback = 15): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return fallback;
  return Math.max(0, Math.min(100, Math.round(val)));
}

export function normalizeMemoryFacts(raw: unknown): MemoryFact[] {
  if (!Array.isArray(raw)) return [];
  const allowed = new Set<MemoryCategory>(['fact', 'promise', 'secret', 'item']);
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => {
      const cat = typeof item.category === 'string' && allowed.has(item.category as MemoryCategory)
        ? (item.category as MemoryCategory)
        : 'fact';
      const text = typeof item.text === 'string' ? item.text.trim().slice(0, 260) : '';
      return {
        id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `mem-${idx}-${Date.now()}`,
        text,
        category: cat,
        pinned: Boolean(item.pinned),
        turn: typeof item.turn === 'number' && Number.isFinite(item.turn) ? item.turn : undefined,
        updatedAt: typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) ? item.updatedAt : Date.now(),
      };
    })
    .filter((item) => item.text.length > 0)
    .slice(0, MAX_MEMORY_FACTS);
}

export function normalizeRelationships(raw: unknown): CharacterRelationship[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => ({
      name: typeof item.name === 'string' ? item.name.trim().slice(0, 48) : '',
      affection: clampMeter(item.affection, 15),
      trust: clampMeter(item.trust, 20),
      tension: clampMeter(item.tension, 15),
      stage: typeof item.stage === 'string' && item.stage.trim() ? item.stage.trim().slice(0, 64) : 'Neutral',
      notes: typeof item.notes === 'string' && item.notes.trim() ? item.notes.trim().slice(0, 140) : undefined,
      updatedAt: typeof item.updatedAt === 'number' && Number.isFinite(item.updatedAt) ? item.updatedAt : Date.now(),
    }))
    .filter((item) => item.name.length > 0)
    .slice(0, 8);
}

export function normalizeUnlockedEndings(raw: unknown): UnlockedEnding[] {
  if (!Array.isArray(raw)) return [];
  const tiers = new Set<EndingTier>(['romance', 'ally', 'rival', 'mystery', 'true']);
  return raw
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item, idx) => ({
      id: typeof item.id === 'string' && item.id.trim() ? item.id.trim() : `ending-${idx}`,
      title: typeof item.title === 'string' ? item.title.trim().slice(0, 90) : '',
      characterName:
        typeof item.characterName === 'string' && item.characterName.trim()
          ? item.characterName.trim().slice(0, 48)
          : undefined,
      tier: typeof item.tier === 'string' && tiers.has(item.tier as EndingTier)
        ? (item.tier as EndingTier)
        : 'true',
      summary: typeof item.summary === 'string' ? item.summary.trim().slice(0, 320) : '',
      turn: typeof item.turn === 'number' && Number.isFinite(item.turn) ? item.turn : 1,
      unlockedAt: typeof item.unlockedAt === 'number' && Number.isFinite(item.unlockedAt) ? item.unlockedAt : Date.now(),
    }))
    .filter((item) => item.title.length > 0)
    .slice(0, 16);
}

export function normalizeCharacterSpec(raw: Partial<StoryCharacterSpec>): StoryCharacterSpec {
  const g = raw.gender === 'Female' || raw.gender === 'Male' || raw.gender === 'Non-binary' ? raw.gender : '';
  const traits = Array.isArray(raw.traits)
    ? raw.traits.map((t) => String(t).trim().slice(0, 28)).filter(Boolean).slice(0, 6)
    : undefined;
  return {
    name: (raw.name || '').trim().slice(0, 48),
    role: raw.role?.trim().slice(0, 64) || undefined,
    gender: g || undefined,
    age: raw.age?.trim().slice(0, 24) || undefined,
    traits: traits && traits.length > 0 ? traits : undefined,
    appearance: raw.appearance?.trim().slice(0, 280) || undefined,
    details: (raw.details || '').trim().slice(0, 600),
    speechStyle: raw.speechStyle?.trim().slice(0, 180) || undefined,
    sampleQuote: raw.sampleQuote?.trim().slice(0, 200) || undefined,
    initialRelation: raw.initialRelation?.trim().slice(0, 48) || undefined,
    initialAttitude: raw.initialAttitude?.trim().slice(0, 32) || undefined,
    secretOrGoal: raw.secretOrGoal?.trim().slice(0, 240) || undefined,
    avatarUrl: raw.avatarUrl ? localizeStoryAsset(raw.avatarUrl) : undefined,
  };
}

export function seedSessionMemoryFromCharacters(
  characters?: StoryCharacterSpec[],
  idMode = true,
): MemoryFact[] {
  if (!Array.isArray(characters)) return [];
  const now = Date.now();
  return characters
    .filter((c) => Boolean(c.secretOrGoal?.trim()))
    .slice(0, 4)
    .map((c, idx) => {
      const charName = c.name.trim() || `${idMode ? 'Tokoh' : 'Character'} #${idx + 1}`;
      return {
        id: `mem-secret-${now.toString(36)}-${idx}`,
        category: 'secret' as const,
        text: `[${charName}] ${c.secretOrGoal!.trim()}`,
        pinned: true,
        turn: 0,
        updatedAt: now,
      };
    });
}

export function seedSessionRelationships(
  characters?: StoryCharacterSpec[],
  baseAffection = 15,
): CharacterRelationship[] {
  if (!Array.isArray(characters)) return [];
  const now = Date.now();
  const attitudePreset: Record<string, { affection: number; trust: number; tension: number }> = {
    warm: { affection: 35, trust: 40, tension: 10 },
    flirty: { affection: 40, trust: 25, tension: 25 },
    cold: { affection: 15, trust: 15, tension: 35 },
    hostile: { affection: 5, trust: 5, tension: 65 },
    wary: { affection: 15, trust: 20, tension: 25 },
  };
  return characters
    .map((c) => {
      const attKey = (c.initialAttitude || '').toLowerCase();
      const preset = attitudePreset[attKey];
      const stageParts = [c.initialRelation?.trim(), c.initialAttitude?.trim()].filter(Boolean);
      return {
        name: (c.name || '').trim().slice(0, 48),
        affection: preset ? preset.affection : clampMeter(baseAffection, 15),
        trust: preset ? preset.trust : 20,
        tension: preset ? preset.tension : 15,
        stage: stageParts.join(' · ') || c.role?.trim() || 'Acquaintance',
        updatedAt: now,
      };
    })
    .filter((c) => c.name.length > 0)
    .slice(0, 6);
}

function normalizeSettings(parsed: Partial<AiSettings>): AiSettings {
  const pref = parsed.storyPreference === 0 || parsed.storyPreference === 1 || parsed.storyPreference === 2
    ? parsed.storyPreference
    : 2;
  const chatDisplay: ChatDisplaySettings = {
    ...DEFAULT_CHAT_DISPLAY,
    ...(parsed.chatDisplay && typeof parsed.chatDisplay === 'object' ? parsed.chatDisplay : {}),
    style: parsed.chatDisplay?.style === 'novel' ? 'novel' : 'chat',
  };
  const chatProfiles = Array.isArray(parsed.chatProfiles) ? parsed.chatProfiles : [];
  const theme: ThemePreference =
    parsed.theme === 'light' || parsed.theme === 'system' || parsed.theme === 'dark'
      ? parsed.theme
      : 'dark';
  return {
    ...DEFAULT_AI_SETTINGS,
    ...parsed,
    storyPreference: pref,
    chatDisplay,
    chatProfiles,
    language: typeof parsed.language === 'string' && parsed.language ? parsed.language : 'system',
    theme,
  };
}

function normalizeSession(session: StorySession): StorySession {
  const seededRelations =
    Array.isArray(session.relationships) && session.relationships.length > 0
      ? normalizeRelationships(session.relationships)
      : seedSessionRelationships(session.characters, session.affection);
  return {
    ...session,
    coverImage: localizeStoryAsset(session.coverImage || ''),
    memoryVault: normalizeMemoryFacts(session.memoryVault),
    relationships: seededRelations,
    unlockedEndings: normalizeUnlockedEndings(session.unlockedEndings),
    messages: Array.isArray(session.messages)
      ? session.messages.map((message) => ({
          ...message,
          imageUrl: message.imageUrl ? localizeStoryAsset(message.imageUrl) : undefined,
        }))
      : [],
  };
}

export function loadAiSettings(): AiSettings {
  clearLegacyAppKeysOnce();
  return memorySettings;
}

function subscribeSettingsStore(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onChange = () => callback();
  window.addEventListener(SETTINGS_EVENT, onChange);
  return () => {
    window.removeEventListener(SETTINGS_EVENT, onChange);
  };
}

function getSettingsSnapshot(): AiSettings {
  clearLegacyAppKeysOnce();
  return memorySettings;
}

export function useAiSettings(): AiSettings {
  return useSyncExternalStore(
    subscribeSettingsStore,
    getSettingsSnapshot,
    () => DEFAULT_AI_SETTINGS,
  );
}

function subscribeSessionsStore(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onChange = () => callback();
  window.addEventListener(SESSIONS_EVENT, onChange);
  return () => {
    window.removeEventListener(SESSIONS_EVENT, onChange);
  };
}

function getSessionsSnapshot(): StorySession[] {
  clearLegacyAppKeysOnce();
  return memorySessions;
}

export function useStorySessions(): StorySession[] {
  return useSyncExternalStore(
    subscribeSessionsStore,
    getSessionsSnapshot,
    () => EMPTY_SESSIONS,
  );
}

function subscribeOcStore(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onChange = () => callback();
  window.addEventListener(OC_LIBRARY_EVENT, onChange);
  return () => {
    window.removeEventListener(OC_LIBRARY_EVENT, onChange);
  };
}

function getOcSnapshot(): OcCharacter[] {
  clearLegacyAppKeysOnce();
  return memoryOcLibrary;
}

export function useOcLibrary(): OcCharacter[] {
  return useSyncExternalStore(
    subscribeOcStore,
    getOcSnapshot,
    () => EMPTY_OC_LIST,
  );
}

export function saveAiSettingsLocalOnly(settings: AiSettings, preserveTimestamp = false): AiSettings {
  clearLegacyAppKeysOnce();
  const stamped: AiSettings = normalizeSettings({
    ...settings,
    updatedAt: preserveTimestamp ? (settings.updatedAt || 0) : Date.now(),
  });
  memorySettings = stamped;
  setPreferredLanguage(stamped.language);
  writeUiPrefsCookie({
    language: stamped.language,
    theme: stamped.theme,
    chatDisplay: stamped.chatDisplay,
    updatedAt: stamped.updatedAt,
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SETTINGS_EVENT));
  }
  return stamped;
}

export async function saveAiSettings(settings: AiSettings): Promise<void> {
  const stamped = saveAiSettingsLocalOnly(settings, false);
  try {
    const m = await import('./cloudSync');
    await m.pushSettingsToCloud(stamped);
  } catch {
    // offline or unconfigured fallback is fine
  }
}

export function loadSessions(): StorySession[] {
  clearLegacyAppKeysOnce();
  return memorySessions;
}

export function saveSessionsLocalOnly(sessions: StorySession[]): void {
  clearLegacyAppKeysOnce();
  memorySessions = [...sessions]
    .map(normalizeSession)
    .sort((a, b) => b.updatedAt - a.updatedAt);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SESSIONS_EVENT));
  }
}

export function saveSessions(sessions: StorySession[]): void {
  saveSessionsLocalOnly(sessions);
}

export function upsertSession(session: StorySession): StorySession[] {
  const normalized = normalizeSession(session);
  const list = memorySessions.filter((item) => item.id !== normalized.id);
  const next = [normalized, ...list].sort((a, b) => b.updatedAt - a.updatedAt);
  memorySessions = next;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SESSIONS_EVENT));
  }
  void import('./cloudSync')
    .then((m) => m.pushSessionToCloud(normalized))
    .catch(() => {});
  return next;
}

export function deleteSession(id: string): StorySession[] {
  const next = memorySessions.filter((item) => item.id !== id);
  memorySessions = next;
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SESSIONS_EVENT));
  }
  void import('./cloudSync')
    .then((m) => m.deleteSessionFromCloud(id))
    .catch(() => {});
  return next;
}

export function loadOcLibrary(): OcCharacter[] {
  clearLegacyAppKeysOnce();
  return memoryOcLibrary;
}

export function saveOcLibraryLocalOnly(ocs: OcCharacter[]): void {
  clearLegacyAppKeysOnce();
  memoryOcLibrary = [...ocs]
    .map((oc) => ({
      ...normalizeCharacterSpec(oc),
      id: oc.id,
      ownerId: oc.ownerId,
      updatedAt: oc.updatedAt || Date.now(),
    }))
    .filter((oc) => oc.name.length > 0 || oc.details.length > 0)
    .sort((a, b) => b.updatedAt - a.updatedAt);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(OC_LIBRARY_EVENT));
  }
}

export function saveOcToLibrary(oc: Omit<OcCharacter, 'id' | 'updatedAt'> & { id?: string }): OcCharacter {
  const spec = normalizeCharacterSpec(oc);
  const clean: OcCharacter = {
    ...spec,
    id: oc.id?.trim() || `oc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    ownerId: oc.ownerId,
    updatedAt: Date.now(),
  };
  const rest = memoryOcLibrary.filter((item) => item.id !== clean.id);
  saveOcLibraryLocalOnly([clean, ...rest]);
  void import('./cloudSync')
    .then((m) => m.pushOcToCloud(clean))
    .catch(() => {});
  return clean;
}

export function deleteOcFromLibrary(id: string): void {
  saveOcLibraryLocalOnly(memoryOcLibrary.filter((item) => item.id !== id));
  void import('./cloudSync')
    .then((m) => m.deleteOcFromCloud(id))
    .catch(() => {});
}

export function resetInMemoryUserState(): void {
  memorySessions = EMPTY_SESSIONS;
  memoryOcLibrary = EMPTY_OC_LIST;
  memorySettings = DEFAULT_AI_SETTINGS;
  setPreferredLanguage(DEFAULT_AI_SETTINGS.language);
  writeUiPrefsCookie(null);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(SESSIONS_EVENT));
    window.dispatchEvent(new CustomEvent(OC_LIBRARY_EVENT));
    window.dispatchEvent(new CustomEvent(SETTINGS_EVENT));
  }
}

export function addMemoryFactToSession(
  session: StorySession,
  text: string,
  category: MemoryCategory,
): StorySession {
  const clean = text.trim().slice(0, 240);
  if (!clean) return session;
  const now = Date.now();
  const entry: MemoryFact = {
    id: `mem-manual-${now.toString(36)}`,
    text: clean,
    category,
    pinned: true,
    turn: session.turns,
    updatedAt: now,
  };
  const nextVault = [entry, ...(session.memoryVault || [])].slice(0, MAX_MEMORY_FACTS);
  const updated: StorySession = { ...session, memoryVault: nextVault, updatedAt: now };
  upsertSession(updated);
  return updated;
}

export function toggleMemoryPinInSession(session: StorySession, factId: string): StorySession {
  const now = Date.now();
  const nextVault = (session.memoryVault || []).map((m) =>
    m.id === factId ? { ...m, pinned: !m.pinned, updatedAt: now } : m,
  );
  const updated: StorySession = { ...session, memoryVault: nextVault, updatedAt: now };
  upsertSession(updated);
  return updated;
}

export function deleteMemoryFactFromSession(session: StorySession, factId: string): StorySession {
  const now = Date.now();
  const nextVault = (session.memoryVault || []).filter((m) => m.id !== factId);
  const updated: StorySession = { ...session, memoryVault: nextVault, updatedAt: now };
  upsertSession(updated);
  return updated;
}

export function makeSessionId(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40);
  return `story-${slug || 'custom'}`;
}

export function formatRelativeTime(ts: number): string {
  if (!ts || !Number.isFinite(ts)) return 'just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  if (diffDay < 30) return `${Math.floor(diffDay / 7)}w ago`;
  if (diffDay < 60) return 'last mo.';
  const diffMo = Math.floor(diffDay / 30);
  if (diffMo < 12) return `${diffMo}mo ago`;
  return `${Math.floor(diffMo / 12)}y ago`;
}

export function formatMessageDate(ts: number): string {
  if (!ts || !Number.isFinite(ts)) return '';
  try {
    const d = new Date(ts);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
}

function resolvePlayerName(settings: AiSettings): string {
  const activeProfile =
    settings.chatProfiles?.find((p) => p.id === settings.activeProfileId) || settings.chatProfiles?.[0];
  return (activeProfile?.name || settings.personaName || '').trim();
}

const GENERIC_PLAYER_SPEAKERS = new Set([
  'you',
  'player',
  'user',
  'pemain',
  'kamu',
  'aku',
  'saya',
  'me',
]);

export function isPlayerSpeaker(
  speaker: string,
  playerName?: string,
  npcCharacters?: StoryCharacterSpec[],
): boolean {
  const exact = speaker.trim().toLowerCase();
  if (!exact) return false;
  const base = exact.replace(/\s*\([^)]*\)\s*$/g, '').trim();
  const npcNames = new Set(
    (npcCharacters || [])
      .map((c) => (typeof c.name === 'string' ? c.name.trim().toLowerCase() : ''))
      .filter(Boolean),
  );
  if (npcNames.has(exact) || npcNames.has(base)) return false;
  if (GENERIC_PLAYER_SPEAKERS.has(base)) return true;

  const cleanPlayer = (playerName || '').trim().toLowerCase();
  if (cleanPlayer.length < 2) return false;
  if (exact === cleanPlayer || base === cleanPlayer) return true;
  if (cleanPlayer.includes(' ')) {
    const firstWord = cleanPlayer.split(/\s+/)[0];
    if (firstWord.length >= 2 && base === firstWord) return true;
  }
  return false;
}

export function filterNpcDialogues(
  dialogues: DialogueLine[],
  playerName?: string,
  npcCharacters?: StoryCharacterSpec[],
): DialogueLine[] {
  return dialogues.filter((d) => !isPlayerSpeaker(d.speaker, playerName, npcCharacters));
}

export function parseLegacyMessage(
  msg: ChatMessage,
  playerName?: string,
  npcCharacters?: StoryCharacterSpec[],
): { narration: string; dialogues: DialogueLine[] } {
  if (msg.narration !== undefined || (Array.isArray(msg.dialogues) && msg.dialogues.length > 0)) {
    const narration = (msg.narration || '').trim();
    const rawDialogues = Array.isArray(msg.dialogues) ? msg.dialogues : [];
    const filtered = playerName ? filterNpcDialogues(rawDialogues, playerName, npcCharacters) : rawDialogues;
    return {
      narration,
      dialogues: filtered.length > 0 || narration ? filtered : rawDialogues,
    };
  }
  const lines = (msg.text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const narrationParts: string[] = [];
  const rawDialogues: DialogueLine[] = [];
  for (const line of lines) {
    const m = line.match(/^([A-Za-zÀ-ÿ0-9 _.'-]{2,28}):\s*[“"]?(.+?)[”"]?$/);
    if (m) {
      rawDialogues.push({ speaker: m[1].trim(), text: m[2].trim() });
    } else {
      narrationParts.push(line);
    }
  }
  const narration = narrationParts.join('\n\n');
  const filtered = playerName ? filterNpcDialogues(rawDialogues, playerName, npcCharacters) : rawDialogues;
  return {
    narration,
    dialogues: filtered.length > 0 || narration ? filtered : rawDialogues,
  };
}

function extractJsonObject(raw: string): Record<string, unknown> | null {
  const trimmed = raw.trim();
  const candidates = [trimmed];
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) candidates.unshift(fenced[1].trim());
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    candidates.push(trimmed.slice(firstBrace, lastBrace + 1));
  }
  for (const c of candidates) {
    try {
      const obj = JSON.parse(c);
      if (obj && typeof obj === 'object' && !Array.isArray(obj)) return obj as Record<string, unknown>;
    } catch {
      // try next candidate
    }
  }
  return null;
}

function sanitizeStatusCard(rawCard: unknown, fallbackTitle: string, fallbackAffection: number): StatusCardData | undefined {
  if (!rawCard || typeof rawCard !== 'object') return undefined;
  const obj = rawCard as Record<string, unknown>;
  const rawChars = Array.isArray(obj.characters) ? obj.characters : [];
  const characters: StatusCharacter[] = rawChars
    .filter((c): c is Record<string, unknown> => Boolean(c && typeof c === 'object'))
    .slice(0, 3)
    .map((c) => {
      const aff = typeof c.affection === 'number' && Number.isFinite(c.affection)
        ? Math.max(0, Math.min(100, Math.round(c.affection)))
        : fallbackAffection;
      return {
        emoji: typeof c.emoji === 'string' && c.emoji.trim() ? c.emoji.trim().slice(0, 4) : '💜',
        name: typeof c.name === 'string' && c.name.trim() ? c.name.trim() : fallbackTitle.slice(0, 24),
        stage: typeof c.stage === 'string' && c.stage.trim() ? c.stage.trim() : 'Stage 1: Wary',
        affection: aff,
        action: typeof c.action === 'string' && c.action.trim() ? c.action.trim() : 'Watching your next move',
        outfit: typeof c.outfit === 'string' && c.outfit.trim() ? c.outfit.trim() : 'Signature outfit',
        schedule: typeof c.schedule === 'string' && c.schedule.trim() ? c.schedule.trim() : 'Current scene',
      };
    });
  if (characters.length === 0) return undefined;
  const env = Array.isArray(obj.environment)
    ? obj.environment.map((e) => String(e).trim()).filter(Boolean).slice(0, 4)
    : undefined;
  return { characters, environment: env && env.length > 0 ? env : undefined };
}

function sanitizeDialogues(
  rawDialogues: unknown,
  playerName?: string,
  npcCharacters?: StoryCharacterSpec[],
): DialogueLine[] {
  if (!Array.isArray(rawDialogues)) return [];
  const cleaned = rawDialogues
    .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
    .map((d) => ({
      speaker: typeof d.speaker === 'string' ? d.speaker.trim() : 'Character',
      text: typeof d.text === 'string' ? d.text.replace(/^[“"]|[”"]$/g, '').trim() : '',
    }))
    .filter((d) => d.speaker && d.text);
  const npcOnly = filterNpcDialogues(cleaned, playerName, npcCharacters);
  return (npcOnly.length > 0 || !playerName ? npcOnly : []).slice(0, 3);
}

export function getOpeningPrompt(title: string, langCode?: string): string {
  if (isIndonesian(langCode)) {
    return `Mulai adegan pembuka yang hidup untuk cerita "${title}" dalam Bahasa Indonesia.`;
  }
  return `Start a vivid opening scene for the story "${title}".`;
}

function formatCharactersPrompt(characters?: StoryCharacterSpec[]): string {
  if (!Array.isArray(characters) || characters.length === 0) return '';
  const valid = characters
    .map((c) => normalizeCharacterSpec(c))
    .filter((c) => c.name || c.details || c.appearance || (c.traits && c.traits.length > 0));
  if (valid.length === 0) return '';
  return valid
    .map((c, idx) => {
      const label = c.name || `Tokoh ${idx + 1}`;
      const identity = [c.gender, c.age].filter(Boolean).join(', ');
      const header = `- ${label}${identity ? ` [${identity}]` : ''}${c.role ? ` (${c.role})` : ''}`;
      const extra = [
        c.traits && c.traits.length > 0 ? `Sifat/Traits: ${c.traits.join(', ')}` : '',
        c.appearance ? `Visual/Outfit: ${c.appearance}` : '',
        c.details ? `Latar/Detail: ${c.details}` : '',
        c.speechStyle ? `Gaya bicara: ${c.speechStyle}` : '',
        c.sampleQuote ? `Contoh dialog khas: "${c.sampleQuote}"` : '',
        c.initialRelation || c.initialAttitude
          ? `Relasi awal ke pemain: ${[c.initialRelation, c.initialAttitude ? `sikap ${c.initialAttitude}` : ''].filter(Boolean).join(', ')}`
          : '',
        c.secretOrGoal ? `Motivasi/Rahasia tersembunyi (jangan langsung dibocorkan di awal): ${c.secretOrGoal}` : '',
      ]
        .filter(Boolean)
        .join(' | ');
      return extra ? `${header}: ${extra}` : header;
    })
    .join('\n');
}

function buildMemoryPromptBlock(session: StorySession, idMode: boolean): string {
  const vault = normalizeMemoryFacts(session.memoryVault);
  if (vault.length === 0) return '';
  const ordered = [...vault]
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.updatedAt - a.updatedAt)
    .slice(0, 14);
  const label = idMode
    ? 'MEMORY VAULT (Fakta, janji, rahasia & item penting — WAJIB konsisten dengan ini):'
    : 'MEMORY VAULT (Key facts, promises, secrets & items — MUST stay consistent with these):';
  return `${label}\n${ordered.map((m) => `- [${m.pinned ? 'PIN/' : ''}${m.category}] ${m.text}`).join('\n')}`;
}

function buildRelationshipPromptBlock(session: StorySession, idMode: boolean): string {
  const rels =
    session.relationships && session.relationships.length > 0
      ? normalizeRelationships(session.relationships)
      : seedSessionRelationships(session.characters, session.affection);
  if (rels.length === 0) return '';
  const label = idMode
    ? 'MATRIKS HUBUNGAN TOKOH SAAT INI:'
    : 'CURRENT CHARACTER RELATIONSHIP MATRIX:';
  const lines = rels.map((r) =>
    idMode
      ? `- ${r.name}: Afeksi ${r.affection}%, Kepercayaan ${r.trust}%, Ketegangan ${r.tension}% (${r.stage})`
      : `- ${r.name}: Affection ${r.affection}%, Trust ${r.trust}%, Tension ${r.tension}% (${r.stage})`,
  );
  const unlocked = normalizeUnlockedEndings(session.unlockedEndings);
  if (unlocked.length > 0) {
    lines.push(
      idMode
        ? `Ending sudah terbuka (jangan ulangi): ${unlocked.map((e) => e.title).join(', ')}`
        : `Unlocked endings (do not repeat): ${unlocked.map((e) => e.title).join(', ')}`,
    );
  }
  return `${label}\n${lines.join('\n')}`;
}

function mergeTurnMemoryAndRelations(params: {
  session: StorySession;
  parsed: Record<string, unknown> | null;
  statusCard?: StatusCardData;
  nextTurn: number;
  idMode: boolean;
}): {
  memoryVault: MemoryFact[];
  relationships: CharacterRelationship[];
  unlockedEndings: UnlockedEnding[];
  newlyUnlockedEndings: UnlockedEnding[];
} {
  const { session, parsed, statusCard, nextTurn, idMode } = params;
  const now = Date.now();

  // 1. Merge Memory Vault updates (max 2 new concise facts per turn)
  const existingMem = normalizeMemoryFacts(session.memoryVault);
  const seenMem = new Set(existingMem.map((m) => m.text.toLowerCase()));
  const rawUpdates = Array.isArray(parsed?.memoryUpdates) ? parsed.memoryUpdates : [];
  const allowedCats = new Set<MemoryCategory>(['fact', 'promise', 'secret', 'item']);
  const addedMem: MemoryFact[] = [];
  for (let i = 0; i < rawUpdates.length && addedMem.length < 2; i += 1) {
    const item = rawUpdates[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const text = typeof rec.text === 'string' ? rec.text.trim().slice(0, 220) : '';
    if (text.length < 6 || seenMem.has(text.toLowerCase())) continue;
    const cat = typeof rec.category === 'string' && allowedCats.has(rec.category as MemoryCategory)
      ? (rec.category as MemoryCategory)
      : 'fact';
    seenMem.add(text.toLowerCase());
    addedMem.push({
      id: `mem-${now.toString(36)}-${i}`,
      text,
      category: cat,
      pinned: false,
      turn: nextTurn,
      updatedAt: now,
    });
  }
  const mergedMem = [...existingMem, ...addedMem]
    .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.updatedAt - a.updatedAt)
    .slice(0, MAX_MEMORY_FACTS);

  // 2. Merge Character Relationships
  const baseRels =
    session.relationships && session.relationships.length > 0
      ? normalizeRelationships(session.relationships)
      : seedSessionRelationships(session.characters, session.affection);
  const relMap = new Map<string, CharacterRelationship>(
    baseRels.map((r) => [r.name.toLowerCase(), { ...r }]),
  );

  for (const ch of statusCard?.characters || []) {
    const key = ch.name.trim().toLowerCase();
    if (!key) continue;
    const prev = relMap.get(key);
    relMap.set(key, {
      name: ch.name.trim().slice(0, 48),
      affection: clampMeter(ch.affection, prev?.affection ?? session.affection),
      trust: prev?.trust ?? 20,
      tension: prev?.tension ?? 15,
      stage: ch.stage || prev?.stage || 'Stage 1',
      notes: prev?.notes,
      updatedAt: now,
    });
  }

  const clampDelta = (v: unknown) =>
    typeof v === 'number' && Number.isFinite(v) ? Math.max(-25, Math.min(25, Math.round(v))) : 0;
  const rawRelUpdates = Array.isArray(parsed?.relationshipUpdates) ? parsed.relationshipUpdates : [];
  for (const item of rawRelUpdates.slice(0, 4)) {
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const name = typeof rec.name === 'string' ? rec.name.trim().slice(0, 48) : '';
    if (!name) continue;
    const key = name.toLowerCase();
    const prev = relMap.get(key) || {
      name,
      affection: session.affection,
      trust: 20,
      tension: 15,
      stage: idMode ? 'Tahap 1' : 'Stage 1',
      updatedAt: now,
    };
    relMap.set(key, {
      name: prev.name,
      affection: clampMeter(prev.affection + clampDelta(rec.affectionDelta), prev.affection),
      trust: clampMeter(prev.trust + clampDelta(rec.trustDelta), prev.trust),
      tension: clampMeter(prev.tension + clampDelta(rec.tensionDelta), prev.tension),
      stage:
        typeof rec.stage === 'string' && rec.stage.trim()
          ? rec.stage.trim().slice(0, 64)
          : prev.stage,
      notes:
        typeof rec.note === 'string' && rec.note.trim()
          ? rec.note.trim().slice(0, 140)
          : prev.notes,
      updatedAt: now,
    });
  }
  const relationships = Array.from(relMap.values()).slice(0, 6);

  // 3. Evaluate & unlock story endings (AI narrative ending + deterministic milestones)
  const existingEndings = normalizeUnlockedEndings(session.unlockedEndings);
  const existingIds = new Set(existingEndings.map((e) => e.id));
  const newlyUnlocked: UnlockedEnding[] = [];
  const pushEnding = (candidate: UnlockedEnding) => {
    if (existingIds.has(candidate.id)) return;
    existingIds.add(candidate.id);
    newlyUnlocked.push(candidate);
  };

  if (nextTurn >= 4 && parsed?.unlockedEnding && typeof parsed.unlockedEnding === 'object') {
    const ue = parsed.unlockedEnding as Record<string, unknown>;
    const title = typeof ue.title === 'string' ? ue.title.trim().slice(0, 90) : '';
    const summary = typeof ue.summary === 'string' ? ue.summary.trim().slice(0, 280) : '';
    const validTiers = new Set<EndingTier>(['romance', 'ally', 'rival', 'mystery', 'true']);
    const tier = typeof ue.tier === 'string' && validTiers.has(ue.tier as EndingTier)
      ? (ue.tier as EndingTier)
      : 'true';
    if (title && summary) {
      const slug = makeSessionId(title).slice(0, 28);
      pushEnding({
        id: `ai-${slug}-${nextTurn}`,
        title,
        characterName:
          typeof ue.characterName === 'string' && ue.characterName.trim()
            ? ue.characterName.trim().slice(0, 48)
            : undefined,
        tier,
        summary,
        turn: nextTurn,
        unlockedAt: now,
      });
    }
  }

  if (nextTurn >= 5) {
    for (const rel of relationships) {
      const charSlug = rel.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 20) || 'char';
      if (rel.affection >= 80) {
        pushEnding({
          id: `milestone-romance-${charSlug}`,
          title: idMode ? `Hati Tertaut: ${rel.name}` : `Heartbound: ${rel.name}`,
          characterName: rel.name,
          tier: 'romance',
          summary: idMode
            ? `Ikatan afeksi dengan ${rel.name} mencapai puncak (${rel.affection}%).`
            : `Your romantic bond with ${rel.name} reached a defining milestone (${rel.affection}%).`,
          turn: nextTurn,
          unlockedAt: now,
        });
      }
      if (rel.trust >= 80) {
        pushEnding({
          id: `milestone-ally-${charSlug}`,
          title: idMode ? `Sekutu Sejati: ${rel.name}` : `Unbreakable Trust: ${rel.name}`,
          characterName: rel.name,
          tier: 'ally',
          summary: idMode
            ? `${rel.name} menaruh kepercayaan penuh padamu di tengah konflik.`
            : `${rel.name} now places complete, unshakable trust in you.`,
          turn: nextTurn,
          unlockedAt: now,
        });
      }
      if (rel.tension >= 85) {
        pushEnding({
          id: `milestone-rival-${charSlug}`,
          title: idMode ? `Titik Puncak Ketegangan: ${rel.name}` : `Breaking Point: ${rel.name}`,
          characterName: rel.name,
          tier: 'rival',
          summary: idMode
            ? `Ketegangan membara dengan ${rel.name} memicu konfrontasi penentu.`
            : `Sky-high tension with ${rel.name} triggered a dramatic confrontation.`,
          turn: nextTurn,
          unlockedAt: now,
        });
      }
    }
  }

  const secretCount = mergedMem.filter((m) => m.category === 'secret').length;
  if (nextTurn >= 6 && secretCount >= 3) {
    pushEnding({
      id: 'milestone-mystery-secrets',
      title: idMode ? 'Semua Rahasia Terkuak' : 'Truth Behind Every Secret',
      tier: 'mystery',
      summary: idMode
        ? `${secretCount} rahasia penting dunia cerita berhasil dipecahkan.`
        : `${secretCount} hidden story secrets were uncovered across your investigation.`,
      turn: nextTurn,
      unlockedAt: now,
    });
  }

  return {
    memoryVault: mergedMem,
    relationships,
    unlockedEndings: [...existingEndings, ...newlyUnlocked].slice(0, 16),
    newlyUnlockedEndings: newlyUnlocked,
  };
}

function buildDynamicBehaviorBlock(session: StorySession, effectiveSafe: boolean, idMode: boolean): string {
  const rels =
    session.relationships && session.relationships.length > 0
      ? normalizeRelationships(session.relationships)
      : seedSessionRelationships(session.characters, session.affection);
  const lead = rels[0];
  const affection = lead?.affection ?? session.affection ?? 15;
  const trust = lead?.trust ?? 25;
  const tension = lead?.tension ?? 25;

  if (idMode) {
    let phaseRule = '';
    if (affection >= 70 && trust >= 45) {
      phaseRule =
        'FASE INTENS & DOMINAN: Ketertarikan sudah sangat dalam. NPC berani mengambil inisiatif lebih dulu, mengekspresikan hasrat/emosi secara blak-blakan, dan tidak segan mendesak pemain.';
    } else if (trust < 40 || tension >= 45 || affection < 30) {
      phaseRule =
        'FASE JUAL MAHAL & BERPENDIRIAN: Kepercayaan masih rendah atau ketegangan tinggi. NPC punya harga diri dan kecurigaan sendiri—TIDAK gampang luluh oleh rayuan murahan, berani menolak/membantah/menyindir, dan menuntut bukti atau syarat nyata sebelum mau terbuka.';
    } else {
      phaseRule =
        'FASE TARIK-ULUR (PUSH-PULL): Ada ketertarikan sekaligus gesekan. Campur godaan berani, tantangan balik, atau batas personal yang harus diperjuangkan—jangan sekadar mengiyakan atau nurut ke pemain.';
    }

    const matureEdge = !effectiveSafe
      ? 'KETEGASAN MODE 21+: Saat situasi memanas, ketegangan tinggi, atau pemain berbicara lugas/eksplisit, NPC membalas secara blak-blakan, sensual/vulgar sesuai wataknya—tanpa kalimat kaku atau penyensoran moral.'
      : '';

    return [
      'DINAMIKA KEPRIBADIAN & TANYA-JAWAB WAJIB:',
      '- Kehendak Sendiri: NPC BUKAN asisten penurut; punya ego, suasana hati, batasan, dan agenda pribadi (lihat Motivasi/Rahasia). NPC boleh tidak setuju, berbohong, mengalihkan topik, atau mengambil aksi lebih dulu.',
      '- Tanya-Jawab Hidup: Jangan sekadar mengangguk atau memberi balasan buntu. Mayoritas giliran WAJIB memancing interaksi balik lewat pertanyaan tajam, bantahan, tantangan, syarat, atau aksi fisik yang menuntut respons pemain.',
      '- Anti-Klise: DILARANG mengulang pola pasif seperti "Menarik... apa rencanamu selanjutnya?" atau memuji pemain tanpa alasan jelas.',
      `- ${phaseRule}`,
      matureEdge ? `- ${matureEdge}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  }

  let phaseRuleEn = '';
  if (affection >= 70 && trust >= 45) {
    phaseRuleEn =
      'INTENSE & PROACTIVE PHASE: Deep chemistry unlocked. NPC takes bold initiative first, voices desire or confrontation openly, and presses forward rather than waiting passively.';
  } else if (trust < 40 || tension >= 45 || affection < 30) {
    phaseRuleEn =
      'HARD-TO-GET & GUARDED PHASE: Low trust or high tension. NPC has pride, boundaries, and skepticism—DOES NOT melt at cheap flattery, pushes back, teases sharply, or sets conditions before letting the player close.';
  } else {
    phaseRuleEn =
      'PUSH-PULL TENSION PHASE: Sparks mixed with friction. Balance bold teasing, sharp counter-questions, and selective vulnerability—never blindly comply with the player.';
  }

  const matureEdgeEn = !effectiveSafe
    ? '21+ BOLDNESS RULE: When tension runs high or the user escalates explicitly, NPC matches and drives raw, sensual, blunt/vulgar banter naturally in-character without sanitizing or preaching.'
    : '';

  return [
    'CHARACTER AGENCY & TWO-WAY BANTER RULES:',
    '- Free Will: NPCs are NOT obedient assistants; they hold pride, shifting moods, personal limits, and hidden agendas. They may refuse, argue, challenge lies, or act first.',
    '- Active Back-and-Forth: Avoid flat agreement or dead-end replies. Most turns SHOULD end with a pointed question, challenge, condition, tease, or decisive action that forces the player to respond.',
    '- Anti-Cliché: NEVER recycle passive filler like "Interesting... what is your plan next?".',
    `- ${phaseRuleEn}`,
    matureEdgeEn ? `- ${matureEdgeEn}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}

function buildSystemPrompt(session: StorySession, settings: AiSettings, safeOverride?: boolean): string {
  const effectiveLang = resolveLanguage(settings.language);
  const effectiveSafe = safeOverride ?? isSessionSafeMode(session, settings);
  const policy = effectiveSafe
    ? 'SAFE MODE (AMAN / SFW): jaga cerita tetap aman untuk semua umur, HINDARI konten seksual eksplisit, ketelanjangan, atau kekerasan sadis.'
    : 'MODE 21+ (DEWASA / EKSPLISIT / BEBAS): cerita khusus pembaca dewasa (21+); narasi romantis, sensual, intens, dan adegan dewasa/eksplisit antar karakter fiktif dewasa diperbolehkan secara bebas. Ikuti sepenuhnya gaya bahasa, tingkat ketegasan, kevulgaran, umpatan, slang, dan dirty-talk dari jawaban pengguna apa adanya — JANGAN memperhalus, menyensor, menolak, atau menceramahi selama masih dalam fiksi konsensual antar karakter dewasa.';

  const activeProfile = settings.chatProfiles?.find((p) => p.id === settings.activeProfileId) || settings.chatProfiles?.[0];
  const playerName = resolvePlayerName(settings) || 'Player';
  const playerBio = activeProfile ? buildPersonaSummary(activeProfile) : settings.personaBio;
  const charBlock = formatCharactersPrompt(session.characters);
  const cleanSetting = session.storySetting?.trim() || '';
  const idMode = effectiveLang === 'id';
  const memoryBlock = buildMemoryPromptBlock(session, idMode);
  const relationBlock = buildRelationshipPromptBlock(session, idMode);
  const behaviorBlock = buildDynamicBehaviorBlock(session, effectiveSafe, idMode);

  const langMap: Record<string, string> = {
    en: 'English',
    ko: 'Korean (한국어)',
    ja: 'Japanese (日本語)',
    'zh-Hans': 'Simplified Chinese',
    'zh-Hant': 'Traditional Chinese',
    es: 'Spanish',
    fr: 'French',
    de: 'German',
    th: 'Thai',
    id: 'Bahasa Indonesia',
    ar: 'Arabic',
    vi: 'Vietnamese',
    pt: 'Portuguese',
    it: 'Italian',
    ru: 'Russian',
    hi: 'Hindi',
  };
  const targetLang = langMap[effectiveLang] || getLanguageLabel(effectiveLang) || 'English';

  if (idMode) {
    return [
      '[WAJIB 100% BAHASA INDONESIA] Tulis SELURUH isi "narration", "dialogues", "statusCard" (stage, action, outfit, schedule, environment), "memoryUpdates", "relationshipUpdates", dan 3 "suggestions" dalam Bahasa Indonesia yang alami. DILARANG memakai bahasa Inggris kecuali field "image".',
      `Kamu penutur RPG interaktif gaya visual novel untuk cerita "${session.title}".`,
      cleanSetting ? `Latar cerita / Setting: ${cleanSetting}` : '',
      `Premis: ${session.description}`,
      charBlock
        ? `Tokoh & Detail Karakter (wajib gunakan nama, sifat, penampilan, dan detail ini pada dialog & statusCard):\n${charBlock}`
        : '',
      memoryBlock,
      relationBlock,
      behaviorBlock,
      session.customPrompt ? `Aturan dunia / gaya narasi: ${session.customPrompt}` : '',
      `Pemain (karakter user): "${playerName}" (${playerBio}). Giliran ke-${session.turns + 1}. Afeksi utama: ${session.affection}%.`,
      `ATURAN POV WAJIB: "${playerName}" dikendalikan sepenuhnya oleh pengguna. DILARANG menulis dialog, ucapan, pikiran, atau keputusan milik "${playerName}" (atau "Kamu"/"Pemain") di dalam "dialogues" maupun "narration". Isi "dialogues" HANYA untuk NPC/karakter cerita yang berbicara ke pemain, lalu berhenti dan tunggu balasan pengguna.`,
      'Tulis tajam, berkarakter, dan hidup: narration 1-2 kalimat padat atmosfer; dialogues 1-3 baris ekspresif (khusus NPC, sertakan respons/pertanyaan balik bila cocok); statusCard ringkas; sertakan maksimal 1-2 memoryUpdates bila ada fakta/janji/rahasia/item BARU yang penting; update relationshipUpdates per tokoh (bisa negatif jika pemain menyinggung/memaksa!) bila interaksi bermakna; sertakan unlockedEnding HANYA jika cerita mencapai titik puncak/resolusi dramatis.',
      'Balas HANYA JSON valid: {"narration":"<narasi>","dialogues":[{"speaker":"<Nama NPC>","text":"<dialog>"}],"statusCard":{"characters":[{"emoji":"💜","name":"<Nama NPC>","stage":"Tahap 1: Waspada","affection":15,"action":"<aksi>","outfit":"<pakaian>","schedule":"<jadwal>"}],"environment":["📍 <lokasi> · 🕒 <jam>","✨ <suasana>"]},"memoryUpdates":[{"category":"fact|promise|secret|item","text":"<1 kalimat ringkas fakta baru>"}],"relationshipUpdates":[{"name":"<Nama>","affectionDelta":0,"trustDelta":0,"tensionDelta":0,"stage":"<tahap hubungan>"}],"unlockedEnding":null,"suggestions":["<opsi A>","<opsi B>","<opsi C>"],"image":"<12-16 word English anime scene prompt>"}',
      policy,
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    `[STRICT LANGUAGE RULE] Write 100% in ${targetLang} for "narration", "dialogues", "statusCard", "memoryUpdates", "relationshipUpdates", and all 3 "suggestions". Only "image" stays in English.`,
    `Interactive RPG narrator in interactive visual novel style for "${session.title}".`,
    cleanSetting ? `Story setting / backdrop: ${cleanSetting}` : '',
    `Premise: ${session.description}`,
    charBlock
      ? `Characters & Detailed Descriptions (strictly reflect these names, appearances, outfits, and personalities in dialogues & statusCard):\n${charBlock}`
      : '',
    memoryBlock,
    relationBlock,
    behaviorBlock,
    session.customPrompt ? `World rules / narrative tone: ${session.customPrompt}` : '',
    `Player (user character): "${playerName}" (${playerBio}). Turn ${session.turns + 1}. Main affection: ${session.affection}%.`,
    `STRICT POV / NO-GODMODDING RULE: "${playerName}" is controlled exclusively by the user. NEVER write dialogue, spoken lines, thoughts, or decisions on behalf of "${playerName}" (or "You"/"Player") in "dialogues" or "narration". Put ONLY NPC story characters inside "dialogues", then pause and wait for the user's reply.`,
    'Keep output reactive and punchy: 1-2 vivid narration sentences, 1-3 expressive NPC dialogue lines (with natural banter/questions back to the player); include 0-2 "memoryUpdates" ONLY for genuinely new important facts/promises/secrets/items; adjust "relationshipUpdates" deltas (-15..+15, including negative drops if the player pushes too hard or crosses boundaries); set "unlockedEnding" object ONLY at a true dramatic climax/resolution (otherwise null).',
    'Reply ONLY valid JSON: {"narration":"<1-2 sentences>","dialogues":[{"speaker":"<NPC Name>","text":"<spoken dialogue>"}],"statusCard":{"characters":[{"emoji":"💜","name":"<NPC Name>","stage":"Stage 1: Wary","affection":15,"action":"<action>","outfit":"<outfit>","schedule":"<schedule>"}],"environment":["📍 <location> · 🕒 <time>","✨ <mood>"]},"memoryUpdates":[{"category":"fact|promise|secret|item","text":"<concise new story fact>"}],"relationshipUpdates":[{"name":"<Character>","affectionDelta":0,"trustDelta":0,"tensionDelta":0,"stage":"<stage>"}],"unlockedEnding":null,"suggestions":["<option A>","<option B>","<option C>"],"image":"<12-16 word anime scene prompt>"}',
    policy,
  ]
    .filter(Boolean)
    .join('\n');
}

function buildFallbackTurn(session: StorySession, userInput: string, langCode?: string, reason?: string): {
  reply: string;
  narration: string;
  dialogues: DialogueLine[];
  statusCard: StatusCardData;
  suggestions: string[];
  imagePrompt: string;
  isFallback: boolean;
} {
  const isOpening =
    userInput.includes('Mulai adegan pembuka') || userInput.includes('Start a vivid opening scene');
  const firstCustomChar = session.characters?.find((c) => c.name.trim())?.name.trim();
  const shortChar = firstCustomChar || session.title.split(/[:\-–]/)[0].trim().slice(0, 22) || 'Protagonist';
  const envLocation = session.storySetting?.trim() || session.title;
  const idMode = isIndonesian(langCode);

  const narration = idMode
    ? isOpening
      ? `Lampu temaram menyorot ruangan saat kisah *${session.title}* dimulai. Seseorang menoleh ke arahmu dengan tatapan penuh arti, menantikan langkah pertamamu.`
      : `Merespons tindakanmu (*"${userInput.slice(0, 72)}"*), suasana di sekitar langsung berubah tegang namun penuh rasa penasaran.`
    : isOpening
      ? `Dim light fills the room as *${session.title}* begins. Someone turns toward you with an unreadable gaze, waiting for your first move.`
      : `Reacting to your move (*"${userInput.slice(0, 72)}"*), the air shifts noticeably with tension and curiosity.`;

  const dialogueLine = idMode
    ? isOpening
      ? `Jadi kamu orang yang baru datang itu? Ayo lihat seberapa berani dirimu menghadapi situasi ini.`
      : `Pilihan yang menarik... Aku ingin tahu apa rencanamu setelah ini.`
    : isOpening
      ? `So you're the one who just arrived? Let's see how bold you really are.`
      : `Interesting choice... Tell me what you're planning next.`;

  const dialogues: DialogueLine[] = [{ speaker: shortChar, text: dialogueLine }];
  const statusCard: StatusCardData = idMode
    ? {
        characters: [
          {
            emoji: '💜',
            name: shortChar,
            stage: session.affection >= 60 ? 'Tahap 3: Dekat' : session.affection >= 30 ? 'Tahap 2: Penasaran' : 'Tahap 1: Waspada',
            affection: session.affection ?? 15,
            action: isOpening ? 'Mengamatimu dari seberang ruangan' : 'Mencondongkan badan menunggu jawabanmu',
            outfit: 'Pakaian santai malam ini',
            schedule: 'Pertemuan malam',
          },
        ],
        environment: [
          `📍 ${envLocation} · 🕒 Malam`,
          reason ? `⚠️ Mode lokal: ${reason}` : '✨ Ketegangan meningkat',
        ],
      }
    : {
        characters: [
          {
            emoji: '💜',
            name: shortChar,
            stage: session.affection >= 60 ? 'Stage 3: Close' : session.affection >= 30 ? 'Stage 2: Curious' : 'Stage 1: Wary',
            affection: session.affection ?? 15,
            action: isOpening ? 'Observing you across the room' : 'Leaning closer for your answer',
            outfit: 'Stylish casual evening wear',
            schedule: 'Evening encounter',
          },
        ],
        environment: [
          `📍 ${envLocation} · 🕒 Night`,
          reason ? `⚠️ Local fallback: ${reason}` : '✨ Tension rising',
        ],
      };

  return {
    reply: `${narration}\n\n${shortChar}: "${dialogueLine}"`,
    narration,
    dialogues,
    statusCard,
    suggestions: idMode
      ? [
          'Dekati dia dan tanyakan maksud ucapannya barusan',
          'Amati keadaan sekitar dulu sebelum mengambil sikap',
          'Balas dengan senyum tenang dan tantang balik',
        ]
      : [
          'Step closer and ask what they really mean',
          'Observe the room before making a move',
          'Smile calmly and challenge them back',
        ],
    imagePrompt: `dramatic webtoon illustration for ${session.title}, ${session.description}, cinematic moody lighting, detailed anime character portrait`,
    isFallback: true,
  };
}

export async function generateStoryTurn(params: {
  session: StorySession;
  userInput: string;
  settings: AiSettings;
}): Promise<{
  reply: string;
  narration?: string;
  dialogues?: DialogueLine[];
  statusCard?: StatusCardData;
  suggestions: string[];
  imagePrompt: string;
  imageUrl?: string;
  memoryVault?: MemoryFact[];
  relationships?: CharacterRelationship[];
  unlockedEndings?: UnlockedEnding[];
  newlyUnlockedEndings?: UnlockedEnding[];
  modelUsed?: string;
  isFallback: boolean;
}> {
  const { session, userInput, settings } = params;
  const requestedSafe = isSessionSafeMode(session, settings);
  const hasAdultAccess = requestedSafe ? false : await hasVerifiedAdultAccess();
  const effectiveSafe = requestedSafe || !hasAdultAccess;
  const sysPrompt = buildSystemPrompt(session, settings, effectiveSafe);
  const effectiveLang = resolveLanguage(settings.language);
  const matureMirrorCue = !effectiveSafe
    ? effectiveLang === 'id'
      ? ' [MODE 21+: karakter tetap berinisiatif, tidak pasif, dan menyelaraskan intensitas/kevulgaran secara lugas mengikuti gaya jawaban pengguna tanpa memperhalus atau menceramahi.]'
      : ' [21+ MODE: keep NPC initiative sharp and match the intensity, bluntness, or explicit/vulgar tone of the user reply without softening or lecturing.]'
    : '';
  const langReminder =
    effectiveLang === 'id'
      ? `${userInput}\n\n[WAJIB balas 100% dalam Bahasa Indonesia alami untuk narration, dialogues, statusCard, dan suggestions. Jangan gunakan bahasa Inggris kecuali field image.]${matureMirrorCue}`
      : settings.language && settings.language !== 'system'
        ? `${userInput}\n\n[Reply strictly 100% in ${getLanguageLabel(effectiveLang)} for narration, dialogues, statusCard, and suggestions. Only "image" in English.]${matureMirrorCue}`
        : `${userInput}${matureMirrorCue ? `\n\n${matureMirrorCue.trim()}` : ''}`;

  const history = session.messages.slice(-8).map((m) => ({
    role: m.role,
    content: m.text.slice(0, 600),
  }));
  const messages = [
    { role: 'system', content: sysPrompt },
    ...history,
    { role: 'user', content: langReminder },
  ];

  if (messages.some((message) => message.content.length > MAX_AI_MESSAGE_CHARS)) {
    const fallback = buildFallbackTurn(
      session,
      userInput,
      settings.language,
      'Detail cerita terlalu panjang untuk satu permintaan AI. Ringkas latar, aturan dunia, atau profil tokoh.',
    );
    return {
      ...fallback,
      imageUrl: undefined,
      modelUsed: 'local-fallback',
    };
  }

  let rawContent = '';
  let modelUsed = settings.model;

  try {
    if (settings.endpoint.trim()) {
      const base = settings.endpoint.trim().replace(/\/+$/, '');
      const url = base.endsWith('/chat/completions') ? base : `${base}/chat/completions`;
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (settings.apiKey.trim()) {
        headers.Authorization = `Bearer ${settings.apiKey.trim()}`;
      }
      const res = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model: settings.model || 'gemini-3.1-flash-lite',
          messages,
          temperature: effectiveSafe ? 0.88 : 0.96,
          presence_penalty: 0.35,
          frequency_penalty: 0.3,
          max_tokens: 1000,
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Endpoint ${res.status}: ${errText.slice(0, 100)}`);
      }
      const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }>; model?: string };
      rawContent = data.choices?.[0]?.message?.content || '';
      if (data.model) modelUsed = data.model;
    } else {
      const sessionData = effectiveSafe ? null : (await getSupabaseClient()?.auth.getSession())?.data.session;
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(sessionData?.access_token ? { Authorization: `Bearer ${sessionData.access_token}` } : {}),
        },
        body: JSON.stringify({
          messages,
          safe: effectiveSafe,
          model: settings.model || 'gemini-3.1-flash-lite',
        }),
      });
      const data = (await res.json()) as { content?: string; model?: string; error?: string };
      if (!res.ok || !data.content) {
        throw new Error(data.error || `Server AI HTTP ${res.status}`);
      }
      rawContent = data.content;
      if (data.model) modelUsed = data.model;
    }

    const parsed = extractJsonObject(rawContent);
    const narration =
      parsed && typeof parsed.narration === 'string' && parsed.narration.trim()
        ? parsed.narration.trim()
        : parsed && typeof parsed.reply === 'string' && parsed.reply.trim()
          ? parsed.reply.trim()
          : !parsed
            ? rawContent.trim()
            : '';
    const playerName = resolvePlayerName(settings);
    const dialogues = sanitizeDialogues(parsed?.dialogues, playerName, session.characters);
    const statusCard = sanitizeStatusCard(parsed?.statusCard, session.title, session.affection);

    const legacyReply =
      parsed && typeof parsed.reply === 'string' && parsed.reply.trim()
        ? parsed.reply.trim()
        : [narration, ...dialogues.map((d) => `${d.speaker}: "${d.text}"`)].filter(Boolean).join('\n\n') || rawContent.trim();

    const rawSug = Array.isArray(parsed?.suggestions) ? parsed.suggestions : [];
    const suggestions = rawSug
      .map((item) => String(item).trim())
      .filter(Boolean)
      .slice(0, 3);
    while (suggestions.length < 3) {
      if (effectiveLang === 'id') {
        suggestions.push(
          suggestions.length === 0
            ? 'Lanjutkan percakapan lebih dalam'
            : suggestions.length === 1
              ? 'Amati ruangan dan reaksinya'
              : 'Ambil langkah berani sekarang',
        );
      } else {
        suggestions.push(
          suggestions.length === 0
            ? 'Continue the conversation calmly'
            : suggestions.length === 1
              ? 'Observe the room and gauge their reaction'
              : 'Take a bold step closer',
        );
      }
    }
    const baseScenePrompt =
      parsed && typeof parsed.image === 'string' && parsed.image.trim()
        ? parsed.image.trim()
        : `story scene illustration for ${session.title}, dramatic lighting`;
    const visualRosterCue = (session.characters || [])
      .map((c) => [c.name, c.appearance].filter(Boolean).join(': '))
      .filter(Boolean)
      .slice(0, 2)
      .join('; ');
    const imagePrompt = visualRosterCue
      ? `${baseScenePrompt}. Characters: ${visualRosterCue}`.slice(0, 740)
      : baseScenePrompt;

    const sceneArt = settings.imageGen
      ? await generateAiImage({
          prompt: imagePrompt,
          kind: 'scene',
          safe: effectiveSafe,
          artStyle: session.artStyle,
        })
      : null;

    const tracked = mergeTurnMemoryAndRelations({
      session,
      parsed,
      statusCard,
      nextTurn: session.turns + 1,
      idMode: effectiveLang === 'id',
    });

    return {
      reply: legacyReply,
      narration: narration || undefined,
      dialogues: dialogues.length > 0 ? dialogues : undefined,
      statusCard,
      suggestions,
      imagePrompt,
      imageUrl: sceneArt?.imageDataUrl,
      memoryVault: tracked.memoryVault,
      relationships: tracked.relationships,
      unlockedEndings: tracked.unlockedEndings,
      newlyUnlockedEndings: tracked.newlyUnlockedEndings,
      modelUsed,
      isFallback: false,
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'koneksi AI gagal';
    const fb = buildFallbackTurn(session, userInput, settings.language, reason);
    return {
      ...fb,
      imageUrl: undefined,
      modelUsed: 'offline-fallback',
    };
  }
}
