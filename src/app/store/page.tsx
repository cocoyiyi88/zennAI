'use client';

import { useState } from 'react';
import styles from './StorePage.module.css';
import { isIndonesian, ui, useAppLanguage } from '../lib/i18n';

const packages = [
  { amount: '38,000', bonusEn: '32,000 + Bonus 6,000', bonusId: '32.000 + Bonus 6.000', price: '$34.99', best: true },
  { amount: '600', price: '$0.79' },
  { amount: '2,000', price: '$2.49' },
  { amount: '7,000', price: '$7.49' },
  { amount: '16,000', bonusEn: '14,000 + Bonus 2,000', bonusId: '14.000 + Bonus 2.000', price: '$15.99' },
  { amount: '90,000', bonusEn: '70,000 + Bonus 20,000', bonusId: '70.000 + Bonus 20.000', price: '$72.99' },
];
const creamProductImages = [
  { src: 'https://bagelchat.ai/ui2-art/figma/pack-1.webp', alt: 'Dark Cream Bottle' },
  { src: 'https://bagelchat.ai/ui2-art/figma/pack-2.webp', alt: 'Nude Cream Stick' },
  { src: 'https://bagelchat.ai/ui2-art/figma/pack-3.webp', alt: 'Rose Glow Balm' },
  { src: 'https://bagelchat.ai/ui2-art/figma/pack-4.webp', alt: 'Echo Shadow' },
  { src: 'https://bagelchat.ai/ui2-art/figma/pack-5.webp', alt: 'Velvet Lip Stain' },
  { src: 'https://bagelchat.ai/ui2-art/figma/pack-1.webp', alt: 'Cream Blush' },
];

const USAGE_GUIDES_EN = [
  'You can use zennAI with Cream purchased as a paid item or received as a bonus.',
  'Payment products can be withdrawn or canceled only if unused within 7 days of purchase.',
  'Refunds may be restricted after Cream has been used or deducted.',
  'Cream you have topped up can be used across all zennAI platforms.',
  'Bonus Cream amounts from purchases may change, and expiration follows the separately displayed terms.',
  'Bonus Cream from purchases, attendance checks, and other events is not eligible for purchase cancellation or refund.',
  'Cream closest to expiration is used first.',
  'For app payments, each store policy applies first and refunds may need to be requested through the store support center.',
  'For more details, please check the Terms of Service.',
];

const USAGE_GUIDES_ID = [
  'Kamu dapat menggunakan zennAI dengan Cream berbayar maupun Cream bonus.',
  'Produk berbayar dapat dibatalkan atau ditarik kembali hanya jika belum digunakan dalam 7 hari sejak pembelian.',
  'Pengembalian dana dapat dibatasi setelah Cream digunakan atau terpotong.',
  'Cream yang sudah kamu isi ulang dapat digunakan di seluruh platform zennAI.',
  'Jumlah Cream bonus dari pembelian dapat berubah, dan masa berlakunya mengikuti ketentuan yang tertera.',
  'Cream bonus dari pembelian, absensi, dan event lain tidak dapat dibatalkan atau di-refund.',
  'Cream yang paling mendekati masa kedaluwarsa akan digunakan terlebih dahulu.',
  'Untuk pembayaran aplikasi, kebijakan masing-masing toko berlaku utama dan pengembalian dana diajukan lewat pusat bantuan toko tersebut.',
  'Untuk detail selengkapnya, silakan periksa Ketentuan Layanan.',
];

function CreamMark({ size = 36 }: { size?: number }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 40 44" fill="none"><path d="M20 2C16 12 4 20 4 29a16 16 0 0 0 32 0C36 20 24 12 20 2Z" fill="#6751ff"/><path d="M20 8c-2 8-9 14-9 21a9 9 0 0 0 9 9V8Z" fill="#a5b4fc"/><path d="M22 12c5 7 9 12 9 18a9 9 0 0 1-7 9c5-7 0-17-2-27Z" fill="#fff" fillOpacity=".82"/></svg>;
}

