import DiscoveryClient from './DiscoveryClient';

const discoverySlugs = [
  'AgD2Y4wXAQr7Cw',
  'AgD2ZDAkAM5WCw',
  'AgFVm4MTABmYCw',
  'AgFh8Vi2AGBNCw',
  'AgD2ZWqFAM5WCw',
  'tags',
];

export function generateStaticParams() {
  return discoverySlugs.map((slug) => ({ slug }));
}

export default async function DiscoveryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return <DiscoveryClient slug={slug}/>;
}
