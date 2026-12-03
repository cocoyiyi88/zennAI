import { useSyncExternalStore } from 'react';
import { isIndonesian, resolveLanguage } from './i18n';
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

export type StoryCharacterSpec = {
  name: string;
  role?: string;
  details: string;
};

export type StoryContentMode = 'safe' | 'mature21';

export type StorySession = {
  id: string;
  ownerId?: string;
  title: string;
  description: string;
  coverImage: string;
  storySetting?: string;
  characters?: StoryCharacterSpec[];
  customPrompt?: string;
  contentMode?: StoryContentMode;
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

const SETTINGS_KEY = 'zenn_ai_settings_v2';
const SESSIONS_KEY = 'zenn_bagel_sessions_v2';
const MAX_AI_MESSAGE_CHARS = 12000;
export const SESSIONS_EVENT = 'zenn-sessions-updated';
export const SETTINGS_EVENT = 'zenn-settings-updated';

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

async function compressImageDataUrl(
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
}): Promise<{ imageDataUrl: string; modelUsed: string } | null> {
  if (typeof window === 'undefined') return null;
  const prompt = params.prompt.trim().slice(0, 780);
  if (!prompt) return null;

  const kind = params.kind === 'scene' ? 'scene' : 'cover';
  const requestedSafe = params.safe !== false;
  const hasAdult = requestedSafe ? false : await hasVerifiedAdultAccess();
  const effectiveSafe = requestedSafe || !hasAdult;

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

export function loadAiSettings(): AiSettings {
  if (typeof window === 'undefined') return DEFAULT_AI_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_AI_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AiSettings>;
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
  } catch {
    return DEFAULT_AI_SETTINGS;
  }
}

const EMPTY_SESSIONS: StorySession[] = [];
let cachedSettingsRaw: string | null = null;
let cachedSettingsVal: AiSettings = DEFAULT_AI_SETTINGS;
let cachedSessionsRaw: string | null = null;
let cachedSessionsVal: StorySession[] = EMPTY_SESSIONS;

function subscribeSettingsStore(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onChange = () => callback();
  window.addEventListener(SETTINGS_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(SETTINGS_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

function getSettingsSnapshot(): AiSettings {
  if (typeof window === 'undefined') return DEFAULT_AI_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw === cachedSettingsRaw) return cachedSettingsVal;
    cachedSettingsRaw = raw;
    cachedSettingsVal = loadAiSettings();
    return cachedSettingsVal;
  } catch {
    return DEFAULT_AI_SETTINGS;
  }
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
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(SESSIONS_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

function getSessionsSnapshot(): StorySession[] {
  if (typeof window === 'undefined') return EMPTY_SESSIONS;
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (raw === cachedSessionsRaw) return cachedSessionsVal;
    cachedSessionsRaw = raw;
    cachedSessionsVal = loadSessions();
    return cachedSessionsVal;
  } catch {
    return EMPTY_SESSIONS;
  }
}

export function useStorySessions(): StorySession[] {
  return useSyncExternalStore(
    subscribeSessionsStore,
    getSessionsSnapshot,
    () => EMPTY_SESSIONS,
  );
}

export function saveAiSettingsLocalOnly(settings: AiSettings, preserveTimestamp = false): AiSettings {
  const stamped: AiSettings = {
    ...settings,
    updatedAt: preserveTimestamp ? (settings.updatedAt || 0) : Date.now(),
  };
  if (typeof window !== 'undefined') {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(stamped));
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
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as StorySession[]).map((session) => ({
      ...session,
      coverImage: localizeStoryAsset(session.coverImage || ''),
      messages: Array.isArray(session.messages)
        ? session.messages.map((message) => ({
            ...message,
            imageUrl: message.imageUrl ? localizeStoryAsset(message.imageUrl) : undefined,
          }))
        : [],
    }));
  } catch {
    return [];
  }
}

export function saveSessionsLocalOnly(sessions: StorySession[]): void {
  if (typeof window === 'undefined') return;
  const sorted = [...sessions].sort((a, b) => b.updatedAt - a.updatedAt);
  localStorage.setItem(SESSIONS_KEY, JSON.stringify(sorted));
  window.dispatchEvent(new CustomEvent(SESSIONS_EVENT));
}

export function saveSessions(sessions: StorySession[]): void {
  saveSessionsLocalOnly(sessions);
}

export function upsertSession(session: StorySession): StorySession[] {
  const list = loadSessions().filter((item) => item.id !== session.id);
  const next = [session, ...list];
  saveSessionsLocalOnly(next);
  void import('./cloudSync')
    .then((m) => m.pushSessionToCloud(session))
    .catch(() => {});
  return next;
}

