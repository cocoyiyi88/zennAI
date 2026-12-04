'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  allStories,
  getFilteredHeroSlides,
  getFilteredHomeShelves,
  openStoryPreview,
  StorySection,
  toDynamicStories,
} from './components/StoryCatalog';
import { DiscoveryBar, MobileHeader } from './components/SiteShell';
import {
  checkIsCatalogAdmin,
  fetchDynamicCatalogStories,
  generateAndPublishCatalogStories,
  useDynamicCatalogStories,
} from './lib/catalogSync';
import {
  DEFAULT_AI_SETTINGS,
  loadAiSettings,
  saveAiSettings,
  SETTINGS_EVENT,
  type StoryPreference,
} from './lib/storyEngine';
import { localizeStoryDescription, ui, useAppLanguage } from './lib/i18n';
import { isAppHydrated } from './lib/clientHydration';
import { AUTH_EVENT, hasVerifiedAdultAccess } from './lib/supabaseClient';
import styles from './HomePage.module.css';

export default function HomePage() {
  const lang = useAppLanguage();
  const [heroState, setHeroState] = useState<{ page: number; pref: StoryPreference }>({
    page: 1,
    pref: DEFAULT_AI_SETTINGS.storyPreference,
  });
  const [heroPaused, setHeroPaused] = useState(false);
  const [safeMode, setSafeMode] = useState(() =>
    isAppHydrated() ? loadAiSettings().safeMode : DEFAULT_AI_SETTINGS.safeMode,
  );
  const [adultVerified, setAdultVerified] = useState(false);
  const [storyPreference, setStoryPreference] = useState<StoryPreference>(() =>
    isAppHydrated() ? loadAiSettings().storyPreference : DEFAULT_AI_SETTINGS.storyPreference,
  );
  const dynamicCatalogRows = useDynamicCatalogStories();
  const [isCatalogAdmin, setIsCatalogAdmin] = useState(false);
  const [releasingCatalog, setReleasingCatalog] = useState(false);

  const heroPage = heroState.pref === storyPreference ? heroState.page : 1;
  const effectiveSafeMode = safeMode || !adultVerified;

  const activeSlides = getFilteredHeroSlides(storyPreference);
  const totalHeroes = activeSlides.length;
  const dynamicStories = toDynamicStories(dynamicCatalogRows, lang, storyPreference);
  const { top: topShelves, body: bodyShelves } = getFilteredHomeShelves(storyPreference);

  useEffect(() => {
    const syncSettings = () => {
      const s = loadAiSettings();
      setSafeMode(s.safeMode);
      setStoryPreference(s.storyPreference);
    };
    const syncAdultAndAdmin = () => {
      void hasVerifiedAdultAccess().then((ok) => setAdultVerified(ok));
      void checkIsCatalogAdmin().then((ok) => setIsCatalogAdmin(ok));
    };
    void Promise.resolve().then(() => {
      syncSettings();
      syncAdultAndAdmin();
      void fetchDynamicCatalogStories();
    });
    window.addEventListener(SETTINGS_EVENT, syncSettings);
    window.addEventListener(AUTH_EVENT, syncAdultAndAdmin);
    window.addEventListener('focus', syncAdultAndAdmin);
    return () => {
      window.removeEventListener(SETTINGS_EVENT, syncSettings);
      window.removeEventListener(AUTH_EVENT, syncAdultAndAdmin);
      window.removeEventListener('focus', syncAdultAndAdmin);
    };
  }, []);

  const handleReleaseCatalogStories = async () => {
    if (releasingCatalog) return;
    setReleasingCatalog(true);
    try {
      const res = await generateAndPublishCatalogStories(allStories.map((s) => s.title));
      window.dispatchEvent(
        new CustomEvent('site-notice', {
          detail:
            res.added > 0
              ? ui(lang, 'releasedStoriesNotice')
              : `${ui(lang, 'releaseStoriesErrorNotice')}${res.error ? ` (${res.error})` : ''}`,
        }),
      );
    } finally {
      setReleasingCatalog(false);
    }
  };

  useEffect(() => {
    if (heroPaused || totalHeroes <= 1) return;
    const timer = window.setInterval(() => {
      setHeroState((curr) => {
        const currentPage = curr.pref === storyPreference ? curr.page : 1;
        return {
          pref: storyPreference,
          page: currentPage >= totalHeroes ? 1 : currentPage + 1,
        };
      });
    }, 6000);
    return () => window.clearInterval(timer);
  }, [heroPaused, totalHeroes, storyPreference]);

  const safeIndex = (heroPage - 1) % totalHeroes;
  const prevSlide = activeSlides[(safeIndex - 1 + totalHeroes) % totalHeroes];
  const currentSlide = activeSlides[safeIndex];
  const nextSlide = activeSlides[(safeIndex + 1) % totalHeroes];

  const goPrev = () =>
    setHeroState({ pref: storyPreference, page: heroPage <= 1 ? totalHeroes : heroPage - 1 });
  const goNext = () =>
    setHeroState({ pref: storyPreference, page: heroPage >= totalHeroes ? 1 : heroPage + 1 });

  const currentHeroDesc = localizeStoryDescription(currentSlide.title, currentSlide.description, lang);
  const startHref = `/story-sessions/?title=${encodeURIComponent(currentSlide.title)}&desc=${encodeURIComponent(currentHeroDesc)}&image=${encodeURIComponent(currentSlide.image)}`;

  const toggleSafeMode = async () => {
    const latest = loadAiSettings();
    if (effectiveSafeMode) {
      const verified = await hasVerifiedAdultAccess();
      setAdultVerified(verified);
      if (!verified) {
        if (!latest.safeMode) {
          void saveAiSettings({ ...latest, safeMode: true });
          setSafeMode(true);
        }
        window.dispatchEvent(
          new CustomEvent('site-notice', {
            detail: ui(lang, 'adultAccessNeeded'),
          }),
        );
        return;
      }
      await saveAiSettings({ ...latest, safeMode: false });
      setSafeMode(false);
      window.dispatchEvent(
        new CustomEvent('site-notice', {
          detail: ui(lang, 'safeOff'),
        }),
      );
      return;
    }
    await saveAiSettings({ ...latest, safeMode: true });
    setSafeMode(true);
    window.dispatchEvent(
      new CustomEvent('site-notice', {
        detail: ui(lang, 'safeOn'),
      }),
    );
  };

  return (
    <>
      <section className="hero-wrap" aria-label={ui(lang, 'featuredStories')}>
        <div className="hero-carousel">
          <button
            type="button"
            className="hero-side hero-side-left"
            aria-label={`${ui(lang, 'previousFeaturedStory')}: ${prevSlide.title}`}
            onClick={goPrev}
          >
            <img src={prevSlide.image} alt="" width="1080" height="463" />
          </button>

          <div className="hero">
            <Link
              className="hero-link"
              href={startHref}
              aria-label={`Preview or start: ${currentSlide.title}`}
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  openStoryPreview({
                    title: currentSlide.title,
                    description: currentHeroDesc,
                    image: currentSlide.image,
                    tags: ['Featured', currentSlide.audience === 'female' ? 'Romance' : currentSlide.audience === 'male' ? 'Handsome' : 'Interactive'],
                  });
                }
              }}
            >
              <img
                className="hero-art"
                src={currentSlide.image}
                alt={currentSlide.title}
                width="1080"
                height="463"
                fetchPriority="high"
              />
            </Link>
            <div className="count">
              <button
                type="button"
                aria-label={ui(lang, 'previousFeaturedStory')}
                className="hero-step"
                onClick={goPrev}
              >
                &lt;
              </button>
              <button
                type="button"
                className="hero-counter"
                aria-label={`${heroPage} / ${totalHeroes}, ${heroPaused ? 'Resume' : 'Pause'} auto-advance`}
                aria-pressed={heroPaused}
                onClick={() => setHeroPaused((paused) => !paused)}
              >
                {heroPage} / {totalHeroes} {heroPaused ? '▶' : '⏸'}
              </button>
              <button
                type="button"
                aria-label={ui(lang, 'nextFeaturedStory')}
                className="hero-step"
                onClick={goNext}
              >
                &gt;
              </button>
            </div>
          </div>

          <button
            type="button"
            className="hero-side hero-side-right"
            aria-label={`${ui(lang, 'nextFeaturedStory')}: ${nextSlide.title}`}
            onClick={goNext}
          >
            <img src={nextSlide.image} alt="" width="1080" height="463" />
          </button>
        </div>
      </section>

      <main className={`width content home-page ${styles.homePage}`} aria-label="zennAI - Watch Your Story Unfold">
        <div className={styles.homeSections}>
          <h1 className="visually-hidden">zennAI - Watch Your Story Unfold</h1>
          <p className="visually-hidden">Imagination unfolding before your eyes — start with zennAI</p>

          {isCatalogAdmin && (
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
              <button
                type="button"
                className="safe"
                style={{ flex: '0 1 auto', marginTop: 0, gap: 8, borderColor: 'rgba(103,81,255,0.65)', background: 'rgba(103,81,255,0.16)' }}
                disabled={releasingCatalog}
                onClick={() => void handleReleaseCatalogStories()}
              >
                <span aria-hidden="true">✨</span>
                <strong>{releasingCatalog ? ui(lang, 'releasingStoriesBtn') : ui(lang, 'releaseNewStoriesBtn')}</strong>
              </button>
            </div>
          )}

          {dynamicStories.length > 0 && (
            <StorySection
              key="fresh-ai-releases"
              title={ui(lang, 'freshAiReleasesTitle')}
              stories={dynamicStories}
              gridClass={styles.storyGrid}
            />
          )}

          {topShelves.map((shelf) => (
            <StorySection
              key={shelf.id}
              title={shelf.title}
              stories={shelf.stories}
              variant={shelf.variant}
              href={shelf.href}
              gridClass={shelf.variant === 'features' ? styles.featureGrid : styles.storyGrid}
            />
          ))}

          <div className={styles.mobileNav}>
            <MobileHeader />
            <DiscoveryBar />
          </div>

          <div className={styles.safetyRow} style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 28, alignItems: 'center' }}>
            <button
              type="button"
              className="safe"
              style={{ flex: '1 1 280px', marginTop: 0, textAlign: 'left' }}
              onClick={() => void toggleSafeMode()}
              aria-pressed={effectiveSafeMode}
            >
              <span aria-hidden="true">♧</span>
              <strong>{effectiveSafeMode ? ui(lang, 'safeOn') : ui(lang, 'safeOff')}</strong>
              <span className={styles.safeArrow} aria-hidden="true">{ui(lang, 'change')} ›</span>
            </button>
            <button
              type="button"
              className="safe"
              style={{ flex: '0 1 auto', marginTop: 0, textAlign: 'left', gap: 10 }}
              onClick={() => window.dispatchEvent(new Event('open-preferences'))}
            >
              <span aria-hidden="true">♡</span>
              <strong>{ui(lang, 'feed')}: {ui(lang, (['prefFemaleTitle', 'prefMaleTitle', 'prefAllTitle'] as const)[storyPreference])}</strong>
              <span className={styles.safeArrow} aria-hidden="true">{ui(lang, 'edit')} ›</span>
            </button>
          </div>

          {bodyShelves.map((shelf) => (
            <StorySection
              key={shelf.id}
              title={shelf.title}
              stories={shelf.stories}
              variant={shelf.variant}
              href={shelf.href}
              gridClass={shelf.variant === 'features' ? styles.featureGrid : styles.storyGrid}
            />
          ))}

          <footer className={styles.homeFooter} role="contentinfo">
            <nav className={styles.footerLinks} aria-label={ui(lang, 'footerNavigation')}>
              <Link href="/discovery/AgD2Y4wXAQr7Cw">{ui(lang, 'rankings')}</Link>
              <Link href="/store/">{ui(lang, 'store')}</Link>
              <Link href="/story-sessions/">{ui(lang, 'chat')}</Link>
              <Link href="/profile/">{ui(lang, 'profile')}</Link>
              <Link href="/login/">{ui(lang, 'signIn')}</Link>
            </nav>
            <p>© 2026 zennAI · Interactive AI Story &amp; Scene Platform</p>
          </footer>
        </div>
      </main>
    </>
  );
}
