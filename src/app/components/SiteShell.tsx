'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  loadAiSettings,
  loadSessions,
  saveAiSettings,
  SESSIONS_EVENT,
  SETTINGS_EVENT,
  STORY_PREFERENCE_LABELS,
  type StoryPreference,
  type StorySession,
} from '../lib/storyEngine';
import {
  AUTH_EVENT,
  emitAuthChanged,
  getCurrentUser,
  getSupabaseClient,
  toUserSummary,
  type AuthUserSummary,
} from '../lib/supabaseClient';
import { syncCloudOnLogin } from '../lib/cloudSync';

const routes = [
  { href: '/', label: 'Home', icon: '⌂' },
  { href: '/store', label: 'Store', icon: '✦' },
  { href: '/story-sessions', label: 'Chat', icon: '◌' },
  { href: '/profile', label: 'Profile', icon: '○' },
];
const recommendations = [
  { name: 'Stories with female characters', tag: 'Popular with male users', image: 'https://bagelchat.ai/illustrations/story-preference-female.jpg' },
  { name: 'Stories with male characters', tag: 'Popular with female users', image: 'https://bagelchat.ai/illustrations/story-preference-male.jpg' },
  { name: 'Stories anyone can enjoy', tag: 'Popular with everyone', mark: 'ALL' },
];

function normalizePath(path: string) {
  return path.replace(/\/+$/, '') || '/';
}

function Brand() {
  return <a className="brand" href="/" aria-label="zennAI home"><img className="brand-mark" src="https://bagelchat.ai/icons/logo-app.png" alt="" width="26" height="26" /><span className="brand-name" style={{ color: '#fff' }}>zennAI</span></a>;
}
function Links({ compact = false }: { compact?: boolean }) {
  const path = normalizePath(usePathname());
  return <nav className="rail-links" aria-label="Main navigation">{routes.slice(0, 3).map((item) => <a key={item.href} href={item.href} className="nav-link" aria-current={path === item.href ? 'page' : undefined}><span className="symbol" aria-hidden="true">{item.icon}</span><span className="nav-label">{item.label}</span>{item.href === '/store' && path !== '/store' && <span className="store-offer">Offer</span>}</a>)}</nav>;
}
function Search() {
  const [query, setQuery] = useState('');
  return <form className="search" role="search" action="/search" method="get"><span aria-hidden="true">⌕</span><span className="search-placeholder" aria-hidden="true">Search stories...</span><input name="q" aria-label="Search stories" placeholder=" " value={query} onChange={(event) => setQuery(event.target.value)} /></form>;
}
export function DiscoveryBar() {
  const path = normalizePath(usePathname());
  const links = [{ label: 'Featured', href: '/' }, { label: 'Rankings', href: '/discovery/AgD2Y4wXAQr7Cw' }, { label: 'New', href: '/discovery/AgFh8Vi2AGBNCw' }, { label: 'Genres', href: '/discovery/AgD2ZWqFAM5WCw' }, { label: '#Tags', href: '/discovery/tags' }];
  return <div className="topbar"><nav className="toplinks" aria-label="Story sections">{links.map((item) => <a key={item.label} href={item.href} aria-current={item.href === '/' ? (path === '/' ? 'page' : undefined) : (path.startsWith(item.href) ? 'page' : undefined)}>{item.label}</a>)}</nav><Search /></div>;
}
export function MobileHeader() {
  const [authUser, setAuthUser] = useState<AuthUserSummary | null>(null);
  useEffect(() => {
    const refresh = () => {
      void getCurrentUser().then((u) => setAuthUser(u));
    };
    refresh();
    window.addEventListener(AUTH_EVENT, refresh);
    return () => window.removeEventListener(AUTH_EVENT, refresh);
  }, []);
  return <header className="mobile-head"><Brand /><div style={{ display: 'flex', alignItems: 'center', gap: 10, marginLeft: 'auto' }}>{authUser ? <a href="/profile/" aria-label="Account profile" style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 999, background: '#202024', border: '1px solid #ffffff1a', fontSize: 12, color: '#fff' }}><img src={authUser.avatarUrl || 'https://bagelchat.ai/icons/logo-app.png'} alt="" width="18" height="18" style={{ borderRadius: '50%', objectFit: 'cover' }} /><span>{authUser.displayName}</span></a> : <a href="/login/" style={{ padding: '5px 10px', borderRadius: 999, background: '#4b36e6', color: '#fff', fontSize: 12, fontWeight: 600 }}>Sign In</a>}<a className="search-trigger" style={{ marginLeft: 0 }} href="/search" aria-label="Search stories">⌕<span className="search-label">Search</span></a></div></header>;
}

