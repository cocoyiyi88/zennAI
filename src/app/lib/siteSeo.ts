import type { Metadata } from 'next';

export const SITE_NAME = 'zennAI';
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || 'https://khusus-jomblo.vercel.app').replace(/\/+$/, '');
export const SITE_TAGLINE = 'Watch Your Story Unfold';
export const SITE_TITLE = `${SITE_NAME} — ${SITE_TAGLINE}`;
export const SITE_DESCRIPTION =
  'Imagination unfolding before your eyes — interactive AI visual novels, dynamic character roleplay, and custom cover illustrations on zennAI.';

export function buildRouteMetadata(options: {
  title: string;
  description: string;
  path: string;
  noIndex?: boolean;
}): Metadata {
  const fullTitle = `${options.title} — ${SITE_NAME}`;
  return {
    title: options.title,
    description: options.description,
    alternates: { canonical: options.path },
    ...(options.noIndex ? { robots: { index: false, follow: false } } : {}),
    openGraph: {
      type: 'website',
      siteName: SITE_NAME,
      url: options.path,
      title: fullTitle,
      description: options.description,
      images: [
        {
          url: '/og-image.png',
          width: 1200,
          height: 630,
          alt: SITE_TITLE,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: fullTitle,
      description: options.description,
      images: ['/og-image.png'],
    },
  };
}
