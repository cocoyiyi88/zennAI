'use client';

import { useEffect, useState } from 'react';
import {
  allStories,
  openStoryPreview,
  type Story,
  StoryCard,
} from '../../components/StoryCatalog';
import { DiscoveryBar } from '../../components/SiteShell';
import { featuredRankingImage, homeCoverImages, rankingCoverImages } from '../../components/storyAssets';
import {
  DEFAULT_AI_SETTINGS,
  loadAiSettings,
  saveAiSettings,
  SETTINGS_EVENT,
  type StoryPreference,
} from '../../lib/storyEngine';
import { localizeStoryDescription, ui, useAppLanguage } from '../../lib/i18n';
import { isAppHydrated } from '../../lib/clientHydration';
import styles from './Discovery.module.css';

const stories: Array<[string, string]> = [
  ['Doyoung Woo', "Is It Okay to Like My Best Friend's Boyfriend?"],
  ['Heart Island', "You've joined a dating reality show."],
  ['Ihyun Cha', 'A childhood friend who feels more like a husband than my real one'],
  ['Bad Girl Signal', 'Co-living on a dating reality show with three former school bullies.'],
  ['Hanseong Choi', 'I Thought We Were Just Friends?'],
  ['Villain Haven Gym', 'A ruined gym overrun by gym villains, leaving only three gorgeous trainers.'],
  ["The Secret Housewives' Lounge", 'Devoted housewives by day, but by night...'],
  ['Zombie Campus', "Class wasn't cancelled—the apocalypse arrived instead."],
  ['Yigeon Seo', 'The gay childhood friend who only reacts to me.'],
  ['Country Village Story', 'Rural life starting with a sudden passing shower.'],
  ['A Drifter Becomes a Knight', 'From the backstreets to knighthood.'],
  ['Love on the Line', 'Pick a partner. Share a bed. Every night.'],
  ['Taeha Seong', 'The b-----d who confessed to me over a game of Truth or Dare.'],
  ['Transit X Romance 2', 'Five years wasted, and you cheated? Watch me move on right in front of your eyes.'],
  ['Operation: LOVE', 'Special forces veterans are risking their lives over one woman.'],
  ['I Became the Dating Show Villain', 'Time to be the villainess on a dating show.'],
  ['[BL] Logan Kim', "Think I can't pin you down just because you're a guy?"],
  ['The International Dorm', 'A system glitch lands you in a dorm with foreign girls from all over the world?'],
  ['Jihoon Cha', 'You look... a bit different from your photos.'],
  ['Random Weapon Battle Royale', 'Survive with randomized weapons that change every time.'],
  ['82nd Fighter Wing', 'We heard everything, Chickie. Explain yourself.'],
  ['Minwoo Song', "My Brother's Best Friend Is Babysitting Me?!"],
  ['Zaddy House', 'The man who saved my life is one of these older men.'],
  ['Taeho Geum', 'The boy who once leaned on me returned as a man.'],
  ['Love or Money', 'The man who claimed to love me was only after the $100,000.'],
  ['Game of Chicken', 'Be the last squad standing among a hundred players.'],
  ['Geonhyuk Park', "My best friend's dad mistook me for his wife."],
  ['Seojin Kim', 'Could there be a better deal than this?'],
  ['My Plump Live-in Girlfriend', 'Should I slim her down, or make her even thicker?'],
  ['Muwon Jin', 'My Employer Mistook Me for His Wife'],
  ['Ryokan Crime Romance', 'A snowbound hot spring ryokan, where dangerous singles clash in a reality dating show.'],
  ['Taehyuk Kwon', 'A dangerous regular who visits my cafe every day'],
  ["Singles' Island", "Welcome to Singles' Island. Come for the sun. Stay for the heat."],
  ['Ihyeon Beom', 'I picked up the enemy who ruined my life.'],
  ['Campus House', 'A dating show with the guys from my major...?'],
  ['Their Secret Hideout 2', 'Three delinquent guys my age, separated by just one door.'],
  ['Jaejun Park', '“Hey neighbor, close your curtains.”'],
  ['[BL] Hyunjae Moon', 'How much for that pride of yours?'],
  ['Taeheon Joo', '“Just once. Just let me drink a little. Please give me permission.”'],
  ['My Dragon Husband Imprinted on the Wrong Girl', '“Do not misunderstand. I deliberately chose an empty vessel.”'],
];

