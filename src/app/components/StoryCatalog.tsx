'use client';

import Link from 'next/link';
import { featuredRankingImage, homeCoverImages, homeHeroImages, rankingCoverImages } from './storyAssets';
import type { StoryPreference } from '../lib/storyEngine';
import { isIndonesian, localizeShelfTitle, localizeStoryDescription, useAppLanguage } from '../lib/i18n';
import type { CatalogCharacter, DynamicCatalogRow } from '../lib/catalogSync';
import { originalStories } from '../lib/originalStories';

import badBoyCard1 from '../assets/bad-boy-1.png';
import badBoyCard2 from '../assets/bad-boy-2.png';
import badBoyCard3 from '../assets/bad-boy-3.png';
import badBoyCard4 from '../assets/bad-boy-4.png';

export type AudienceGroup = 'female' | 'male' | 'all';

export type Story = {
  title: string;
  description: string;
  image: string;
  stats?: string;
  comments?: string;
  subtitle?: string;
  tags?: string[];
  audience?: AudienceGroup;
  capturedCard?: boolean;
  characters?: CatalogCharacter[];
  genre?: string;
  opening?: string;
  artStyle?: import('../lib/storyEngine').ArtStyleId;
};

export type HeroSlide = {
  title: string;
  description: string;
  image: string;
  audience: AudienceGroup;
};

export type HomeShelf = {
  id: string;
  title: string;
  variant: 'stories' | 'features';
  href?: string;
  audience: AudienceGroup;
  stories: Story[];
};

const hImg = (idx: number) => homeCoverImages[((idx % homeCoverImages.length) + homeCoverImages.length) % homeCoverImages.length];
const rImg = (idx: number) => rankingCoverImages[((idx % rankingCoverImages.length) + rankingCoverImages.length) % rankingCoverImages.length];

const STORY_COVER_BY_TITLE: Record<string, string> = {
  // Verified female covers (zero same-shelf duplicates)
  'Picked Up a Sly Blonde': '/story-art/100796011848408326.jpg',
  'The International Dorm': '/story-art/100792677880075228.gif',
  'Ryokan Crime Romance': '/story-art/100472982375274654.jpg',
  'A Drifter Becomes a Knight': '/story-art/100350457209165448.jpg',
  'Game of Chicken': '/story-art/99772543489046292.jpg',
  'War Room: State of Emergency': '/story-art/custom-oracle-hanbok.jpg',
  'I Acquired a Mythic Skill at the Academy': '/story-art/100796011848408326.jpg',
  'The Traitor Within': '/story-art/custom-apoc-hoodie.jpg',
  'Bad Girl Signal': '/story-art/96304547818915690.jpg',
  'Random Weapon Battle Royale': '/story-art/99195830950443590.jpg',
  'Zombie Campus': '/story-art/97465130274581925.jpg',
  'Deserted Island: Survival': '/story-art/custom-island-trio.jpg',
  'Castaway Island: Stranded with Three': '/story-art/100328592436636351.jpg',
  'The Heavenly Oracle, Myunghee Baek': '/story-art/custom-oracle-hanbok.jpg',
  'Bureau of Jujutsu Affairs': '/story-art/custom-sorceress-rain.jpg',
  'Into the Apocalypse': '/story-art/93264883029645731.jpg',
  'Apocalypse Seoul': '/story-art/87325397871557054.jpg',
  'Surviving Joseon': '/story-art/95146266626935497.jpg',
  'Underground Idols': '/story-art/78362289845102317.jpg',
  'Cellblock Conqueror': '/story-art/89636040985284789.jpg',
  'Arise of the Dead': '/story-art/87189700426637361.jpg',
  'Heart Island': '/story-art/97432226177765046.jpg',
  'Villain Haven Gym': '/story-art/96304547818915690.jpg',
  "The Secret Housewives' Lounge": '/story-art/97612792743340952.jpg',
  'Country Village Story': '/story-art/97586149249290967.jpg',
  'Saerom Lee': '/story-art/custom-apoc-hoodie.jpg',
  "Woman Next Door's Secret": '/story-art/97612792743340952.jpg',
  'Taming the Bad Girl': '/story-art/89636040985284789.jpg',
  'Dabin Jo': '/story-art/custom-sorceress-rain.jpg',
  'My Chubby Champion Girlfriend': '/story-art/78362228390118375.jpg',
  "My 200lb Girlfriend's Diet": '/story-art/78362228390118375.jpg',
  'My Plump Live-in Girlfriend': '/story-art/100195201523396768.jpg',
  'Living with My Sassy American Stepsister': '/story-art/custom-sassy-stepsister.jpg',
  'Taming the Delinquent Girl': '/story-art/96304547818915690.jpg',
  'Gangster Girlfriend': '/story-art/87325397871557054.jpg',
  "The Delinquent Girls' Hideout": '/story-art/89636040985284789.jpg',
  'Bunny House': '/story-art/custom-island-trio.jpg',
  'Spike Girls': '/story-art/99772543489046292.jpg',
  'The Club': '/story-art/custom-ryokan-duo.jpg',
  'The Madam Who Came Alone': '/story-art/custom-ryokan-duo.jpg',
  'Welcome to the Lantern Alley': '/story-art/97586149249290967.jpg',
  'The Noise Next Door': '/story-art/custom-apoc-hoodie.jpg',
  "Her Corset's About to Burst": '/story-art/95146266626935497.jpg',
  "College Girls' Dorm": '/story-art/100792677880075228.gif',
  'Sorcery Control Bureau': '/story-art/custom-sorceress-rain.jpg',
  // Verified male covers (zero same-shelf duplicates)
  'Divine Company': '/story-art/98878081535600418.jpg',
  'Campus House': '/story-art/100651197614062784.jpg',
  'Operation: LOVE': '/story-art/99211163765584082.jpg',
  "A Secret with My Roommate's Boyfriend": '/story-art/99786194707068842.jpg',
  'I Became the Dating Show Villain': '/story-art/100351957125863582.jpg',
  'Zaddy House': '/story-art/98750280656500224.jpg',
  'Love or Money': '/story-art/98606934780815621.jpg',
  'Muwon Jin': '/story-art/100217329748558051.jpg',
  'Doyoung Woo': '/story-art/100328623390649606.jpg',
  'Ihyun Cha': '/story-art/95721535116987511.jpg',
  'Hanseong Choi': '/story-art/95436548417300131.jpg',
  'Yigeon Seo': '/story-art/96136760676888777.jpg',
  'Love on the Line': '/story-art/96684953944776267.jpg',
  'My Stepbrother Beomgyu Crosses the Line': '/story-art/97719813698280621.jpg',
  'Haseong Baek': '/story-art/custom-stepbro-tall.jpg',
  'Taeheon Joo': '/story-art/99460201454817048.jpg',
  'Ren': '/story-art/95718682017163738.jpg',
  'Seojin Kim': '/story-art/95719602784314352.jpg',
  'Transit X Romance 2': '/story-art/96165063336964823.webp',
  'The Little Woman and Big Gentlemen': '/story-art/95718682017163738.jpg',
  "The Married Men's Mansion": '/story-art/100217329748558051.jpg',
  "The Pharaoh's Sacrifice": '/story-art/96728104726220926.jpg',
  'The Real Agenda: Class Reunion': '/story-art/100651197614062784.jpg',
  "Singles' Island": '/story-art/97308458960846475.jpg',
  'Their Secret Hideout 2': '/story-art/95139296532557281.jpg',
  'The Older Man Next Door, Taebeom Gu': '/story-art/95730040897028545.jpg',
  'My Older Boss Next Door: Taebeom Gu': '/story-art/96136760676888777.jpg',
  'Taebeom Gu: Late-Night Spin-Off': '/story-art/96728104726220926.jpg',
  'Doctor Taebeom Gu': '/story-art/98156941863351897.jpg',
  'Jihoon Cha': '/story-art/97722362157364440.jpg',
  'Taeho Geum': '/story-art/96742180273574864.jpg',
  'Dojin Baek': '/story-art/97719813698280621.jpg',
  'Chihuahua Younger Husband, Isol Yoon': '/story-art/96742180273574864.jpg',
  'Sian Ryu': '/story-art/96728104726220926.jpg',
  'Joowon Seo': '/story-art/95710600918733286.jpg',
  'Minwoo Song': '/story-art/96136760676888777.jpg',
  '[BL] Logan Kim': '/story-art/96622874973963548.jpg',
  '[BL] Hyunjae Moon': '/story-art/95718682017163738.jpg',
  '[BL] My Stepbrother': '/story-art/100328561465945350.webp',
  'Gijun Sung': '/story-art/78167525476588216.png',
  'Hyuksoo Cha': '/story-art/98156941863351897.jpg',
  'Taewon Choi': '/story-art/97308458960846475.jpg',
  'Jaeho Kang': '/story-art/97722362157364440.jpg',
  'Era of the Manager: Soccer Boss': '/story-art/85551887796933116.jpg',
  '82nd Fighter Wing': '/story-art/96745453156088156.jpg',
  'Taeha Seong': '/story-art/95721535116987511.jpg',
  'A Killer Lives Upstairs': '/story-art/96717339793309927.jpg',
  'Errand Agency, Mr. Kim': '/story-art/98156941863351897.jpg',
  'Youngwoo Gu': '/story-art/95719602784314352.jpg',
  'Chanhyuk Woo': '/story-art/78167499689955679.png',
  'Taehyuk Kwon': '/story-art/95730040897028545.jpg',
  'Geonhyuk Park': '/story-art/100220318022381354.jpg',
  'Ihyeon Beom': '/story-art/95710600918733286.jpg',
  'Jaejun Park': '/story-art/96717339793309927.jpg',
  'Discarded and Bought by the Dragon Archduke': '/story-art/custom-stepbro-tall.jpg',
  "The Tiger Shifter's True Mate": '/story-art/95730040897028545.jpg',
  'How to Care for a Sealed Wolf God': '/story-art/96622874973963548.jpg',
  'My Dragon Husband Imprinted on the Wrong Girl': '/story-art/99457995133471241.jpg',
  'The Kept Husband of the North Sea Ice Palace': '/story-art/custom-ryokan-duo.jpg',
};

