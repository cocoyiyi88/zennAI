'use client';

import { useState } from 'react';
import type { Story } from '../../components/StoryCatalog';
import { StoryCard } from '../../components/StoryCatalog';
import { DiscoveryBar } from '../../components/SiteShell';
import { featuredRankingImage, homeCoverImages, rankingCoverImages } from '../../components/storyAssets';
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
  ['Jungkook Choi', 'The dependable older man next door you can trust.'],
  ['Gitae Beom', "Secretary to My Best Friend's Ex"],
  ['[BL] Hyeokju Moon', 'I posed as a girl online and accidentally revealed my secret.'],
  ['My Husband Changed After the Divorce', "Divorce? Don’t be ridiculous. Where are you going?"],
  ['Geontae Ma', "What are you staring at? Like there’s something on my face?"],
  ['The Captain Who Hates Only Me', 'My captain, who singled me out, is impossible to understand.'],
  ['My Chubby Champion Girlfriend', 'Help her cut weight, or love every extra pound.'],
  ['Living with My Sassy American Step-sister', 'A gentle giant with zero dating experience.'],
  ["My 200lb Girlfriend's Diet", 'Will you help her lose weight, or fatten her up?'],
  ['The Madam Who Came Alone', 'Three days without her husband, private life begins.'],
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
  ['228', '1.2K'], ['249', '1.2K'], ['122', '2.3K'], ['30', '1.2K'], ['141', '727'],
  ['40', '1.2K'], ['27', '2.7K'], ['30', '2.1K'], ['30', '975'], ['30', '1.8K'],
];

const rankingTags: string[][] = [
  ['Dating Show', 'Swimming Pool', 'Harem'], ['Childhood Friends', 'Drama', 'Slice of Life'], ['Brat', 'Dating Show'],
  ['Childhood Friends', 'Unrequited Love', 'Friends'], ['Sim', 'Comedy', 'Slice of Life'], ['Romance', 'SeaStars', 'Mature'],
  ['Thriller', 'Harem', 'Survival'], ['Childhood Friends', 'Neighbors', 'Flirtatious Male Lead'], ['Openworld', 'Slice of Life', 'Romance'],
  ['Fantasy', 'Openworld', 'Coming of Age'], ['Flirtatious Male Lead', 'Sweet Male Lead'], ['College', 'College Student', 'EnemiesToLovers'],
  ['Dating Show', 'Military'], ['Dating Show', 'Transmigration', 'EnemiesToLovers'], ['BL', 'EnemiesToLovers', 'Power Struggle'],
  ['SeaStars', 'Older Woman', 'Romance'], ['Blind Date', 'Romance'], ['Survival', 'Battle', 'Sim'],
  ['Military', 'Military Uniform', 'Hierarchical Relationship'], ['Cohabitation', 'Forbidden Love'], ['Dating Show', 'Older Man', 'Experienced Male Lead'],
  ['EnemiesToLovers', 'Second Chance', 'Love-Hate'], ['Dating Show', 'Past-Life'], ['Survival', 'Battle'],
  ['Older Man', 'Forbidden Love', 'Neighbors'], ['CEO', 'Boss'], ['BL', 'Mafia'], ['Husband and Wife', 'Contract Relationship'],
  ['Broad Shoulders', 'Flirtatious Male Lead'], ['Military', 'Hierarchical Relationship'], ['Cohabitation', 'EstablishedRelationship'],
  ['Forbidden Love', 'Doomed Relationship'], ['Romance', 'Openworld', 'Dating Show'], ['Older Man', 'Mafia', 'Mystery'],
  ['Younger Male', 'Tsundere'], ['Amnesia', 'Cohabitation', 'EnemiesToLovers'], ['Dating Show', 'College Student'],
  ['Tsundere', 'Comedy', 'Slice of Life'], ['Abs', 'Muscular'], ['BL', 'Contract Relationship', 'CEO'],
  ['Vampire', 'EstablishedRelationship'], ['Husband and Wife', 'Contract Relationship'], ['Older Man', 'Forbidden Love'],
  ['CEO', 'Boss'], ['BL', 'Mafia'], ['Husband and Wife', 'Contract Relationship'], ['Broad Shoulders', 'Flirtatious Male Lead'],
  ['Cohabitation', 'EstablishedRelationship'], ['Cohabitation', 'Tsundere'], ['Cohabitation', 'EstablishedRelationship'],
  ['Forbidden Love', 'Older Woman'],
];

