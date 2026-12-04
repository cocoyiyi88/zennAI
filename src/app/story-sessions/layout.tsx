import type { ReactNode } from 'react';
import { buildRouteMetadata } from '../lib/siteSeo';

export const metadata = buildRouteMetadata({
  title: 'Story Sessions',
  description: 'Play interactive AI RPG stories with live character dialogues, memory vault tracking, relationship meters, and scene art.',
  path: '/story-sessions/',
});

export default function StorySessionsLayout({ children }: { children: ReactNode }) {
  return children;
}