export function getStoryCover(title: string, fallback: string): string {
  return STORY_COVER_BY_TITLE[title] ?? fallback;
}

function withResolvedCover(story: Story): Story {
  return { ...story, image: STORY_COVER_BY_TITLE[story.title] ?? story.image };
}

export const heroSlides: HeroSlide[] = [
  {
    title: 'Into the Apocalypse',
    description: 'Surviving the Apocalypse — lead the last refuge before the city falls.',
    image: homeHeroImages[0],
    audience: 'all',
  },
  {
    title: 'Castaway Island: Stranded with Three',
    description: 'A cruise sinks. Survive on an uncharted desert island together.',
    image: homeHeroImages[1],
    audience: 'female',
  },
  {
    title: 'Doyoung Woo',
    description: "Is It Okay to Like My Best Friend's Boyfriend?",
    image: homeHeroImages[2],
    audience: 'male',
  },
  {
    title: 'Yijun Choi',
    description: "A sweet stepbrother—until we're alone.",
    image: homeHeroImages[3],
    audience: 'male',
  },
  {
    title: 'The Heavenly Oracle, Myunghee Baek',
    description: 'Your 2027 fortune reading—and a fate she never foresaw.',
    image: homeHeroImages[4],
    audience: 'female',
  },
  {
    title: 'Ryokan Crime Romance',
    description: 'A snowbound hot spring ryokan where dangerous singles clash every night.',
    image: homeHeroImages[5],
    audience: 'all',
  },
  {
    title: 'Bureau of Jujutsu Affairs',
    description: 'Your spell can change a cursed Seoul.',
    image: homeHeroImages[6],
    audience: 'female',
  },
  {
    title: '[BL] My Stepbrother',
    description: "Back home, under my stepbrother's roof.",
    image: homeHeroImages[7],
    audience: 'male',
  },
];

const arrivals = [
  ['Picked Up a Sly Blonde', 'Found a woman on the run on a rainy night.'],
  ['The International Dorm', 'A system glitch lands you in a dorm with foreign girls from all over the world?'],
  ['Ryokan Crime Romance', 'A snowbound hot spring ryokan, where dangerous singles clash in a reality dating show.'],
  ['A Drifter Becomes a Knight', 'From the backstreets to knighthood.'],
  ['Game of Chicken', 'Be the last squad standing among a hundred players.'],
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
    return withResolvedCover({
      title,
      description,
      image: hImg(start + index),
      stats: counts?.[0] ?? ['120', '245', '312', '418', '189', '276', '390', '512'][index % 8],
      comments: counts?.[1] ?? ['2.1K', '4.6K', '8.9K', '12.4K', '3.2K', '5.7K', '1.9K', '14.0K'][index % 8],
    });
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
  ['Zombie Campus', "Class wasn't cancelled—the apocalypse arrived instead."],
  ['Yigeon Seo', 'The childhood friend who only reacts to me.'],
  ['Country Village Story', 'Rural life starting with a sudden passing shower.'],
  ['A Drifter Becomes a Knight', 'From the backstreets to knighthood.'],
  ['Love on the Line', 'Pick a partner. Share a bed. Every night.'],
];