const rankedStories: Story[] = stories.map(([title, description], index) => ({
  title,
  description,
  image: index === 3 ? homeCoverImages[5] : rankingCoverImages[index] ?? homeCoverImages[index - rankingCoverImages.length],
  stats: rankingCounts[index][0],
  comments: rankingCounts[index][1],
  tags: rankingTags[index],
}));

const periodSlugs: Record<string, string> = {
  AgD2ZDAkAM5WCw: 'Weekly',
  AgFVm4MTABmYCw: 'Monthly',
  AgFh8Vi2AGBNCw: 'New Releases',
};

function countValue(value?: string) {
  if (!value) return 0;
  const parsed = Number.parseFloat(value.replace(/,/g, ''));
  return Number.isNaN(parsed) ? 0 : parsed * (value.toLowerCase().includes('k') ? 1000 : 1);
}

function matchesGenre(story: Story, genre: string) {
  if (genre === 'ALL') return true;
  const text = `${story.title} ${story.description}`.toLocaleLowerCase();
  const terms: Record<string, string[]> = {
    Drama: ['love', 'friend', 'husband', 'wife', 'dating', 'roommate', 'romance', 'relationship'],
    Fantasy: ['dragon', 'knight', 'apocalypse', 'zombie', 'island', 'battle', 'survival', 'idol'],
    Mystery: ['secret', 'crime', 'enemy', 'mistook', 'villain', 'mystery', 'spy', 'stranger'],
  };
  return (terms[genre] ?? []).some((term) => text.includes(term));
}

export default function DiscoveryClient({ slug, initialGenre = 'ALL' }: { slug: string; initialGenre?: string }) {
  const [period, setPeriod] = useState(periodSlugs[slug] ?? 'New Releases');
  const [genre, setGenre] = useState(initialGenre);
  const sortedStories = [...rankedStories];
  if (period === 'Weekly') sortedStories.sort((a, b) => countValue(b.stats) - countValue(a.stats));
  if (period === 'Monthly') sortedStories.sort((a, b) => countValue(b.comments) - countValue(a.comments));
  const filteredStories = sortedStories.filter((story) => matchesGenre(story, genre));
  const firstStory = filteredStories[0] ?? rankedStories[0];
  const featured = firstStory.title === rankedStories[0].title ? { ...firstStory, image: featuredRankingImage } : firstStory;
  const featuredHref = `/story-sessions/?title=${encodeURIComponent(featured.title)}&desc=${encodeURIComponent(featured.description)}&image=${encodeURIComponent(featured.image)}`;

  return <main className={`width content ${styles.discoveryPage}`}>
    <div className={styles.discoveryContent}>
    <div className="ranking-tools">
      <nav className="tabs" aria-label="Ranking period">{['New Releases', 'Weekly', 'Monthly'].map((item) => <button key={item} aria-pressed={period === item} onClick={() => setPeriod(item)}>{item}</button>)}</nav>
      <select className="select" aria-label="Story category" value={genre} onChange={(event) => setGenre(event.target.value)}><option>ALL</option><option>Drama</option><option>Fantasy</option><option>Mystery</option></select>
    </div>
    <DiscoveryBar />
    <a className="ranking-hero" href={featuredHref} aria-label={`Start story: ${featured.title}`}>
      <span className="featured-rank">1</span>
      <img className="rank-cover" src={featured.image} alt={featured.title} width="320" height="480" fetchPriority="high" />
      <div><h1>{featured.title}</h1><p>{featured.description}</p><span className="story-stat"><span>▧ {featured.stats}</span><span>◌ {featured.comments}</span></span><div className="chips"><span className="chip">Cold Male Lead</span><span className="chip">Romance</span></div></div>
    </a>
    <section aria-label={`${period} story shelf`}>
      <ol className={`ranking-grid ${styles.rankingGrid}`} aria-label={`${period} stories`}>
        {filteredStories.slice(1).map((story, index) => <li className="rank-card" key={story.title}>
          <span className="rank-number">{index + 2}</span>
          <StoryCard story={story} />
        </li>)}
      </ol>
      {filteredStories.length === 0 && <p className="muted">No stories match this category.</p>}
    </section>
    <div className={`ranking-skeletons ${styles.rankingSkeletons}`} aria-hidden="true">{Array.from({ length: 5 }, (_, index) => <div className="ranking-skeleton" key={index} />)}</div>
    </div>
  </main>;
}
