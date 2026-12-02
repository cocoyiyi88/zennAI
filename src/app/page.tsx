'use client';

import { useEffect, useState } from 'react';
import {
  heroSlides,
  homeShelvesBody,
  homeShelvesTop,
  StorySection,
} from './components/StoryCatalog';
import { DiscoveryBar, MobileHeader } from './components/SiteShell';
import {
  DEFAULT_AI_SETTINGS,
  loadAiSettings,
  saveAiSettings,
  SETTINGS_EVENT,
} from './lib/storyEngine';
import styles from './HomePage.module.css';

export default function HomePage() {
  const [heroPage, setHeroPage] = useState(1);
  const [heroPaused, setHeroPaused] = useState(false);
  const [safeMode, setSafeMode] = useState(DEFAULT_AI_SETTINGS.safeMode);
  const totalHeroes = heroSlides.length;

  useEffect(() => {
    const syncSafe = () => setSafeMode(loadAiSettings().safeMode);
    syncSafe();
    window.addEventListener(SETTINGS_EVENT, syncSafe);
    return () => window.removeEventListener(SETTINGS_EVENT, syncSafe);
  }, []);

  useEffect(() => {
    if (heroPaused) return;
    const timer = window.setInterval(() => {
      setHeroPage((page) => (page >= totalHeroes ? 1 : page + 1));
    }, 6000);
    return () => window.clearInterval(timer);
  }, [heroPaused, totalHeroes]);

  const prevSlide = heroSlides[(heroPage - 2 + totalHeroes) % totalHeroes];
  const currentSlide = heroSlides[(heroPage - 1) % totalHeroes];
  const nextSlide = heroSlides[heroPage % totalHeroes];

  const goPrev = () => setHeroPage((page) => (page === 1 ? totalHeroes : page - 1));
  const goNext = () => setHeroPage((page) => (page === totalHeroes ? 1 : page + 1));

  const startHref = `/story-sessions/?title=${encodeURIComponent(currentSlide.title)}&desc=${encodeURIComponent(currentSlide.description)}&image=${encodeURIComponent(currentSlide.image)}`;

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
            <a
              className="hero-link"
              href={startHref}
              aria-label={`Start chatting: ${currentSlide.title}`}
            >
              <img
                className="hero-art"
                src={currentSlide.image}
                alt={currentSlide.title}
                width="1080"
                height="463"
                fetchPriority="high"
              />
            </a>
            <div className="hero-copy">
              <div className="hero-actions">
                <button
                  type="button"
                  onClick={() => {
                    window.location.href = startHref;
                  }}
                >
                  Start chatting
                </button>
                <button
                  type="button"
                  onClick={() => {
                    window.location.href = '/discovery/AgD2Y4wXAQr7Cw';
                  }}
                >
                  Explore stories
                </button>
              </div>
            </div>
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

          {homeShelvesTop.map((shelf) => (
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

          <button
            type="button"
            className="safe"
            style={{ width: '100%', textAlign: 'left' }}
            onClick={toggleSafeMode}
            aria-pressed={safeMode}
          >
            <span aria-hidden="true">♧</span>
            <strong>{safeMode ? 'Safe Mode is currently on' : 'Safe Mode is currently off (21+)'}</strong>
            <span className={styles.safeArrow} aria-hidden="true">Change ›</span>
          </button>

          {homeShelvesBody.map((shelf) => (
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
              <a href="/discovery/AgD2Y4wXAQr7Cw">Rankings</a>
              <a href="/store/">Store</a>
              <a href="/story-sessions/">Chat</a>
              <a href="/profile/">Profile</a>
              <a href="/login/">Sign In</a>
            </nav>
            <p>© 2026 zennAI · Interactive AI Story &amp; Scene Platform</p>
          </footer>
        </div>
      </main>
    </>
  );
}
