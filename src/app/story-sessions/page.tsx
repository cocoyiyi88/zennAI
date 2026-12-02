'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import styles from './StorySessions.module.css';
import {
  DEFAULT_AI_SETTINGS,
  deleteSession,
  generateStoryTurn,
  loadAiSettings,
  loadSessions,
  makeSessionId,
  pollinationsImageUrl,
  saveAiSettings,
  SESSIONS_EVENT,
  SETTINGS_EVENT,
  upsertSession,
  type AiSettings,
  type ChatMessage,
  type StorySession,
} from '../lib/storyEngine';
import { AUTH_EVENT, getCurrentUser, loadCachedUser, type AuthUserSummary } from '../lib/supabaseClient';

export default function StorySessionsPage() {
  const [sessions, setSessions] = useState<StorySession[]>([]);
  const [activeId, setActiveId] = useState<string>('');
  const [settings, setSettings] = useState<AiSettings>(DEFAULT_AI_SETTINGS);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [showCreator, setShowCreator] = useState(false);
  const [customTitle, setCustomTitle] = useState('');
  const [customDesc, setCustomDesc] = useState('');
  const [customPrompt, setCustomPrompt] = useState('');
  const [ready, setReady] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUserSummary | null>(null);
  const listEndRef = useRef<HTMLDivElement | null>(null);

  const activeSession = sessions.find((s) => s.id === activeId) ?? sessions[0] ?? null;

  const runTurn = async (session: StorySession, userText: string, appendUserMsg: boolean, currentSettings: AiSettings) => {
    setBusy(true);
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
      setSessions(upsertSession(working));
    }

    const res = await generateStoryTurn({
      session: working,
      userInput: userText,
      settings: currentSettings,
    });

    const aiMsg: ChatMessage = {
      id: `a-${Date.now()}`,
      role: 'assistant',
      text: res.reply,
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
      affection: Math.min(100, working.affection + (appendUserMsg ? 4 : 0)),
      updatedAt: Date.now(),
    };
    setSessions(upsertSession(updated));
    setActiveId(updated.id);
    setBusy(false);
  };

  useEffect(() => {
    const loadedSettings = loadAiSettings();
    setSettings(loadedSettings);
    const existing = loadSessions();
    setSessions(existing);

    const params = new URLSearchParams(window.location.search);
    const idParam = params.get('id');
    const titleParam = params.get('title');
    const descParam = params.get('desc') || 'Interactive AI story world.';
    const imageParam = params.get('image') || pollinationsImageUrl(titleParam || 'dark webtoon fantasy cover', 640, 880);

    if (idParam) {
      const found = existing.find((s) => s.id === idParam);
      if (found) setActiveId(found.id);
    } else if (titleParam) {
      const targetId = makeSessionId(titleParam);
      const found = existing.find((s) => s.id === targetId);
      if (found) {
        setActiveId(found.id);
      } else {
        const fresh: StorySession = {
          id: targetId,
          title: titleParam,
          description: descParam,
          coverImage: imageParam,
          messages: [],
          turns: 0,
          affection: 15,
          updatedAt: Date.now(),
        };
        setSessions(upsertSession(fresh));
        setActiveId(fresh.id);
        void runTurn(fresh, `Mulai adegan pembuka untuk cerita "${titleParam}".`, false, loadedSettings);
      }
      window.history.replaceState({}, '', '/story-sessions/');
    } else if (existing.length > 0) {
      setActiveId(existing[0].id);
    }
    setReady(true);

    const refreshSessions = () => {
      const updatedList = loadSessions();
      setSessions(updatedList);
      if (updatedList.length > 0) {
        setActiveId((prev) => prev || updatedList[0].id);
      }
    };
    const refreshSettings = () => setSettings(loadAiSettings());
    const refreshAuth = () => {
      void getCurrentUser().then((u) => setAuthUser(u));
    };
    const openSessionEvent = (event: Event) => {
      const sid = (event as CustomEvent<string>).detail;
      if (sid) setActiveId(sid);
    };
    setAuthUser(loadCachedUser());
    refreshAuth();
    window.addEventListener(SESSIONS_EVENT, refreshSessions);
    window.addEventListener(SETTINGS_EVENT, refreshSettings);
    window.addEventListener(AUTH_EVENT, refreshAuth);
    window.addEventListener('zenn-open-session', openSessionEvent);
    return () => {
      window.removeEventListener(SESSIONS_EVENT, refreshSessions);
      window.removeEventListener(SETTINGS_EVENT, refreshSettings);
      window.removeEventListener(AUTH_EVENT, refreshAuth);
      window.removeEventListener('zenn-open-session', openSessionEvent);
    };
  }, []);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeSession?.messages.length, busy]);

  const handleSend = async (textToSend?: string) => {
    const clean = (textToSend ?? input).trim();
    if (!clean || !activeSession || busy) return;
    if (!textToSend) setInput('');
    await runTurn(activeSession, clean, true, settings);
  };

  const handleCreateCustom = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = customTitle.trim();
    const desc = customDesc.trim() || 'Cerita interaktif kustom buatanmu.';
    if (!title || busy) return;
    const cover = pollinationsImageUrl(`${title}, ${desc}, anime webtoon character portrait`, 640, 880);
    const fresh: StorySession = {
      id: `${makeSessionId(title)}-${Date.now().toString(36)}`,
      title,
      description: desc,
      coverImage: cover,
      customPrompt: customPrompt.trim() || undefined,
      messages: [],
      turns: 0,
      affection: 10,
      updatedAt: Date.now(),
    };
    setSessions(upsertSession(fresh));
    setActiveId(fresh.id);
    setShowCreator(false);
    setCustomTitle('');
    setCustomDesc('');
    setCustomPrompt('');
    await runTurn(fresh, `Mulai adegan pembuka untuk cerita "${title}".`, false, settings);
  };

  const toggleImageGen = () => {
    const next = { ...settings, imageGen: !settings.imageGen };
    setSettings(next);
    saveAiSettings(next);
  };

  const lastAssistant = [...(activeSession?.messages ?? [])].reverse().find((m) => m.role === 'assistant');
  const cd = settings.chatDisplay;
  const activeProfile = settings.chatProfiles?.find((p) => p.id === settings.activeProfileId) || settings.chatProfiles?.[0];
  const playerDisplayName = activeProfile?.name || settings.personaName;
  const msgFontSize = `${12 + cd.textSize * 1.1}px`;
  const msgLineHeight = 1.2 + cd.lineSpacing * 0.16;
  const sceneMaxWidth = `${35 + cd.imageSize * 13}%`;

  if (!ready) {
    return <div className="width sessions-page"><h1 className="title">Chat</h1></div>;
  }

  return (
    <div className={`width sessions-page ${styles.sessionsWrap}`}>
      <div className={styles.topHeader}>
        <h1 className="title" style={{ margin: 0 }}>Chat</h1>
        <div className={styles.topActions}>
          {authUser ? (
            <Link href="/profile/" className={styles.btnGhost} style={{ textDecoration: 'none', borderColor: '#22c55e55', color: '#86efac' }}>
              Cloud Sync ON
            </Link>
          ) : (
            <Link href="/login/?next=/story-sessions/" className={styles.btnGhost} style={{ textDecoration: 'none', borderColor: '#6751ff66', color: '#c4b5fd' }}>
              Sign in to sync
            </Link>
          )}
          <button type="button" className={styles.btnGhost} onClick={toggleImageGen}>
            {settings.imageGen ? 'Scene Images: ON' : 'Scene Images: OFF'}
          </button>
          <button type="button" className={styles.btnPrimary} onClick={() => setShowCreator(!showCreator)}>
            {showCreator ? 'Close Creator' : '+ Create Custom Story'}
          </button>
          <Link href="/profile/" className={styles.btnGhost} style={{ textDecoration: 'none' }}>
            AI Settings
          </Link>
        </div>
      </div>

      {showCreator && (
        <form className={styles.creatorCard} onSubmit={handleCreateCustom}>
          <strong style={{ fontSize: 15 }}>Buat Cerita &amp; Karakter AI Baru (Cover Otomatis)</strong>
          <input
            className={styles.creatorInput}
            placeholder="Judul cerita (mis. Midnight Rooftop Confession)"
            value={customTitle}
            onChange={(e) => setCustomTitle(e.target.value)}
            required
          />
          <input
            className={styles.creatorInput}
            placeholder="Premis singkat (mis. Bertemu mantan rival di atap gedung saat hujan)"
            value={customDesc}
            onChange={(e) => setCustomDesc(e.target.value)}
          />
          <textarea
            className={styles.creatorInput}
            rows={2}
            placeholder="Sifat karakter / aturan dunia (opsional)"
            value={customPrompt}
            onChange={(e) => setCustomPrompt(e.target.value)}
          />
          <div style={{ display: 'flex', gap: 10 }}>
            <button type="submit" className={styles.btnPrimary} disabled={busy}>
              Generate Cover &amp; Start Story
            </button>
          </div>
        </form>
      )}

      {sessions.length === 0 ? (
        <main className="center" role="main">
          <section className="empty">
            <svg className="empty-art" viewBox="0 0 48 40" fill="none" role="img" aria-label="Empty chat inbox">
              <path d="M8 5h32l7 13v18H1V18L8 5Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
              <path d="m2 18 10 1 4 6h16l4-6 10-1" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round" />
            </svg>
            <h2>No chats yet</h2>
            <p className="muted">Pick any story on Home or create your own above to start AI chat + image generation.</p>
            <div className="empty-actions" style={{ display: 'flex', gap: 10, justifyContent: 'center' }}>
              <Link className="primary" href="/" style={{ padding: '10px 18px', borderRadius: 10, textDecoration: 'none' }}>Go to Home</Link>
              <button type="button" className={styles.btnGhost} onClick={() => setShowCreator(true)}>Create Story</button>
            </div>
          </section>
        </main>
      ) : (
        <div className={styles.layoutGrid}>
          <aside className={styles.sessionList} aria-label="Saved story sessions">
            {sessions.map((s) => (
              <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <button
                  type="button"
                  className={`${styles.sessionItem} ${activeSession?.id === s.id ? styles.sessionItemActive : ''}`}
                  onClick={() => setActiveId(s.id)}
                >
                  <img className={styles.sessionThumb} src={s.coverImage} alt="" />
                  <div className={styles.sessionMeta}>
                    <span className={styles.sessionTitle}>{s.title}</span>
                    <span className={styles.sessionSub}>Turn {s.turns} · Affection {s.affection}%</span>
                  </div>
                </button>
                <button
                  type="button"
                  aria-label={`Delete ${s.title}`}
                  onClick={() => {
                    const remaining = deleteSession(s.id);
                    setSessions(remaining);
                    if (activeId === s.id) setActiveId(remaining[0]?.id || '');
                  }}
                  style={{ background: 'transparent', border: 0, color: '#ffffff66', cursor: 'pointer', padding: '6px 8px' }}
                >
                  ×
                </button>
              </div>
            ))}
          </aside>

          {activeSession && (
            <section className={styles.chatPane} aria-label="Active story conversation">
              <div className={styles.chatHeader}>
                <div className={styles.chatHeaderInfo}>
                  <img className={styles.sessionThumb} src={activeSession.coverImage} alt={activeSession.title} />
                  <div>
                    <h2>{activeSession.title}</h2>
                    <p>{activeSession.description}</p>
                  </div>
                </div>
                <span style={{ fontSize: 12, color: '#a5b4fc', whiteSpace: 'nowrap' }}>
                  ♥ {activeSession.affection}% · Turn {activeSession.turns}
                </span>
              </div>

              <div
                className={styles.messages}
                style={{
                  background: cd.backgroundEffect
                    ? 'radial-gradient(circle at top right, #6751ff14, transparent 55%)'
                    : 'transparent',
                }}
              >
                {activeSession.messages.map((m) => (
                  <div
                    key={m.id}
                    className={
                      m.role === 'user'
                        ? styles.msgUser
                        : cd.style === 'novel'
                          ? styles.msgNovel
                          : styles.msgAssistant
                    }
                    style={{ fontSize: msgFontSize, lineHeight: msgLineHeight }}
                  >
                    {m.role === 'assistant' && m.imageUrl && cd.alwaysShowAssets && (
                      <img
                        className={styles.sceneImg}
                        style={{ maxWidth: sceneMaxWidth }}
                        src={m.imageUrl}
                        alt={m.imagePrompt || activeSession.title}
                        loading="lazy"
                        onError={(e) => { e.currentTarget.style.display = 'none'; }}
                      />
                    )}
                    <div style={{ whiteSpace: 'pre-wrap' }}>{m.text}</div>
                    {m.role === 'assistant' && m.modelUsed && (
                      <div className={styles.msgMeta}>
                        {m.isFallback ? 'Offline narrator fallback' : `AI: ${m.modelUsed}`}
                      </div>
                    )}
                  </div>
                ))}
                {busy && (
                  <div className={styles.msgAssistant}>
                    <em>Merangkai kelanjutan cerita &amp; ilustrasi adegan...</em>
                  </div>
                )}
                <div ref={listEndRef} />
              </div>

              {lastAssistant?.suggestions && lastAssistant.suggestions.length > 0 && (
                <div className={styles.suggestions}>
                  {lastAssistant.suggestions.map((opt, idx) => (
                    <button
                      key={`${idx}-${opt}`}
                      type="button"
                      disabled={busy}
                      className={styles.suggestionBtn}
                      onClick={() => void handleSend(opt)}
                    >
                      {String.fromCharCode(65 + idx)}. {opt}
                    </button>
                  ))}
                </div>
              )}

              <form
                className={styles.composer}
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSend();
                }}
              >
                <input
                  className={styles.composerInput}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={`Ketik dialog atau aksimu sebagai ${playerDisplayName}...`}
                  disabled={busy}
                />
                <button type="submit" className={styles.btnPrimary} disabled={busy || !input.trim()}>
                  {busy ? 'Sending...' : 'Send'}
                </button>
              </form>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
