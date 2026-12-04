import type { ReactNode } from 'react';
import { buildRouteMetadata } from '../lib/siteSeo';

export const metadata = buildRouteMetadata({
  title: 'Sign In',
  description: 'Sign in with Google or email to sync your zennAI stories, characters, and settings across devices.',
  path: '/login/',
  noIndex: true,
});

export default function LoginLayout({ children }: { children: ReactNode }) {
  return children;
}