export function deleteSession(id: string): StorySession[] {
  const next = loadSessions().filter((item) => item.id !== id);
  saveSessionsLocalOnly(next);
  void import('./cloudSync')
    .then((m) => m.deleteSessionFromCloud(id))
    .catch(() => {});
  return next;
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

export function parseLegacyMessage(msg: ChatMessage): { narration: string; dialogues: DialogueLine[] } {
  if (msg.narration !== undefined || (Array.isArray(msg.dialogues) && msg.dialogues.length > 0)) {
    return {
      narration: (msg.narration || '').trim(),
      dialogues: Array.isArray(msg.dialogues) ? msg.dialogues : [],
    };
  }
  const lines = (msg.text || '').split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const narrationParts: string[] = [];
  const dialogues: DialogueLine[] = [];
  for (const line of lines) {
    const m = line.match(/^([A-Za-zÀ-ÿ0-9 _.'-]{2,28}):\s*[“"]?(.+?)[”"]?$/);
    if (m) {
      dialogues.push({ speaker: m[1].trim(), text: m[2].trim() });
    } else {
      narrationParts.push(line);
    }
  }
  return {
    narration: narrationParts.join('\n\n'),
    dialogues,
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

function sanitizeDialogues(rawDialogues: unknown): DialogueLine[] {
  if (!Array.isArray(rawDialogues)) return [];
  return rawDialogues
    .filter((d): d is Record<string, unknown> => Boolean(d && typeof d === 'object'))
    .map((d) => ({
      speaker: typeof d.speaker === 'string' ? d.speaker.trim() : 'Character',
      text: typeof d.text === 'string' ? d.text.replace(/^[“"]|[”"]$/g, '').trim() : '',
    }))
    .filter((d) => d.speaker && d.text)
    .slice(0, 3);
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
    .map((c) => ({
      name: (c.name || '').trim(),
      role: (c.role || '').trim(),
      details: (c.details || '').trim(),
    }))
    .filter((c) => c.name || c.details);
  if (valid.length === 0) return '';
  return valid
    .map((c, idx) => {
      const label = c.name || `Tokoh ${idx + 1}`;
      const rolePart = c.role ? ` (${c.role})` : '';
      const detailPart = c.details ? `: ${c.details}` : '';
      return `- ${label}${rolePart}${detailPart}`;
    })
    .join('\n');
}

function buildSystemPrompt(session: StorySession, settings: AiSettings, safeOverride?: boolean): string {
  const effectiveLang = resolveLanguage(settings.language);
  const effectiveSafe = safeOverride ?? isSessionSafeMode(session, settings);
  const policy = effectiveSafe
    ? 'SAFE MODE (AMAN / SFW): jaga cerita tetap aman untuk semua umur, HINDARI konten seksual eksplisit, ketelanjangan, atau kekerasan sadis.'
    : 'MODE 21+ (DEWASA / EKSPLISIT): cerita khusus pembaca dewasa (21+); narasi romantis, sensual, intens, dan adegan dewasa/eksplisit antar karakter fiktif dewasa diperbolehkan secara bebas sesuai arahan pemain.';

  const activeProfile = settings.chatProfiles?.find((p) => p.id === settings.activeProfileId) || settings.chatProfiles?.[0];
  const playerName = activeProfile?.name || settings.personaName;
  const playerBio = activeProfile ? buildPersonaSummary(activeProfile) : settings.personaBio;
  const charBlock = formatCharactersPrompt(session.characters);
  const cleanSetting = session.storySetting?.trim() || '';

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

  if (effectiveLang === 'id') {
    return [
      '[WAJIB 100% BAHASA INDONESIA] Tulis SELURUH isi "narration", "dialogues", "statusCard" (stage, action, outfit, schedule, environment), dan 3 "suggestions" dalam Bahasa Indonesia yang alami dan ekspresif. DILARANG memakai bahasa Inggris pada narasi, dialog, maupun status meskipun judul cerita, premis, atau riwayat pesan sebelumnya berbahasa Inggris! HANYA field "image" yang ditulis dalam bahasa Inggris.',
      `Kamu penutur RPG interaktif gaya BagelChat untuk cerita "${session.title}".`,
      cleanSetting ? `Latar cerita / Setting: ${cleanSetting}` : '',
      `Premis: ${session.description}`,
      charBlock
        ? `Tokoh & Detail Karakter (wajib gunakan nama, sifat, penampilan, dan detail ini pada dialog & statusCard):\n${charBlock}`
        : '',
      session.customPrompt ? `Aturan dunia / gaya narasi: ${session.customPrompt}` : '',
      `Pemain: "${playerName}" (${playerBio}). Afeksi saat ini: ${session.affection}%.`,
      'Tulis ringkas namun hidup: narration 1-2 kalimat; dialogues 1-2 baris pendek; statusCard ringkas (2-6 kata per field dalam Bahasa Indonesia); 3 suggestions singkat dalam Bahasa Indonesia; image prompt 12-16 kata anime/webtoon (Inggris).',
      'Balas HANYA JSON valid: {"narration":"<narasi 1-2 kalimat Bahasa Indonesia>","dialogues":[{"speaker":"<Nama>","text":"<dialog Bahasa Indonesia tanpa kutip>"}],"statusCard":{"characters":[{"emoji":"💜","name":"<Nama>","stage":"Tahap 1: Waspada","affection":15,"action":"<aksi Bahasa Indonesia>","outfit":"<pakaian Bahasa Indonesia>","schedule":"<jadwal Bahasa Indonesia>"}],"environment":["📍 <lokasi> · 🕒 <jam>","✨ <suasana>"]},"suggestions":["<opsi A Indonesia>","<opsi B Indonesia>","<opsi C Indonesia>"],"image":"<12-16 word English anime scene prompt>"}',
      policy,
    ]
      .filter(Boolean)
      .join('\n');
  }

  return [
    `[STRICT LANGUAGE RULE] Write 100% in ${targetLang} for "narration", "dialogues", "statusCard", and all 3 "suggestions", regardless of story title, premise, or prior message history. Only the "image" field must stay in English.`,
    `Interactive RPG narrator in BagelChat style for "${session.title}".`,
    cleanSetting ? `Story setting / backdrop: ${cleanSetting}` : '',
    `Premise: ${session.description}`,
    charBlock
      ? `Characters & Detailed Descriptions (strictly reflect these names, appearances, outfits, and personalities in dialogues & statusCard):\n${charBlock}`
      : '',
    session.customPrompt ? `World rules / narrative tone: ${session.customPrompt}` : '',
    `Player: "${playerName}" (${playerBio}). Current affection: ${session.affection}%.`,
    'Keep output concise and vivid: narration 1-2 sentences; dialogues 1-2 short lines; statusCard 2-6 words per field; 3 short suggestions; image prompt 12-16 words English anime/webtoon style.',
    'Reply ONLY valid JSON: {"narration":"<1-2 sentence narration>","dialogues":[{"speaker":"<Name>","text":"<spoken dialogue without quotes>"}],"statusCard":{"characters":[{"emoji":"💜","name":"<Name>","stage":"Stage 1: Wary","affection":15,"action":"<action>","outfit":"<outfit>","schedule":"<schedule>"}],"environment":["📍 <location> · 🕒 <time>","✨ <mood>"]},"suggestions":["<option A>","<option B>","<option C>"],"image":"<12-16 word anime scene prompt>"}',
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
  modelUsed?: string;
  isFallback: boolean;
}> {
  const { session, userInput, settings } = params;
  const requestedSafe = isSessionSafeMode(session, settings);
  const hasAdultAccess = requestedSafe ? false : await hasVerifiedAdultAccess();
  const effectiveSafe = requestedSafe || !hasAdultAccess;
  const sysPrompt = buildSystemPrompt(session, settings, effectiveSafe);
  const effectiveLang = resolveLanguage(settings.language);
  const langReminder =
    effectiveLang === 'id'
      ? `${userInput}\n\n[WAJIB balas 100% dalam Bahasa Indonesia alami untuk narration, dialogues, statusCard, dan suggestions. Jangan gunakan bahasa Inggris kecuali field image.]`
      : settings.language && settings.language !== 'system'
        ? `${userInput}\n\n[Reply strictly 100% in ${getLanguageLabel(effectiveLang)} for narration, dialogues, statusCard, and suggestions. Only "image" in English.]`
        : userInput;

  const history = session.messages.slice(-6).map((m) => ({
    role: m.role,
    content: m.text.slice(0, 450),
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
          temperature: 0.85,
          max_tokens: 900,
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
    const dialogues = sanitizeDialogues(parsed?.dialogues);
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
    const imagePrompt =
      parsed && typeof parsed.image === 'string' && parsed.image.trim()
        ? parsed.image.trim()
        : `webtoon scene illustration for ${session.title}, dramatic lighting`;

    const sceneArt = settings.imageGen
      ? await generateAiImage({ prompt: imagePrompt, kind: 'scene', safe: effectiveSafe })
      : null;

    return {
      reply: legacyReply,
      narration: narration || undefined,
      dialogues: dialogues.length > 0 ? dialogues : undefined,
      statusCard,
      suggestions,
      imagePrompt,
      imageUrl: sceneArt?.imageDataUrl,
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
