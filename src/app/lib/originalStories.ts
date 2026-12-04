import storyData from './originalStoryData.json';
import type { StoryCharacterSpec } from './storyEngine';

type OriginalAudience = 'female' | 'male' | 'all';

type OriginalStoryEntry = (typeof storyData)[number] & {
  audience: OriginalAudience;
  tags: string[];
};

export const originalStories: OriginalStoryEntry[] = storyData.map((story) => ({
  ...story,
  audience: (story.audience === 'female' || story.audience === 'male' ? story.audience : 'all') as OriginalAudience,
  tags: Array.isArray(story.tags) && story.tags.length > 0 ? story.tags : [story.genre],
}));

const originalsByTitle = new Map(originalStories.map((story) => [story.title, story]));

export function findOriginalStory(title: string) {
  return originalsByTitle.get(title);
}

export function getOriginalStoryCharacters(story: OriginalStoryEntry): StoryCharacterSpec[] {
  return story.characters.map(({ name, role, trait }) => ({ name, role, details: trait }));
}