export const dangerousStories: Story[] = dangerous.map(([title, description], index) => ({
  title,
  description,
  image: rImg(index),
  stats: ['106', '226', '357', '329', '223', '250', '326', '234', '285', '203', '417', '555'][index],
  comments: ['103.8K', '23.0K', '10.7K', '19.4K', '7.9K', '15.9K', '13.9K', '17.0K', '9.2K', '10.0K', '6.7K', '6.8K'][index],
}));

export const badBoyStories: Story[] = [
  { title: 'The Older Man Next Door', subtitle: "Aren't you dating anyone?", description: "Aren't you dating anyone?", image: badBoyCard1.src, capturedCard: true },
  { title: 'Taeyang Nam', subtitle: 'Taming the CEO', description: 'Taming the CEO', image: badBoyCard2.src, capturedCard: true },
  { title: '[BL] Dohoon Kwon', subtitle: 'VIP Tipping Male Dealers Only', description: 'VIP Tipping Male Dealers Only', image: badBoyCard3.src, capturedCard: true },
  { title: 'Geona Kim', subtitle: "Sister's BF Is My Crush?!", description: "Sister's BF Is My Crush?!", image: badBoyCard4.src, capturedCard: true },
  { title: 'Jaejun Park', subtitle: 'Hey neighbor, close your curtains.', description: 'Late-night tension across the balcony.', image: '/story-art/96717339793309927.jpg', capturedCard: true },
  { title: 'Taeheon Joo', subtitle: 'Just let me stay tonight.', description: 'A dangerous pact behind closed doors.', image: '/story-art/99460201454817048.jpg', capturedCard: true },
];

const editorSpotlightStories: Story[] = [
  { title: 'My Stepbrother Beomgyu Crosses the Line', subtitle: 'Forbidden Tension', description: 'Forbidden tension under the same roof.', image: hImg(39), stats: '412', comments: '18.2K', tags: ['HOT', 'Romance'] },
  { title: 'Haseong Baek', subtitle: 'After Hours Pact', description: 'A cold heir who only drops his guard around you.', image: hImg(40), stats: '328', comments: '14.5K', tags: ['HOT', 'Office'] },
  { title: 'Taeheon Joo', subtitle: 'Dangerous Promise', description: 'Once the clock hits midnight, the rules change.', image: hImg(41), stats: '295', comments: '9.8K', tags: ['HOT', 'Dark'] },
  { title: 'Ren', subtitle: 'Midnight Deal', description: 'One secret contract binds both of your fates.', image: hImg(42), stats: '364', comments: '11.4K', tags: ['BL', 'Drama'] },
  { title: 'Doyoung Woo', subtitle: 'Hidden Crush', description: "Is it okay to fall for your best friend's boyfriend?", image: featuredRankingImage, stats: '510', comments: '103.8K', tags: ['HOT', 'Romance'] },
  { title: 'Seojin Kim', subtitle: 'CEO Sponsor', description: 'Could there be a better deal than staying by his side?', image: rImg(27), stats: '247', comments: '6.3K', tags: ['HOT', 'CEO'] },
].map(withResolvedCover);

const limitedPromoStories: Story[] = [
  { title: 'Saerom Lee', subtitle: 'Rooftop Secret', description: 'She hides a softer side beneath her cold reputation.', image: rImg(17), stats: '389', comments: '15.4K', tags: ['HOT', 'Campus'] },
  { title: "Woman Next Door's Secret", subtitle: 'Thin Walls', description: 'Every midnight knock pulls you deeper into her world.', image: rImg(28), stats: '422', comments: '21.0K', tags: ['HOT', 'Neighbors'] },
  { title: 'Taming the Bad Girl', subtitle: 'Detention Bet', description: 'Who breaks first when the rebel catches feelings?', image: rImg(15), stats: '274', comments: '8.7K', tags: ['HOT', 'School'] },
  { title: 'Dabin Jo', subtitle: 'After-School Signal', description: 'Caught in the rain with the most popular girl on campus.', image: rImg(1), stats: '345', comments: '12.9K', tags: ['HOT', 'Romance'] },
  { title: 'Heart Island', subtitle: 'Beach Villa Romance', description: 'Waves, confessions, and stolen glances under summer skies.', image: hImg(9), stats: '226', comments: '23.0K', tags: ['HOT', 'Dating Show'] },
  { title: 'Country Village Story', subtitle: 'Rainy Cottage', description: 'Summer days in a quiet village house full of unexpected sparks.', image: rImg(13), stats: '203', comments: '10.0K', tags: ['HOT', 'Slice of Life'] },
].map(withResolvedCover);

const tooManyGoodChoices: Story[] = [
  ['The Little Woman and Big Gentlemen', 'Surrounded by towering protectors inside an aristocratic estate.', rImg(11), '412', '12.4K'],
  ["The Married Men's Mansion", 'Four mysterious guests trapped in a stormy cliffside villa.', rImg(6), '368', '14.9K'],
  ["The Pharaoh's Sacrifice", 'Chosen by an ancient ruler beneath golden desert sands.', rImg(10), '295', '9.3K'],
  ['The Real Agenda: Class Reunion', 'Ten years after graduation, old crushes return bolder.', rImg(34), '518', '22.1K'],
  ["Singles' Island", 'Come for the tropical sun, stay for the secret confessions.', rImg(32), '441', '16.4K'],
  ['Their Secret Hideout 2', 'Three delinquent guys separated from you by just one thin wall.', rImg(35), '395', '11.8K'],
  ['Heart Island', 'Cameras roll 24/7 while alliances shift every night.', rImg(1), '226', '23.0K'],
  ['Love on the Line', 'Pick a new partner and gamble everything before dawn.', rImg(11), '555', '6.8K'],
].map(([title, description, image, stats, comments]) => ({ title, description, image, stats, comments }));

