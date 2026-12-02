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

export type StorySession = {
  id: string;
  title: string;
  description: string;
  coverImage: string;
  customPrompt?: string;
  messages: ChatMessage[];
  turns: number;
  affection: number;
  favorite?: boolean;
  updatedAt: number;
};

const SETTINGS_KEY = 'zenn_ai_settings_v2';
const SESSIONS_KEY = 'zenn_bagel_sessions_v2';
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
  model: 'gemini-3-flash-preview',
  safeMode: true,
  imageGen: true,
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

export function pollinationsImageUrl(prompt: string, width = 768, height = 512, seed?: number): string {
  const s = seed ?? Math.floor(Math.random() * 900000) + 100000;
  const cleanPrompt = (prompt || 'cinematic dark anime webtoon scene, moody lighting').trim().slice(0, 280);
  return `https://image.pollinations.ai/prompt/${encodeURIComponent(cleanPrompt)}?width=${width}&height=${height}&seed=${s}&nologo=true&model=flux`;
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
    return Array.isArray(parsed) ? (parsed as StorySession[]) : [];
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

function buildSystemPrompt(session: StorySession, settings: AiSettings): string {
  const policy = settings.safeMode
    ? 'SAFE MODE: jaga cerita aman untuk semua umur, hindari konten seksual eksplisit atau kekerasan ekstrem.'
    : 'MODE 21+: narasi romantis/dewasa diperbolehkan secara elegan sesuai arah pemain.';

  const activeProfile = settings.chatProfiles?.find((p) => p.id === settings.activeProfileId) || settings.chatProfiles?.[0];
  const playerName = activeProfile?.name || settings.personaName;
  const playerBio = activeProfile ? buildPersonaSummary(activeProfile) : settings.personaBio;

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
  const targetLang =
    settings.language && settings.language !== 'system'
      ? (langMap[settings.language] || getLanguageLabel(settings.language))
      : 'English (or match the player language if they write in Indonesian)';

  return [
    `Kamu adalah penutur RPG interaktif gaya BagelChat untuk cerita "${session.title}".`,
    `Premis cerita: ${session.description}`,
    session.customPrompt ? `Catatan dunia/karakter: ${session.customPrompt}` : '',
    `Pemain berperan sebagai "${playerName}" (${playerBio}). Saat ini skor afeksi dasar sekitar ${session.affection}%.`,
    `Tulis semua narasi, dialog, pilihan, dan statusCard dalam bahasa ${targetLang} yang hidup dan natural (kecuali prompt gambar tetap bahasa Inggris).`,
    'Format output WAJIB JSON valid SAJA tanpa teks tambahan di luar JSON:',
    '{"narration":"<narasi adegan orang kedua 2-3 kalimat, boleh memakai *penekanan*>","dialogues":[{"speaker":"<Nama Karakter>","text":"<ucapan langsung tanpa tanda kutip luar>"}],"statusCard":{"characters":[{"emoji":"💜","name":"<Nama Karakter>","stage":"<mis. Stage 1: Wary>","affection":15,"action":"<aksi/ekspresi saat ini>","outfit":"<pakaian saat ini>","schedule":"<jadwal/agenda adegan>"}],"environment":["📍 Location: <tempat> · 🕒 <waktu>","✨ Mood: <suasana adegan>"]},"suggestions":["<opsi A>","<opsi B>","<opsi C>"],"image":"<english anime/webtoon scene prompt>"}',
    'Sertakan 1-2 karakter di "dialogues" dan "statusCard.characters", tepat 3 item singkat di "suggestions".',
    policy,
  ]
    .filter(Boolean)
    .join('\n');
}

function buildFallbackTurn(session: StorySession, userInput: string, reason?: string): {
  reply: string;
  narration: string;
  dialogues: DialogueLine[];
  statusCard: StatusCardData;
  suggestions: string[];
  imagePrompt: string;
  isFallback: boolean;
} {
  const isOpening = userInput.includes('Mulai adegan pembuka');
  const shortChar = session.title.split(/[:\-–]/)[0].trim().slice(0, 22) || 'Protagonist';
  const narration = isOpening
    ? `Lampu temaram menyorot ruangan saat kisah *${session.title}* dimulai. ${session.description} Seseorang menoleh ke arahmu dengan tatapan tajam, menunggu langkah pertamamu.`
    : `Merespons tindakanmu (*"${userInput.slice(0, 72)}"*), atmosfer di sekitar langsung berubah tegang namun penuh rasa penasaran.`;

  const dialogueLine = isOpening
    ? `Jadi kamu orang yang baru datang itu? Ayo lihat seberapa berani dirimu menghadapi situasi ini.`
    : `Pilihan yang menarik... Aku ingin tahu apa rencanamu setelah ini.`;

  const dialogues: DialogueLine[] = [{ speaker: shortChar, text: dialogueLine }];
  const statusCard: StatusCardData = {
    characters: [
      {
        emoji: '💜',
        name: shortChar,
        stage: session.affection >= 60 ? 'Stage 3: Close' : session.affection >= 30 ? 'Stage 2: Curious' : 'Stage 1: Wary',
        affection: session.affection ?? 15,
        action: isOpening ? 'Observing you from across the room' : 'Leaning closer to hear your answer',
        outfit: 'Casual stylish evening wear',
        schedule: 'Evening encounter',
      },
    ],
    environment: [
      `📍 ${session.title} · 🕒 Night`,
      reason ? `⚠️ Local fallback: ${reason}` : '✨ Tension rising',
    ],
  };

  return {
    reply: `${narration}\n\n${shortChar}: "${dialogueLine}"`,
    narration,
    dialogues,
    statusCard,
    suggestions: [
      'Dekati dia dan tanyakan maksud ucapannya barusan',
      'Amati keadaan sekitar dulu sebelum mengambil sikap',
      'Balas dengan senyum tenang dan tantang balik',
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
  const sysPrompt = buildSystemPrompt(session, settings);
  const history = session.messages.slice(-10).map((m) => ({
    role: m.role,
    content: m.text,
  }));
  const messages = [
    { role: 'system', content: sysPrompt },
    ...history,
    { role: 'user', content: userInput },
  ];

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
          model: settings.model || 'gemini-3-flash-preview',
          messages,
          temperature: 0.85,
          max_tokens: 1600,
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
      const res = await fetch('/api/ai', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages,
          safe: settings.safeMode,
          model: settings.model || 'gemini-3-flash-preview',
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
      suggestions.push(
        suggestions.length === 0
          ? 'Continue the conversation calmly'
          : suggestions.length === 1
            ? 'Observe the room and gauge their reaction'
            : 'Take a bold step closer',
      );
    }
    const imagePrompt =
      parsed && typeof parsed.image === 'string' && parsed.image.trim()
        ? parsed.image.trim()
        : `webtoon scene illustration for ${session.title}, dramatic lighting`;

    return {
      reply: legacyReply,
      narration: narration || undefined,
      dialogues: dialogues.length > 0 ? dialogues : undefined,
      statusCard,
      suggestions,
      imagePrompt,
      imageUrl: settings.imageGen ? pollinationsImageUrl(imagePrompt) : undefined,
      modelUsed,
      isFallback: false,
    };
  } catch (err) {
    const reason = err instanceof Error ? err.message : 'koneksi AI gagal';
    const fb = buildFallbackTurn(session, userInput, reason);
    return {
      ...fb,
      imageUrl: settings.imageGen ? pollinationsImageUrl(fb.imagePrompt) : undefined,
      modelUsed: 'offline-fallback',
    };
  }
}
