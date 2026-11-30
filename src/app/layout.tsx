import type { Metadata } from 'next';
import { inter } from './fonts';
import './globals.css';
import SiteShell from './components/SiteShell';

export const metadata: Metadata = {
  title: 'zennAI - Watch Your Story Unfold',
  description: 'Interactive AI story & image experience powered by zennAI',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={inter.variable}>
        <SiteShell>{children}</SiteShell>
      </body>
    </html>
  );
}
