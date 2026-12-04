import { useSyncExternalStore } from 'react';
import { compressImageDataUrl, normalizeArtStyleId, type ArtStyleId } from './storyEngine';
import { localizeStoryAsset } from '../components/storyAssetMap';
import { getSupabaseClient } from './supabaseClient';

export type CatalogCategory = 'female' | 'male' | 'bl' | 'gl' | 'all';

export type CatalogCharacter = {
  name: string;
  role: string;
  trait?: string;
};

export type DynamicCatalogRow = {
  slug: string;
  title: string;
  title_id?: string | null;
  description: string;
  description_id?: string | null;
  cover_image: string;
  audience: 'female' | 'male' | 'all';
  category?: CatalogCategory;
  art_style?: ArtStyleId;
  tags?: string[];
  characters?: CatalogCharacter[];
  image_prompt?: string;
  published_at: number;
};

export const CATALOG_EVENT = 'zenn-catalog-updated';
const EMPTY_CATALOG: DynamicCatalogRow[] = [];

let memoryCatalog: DynamicCatalogRow[] = EMPTY_CATALOG;
let hasFetchedCatalog = false;
let inFlightFetch: Promise<DynamicCatalogRow[]> | null = null;

function normalizeCharacters(rawChars: unknown): CatalogCharacter[] {
  if (!Array.isArray(rawChars)) return [];
  return rawChars
    .map((c) => {
      if (!c || typeof c !== 'object') return null;
      const obj = c as Record<string, unknown>;
      const name = typeof obj.name === 'string' ? obj.name.trim().slice(0, 60) : '';
      const role = typeof obj.role === 'string' ? obj.role.trim().slice(0, 60) : '';
      const trait = typeof obj.trait === 'string' ? obj.trait.trim().slice(0, 100) : '';
      if (!name) return null;
      return { name, role: role || 'Main Character', ...(trait ? { trait } : {}) };
    })
    .filter((x): x is CatalogCharacter => Boolean(x))
    .slice(0, 6);
}

function normalizeDynamicRow(raw: Partial<DynamicCatalogRow>): DynamicCatalogRow | null {
  const slug = typeof raw.slug === 'string' ? raw.slug.trim() : '';
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  const description = typeof raw.description === 'string' ? raw.description.trim() : '';
  const cover = localizeStoryAsset(typeof raw.cover_image === 'string' ? raw.cover_image : '');
  if (!slug || !title || !description || !cover) return null;
  const aud = raw.audience === 'female' || raw.audience === 'male' ? raw.audience : 'all';
  const cat =
    raw.category === 'female' || raw.category === 'male' || raw.category === 'bl' || raw.category === 'gl'
      ? raw.category
      : aud;
  const tags = Array.isArray(raw.tags)
    ? raw.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 3)
    : ['AI Original'];
  const inferredStyle =
    normalizeArtStyleId(raw.art_style) ||
    tags.map((t) => normalizeArtStyleId(t)).find((s): s is ArtStyleId => Boolean(s));
  const characters = normalizeCharacters(raw.characters);
  return {
    slug,
    title,
    title_id: typeof raw.title_id === 'string' && raw.title_id.trim() ? raw.title_id.trim() : null,
    description,
    description_id:
      typeof raw.description_id === 'string' && raw.description_id.trim() ? raw.description_id.trim() : null,
    cover_image: cover,
    audience: aud,
    category: cat,
    ...(inferredStyle ? { art_style: inferredStyle } : {}),
    tags: tags.length > 0 ? tags : ['AI Original'],
    ...(characters.length > 0 ? { characters } : {}),
    ...(typeof raw.image_prompt === 'string' && raw.image_prompt.trim()
      ? { image_prompt: raw.image_prompt.trim() }
      : {}),
    published_at:
      typeof raw.published_at === 'number' && Number.isFinite(raw.published_at) ? raw.published_at : Date.now(),
  };
}

function subscribeCatalogStore(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onChange = () => callback();
  window.addEventListener(CATALOG_EVENT, onChange);
  return () => window.removeEventListener(CATALOG_EVENT, onChange);
}

