'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import {
  getFilteredHeroSlides,
  getFilteredHomeShelves,
  openStoryPreview,
  StorySection,
} from './components/StoryCatalog';
import { DiscoveryBar, MobileHeader } from './components/SiteShell';
import {
  DEFAULT_AI_SETTINGS,
  loadAiSettings,
  saveAiSettings,
  SETTINGS_EVENT,
  STORY_PREFERENCE_LABELS,
  type StoryPreference,
} from './lib/storyEngine';
import { localizeStoryDescription, ui, useAppLanguage } from './lib/i18n';
import { isAppHydrated } from './lib/clientHydration';
import styles from './HomePage.module.css';

export default function HomePage() {
  const lang = useAppLanguage();
  const [heroPage, setHeroPage] = useState(1);
  const [heroPaused, setHeroPaused] = useState(false);
  const [safeMode, setSafeMode] = useState(() =>
    isAppHydrated() ? loadAiSettings().safeMode : DEFAULT_AI_SETTINGS.safeMode,
  );
  const [storyPreference, setStoryPreference] = useState<StoryPreference>(() =>
    isAppHydrated() ? loadAiSettings().storyPreference : DEFAULT_AI_SETTINGS.storyPreference,
  );

  const activeSlides = getFilteredHeroSlides(storyPreference);
  const totalHeroes = activeSlides.length;
  const { top: topShelves, body: bodyShelves } = getFilteredHomeShelves(storyPreference);

  useEffect(() => {
    const syncSettings = () => {
      const s = loadAiSettings();
      setSafeMode(s.safeMode);
      setStoryPreference(s.storyPreference);
    };
    syncSettings();
    window.addEventListener(SETTINGS_EVENT, syncSettings);
    return () => window.removeEventListener(SETTINGS_EVENT, syncSettings);
  }, []);

  useEffect(() => {
    setHeroPage(1);
  }, [storyPreference]);

  useEffect(() => {
    if (heroPaused || totalHeroes <= 1) return;
    const timer = window.setInterval(() => {
      setHeroPage((page) => (page >= totalHeroes ? 1 : page + 1));
    }, 6000);
    return () => window.clearInterval(timer);
  }, [heroPaused, totalHeroes]);

  const safeIndex = (heroPage - 1) % totalHeroes;
  const prevSlide = activeSlides[(safeIndex - 1 + totalHeroes) % totalHeroes];
  const currentSlide = activeSlides[safeIndex];
  const nextSlide = activeSlides[(safeIndex + 1) % totalHeroes];

  const goPrev = () => setHeroPage((page) => (page <= 1 ? totalHeroes : page - 1));
  const goNext = () => setHeroPage((page) => (page >= totalHeroes ? 1 : page + 1));

  const currentHeroDesc = localizeStoryDescription(currentSlide.title, currentSlide.description, lang);
  const startHref = `/story-sessions/?title=${encodeURIComponent(currentSlide.title)}&desc=${encodeURIComponent(currentHeroDesc)}&image=${encodeURIComponent(currentSlide.image)}`;

  const toggleSafeMode = () => {
    const latest = loadAiSettings();
    const nextVal = !latest.safeMode;
    saveAiSettings({ ...latest, safeMode: nextVal });
    setSafeMode(nextVal);
    window.dispatchEvent(
      new CustomEvent('site-notice', {
        detail: nextVal ? 'Safe Mode is currently ON.' : 'Safe Mode OFF (21+ mode active).',
      }),
    );
  };

  return (
    <>
      <section className="hero-wrap" aria-label="Featured stories">
        <div className="hero-carousel">
          <button
            type="button"
            className="hero-side hero-side-left"
            aria-label={`Previous featured story: ${prevSlide.title}`}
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
                aria-label="Previous featured story"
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
                aria-label="Next featured story"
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
            aria-label={`Next featured story: ${nextSlide.title}`}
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

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, marginTop: 28, alignItems: 'center' }}>
            <button
              type="button"
              className="safe"
              style={{ flex: '1 1 280px', marginTop: 0, textAlign: 'left' }}
              onClick={toggleSafeMode}
              aria-pressed={safeMode}
            >
              <span aria-hidden="true">♧</span>
              <strong>{safeMode ? ui(lang, 'safeOn') : ui(lang, 'safeOff')}</strong>
              <span className={styles.safeArrow} aria-hidden="true">{ui(lang, 'change')} ›</span>
            </button>
            <button
              type="button"
              className="safe"
              style={{ flex: '0 1 auto', marginTop: 0, textAlign: 'left', gap: 10 }}
              onClick={() => window.dispatchEvent(new Event('open-preferences'))}
            >
              <span aria-hidden="true">♡</span>
              <strong>{ui(lang, 'feed')}: {STORY_PREFERENCE_LABELS[storyPreference]}</strong>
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
            <nav className={styles.footerLinks} aria-label="Footer navigation">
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