const taebeomGuStories: Story[] = [
  ['The Older Man Next Door, Taebeom Gu', 'He knows you are hiding in the hallway—and unlocks his door.', hImg(24), '482', '19.5K'],
  ['My Older Boss Next Door: Taebeom Gu', 'Strict team leader by day, dangerous neighbor after 8 PM.', rImg(26), '364', '14.2K'],
  ['Taebeom Gu: Late-Night Spin-Off', 'An unexpected blackout leaves only candlelight between you two.', rImg(31), '319', '11.6K'],
  ['Doctor Taebeom Gu', '"Stay still while I check your pulse—why is it racing so fast?"', rImg(27), '405', '17.8K'],
].map(([title, description, image, stats, comments]) => ({ title, description, image, stats, comments }));

const harshToEveryoneStories: Story[] = [
  ['My Chubby Champion Girlfriend', 'Help her win the championship, or adore every extra hug.', rImg(28), '278', '8.4K'],
  ['Living with My Sassy American Stepsister', 'A chaotic housemate who steals your hoodies and your peace.', rImg(2), '310', '9.7K'],
  ['Taming the Delinquent Girl', 'She threatens everyone—except when you patch her knuckles.', rImg(19), '266', '7.2K'],
  ['Gangster Girlfriend', 'Feared across the district, impossibly clumsy around you.', hImg(25), '392', '15.1K'],
  ['Ihyun Cha', 'A childhood friend who acts more protective than a real spouse.', rImg(2), '357', '10.7K'],
  ['Jihoon Cha', '"You look even prettier than in your photos."', rImg(18), '214', '5.7K'],
  ['Yigeon Seo', 'Cold to every stranger, soft-spoken only when you call his name.', rImg(8), '285', '9.2K'],
  ['Taeho Geum', 'The boy who once leaned on your shoulder returned twice as bold.', rImg(23), '285', '6.9K'],
].map(([title, description, image, stats, comments]) => ({ title, description, image, stats, comments }));

const steadySellersStories: Story[] = [
  ["The Delinquent Girls' Hideout", 'An abandoned rooftop club where three tough girls claim you as theirs.', hImg(26), '520', '34.2K'],
  ['Bunny House', 'A plush-themed sharehouse hiding late-night flirtations.', hImg(27), '412', '18.9K'],
  ['Villain Haven Gym', 'Late-night personal training with dangerously intense coaches.', rImg(5), '250', '15.9K'],
  ["The Secret Housewives' Lounge", 'Elegant afternoons give way to whispered confessions at dusk.', rImg(6), '326', '13.9K'],
  ['Country Village Story', 'Stranded in a tranquil countryside cottage after a sudden storm.', rImg(9), '203', '10.0K'],
  ['Zaddy House', 'The man who pulled you out of danger refuses to let you leave.', rImg(22), '658', '19.0K'],
  ['I Became the Dating Show Villain', 'Play the villainess role to steal the spotlight and every heart.', rImg(15), '480', '13.7K'],
].map(([title, description, image, stats, comments]) => ({ title, description, image, stats, comments }));

const ultimateHaremStories: Story[] = [
  { title: "The Delinquent Girls' Hideout", subtitle: '3-on-1 Turf War', description: 'Only one rooftop key—and all three claim your seat.', image: hImg(28), stats: '520', comments: '34.2K', tags: ['HOT', 'Harem'] },
  { title: 'Spike Girls', subtitle: 'Varsity Locker Room', description: 'Survive summer training camp as the team manager.', image: hImg(29), stats: '410', comments: '16.5K', tags: ['HOT', 'Sports'] },
  { title: 'The Club', subtitle: 'VIP Velvet Room', description: 'An invitation-only lounge where every glance has a price.', image: hImg(30), stats: '388', comments: '22.3K', tags: ['HOT', 'VIP'] },
  { title: 'Arise of the Dead', subtitle: 'Bunker Squad', description: 'Scavenge ruined streets with fierce allies.', image: hImg(23), stats: '233', comments: '45.5K', tags: ['HOT', 'Survival'] },
  { title: 'Underground Idols', subtitle: 'Backstage Heat', description: 'Produce a runaway girl group before the final showcase.', image: hImg(19), stats: '225', comments: '78.3K', tags: ['HOT', 'Idol'] },
  { title: 'Operation: LOVE', subtitle: 'Special Ops Villa', description: 'Elite veterans compete over one protected VIP: you.', image: rImg(14), stats: '509', comments: '14.3K', tags: ['HOT', 'Action'] },
];

const youngerBolderStories: Story[] = [
  ['Dojin Baek', 'Your quiet junior suddenly blocks the stairwell after class.', hImg(31), '341', '12.0K'],
  ['Chihuahua Younger Husband, Isol Yoon', 'Acts fierce in public, melts the moment you pat his hair.', hImg(32), '298', '9.6K'],
  ['Sian Ryu', '"Don\'t call me kid anymore—I am taller than you now."', hImg(33), '377', '14.8K'],
  ['Joowon Seo', 'A runaway trainee hiding out in your studio apartment.', hImg(34), '264', '8.1K'],
  ['Minwoo Song', "My brother's best friend insists on babysitting me tonight.", rImg(21), '116', '4.7K'],
  ['[BL] Logan Kim', '"Think I will back off just because we are rivals?"', rImg(16), '396', '4.3K'],
  ['[BL] Hyunjae Moon', 'He bought out your studio debt with one condition.', rImg(37), '99', '5.6K'],
].map(([title, description, image, stats, comments]) => ({ title, description, image, stats, comments }));

const offTheFieldStories: Story[] = [
  ['Gijun Sung', 'The ace striker demands private recovery sessions after every match.', hImg(35), '402', '15.7K'],
  ['Hyuksoo Cha', 'Team captain who never loses his cool—until you enter the dugout.', hImg(36), '334', '11.2K'],
  ['Taewon Choi', 'Pro swimmer whose post-race glance is only meant for you.', hImg(37), '289', '9.4K'],
  ['Jaeho Kang', 'Rookie pitcher chasing both the championship and your answer.', hImg(38), '315', '10.8K'],
  ['Era of the Manager: Soccer Boss', 'Take a struggling club all the way to the Champions Trophy.', hImg(21), '248', '24.8K'],
  ['82nd Fighter Wing', '"We heard everything on the comms, Chickie. Explain yourself."', rImg(20), '501', '6.6K'],
  ['Taeha Seong', 'He confessed during a reckless game of Truth or Dare.', rImg(12), '256', '6.0K'],
  ['Hanseong Choi', '"I thought we were just friends—why are you blushing?"', rImg(4), '223', '7.9K'],
].map(([title, description, image, stats, comments]) => ({ title, description, image, stats, comments }));

