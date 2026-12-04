import { useSyncExternalStore } from 'react';
import { compressImageDataUrl } from './storyEngine';
import { localizeStoryAsset } from '../components/storyAssetMap';
import { getSupabaseClient } from './supabaseClient';

export type DynamicCatalogRow = {
  slug: string;
  title: string;
  title_id?: string | null;
  description: string;
  description_id?: string | null;
  cover_image: string;
  audience: 'female' | 'male' | 'all';
  tags?: string[];
  published_at: number;
};

export const CATALOG_EVENT = 'zenn-catalog-updated';
const EMPTY_CATALOG: DynamicCatalogRow[] = [];

let memoryCatalog: DynamicCatalogRow[] = EMPTY_CATALOG;
let hasFetchedCatalog = false;
let inFlightFetch: Promise<DynamicCatalogRow[]> | null = null;

function normalizeDynamicRow(raw: Partial<DynamicCatalogRow>): DynamicCatalogRow | null {
  const slug = typeof raw.slug === 'string' ? raw.slug.trim() : '';
  const title = typeof raw.title === 'string' ? raw.title.trim() : '';
  const description = typeof raw.description === 'string' ? raw.description.trim() : '';
  const cover = localizeStoryAsset(typeof raw.cover_image === 'string' ? raw.cover_image : '');
  if (!slug || !title || !description || !cover) return null;
  const aud = raw.audience === 'female' || raw.audience === 'male' ? raw.audience : 'all';
  const tags = Array.isArray(raw.tags)
    ? raw.tags.map((t) => String(t).trim()).filter(Boolean).slice(0, 3)
    : ['AI Original'];
  return {
    slug,
    title,
    title_id: typeof raw.title_id === 'string' && raw.title_id.trim() ? raw.title_id.trim() : null,
    description,
    description_id:
      typeof raw.description_id === 'string' && raw.description_id.trim() ? raw.description_id.trim() : null,
    cover_image: cover,
    audience: aud,
    tags: tags.length > 0 ? tags : ['AI Original'],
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

export async function generateAndPublishCatalogStories(
  existingTitles: string[],
): Promise<{ added: number; error?: string }> {
  const client = getSupabaseClient();
  if (!client) return { added: 0, error: 'Supabase not configured' };

  const { data: sessionData } = await client.auth.getSession();
  const token = sessionData.session?.access_token;
  if (!token) return { added: 0, error: 'Sign in required' };

  try {
    const res = await fetch('/api/catalog', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        count: 2,
        existingTitles: [...memoryCatalog.map((s) => s.title), ...existingTitles].slice(0, 60),
      }),
    });
    const json = (await res.json()) as { stories?: DynamicCatalogRow[]; error?: string };
    if (!res.ok || !Array.isArray(json.stories) || json.stories.length === 0) {
      return { added: 0, error: json.error || `HTTP ${res.status}` };
    }

    const compressedRows: DynamicCatalogRow[] = [];
    for (const story of json.stories) {
      const compressedCover = await compressImageDataUrl(story.cover_image, 400, 600, 0.78);
      const clean = normalizeDynamicRow({ ...story, cover_image: compressedCover });
      if (clean) compressedRows.push(clean);
    }

    if (compressedRows.length === 0) {
      return { added: 0, error: 'No valid generated stories' };
    }

    const { error: upsertErr } = await client
      .from('catalog_stories')
      .upsert(compressedRows, { onConflict: 'slug' });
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
