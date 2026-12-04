import type { ReactNode } from 'react';
import { buildRouteMetadata } from '../lib/siteSeo';

export const metadata = buildRouteMetadata({
  title: 'Search Stories',
  description: 'Search interactive AI visual novels, character roleplay worlds, genres, and popular tags on zennAI.',
  path: '/search/',
});

export default function SearchLayout({ children }: { children: ReactNode }) {
  return children;
}