const hottestGuysStories: Story[] = [
  { title: 'A Killer Lives Upstairs', subtitle: 'Penthouse Noir', description: 'Footsteps above your ceiling—and a note slipped under your door.', image: rImg(26), stats: '465', comments: '21.7K', tags: ['HOT', 'Thriller'] },
  { title: 'Errand Agency, Mr. Kim', subtitle: 'On-Demand Fixer', description: 'Any favor done cleanly, no questions asked.', image: rImg(29), stats: '382', comments: '14.4K', tags: ['HOT', 'Noir'] },
  { title: 'Youngwoo Gu', subtitle: 'Secret Bodyguard', description: '24-hour protection in a penthouse suite.', image: rImg(31), stats: '418', comments: '17.1K', tags: ['HOT', 'Bodyguard'] },
  { title: 'Chanhyuk Woo', subtitle: 'Late-Night Barista', description: 'He locks the cafe early whenever storm clouds gather.', image: rImg(36), stats: '309', comments: '11.9K', tags: ['HOT', 'Cafe'] },
  { title: 'Taehyuk Kwon', subtitle: 'Dangerous Regular', description: 'The intimidating regular who watches only you.', image: rImg(31), stats: '354', comments: '12.8K', tags: ['HOT', 'Mystery'] },
];

const nextDoorStories: Story[] = [
  ['The Madam Who Came Alone', 'Three quiet nights in a secluded suite with her unexpected neighbor.', rImg(33), '310', '13.2K'],
  ['Welcome to the Lantern Alley', 'A quirky alley guesthouse full of charm and late-night talks.', rImg(38), '244', '8.9K'],
  ['The Noise Next Door', 'One shared wall, endless whispers past midnight.', rImg(39), '388', '16.1K'],
  ["Woman Next Door's Secret", 'She only drops her disguise when the hallway lights go out.', rImg(28), '422', '21.0K'],
  ['Geonhyuk Park', "My best friend's dad mistook me in the dark hallway.", rImg(26), '226', '5.1K'],
  ['Muwon Jin', 'My employer kept calling me his wife in front of the guests.', rImg(29), '148', '7.5K'],
  ['Ihyeon Beom', 'Picked up my former rival stranded in the pouring rain.', rImg(33), '192', '6.9K'],
  ['Jaejun Park', '"Hey neighbor, close your curtains before you change."', rImg(36), '200', '5.3K'],
].map(([title, description, image, stats, comments]) => ({ title, description, image, stats, comments }));

const crushOnMeStories: Story[] = [
  ["My 200lb Girlfriend's Diet", 'Train together at dawn—or spoil her with midnight snacks.', hImg(12), '315', '12.7K'],
  ['My Plump Live-in Girlfriend', 'Should I help her slim down or pamper her endlessly?', rImg(28), '270', '14.5K'],
  ["Her Corset's About to Burst", 'A royal tailor caught in an awkward palace fitting.', hImg(18), '245', '9.1K'],
  ["College Girls' Dorm", 'A pipe burst flooded the women-only dorm—and you got assigned a room.', hImg(1), '398', '18.6K'],
  ['Picked Up a Sly Blonde', 'She promised to repay the favor by morning.', hImg(0), '100', '15.7K'],
  ['Bad Girl Signal', 'Three mischievous girls compete for your vote every evening.', hImg(5), '329', '19.4K'],
  ['Divine Company', 'An immortal CEO insists you sit right next to his desk.', hImg(8), '488', '16.4K'],
  ['Love or Money', 'Find out whether his confession is genuine or part of the prize.', hImg(14), '465', '12.0K'],
].map(([title, description, image, stats, comments]) => ({ title, description, image, stats, comments }));

const strategyFantasyStories: Story[] = [
  ['War Room: State of Emergency', 'Command a midnight crisis cabinet while traitors lurk within.', rImg(19), '412', '15.2K'],
  ['Sorcery Control Bureau', 'Hunt rogue mages with an icy partner who hides a forbidden seal.', rImg(10), '367', '13.8K'],
  ['I Acquired a Mythic Skill at the Academy', 'Ranked dead last yesterday—now every faction wants you.', rImg(3), '495', '22.4K'],
  ['The Traitor Within', 'Seven knights around the war table. Only one tells the truth.', rImg(15), '328', '11.9K'],
  ['A Drifter Becomes a Knight', 'Carve a legend out of iron and loyalty from the slums.', hImg(3), '417', '16.7K'],
  ['Random Weapon Battle Royale', 'Adapt fast when your weapon mutates every three minutes.', hImg(6), '184', '14.8K'],
  ['Cellblock Conqueror', 'Forge unlikely alliances inside an impenetrable fortress prison.', hImg(22), '267', '62.4K'],
  ['Game of Chicken', '100 contenders enter the zone; only one crew walks out.', hImg(4), '155', '13.6K'],
].map(([title, description, image, stats, comments]) => ({ title, description, image, stats, comments }));

const fantasyRomanceStories: Story[] = [
  ['Discarded and Bought by the Dragon Archduke', 'Sold at a winter auction—only to become his prized obsession.', rImg(39), '524', '28.9K'],
  ["The Tiger Shifter's True Mate", 'Marked in a bamboo grove by the fierce clan guardian.', hImg(11), '410', '17.3K'],
  ['How to Care for a Sealed Wolf God', 'Tame an ancient deity chained beneath the shrine.', hImg(13), '378', '15.6K'],
  ['My Dragon Husband Imprinted on the Wrong Girl', '"Do not misunderstand—I chose an empty vessel deliberately."', rImg(39), '280', '11.3K'],
  ['Surviving Joseon', 'Rewrite court history from the palace shadows.', hImg(18), '208', '45.3K'],
  ['Ryokan Crime Romance', 'Secret identities collide inside a mist-shrouded hot spring inn.', hImg(2), '120', '13.4K'],
  ['Into the Apocalypse', 'Protect your sanctuary when the sirens wail across the skyline.', hImg(16), '251', '304.8K'],
  ['Apocalypse Seoul', 'Negotiate between rival factions in a crumbling metropolis.', hImg(17), '328', '247.9K'],
].map(([title, description, image, stats, comments]) => ({ title, description, image, stats, comments }));

