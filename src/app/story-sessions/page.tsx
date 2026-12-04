'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import styles from './StorySessions.module.css';
import {
  addMemoryFactToSession,
  buildBranchedSession,
  deleteMemoryFactFromSession,
  deleteSession,
  formatMessageDate,
  generateStoryTurn,
  getOpeningPrompt,
  isSessionSafeMode,
  loadAiSettings,
  loadSessions,
  makeSessionId,
  normalizeArtStyleId,
  parseLegacyMessage,
  saveAiSettings,
  seedSessionRelationships,
  SESSIONS_EVENT,
  toggleMemoryPinInSession,
  upsertSession,
  useAiSettings,
  useStorySessions,
  type AiSettings,
  type ChatMessage,
  type EndingTier,
  type MemoryCategory,
  type StoryContentMode,
  type StorySession,
} from '../lib/storyEngine';
import { getSpeechRecognitionLocale, resolveLanguage, ui, useAppLanguage } from '../lib/i18n';
import { isAppHydrated, useIsClient } from '../lib/clientHydration';
import { localizeStoryAsset } from '../components/storyAssetMap';
import { findOriginalStory, getOriginalStoryCharacters } from '../lib/originalStories';
import {
  AUTH_EVENT,
  hasVerifiedAdultAccess,
  loadCachedUser,
  useCachedAuthUser,
} from '../lib/supabaseClient';

type ActiveModal =
  | null
  | 'edit'
  | 'album'
  | 'memory'
  | 'relationships'
  | 'description'
  | 'display'
  | 'restartChat'
  | 'report';

const REPORT_REASON_KEYS = {
  inaccurate: 'reportCategoryInaccurate',
  broken: 'reportCategoryBroken',
  safety: 'reportCategorySafety',
  other: 'reportCategoryOther',
} as const;

type SpeechRecognitionAlternativeLike = { transcript: string };
type SpeechRecognitionResultLike = { 0: SpeechRecognitionAlternativeLike; isFinal: boolean };
type SpeechRecognitionEventLike = { results: ArrayLike<SpeechRecognitionResultLike> };
type SpeechRecognitionErrorEventLike = { error?: string };
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};

