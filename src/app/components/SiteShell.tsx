'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  allStories,
  filterStoriesByPreference,
  openStoryPreview,
  STORY_PREVIEW_EVENT,
  toDynamicStories,
  type Story,
} from './StoryCatalog';
import { fetchDynamicCatalogStories, useDynamicCatalogStories } from '../lib/catalogSync';
import {
  formatRelativeTime,
  loadAiSettings,
  normalizeArtStyleId,
  resetInMemoryUserState,
  saveAiSettings,
  useAiSettings,
  useStorySessions,
  type StoryPreference,
} from '../lib/storyEngine';
import { localizeStoryDescription, ui, useAppLanguage, type UiKey } from '../lib/i18n';
import {
  AUTH_EVENT,
  emitAuthChanged,
  getCurrentUser,
  getSupabaseClient,
  loadCachedUser,
  saveCachedUser,
  toUserSummary,
  useCachedAuthUser,
} from '../lib/supabaseClient';
import { syncCloudOnLogin } from '../lib/cloudSync';
import { markAppHydrated, useIsClient } from '../lib/clientHydration';

const routeMeta: Array<{ href: string; key: UiKey; icon: string }> = [
  { href: '/', key: 'home', icon: '⌂' },
  { href: '/store/', key: 'store', icon: '✦' },
  { href: '/story-sessions/', key: 'chat', icon: '◌' },
  { href: '/profile/', key: 'profile', icon: '○' },
];
const recommendations: Array<{ nameKey: UiKey; tagKey: UiKey; image?: string; mark?: string }> = [
  { nameKey: 'prefFemaleTitle', tagKey: 'prefFemaleTag', image: '/story-art/100796011848408326.jpg' },
  { nameKey: 'prefMaleTitle', tagKey: 'prefMaleTag', image: '/story-art/100350457209165448.jpg' },
  { nameKey: 'prefAllTitle', tagKey: 'prefAllTag', mark: 'ALL' },
];

function normalizePath(path: string) {
  return path.replace(/\/+$/, '') || '/';
}