const cinematicStories: Story[] = [
  ['Apocalypse Seoul', 'Widescreen survival drama across flooded subway tunnels.', hImg(17), '328', '247.9K'],
  ['Welcome to the Lantern Alley', 'Slice-of-life drama brimming with warm lantern light.', hImg(10), '244', '8.9K'],
  ['The Kept Husband of the North Sea Ice Palace', 'Frost-kissed court intrigue beneath the aurora sky.', rImg(25), '352', '14.1K'],
  ['The Last One', 'One final round of high-stakes truth before dawn breaks.', rImg(24), '419', '19.3K'],
  ['Deserted Island: Survival', 'Ration supplies, spark a campfire, and uncover island secrets.', hImg(20), '533', '357.0K'],
  ['Zombie Campus', 'Barricade the lecture hall with classmates turned allies.', hImg(7), '234', '17.0K'],
  ['The International Dorm', 'Cultural chaos and unexpected sparks across four hallways.', hImg(1), '336', '18.5K'],
  ['Operation: LOVE', 'Helicopters inbound—protect the safehouse at all costs.', hImg(10), '509', '14.3K'],
].map(([title, description, image, stats, comments]) => ({ title, description, image, stats, comments }));

const feelTheSameStories: Story[] = [
  ['The Heavenly Oracle, Myunghee Baek', 'She foresaw everyone else’s fate—except meeting you.', featuredRankingImage, '492', '26.4K'],
  ['Our Bedroom Chemistry', 'Late-night honesty after years of pretending to be just friends.', rImg(4), '341', '14.8K'],
  ['What They Truly Feel', 'Read between the silence during a rainy car ride home.', rImg(8), '287', '11.2K'],
  ['Slump, Breakup & Reunion Counseling', 'One late-night session rekindles everything you left unsaid.', rImg(13), '316', '12.5K'],
  ['Taeha Seong', '"Was that Truth or Dare answer actually a joke?"', rImg(12), '256', '6.0K'],
  ['Doyoung Woo', "He watches only you whenever your best friend turns away.", rImg(0), '106', '103.8K'],
].map(([title, description, image, stats, comments]) => ({ title, description, image, stats, comments }));

export const homeShelvesTop: HomeShelf[] = [
  { id: 'zennai-originals', title: 'Featured Stories', variant: 'stories', href: '/discovery/AgFh8Vi2AGBNCw', audience: 'all', stories: originalStories },
  { id: 'arrivals', title: 'The New Arrivals', variant: 'stories', href: '/discovery/AgFh8Vi2AGBNCw', audience: 'all', stories: arrivalsStories },
  { id: 'new-and-hot', title: 'NEW & HOT', variant: 'stories', href: '/discovery/AgD2Y4wXAQr7Cw', audience: 'all', stories: hotStories },
];

export const homeShelvesBody: HomeShelf[] = [
  { id: 'editor-spotlight', title: "Editor's Spotlight · Featured Picks", variant: 'stories', href: '/discovery/AgD2Y4wXAQr7Cw', audience: 'male', stories: editorSpotlightStories },
  { id: 'training-survival', title: '#Training #Survival', variant: 'stories', href: '/search/?q=survival', audience: 'all', stories: survivalStories },
  { id: 'dangerous', title: "Dangerous, and That's Why He's Irresistible", variant: 'stories', href: '/discovery/AgD2Y4wXAQr7Cw', audience: 'male', stories: dangerousStories.slice(0, 8) },
  { id: 'limited-promo', title: 'Limited Time · Trending Spotlight', variant: 'stories', href: '/discovery/AgD2ZDAkAM5WCw', audience: 'female', stories: limitedPromoStories },
  { id: 'too-many-choices', title: 'Too Many Good Choices', variant: 'stories', href: '/discovery/AgD2ZWqFAM5WCw', audience: 'male', stories: tooManyGoodChoices },
  { id: 'taebeom-gu', title: 'Everything About Taebeom Gu', variant: 'stories', audience: 'male', stories: taebeomGuStories },
  { id: 'bad-boy', title: "Can't Resist a Bad Boy", variant: 'features', href: '/discovery/AgD2Y4wXAQr7Cw', audience: 'male', stories: badBoyStories },
  { id: 'harsh-soft', title: 'Harsh to Everyone, Soft for Me', variant: 'stories', href: '/discovery/AgD2ZWqFAM5WCw', audience: 'female', stories: harshToEveryoneStories },
  { id: 'steady-sellers', title: 'The Steady Sellers: Always Trending', variant: 'stories', href: '/discovery/AgD2ZDAkAM5WCw', audience: 'all', stories: steadySellersStories },
  { id: 'ultimate-harem', title: 'The Ultimate Harem', variant: 'stories', href: '/discovery/tags', audience: 'female', stories: ultimateHaremStories },
  { id: 'younger-bolder', title: 'Younger but Bolder', variant: 'stories', href: '/discovery/AgD2Y4wXAQr7Cw', audience: 'male', stories: youngerBolderStories },
  { id: 'off-the-field', title: 'Off the Field, Into Your Heart', variant: 'stories', href: '/discovery/AgFVm4MTABmYCw', audience: 'male', stories: offTheFieldStories },
  { id: 'hottest-guys', title: 'The Hottest Guys', variant: 'stories', href: '/discovery/AgD2Y4wXAQr7Cw', audience: 'male', stories: hottestGuysStories },
  { id: 'next-door', title: 'Whispers from the Woman Next Door', variant: 'stories', href: '/discovery/AgD2ZWqFAM5WCw', audience: 'female', stories: nextDoorStories },
  { id: 'crush-on-me', title: 'Everyone Has a Crush on Me?', variant: 'stories', href: '/discovery/AgFh8Vi2AGBNCw', audience: 'female', stories: crushOnMeStories },
  { id: 'strategy-fantasy', title: '#Strategy #Fantasy', variant: 'stories', href: '/search/?q=fantasy', audience: 'all', stories: strategyFantasyStories },
  { id: 'fantasy-romance', title: 'Into the Fantasy Romance', variant: 'stories', href: '/search/?q=dragon', audience: 'male', stories: fantasyRomanceStories },
  { id: 'cinematic', title: 'Cinematic Stories in Every Chat', variant: 'stories', href: '/discovery/AgFVm4MTABmYCw', audience: 'all', stories: cinematicStories },
  { id: 'feel-the-same', title: 'Does He Feel the Same?', variant: 'stories', href: '/discovery/AgD2Y4wXAQr7Cw', audience: 'male', stories: feelTheSameStories },
];