function renderFormattedText(text: string): ReactNode {
  if (!text) return null;
  const parts = text.split(/(\*[^*\n]+\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith('*') && part.endsWith('*') && part.length > 2) {
      return (
        <em key={i} className={styles.narrationItalic}>
          {part.slice(1, -1)}
        </em>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

function toneClassForSpeaker(speaker: string, idx: number): string {
  let hash = idx;
  for (let i = 0; i < speaker.length; i++) {
    hash = (hash + speaker.charCodeAt(i)) % 3;
  }
  if (hash === 0) return styles.dialogueLineTone0;
  if (hash === 1) return styles.dialogueLineTone1;
  return styles.dialogueLineTone2;
}

function getInitialRightPanelOpen(): boolean {
  if (!isAppHydrated()) return true;
  return window.innerWidth > 1080;
}

function getInitialActiveSessionId(existing: StorySession[]): string {
  if (!isAppHydrated()) return '';
  const params = new URLSearchParams(window.location.search);
  const idParam = params.get('id');
  if (idParam) {
    const found = existing.find((s) => s.id === idParam);
    if (found) return found.id;
  }
  const titleParam = params.get('title');
  if (titleParam) {
    const targetId = makeSessionId(titleParam);
    const found = existing.find((s) => s.id === targetId);
    if (found) return found.id;
  }
  return existing[0]?.id || '';
}

export default function StorySessionsPage() {
  const router = useRouter();
  const lang = useAppLanguage();
  const ready = useIsClient();
  const sessions = useStorySessions();
  const settings = useAiSettings();
  const authUser = useCachedAuthUser();
  const [activeId, setActiveId] = useState<string>(() =>
    isAppHydrated() ? getInitialActiveSessionId(loadSessions()) : '',
  );
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [adultVerified, setAdultVerified] = useState(false);

  const [suggestOpen, setSuggestOpen] = useState(false);
  const [rightPanelOpen, setRightPanelOpen] = useState(() => getInitialRightPanelOpen());
  const prevActiveIdRef = useRef<string>('');
  const [leftRailHidden, setLeftRailHidden] = useState(false);
  const [chatSearchOpen, setChatSearchOpen] = useState(false);
  const [chatSearchQuery, setChatSearchQuery] = useState('');
  const [searchNav, setSearchNav] = useState<{ key: string; idx: number; msgId: string | null }>({
    key: '',
    idx: 0,
    msgId: null,
  });
  const [listening, setListening] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModal>(null);
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);
  const [openMenuMsgId, setOpenMenuMsgId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Edit story details modal state
  const [editTitle, setEditTitle] = useState('');
  const [editSetting, setEditSetting] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editPrompt, setEditPrompt] = useState('');
  const [editContentMode, setEditContentMode] = useState<StoryContentMode>('safe');

  const requestMatureMode = async (setMode: React.Dispatch<React.SetStateAction<StoryContentMode>>) => {
    if (await hasVerifiedAdultAccess()) {
      setMode('mature21');
      return;
    }
    setMode('safe');
    window.dispatchEvent(new CustomEvent('site-notice', {
      detail: ui(lang, 'adultAccessNeeded'),
    }));
  };

  // Report modal state
  const [reportReason, setReportReason] = useState<keyof typeof REPORT_REASON_KEYS>('inaccurate');
  const [reportNote, setReportNote] = useState('');

  // Memory Vault draft state
  const [newMemoryText, setNewMemoryText] = useState('');
  const [newMemoryCat, setNewMemoryCat] = useState<MemoryCategory>('fact');

  const listEndRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeId) ?? sessions[0] ?? null,
    [sessions, activeId],
  );
  const confirmDelete = Boolean(activeSession?.id && confirmDeleteId === activeSession.id);

  const runTurn = useCallback(async (
    session: StorySession,
    userText: string,
    appendUserMsg: boolean,
    currentSettings: AiSettings,
  ) => {
    setBusy(true);
    setSuggestOpen(false);
    let working = session;
    if (appendUserMsg) {
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: userText,
        createdAt: Date.now(),
      };
      working = {
        ...session,
        messages: [...session.messages, userMsg],
        updatedAt: Date.now(),
      };
      upsertSession(working);
    }

    const res = await generateStoryTurn({
      session: working,
      userInput: userText,
      settings: currentSettings,
    });

    const nextAffection =
      res.statusCard?.characters?.[0]?.affection !== undefined
        ? res.statusCard.characters[0].affection
        : Math.min(100, working.affection + (appendUserMsg ? 4 : 0));

    const aiMsg: ChatMessage = {
      id: `a-${Date.now()}`,
      role: 'assistant',
      text: res.reply,
      narration: res.narration,
      dialogues: res.dialogues,
      statusCard: res.statusCard,
      imageUrl: res.imageUrl,
      imagePrompt: res.imagePrompt,
      suggestions: res.suggestions,
      modelUsed: res.modelUsed,
      isFallback: res.isFallback,
      createdAt: Date.now(),
    };

    const updated: StorySession = {
      ...working,
      messages: [...working.messages, aiMsg],
      turns: working.turns + 1,
      affection: nextAffection,
      memoryVault: res.memoryVault ?? working.memoryVault,
      relationships: res.relationships ?? working.relationships,
      unlockedEndings: res.unlockedEndings ?? working.unlockedEndings,
      updatedAt: Date.now(),
    };
    upsertSession(updated);
    setActiveId(updated.id);
    setBusy(false);

    if (res.newlyUnlockedEndings && res.newlyUnlockedEndings.length > 0) {
      const msgLang = resolveLanguage(currentSettings.language);
      window.dispatchEvent(
        new CustomEvent('site-notice', {
          detail: `🏆 ${ui(msgLang, 'endingUnlockedBannerPrefix')}: ${res.newlyUnlockedEndings[0].title}`,
        }),
      );
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    void Promise.resolve().then(() => {
      if (!mounted) return;
      const loadedSettings = loadAiSettings();
      const existing = loadSessions();

      const params = new URLSearchParams(window.location.search);
      const idParam = params.get('id');
      const autostartParam = params.get('autostart') === '1';
      const titleParam = params.get('title');
      const descParam =
        params.get('desc') ||
        (loadedSettings.language === 'id' ? 'Dunia cerita AI interaktif.' : 'Interactive AI story world.');
      const rawImageParam = params.get('image');
      const imageParam =
        (rawImageParam ? localizeStoryAsset(rawImageParam) : '') ||
        '/story-art/100472982375274654.jpg';
      const styleParam = normalizeArtStyleId(params.get('style'));
      const creatorParam = params.get('creator');

      if (creatorParam === '1') {
        router.replace('/create/');
        return;
      }

      if (idParam) {
        const found = existing.find((s) => s.id === idParam);
        if (found) {
          setActiveId(found.id);
          if (autostartParam && found.messages.length === 0 && found.turns === 0) {
            window.history.replaceState({}, '', `/story-sessions/?id=${encodeURIComponent(found.id)}`);
            void runTurn(found, getOpeningPrompt(found.title, loadedSettings.language), false, loadedSettings);
          }
        } else if (existing.length > 0) {
          setActiveId(existing[0].id);
        }
      } else if (titleParam) {
        const targetId = makeSessionId(titleParam);
        const found = existing.find((s) => s.id === targetId);
        if (found) {
          setActiveId(found.id);
        } else {
          const original = findOriginalStory(titleParam);
          const characters = original ? getOriginalStoryCharacters(original) : undefined;
          const now = Date.now();
          const fresh: StorySession = {
            id: targetId,
            title: titleParam,
            description: original?.description ?? descParam,
            coverImage: original?.image ?? imageParam,
            ...(styleParam || original?.artStyle ? { artStyle: styleParam || original?.artStyle } : {}),
            ownerId: loadCachedUser()?.id,
            ...(original && {
              storySetting: original.setting,
              characters,
              relationships: seedSessionRelationships(characters),
              contentMode: 'safe',
              customPrompt: `Lanjutkan dari premis dan adegan pembuka ini. Berikan ruang bagi pemain untuk menentukan sendiri tindakan dan dialognya. Adegan pembuka: ${original.opening}`,
            }),
            messages: original ? [{
              id: `a-${now}`,
              role: 'assistant',
              text: original.opening,
              narration: original.opening,
              createdAt: now,
            }] : [],
            turns: original ? 1 : 0,
            affection: 15,
            favorite: false,
            updatedAt: now,
          };
          upsertSession(fresh);
          setActiveId(fresh.id);
          if (!original) {
            void runTurn(fresh, getOpeningPrompt(titleParam, loadedSettings.language), false, loadedSettings);
          }
        }
        window.history.replaceState({}, '', '/story-sessions/');
      } else if (existing.length > 0) {
        setActiveId((prev) => (prev && existing.some((s) => s.id === prev) ? prev : existing[0].id));
      }

      setRightPanelOpen(window.innerWidth > 1080);
    });

    const refreshSessions = () => {
      const updatedList = loadSessions();
      setActiveId((prev) => {
        if (prev && updatedList.some((item) => item.id === prev)) return prev;
        return updatedList[0]?.id || '';
      });
    };
    const openSessionEvent = (event: Event) => {
      const sid = (event as CustomEvent<string>).detail;
      if (sid) {
        setActiveId(sid);
        if (window.innerWidth <= 1080) setRightPanelOpen(false);
        setOpenMenuMsgId(null);
      }
    };
    const onLeftRailState = (event: Event) => {
      const detail = (event as CustomEvent<{ collapsed?: boolean; hidden?: boolean }>).detail;
      if (detail && typeof detail.hidden === 'boolean') {
        setLeftRailHidden(detail.hidden);
      }
    };
    const handleGlobalClick = () => setOpenMenuMsgId(null);
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenuMsgId(null);
        setLightboxUrl(null);
        setActiveModal(null);
        if (window.innerWidth <= 1080) setRightPanelOpen(false);
        setChatSearchOpen(false);
        setSuggestOpen(false);
      }
    };

    window.addEventListener(SESSIONS_EVENT, refreshSessions);
    window.addEventListener('zenn-open-session', openSessionEvent);
    window.addEventListener('zenn-left-rail-state', onLeftRailState);
    window.dispatchEvent(new CustomEvent('zenn-request-left-rail-state'));
    window.addEventListener('click', handleGlobalClick);
    window.addEventListener('keydown', handleEsc);
    return () => {
      mounted = false;
      window.removeEventListener(SESSIONS_EVENT, refreshSessions);
      window.removeEventListener('zenn-open-session', openSessionEvent);
      window.removeEventListener('zenn-left-rail-state', onLeftRailState);
      window.removeEventListener('click', handleGlobalClick);
      window.removeEventListener('keydown', handleEsc);
    };
  }, [router, runTurn]);

  useEffect(() => {
    let mounted = true;
    const syncAdultAccess = () => {
      void hasVerifiedAdultAccess().then((ok) => {
        if (mounted) setAdultVerified(ok);
      });
    };
    syncAdultAccess();
    window.addEventListener(AUTH_EVENT, syncAdultAccess);
    return () => {
      mounted = false;
      window.removeEventListener(AUTH_EVENT, syncAdultAccess);
    };
  }, [authUser?.id]);

  useEffect(() => {
    window.dispatchEvent(new CustomEvent<string>('zenn-active-session', { detail: activeSession?.id || '' }));
  }, [activeSession?.id]);

  useEffect(() => {
    if (!confirmDeleteId) return;
    const timer = window.setTimeout(() => setConfirmDeleteId(null), 4000);
    return () => window.clearTimeout(timer);
  }, [confirmDeleteId]);

  useEffect(() => {
    const switchedSession = prevActiveIdRef.current !== (activeSession?.id || '');
    prevActiveIdRef.current = activeSession?.id || '';
    listEndRef.current?.scrollIntoView({ behavior: switchedSession ? 'auto' : 'smooth' });
  }, [activeSession?.id, activeSession?.messages.length, busy]);

  // Auto-size composer textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 128)}px`;
  }, [input]);

  const handleSend = async (textToSend?: string) => {
    const clean = (textToSend ?? input).trim();
    if (!clean || !activeSession || busy) return;
    if (!textToSend) setInput('');
    await runTurn(activeSession, clean, true, settings);
  };

  const handleRegenerateLast = async () => {
    if (!activeSession || busy) return;
    const msgs = [...activeSession.messages];
    const last = msgs[msgs.length - 1];
    if (!last || last.role !== 'assistant') return;
    const trimmedMsgs = msgs.slice(0, -1);
    const prevUser = [...trimmedMsgs].reverse().find((m) => m.role === 'user');
    const promptInput = prevUser ? prevUser.text : getOpeningPrompt(activeSession.title, settings.language);
    const baseSession: StorySession = {
      ...activeSession,
      messages: trimmedMsgs,
      turns: Math.max(0, activeSession.turns - 1),
      updatedAt: Date.now(),
    };
    upsertSession(baseSession);
    await runTurn(baseSession, promptInput, false, settings);
  };

  const handleDeleteFromMessage = (msgId: string) => {
    if (!activeSession || busy) return;
    const idx = activeSession.messages.findIndex((m) => m.id === msgId);
    if (idx < 0) return;
    const nextMsgs = activeSession.messages.slice(0, idx);
    const updated: StorySession = {
      ...activeSession,
      messages: nextMsgs,
      turns: nextMsgs.filter((m) => m.role === 'assistant').length,
      updatedAt: Date.now(),
    };
    upsertSession(updated);
    setOpenMenuMsgId(null);
    window.dispatchEvent(new CustomEvent('site-notice', { detail: ui(lang, 'messageDeleted') }));
  };

  const handleBranchFromMessage = (msgId: string) => {
    if (!activeSession || busy) return;
    const idx = activeSession.messages.findIndex((m) => m.id === msgId);
    if (idx < 0) return;
    const sliced = activeSession.messages.slice(0, idx + 1);
    const branchSession = buildBranchedSession(activeSession, sliced);
    upsertSession(branchSession);
    setActiveId(branchSession.id);
    setOpenMenuMsgId(null);
    window.dispatchEvent(new CustomEvent('site-notice', { detail: `${ui(lang, 'branchCreated')} ${branchSession.turns}` }));
  };

  const handleVoiceInput = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SpeechRec) {
      window.dispatchEvent(
        new CustomEvent('site-notice', { detail: ui(lang, 'voiceUnsupported') }),
      );
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = getSpeechRecognitionLocale(settings.language);
      rec.interimResults = false;
      rec.continuous = false;
      rec.onresult = (event: SpeechRecognitionEventLike) => {
        const parts: string[] = [];
        for (let i = 0; i < event.results.length; i++) {
          const t = event.results[i]?.[0]?.transcript;
          if (t) parts.push(t.trim());
        }
        const spoken = parts.join(' ').trim();
        if (spoken) {
          setInput((prev) => (prev ? `${prev.trim()} ${spoken}` : spoken));
        }
      };
      rec.onerror = (event) => {
        setListening(false);
        recognitionRef.current = null;
        const message = event.error === 'not-allowed' || event.error === 'service-not-allowed'
          ? ui(lang, 'voicePermissionDenied')
          : ui(lang, 'voiceFailed');
        window.dispatchEvent(new CustomEvent('site-notice', { detail: message }));
      };
      rec.onend = () => {
        setListening(false);
        recognitionRef.current = null;
      };
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      recognitionRef.current = null;
      window.dispatchEvent(new CustomEvent('site-notice', { detail: ui(lang, 'voiceFailed') }));
    }
  };

  const handleCopyMessage = async (m: ChatMessage) => {
    const { narration, dialogues } = parseLegacyMessage(m, playerDisplayName, activeSession?.characters);
    const body =
      m.role === 'user'
        ? m.text
        : [narration, ...dialogues.map((d) => `${d.speaker}: "${d.text}"`)].filter(Boolean).join('\n\n') || m.text;
    try {
      await navigator.clipboard.writeText(body);
      window.dispatchEvent(new CustomEvent('site-notice', { detail: ui(lang, 'copiedMessage') }));
    } catch {
      window.dispatchEvent(new CustomEvent('site-notice', { detail: ui(lang, 'copyFailed') }));
    }
    setOpenMenuMsgId(null);
  };

  const handleInsertActionAsterisks = () => {
    const el = textareaRef.current;
    if (!el) {
      setInput((prev) => `${prev}**`);
      return;
    }
    const start = el.selectionStart ?? input.length;
    const end = el.selectionEnd ?? input.length;
    const selected = input.slice(start, end);
    const replacement = selected ? `*${selected}*` : '**';
    const nextValue = input.slice(0, start) + replacement + input.slice(end);
    setInput(nextValue);
    window.requestAnimationFrame(() => {
      el.focus();
      const cursor = selected ? start + replacement.length : start + 1;
      el.setSelectionRange(cursor, cursor);
    });
  };

  const handleToggleFavorite = () => {
    if (!activeSession) return;
    const updated: StorySession = {
      ...activeSession,
      favorite: !activeSession.favorite,
      updatedAt: activeSession.updatedAt,
    };
    upsertSession(updated);
  };

  const toggleRightPanel = (nextVal?: boolean) => {
    setRightPanelOpen((prev) => (typeof nextVal === 'boolean' ? nextVal : !prev));
  };

  const handleRestartStory = async () => {
    if (!activeSession || busy) return;
    const resetSession: StorySession = {
      ...activeSession,
      messages: [],
      turns: 0,
      affection: 15,
      memoryVault: [],
      relationships: seedSessionRelationships(activeSession.characters, 15),
      updatedAt: Date.now(),
    };
    upsertSession(resetSession);
    setActiveModal(null);
    if (window.innerWidth <= 1080) toggleRightPanel(false);
    await runTurn(resetSession, getOpeningPrompt(resetSession.title, settings.language), false, settings);
  };

  const handleAddMemoryFact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession || !newMemoryText.trim()) return;
    addMemoryFactToSession(activeSession, newMemoryText, newMemoryCat);
    setNewMemoryText('');
  };

  const handleTogglePinMemory = (id: string) => {
    if (!activeSession) return;
    toggleMemoryPinInSession(activeSession, id);
  };

  const handleDeleteMemoryFact = (id: string) => {
    if (!activeSession) return;
    deleteMemoryFactFromSession(activeSession, id);
  };

  const endingTierLabel = (tier: EndingTier): string => {
    const map: Record<EndingTier, string> = {
      romance: ui(lang, 'endingTierRomance'),
      ally: ui(lang, 'endingTierAlly'),
      rival: ui(lang, 'endingTierRival'),
      mystery: ui(lang, 'endingTierMystery'),
      true: ui(lang, 'endingTierTrue'),
    };
    return map[tier] || ui(lang, 'endingTierTrue');
  };

  const memoryCategoryLabel = (cat: MemoryCategory): string => {
    const map: Record<MemoryCategory, string> = {
      fact: ui(lang, 'memoryCategoryFact'),
      promise: ui(lang, 'memoryCategoryPromise'),
      secret: ui(lang, 'memoryCategorySecret'),
      item: ui(lang, 'memoryCategoryItem'),
    };
    return map[cat] || ui(lang, 'memoryCategoryFact');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSession) return;
    const adultAllowed = editContentMode !== 'mature21' || await hasVerifiedAdultAccess();
    if (!adultAllowed) {
      setEditContentMode('safe');
      window.dispatchEvent(new CustomEvent('site-notice', { detail: ui(lang, 'adultAccessNeeded') }));
    }
    const nextTitle = editTitle.trim() || activeSession.title;
    const nextDesc = editDesc.trim() || activeSession.description;
    const updated: StorySession = {
      ...activeSession,
      title: nextTitle,
      description: nextDesc,
      storySetting: editSetting.trim() || undefined,
      customPrompt: editPrompt.trim() || undefined,
      contentMode: adultAllowed ? editContentMode : 'safe',
      updatedAt: Date.now(),
    };
    upsertSession(updated);
    setActiveModal(null);
    window.dispatchEvent(new CustomEvent('site-notice', { detail: ui(lang, 'storyDetailsUpdated') }));
  };

  const handleUpdateDisplay = (patch: Partial<AiSettings['chatDisplay']>) => {
    const next: AiSettings = {
      ...settings,
      chatDisplay: {
        ...settings.chatDisplay,
        ...patch,
      },
    };
    void saveAiSettings(next);
  };

  const toggleImageGen = () => {
    const next: AiSettings = { ...settings, imageGen: !settings.imageGen };
    void saveAiSettings(next);
    window.dispatchEvent(
      new CustomEvent('site-notice', {
        detail: next.imageGen ? ui(lang, 'illustrationsOn') : ui(lang, 'illustrationsOff'),
      }),
    );
  };

  const lastAssistant = useMemo(
    () => [...(activeSession?.messages ?? [])].reverse().find((m) => m.role === 'assistant'),
    [activeSession?.messages],
  );

  const albumImages = useMemo(() => {
    if (!activeSession) return [] as string[];
    const seen = new Set<string>();
    const out: string[] = [];
    if (activeSession.coverImage) {
      seen.add(activeSession.coverImage);
      out.push(activeSession.coverImage);
    }
    for (const m of activeSession.messages) {
      if (m.imageUrl && !seen.has(m.imageUrl)) {
        seen.add(m.imageUrl);
        out.push(m.imageUrl);
      }
    }
    return out;
  }, [activeSession]);

  const ambientBackdropUrl = useMemo(() => {
    if (!activeSession) return '';
    const latestScene = [...activeSession.messages].reverse().find((m) => m.imageUrl)?.imageUrl;
    return latestScene || activeSession.coverImage || '';
  }, [activeSession]);

  const cd = settings.chatDisplay;
  const activeProfile = settings.chatProfiles?.find((p) => p.id === settings.activeProfileId) || settings.chatProfiles?.[0];
  const playerDisplayName = activeProfile?.name || settings.personaName;
  const msgFontSize = `${12 + cd.textSize * 0.9}px`;
  const msgLineHeight = 1.24 + cd.lineSpacing * 0.14;
  const sceneMaxWidth = `${35 + cd.imageSize * 13}%`;
  const totalAlbumSlots = Math.max(12, albumImages.length);

  const normalizedSearch = chatSearchQuery.trim().toLowerCase();
  const searchKey = `${activeSession?.id || ''}:${normalizedSearch}`;
  const searchMatches = useMemo(() => {
    if (!activeSession || !normalizedSearch) return [] as Array<{ id: string; snippet: string }>;
    const out: Array<{ id: string; snippet: string }> = [];
    for (const m of activeSession.messages) {
      const hay = [
        m.text || '',
        m.narration || '',
        ...(m.dialogues || []).map((d) => `${d.speaker}: ${d.text}`),
        ...(m.statusCard?.characters || []).map((c) => `${c.name} ${c.action} ${c.outfit} ${c.schedule}`),
      ]
        .filter(Boolean)
        .join(' · ');
      if (hay.toLowerCase().includes(normalizedSearch)) {
        out.push({ id: m.id, snippet: hay.slice(0, 96) });
      }
    }
    return out;
  }, [activeSession, normalizedSearch]);

  const activeMatchIdx =
    searchNav.key === searchKey && searchMatches.length > 0
      ? Math.min(searchNav.idx, searchMatches.length - 1)
      : 0;
  const highlightedMsgId =
    !normalizedSearch || searchMatches.length === 0
      ? null
      : searchNav.key === searchKey && searchNav.msgId
        ? searchNav.msgId
        : searchMatches[0].id;

  const jumpToMatch = (idx: number) => {
    if (searchMatches.length === 0) return;
    const safeIdx = ((idx % searchMatches.length) + searchMatches.length) % searchMatches.length;
    const targetId = searchMatches[safeIdx].id;
    setSearchNav({ key: searchKey, idx: safeIdx, msgId: targetId });
    const el = document.querySelector(`[data-msg-id="${targetId}"]`);
    el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const renderMsgPopover = (m: ChatMessage, isLastAssistant: boolean, isUser = false) => {
    if (openMenuMsgId !== m.id) return null;
    return (
      <div
        className={`${styles.msgPopover} ${isUser ? styles.msgPopoverUser : ''}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button type="button" onClick={() => handleBranchFromMessage(m.id)}>
          <span>{ui(lang, 'branchFromHere')}</span>
          <small>{ui(lang, 'branchSub')}</small>
        </button>
        <button type="button" onClick={() => void handleCopyMessage(m)}>
          <span>{ui(lang, 'copyText')}</span>
        </button>
        {isLastAssistant && (
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setOpenMenuMsgId(null);
              void handleRegenerateLast();
            }}
          >
            <span>{ui(lang, 'regenerateReply')}</span>
          </button>
        )}
        <button
          type="button"
          className={styles.msgPopoverDanger}
          onClick={() => handleDeleteFromMessage(m.id)}
        >
          <span>{ui(lang, 'deleteLabel')}</span>
          <small>{ui(lang, 'deleteSub')}</small>
        </button>
      </div>
    );
  };

  if (!ready) {
    return (
      <div className="width sessions-page">
        <h1 className="title">{ui(lang, 'chat')}</h1>
      </div>
    );
  }

  return (
    <>
      {sessions.length === 0 ? (
        <div className="width sessions-page">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 22 }}>
            <h1 className="title" style={{ margin: 0 }}>{ui(lang, 'chat')}</h1>
            <Link
              href="/create/"
              className={styles.btnPrimary}
              style={{ display: 'inline-flex', alignItems: 'center' }}
            >
              {ui(lang, 'createCustomStory')}
            </Link>
          </div>
          <main className="center" role="main">
            <section className="empty">
              <svg className="empty-art" width="48" height="40" viewBox="0 0 48 40" fill="none" role="img" aria-label={ui(lang, 'emptyChatInbox')}>
                <path d="M8 5h32l7 13v18H1V18L8 5Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
                <path d="m2 18 10 1 4 6h16l4-6 10-1" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
              </svg>
              <h2>{ui(lang, 'noChatsTitle')}</h2>
              <p className="muted">{ui(lang, 'noChatsSub')}</p>
              <div className="empty-actions" style={{ display: 'flex', gap: 10, justifyContent: 'center', marginTop: 8 }}>
                <Link className="primary" href="/" style={{ display: 'inline-flex', alignItems: 'center', padding: '10px 18px', borderRadius: 12, textDecoration: 'none' }}>
                  {ui(lang, 'exploreHome')}
                </Link>
                <Link
                  href="/create/"
                  className={styles.btnGhost}
                  style={{ display: 'inline-flex', alignItems: 'center' }}
                >
                  {ui(lang, 'createStory')}
                </Link>
              </div>
            </section>
          </main>
        </div>
      ) : (
        activeSession && (
          <div className={`${styles.roomShell} ${!rightPanelOpen ? styles.roomShellCollapsed : ''}`}>
            {/* Center Chat Stage */}
            <section className={styles.stage} aria-label={ui(lang, 'activeStoryChat')}>
              {cd.backgroundEffect && ambientBackdropUrl && (
                <div className={styles.ambientLayer} aria-hidden="true">
                  <img className={styles.ambientImg} src={ambientBackdropUrl} alt="" />
                  <div className={styles.ambientScrim} />
                </div>
              )}

              {/* Floating Top Header Pill */}
              <header className={styles.floatingHeader}>
                <div className={styles.headerLeft}>
                  <Link href="/" className={styles.backCircle} aria-label={ui(lang, 'backHome')}>
                    ‹
                  </Link>
                  {leftRailHidden && (
                    <button
                      type="button"
                      className={styles.headerIconBtn}
                      aria-label={ui(lang, 'showNavigationSidebar')}
                      title={ui(lang, 'showNavigationSidebar')}
                      onClick={() => window.dispatchEvent(new CustomEvent('zenn-toggle-left-rail'))}
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <rect x="3" y="4" width="18" height="16" rx="2" />
                        <line x1="9" y1="4" x2="9" y2="20" />
                      </svg>
                    </button>
                  )}
                  <div className={styles.titlePill}>
                    <span className={styles.titlePillText}>{activeSession.title}</span>
                  </div>
                </div>
                <div className={styles.headerRight}>
                  <Link
                    href="/create/"
                    className={styles.headerIconBtn}
                    aria-label={ui(lang, 'createOwnStory')}
                    title={ui(lang, 'createOwnStory')}
                  >
                    +
                  </Link>
                  <button
                    type="button"
                    className={`${styles.headerIconBtn} ${chatSearchOpen ? styles.headerIconBtnActive : ''}`}
                    aria-label={ui(lang, 'searchInChat')}
                    title={ui(lang, 'searchInChat')}
                    onClick={() => {
                      setChatSearchOpen((prev) => {
                        const next = !prev;
                        if (next) {
                          window.requestAnimationFrame(() => searchInputRef.current?.focus());
                        } else {
                          setChatSearchQuery('');
                        }
                        return next;
                      });
                    }}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <circle cx="11" cy="11" r="7" />
                      <line x1="16.5" y1="16.5" x2="21" y2="21" />
                    </svg>
                  </button>
                  <button
                    type="button"
                    className={`${styles.headerIconBtn} ${rightPanelOpen ? styles.headerIconBtnActive : ''}`}
                    aria-label={rightPanelOpen ? ui(lang, 'closeStoryPanel') : ui(lang, 'showStoryPanel')}
                    aria-expanded={rightPanelOpen}
                    title={rightPanelOpen ? ui(lang, 'closeStoryPanel') : ui(lang, 'showStoryPanel')}
                    onClick={() => toggleRightPanel()}
                  >
                    ⋮
                  </button>
                </div>
              </header>

              {chatSearchOpen && (
                <div className={styles.chatSearchBar}>
                  <div className={styles.chatSearchInner}>
                    <span aria-hidden="true" style={{ opacity: 0.65, fontSize: 13 }}>⌕</span>
                    <input
                      ref={searchInputRef}
                      type="text"
                      className={styles.chatSearchInput}
                      placeholder={ui(lang, 'searchMessages')}
                      value={chatSearchQuery}
                      onChange={(e) => setChatSearchQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && searchMatches.length > 0) {
                          e.preventDefault();
                          jumpToMatch(e.shiftKey ? activeMatchIdx - 1 : activeMatchIdx + 1);
                        }
                      }}
                    />
                    {normalizedSearch && (
                      <>
                        <span className={styles.chatSearchCount}>
                          {searchMatches.length === 0 ? '0' : `${activeMatchIdx + 1}/${searchMatches.length}`}
                        </span>
                        <button
                          type="button"
                          className={styles.searchNavBtn}
                          aria-label={ui(lang, 'previousMatch')}
                          disabled={searchMatches.length === 0}
                          onClick={() => jumpToMatch(activeMatchIdx - 1)}
                        >
                          ▲
                        </button>
                        <button
                          type="button"
                          className={styles.searchNavBtn}
                          aria-label={ui(lang, 'nextMatch')}
                          disabled={searchMatches.length === 0}
                          onClick={() => jumpToMatch(activeMatchIdx + 1)}
                        >
                          ▼
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className={styles.chatSearchClose}
                      aria-label={ui(lang, 'closeChatSearch')}
                      onClick={() => {
                        setChatSearchOpen(false);
                        setChatSearchQuery('');
                        setSearchNav({ key: '', idx: 0, msgId: null });
                      }}
                    >
                      ×
                    </button>
                  </div>
                  {normalizedSearch && (
                    <div className={styles.searchJumpPanel}>
                      {searchMatches.length === 0 ? (
                        <div style={{ padding: '6px 10px', fontSize: 12, color: 'rgba(255,255,255,0.6)' }}>
                          {ui(lang, 'noMatchesFor')} &ldquo;{chatSearchQuery}&rdquo;
                        </div>
                      ) : (
                        searchMatches.map((match, mIdx) => (
                          <button
                            key={match.id}
                            type="button"
                            className={`${styles.searchJumpItem} ${mIdx === activeMatchIdx ? styles.searchJumpItemActive : ''}`}
                            onClick={() => jumpToMatch(mIdx)}
                          >
                            <span>{match.snippet}{match.snippet.length >= 96 ? '...' : ''}</span>
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* Scrollable Messages */}
              <div className={styles.messagesScroll}>
                <div className={styles.messagesInner}>
                  {activeSession.messages.map((m) => {
                    const isLastAssistant =
                      m.role === 'assistant' && m.id === lastAssistant?.id;
                    const dateLabel = formatMessageDate(m.createdAt);
                    const isMatchHighlight = highlightedMsgId === m.id;

                    if (m.role === 'user') {
                      return (
                        <div
                          key={m.id}
                          data-msg-id={m.id}
                          className={`${styles.turnUserWrap} ${isMatchHighlight ? styles.msgSearchHighlight : ''}`}
                        >
                          <div
                            className={styles.userBubble}
                            style={{ fontSize: msgFontSize, lineHeight: msgLineHeight }}
                          >
                            {renderFormattedText(m.text)}
                          </div>
                          <div className={styles.msgFooter}>
                            {dateLabel && <span className={styles.msgTime}>{dateLabel}</span>}
                            <button
                              type="button"
                              className={styles.msgMenuBtn}
                              aria-label={ui(lang, 'messageActions')}
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenMenuMsgId(openMenuMsgId === m.id ? null : m.id);
                              }}
                            >
                              ⋮
                            </button>
                            {renderMsgPopover(m, false, true)}
                          </div>
                        </div>
                      );
                    }

                    const { narration, dialogues } = parseLegacyMessage(m, playerDisplayName, activeSession.characters);
                    const statusChars = m.statusCard?.characters || [];
                    const statusEnv = m.statusCard?.environment || [];

                    if (cd.style === 'novel') {
                      return (
                        <article
                          key={m.id}
                          data-msg-id={m.id}
                          className={`${styles.turnBlock} ${isMatchHighlight ? styles.msgSearchHighlight : ''}`}
                        >
                          <div
                            className={styles.novelCard}
                            style={{ fontSize: msgFontSize, lineHeight: msgLineHeight }}
                          >
                            {m.imageUrl && cd.alwaysShowAssets && (
                              <div className={styles.sceneImgWrap}>
                                <button
                                  type="button"
                                  className={styles.sceneImgBtn}
                                  style={{ maxWidth: sceneMaxWidth }}
                                  onClick={() => setLightboxUrl(m.imageUrl!)}
                                  title={ui(lang, 'enlargeScene')}
                                >
                                  <img
                                    className={styles.sceneImg}
                                    src={m.imageUrl}
                                    alt={m.imagePrompt || activeSession.title}
                                    loading="lazy"
                                    onError={(e) => {
                                      e.currentTarget.style.display = 'none';
                                    }}
                                  />
                                </button>
                              </div>
                            )}
                            {narration && <div style={{ whiteSpace: 'pre-wrap' }}>{renderFormattedText(narration)}</div>}
                            {dialogues.map((d, dIdx) => (
                              <div key={`${m.id}-nd-${dIdx}`}>
                                <span className={styles.speakerName}>{d.speaker}:</span>
                                <span className={toneClassForSpeaker(d.speaker, dIdx)}>
                                  &ldquo;{d.text}&rdquo;
                                </span>
                              </div>
                            ))}
                            {statusChars.length > 0 && (
                              <div className={styles.statusCard}>
                                {statusChars.map((ch, cIdx) => (
                                  <div key={cIdx} className={styles.statusCharBlock}>
                                    <div className={styles.statusCharHeader}>
                                      {ch.emoji || '💜'} {ch.name} [{ch.stage}] {ui(lang, 'affection')} {ch.affection}%
                                    </div>
                                    <div className={styles.statusLine}>📌 {ch.action}</div>
                                    <div className={styles.statusLine}>👕 {ui(lang, 'outfitLabel')} {ch.outfit}</div>
                                    <div className={styles.statusLine}>⏰ {ui(lang, 'scheduleLabel')} {ch.schedule}</div>
                                  </div>
                                ))}
                                {statusEnv.length > 0 && (
                                  <div className={styles.statusEnv}>
                                    {statusEnv.map((line, eIdx) => (
                                      <div key={eIdx}>{line}</div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                          <div className={styles.msgFooter}>
                            <button
                              type="button"
                              className={styles.msgMenuBtn}
                              aria-label={ui(lang, 'messageActions')}
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenMenuMsgId(openMenuMsgId === m.id ? null : m.id);
                              }}
                            >
                              ⋮
                            </button>
                            {dateLabel && <span className={styles.msgTime}>{dateLabel}</span>}
                            {renderMsgPopover(m, isLastAssistant, false)}
                          </div>
                        </article>
                      );
                    }

                    return (
                      <article
                        key={m.id}
                        data-msg-id={m.id}
                        className={`${styles.turnBlock} ${isMatchHighlight ? styles.msgSearchHighlight : ''}`}
                      >
                        {narration && (
                          <div
                            className={styles.narrationCard}
                            style={{ fontSize: msgFontSize, lineHeight: msgLineHeight }}
                          >
                            {renderFormattedText(narration)}
                          </div>
                        )}

                        {m.imageUrl && cd.alwaysShowAssets && (
                          <div className={styles.sceneImgWrap}>
                            <button
                              type="button"
                              className={styles.sceneImgBtn}
                              style={{ maxWidth: sceneMaxWidth }}
                              onClick={() => setLightboxUrl(m.imageUrl!)}
                              title={ui(lang, 'viewIllustration')}
                            >
                              <img
                                className={styles.sceneImg}
                                src={m.imageUrl}
                                alt={m.imagePrompt || activeSession.title}
                                loading="lazy"
                                onError={(e) => {
                                  e.currentTarget.style.display = 'none';
                                }}
                              />
                            </button>
                          </div>
                        )}

                        {dialogues.map((d, dIdx) => (
                          <div
                            key={`${m.id}-d-${dIdx}`}
                            className={styles.dialogueCard}
                            style={{ fontSize: msgFontSize, lineHeight: msgLineHeight }}
                          >
                            <span className={styles.speakerName}>{d.speaker}:</span>
                            <span className={toneClassForSpeaker(d.speaker, dIdx)}>
                              &ldquo;{d.text}&rdquo;
                            </span>
                          </div>
                        ))}

                        {statusChars.length > 0 && (
                          <div className={styles.statusCard}>
                            {statusChars.map((ch, cIdx) => (
                              <div key={cIdx} className={styles.statusCharBlock}>
                                <div className={styles.statusCharHeader}>
                                  {ch.emoji || '💜'} {ch.name} [{ch.stage}] {ui(lang, 'affection')} {ch.affection}%
                                </div>
                                <div className={styles.statusLine}>📌 {ch.action}</div>
                                <div className={styles.statusLine}>👕 {ui(lang, 'outfitLabel')} {ch.outfit}</div>
                                <div className={styles.statusLine}>⏰ {ui(lang, 'scheduleLabel')} {ch.schedule}</div>
                              </div>
                            ))}
                            {statusEnv.length > 0 && (
                              <div className={styles.statusEnv}>
                                {statusEnv.map((line, eIdx) => (
                                  <div key={eIdx}>{line}</div>
                                ))}
                              </div>
                            )}
                          </div>
                        )}

                        <div className={styles.msgFooter}>
                          <button
                            type="button"
                            className={styles.msgMenuBtn}
                            aria-label={ui(lang, 'messageActions')}
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuMsgId(openMenuMsgId === m.id ? null : m.id);
                            }}
                          >
                            ⋮
                          </button>
                          {dateLabel && <span className={styles.msgTime}>{dateLabel}</span>}
                          {m.isFallback && <span className={styles.msgTime}>{ui(lang, 'offlineFallback')}</span>}
                          {renderMsgPopover(m, isLastAssistant, false)}
                        </div>
                      </article>
                    );
                  })}

                  {busy && (
                    <div className={styles.typingCard}>
                      <span className={styles.typingDots} aria-hidden="true">
                        <span />
                        <span />
                        <span />
                      </span>
                      <span>{ui(lang, 'generatingScene')}</span>
                    </div>
                  )}
                  <div ref={listEndRef} />
                </div>
              </div>

              {/* Floating Bottom Composer */}
              <div className={styles.composerDock}>
                {suggestOpen && lastAssistant?.suggestions && lastAssistant.suggestions.length > 0 && (
                  <div className={styles.suggestTray}>
                    <div className={styles.suggestTrayHead}>
                      <span>✨ {ui(lang, 'suggestReply')} ({playerDisplayName})</span>
                      <button
                        type="button"
                        onClick={() => setSuggestOpen(false)}
                        style={{ background: 'transparent', border: 0, color: 'var(--muted)', fontSize: 13 }}
                      >
                        ✕
                      </button>
                    </div>
                    {lastAssistant.suggestions.map((opt, idx) => (
                      <button
                        key={`${idx}-${opt}`}
                        type="button"
                        disabled={busy}
                        className={styles.suggestChoice}
                        onClick={() => void handleSend(opt)}
                      >
                        <strong style={{ color: 'var(--lav)' }}>{String.fromCharCode(65 + idx)}.</strong>
                        <span>{opt}</span>
                      </button>
                    ))}
                  </div>
                )}

                <form
                  className={styles.composerBox}
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleSend();
                  }}
                >
                  <textarea
                    ref={textareaRef}
                    rows={1}
                    className={styles.composerTextarea}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (
                        e.key === 'Enter' &&
                        !e.shiftKey &&
                        !e.nativeEvent.isComposing &&
                        e.nativeEvent.keyCode !== 229
                      ) {
                        e.preventDefault();
                        void handleSend();
                      }
                    }}
                    placeholder={ui(lang, 'msgPlaceholder')}
                    disabled={busy}
                  />
                  <div className={styles.composerToolbar}>
                    <div className={styles.composerToolsLeft}>
                      <div className={styles.suggestWrap}>
                        <span className={styles.suggestTooltip} role="tooltip">{ui(lang, 'suggestReply')}</span>
                        <button
                          type="button"
                          className={`${styles.suggestBtn} ${suggestOpen ? styles.suggestBtnActive : ''}`}
                          onClick={() => setSuggestOpen((prev) => !prev)}
                          aria-label={ui(lang, 'suggestReply')}
                        >
                          <span aria-hidden="true">✨</span>
                          <span>{ui(lang, 'suggest')}</span>
                        </button>
                      </div>
                      <button
                        type="button"
                        className={styles.toolCircleBtn}
                        onClick={handleInsertActionAsterisks}
                        title={ui(lang, 'insertAsterisks')}
                        aria-label={ui(lang, 'insertAsterisks')}
                      >
                        *
                      </button>
                      <button
                        type="button"
                        className={`${styles.toolCircleBtn} ${settings.imageGen ? styles.toolCircleActive : ''}`}
                        onClick={toggleImageGen}
                        title={settings.imageGen ? ui(lang, 'illustrationsOn') : ui(lang, 'illustrationsOff')}
                        aria-label={ui(lang, 'toggleSceneImages')}
                      >
                        🖼
                      </button>
                    </div>
                    <div className={styles.composerToolsRight}>
                      <button
                        type="button"
                        className={`${styles.toolCircleBtn} ${listening ? styles.toolCircleListening : ''}`}
                        onClick={handleVoiceInput}
                        title={listening ? ui(lang, 'stopVoice') : ui(lang, 'voiceDictation') }
                        aria-label={ui(lang, 'voiceDictation')}
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <rect x="9" y="2" width="6" height="12" rx="3" />
                          <path d="M5 10v2a7 7 0 0 0 14 0v-2" />
                          <line x1="12" y1="19" x2="12" y2="22" />
                        </svg>
                      </button>
                      <button
                        type="submit"
                        className={styles.sendBtn}
                        disabled={busy || !input.trim()}
                        aria-label={ui(lang, 'sendMessage')}
                      >
                        »
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </section>

            {/* Drawer backdrop on tablet/mobile */}
            {rightPanelOpen && (
              <div className={styles.drawerBackdrop} onClick={() => toggleRightPanel(false)} />
            )}

            {/* Right Story Info & Settings Sidebar */}
            <aside
              className={`${styles.rightSidebar} ${rightPanelOpen ? styles.rightSidebarOpen : ''}`}
              aria-label={ui(lang, 'storyControls')}
            >
              <div className={styles.sidebarStoryHead}>
                <img className={styles.sidebarCoverThumb} src={activeSession.coverImage} alt="" />
                <h2 className={styles.sidebarStoryTitle} title={activeSession.title}>
                  {activeSession.title}
                </h2>
                <button
                  type="button"
                  className={styles.editTitleBtn}
                  aria-label={ui(lang, 'editStoryDetails')}
                  onClick={() => {
                    setEditTitle(activeSession.title);
                    setEditDesc(activeSession.description);
                    setEditPrompt(activeSession.customPrompt || '');
                    setActiveModal('edit');
                  }}
                >
                  ✎
                </button>
                <button
                  type="button"
                  className={styles.editTitleBtn}
                  aria-label={ui(lang, 'closeStoryPanel')}
                  title={ui(lang, 'closeStoryPanel')}
                  onClick={() => toggleRightPanel(false)}
                >
                  ×
                </button>
              </div>

              {/* Card 1: Favorite */}
              <div className={styles.sidebarCard}>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(activeSession.favorite)}
                  className={styles.favoriteRow}
                  onClick={handleToggleFavorite}
                >
                  <span className={styles.sidebarRowLeft}>
                    <span style={{ color: activeSession.favorite ? '#facc15' : 'inherit', fontSize: 16 }}>
                      {activeSession.favorite ? '★' : '☆'}
                    </span>
                    <span>{ui(lang, 'favorite')}</span>
                  </span>
                  <span className={`${styles.switchTrack} ${activeSession.favorite ? styles.switchTrackOn : ''}`}>
                    <span className={styles.switchThumb} />
                  </span>
                </button>
              </div>

              {/* Card 2: Grouped Actions */}
              <div className={styles.sidebarCard}>
                <button
                  type="button"
                  className={styles.sidebarMenuRow}
                  onClick={() => setActiveModal('album')}
                >
                  <span className={styles.sidebarRowLeft}>
                    <span aria-hidden="true">🖼</span>
                    <span>{ui(lang, 'collectionAlbum')}</span>
                  </span>
                  <span className={styles.sidebarCount}>
                    {albumImages.length}/{totalAlbumSlots}
                  </span>
                </button>

                <button
                  type="button"
                  className={styles.sidebarMenuRow}
                  onClick={() => setActiveModal('memory')}
                >
                  <span className={styles.sidebarRowLeft}>
                    <span aria-hidden="true">🧠</span>
                    <span>{ui(lang, 'memoryVaultTitle')}</span>
                  </span>
                  <span className={styles.sidebarCount}>
                    {(activeSession.memoryVault || []).length} {ui(lang, 'factsCountSuffix')}
                  </span>
                </button>

                <button
                  type="button"
                  className={styles.sidebarMenuRow}
                  onClick={() => setActiveModal('relationships')}
                >
                  <span className={styles.sidebarRowLeft}>
                    <span aria-hidden="true">💜</span>
                    <span>{ui(lang, 'relationshipsAndEndings')}</span>
                  </span>
                  <span className={styles.sidebarCount}>
                    {(activeSession.relationships || []).length} · {(activeSession.unlockedEndings || []).length}
                  </span>
                </button>

                <button
                  type="button"
                  className={styles.sidebarMenuRow}
                  onClick={() => setActiveModal('description')}
                >
                  <span className={styles.sidebarRowLeft}>
                    <span aria-hidden="true">ⓘ</span>
                    <span>{ui(lang, 'storyDescription')}</span>
                  </span>
                  <span className={styles.sidebarChevron}>›</span>
                </button>

                <button
                  type="button"
                  className={styles.sidebarMenuRow}
                  onClick={() => setActiveModal('display')}
                >
                  <span className={styles.sidebarRowLeft}>
                    <span aria-hidden="true">⚙</span>
                    <span>
                      <span>{ui(lang, 'chatDisplaySettings')}</span>
                      <span className={styles.sidebarSubText}>
                        {cd.style === 'novel' ? ui(lang, 'novelModeLabel') : ui(lang, 'chatModeLabel')} · {cd.textSize}
                      </span>
                    </span>
                  </span>
                  <span className={styles.sidebarChevron}>›</span>
                </button>

                <Link
                  href="/create/"
                  className={styles.sidebarMenuRow}
                >
                  <span className={styles.sidebarRowLeft}>
                    <span aria-hidden="true">✨</span>
                    <span>{ui(lang, 'createOwnStory')}</span>
                  </span>
                  <span className={styles.sidebarChevron}>›</span>
                </Link>

                <button
                  type="button"
                  className={styles.sidebarMenuRow}
                  onClick={() => setActiveModal('restartChat')}
                >
                  <span className={styles.sidebarRowLeft}>
                    <span aria-hidden="true">+</span>
                    <span>{ui(lang, 'startNewChat')}</span>
                  </span>
                  <span className={styles.sidebarChevron}>›</span>
                </button>

                <button
                  type="button"
                  className={styles.sidebarMenuRow}
                  onClick={() => setActiveModal('report')}
                >
                  <span className={styles.sidebarRowLeft}>
                    <span aria-hidden="true">⚑</span>
                    <span>{ui(lang, 'report')}</span>
                  </span>
                  <span className={styles.sidebarChevron}>›</span>
                </button>
              </div>

              {/* Card 3: Delete Chat */}
              <button
                type="button"
                className={styles.deleteCardBtn}
                onClick={() => {
                  if (!confirmDelete) {
                    setConfirmDeleteId(activeSession.id);
                    return;
                  }
                  const remaining = deleteSession(activeSession.id);
                  setActiveId(remaining[0]?.id || '');
                  setConfirmDeleteId(null);
                  if (window.innerWidth <= 1080) toggleRightPanel(false);
                }}
              >
                <span aria-hidden="true">🗑</span>
                <span>{confirmDelete ? ui(lang, 'confirmDeleteChat') : ui(lang, 'deleteChat')}</span>
              </button>
            </aside>
          </div>
        )
      )}

      {/* Collection Album Modal */}
      {activeModal === 'album' && activeSession && (
        <div
          className={styles.modalBackdrop}
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null);
          }}
        >
          <section className={`${styles.modalCard} ${styles.modalWide}`} role="dialog" aria-modal="true">
            <div className={styles.modalHead}>
              <h2>{ui(lang, 'collectionAlbum')} ({albumImages.length}/{totalAlbumSlots})</h2>
              <button type="button" className={styles.modalClose} onClick={() => setActiveModal(null)}>
                ×
              </button>
            </div>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              {ui(lang, 'albumModalDescPrefix')} <strong>{activeSession.title}</strong>.
            </p>
            <div className={styles.albumGrid}>
              {albumImages.map((imgUrl, idx) => (
                <button
                  key={`${idx}-${imgUrl}`}
                  type="button"
                  className={styles.albumTile}
                  onClick={() => setLightboxUrl(imgUrl)}
                >
                  <img src={imgUrl} alt={`Scene ${idx + 1}`} loading="lazy" />
                </button>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* Story Description Modal */}
      {activeModal === 'description' && activeSession && (
        <div
          className={styles.modalBackdrop}
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null);
          }}
        >
          <section className={styles.modalCard} role="dialog" aria-modal="true">
            <div className={styles.modalHead}>
              <h2>{ui(lang, 'storyDescription')}</h2>
              <button type="button" className={styles.modalClose} onClick={() => setActiveModal(null)}>
                ×
              </button>
            </div>
            <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start' }}>
              <img
                src={activeSession.coverImage}
                alt={activeSession.title}
                style={{ width: 92, height: 136, borderRadius: 12, objectFit: 'cover', flexShrink: 0 }}
              />
              <div style={{ display: 'grid', gap: 6 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: 16 }}>{activeSession.title}</strong>
                  <span className={(isSessionSafeMode(activeSession, settings) || !adultVerified) ? styles.modeBadgeSafe : styles.modeBadgeMature}>
                    {(isSessionSafeMode(activeSession, settings) || !adultVerified) ? 'Safe Mode' : '21+'}
                  </span>
                </div>
                <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5 }}>{activeSession.description}</p>
                {activeSession.storySetting && (
                  <p className="muted" style={{ margin: 0, fontSize: 12.5 }}>
                    <strong>{ui(lang, 'storySettingLabel')}:</strong> {activeSession.storySetting}
                  </p>
                )}
                {activeSession.customPrompt && (
                  <p className="muted" style={{ margin: 0, fontSize: 12.5 }}>
                    <strong>{ui(lang, 'worldNoteLabel')}:</strong> {activeSession.customPrompt}
                  </p>
                )}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 4, fontSize: 12 }}>
                  <span style={{ color: 'var(--lav)' }}>{ui(lang, 'turnLabel')} {activeSession.turns}</span>
                  <span>·</span>
                  <span style={{ color: 'var(--pink)' }}>{ui(lang, 'affection')} {activeSession.affection}%</span>
                  <span>·</span>
                  <span style={{ color: authUser ? 'var(--success)' : 'var(--muted)' }}>
                    {authUser ? `${ui(lang, 'cloudSyncOn')} (${authUser.displayName})` : ui(lang, 'guestLocalStorage')}
                  </span>
                </div>
              </div>
            </div>
            {activeSession.characters && activeSession.characters.length > 0 && (
              <div className={styles.creatorSection}>
                <div className={styles.creatorSectionHead}>
                  <span>{ui(lang, 'charactersSectionLabel')}</span>
                </div>
                <div style={{ display: 'grid', gap: 8 }}>
                  {activeSession.characters.map((ch, idx) => (
                    <div key={`${ch.name}-${idx}`} className={styles.charCard}>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>
                        {ch.name || `${ui(lang, 'characterPrefix')} #${idx + 1}`}
                        {ch.role ? <span className="muted" style={{ fontWeight: 400 }}> · {ch.role}</span> : null}
                        {(ch.gender || ch.age) && (
                          <span className="muted" style={{ fontWeight: 400, fontSize: 12 }}>
                            {' '}({[ch.gender, ch.age].filter(Boolean).join(', ')})
                          </span>
                        )}
                      </div>
                      {ch.traits && ch.traits.length > 0 && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                          {ch.traits.map((tr) => (
                            <span key={tr} className={styles.memoryBadge}>{tr}</span>
                          ))}
                        </div>
                      )}
                      {ch.appearance && (
                        <p className="muted" style={{ margin: 0, fontSize: 12, lineHeight: 1.4 }}>
                          🎨 {ch.appearance}
                        </p>
                      )}
                      {ch.details && (
                        <p className="muted" style={{ margin: 0, fontSize: 12.5, lineHeight: 1.45 }}>
                          {ch.details}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className={styles.btnGhost}
                onClick={() => {
                  setEditTitle(activeSession.title);
                  setEditSetting(activeSession.storySetting || '');
                  setEditDesc(activeSession.description);
                  setEditPrompt(activeSession.customPrompt || '');
                  setEditContentMode((isSessionSafeMode(activeSession, settings) || !adultVerified) ? 'safe' : 'mature21');
                  setActiveModal('edit');
                }}
              >
                {ui(lang, 'editDetails')}
              </button>
              <button type="button" className={styles.btnPrimary} onClick={() => setActiveModal(null)}>
                {ui(lang, 'closeLabel')}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Edit Story Details Modal */}
      {activeModal === 'edit' && activeSession && (
        <div
          className={styles.modalBackdrop}
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null);
          }}
        >
          <form className={styles.modalCard} onSubmit={handleSaveEdit}>
            <div className={styles.modalHead}>
              <h2>{ui(lang, 'editDetails')}</h2>
              <button type="button" className={styles.modalClose} onClick={() => setActiveModal(null)}>
                ×
              </button>
            </div>
            <div className={styles.field}>
              <label htmlFor="edit-story-title">{ui(lang, 'storyTitleLabel')}</label>
              <input
                id="edit-story-title"
                className={styles.fieldInput}
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                required
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="edit-story-setting">{ui(lang, 'storySettingLabel')}</label>
              <textarea
                id="edit-story-setting"
                className={styles.fieldInput}
                rows={2}
                value={editSetting}
                onChange={(e) => setEditSetting(e.target.value)}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="edit-story-desc">{ui(lang, 'premiseLabel')}</label>
              <textarea
                id="edit-story-desc"
                className={styles.fieldInput}
                rows={3}
                value={editDesc}
                onChange={(e) => setEditDesc(e.target.value)}
              />
            </div>
            <div className={styles.field}>
              <label htmlFor="edit-story-prompt">{ui(lang, 'worldRulesLabel')}</label>
              <textarea
                id="edit-story-prompt"
                className={styles.fieldInput}
                rows={2}
                value={editPrompt}
                onChange={(e) => setEditPrompt(e.target.value)}
              />
            </div>
            <div className={styles.field}>
              <label>{ui(lang, 'contentRatingLabel')}</label>
              <div className={styles.contentModeGrid} role="radiogroup" aria-label={ui(lang, 'contentRatingLabel')}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={editContentMode === 'safe'}
                  className={`${styles.contentModeCard} ${editContentMode === 'safe' ? styles.contentModeCardSafeActive : ''}`}
                  onClick={() => setEditContentMode('safe')}
                >
                  <div className={styles.contentModeTop}>
                    <span className={`${styles.checkBoxIcon} ${editContentMode === 'safe' ? styles.checkBoxChecked : ''}`} aria-hidden="true">
                      {editContentMode === 'safe' ? '✓' : ''}
                    </span>
                    <span className={styles.modeBadgeSafe}>SFW</span>
                  </div>
                  <strong className={styles.modeTitle}>{ui(lang, 'safeModeOptionTitle')}</strong>
                  <span className={styles.modeDesc}>{ui(lang, 'safeModeOptionDesc')}</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={editContentMode === 'mature21'}
                  className={`${styles.contentModeCard} ${editContentMode === 'mature21' ? styles.contentModeCardMatureActive : ''}`}
                  onClick={() => void requestMatureMode(setEditContentMode)}
                >
                  <div className={styles.contentModeTop}>
                    <span className={`${styles.checkBoxIcon} ${editContentMode === 'mature21' ? styles.checkBoxCheckedMature : ''}`} aria-hidden="true">
                      {editContentMode === 'mature21' ? '✓' : ''}
                    </span>
                    <span className={styles.modeBadgeMature}>21+</span>
                  </div>
                  <strong className={styles.modeTitle}>{ui(lang, 'matureOptionTitle')}</strong>
                  <span className={styles.modeDesc}>{ui(lang, 'matureOptionDesc')}</span>
                </button>
              </div>
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className={styles.btnGhost} onClick={() => setActiveModal(null)}>
                {ui(lang, 'cancel')}
              </button>
              <button type="submit" className={styles.btnPrimary}>
                {ui(lang, 'saveLabel')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Live Chat Display Settings Modal */}
      {activeModal === 'display' && (
        <div
          className={styles.modalBackdrop}
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null);
          }}
        >
          <section className={styles.modalCard} role="dialog" aria-modal="true">
            <div className={styles.modalHead}>
              <h2>{ui(lang, 'chatDisplaySettings')}</h2>
              <button type="button" className={styles.modalClose} onClick={() => setActiveModal(null)}>
                ×
              </button>
            </div>

            <div className={styles.field}>
              <label>{ui(lang, 'displayStyleLabel')}</label>
              <div className={styles.segmented}>
                <button
                  type="button"
                  className={`${styles.segBtn} ${cd.style === 'chat' ? styles.segBtnActive : ''}`}
                  onClick={() => handleUpdateDisplay({ style: 'chat' })}
                >
                  {ui(lang, 'chatBubblesLabel')}
                </button>
                <button
                  type="button"
                  className={`${styles.segBtn} ${cd.style === 'novel' ? styles.segBtnActive : ''}`}
                  onClick={() => handleUpdateDisplay({ style: 'novel' })}
                >
                  {ui(lang, 'novelProseLabel')}
                </button>
              </div>
            </div>

            <div className={styles.field}>
              <label htmlFor="disp-text-size">{ui(lang, 'textSizeLabel')}: {cd.textSize}</label>
              <input
                id="disp-text-size"
                type="range"
                min={1}
                max={5}
                value={cd.textSize}
                onChange={(e) => handleUpdateDisplay({ textSize: Number(e.target.value) })}
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="disp-line-spacing">{ui(lang, 'lineSpacingLabel')}: {cd.lineSpacing}</label>
              <input
                id="disp-line-spacing"
                type="range"
                min={1}
                max={5}
                value={cd.lineSpacing}
                onChange={(e) => handleUpdateDisplay({ lineSpacing: Number(e.target.value) })}
              />
            </div>

            <div className={styles.field}>
              <label htmlFor="disp-img-size">{ui(lang, 'imageSizeLabel')}: {cd.imageSize}</label>
              <input
                id="disp-img-size"
                type="range"
                min={1}
                max={5}
                value={cd.imageSize}
                onChange={(e) => handleUpdateDisplay({ imageSize: Number(e.target.value) })}
              />
            </div>

            <label className={styles.displayOptionRow} style={{ cursor: 'pointer' }}>
              <span>{ui(lang, 'alwaysShowAssetsLabel')}</span>
              <input
                type="checkbox"
                checked={cd.alwaysShowAssets}
                onChange={(e) => handleUpdateDisplay({ alwaysShowAssets: e.target.checked })}
              />
            </label>

            <label className={styles.displayOptionRow} style={{ cursor: 'pointer' }}>
              <span>{ui(lang, 'ambientBackdropLabel')}</span>
              <input
                type="checkbox"
                checked={cd.backgroundEffect}
                onChange={(e) => handleUpdateDisplay({ backgroundEffect: e.target.checked })}
              />
            </label>

            <label className={styles.displayOptionRow} style={{ cursor: 'pointer' }}>
              <span>{ui(lang, 'generateIllustrationsLabel')}</span>
              <input type="checkbox" checked={settings.imageGen} onChange={toggleImageGen} />
            </label>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 }}>
              <Link href="/profile/" className="muted" style={{ fontSize: 12.5, textDecoration: 'underline' }}>
                {ui(lang, 'moreSettingsProfile')}
              </Link>
              <button type="button" className={styles.btnPrimary} onClick={() => setActiveModal(null)}>
                {ui(lang, 'done')}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Restart Current Chat Modal */}
      {activeModal === 'restartChat' && activeSession && (
        <div
          className={styles.modalBackdrop}
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null);
          }}
        >
          <section className={styles.modalCard} role="dialog" aria-modal="true">
            <div className={styles.modalHead}>
              <h2>{ui(lang, 'startNewChat')}</h2>
              <button type="button" className={styles.modalClose} onClick={() => setActiveModal(null)}>
                ×
              </button>
            </div>
            <p style={{ margin: 0, fontSize: 13.5, lineHeight: 1.5 }}>
              {ui(lang, 'resetStoryConfirmPrefix')} <strong>{activeSession.title}</strong>{' '}
              {ui(lang, 'resetStoryConfirmSuffix')}
            </p>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className={styles.btnGhost} onClick={() => setActiveModal(null)}>
                {ui(lang, 'cancel')}
              </button>
              <button
                type="button"
                className={styles.btnPrimary}
                disabled={busy}
                onClick={() => void handleRestartStory()}
              >
                {ui(lang, 'resetAndStartFresh')}
              </button>
            </div>
          </section>
        </div>
      )}

      {/* Report Modal */}
      {activeModal === 'report' && activeSession && (
        <div
          className={styles.modalBackdrop}
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null);
          }}
        >
          <form
            className={styles.modalCard}
            onSubmit={async (e) => {
              e.preventDefault();
              const reportText = [
                `${ui(lang, 'reportStoryLabel')}: ${activeSession.title}`,
                `${ui(lang, 'reportReason')}: ${ui(lang, REPORT_REASON_KEYS[reportReason])}`,
                reportNote.trim(),
              ].filter(Boolean).join('\n');
              try {
                await navigator.clipboard.writeText(reportText);
                setActiveModal(null);
                setReportNote('');
                window.dispatchEvent(new CustomEvent('site-notice', { detail: ui(lang, 'reportCopied') }));
              } catch {
                window.dispatchEvent(new CustomEvent('site-notice', { detail: ui(lang, 'reportCopyFailed') }));
              }
            }}
          >
            <div className={styles.modalHead}>
              <h2>{ui(lang, 'reportStoryIssue')}</h2>
              <button type="button" className={styles.modalClose} onClick={() => setActiveModal(null)}>
                ×
              </button>
            </div>
            <p className="muted" style={{ margin: '0 0 12px', fontSize: 12.5 }}>{ui(lang, 'reportCopyHint')}</p>
            <div className={styles.field}>
              <label htmlFor="report-reason">{ui(lang, 'reportReason')}</label>
              <select
                id="report-reason"
                className={styles.fieldInput}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value as keyof typeof REPORT_REASON_KEYS)}
              >
                <option value="inaccurate">{ui(lang, 'reportCategoryInaccurate')}</option>
                <option value="broken">{ui(lang, 'reportCategoryBroken')}</option>
                <option value="safety">{ui(lang, 'reportCategorySafety')}</option>
                <option value="other">{ui(lang, 'reportCategoryOther')}</option>
              </select>
            </div>
            <div className={styles.field}>
              <label htmlFor="report-note">{ui(lang, 'reportDetailsOptional')}</label>
              <textarea
                id="report-note"
                className={styles.fieldInput}
                rows={3}
                placeholder={ui(lang, 'reportPlaceholder')}
                value={reportNote}
                onChange={(e) => setReportNote(e.target.value)}
              />
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button type="button" className={styles.btnGhost} onClick={() => setActiveModal(null)}>
                {ui(lang, 'cancel')}
              </button>
              <button type="submit" className={styles.btnPrimary}>
                {ui(lang, 'copyText')}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Scene Lightbox */}
      {lightboxUrl && (
        <div className={styles.modalBackdrop} onClick={() => setLightboxUrl(null)}>
          <img className={styles.lightboxImg} src={lightboxUrl} alt="Scene illustration preview" />
        </div>
      )}

      {/* Memory Vault Modal */}
      {activeModal === 'memory' && activeSession && (
        <div
          className={styles.modalBackdrop}
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null);
          }}
        >
          <section className={`${styles.modalCard} ${styles.modalWide}`} role="dialog" aria-modal="true">
            <div className={styles.modalHead}>
              <h2>🧠 {ui(lang, 'memoryVaultTitle')} ({(activeSession.memoryVault || []).length})</h2>
              <button type="button" className={styles.modalClose} onClick={() => setActiveModal(null)}>
                ×
              </button>
            </div>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              {ui(lang, 'memoryVaultDesc')}
            </p>
            <form className={styles.memoryForm} onSubmit={handleAddMemoryFact}>
              <div className={styles.memoryCatRow}>
                {(['fact', 'promise', 'secret', 'item'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`${styles.memoryCatChip} ${newMemoryCat === cat ? styles.memoryCatActive : ''}`}
                    onClick={() => setNewMemoryCat(cat)}
                  >
                    {memoryCategoryLabel(cat)}
                  </button>
                ))}
              </div>
              <div className={styles.memoryInputRow}>
                <input
                  className={styles.fieldInput}
                  placeholder={ui(lang, 'addMemoryPlaceholder')}
                  value={newMemoryText}
                  onChange={(e) => setNewMemoryText(e.target.value)}
                />
                <button type="submit" className={styles.btnPrimary} disabled={!newMemoryText.trim()}>
                  {ui(lang, 'addMemoryBtn')}
                </button>
              </div>
            </form>
            {(activeSession.memoryVault || []).length === 0 ? (
              <p className="muted" style={{ margin: '6px 0 0', fontSize: 13 }}>
                {ui(lang, 'emptyMemoryVault')}
              </p>
            ) : (
              <div className={styles.memoryList}>
                {(activeSession.memoryVault || []).map((fact) => (
                  <div key={fact.id} className={styles.memoryItem}>
                    <div className={styles.memoryItemHead}>
                      <span className={styles.memoryBadge}>{memoryCategoryLabel(fact.category)}</span>
                      {typeof fact.turn === 'number' && fact.turn > 0 && (
                        <span className="muted" style={{ fontSize: 11.5 }}>
                          {ui(lang, 'turnLabel')} {fact.turn}
                        </span>
                      )}
                      <div className={styles.memoryItemActions}>
                        <button
                          type="button"
                          className={`${styles.memoryActionBtn} ${fact.pinned ? styles.memoryActionPinned : ''}`}
                          onClick={() => handleTogglePinMemory(fact.id)}
                          aria-label={fact.pinned ? ui(lang, 'unpinMemoryLabel') : ui(lang, 'pinMemoryLabel')}
                          title={fact.pinned ? ui(lang, 'unpinMemoryLabel') : ui(lang, 'pinMemoryLabel')}
                        >
                          📌
                        </button>
                        <button
                          type="button"
                          className={styles.memoryActionBtn}
                          onClick={() => handleDeleteMemoryFact(fact.id)}
                          aria-label={ui(lang, 'deleteMemoryLabel')}
                          title={ui(lang, 'deleteMemoryLabel')}
                        >
                          ×
                        </button>
                      </div>
                    </div>
                    <p className={styles.memoryText}>{fact.text}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* Relationships & Endings Modal */}
      {activeModal === 'relationships' && activeSession && (
        <div
          className={styles.modalBackdrop}
          onClick={(e) => {
            if (e.target === e.currentTarget) setActiveModal(null);
          }}
        >
          <section className={`${styles.modalCard} ${styles.modalWide}`} role="dialog" aria-modal="true">
            <div className={styles.modalHead}>
              <h2>💜 {ui(lang, 'relationshipsAndEndings')}</h2>
              <button type="button" className={styles.modalClose} onClick={() => setActiveModal(null)}>
                ×
              </button>
            </div>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>
              {ui(lang, 'relationshipsModalDesc')}
            </p>

            {(activeSession.relationships || []).length > 0 && (
              <div className={styles.relationGrid}>
                {(activeSession.relationships || []).map((rel) => (
                  <div key={rel.name} className={styles.relationCard}>
                    <div className={styles.relationHead}>
                      <strong>{rel.name}</strong>
                      <span className={styles.relationStage}>{rel.stage}</span>
                    </div>
                    <div className={styles.meterRow}>
                      <span>{ui(lang, 'affection')}</span>
                      <span>{rel.affection}%</span>
                    </div>
                    <div className={styles.meterTrack}>
                      <div className={styles.meterFillAffection} style={{ width: `${rel.affection}%` }} />
                    </div>
                    <div className={styles.meterRow}>
                      <span>{ui(lang, 'trustLabel')}</span>
                      <span>{rel.trust}%</span>
                    </div>
                    <div className={styles.meterTrack}>
                      <div className={styles.meterFillTrust} style={{ width: `${rel.trust}%` }} />
                    </div>
                    <div className={styles.meterRow}>
                      <span>{ui(lang, 'tensionLabel')}</span>
                      <span>{rel.tension}%</span>
                    </div>
                    <div className={styles.meterTrack}>
                      <div className={styles.meterFillTension} style={{ width: `${rel.tension}%` }} />
                    </div>
                    {rel.notes && <p className={styles.relationNote}>{rel.notes}</p>}
                  </div>
                ))}
              </div>
            )}

            <div className={styles.endingsSection}>
              <h3 className={styles.endingsHeading}>
                🏆 {ui(lang, 'unlockedEndingsTitle')} ({(activeSession.unlockedEndings || []).length})
              </h3>
              {(activeSession.unlockedEndings || []).length === 0 ? (
                <p className="muted" style={{ margin: 0, fontSize: 12.5 }}>
                  {ui(lang, 'noEndingsUnlockedYet')}
                </p>
              ) : (
                <div className={styles.endingList}>
                  {(activeSession.unlockedEndings || []).map((ending) => (
                    <div key={ending.id} className={styles.endingCard}>
                      <div className={styles.endingTop}>
                        <span className={styles.endingTierBadge}>{endingTierLabel(ending.tier)}</span>
                        <span className="muted" style={{ fontSize: 11.5 }}>
                          {ui(lang, 'turnLabel')} {ending.turn}
                        </span>
                      </div>
                      <strong className={styles.endingTitle}>{ending.title}</strong>
                      {ending.characterName && (
                        <span className={styles.endingCharTag}>{ending.characterName}</span>
                      )}
                      <p className={styles.endingSummary}>{ending.summary}</p>
                    </div>
                  ))}
                </div>
              )}
              <p className="muted" style={{ margin: '6px 0 0', fontSize: 12 }}>
                {ui(lang, 'milestoneHintText')}
              </p>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