function Brand() {
  return <Link className="brand" href="/" aria-label="zennAI home"><img className="brand-mark" src="/zennai-logo.svg" alt="" width="26" height="26" /><span className="brand-name">zennAI</span></Link>;
}
function Links({ compact = false, lang }: { compact?: boolean; lang: string }) {
  const path = normalizePath(usePathname());
  const visibleRoutes = compact ? routeMeta.slice(0, 3) : routeMeta.slice(0, 2);
  const homeRoute = visibleRoutes[0];
  const restRoutes = visibleRoutes.slice(1);
  const homeTarget = normalizePath(homeRoute.href);
  return (
    <nav className="rail-links" aria-label={ui(lang, 'mainNavigation')}>
      <Link key={homeRoute.href} href={homeRoute.href} className="nav-link" aria-current={path === homeTarget ? 'page' : undefined}>
        <span className="symbol" aria-hidden="true">{homeRoute.icon}</span>
        <span className="nav-label">{ui(lang, homeRoute.key)}</span>
      </Link>
      <Link
        href="/create/"
        className="nav-link"
        aria-current={path === '/create' ? 'page' : undefined}
      >
        <span className="symbol" aria-hidden="true">+</span>
        <span className="nav-label">{ui(lang, 'createStory')}</span>
      </Link>
      {restRoutes.map((item) => {
        const target = normalizePath(item.href);
        return (
          <Link key={item.href} href={item.href} className="nav-link" aria-current={path === target ? 'page' : undefined}>
            <span className="symbol" aria-hidden="true">{item.icon}</span>
            <span className="nav-label">{ui(lang, item.key)}</span>
            {target === '/store' && path !== '/store' && <span className="store-offer">{ui(lang, 'offer')}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
const TRENDING_SEARCHES = [
  'Fantasy',
  'College Student',
  'Youth',
  'Cohabitation',
  'Obsession',
  'Childhood Friends',
  'Forbidden Love',
  'Uniform',
  'Romance',
  'Slice of Life',
];

function Search({ lang }: { lang: string }) {
  const router = useRouter();
  const settings = useAiSettings();
  const dynamicRows = useDynamicCatalogStories();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    void fetchDynamicCatalogStories();
  }, []);

  const mergedCatalog = useMemo(() => {
    const dyn = toDynamicStories(dynamicRows, lang, settings.storyPreference);
    const staticFiltered = filterStoriesByPreference(allStories, settings.storyPreference);
    if (dyn.length === 0) return staticFiltered;
    const seen = new Set(dyn.map((d) => d.title));
    return [...dyn, ...staticFiltered.filter((s) => !seen.has(s.title))];
  }, [dynamicRows, lang, settings.storyPreference]);

  useEffect(() => {
    const onPointerDown = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      window.removeEventListener('keydown', onKey);
    };
  }, []);

  const trimmed = query.trim().toLowerCase();
  const matchedStories = useMemo(() => {
    if (!trimmed) return mergedCatalog.slice(0, 3);
    return mergedCatalog
      .filter((s) => {
        const localizedDescription = localizeStoryDescription(s.title, s.description, lang);
        return `${s.title} ${localizedDescription} ${(s.tags ?? []).join(' ')}`.toLowerCase().includes(trimmed);
      })
      .slice(0, 6);
  }, [trimmed, lang, mergedCatalog]);

  return (
    <div className="search-wrap" ref={wrapRef}>
      <form
        className="search"
        role="search"
        action="/search"
        method="get"
        onSubmit={(e) => {
          e.preventDefault();
          const q = query.trim();
          setOpen(false);
          router.push(q ? `/search/?q=${encodeURIComponent(q)}` : '/search/');
        }}
      >
        <span aria-hidden="true">⌕</span>
        {!query && <span className="search-placeholder" aria-hidden="true">{ui(lang, 'searchPlaceholder')}</span>}
        <input
          name="q"
          aria-label={ui(lang, 'searchPlaceholder')}
          placeholder=" "
          autoComplete="off"
          value={query}
          onFocus={() => setOpen(true)}
          onClick={() => setOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
        />
      </form>

      {open && (
        <div className="search-dropdown" role="region" aria-label={ui(lang, 'searchSuggestions')}>
          {!trimmed ? (
            <>
              <div className="search-dd-section">
                <div className="search-dd-title">{ui(lang, 'trendingSearches')}</div>
                <div className="search-trending-grid">
                  {TRENDING_SEARCHES.map((term, idx) => (
                    <button
                      key={term}
                      type="button"
                      className="search-trending-item"
                      onClick={() => {
                        setOpen(false);
                        router.push(`/search/?q=${encodeURIComponent(term)}`);
                      }}
                    >
                      <span className="search-trending-num">{idx + 1}</span>
                      <span className="search-trending-term">{term}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="search-dd-section">
                <div className="search-dd-title">{ui(lang, 'popularStories')}</div>
                <div className="search-pop-list">
                  {matchedStories.map((story) => {
                    const desc = localizeStoryDescription(story.title, story.description, lang);
                    return (
                      <button
                        key={story.title}
                        type="button"
                        className="search-pop-item"
                        onClick={() => {
                          setOpen(false);
                          openStoryPreview({ ...story, description: desc });
                        }}
                      >
                        <img src={story.image} alt="" width="40" height="56" />
                        <div className="search-pop-copy">
                          <strong>{story.title}</strong>
                          <p>{desc}</p>
                          {(story.stats || story.comments) && (
                            <span className="search-pop-stats">
                              {story.stats ? `▧ ${story.stats}` : ''}{story.stats && story.comments ? ' · ' : ''}{story.comments ? `◌ ${story.comments}` : ''}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <div className="search-dd-section">
              <div className="search-dd-title">{ui(lang, 'matchingStories')}</div>
              <div className="search-pop-list">
                {matchedStories.map((story) => {
                  const desc = localizeStoryDescription(story.title, story.description, lang);
                  return (
                    <button
                      key={story.title}
                      type="button"
                      className="search-pop-item"
                      onClick={() => {
                        setOpen(false);
                        openStoryPreview({ ...story, description: desc });
                      }}
                    >
                      <img src={story.image} alt="" width="40" height="56" />
                      <div className="search-pop-copy">
                        <strong>{story.title}</strong>
                        <p>{desc}</p>
                      </div>
                    </button>
                  );
                })}
                {matchedStories.length === 0 && (
                  <p className="muted" style={{ margin: '6px 4px', fontSize: 12.5 }}>{ui(lang, 'noInstantMatch')}</p>
                )}
              </div>
              <button
                type="button"
                className="search-all-btn"
                onClick={() => {
                  setOpen(false);
                  router.push(`/search/?q=${encodeURIComponent(query.trim())}`);
                }}
              >
                {ui(lang, 'searchAllFor')} &ldquo;{query.trim()}&rdquo; ›
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
export function DiscoveryBar() {
  const path = normalizePath(usePathname());
  const lang = useAppLanguage();
  const links = [
    { label: ui(lang, 'featured'), href: '/' },
    { label: ui(lang, 'rankings'), href: '/discovery/AgD2Y4wXAQr7Cw/' },
    { label: ui(lang, 'newTab'), href: '/discovery/AgFh8Vi2AGBNCw/' },
    { label: ui(lang, 'genres'), href: '/discovery/AgD2ZWqFAM5WCw/' },
    { label: ui(lang, 'tags'), href: '/discovery/tags/' },
  ];
  return <div className="topbar"><nav className="toplinks" aria-label={ui(lang, 'storySections')}>{links.map((item) => { const target = normalizePath(item.href); return <Link key={item.href} href={item.href} aria-current={target === '/' ? (path === '/' ? 'page' : undefined) : (path.startsWith(target) ? 'page' : undefined)}>{item.label}</Link>; })}</nav><Search lang={lang} /></div>;
}
export function MobileHeader() {
  const lang = useAppLanguage();
  const hydrated = useIsClient();
  const authUser = useCachedAuthUser();
  useEffect(() => {
    const refresh = () => {
      void getCurrentUser();
    };
    refresh();
    window.addEventListener(AUTH_EVENT, refresh);
    return () => window.removeEventListener(AUTH_EVENT, refresh);
  }, []);
  return <header className="mobile-head"><Brand /><div style={{ display: 'flex', alignItems: 'center', gap: 10, marginLeft: 'auto' }}>{hydrated ? (authUser ? <Link href="/profile/" aria-label={ui(lang, 'accountProfile')} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 999, background: 'var(--panel)', border: '1px solid var(--line)', fontSize: 12, color: 'var(--text)' }}><img src={authUser.avatarUrl || '/zennai-avatar.svg'} alt="" width="18" height="18" style={{ borderRadius: '50%', objectFit: 'cover' }} /><span>{authUser.displayName}</span></Link> : <Link href="/login/" style={{ padding: '5px 10px', borderRadius: 999, background: '#4b36e6', color: '#fff', fontSize: 12, fontWeight: 600 }}>{ui(lang, 'signIn')}</Link>) : null}<Link className="search-trigger" style={{ marginLeft: 0 }} href="/search/" aria-label={ui(lang, 'searchPlaceholder')}>⌕<span className="search-label">{ui(lang, 'searchLabel')}</span></Link></div></header>;
}

export default function SiteShell({ children }: { children: ReactNode }) {
  const path = normalizePath(usePathname());
  const lang = useAppLanguage();
  const hydrated = useIsClient();
  const settings = useAiSettings();
  const allSessions = useStorySessions();
  const authUser = useCachedAuthUser();
  const [prefDraft, setPrefDraft] = useState<StoryPreference | null>(null);
  const [modal, setModal] = useState(false);
  const [savingPref, setSavingPref] = useState(false);
  const [previewEntry, setPreviewEntry] = useState<{ story: Story; path: string } | null>(null);
  const [previewTab, setPreviewTab] = useState<'about' | 'sample'>('about');
  const [notice, setNotice] = useState('');
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [tabletExpanded, setTabletExpanded] = useState(false);
  const [activeSessionId, setActiveSessionId] = useState<string>('');
  const lastSyncedUidRef = useRef<string | null>(null);

  const preference = prefDraft ?? settings.storyPreference;
  const previewStory = previewEntry && previewEntry.path === path ? previewEntry.story : null;

  const recentChats = useMemo(() => {
    return [...allSessions]
      .sort((a, b) => {
        if (Boolean(b.favorite) !== Boolean(a.favorite)) return b.favorite ? 1 : -1;
        return b.updatedAt - a.updatedAt;
      })
      .slice(0, 6);
  }, [allSessions]);

  useEffect(() => {
    const resolved =
      settings.theme === 'system'
        ? (window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
        : settings.theme;
    document.documentElement.dataset.theme = resolved;
  }, [settings.theme]);

  useEffect(() => {
    markAppHydrated();
    const refreshAuth = () => {
      const prevUid = loadCachedUser()?.id || null;
      void getCurrentUser().then((u) => {
        if ((u?.id || null) !== prevUid) {
          emitAuthChanged();
        }
        if (u && lastSyncedUidRef.current !== u.id) {
          lastSyncedUidRef.current = u.id;
          void syncCloudOnLogin();
        } else if (!u) {
          if (lastSyncedUidRef.current !== null) {
            resetInMemoryUserState();
          }
          lastSyncedUidRef.current = null;
        }
      });
    };
    refreshAuth();

    const open = () => {
      setPrefDraft(loadAiSettings().storyPreference);
      setModal(true);
    };
    const openPreview = (event: Event) => {
      const detail = (event as CustomEvent<Story>).detail;
      if (detail) {
        const currentPath = normalizePath(window.location.pathname);
        setPreviewEntry({ story: detail, path: currentPath });
        setPreviewTab('about');
      }
    };
    const toast = (event: Event) => {
      setNotice((event as CustomEvent<string>).detail);
      window.setTimeout(() => setNotice(''), 2800);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setModal(false);
        setPreviewEntry(null);
      }
    };
    const onActiveSession = (event: Event) => {
      const sid = (event as CustomEvent<string>).detail;
      if (typeof sid === 'string') setActiveSessionId(sid);
    };
    const onToggleLeftRail = () => {
      setDesktopCollapsed((current) => !current);
    };
    window.addEventListener('open-preferences', open);
    window.addEventListener(STORY_PREVIEW_EVENT, openPreview);
    window.addEventListener('site-notice', toast);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener(AUTH_EVENT, refreshAuth);
    window.addEventListener('zenn-active-session', onActiveSession);
    window.addEventListener('zenn-toggle-left-rail', onToggleLeftRail);

    const client = getSupabaseClient();
    const authSub = client?.auth.onAuthStateChange((_event, session) => {
      const nextUser = toUserSummary(session?.user ?? null);
      saveCachedUser(nextUser);
      if (nextUser && lastSyncedUidRef.current !== nextUser.id) {
        lastSyncedUidRef.current = nextUser.id;
        void syncCloudOnLogin();
      } else if (!nextUser) {
        if (lastSyncedUidRef.current !== null) {
          resetInMemoryUserState();
        }
        lastSyncedUidRef.current = null;
      }
      emitAuthChanged();
    });

    return () => {
      window.removeEventListener('open-preferences', open);
      window.removeEventListener(STORY_PREVIEW_EVENT, openPreview);
      window.removeEventListener('site-notice', toast);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(AUTH_EVENT, refreshAuth);
      window.removeEventListener('zenn-active-session', onActiveSession);
      window.removeEventListener('zenn-toggle-left-rail', onToggleLeftRail);
      authSub?.data.subscription.unsubscribe();
    };
  }, []);

  const isChatPage = path === '/story-sessions';
  const hideLeftRail = isChatPage && desktopCollapsed;

  useEffect(() => {
    const broadcast = () => {
      window.dispatchEvent(
        new CustomEvent('zenn-left-rail-state', {
          detail: { collapsed: desktopCollapsed, hidden: hideLeftRail },
        }),
      );
    };
    broadcast();
    window.addEventListener('zenn-request-left-rail-state', broadcast);
    return () => window.removeEventListener('zenn-request-left-rail-state', broadcast);
  }, [desktopCollapsed, hideLeftRail]);

  if (path === '/login') {
    return (
      <>
        {children}
        {notice && <div className="notice" role="status">{notice}</div>}
      </>
    );
  }

  return <div className={`shell${desktopCollapsed ? ' desktop-collapsed' : ''}${hideLeftRail ? ' chat-rail-hidden' : ''}${tabletExpanded ? ' tablet-expanded' : ''}`}>
    <header className={`rail${desktopCollapsed ? ' collapsed' : ''}`} role="banner">
      <Brand />
      <button className="sidebar-toggle desktop-sidebar-toggle" type="button" aria-label={desktopCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setDesktopCollapsed((current) => !current)}>{desktopCollapsed ? '›' : '‹'}</button>
      <Links lang={lang} />
      <div className="rail-chats">
        <div className="rail-chats-title">
          <span className="rail-chats-head"><span className="symbol" aria-hidden="true">◌</span><span>{ui(lang, 'chat')}</span></span>
          <Link href="/story-sessions/">{ui(lang, 'seeAll')}</Link>
        </div>
        {!hydrated ? (
          <span className="rail-chats-empty" style={{ opacity: 0.45 }}>{ui(lang, 'loading')}</span>
        ) : recentChats.length === 0 ? (
          <span className="rail-chats-empty">{ui(lang, 'noChats')}</span>
        ) : (
          <div className="rail-chat-list">
            {recentChats.map((s) => {
              const isActive = path === '/story-sessions' && activeSessionId === s.id;
              return (
                <Link
                  key={s.id}
                  href={`/story-sessions/?id=${encodeURIComponent(s.id)}`}
                  className={`rail-chat-item${isActive ? ' active' : ''}`}
                  onClick={() => {
                    setActiveSessionId(s.id);
                    window.dispatchEvent(new CustomEvent<string>('zenn-open-session', { detail: s.id }));
                  }}
                >
                  <img className="rail-chat-avatar" src={s.coverImage} alt="" width="34" height="34" />
                  <span className="rail-chat-meta">
                    <span className="rail-chat-title">
                      <span className="rail-chat-title-text">{s.title}</span>
                      {s.favorite && <span className="rail-chat-fav" aria-label="Favorite">★</span>}
                    </span>
                    <span className="rail-chat-time">{formatRelativeTime(s.updatedAt)}</span>
                  </span>
                </Link>
              );
            })}
          </div>
        )}
      </div>
      <div className="rail-bottom">
        {!hydrated ? (
          <div className="nav-link" style={{ opacity: 0.45 }}><span className="symbol">○</span><span className="nav-label">Profile</span></div>
        ) : authUser ? (
          <Link className="nav-link" href="/profile/" aria-current={path === '/profile' ? 'page' : undefined} title={authUser.email}>
            <img src={authUser.avatarUrl || '/zennai-avatar.svg'} alt="" width="22" height="22" style={{ borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
            <span className="nav-label" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{authUser.displayName}</span>
            <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#22c55e', flexShrink: 0 }} title="Cloud Sync ON" />
          </Link>
        ) : (
          <Link className="nav-link" href="/profile/" aria-current={path === '/profile' ? 'page' : undefined}>
            <span className="symbol">○</span>
            <span className="nav-label">{ui(lang, 'profile')}</span>
          </Link>
        )}
      </div>
    </header>
    <aside className={`tablet-rail${tabletExpanded ? ' expanded' : ''}`} role="complementary"><Brand /><button className="sidebar-toggle tablet-sidebar-toggle" type="button" aria-label={tabletExpanded ? 'Collapse sidebar' : 'Expand sidebar'} onClick={() => setTabletExpanded((current) => !current)}>{tabletExpanded ? '‹' : '›'}</button><Links compact lang={lang} /><div className="rail-bottom">{hydrated && !authUser && <Link className="nav-link" href="/login/" aria-current={path === '/login' ? 'page' : undefined}><span className="symbol" aria-hidden="true">↗</span><span className="nav-label">{ui(lang, 'signIn')}</span></Link>}<Link className="nav-link" href="/profile/" aria-current={path === '/profile' ? 'page' : undefined}><span className="symbol">○</span><span className="nav-label">{ui(lang, 'profile')}</span></Link></div></aside>
    {path !== '/' && <MobileHeader />}
    <div className="main" role="main">{path === '/' && <DiscoveryBar />}{children}</div>
    <nav className="bottom-nav" aria-label={ui(lang, 'mainNavigation')} role="navigation"><div className="bottom-inner">{routeMeta.map((item) => <Link key={item.href} href={item.href} className="nav-link" aria-current={path === normalizePath(item.href) ? 'page' : undefined}><span className="symbol" aria-hidden="true">{item.icon}</span><span className="nav-label">{ui(lang, item.key)}</span></Link>)}</div></nav>
    {modal && <div className="backdrop" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) setModal(false); }}><section className="dialog" role="dialog" aria-modal="true" aria-labelledby="preference-title"><div className="dialog-body"><button className="sheet-grip" onClick={() => setModal(false)} aria-label={ui(lang, 'closePreferences')} /><span className="eyebrow">{ui(lang, 'personalizedStorySetup')}</span><h2 id="preference-title">{ui(lang, 'recommendationTitle')}</h2><p className="muted" style={{ margin: 0 }}>{ui(lang, 'recommendationHint')}</p><div className="options">{recommendations.map((item, index) => <button key={item.nameKey} className="option" aria-pressed={preference === index} onClick={() => setPrefDraft(index as StoryPreference)}><span className="avatar">{item.image ? <img src={item.image} alt="" width="54" height="54" /> : item.mark}</span><span className="option-copy"><small>{ui(lang, item.tagKey)}</small>{ui(lang, item.nameKey)}</span>{preference === index && <span aria-hidden="true">✓</span>}</button>)}</div><div className="dialog-actions"><button className="primary" disabled={savingPref} onClick={async () => { setSavingPref(true); const latest = loadAiSettings(); await saveAiSettings({ ...latest, storyPreference: preference }); setSavingPref(false); setPrefDraft(null); setModal(false); sessionStorage.setItem('story-shelf-preference-set', 'true'); window.dispatchEvent(new CustomEvent('site-notice', { detail: `${ui(lang, 'preferenceSaved')}: ${ui(lang, (['prefFemaleTitle', 'prefMaleTitle', 'prefAllTitle'] as const)[preference])}` })); }}>{savingPref ? ui(lang, 'saving') : ui(lang, 'done')}</button></div></div></section></div>}
    {previewStory && (() => {
      const previewDesc = localizeStoryDescription(previewStory.title, previewStory.description, lang);
      const castNote = previewStory.characters?.length
        ? ` Cast: ${previewStory.characters.map((c) => `${c.name} (${c.role})`).join(', ')}.`
        : '';
      const resolvedStyle =
        previewStory.artStyle ||
        (previewStory.tags || []).map((t) => normalizeArtStyleId(t)).find(Boolean);
      const chatHref = `/story-sessions/?title=${encodeURIComponent(previewStory.title)}&desc=${encodeURIComponent(`${previewDesc}${castNote}`)}&image=${encodeURIComponent(previewStory.image)}${resolvedStyle ? `&style=${encodeURIComponent(resolvedStyle)}` : ''}`;
      return (
        <div
          className="backdrop"
          role="presentation"
          onClick={(e) => { if (e.target === e.currentTarget) setPreviewEntry(null); }}
        >
          <section className="dialog story-preview-dialog" role="dialog" aria-modal="true" aria-labelledby="story-preview-title">
            <button
              type="button"
              className="story-preview-close"
              aria-label={ui(lang, 'closeStoryPreview')}
              onClick={() => setPreviewEntry(null)}
            >
              ×
            </button>
            <div className="story-preview-grid">
              <div className="story-preview-left">
                <div className="story-preview-cover">
                  <img src={previewStory.image} alt={previewStory.title} width="320" height="480" />
                  {(previewStory.stats || previewStory.comments) && (
                    <span className="stats">
                      {previewStory.stats && <span className="stat-item"><span aria-hidden="true">▧</span>{previewStory.stats}</span>}
                      {previewStory.comments && <span className="stat-item"><span aria-hidden="true">◌</span>{previewStory.comments}</span>}
                    </span>
                  )}
                </div>
                <h2 id="story-preview-title">{previewStory.title}</h2>
                <p className="muted" style={{ margin: 0, fontSize: 13 }}>{previewDesc}</p>
                {previewStory.tags?.length ? (
                  <div className="story-preview-tags">
                    {previewStory.tags.map((t) => (
                      <Link key={t} href={`/search/?q=${encodeURIComponent(t)}`} className="chip" onClick={() => setPreviewEntry(null)}>
                        #{t}
                      </Link>
                    ))}
                  </div>
                ) : null}
                <Link className="primary story-preview-cta" href={chatHref} onClick={() => setPreviewEntry(null)}>
                  {ui(lang, 'chatForFree')}
                </Link>
              </div>

              <div className="story-preview-right">
                <div className="story-preview-tabs" role="tablist">
                  <button
                    type="button"
                    role="tab"
                    aria-selected={previewTab === 'about'}
                    onClick={() => setPreviewTab('about')}
                  >
                    {ui(lang, 'about')}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={previewTab === 'sample'}
                    onClick={() => setPreviewTab('sample')}
                  >
                    {ui(lang, 'sampleChat')}
                  </button>
                </div>

                {previewTab === 'about' ? (
                  <div className="story-preview-panel">
                    <h3>{ui(lang, 'details')}</h3>
                    <p>{lang === 'id' ? previewDesc : (previewStory.subtitle || previewDesc)}</p>
                    {previewStory.characters && previewStory.characters.length > 0 && (
                      <div style={{ display: 'grid', gap: 6 }}>
                        <strong style={{ fontSize: 12.5, color: 'var(--lav)' }}>
                          {lang === 'id' ? 'Karakter' : 'Characters'}
                        </strong>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                          {previewStory.characters.map((c, idx) => (
                            <span
                              key={`${c.name}-${idx}`}
                              style={{
                                padding: '4px 9px',
                                borderRadius: 999,
                                border: '1px solid var(--line)',
                                background: 'var(--soft)',
                                fontSize: 12,
                              }}
                            >
                              <strong>{c.name}</strong> · <span className="muted">{c.role}</span>
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                    <p className="muted">{ui(lang, 'sampleDetailsNote')}</p>
                    <div className="story-preview-meta">
                      <span>{ui(lang, 'modelDefault')}</span>
                      <span>·</span>
                      <span>{ui(lang, 'cloudSyncSupport')}</span>
                    </div>
                  </div>
                ) : (
                  <div className="story-preview-panel">
                    <h3>{ui(lang, 'sampleConversation')}</h3>
                    <div className="story-sample-bubble">
                      {previewStory.opening || (
                        <>{ui(lang, 'sampleIntroPrefix')} <strong>{previewStory.title}</strong> {ui(lang, 'sampleIntroSuffix')}</>
                      )}
                    </div>
                    {!previewStory.opening && <div className="story-sample-choices">
                      <Link href={chatHref} onClick={() => setPreviewEntry(null)}>{ui(lang, 'sampleChoiceA')}</Link>
                      <Link href={chatHref} onClick={() => setPreviewEntry(null)}>{ui(lang, 'sampleChoiceB')}</Link>
                      <Link href={chatHref} onClick={() => setPreviewEntry(null)}>{ui(lang, 'sampleChoiceC')}</Link>
                    </div>}
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      );
    })()}
    {notice && <div className="notice" role="status">{notice}</div>}
  </div>;
}
