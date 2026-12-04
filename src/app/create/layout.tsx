import type { ReactNode } from 'react';
import { buildRouteMetadata } from '../lib/siteSeo';

export const metadata = buildRouteMetadata({
  title: 'Create Story',
  description: 'Build custom AI stories, design character casts, pick anime, manhwa, donghua, manga, or realistic art styles, and preview AI covers.',
  path: '/create/',
});

export default function CreateLayout({ children }: { children: ReactNode }) {
  return children;
}
