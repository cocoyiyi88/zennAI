'use client';
import { useState } from 'react';
import { arrivalsStories, hotStories, survivalStories, dangerousStories, StorySection } from './components/StoryCatalog';
import { homeHeroImages } from './components/storyAssets';
import { DiscoveryBar, MobileHeader } from './components/SiteShell';
import { buildStoryChatHref } from './lib/storyEngine';
import styles from './HomePage.module.css';

export default function HomePage() {
  const [active, setActive] = useState(6);
  const heroCount = homeHeroImages.length;
  const heroImage = homeHeroImages[active % heroCount];
  const heroHref = buildStoryChatHref({
    title: 'Castaway Island: Stranded with Three',
    description: 'A cruise sinks. Survive on a desert island.',
    image: heroImage,
  });
  return <>
    <section className="hero-wrap">
      <div className="hero">
        <img className="hero-art" src={heroImage} alt="Featured BagelChat story" width="1080" height="463" fetchPriority="high" />
        <div className="hero-copy"><h2>Castaway Island: Stranded with Three</h2><p>A cruise sinks. Survive on a desert island.</p><div className="hero-tags">#DesertIsland&nbsp; #Survival&nbsp; #Ensemble</div><div className="hero-actions"><button onClick={() => { window.location.href = heroHref; }}>Start chatting</button><button onClick={() => { window.location.href = '/discovery/AgD2Y4wXAQr7Cw'; }}>Explore stories</button></div></div>
        <div className="count"><button aria-label="Previous featured story" className="hero-step" onClick={() => setActive((active + heroCount - 1) % heroCount)}>‹</button> {active + 1} / {heroCount} <button aria-label="Next featured story" className="hero-step" onClick={() => setActive((active + 1) % heroCount)}>›</button></div>
      </div>
    </section>
    <main className={`width content home-page ${styles.homePage}`} aria-label="BagelChat - Watch Your Story Unfold">
      <h1 className="visually-hidden">BagelChat - Watch Your Story Unfold</h1>
      <p className="visually-hidden">Imagination unfolding before your eyes — start with BagelChat</p>
      <StorySection title="The New Arrivals" stories={arrivalsStories} gridClass={styles.storyGrid} />
      <div className={styles.mobileNav}><MobileHeader /><DiscoveryBar /></div>
      <StorySection title="NEW & HOT" stories={hotStories} gridClass={styles.storyGrid} />
      <div className="safe"><span aria-hidden="true">♧</span><strong>Safe Mode is currently on</strong><button onClick={() => window.dispatchEvent(new CustomEvent('site-notice', { detail: 'Safe Mode is on.' }))} aria-label="Safe mode details">›</button></div>
      <StorySection title="#Training #Survival" stories={survivalStories} gridClass={styles.storyGrid} />
      <StorySection title="Can't Resist a Bad Boy" stories={hotStories.slice(0, 6)} variant="features" gridClass={styles.featureGrid} />
      <StorySection title="Dangerous, and That's Why He's Irresistible" stories={dangerousStories.slice(0, 8)} gridClass={styles.storyGrid} />
      <div className="mobile-extra">
        <StorySection title="The Ultimate Harem" stories={hotStories.slice(0, 6)} gridClass={styles.storyGrid} />
        <StorySection title="Too Many Good Choices" stories={arrivalsStories.slice(0, 8)} gridClass={styles.storyGrid} />
        <StorySection title="Everything About Taebeom Gu" stories={survivalStories.slice(0, 4)} gridClass={styles.storyGrid} />
      </div>
      <section className={`loading-next ${styles.loadingSection}`} aria-label="Loading next items">
        <span>Loading next items</span>
        <div className={`loading-skeletons ${styles.loadingGrid}`} aria-hidden="true">{Array.from({ length: 12 }, (_, item) => <div className="loading-skeleton" key={item}><i/><i/><i/></div>)}</div>
      </section>
    </main>
  </>;
}