export function useDynamicCatalogStories(): DynamicCatalogRow[] {
  return useSyncExternalStore(
    subscribeCatalogStore,
    () => memoryCatalog,
    () => EMPTY_CATALOG,
  );
}

export function setDynamicCatalogLocalOnly(rows: DynamicCatalogRow[]): void {
  const deduped = new Map<string, DynamicCatalogRow>();
  for (const r of rows) {
    const clean = normalizeDynamicRow(r);
    if (clean) deduped.set(clean.slug, clean);
  }
  memoryCatalog = Array.from(deduped.values()).sort((a, b) => b.published_at - a.published_at);
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CATALOG_EVENT));
  }
}

export async function fetchDynamicCatalogStories(force = false): Promise<DynamicCatalogRow[]> {
  if (typeof window === 'undefined') return EMPTY_CATALOG;
  if (!force && hasFetchedCatalog) return memoryCatalog;
  if (!force && inFlightFetch) return inFlightFetch;

  inFlightFetch = (async () => {
    try {
      const res = await fetch('/api/catalog', { cache: force ? 'no-store' : 'default' });
      if (!res.ok) return memoryCatalog;
      const data = (await res.json()) as { stories?: Partial<DynamicCatalogRow>[] };
      const list = Array.isArray(data.stories)
        ? data.stories.map(normalizeDynamicRow).filter((x): x is DynamicCatalogRow => Boolean(x))
        : [];
      hasFetchedCatalog = true;
      setDynamicCatalogLocalOnly(list);
      return memoryCatalog;
    } catch {
      return memoryCatalog;
    } finally {
      inFlightFetch = null;
    }
  })();

  return inFlightFetch;
}

export async function checkIsCatalogAdmin(): Promise<boolean> {
  const client = getSupabaseClient();
  if (!client) return false;
  try {
    let { data: sessionData } = await client.auth.getSession();
    if (!sessionData.session?.user?.id) {
      return false;
    }
    const expiresAt = Number(sessionData.session.expires_at || 0);
    if (expiresAt > 0 && expiresAt * 1000 <= Date.now() + 15_000) {
      const refreshed = await client.auth.refreshSession().catch(() => null);
      if (refreshed?.data?.session) {
        sessionData = { session: refreshed.data.session };
      }
    }
    const { data, error } = await client.rpc('is_catalog_admin');
    if (!error && data === true) return true;
    if (error) {
      const { data: tableRows, error: tableErr } = await client
        .from('app_admins')
        .select('email')
        .limit(1);
      if (!tableErr && Array.isArray(tableRows) && tableRows.length > 0) {
        return true;
      }
    }
    return false;
  } catch {
    return false;
  }
}

export async function generateCatalogPreview(
  category: CatalogCategory,
  existingTitles: string[],
  count: 1 | 2 = 2,
  artStyles: ArtStyleId[] = ['manhwa'],
): Promise<{ stories: DynamicCatalogRow[]; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { stories: [], error: 'Supabase not configured' };

  const { data: sessionData } = await client.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) return { stories: [], error: 'Sign in required' };

  try {
    const cleanStyles = artStyles.length > 0 ? artStyles.slice(0, 6) : ['manhwa'];
    const res = await fetch('/api/catalog', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        mode: 'preview',
        category,
        count,
        artStyles: cleanStyles,
        existingTitles: [...memoryCatalog.map((s) => s.title), ...existingTitles].slice(0, 60),
      }),
    });
    const json = (await res.json()) as { stories?: Partial<DynamicCatalogRow>[]; error?: string };
    if (!res.ok || !Array.isArray(json.stories) || json.stories.length === 0) {
      return { stories: [], error: json.error || `HTTP ${res.status}` };
    }
    const drafts = json.stories
      .map(normalizeDynamicRow)
      .filter((x): x is DynamicCatalogRow => Boolean(x));
    if (drafts.length === 0) {
      return { stories: [], error: 'No valid story concepts generated' };
    }
    return { stories: drafts };
  } catch (err) {
    return { stories: [], error: err instanceof Error ? err.message : 'Failed to generate preview' };
  }
}

