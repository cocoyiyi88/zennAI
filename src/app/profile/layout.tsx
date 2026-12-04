import type { ReactNode } from 'react';
import { buildRouteMetadata } from '../lib/siteSeo';

export const metadata = buildRouteMetadata({
  title: 'Profile',
  description: 'Customize your player persona, story audience preference, language, theme, and cloud sync on zennAI.',
  path: '/profile/',
});

export default function ProfileLayout({ children }: { children: ReactNode }) {
  return children;
}
