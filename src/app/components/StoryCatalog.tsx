import { homeCoverImages, rankingCoverImages } from './storyAssets';

export type Story = { title: string; description: string; image: string; stats?: string; comments?: string };

const arrivals = [
  ['Picked Up a Sly Blonde', 'Found a woman on the run on a rainy night.'],
  ['The International Dorm', 'A system glitch lands you in a dorm with foreign girls from all over the world?'],
  ['Ryokan Crime Romance', 'A snowbound hot spring ryokan, where dangerous singles clash in a reality dating show.'],
  ['A Drifter Becomes a Knight', 'From the backstreets to knighthood.'],
  ['Game of Chicken', 'Be the last squad standing among a hundred players.'],
  ['Doyoung Woo', "Is It Okay to Like My Best Friend's Boyfriend?"],
  ['Heart Island', "You've joined a dating reality show."],
  ['Ihyun Cha', 'A childhood friend who feels more like a husband than my real one.'],
  ['Hanseong Choi', 'I Thought We Were Just Friends?'],
  ['Bad Girl Signal', 'Co-living on a dating reality show with three former school bullies.'],
  ['Random Weapon Battle Royale', 'Survive with randomized weapons that change every time.'],
  ['Zombie Campus', "Class wasn't cancelled—the apocalypse arrived instead."],
];

const newAndHot = [
  ['Divine Company', "Win a god's heart, win forever. Do you have what it takes?"],
  ['Campus House', 'A dating show with the guys from my major...?'],
  ['Operation: LOVE', 'Special forces veterans are risking their lives over one woman.'],
  ["A Secret with My Roommate's Boyfriend", "My roommate's boyfriend mistook me for his girlfriend."],
  ['I Became the Dating Show Villain', 'Time to be the villainess on a dating show.'],
  ['Zaddy House', 'The man who saved my life is one of these older men.'],
  ['Love or Money', 'The man who claimed to love me was only after the $100,000.'],
  ['Villain Haven Gym', 'A ruined gym overrun by gym villains.'],
  ["The Secret Housewives' Lounge", 'Devoted housewives by day, but by night...'],
  ['Yigeon Seo', 'The childhood friend who only reacts to me.'],
  ['Country Village Story', 'Rural life starting with a sudden passing shower.'],
  ['Muwon Jin', 'My Employer Mistook Me for His Wife'],
];

const survival = [
  ['Into the Apocalypse', 'Surviving the Apocalypse'],
  ['Apocalypse Seoul', 'A three-way faction war and a struggle for survival in a zombie-infested city.'],
  ['Surviving Joseon', 'Born a slave, climb over the walls of caste.'],
  ['Underground Idols', 'Raising Underground Idols!'],
  ['Deserted Island: Survival', 'Stranded on an uncharted island with six women.'],
  ['Era of the Manager: Soccer Boss', 'The Ultimate Sweep: Champions League, World Cup, and Premier League?!'],
  ['Cellblock Conqueror', 'Surviving in a maximum-security prison crawling with ruthless thugs.'],
  ['Love on the Line', 'Pick a partner. Share a bed. Every night.'],
  ['82nd Fighter Wing', 'We heard everything, Chickie. Explain yourself.'],
  ["Singles' Island", "Welcome to Singles' Island. Come for the sun. Stay for the heat."],
  ['Taeha Seong', 'The man who confessed to me over a game of Truth or Dare.'],
  ['Arise of the Dead', 'How will you survive the zombie apocalypse?'],
];

const homeCounts: Record<number, Array<[string, string]>> = {
  0: [['100', '157'], ['336', '8.5K'], ['120', '3.4K'], ['417', '6.7K'], ['155', '3.6K'], ['329', '19.4K'], ['184', '4.8K'], ['234', '17.0K']],
  8: [['488', '164'], ['617', '2.2K'], ['509', '4.3K'], ['172', '1.6K'], ['480', '3.7K'], ['658', '1.9K'], ['465', '2.0K'], ['148', '2.5K']],
  16: [['251', '304.8K'], ['328', '247.9K'], ['208', '45.3K'], ['225', '78.3K'], ['533', '357.0K'], ['4', '24.8K'], ['267', '62.4K'], ['233', '45.5K']],
};

function makeStories(items: string[][], start: number): Story[] {
  return items.map(([title, description], index) => {
    const counts = homeCounts[start]?.[index];
    return {
      title,
      description,
      image: homeCoverImages[start + index] ?? homeCoverImages[index],
      stats: counts?.[0] ?? ['0k', '3k', '4k', '5k', '8k', '45', '6k', '7k', '9k', '120', '148', '155'][index % 12],
      comments: counts?.[1],
    };
  });
}