export async function regenerateCatalogDraftCover(
  draft: Pick<DynamicCatalogRow, 'title' | 'description' | 'category' | 'audience' | 'image_prompt' | 'art_style'>,
): Promise<{ cover_image?: string; image_prompt?: string; art_style?: ArtStyleId; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { error: 'Supabase not configured' };

  const { data: sessionData } = await client.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) return { error: 'Sign in required' };

  try {
    const res = await fetch('/api/catalog', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        mode: 'regenerate-cover',
        title: draft.title,
        description: draft.description,
        category: draft.category || draft.audience || 'all',
        artStyle: draft.art_style || 'manhwa',
        imagePrompt: draft.image_prompt || '',
      }),
    });
    const json = (await res.json()) as {
      cover_image?: string;
      image_prompt?: string;
      art_style?: string;
      error?: string;
    };
    if (!res.ok || !json.cover_image) {
      return { error: json.error || `HTTP ${res.status}` };
    }
    return {
      cover_image: json.cover_image,
      image_prompt: json.image_prompt,
      art_style: normalizeArtStyleId(json.art_style),
    };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Failed to regenerate cover' };
  }
}

export async function publishCatalogDrafts(
  drafts: DynamicCatalogRow[],
): Promise<{ added: number; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { added: 0, error: 'Supabase not configured' };

  const { data: sessionData } = await client.auth.getSession();
  if (!sessionData.session?.user?.id) return { added: 0, error: 'Sign in required' };

  try {
    const compressedRows: DynamicCatalogRow[] = [];
    for (const story of drafts) {
      const compressedCover = await compressImageDataUrl(story.cover_image, 400, 600, 0.78);
      const clean = normalizeDynamicRow({ ...story, cover_image: compressedCover });
      if (clean) compressedRows.push(clean);
    }

    if (compressedRows.length === 0) {
      return { added: 0, error: 'No valid drafts to publish' };
    }

    const fullPayload = compressedRows.map((row) => ({
      slug: row.slug,
      title: row.title,
      title_id: row.title_id ?? null,
      description: row.description,
      description_id: row.description_id ?? null,
      cover_image: row.cover_image,
      audience: row.audience,
      category: row.category || row.audience,
      tags: row.tags ?? ['AI Original'],
      characters: row.characters ?? [],
      published_at: row.published_at,
    }));

    let { error: upsertErr } = await client
      .from('catalog_stories')
      .upsert(fullPayload, { onConflict: 'slug' });

    if (upsertErr && /column|schema cache/i.test(upsertErr.message || '')) {
      const basePayload = compressedRows.map((row) => ({
        slug: row.slug,
        title: row.title,
        title_id: row.title_id ?? null,
        description: row.description,
        description_id: row.description_id ?? null,
        cover_image: row.cover_image,
        audience: row.audience,
        tags: row.tags ?? ['AI Original'],
        published_at: row.published_at,
      }));
      const retry = await client.from('catalog_stories').upsert(basePayload, { onConflict: 'slug' });
      upsertErr = retry.error;
    }

    if (upsertErr) {
      return { added: 0, error: upsertErr.message };
    }

    hasFetchedCatalog = true;
    setDynamicCatalogLocalOnly([...compressedRows, ...memoryCatalog]);
    return { added: compressedRows.length };
  } catch (err) {
    return { added: 0, error: err instanceof Error ? err.message : 'Failed to publish stories' };
  }
}

export async function generateAndPublishCatalogStories(
  existingTitles: string[],
  category: CatalogCategory = 'all',
): Promise<{ added: number; error?: string }> {
  const preview = await generateCatalogPreview(category, existingTitles, 2);
  if (preview.stories.length === 0) {
    return { added: 0, error: preview.error };
  }
  return publishCatalogDrafts(preview.stories);
}
