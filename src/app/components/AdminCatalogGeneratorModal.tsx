'use client';

import { useState } from 'react';
import {
  generateCatalogPreview,
  publishCatalogDrafts,
  regenerateCatalogDraftCover,
  type CatalogCategory,
  type DynamicCatalogRow,
} from '../lib/catalogSync';
import { ART_STYLE_OPTIONS, type ArtStyleId } from '../lib/storyEngine';
import { isIndonesian, ui } from '../lib/i18n';

const CATEGORY_OPTIONS: Array<{
  id: CatalogCategory;
  labelId: string;
  labelEn: string;
  hintId: string;
  hintEn: string;
}> = [
  {
    id: 'female',
    labelId: 'Cerita Cewek',
    labelEn: 'Female Stories',
    hintId: 'Karakter utama wanita (untuk preferensi cewek)',
    hintEn: 'Female main characters / heroines',
  },
  {
    id: 'male',
    labelId: 'Cerita Cowok',
    labelEn: 'Male Stories',
    hintId: 'Karakter utama pria (untuk preferensi cowok)',
    hintEn: 'Male main characters / heroes',
  },
  {
    id: 'bl',
    labelId: 'Cerita BL',
    labelEn: 'BL Stories',
    hintId: 'Boys Love · Romansa antar karakter pria',
    hintEn: 'Boys Love · Male × Male romance',
  },
  {
    id: 'gl',
    labelId: 'Cerita GL',
    labelEn: 'GL Stories',
    hintId: 'Girls Love · Romansa antar karakter wanita',
    hintEn: 'Girls Love · Female × Female romance',
  },
];

