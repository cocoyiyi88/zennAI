import type { ReactNode } from 'react';
import { buildRouteMetadata } from '../lib/siteSeo';

export const metadata = buildRouteMetadata({
  title: 'Store',
  description: 'Explore Sparks packs, bonus rewards, and usage perks for interactive AI visual stories on zennAI.',
  path: '/store/',
});

export default function StoreLayout({ children }: { children: ReactNode }) {
  return children;
}