const FEMALE_STORY_TITLES = new Set([
  'Picked Up a Sly Blonde',
  'The International Dorm',
  'Bad Girl Signal',
  "The Delinquent Girls' Hideout",
  'Bunny House',
  'Underground Idols',
  'Spike Girls',
  'The Club',
  'Deserted Island: Survival',
  'Castaway Island: Stranded with Three',
  'The Heavenly Oracle, Myunghee Baek',
  'The Madam Who Came Alone',
  "Woman Next Door's Secret",
  'The Noise Next Door',
  'Saerom Lee',
  'Taming the Bad Girl',
  'Dabin Jo',
  "My 200lb Girlfriend's Diet",
  'My Plump Live-in Girlfriend',
  'My Chubby Champion Girlfriend',
  'Living with My Sassy American Stepsister',
  'Taming the Delinquent Girl',
  'Gangster Girlfriend',
  "Her Corset's About to Burst",
  "College Girls' Dorm",
  'Villain Haven Gym',
  "The Secret Housewives' Lounge",
  'Heart Island',
  'Country Village Story',
  'Welcome to the Lantern Alley',
  'Arise of the Dead',
  'Zombie Campus',
  'Into the Apocalypse',
  'Apocalypse Seoul',
  'Surviving Joseon',
  'A Drifter Becomes a Knight',
  'Cellblock Conqueror',
  'Random Weapon Battle Royale',
  'Game of Chicken',
  'Bureau of Jujutsu Affairs',
]);

const MALE_STORY_TITLES = new Set([
  'Transit X Romance 2',
  "Singles' Island",
  'Love on the Line',
  'Doyoung Woo',
  'Yijun Choi',
  'Divine Company',
  'Campus House',
  'Operation: LOVE',
  "A Secret with My Roommate's Boyfriend",
  'I Became the Dating Show Villain',
  'Zaddy House',
  'Love or Money',
  'Muwon Jin',
  'Ihyun Cha',
  'Hanseong Choi',
  'Taeha Seong',
  'Yigeon Seo',
  'Jihoon Cha',
  'Taeho Geum',
  'Geonhyuk Park',
  'Ihyeon Beom',
  'Jaejun Park',
  'Seojin Kim',
  'Haseong Baek',
  'Taeheon Joo',
  'Ren',
  'My Stepbrother Beomgyu Crosses the Line',
  'The Older Man Next Door',
  'Taeyang Nam',
  '[BL] Dohoon Kwon',
  'Geona Kim',
  '[BL] Logan Kim',
  '[BL] Hyunjae Moon',
  '[BL] My Stepbrother',
  'The Older Man Next Door, Taebeom Gu',
  'My Older Boss Next Door: Taebeom Gu',
  'Taebeom Gu: Late-Night Spin-Off',
  'Doctor Taebeom Gu',
  'The Little Woman and Big Gentlemen',
  "The Married Men's Mansion",
  "The Pharaoh's Sacrifice",
  'The Real Agenda: Class Reunion',
  'Their Secret Hideout 2',
  'Dojin Baek',
  'Chihuahua Younger Husband, Isol Yoon',
  'Sian Ryu',
  'Joowon Seo',
  'Minwoo Song',
  'Gijun Sung',
  'Hyuksoo Cha',
  'Taewon Choi',
  'Jaeho Kang',
  '82nd Fighter Wing',
  'A Killer Lives Upstairs',
  'Errand Agency, Mr. Kim',
  'Youngwoo Gu',
  'Chanhyuk Woo',
  'Taehyuk Kwon',
  'Discarded and Bought by the Dragon Archduke',
  "The Tiger Shifter's True Mate",
  'How to Care for a Sealed Wolf God',
  'My Dragon Husband Imprinted on the Wrong Girl',
  'The Kept Husband of the North Sea Ice Palace',
]);

export function getStoryAudience(story: Pick<Story, 'title' | 'description'> & { audience?: AudienceGroup }): AudienceGroup {
  if (story.audience) return story.audience;
  if (FEMALE_STORY_TITLES.has(story.title)) return 'female';
  if (MALE_STORY_TITLES.has(story.title)) return 'male';
  const hay = `${story.title} ${story.description}`.toLowerCase();
  if (/\[bl\]|\b(boyfriend|husband|stepbrother|older man|guys|ceo)\b/.test(hay)) return 'male';
  if (/\b(girlfriend|women-only|foreign girls|housewives|girl group|stepsister|blonde)\b/.test(hay)) return 'female';
  return 'all';
}

export function matchesStoryPreference(
  story: Pick<Story, 'title' | 'description'> & { audience?: AudienceGroup },
  pref: StoryPreference,
): boolean {
  if (pref === 2) return true;
  const aud = getStoryAudience(story);
  if (pref === 0) return aud === 'female' || aud === 'all';
  return aud === 'male' || aud === 'all';
}

export function filterStoriesByPreference<T extends Pick<Story, 'title' | 'description'> & { audience?: AudienceGroup }>(
  stories: T[],
  pref: StoryPreference,
): T[] {
  if (pref === 2) return stories;
  return stories.filter((s) => matchesStoryPreference(s, pref));
}

export function getFilteredHeroSlides(pref: StoryPreference): HeroSlide[] {
  if (pref === 0) {
    const femaleFirst = heroSlides.filter((s) => s.audience === 'female');
    const shared = heroSlides.filter((s) => s.audience === 'all');
    return [...femaleFirst, ...shared];
  }
  if (pref === 1) {
    const maleFirst = heroSlides.filter((s) => s.audience === 'male');
    const shared = heroSlides.filter((s) => s.audience === 'all');
    return [...maleFirst, ...shared];
  }
  return heroSlides;
}

const ALL_HOME_SHELVES: HomeShelf[] = [...homeShelvesTop, ...homeShelvesBody];

function orderByIds(ids: string[], pool: HomeShelf[], pref: StoryPreference): HomeShelf[] {
  const map = new Map(pool.map((s) => [s.id, s]));
  return ids
    .map((id) => map.get(id))
    .filter((s): s is HomeShelf => Boolean(s))
    .map((shelf) => ({ ...shelf, stories: filterStoriesByPreference(shelf.stories, pref).map(withResolvedCover) }))
    .filter((shelf) => shelf.stories.length > 0);
}