export default function StorePage() {
  const lang = useAppLanguage();
  const idMode = isIndonesian(lang);
  const [tab, setTab] = useState<'buy' | 'free'>('buy');
  const [expanded, setExpanded] = useState(true);
  const notify = (message: string) => window.dispatchEvent(new CustomEvent('site-notice', { detail: message }));
  const usageGuides = idMode ? USAGE_GUIDES_ID : USAGE_GUIDES_EN;

  return <div className={`store-view ${styles.storePage}`}>
    <header className={`store-header ${styles.storeHeader}`}><h1>{ui(lang, 'storeTitle')}</h1></header>
    <main className={`store-content ${styles.storeContent}`}>
      <section className="balance-panel" aria-labelledby="balance-title">
        <h2 id="balance-title">{ui(lang, 'myCreamBalance')}</h2>
        <div className="balance-values">
          <strong className="balance-total"><CreamMark size={32}/> 0</strong>
          <span>{ui(lang, 'purchasedZeroBonusZero')}</span>
          <button className="history-link" onClick={() => notify(ui(lang, 'historyEmptyNotice'))}>{ui(lang, 'historyLabel')} <span aria-hidden="true">›</span></button>
        </div>
      </section>

      <div className="store-tabs" role="tablist" aria-label={ui(lang, 'storeTitle')}>
        <button role="tab" aria-selected={tab === 'buy'} onClick={() => setTab('buy')}>{ui(lang, 'buyCreamTab')}</button>
        <button role="tab" aria-selected={tab === 'free'} onClick={() => setTab('free')}>{ui(lang, 'freeCreamTab')}</button>
      </div>

      {tab === 'buy' ? <>
        <section className="first-offer" aria-label={ui(lang, 'firstTopUpOffer')}>
          <div className="offer-art" aria-hidden="true"><img src={creamProductImages[0].src} alt=""/><img src={creamProductImages[2].src} alt=""/><img src={creamProductImages[4].src} alt=""/><span className="offer-chat">•••</span></div>
          <div className="offer-copy"><span>{ui(lang, 'firstPurchaseBonus')}</span><h2>{ui(lang, 'firstTopUpOffer')}</h2><p>8,000 + 1,200 bonus Cream</p><button onClick={() => notify(ui(lang, 'purchasesUnavailableNotice'))}>$8.49 <span aria-hidden="true">›</span></button></div>
        </section>

        <ul className={`cream-packages ${styles.creamPackages}`} aria-label={ui(lang, 'buyCreamTab')}>
          {packages.map((item, index) => <li key={item.amount} className="package-card">
            <div className="package-icon"><img src={creamProductImages[index].src} alt={creamProductImages[index].alt}/>{item.best && <span aria-hidden="true">✦</span>}</div>
            <div className="package-copy"><strong>{item.amount}</strong>{(item.bonusEn || item.bonusId) && <small>{idMode ? item.bonusId : item.bonusEn}</small>}</div>
            <button onClick={() => notify(ui(lang, 'purchasesUnavailableNotice'))}>{item.price}</button>
            {item.best && <span className="best-tag">BEST</span>}
          </li>)}
        </ul>
      </> : <section className="free-panel"><h2>{ui(lang, 'getBonusCream')}</h2><p>{ui(lang, 'freeCreamDesc')}</p><button onClick={() => notify(ui(lang, 'noFreeOffersNotice'))}>{ui(lang, 'checkOffersBtn')}</button></section>}

      <section className="usage-guide" aria-labelledby="usage-title">
        <button className="usage-toggle" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}><h2 id="usage-title">{ui(lang, 'creamUsageGuide')}</h2><span aria-hidden="true">{expanded ? '⌃' : '⌄'}</span></button>
        {expanded && <ul>
          {usageGuides.map((guide) => <li key={guide}>{guide}</li>)}
        </ul>}
      </section>
    </main>
    <footer className="store-footer" role="contentinfo"><nav aria-label={ui(lang, 'footerNavigation')}><a href="https://bagelchat.ai/terms-of-service">{ui(lang, 'termsOfService')}</a><a href="https://bagelchat.ai/privacy-policy">{ui(lang, 'privacyPolicy')}</a></nav><span>&copy; 2026 Konrev Inc. All rights reserved.</span></footer>
  </div>;
}