export default function SiteShell({ children }: { children: ReactNode }) {
  const path = normalizePath(usePathname());
  const [preference, setPreference] = useState<StoryPreference>(2);
  const [modal, setModal] = useState(false);
  const [notice, setNotice] = useState('');
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const [tabletExpanded, setTabletExpanded] = useState(false);
  const [recentChats, setRecentChats] = useState<StorySession[]>([]);
  const [authUser, setAuthUser] = useState<AuthUserSummary | null>(null);
  const lastSyncedUidRef = useRef<string | null>(null);

  useEffect(() => {
    const refreshChats = () => setRecentChats(loadSessions().slice(0, 4));
    const refreshPref = () => setPreference(loadAiSettings().storyPreference);
    const refreshAuth = () => {
      void getCurrentUser().then((u) => {
        setAuthUser(u);
        if (u && lastSyncedUidRef.current !== u.id) {
          lastSyncedUidRef.current = u.id;
          void syncCloudOnLogin();
        } else if (!u) {
          lastSyncedUidRef.current = null;
        }
      });
    };

    refreshChats();
    refreshPref();
    refreshAuth();

    const open = () => {
      refreshPref();
      setModal(true);
    };
    const toast = (event: Event) => { setNotice((event as CustomEvent<string>).detail); window.setTimeout(() => setNotice(''), 2800); };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setModal(false);
    };
    window.addEventListener('open-preferences', open);
    window.addEventListener('site-notice', toast);
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener(SESSIONS_EVENT, refreshChats);
    window.addEventListener(SETTINGS_EVENT, refreshPref);
    window.addEventListener(AUTH_EVENT, refreshAuth);
    window.addEventListener('storage', refreshChats);

    const client = getSupabaseClient();
    const authSub = client?.auth.onAuthStateChange((_event, session) => {
      const nextUser = toUserSummary(session?.user ?? null);
      setAuthUser(nextUser);
      if (nextUser && lastSyncedUidRef.current !== nextUser.id) {
        lastSyncedUidRef.current = nextUser.id;
        void syncCloudOnLogin();
      } else if (!nextUser) {
        lastSyncedUidRef.current = null;
      }
      emitAuthChanged();
    });

    return () => {
      window.removeEventListener('open-preferences', open);
      window.removeEventListener('site-notice', toast);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener(SESSIONS_EVENT, refreshChats);
      window.removeEventListener(SETTINGS_EVENT, refreshPref);
      window.removeEventListener(AUTH_EVENT, refreshAuth);
      window.removeEventListener('storage', refreshChats);
      authSub?.data.subscription.unsubscribe();
    };
  }, []);
  return <div className={`shell${desktopCollapsed ? ' desktop-collapsed' : ''}${tabletExpanded ? ' tablet-expanded' : ''}`}>
    <header className={`rail${desktopCollapsed ? ' collapsed' : ''}`} role="banner">
      <Brand />
      <button className="sidebar-toggle desktop-sidebar-toggle" type="button" aria-label={desktopCollapsed ? 'Expand sidebar' : 'Collapse sidebar'} onClick={() => setDesktopCollapsed((current) => !current)}>{desktopCollapsed ? '›' : '‹'}</button>
      <Links />
      <div className="rail-chats">
        <div className="rail-chats-title"><span>◌ &nbsp; Chat</span><a href="/story-sessions">See all</a></div>
        {recentChats.length === 0 ? (
          <span>No chats yet</span>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 8 }}>
            {recentChats.map((s) => (
              <a
                key={s.id}
                href={`/story-sessions/?id=${encodeURIComponent(s.id)}`}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '6px 8px',
                  borderRadius: 8,
                  background: '#ffffff0a',
                  color: '#fff',
                  fontSize: 12,
                  textDecoration: 'none',
                  overflow: 'hidden',
                }}
              >
                <img src={s.coverImage} alt="" width="24" height="24" style={{ borderRadius: 6, objectFit: 'cover', flexShrink: 0 }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{s.title}</span>
              </a>
            ))}
          </div>
        )}
      </div>
      <div className="rail-bottom">
        {authUser ? (
          <a className="nav-link" href="/profile" title={authUser.email}>
            <img src={authUser.avatarUrl || 'https://bagelchat.ai/icons/logo-app.png'} alt="" width="20" height="20" style={{ borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }} />
            <span className="nav-label" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{authUser.displayName}</span>
            <span style={{ fontSize: 10, color: '#86efac', background: '#22c55e24', padding: '2px 7px', borderRadius: 999 }}>Cloud</span>
          </a>
        ) : (
          <a className="nav-link" href="/login" aria-current={path === '/login' ? 'page' : undefined}>
            <span className="symbol" aria-hidden="true">↗</span>
            <span className="nav-label">Sign In / Google</span>
          </a>
        )}
        <a className="nav-link" href="/profile" aria-current={path === '/profile' ? 'page' : undefined}><span className="symbol">○</span><span className="nav-label">Profile</span></a>
      </div>
    </header>
    <aside className={`tablet-rail${tabletExpanded ? ' expanded' : ''}`} role="complementary"><Brand /><button className="sidebar-toggle tablet-sidebar-toggle" type="button" aria-label={tabletExpanded ? 'Collapse sidebar' : 'Expand sidebar'} onClick={() => setTabletExpanded((current) => !current)}>{tabletExpanded ? '‹' : '›'}</button><Links compact /><div className="rail-bottom">{!authUser && <a className="nav-link" href="/login" aria-current={path === '/login' ? 'page' : undefined}><span className="symbol" aria-hidden="true">↗</span><span className="nav-label">Sign In</span></a>}<a className="nav-link" href="/profile" aria-current={path === '/profile' ? 'page' : undefined}><span className="symbol">○</span><span className="nav-label">Profile</span></a></div></aside>
    {path !== '/' && <MobileHeader />}
    <div className="main" role="main">{path === '/' && <DiscoveryBar />}{children}</div>
    <nav className="bottom-nav" aria-label="Main navigation" role="navigation"><div className="bottom-inner">{routes.map((item) => <a key={item.href} href={item.href} className="nav-link" aria-current={path === item.href ? 'page' : undefined}><span className="symbol" aria-hidden="true">{item.icon}</span><span className="nav-label">{item.label}</span></a>)}</div></nav>
    {modal && <div className="backdrop" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) setModal(false); }}><section className="dialog" role="dialog" aria-modal="true" aria-labelledby="preference-title"><div className="dialog-body"><button className="sheet-grip" onClick={() => setModal(false)} aria-label="Close preferences" /><span className="eyebrow">Personalized story setup</span><h2 id="preference-title">What stories should we recommend?</h2><p className="muted" style={{ margin: 0 }}>You can easily change this from your profile.</p><div className="options">{recommendations.map((item, index) => <button key={item.name} className="option" aria-pressed={preference === index} onClick={() => setPreference(index as StoryPreference)}><span className="avatar">{item.image ? <img src={item.image} alt="" width="54" height="54" /> : item.mark}</span><span className="option-copy"><small>{item.tag}</small>{item.name}</span>{preference === index && <span aria-hidden="true">✓</span>}</button>)}</div><div className="dialog-actions"><button className="primary" onClick={() => { const latest = loadAiSettings(); saveAiSettings({ ...latest, storyPreference: preference }); setModal(false); sessionStorage.setItem('story-shelf-preference-set', 'true'); window.dispatchEvent(new CustomEvent('site-notice', { detail: `Story preference: ${STORY_PREFERENCE_LABELS[preference]}` })); }}>Done</button></div></div></section></div>}
    {notice && <div className="notice" role="status">{notice}</div>}
  </div>;
}