export function getFilteredHomeShelves(pref: StoryPreference): { top: HomeShelf[]; body: HomeShelf[] } {
  if (pref === 0) {
    const allowed = ALL_HOME_SHELVES.filter((s) => s.audience === 'female' || s.audience === 'all');
    const topIds = ['zennai-originals', 'arrivals', 'training-survival'];
    const bodyIds = [
      'limited-promo',
      'harsh-soft',
      'steady-sellers',
      'ultimate-harem',
      'next-door',
      'crush-on-me',
      'strategy-fantasy',
      'cinematic',
    ];
    return {
      top: orderByIds(topIds, allowed, pref),
      body: orderByIds(bodyIds, allowed, pref),
    };
  }
  if (pref === 1) {
    const allowed = ALL_HOME_SHELVES.filter((s) => s.audience === 'male' || s.audience === 'all');
    const topIds = ['zennai-originals', 'new-and-hot', 'editor-spotlight'];
    const bodyIds = [
      'dangerous',
      'too-many-choices',
      'taebeom-gu',
      'bad-boy',
      'younger-bolder',
      'off-the-field',
      'hottest-guys',
      'fantasy-romance',
      'feel-the-same',
    ];
    return {
      top: orderByIds(topIds, allowed, pref),
      body: orderByIds(bodyIds, allowed, pref),
    };
  }
  return {
    top: homeShelvesTop.map((shelf) => ({ ...shelf, stories: shelf.stories.map(withResolvedCover) })),
    body: homeShelvesBody.map((shelf) => ({ ...shelf, stories: shelf.stories.map(withResolvedCover) })),
  };
}

export const STORY_PREVIEW_EVENT = 'open-story-preview';

export function openStoryPreview(story: Story): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<Story>(STORY_PREVIEW_EVENT, { detail: story }));
  }
}

export function toDynamicStories(
  rows: DynamicCatalogRow[],
  lang: string,
  pref: StoryPreference = 2,
): Story[] {
  const idMode = isIndonesian(lang);
  return rows
    .filter((row) => {
      if (pref === 0) return row.audience === 'female' || row.audience === 'all';
      if (pref === 1) return row.audience === 'male' || row.audience === 'all';
      return true;
    })
    .map((row) => ({
      title: idMode && row.title_id ? row.title_id : row.title,
      description: idMode && row.description_id ? row.description_id : row.description,
      image: row.cover_image,
      tags: row.tags && row.tags.length > 0 ? row.tags : ['Featured'],
      ...(row.characters && row.characters.length > 0 ? { characters: row.characters } : {}),
      ...(row.art_style ? { artStyle: row.art_style } : {}),
    }));
}

export const allStories: Story[] = [
  ...homeShelvesTop.flatMap((s) => s.stories),
  ...homeShelvesBody.flatMap((s) => s.stories),
  ...dangerousStories,
]
  .map(withResolvedCover)
  .filter((story, index, collection) => collection.findIndex((item) => item.title === story.title) === index);

export function StoryCard({ story }: { story: Story }) {
  const lang = useAppLanguage();
  const resolvedCover = getStoryCover(story.title, story.image);
  const localizedDesc = localizeStoryDescription(story.title, story.description, lang);
  const sessionHref = `/story-sessions/?title=${encodeURIComponent(story.title)}&desc=${encodeURIComponent(localizedDesc)}&image=${encodeURIComponent(resolvedCover)}`;
  return (
    <Link
      className="card"
      href={sessionHref}
      onClick={(e) => {
        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
          e.preventDefault();
          openStoryPreview({ ...story, image: resolvedCover, description: localizedDesc });
        }
      }}
    >
      <div className="cover">
        <img src={resolvedCover} alt={story.title} width="320" height="480" loading="lazy" />
        {story.stats && (
          <span className="stats">
            <span className="stat-item"><span aria-hidden="true">▧</span>{story.stats}</span>
            {story.comments && <span className="stat-item"><span aria-hidden="true">◌</span>{story.comments}</span>}
          </span>
        )}
      </div>
      <strong className="card-title">{story.title}</strong>
      <p className="desc">{localizedDesc}</p>
      {story.tags?.length ? <div className="chips">{story.tags.map((tag) => <span className="chip" key={tag}>{tag}</span>)}</div> : null}
    </Link>
  );
}

export function StorySection({
  title,
  stories,
  variant = 'stories',
  gridClass = '',
  sectionClass = '',
  href,
}: {
  title: string;
  stories: Story[];
  variant?: 'stories' | 'features';
  gridClass?: string;
  sectionClass?: string;
  href?: string;
}) {
  const lang = useAppLanguage();
  const localizedTitle = localizeShelfTitle(title, lang);
  const showArrows = stories.length > 4;
  return (
    <section className={`section ${variant === 'features' ? 'feature-section' : ''} ${sectionClass}`}>
      <div className="section-head">
        <h2>{href ? <Link href={href}>{localizedTitle}</Link> : localizedTitle}</h2>
        {showArrows && (
          <div className="arrows">
            <button
              type="button"
              className="icon-button"
              aria-label={`Scroll ${title} left`}
              onClick={(event) => event.currentTarget.closest('.section')?.querySelector('.row')?.scrollBy({ left: -340, behavior: 'smooth' })}
            >
              ‹
            </button>
            <button
              type="button"
              className="icon-button"
              aria-label={`Scroll ${title} right`}
              onClick={(event) => event.currentTarget.closest('.section')?.querySelector('.row')?.scrollBy({ left: 340, behavior: 'smooth' })}
            >
              ›
            </button>
          </div>
        )}
      </div>
      <div className={`row ${variant === 'features' ? 'feature-row' : ''} ${gridClass}`}>
        {stories.map((story, index) =>
          variant === 'features' ? (() => {
            const localizedDesc = localizeStoryDescription(story.title, story.description, lang);
            return (
              <a
                key={`${story.title}-${index}`}
                className={`feature${story.capturedCard ? ' captured' : ''}`}
                href={`/story-sessions/?title=${encodeURIComponent(story.title)}&desc=${encodeURIComponent(localizedDesc)}&image=${encodeURIComponent(story.image)}`}
                onClick={(e) => {
                  if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                    e.preventDefault();
                    openStoryPreview({ ...story, description: localizedDesc });
                  }
                }}
              >
                <img src={story.image} alt={story.title} width="320" height="480" loading="lazy" />
                {story.stats && (
                  <span className="stats">
                    <span className="stat-item"><span aria-hidden="true">▧</span>{story.stats}</span>
                    {story.comments && <span className="stat-item"><span aria-hidden="true">◌</span>{story.comments}</span>}
                  </span>
                )}
                {!story.capturedCard && (
                  <div className="feature-caption">
                    <span>{story.subtitle ?? localizedDesc}</span>
                    <strong>{story.title}</strong>
                    <div className="chips">
                      {(story.tags ?? ['HOT', 'Romance']).map((tag) => (
                        <span key={tag} className={`chip${tag === 'HOT' || tag === 'BL' ? ' hot' : ''}`}>
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </a>
            );
          })() : (
            <StoryCard key={`${story.title}-${index}`} story={story} />
          ),
        )}
      </div>
    </section>
  );
}
