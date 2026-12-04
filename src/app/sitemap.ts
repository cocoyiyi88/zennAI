import type { MetadataRoute } from 'next';
import { SITE_URL } from './lib/siteSeo';

export const dynamic = 'force-static';

const STATIC_ROUTES: Array<{
  path: string;
  changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
  priority: number;
}> = [
  { path: '/', changeFrequency: 'daily', priority: 1.0 },
  { path: '/store/', changeFrequency: 'weekly', priority: 0.8 },
  { path: '/create/', changeFrequency: 'weekly', priority: 0.85 },
  { path: '/search/', changeFrequency: 'daily', priority: 0.8 },
  { path: '/story-sessions/', changeFrequency: 'weekly', priority: 0.8 },
  { path: '/profile/', changeFrequency: 'monthly', priority: 0.6 },
  { path: '/discovery/AgD2Y4wXAQr7Cw/', changeFrequency: 'daily', priority: 0.85 },
  { path: '/discovery/AgD2ZDAkAM5WCw/', changeFrequency: 'weekly', priority: 0.75 },
  { path: '/discovery/AgFVm4MTABmYCw/', changeFrequency: 'monthly', priority: 0.75 },
  { path: '/discovery/AgFh8Vi2AGBNCw/', changeFrequency: 'daily', priority: 0.85 },
  { path: '/discovery/AgD2ZWqFAM5WCw/', changeFrequency: 'weekly', priority: 0.8 },
  { path: '/discovery/tags/', changeFrequency: 'weekly', priority: 0.8 },
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date();
  return STATIC_ROUTES.map((route) => ({
    url: `${SITE_URL}${route.path}`,
    lastModified,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));
}
