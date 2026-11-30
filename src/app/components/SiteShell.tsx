'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { loadSessions, SESSIONS_EVENT, type StorySession } from '../lib/storyEngine';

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

function Brand() {
  return <a className="brand" href="/" aria-label="zennAI home"><img className="brand-logo" src="https://bagelchat.ai/icons/logo-wordmark-light.png" alt="zennAI" width="137" height="28" /></a>;
}
function Links({ compact = false }: { compact?: boolean }) {
  const path = usePathname();
  return <nav className="rail-links" aria-label="Main navigation">{routes.slice(0, 3).map((item) => <a key={item.href} href={item.href} className="nav-link" aria-current={path === item.href ? 'page' : undefined}><span className="symbol" aria-hidden="true">{item.icon}</span><span className="nav-label">{item.label}</span>{item.href === '/store' && <span className="store-offer">Offer</span>}</a>)}</nav>;
}
function Search() {
  const [query, setQuery] = useState('');
  return <form className="search" role="search" onSubmit={(event) => { event.preventDefault(); window.location.href = '/discovery/AgD2Y4wXAQr7Cw' + (query ? '?q=' + encodeURIComponent(query) : ''); }}><span aria-hidden="true">⌕</span><span className="search-placeholder" aria-hidden="true">Search stories...</span><input aria-label="Search stories" placeholder=" " value={query} onChange={(event) => setQuery(event.target.value)} /></form>;
}
export function DiscoveryBar() {
  const path = usePathname();
  const links = [{ label: 'Featured', href: '/' }, { label: 'Rankings', href: '/discovery/AgD2Y4wXAQr7Cw' }, { label: 'New', href: '/discovery/AgD2Y4wXAQr7Cw' }, { label: 'Genres', href: '/discovery/AgD2Y4wXAQr7Cw' }, { label: '#Tags', href: '/discovery/AgD2Y4wXAQr7Cw' }];
  return <div className="topbar"><nav className="toplinks" aria-label="Story sections">{links.map((item) => <a key={item.label} href={item.href} aria-current={(item.label === 'Rankings' && path.startsWith('/discovery')) || (item.label === 'Featured' && path === '/') ? 'page' : undefined}>{item.label}</a>)}</nav><Search /></div>;
}
export function MobileHeader() {
  return <header className="mobile-head"><Brand /><a className="search-trigger" href="/discovery/AgD2Y4wXAQr7Cw" aria-label="Search stories">⌕<span className="search-label">Search</span></a></header>;
}

export default function SiteShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [preference, setPreference] = useState(2);
  const [modal, setModal] = useState(false);
  const [notice, setNotice] = useState('');
  const [recentChats, setRecentChats] = useState<StorySession[]>([]);
  useEffect(() => { if (path === '/' && !sessionStorage.getItem('story-shelf-preference-set')) setModal(true); }, [path]);
  useEffect(() => {
    const refresh = () => setRecentChats(loadSessions().slice(0, 4));
    refresh();
    const open = () => setModal(true);
    const toast = (event: Event) => { setNotice((event as CustomEvent<string>).detail); window.setTimeout(() => setNotice(''), 2800); };
    window.addEventListener('open-preferences', open);
    window.addEventListener('site-notice', toast);
    window.addEventListener(SESSIONS_EVENT, refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('open-preferences', open);
      window.removeEventListener('site-notice', toast);
      window.removeEventListener(SESSIONS_EVENT, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, []);
  const showDiscovery = path === '/' || path.startsWith('/discovery/');
  return <div className="shell">
    <header className="rail" role="banner">
      <Brand />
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
      <div className="rail-bottom"><a className="nav-link" href="/profile" aria-current={path === '/profile' ? 'page' : undefined}><span className="symbol">○</span><span className="nav-label">Profile</span></a></div>
    </header>
    <aside className="tablet-rail" role="complementary"><Brand /><Links compact /><div className="rail-bottom"><a className="nav-link" href="/profile" aria-current={path === '/profile' ? 'page' : undefined}><span className="symbol">○</span><span className="nav-label">Profile</span></a></div></aside>
    {path !== '/' && <MobileHeader />}
    <div className="main" role="main">{showDiscovery && <DiscoveryBar />}{children}</div>
    <nav className="bottom-nav" aria-label="Main navigation" role="navigation"><div className="bottom-inner">{routes.map((item) => <a key={item.href} href={item.href} className="nav-link" aria-current={path === item.href ? 'page' : undefined}><span className="symbol" aria-hidden="true">{item.icon}</span><span className="nav-label">{item.label}</span></a>)}</div></nav>
    {modal && <div className="backdrop" role="presentation"><section className="dialog" role="dialog" aria-modal="true" aria-labelledby="preference-title"><div className="dialog-body"><button className="sheet-grip" onClick={() => setModal(false)} aria-label="Close preferences" /><span className="eyebrow">Personalized story setup</span><h2 id="preference-title">What stories should we recommend?</h2><p className="muted" style={{ margin: 0 }}>You can easily change this from your profile.</p><div className="options">{recommendations.map((item, index) => <button key={item.name} className="option" aria-pressed={preference === index} onClick={() => setPreference(index)}><span className="avatar">{item.image ? <img src={item.image} alt="" width="54" height="54" /> : item.mark}</span><span className="option-copy"><small>{item.tag}</small>{item.name}</span>{preference === index && <span aria-hidden="true">✓</span>}</button>)}</div><div className="dialog-actions"><button className="primary" onClick={() => { setModal(false); sessionStorage.setItem('story-shelf-preference-set', 'true'); }}>Done</button></div></div></section></div>}
    {notice && <div className="notice" role="status">{notice}</div>}
  </div>;
}