export const arrivalsStories = makeStories(arrivals, 0);
export const hotStories = makeStories(newAndHot, 8);
export const survivalStories = makeStories(survival, 16);
const dangerous = [
  ['Doyoung Woo', "Is It Okay to Like My Best Friend's Boyfriend?"],
  ['Heart Island', "You've joined a dating reality show."],
  ['Ihyun Cha', 'A childhood friend who feels more like a husband than my real one.'],
  ['Bad Girl Signal', 'Co-living on a dating reality show with three former school bullies.'],
  ['Hanseong Choi', 'I Thought We Were Just Friends?'],
  ['Villain Haven Gym', 'A ruined gym overrun by gym villains.'],
  ["The Secret Housewives' Lounge", 'Devoted housewives by day, but by night...'],
  ['Zombie Campus', "Class wasn't cancelledâ€”the apocalypse arrived instead."],
  ['Yigeon Seo', 'The childhood friend who only reacts to me.'],
  ['Country Village Story', 'Rural life starting with a sudden passing shower.'],
  ['A Drifter Becomes a Knight', 'From the backstreets to knighthood.'],
  ['Love on the Line', 'Pick a partner. Share a bed. Every night.'],
];
export const dangerousStories: Story[] = dangerous.map(([title, description], index) => ({
  title,
  description,
  image: rankingCoverImages[index],
  stats: ['0k', '3k', '4k', '5k', '8k', '45', '6k', '7k', '9k', '120', '148', '155'][index],
}));

export const allStories: Story[] = [...arrivalsStories, ...hotStories, ...survivalStories, ...dangerousStories]
  .filter((story, index, collection) => collection.findIndex((item) => item.title === story.title) === index);

export function StoryCard({ story }: { story: Story }) {
  const sessionHref = `/story-sessions/?title=${encodeURIComponent(story.title)}&desc=${encodeURIComponent(story.description)}&image=${encodeURIComponent(story.image)}`;
  return <a className="card" href={sessionHref}>
    <div className="cover">
      <img src={story.image} alt={story.title} width="320" height="480" loading="lazy" />
      {story.stats && <span className="stats"><span className="stat-item"><span aria-hidden="true">▧</span>{story.stats}</span>{story.comments && <span className="stat-item"><span aria-hidden="true">◌</span>{story.comments}</span>}</span>}
    </div>
    <strong className="card-title">{story.title}</strong>
    <p className="desc">{story.description}</p>
  </a>;
}

export function StorySection({ title, stories, variant = 'stories', gridClass = '' }: {
  title: string;
  stories: Story[];
  variant?: 'stories' | 'features';
  gridClass?: string;
}) {
  return <section className={`section ${variant === 'features' ? 'feature-section' : ''}`}>
    <div className="section-head">
      <h2>{title}</h2>
      <div className="arrows">
        <button className="icon-button" aria-label={`Scroll ${title} left`} onClick={(event) => event.currentTarget.closest('.section')?.querySelector('.row')?.scrollBy({ left: -340, behavior: 'smooth' })}>‹</button>
        <button className="icon-button" aria-label={`Scroll ${title} right`} onClick={(event) => event.currentTarget.closest('.section')?.querySelector('.row')?.scrollBy({ left: 340, behavior: 'smooth' })}>›</button>
      </div>
    </div>
    <div className={`row ${variant === 'features' ? 'feature-row' : ''} ${gridClass}`}>
      {stories.map((story) => variant === 'features'
        ? <a key={story.title} className="feature" href={`/story-sessions/?title=${encodeURIComponent(story.title)}&desc=${encodeURIComponent(story.description)}&image=${encodeURIComponent(story.image)}`}>
          <img src={story.image} alt={story.title} width="320" height="480" loading="lazy" />
          {story.stats && <span className="stats"><span className="stat-item"><span aria-hidden="true">▧</span>{story.stats}</span>{story.comments && <span className="stat-item"><span aria-hidden="true">◌</span>{story.comments}</span>}</span>}
          <div className="feature-caption"><strong>{story.title}</strong><div className="chips"><span className="chip hot">HOT</span><span className="chip">Romance</span></div></div>
        </a>
        : <StoryCard key={story.title} story={story} />)}
    </div>
  </section>;
}