export default function AdminCatalogGeneratorModal({
  open,
  onClose,
  lang,
  existingTitles,
  onPublished,
}: {
  open: boolean;
  onClose: () => void;
  lang: string;
  existingTitles: string[];
  onPublished?: (added: number) => void;
}) {
  const idLang = isIndonesian(lang);
  const [category, setCategory] = useState<CatalogCategory>('female');
  const [artStyles, setArtStyles] = useState<ArtStyleId[]>(['manhwa']);
  const [count, setCount] = useState<1 | 2>(2);
  const [step, setStep] = useState<'config' | 'preview'>('config');
  const [drafts, setDrafts] = useState<DynamicCatalogRow[]>([]);
  const [busyGenerate, setBusyGenerate] = useState(false);
  const [regenIdx, setRegenIdx] = useState<number | null>(null);
  const [busyPublish, setBusyPublish] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [showPromptIdx, setShowPromptIdx] = useState<number | null>(null);

  if (!open) return null;

  const busyAny = busyGenerate || regenIdx !== null || busyPublish;

  const handleClose = () => {
    if (busyAny) return;
    setErrorMsg('');
    onClose();
  };

  const toggleArtStyle = (styleId: ArtStyleId) => {
    setArtStyles((prev) => {
      if (prev.includes(styleId)) {
        return prev.length > 1 ? prev.filter((s) => s !== styleId) : prev;
      }
      return [...prev, styleId];
    });
  };

  const handleGeneratePreview = async () => {
    if (busyAny) return;
    setErrorMsg('');
    setBusyGenerate(true);
    try {
      const res = await generateCatalogPreview(category, existingTitles, count, artStyles);
      if (res.stories.length === 0) {
        setErrorMsg(res.error || (idLang ? 'Gagal membuat preview cerita.' : 'Failed to generate preview.'));
        return;
      }
      setDrafts(res.stories);
      setStep('preview');
      setShowPromptIdx(null);
    } finally {
      setBusyGenerate(false);
    }
  };

  const handleRegenerateCover = async (idx: number) => {
    const target = drafts[idx];
    if (!target || busyAny) return;
    setErrorMsg('');
    setRegenIdx(idx);
    try {
      const res = await regenerateCatalogDraftCover(target);
      if (!res.cover_image) {
        setErrorMsg(res.error || (idLang ? 'Gagal generate ulang cover.' : 'Failed to regenerate cover.'));
        return;
      }
      setDrafts((prev) =>
        prev.map((d, i) =>
          i === idx
            ? {
                ...d,
                cover_image: res.cover_image!,
                ...(res.image_prompt ? { image_prompt: res.image_prompt } : {}),
                ...(res.art_style ? { art_style: res.art_style } : {}),
              }
            : d,
        ),
      );
    } finally {
      setRegenIdx(null);
    }
  };

  const updateDraft = (idx: number, patch: Partial<DynamicCatalogRow>) => {
    setDrafts((prev) => prev.map((d, i) => (i === idx ? { ...d, ...patch } : d)));
  };

  const removeDraft = (idx: number) => {
    if (drafts.length <= 1 || busyAny) return;
    setDrafts((prev) => prev.filter((_, i) => i !== idx));
  };

  const handlePublish = async () => {
    if (drafts.length === 0 || busyAny) return;
    setErrorMsg('');
    setBusyPublish(true);
    try {
      const res = await publishCatalogDrafts(drafts);
      if (res.added <= 0) {
        setErrorMsg(res.error || (idLang ? 'Gagal mempublish ke katalog.' : 'Failed to publish to catalog.'));
        return;
      }
      window.dispatchEvent(new CustomEvent('site-notice', { detail: ui(lang, 'releasedStoriesNotice') }));
      onPublished?.(res.added);
      setStep('config');
      setDrafts([]);
      onClose();
    } finally {
      setBusyPublish(false);
    }
  };

  return (
    <div
      className="backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <section
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-gen-title"
        style={{
          width: step === 'preview' ? 'min(100%, 760px)' : 'min(100%, 500px)',
          maxHeight: 'min(92vh, 780px)',
          overflowY: 'auto',
        }}
      >
        <div className="dialog-body" style={{ display: 'grid', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <span className="eyebrow" style={{ color: 'var(--lav)', fontSize: 11.5 }}>
                Admin Catalog Generator
              </span>
              <h2 id="admin-gen-title" style={{ margin: '4px 0 0', fontSize: 19 }}>
                {step === 'config'
                  ? (idLang ? 'Pilih Opsi Generate Cerita' : 'Choose Story Generation Options')
                  : (idLang ? 'Preview Sebelum Publish' : 'Preview Before Publishing')}
              </h2>
            </div>
            <button
              type="button"
              className="secondary"
              disabled={busyAny}
              style={{ minHeight: 32, padding: '0 12px', fontSize: 12.5 }}
              onClick={handleClose}
            >
              ✕
            </button>
          </div>

          {step === 'config' ? (
            <>
              <div style={{ display: 'grid', gap: 8 }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--muted)' }}>
                  {idLang ? 'Tipe / Kategori Cerita' : 'Story Category'}
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 8 }}>
                  {CATEGORY_OPTIONS.map((opt) => {
                    const active = category === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        disabled={busyAny}
                        aria-pressed={active}
                        onClick={() => setCategory(opt.id)}
                        style={{
                          display: 'grid',
                          gap: 3,
                          padding: '11px 12px',
                          borderRadius: 12,
                          textAlign: 'left',
                          border: active ? '2px solid var(--purple)' : '1px solid var(--line)',
                          background: active ? 'rgba(103, 81, 255, 0.14)' : 'var(--soft)',
                          color: 'var(--text)',
                        }}
                      >
                        <strong style={{ fontSize: 13.5 }}>{idLang ? opt.labelId : opt.labelEn}</strong>
                        <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>
                          {idLang ? opt.hintId : opt.hintEn}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'grid', gap: 8 }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--muted)' }}>
                  {idLang
                    ? 'Checklist Gaya Gambar (Cover & Ilustrasi Karakter)'
                    : 'Art Style Checklist (Cover & In-Story Art)'}
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 8 }}>
                  {ART_STYLE_OPTIONS.map((opt) => {
                    const checked = artStyles.includes(opt.id);
                    return (
                      <label
                        key={opt.id}
                        style={{
                          display: 'flex',
                          alignItems: 'flex-start',
                          gap: 8,
                          padding: '9px 10px',
                          borderRadius: 11,
                          border: checked ? '2px solid var(--purple)' : '1px solid var(--line)',
                          background: checked ? 'rgba(103, 81, 255, 0.14)' : 'var(--soft)',
                          color: 'var(--text)',
                          cursor: busyAny ? 'not-allowed' : 'pointer',
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={busyAny}
                          onChange={() => toggleArtStyle(opt.id)}
                          style={{ marginTop: 2, accentColor: 'var(--purple)' }}
                        />
                        <span style={{ display: 'grid', gap: 2 }}>
                          <strong style={{ fontSize: 12.5 }}>{opt.label}</strong>
                          <span style={{ fontSize: 11, color: 'var(--muted)' }}>
                            {idLang ? opt.hintId : opt.hintEn}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                <span style={{ fontSize: 12.5, fontWeight: 600, color: 'var(--muted)' }}>
                  {idLang ? 'Jumlah Draft' : 'Draft Count'}
                </span>
                <div style={{ display: 'flex', gap: 6 }}>
                  {([1, 2] as const).map((n) => (
                    <button
                      key={n}
                      type="button"
                      disabled={busyAny}
                      onClick={() => setCount(n)}
                      style={{
                        minHeight: 34,
                        padding: '0 14px',
                        borderRadius: 999,
                        border: count === n ? '1px solid var(--purple)' : '1px solid var(--line)',
                        background: count === n ? 'var(--deep)' : 'var(--soft)',
                        color: count === n ? '#fff' : 'var(--text)',
                        fontSize: 12.5,
                        fontWeight: 600,
                      }}
                    >
                      {n} {idLang ? 'Cerita' : n === 1 ? 'Story' : 'Stories'}
                    </button>
                  ))}
                </div>
              </div>

              {errorMsg && (
                <p role="alert" style={{ margin: 0, fontSize: 12.5, color: 'var(--danger)' }}>
                  {errorMsg}
                </p>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, borderTop: '1px solid var(--line)', paddingTop: 14 }}>
                <button type="button" className="secondary" disabled={busyAny} onClick={handleClose}>
                  {idLang ? 'Batal' : 'Cancel'}
                </button>
                <button type="button" className="primary" disabled={busyAny} onClick={() => void handleGeneratePreview()}>
                  {busyGenerate
                    ? (idLang ? 'Membuat Preview & Cover...' : 'Generating Preview...')
                    : (idLang ? '✨ Buat Preview Cerita' : '✨ Generate Preview')}
                </button>
              </div>
            </>
          ) : (
            <>
              <p className="muted" style={{ margin: 0, fontSize: 12.5 }}>
                {idLang
                  ? 'Periksa cover, sinopsis, dan karakter di bawah. Cerita belum tampil ke publik sebelum kamu menekan Publish.'
                  : 'Review the covers, synopsis, and characters below. Nothing goes live until you click Publish.'}
              </p>

              <div style={{ display: 'grid', gap: 14 }}>
                {drafts.map((draft, idx) => {
                  const isRegening = regenIdx === idx;
                  const catBadge = String(draft.category || draft.audience || 'all').toUpperCase();
                  const chars = draft.characters ?? [];
                  return (
                    <article
                      key={draft.slug}
                      className="admin-draft-card"
                      style={{
                        padding: 14,
                        borderRadius: 16,
                        border: '1px solid var(--line)',
                        background: 'var(--bg)',
                      }}
                    >
                      <div style={{ display: 'grid', gap: 8, alignContent: 'start' }}>
                        <div
                          style={{
                            position: 'relative',
                            width: '100%',
                            aspectRatio: '2 / 3',
                            borderRadius: 12,
                            overflow: 'hidden',
                            border: '1px solid var(--line)',
                            background: 'var(--panel)',
                          }}
                        >
                          <img
                            src={draft.cover_image}
                            alt={draft.title}
                            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', opacity: isRegening ? 0.45 : 1 }}
                          />
                        </div>
                        <button
                          type="button"
                          className="secondary"
                          disabled={busyAny}
                          onClick={() => void handleRegenerateCover(idx)}
                          style={{ minHeight: 34, padding: '0 8px', fontSize: 11.5 }}
                        >
                          {isRegening
                            ? (idLang ? 'Menggambar...' : 'Regenerating...')
                            : (idLang ? '🔄 Ulang Cover' : '🔄 Retry Cover')}
                        </button>
                        <div style={{ display: 'grid', gap: 4 }}>
                          <span style={{ fontSize: 10.5, color: 'var(--muted)' }}>
                            {idLang ? 'Gaya Cover:' : 'Cover Style:'}
                          </span>
                          <select
                            aria-label={idLang ? 'Pilih gaya gambar' : 'Select cover art style'}
                            disabled={busyAny}
                            value={draft.art_style || 'manhwa'}
                            onChange={(e) => {
                              const nextStyle = e.target.value as ArtStyleId;
                              const label = ART_STYLE_OPTIONS.find((s) => s.id === nextStyle)?.label || nextStyle;
                              const styleNames = new Set(ART_STYLE_OPTIONS.map((s) => s.label.toLowerCase()));
                              const filteredTags = (draft.tags || []).filter((t) => !styleNames.has(t.toLowerCase()));
                              updateDraft(idx, {
                                art_style: nextStyle,
                                tags: [label, ...filteredTags].slice(0, 3),
                              });
                            }}
                            style={{
                              padding: '5px 8px',
                              borderRadius: 8,
                              border: '1px solid var(--line)',
                              background: 'var(--panel)',
                              color: 'var(--text)',
                              fontSize: 11.5,
                            }}
                          >
                            {ART_STYLE_OPTIONS.map((opt) => (
                              <option key={opt.id} value={opt.id}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </div>
                        <button
                          type="button"
                          disabled={busyAny}
                          onClick={() => setShowPromptIdx(showPromptIdx === idx ? null : idx)}
                          style={{
                            background: 'transparent',
                            border: 0,
                            padding: 0,
                            color: 'var(--lav)',
                            fontSize: 11,
                            textAlign: 'center',
                          }}
                        >
                          {showPromptIdx === idx
                            ? (idLang ? 'Tutup prompt' : 'Hide prompt')
                            : (idLang ? 'Edit prompt cover' : 'Edit cover prompt')}
                        </button>
                      </div>

                      <div style={{ display: 'grid', gap: 10, minWidth: 0, alignContent: 'start' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                          <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
                            <span
                              style={{
                                padding: '3px 9px',
                                borderRadius: 999,
                                background: 'rgba(103, 81, 255, 0.16)',
                                color: 'var(--lav)',
                                fontSize: 11,
                                fontWeight: 700,
                              }}
                            >
                              {catBadge}
                            </span>
                            {(draft.tags || []).map((tag) => (
                              <span
                                key={tag}
                                style={{
                                  padding: '3px 8px',
                                  borderRadius: 999,
                                  background: 'var(--soft)',
                                  border: '1px solid var(--line)',
                                  fontSize: 11,
                                  color: 'var(--muted)',
                                }}
                              >
                                #{tag}
                              </span>
                            ))}
                          </div>
                          {drafts.length > 1 && (
                            <button
                              type="button"
                              disabled={busyAny}
                              onClick={() => removeDraft(idx)}
                              style={{
                                background: 'transparent',
                                border: '1px solid var(--line)',
                                borderRadius: 8,
                                padding: '3px 9px',
                                fontSize: 11.5,
                                color: 'var(--danger)',
                              }}
                            >
                              {idLang ? 'Buang' : 'Remove'}
                            </button>
                          )}
                        </div>

                        {showPromptIdx === idx && (
                          <label style={{ display: 'grid', gap: 4, fontSize: 11.5, color: 'var(--muted)' }}>
                            <span>Prompt Cover AI (English)</span>
                            <input
                              value={draft.image_prompt || ''}
                              onChange={(e) => updateDraft(idx, { image_prompt: e.target.value })}
                              style={{
                                padding: '7px 10px',
                                borderRadius: 8,
                                border: '1px solid var(--line)',
                                background: 'var(--panel)',
                                color: 'var(--text)',
                                fontSize: 12,
                              }}
                            />
                          </label>
                        )}

                        <label style={{ display: 'grid', gap: 4, fontSize: 11.5, color: 'var(--muted)' }}>
                          <span>{idLang ? 'Judul Cerita' : 'Story Title'}</span>
                          <input
                            value={idLang && draft.title_id ? draft.title_id : draft.title}
                            onChange={(e) =>
                              updateDraft(
                                idx,
                                idLang ? { title_id: e.target.value } : { title: e.target.value },
                              )
                            }
                            style={{
                              padding: '8px 10px',
                              borderRadius: 10,
                              border: '1px solid var(--line)',
                              background: 'var(--panel)',
                              color: 'var(--text)',
                              fontSize: 14,
                              fontWeight: 700,
                            }}
                          />
                        </label>

                        <label style={{ display: 'grid', gap: 4, fontSize: 11.5, color: 'var(--muted)' }}>
                          <span>{idLang ? 'Sinopsis' : 'Synopsis'}</span>
                          <textarea
                            rows={3}
                            value={idLang && draft.description_id ? draft.description_id : draft.description}
                            onChange={(e) =>
                              updateDraft(
                                idx,
                                idLang ? { description_id: e.target.value } : { description: e.target.value },
                              )
                            }
                            style={{
                              padding: '8px 10px',
                              borderRadius: 10,
                              border: '1px solid var(--line)',
                              background: 'var(--panel)',
                              color: 'var(--text)',
                              fontSize: 12.5,
                              resize: 'vertical',
                            }}
                          />
                        </label>

                        <div style={{ display: 'grid', gap: 6 }}>
                          <span style={{ fontSize: 11.5, fontWeight: 600, color: 'var(--muted)' }}>
                            {idLang ? 'Karakter di Dalam Cerita' : 'Characters in Story'}
                          </span>
                          {chars.length > 0 ? (
                            <div style={{ display: 'grid', gap: 6 }}>
                              {chars.map((c, cIdx) => (
                                <div
                                  key={`${c.name}-${cIdx}`}
                                  style={{
                                    display: 'flex',
                                    alignItems: 'baseline',
                                    gap: 6,
                                    flexWrap: 'wrap',
                                    padding: '6px 10px',
                                    borderRadius: 9,
                                    border: '1px solid var(--line)',
                                    background: 'var(--panel)',
                                    fontSize: 12,
                                  }}
                                >
                                  <strong style={{ color: 'var(--text)' }}>{c.name}</strong>
                                  <span style={{ color: 'var(--lav)', fontWeight: 600 }}>· {c.role}</span>
                                  {c.trait && <span style={{ color: 'var(--muted)' }}>— {c.trait}</span>}
                                </div>
                              ))}
                            </div>
                          ) : (
                            <span style={{ fontSize: 12, color: 'var(--muted)' }}>
                              {idLang ? 'Tidak ada daftar karakter.' : 'No character list returned.'}
                            </span>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>

              {errorMsg && (
                <p role="alert" style={{ margin: 0, fontSize: 12.5, color: 'var(--danger)' }}>
                  {errorMsg}
                </p>
              )}

              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', borderTop: '1px solid var(--line)', paddingTop: 14 }}>
                <button
                  type="button"
                  className="secondary"
                  disabled={busyAny}
                  onClick={() => {
                    setErrorMsg('');
                    setStep('config');
                  }}
                >
                  ← {idLang ? 'Ubah Opsi' : 'Change Options'}
                </button>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" className="secondary" disabled={busyAny} onClick={handleClose}>
                    {idLang ? 'Batal' : 'Cancel'}
                  </button>
                  <button type="button" className="primary" disabled={busyAny || drafts.length === 0} onClick={() => void handlePublish()}>
                    {busyPublish
                      ? (idLang ? 'Mempublish...' : 'Publishing...')
                      : (idLang ? `✓ Ok, Publish (${drafts.length})` : `✓ Publish (${drafts.length})`)}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
