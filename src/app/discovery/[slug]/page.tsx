import type { Metadata } from 'next';
import DiscoveryClient from './DiscoveryClient';
import { buildRouteMetadata } from '../../lib/siteSeo';

const discoveryMeta: Record<string, { title: string; description: string }> = {
  AgD2Y4wXAQr7Cw: {
    title: 'Story Rankings',
    description: 'Browse top trending interactive AI stories and visual novels ranked on zennAI.',
  },
  AgD2ZDAkAM5WCw: {
    title: 'Weekly Rankings',
    description: 'Discover the most popular weekly interactive AI stories and roleplay worlds on zennAI.',
  },
  AgFVm4MTABmYCw: {
    title: 'Monthly Rankings',
    description: 'Explore top monthly AI story worlds, romance dramas, and fantasy adventures on zennAI.',
  },
  AgFh8Vi2AGBNCw: {
    title: 'New Stories',
    description: 'Start the newest interactive AI stories and AI-illustrated worlds freshly added to zennAI.',
  },
  AgD2ZWqFAM5WCw: {
    title: 'Genres',
    description: 'Filter interactive AI visual novels by genre: Romance, Fantasy, Drama, Modern, and Romance Fantasy.',
  },
  tags: {
    title: 'Popular Tags',
    description: 'Browse curated story themes and tags across all interactive AI roleplay worlds on zennAI.',
  },
};

const discoverySlugs = Object.keys(discoveryMeta);

export function generateStaticParams() {
  return discoverySlugs.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const meta = discoveryMeta[slug] || {
    title: 'Discover Stories',
    description: 'Browse curated interactive AI visual stories and character worlds on zennAI.',
  };
  return buildRouteMetadata({
    title: meta.title,
    description: meta.description,
    path: `/discovery/${slug}/`,
  });
}

export default async function DiscoveryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <DiscoveryClient slug={slug}/>;
}