const rankingCounts: Array<[string, string]> = [
  ['106', '103.8K'], ['226', '23.0K'], ['357', '10.7K'], ['329', '19.4K'], ['223', '7.9K'],
  ['250', '15.9K'], ['326', '13.9K'], ['234', '17.0K'], ['285', '9.2K'], ['203', '10.0K'],
  ['417', '6.7K'], ['555', '6.8K'], ['256', '6.0K'], ['701', '6.6K'], ['509', '4.3K'],
  ['480', '3.7K'], ['396', '4.3K'], ['336', '8.5K'], ['214', '2.7K'], ['184', '4.8K'],
  ['501', '2.6K'], ['116', '4.7K'], ['658', '1.9K'], ['285', '2.9K'], ['465', '2.0K'],
  ['155', '3.6K'], ['226', '2.1K'], ['247', '1.8K'], ['27', '2.5K'], ['148', '2.5K'],
  ['120', '3.4K'], ['354', '1.8K'], ['441', '1.4K'], ['92', '1.9K'], ['617', '2.2K'],
  ['395', '1.8K'], ['200', '1.3K'], ['99', '1.6K'], ['26', '1.8K'], ['28', '1.3K'],
];

const rankingTags: string[][] = [
  ['Romance', 'Drama'], ['Dating Show', 'Harem'], ['Childhood Friends', 'Romance'],
  ['Harem', 'School'], ['Friends', 'Slice of Life'], ['Romance', 'Comedy'],
  ['Thriller', 'Drama'], ['Survival', 'Apocalypse'], ['Romance', 'College'],
  ['Slice of Life', 'Neighbors'], ['Fantasy', 'Knights'], ['Dating Show', 'Drama'],
  ['College', 'Romance'], ['Dating Show', 'Enemies to Lovers'], ['Military', 'Romance'],
  ['Dating Show', 'Drama'], ['BL', 'Rivals'], ['Cohabitation', 'Harem'],
  ['Blind Date', 'Romance'], ['Survival', 'Battle'], ['Military', 'Drama'],
  ['Slice of Life', 'Romance'], ['Older Man', 'Romance'], ['Childhood Friends', 'Romance'],
  ['Drama', 'Romance'], ['Survival', 'Battle'], ['Older Man', 'Neighbors'],
  ['CEO', 'Office'], ['Romance', 'Slice of Life'], ['CEO', 'Office'],
  ['Mystery', 'Dating Show'], ['Thriller', 'Neighbors'], ['Dating Show', 'Romance'],
  ['Enemies to Lovers', 'Drama'], ['College', 'Dating Show'], ['Cohabitation', 'Romance'],
  ['Neighbors', 'Romance'], ['BL', 'CEO'], ['Obsession', 'Romance'], ['Fantasy', 'Dragon'],
];

const rankedStories: Story[] = stories.map(([title, description], index) => ({
  title,
  description,
  image: index === 3 ? homeCoverImages[5] : rankingCoverImages[index] ?? homeCoverImages[index % homeCoverImages.length],
  stats: rankingCounts[index][0],
  comments: rankingCounts[index][1],
  tags: rankingTags[index],
}));

const GENRE_FILTERS = ['All', 'Drama', 'Fantasy', 'Modern', 'Romance', 'Romance Fantasy', 'Others'] as const;

const POPULAR_TAGS = [
  'All',
  'Fantasy',
  'Modern',
  'Forbidden Love',
  'Obsession',
  'College Student',
  'Cohabitation',
  'Childhood Friends',
  'Shifters',
  'Fluff',
  'Casual Relationship',
  'Regret/Angst',
  'Hidden Identity',
  'First Love',
  'Secret Crush',
  'Dark',
  'BL',
  'Reverse Harem',
  'Master-Servant Relationship',
] as const;

const periodSlugs: Record<string, string> = {
  AgD2ZDAkAM5WCw: 'Weekly',
  AgFVm4MTABmYCw: 'Monthly',
};

function countValue(value?: string) {
  if (!value) return 0;
  const parsed = Number.parseFloat(value.replace(/,/g, ''));
  return Number.isNaN(parsed) ? 0 : parsed * (value.toLowerCase().includes('k') ? 1000 : 1);
}

