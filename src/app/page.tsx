'use client';

import { useEffect, useState } from 'react';
import { arrivalsStories, hotStories, survivalStories, dangerousStories, badBoyStories, StorySection } from './components/StoryCatalog';
import { DiscoveryBar, MobileHeader } from './components/SiteShell';
import { homeHeroImages } from './components/storyAssets';
import styles from './HomePage.module.css';

export default function HomePage() {
  const [heroPage, setHeroPage] = useState(1);
  const [heroPaused, setHeroPaused] = useState(false);
  const totalHeroes = homeHeroImages.length;

  useEffect(() => {
    if (heroPaused) return;
    const timer = window.setInterval(() => {
      setHeroPage((page) => (page >= totalHeroes ? 1 : page + 1));
    }, 6000);
    return () => window.clearInterval(timer);
  }, [heroPaused, totalHeroes]);

  const heroImage = homeHeroImages[(heroPage - 1) % totalHeroes];
  return <>
    <section className="hero-wrap" aria-label="Featured stories">
      <div className="hero">
        <img className="hero-art" src={heroImage} alt="Featured zennAI story banner" width="1080" height="463" fetchPriority="high" />
        <div className="hero-copy">
          <div className="hero-actions">
            <button type="button" onClick={() => { window.location.href = `/story-sessions/?title=${encodeURIComponent('Featured Story')}&desc=${encodeURIComponent('Mulai petualangan interaktif dari cerita pilihan unggulan zennAI.')}&image=${encodeURIComponent(heroImage)}`; }}>Start chatting</button>
            <button type="button" onClick={() => { window.location.href = '/discovery/AgD2Y4wXAQr7Cw'; }}>Explore stories</button>
          </div>
        </div>
        <div className="count"><button type="button" aria-label="Previous featured story" className="hero-step" onClick={() => setHeroPage((page) => page === 1 ? totalHeroes : page - 1)}>&lt;</button><button type="button" className="hero-counter" aria-label={`${heroPage} / ${totalHeroes}, ${heroPaused ? 'Resume' : 'Pause'} auto-advance`} aria-pressed={heroPaused} onClick={() => setHeroPaused((paused) => !paused)}>{heroPage} / {totalHeroes}</button><button type="button" aria-label="Next featured story" className="hero-step" onClick={() => setHeroPage((page) => page === totalHeroes ? 1 : page + 1)}>&gt;</button></div>
      </div>
    </section>
    <main className={`width content home-page ${styles.homePage}`} aria-label="zennAI - Watch Your Story Unfold">
      <div className={styles.homeSections}>
      <h1 className="visually-hidden">zennAI - Watch Your Story Unfold</h1>
      <p className="visually-hidden">Imagination unfolding before your eyes — start with zennAI</p>
      <StorySection title="The New Arrivals" stories={arrivalsStories} gridClass={styles.storyGrid} />
      <div className={styles.mobileNav}><MobileHeader /><DiscoveryBar /></div>
      <StorySection title="NEW & HOT" stories={hotStories} gridClass={styles.storyGrid} />
      <div className="safe"><span aria-hidden="true">♧</span><strong>Safe Mode is currently on</strong><button onClick={() => window.dispatchEvent(new CustomEvent('site-notice', { detail: 'Safe Mode is on.' }))} aria-label="Safe mode details">&gt;</button></div>
      <StorySection title="#Training #Survival" stories={survivalStories} gridClass={styles.storyGrid} />
      <StorySection title="Can't Resist a Bad Boy" stories={badBoyStories} variant="features" gridClass={styles.featureGrid} />
      <StorySection title="Dangerous, and That's Why He's Irresistible" stories={dangerousStories.slice(0, 8)} gridClass={styles.storyGrid} />
      <div className="mobile-extra">
        <StorySection title="The Ultimate Harem" stories={hotStories.slice(0, 6)} gridClass={styles.storyGrid} />
        <StorySection title="Too Many Good Choices" stories={arrivalsStories.slice(0, 8)} gridClass={styles.storyGrid} />
        <StorySection title="Everything About Taebeom Gu" stories={survivalStories.slice(0, 4)} gridClass={styles.storyGrid} sectionClass={styles.taebeomSection} />
      </div>
      <div className={`loading-next ${styles.loadingSection}`} aria-label="More stories loading">
        <span aria-hidden="true" />
        <span className="visually-hidden">Loading next items</span>
        <div className="loading-grid loading-skeletons" aria-hidden="true">{Array.from({ length: 12 }, (_, item) => <div className="loading-skeleton" key={item}><i/><i/><i/></div>)}</div>
        <div className={styles.mobileLoadingShelves} aria-hidden="true">
          {[12, 8, 7, 8, 8].map((count, shelf) => <section className={styles.loadingShelf} key={shelf}>
            {Array.from({ length: count }, (_, item) => <div className="loading-skeleton" key={item}><i/><i/><i/></div>)}
          </section>)}
        </div>
      </div>
      </div>
    </main>
  </>;
}

