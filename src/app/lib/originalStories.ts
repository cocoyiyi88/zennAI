import storyData from './originalStoryData.json';
import type { StoryCharacterSpec } from './storyEngine';

export const originalStories = storyData.map((story) => ({
  ...story,
  audience: 'all' as const,
  tags: [story.genre, 'ZennAI Originals'],
}));

const originalsByTitle = new Map(originalStories.map((story) => [story.title, story]));

export function findOriginalStory(title: string) {
  return originalsByTitle.get(title);
}

export function getOriginalStoryCharacters(story: (typeof originalStories)[number]): StoryCharacterSpec[] {
  return story.characters.map(({ name, role, trait }) => ({ name, role, details: trait }));
}
