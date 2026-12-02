'use client';

import { useState } from 'react';
import styles from './StorePage.module.css';

const packages = [
  { amount: '38,000', bonus: '32,000 + Bonus 6,000', price: '$34.99', best: true },
  { amount: '600', price: '$0.79' },
  { amount: '2,000', price: '$2.49' },
  { amount: '7,000', price: '$7.49' },
  { amount: '16,000', bonus: '14,000 + Bonus 2,000', price: '$15.99' },
  { amount: '90,000', bonus: '70,000 + Bonus 20,000', price: '$72.99' },
];
const creamProductImages = [
  { src: 'https://bagelchat.ai/ui2-art/figma/pack-1.webp', alt: 'Dark Cream Bottle' },
  { src: 'https://bagelchat.ai/ui2-art/figma/pack-2.webp', alt: 'Nude Cream Stick' },
  { src: 'https://bagelchat.ai/ui2-art/figma/pack-3.webp', alt: 'Rose Glow Balm' },
  { src: 'https://bagelchat.ai/ui2-art/figma/pack-4.webp', alt: 'Echo Shadow' },
  { src: 'https://bagelchat.ai/ui2-art/figma/pack-5.webp', alt: 'Velvet Lip Stain' },
  { src: 'https://bagelchat.ai/ui2-art/figma/pack-1.webp', alt: 'Cream Blush' },
];

function CreamMark({ size = 36 }: { size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 40 44" fill="none"><path d="M20 2C16 12 4 20 4 29a16 16 0 0 0 32 0C36 20 24 12 20 2Z" fill="#6751ff"/><path d="M20 8c-2 8-9 14-9 21a9 9 0 0 0 9 9V8Z" fill="#a5b4fc"/><path d="M22 12c5 7 9 12 9 18a9 9 0 0 1-7 9c5-7 0-17-2-27Z" fill="#fff" fillOpacity=".82"/></svg>;
}

export default function StorePage() {
  const [tab, setTab] = useState<'buy' | 'free'>('buy');
  const [expanded, setExpanded] = useState(true);
  const notify = (message: string) => window.dispatchEvent(new CustomEvent('site-notice', { detail: message }));

  return <div className={`store-view ${styles.storePage}`}>
    <header className={`store-header ${styles.storeHeader}`}><h1>Cream Store</h1></header>
    <main className={`store-content ${styles.storeContent}`}>
      <section className="balance-panel" aria-labelledby="balance-title">
        <h2 id="balance-title">My Cream balance</h2>
        <div className="balance-values">
          <strong className="balance-total"><CreamMark size={32}/> 0</strong>
          <span>Purchased 0 <i aria-hidden="true">|</i> Bonus 0</span>
          <button className="history-link" onClick={() => notify('Your Cream history is empty.')}>History <span aria-hidden="true">›</span></button>
        </div>
      </section>

      <div className="store-tabs" role="tablist" aria-label="Cream options">
        <button role="tab" aria-selected={tab === 'buy'} onClick={() => setTab('buy')}>Buy Cream</button>
        <button role="tab" aria-selected={tab === 'free'} onClick={() => setTab('free')}>Free Cream</button>
      </div>

      {tab === 'buy' ? <>
        <section className="first-offer" aria-label="First top-up offer">
          <div className="offer-art" aria-hidden="true"><img src={creamProductImages[0].src} alt=""/><img src={creamProductImages[2].src} alt=""/><img src={creamProductImages[4].src} alt=""/><span className="offer-chat">•••</span></div>
          <div className="offer-copy"><span>FIRST PURCHASE BONUS</span><h2>First top-up offer</h2><p>8,000 + 1,200 bonus Cream</p><button onClick={() => notify('Purchases are unavailable in this preview.')}>$8.49 <span aria-hidden="true">›</span></button></div>
        </section>

        <ul className={`cream-packages ${styles.creamPackages}`} aria-label="Cream packages">
          {packages.map((item, index) => <li key={item.amount} className="package-card">
            <div className="package-icon"><img src={creamProductImages[index].src} alt={creamProductImages[index].alt}/>{item.best && <span aria-hidden="true">✦</span>}</div>
            <div className="package-copy"><strong>{item.amount}</strong>{item.bonus && <small>{item.bonus}</small>}</div>
            <button onClick={() => notify('Purchases are unavailable in this preview.')}>{item.price}</button>
            {item.best && <span className="best-tag">BEST</span>}
          </li>)}
        </ul>
      </> : <section className="free-panel"><h2>Get bonus Cream</h2><p>Check available events and offers to earn bonus Cream.</p><button onClick={() => notify('No free Cream offers are available right now.')}>Check offers</button></section>}

      <section className="usage-guide" aria-labelledby="usage-title">
        <button className="usage-toggle" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}><h2 id="usage-title">Cream usage guide</h2><span aria-hidden="true">{expanded ? '⌃' : '⌄'}</span></button>
        {expanded && <ul>
          <li>You can use zennAI with Cream purchased as a paid item or received as a bonus.</li>
          <li>Payment products can be withdrawn or canceled only if unused within 7 days of purchase.</li>
          <li>Refunds may be restricted after Cream has been used or deducted.</li>
          <li>Cream you've topped up can be used across all zennAI platforms.</li>
          <li>Bonus Cream amounts from purchases may change, and expiration follows the separately displayed terms.</li>
          <li>Bonus Cream from purchases, attendance checks, and other events is not eligible for purchase cancellation or refund.</li>
          <li>Cream closest to expiration is used first.</li>
          <li>For app payments, each store policy applies first and refunds may need to be requested through the store support center.</li>
          <li>For more details, please check the Terms of Service.</li>
        </ul>}
      </section>
    </main>
    <footer className="store-footer" role="contentinfo"><nav aria-label="Legal"><a href="https://bagelchat.ai/terms-of-service">Terms of Service</a><a href="https://bagelchat.ai/privacy-policy">Privacy Policy</a></nav><span>&copy; 2026 Konrev Inc. All rights reserved.</span></footer>
  </div>;
}