function matchesTerm(story: Story, term: string) {
  const clean = term.trim().toLowerCase();
  if (!clean || clean === 'all' || clean === 'all tags') return true;
  const hay = `${story.title} ${story.description} ${(story.tags ?? []).join(' ')}`.toLowerCase();
  if (clean === 'drama' || clean === 'regret/angst') {
    return hay.includes('drama') || hay.includes('cheat') || hay.includes('secret') || hay.includes('betray') || hay.includes('divorce') || hay.includes('obsession') || hay.includes('villain') || hay.includes('rivals');
  }
  if (clean === 'modern' || clean === 'college student' || clean === 'college') {
    return hay.includes('modern') || hay.includes('college') || hay.includes('campus') || hay.includes('dorm') || hay.includes('office') || hay.includes('ceo') || hay.includes('neighbor') || hay.includes('cafe');
  }
  if (clean === 'romance' || clean === 'first love' || clean === 'secret crush' || clean === 'fluff' || clean === 'casual relationship') {
    return hay.includes('love') || hay.includes('romance') || hay.includes('boyfriend') || hay.includes('girlfriend') || hay.includes('dating') || hay.includes('husband') || hay.includes('wife') || hay.includes('crush') || hay.includes('friends');
  }
  if (clean === 'romance fantasy') {
    return hay.includes('dragon') || hay.includes('knight') || hay.includes('oracle') || hay.includes('joseon') || hay.includes('emperor') || hay.includes('duke') || hay.includes('villainess') || hay.includes('fantasy') || hay.includes('romance');
  }
  if (clean === 'fantasy' || clean === 'shifters') {
    return hay.includes('dragon') || hay.includes('knight') || hay.includes('god') || hay.includes('wolf') || hay.includes('magic') || hay.includes('mythic') || hay.includes('sorcery') || hay.includes('joseon') || hay.includes('oracle');
  }
  if (clean === 'others' || clean === 'survival') {
    return hay.includes('surviv') || hay.includes('apocalypse') || hay.includes('zombie') || hay.includes('island') || hay.includes('battle') || hay.includes('thriller') || hay.includes('military') || hay.includes('mystery');
  }
  if (clean === 'forbidden love' || clean === 'hidden identity' || clean === 'master-servant relationship') {
    return hay.includes('secret') || hay.includes('forbidden') || hay.includes('employer') || hay.includes('maid') || hay.includes('knight') || hay.includes('villain') || hay.includes('wife') || hay.includes('bully');
  }
  if (clean === 'reverse harem') {
    return hay.includes('harem') || hay.includes('dating show') || hay.includes('three') || hay.includes('island');
  }
  if (clean === 'slice of life') {
    return hay.includes('slice') || hay.includes('dorm') || hay.includes('village') || hay.includes('neighbor') || hay.includes('wife') || hay.includes('girlfriend');
  }
  if (clean === 'office') {
    return hay.includes('office') || hay.includes('ceo') || hay.includes('employer') || hay.includes('company') || hay.includes('secretary');
  }
  return hay.includes(clean);
}

function scoreForPreference(story: Story, pref: StoryPreference): number {
  if (pref === 2) return 0;
  const hay = `${story.title} ${story.description}`.toLowerCase();
  const femaleTerms = ['girl', 'woman', 'women', 'housewives', 'she ', 'her ', 'harem', 'blonde', 'sister', 'madam', 'idol', 'island'];
  const maleTerms = ['boy', 'man', 'men', 'him', 'he ', 'ceo', 'husband', 'boyfriend', '[bl]', 'zaddy', 'taebeom', 'doyoung', 'taeheon', 'seojin'];
  const fHits = femaleTerms.filter((t) => hay.includes(t)).length;
  const mHits = maleTerms.filter((t) => hay.includes(t)).length;
  return pref === 0 ? fHits - mHits : mHits - fHits;
}

export default function DiscoveryClient({ slug, initialGenre = 'All' }: { slug: string; initialGenre?: string }) {
  const lang = useAppLanguage();
  const isNewTab = slug === 'AgFh8Vi2AGBNCw';
  const isGenresTab = slug === 'AgD2ZWqFAM5WCw';
  const isTagsTab = slug === 'tags';

  const [period, setPeriod] = useState(periodSlugs[slug] ?? 'New Releases');
  const [genre, setGenre] = useState(initialGenre);
  const [selectedTag, setSelectedTag] = useState<string>('All');
  const [sortMode, setSortMode] = useState<'popular' | 'latest' | 'images'>('popular');
  const [storyPreference, setStoryPreference] = useState<StoryPreference>(() =>
    isAppHydrated() ? loadAiSettings().storyPreference : DEFAULT_AI_SETTINGS.storyPreference,
  );

  useEffect(() => {
    const syncPref = () => setStoryPreference(loadAiSettings().storyPreference);
    syncPref();
    window.addEventListener(SETTINGS_EVENT, syncPref);
    return () => window.removeEventListener(SETTINGS_EVENT, syncPref);
  }, []);

  const handlePreferenceChange = (pref: StoryPreference) => {
    setStoryPreference(pref);
    const latest = loadAiSettings();
    void saveAiSettings({ ...latest, storyPreference: pref });
  };

  if (isNewTab || isGenresTab || isTagsTab) {
    const basePool = [...allStories];
    const filtered = basePool.filter((story) => {
      if (isGenresTab) return matchesTerm(story, genre);
      if (isTagsTab) return matchesTerm(story, selectedTag);
      return true;
    });

    filtered.sort((a, b) => {
      const prefDiff = scoreForPreference(b, storyPreference) - scoreForPreference(a, storyPreference);
      if (prefDiff !== 0) return prefDiff;
      if (sortMode === 'images') return countValue(b.stats) - countValue(a.stats);
      if (sortMode === 'latest') return basePool.indexOf(a) - basePool.indexOf(b);
      return countValue(b.comments) - countValue(a.comments);
    });

    const pageTitle = isNewTab ? 'New Stories' : isGenresTab ? 'Genres' : 'Popular tags';

    return (
      <main className={`width content ${styles.discoveryPage}`}>
        <div className={styles.discoveryContent}>
          <DiscoveryBar />

          {isNewTab && (
            <div className={styles.discoveryHeader} style={{ justifyContent: 'flex-end', marginTop: 14 }}>
              <select
                className="select"
                aria-label="New stories audience preference"
                value={storyPreference}
                onChange={(e) => handlePreferenceChange(Number(e.target.value) as StoryPreference)}
              >
                <option value={0}>{ui(lang, 'mensLatest')}</option>
                <option value={1}>{ui(lang, 'womensLatest')}</option>
                <option value={2}>{ui(lang, 'allLatest')}</option>
              </select>
            </div>
          )}

          {isGenresTab && (
            <div className={styles.discoveryToolbar}>
              <div className={styles.tagCloudInline} role="tablist" aria-label="Genre filters">
                {GENRE_FILTERS.map((item) => (
                  <button
                    key={item}
                    type="button"
                    role="tab"
                    aria-selected={genre === item}
                    className={`${styles.tagPill} ${genre === item ? styles.tagPillActive : ''}`}
                    onClick={() => setGenre(item)}
                  >
                    {item === 'All' ? ui(lang, 'all') : item}
                  </button>
                ))}
              </div>
              <select
                className="select"
                aria-label="Sort stories"
                value={sortMode}
                onChange={(e) => setSortMode(e.target.value as 'popular' | 'latest' | 'images')}
              >
                <option value="popular">{ui(lang, 'popular')}</option>
                <option value="latest">{ui(lang, 'latest')}</option>
                <option value="images">{ui(lang, 'mostScenes')}</option>
              </select>
            </div>
          )}

          {isTagsTab && (
            <section style={{ margin: '18px 0 24px' }}>
              <h2 className={styles.sectionHeading}>{ui(lang, 'popularTags')}</h2>
              <div className={styles.tagCloud} aria-label="Popular story tags">
                {POPULAR_TAGS.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    aria-pressed={selectedTag === tag}
                    className={`${styles.tagPill} ${selectedTag === tag ? styles.tagPillActive : ''}`}
                    onClick={() => setSelectedTag(tag)}
                  >
                    {tag === 'All' ? ui(lang, 'all') : `#${tag}`}
                  </button>
                ))}
              </div>
              <h2 className={styles.sectionHeading} style={{ marginTop: 22 }}>{ui(lang, 'popularStoriesTitle')}</h2>
            </section>
          )}

          <section aria-label={`${pageTitle} story grid`}>
            <div className={styles.plainGrid}>
              {filtered.map((story, idx) => (
                <StoryCard key={`${story.title}-${idx}`} story={story} />
              ))}
            </div>
            {filtered.length === 0 && (
              <p className="muted" style={{ padding: '32px 0' }}>{ui(lang, 'noStoriesMatch')}</p>
            )}
          </section>
        </div>
      </main>
    );
  }

  // Rankings view (`AgD2Y4wXAQr7Cw`, `AgD2ZDAkAM5WCw`, `AgFVm4MTABmYCw`)
  const sortedStories = [...rankedStories].sort((a, b) => {
    const prefDiff = scoreForPreference(b, storyPreference) - scoreForPreference(a, storyPreference);
    if (period === 'Weekly') return countValue(b.stats) - countValue(a.stats) || prefDiff;
    if (period === 'Monthly') return countValue(b.comments) - countValue(a.comments) || prefDiff;
    return prefDiff;
  });

  const filteredStories = sortedStories.filter((story) => matchesTerm(story, genre));
  const firstStory = filteredStories[0] ?? rankedStories[0];
  const featured = firstStory.title === rankedStories[0].title ? { ...firstStory, image: featuredRankingImage } : firstStory;
  const featuredDesc = localizeStoryDescription(featured.title, featured.description, lang);
  const featuredHref = `/story-sessions/?title=${encodeURIComponent(featured.title)}&desc=${encodeURIComponent(featuredDesc)}&image=${encodeURIComponent(featured.image)}`;

  return (
    <main className={`width content ${styles.discoveryPage}`}>
      <div className={styles.discoveryContent}>
        <DiscoveryBar />
        <div className="ranking-tools">
          <nav className="tabs" aria-label="Ranking period">
            {[
              { key: 'New Releases', label: ui(lang, 'newReleases') },
              { key: 'Weekly', label: ui(lang, 'weekly') },
              { key: 'Monthly', label: ui(lang, 'monthly') },
            ].map((item) => (
              <button key={item.key} aria-pressed={period === item.key} onClick={() => setPeriod(item.key)}>
                {item.label}
              </button>
            ))}
          </nav>
          <select
            className="select"
            aria-label="Ranking audience choice"
            value={storyPreference}
            onChange={(e) => handlePreferenceChange(Number(e.target.value) as StoryPreference)}
          >
            <option value={0}>{ui(lang, 'mensChoice')}</option>
            <option value={1}>{ui(lang, 'womensChoice')}</option>
            <option value={2}>{ui(lang, 'all')}</option>
          </select>
        </div>
        <a
          className="ranking-hero"
          href={featuredHref}
          aria-label={`Preview or start story: ${featured.title}`}
          onClick={(e) => {
            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
              e.preventDefault();
              openStoryPreview({ ...featured, description: featuredDesc });
            }
          }}
        >
          <span className="featured-rank">1</span>
          <img className="rank-cover" src={featured.image} alt={featured.title} width="320" height="480" fetchPriority="high" />
          <div>
            <h1>{featured.title}</h1>
            <p>{featuredDesc}</p>
            <span className="story-stat">
              <span>▧ {featured.stats}</span>
              <span>◌ {featured.comments}</span>
            </span>
            <div className="chips">
              {(featured.tags ?? ['Romance', 'Popular']).map((t) => (
                <span className="chip" key={t}>{t}</span>
              ))}
            </div>
          </div>
        </a>
        <section aria-label={`${period} story shelf`}>
          <ol className={`ranking-grid ${styles.rankingGrid}`} aria-label={`${period} stories`}>
            {filteredStories.slice(1).map((story, index) => (
              <li className="rank-card" key={`${story.title}-${index}`}>
                <span className="rank-number">{index + 2}</span>
                <StoryCard story={story} />
              </li>
            ))}
          </ol>
          {filteredStories.length === 0 && <p className="muted">No stories match this category.</p>}
        </section>
      </div>
    </main>
  );
}
