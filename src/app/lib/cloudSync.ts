import {
  DEFAULT_AI_SETTINGS,
  loadAiSettings,
  loadSessions,
  saveAiSettingsLocalOnly,
  saveSessionsLocalOnly,
  type AiSettings,
  type ChatMessage,
  type StorySession,
} from './storyEngine';
import {
  getSupabaseClient,
  toUserSummary,
  type AuthUserSummary,
} from './supabaseClient';
import { localizeStoryAsset } from '../components/storyAssetMap';

type ProfileRow = {
  persona_name?: string | null;
  persona_bio?: string | null;
  safe_mode?: boolean | null;
  image_gen?: boolean | null;
  model?: string | null;
  story_preference?: number | null;
  display_name?: string | null;
  updated_at?: string | null;
};

type StorySessionRow = {
  owner?: string;
  session_id: string;
  title: string;
  description?: string | null;
  cover_image?: string | null;
  custom_prompt?: string | null;
  story_setting?: string | null;
  characters?: unknown;
  content_mode?: 'safe' | 'mature21' | null;
  favorite?: boolean | null;
  messages?: unknown;
  turns?: number | null;
  affection?: number | null;
  updated_at?: number | string | null;
};

function rowToSession(row: StorySessionRow, ownerId?: string): StorySession {
  const msgs = Array.isArray(row.messages) ? (row.messages as ChatMessage[]) : [];
  const rawUpdated = typeof row.updated_at === 'string' ? Number(row.updated_at) : row.updated_at;
  return {
    id: row.session_id,
    ownerId: ownerId || row.owner,
    title: row.title || 'Untitled Story',
    description: row.description || '',
    coverImage: row.cover_image ? localizeStoryAsset(row.cover_image) : '',
    customPrompt: row.custom_prompt || undefined,
    storySetting: row.story_setting || undefined,
    characters: Array.isArray(row.characters) ? row.characters as StorySession['characters'] : undefined,
    contentMode: row.content_mode === 'mature21' ? 'mature21' : row.content_mode === 'safe' ? 'safe' : undefined,
    favorite: typeof row.favorite === 'boolean' ? row.favorite : undefined,
    messages: msgs.map((message) => ({
      ...message,
      imageUrl: message.imageUrl ? localizeStoryAsset(message.imageUrl) : undefined,
    })),
    turns: typeof row.turns === 'number' ? row.turns : msgs.filter((m) => m.role === 'assistant').length,
    affection: typeof row.affection === 'number' ? row.affection : 15,
    updatedAt: typeof rawUpdated === 'number' && Number.isFinite(rawUpdated) ? rawUpdated : Date.now(),
  };
}

function sessionToLegacyRow(ownerId: string, session: StorySession) {
  return {
    owner: ownerId,
    session_id: session.id,
    title: session.title,
    description: session.description || '',
    cover_image: session.coverImage || '',
    custom_prompt: session.customPrompt ?? null,
    messages: session.messages || [],
    turns: session.turns || 0,
    affection: session.affection ?? 15,
    updated_at: session.updatedAt || Date.now(),
  };
}

function sessionToRow(ownerId: string, session: StorySession) {
  return {
    ...sessionToLegacyRow(ownerId, session),
    story_setting: session.storySetting ?? null,
    characters: session.characters ?? null,
    content_mode: session.contentMode ?? null,
    favorite: Boolean(session.favorite),
  };
}

function isMissing0005ColumnError(error: { code?: string; message?: string } | null | undefined): boolean {
  if (!error) return false;
  if (error.code === '42703' || error.code === 'PGRST204') return true;
  const msg = String(error.message || '').toLowerCase();
  return (
    msg.includes('story_setting') ||
    msg.includes('content_mode') ||
    msg.includes('characters') ||
    msg.includes('favorite')
  );
}

async function getSignedInUid(): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    const { data } = await client.auth.getSession();
    return data.session?.user?.id || null;
  } catch {
    return null;
  }
}

const sessionPushChains = new Map<string, Promise<void>>();
let inFlightSync: Promise<{ syncedSessions: number; user: AuthUserSummary | null }> | null = null;

export async function pushSessionToCloud(session: StorySession): Promise<void> {
  const client = getSupabaseClient();
  const uid = await getSignedInUid();
  if (!client || !uid) return;
  if (session.ownerId && session.ownerId !== uid) return;

  const prev = sessionPushChains.get(session.id) || Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(async () => {
      const stillUid = await getSignedInUid();
      if (!stillUid || stillUid !== uid) return;
      const stampedSession: StorySession = { ...session, ownerId: uid };
      let { error } = await client
        .from('story_sessions')
        .upsert(sessionToRow(uid, stampedSession), { onConflict: 'owner,session_id' });
      if (error && isMissing0005ColumnError(error)) {
        const legacyRes = await client
          .from('story_sessions')
          .upsert(sessionToLegacyRow(uid, stampedSession), { onConflict: 'owner,session_id' });
        error = legacyRes.error;
      }
      if (error) {
        console.warn('pushSessionToCloud:', error.message);
      }
    })
    .catch((err) => {
      console.warn('pushSessionToCloud error:', err);
    });

  sessionPushChains.set(session.id, next);
  try {
    await next;
  } finally {
    if (sessionPushChains.get(session.id) === next) {
      sessionPushChains.delete(session.id);
    }
  }
}

export async function deleteSessionFromCloud(sessionId: string): Promise<void> {
  const client = getSupabaseClient();
  const uid = await getSignedInUid();
  if (!client || !uid) return;
  try {
    const { error } = await client
      .from('story_sessions')
      .delete()
      .eq('owner', uid)
      .eq('session_id', sessionId);
    if (error) {
      console.warn('deleteSessionFromCloud:', error.message);
    }
  } catch (err) {
    console.warn('deleteSessionFromCloud error:', err);
  }
}

export async function pushSettingsToCloud(settings: AiSettings): Promise<void> {
  const client = getSupabaseClient();
  const uid = await getSignedInUid();
  if (!client || !uid) return;
  try {
    // Jangan pernah mengirim custom endpoint / API key ke cloud
    const { error } = await client
      .from('profiles')
      .upsert(
        {
          id: uid,
          persona_name: settings.personaName || DEFAULT_AI_SETTINGS.personaName,
          persona_bio: settings.personaBio || DEFAULT_AI_SETTINGS.personaBio,
          safe_mode: Boolean(settings.safeMode),
          image_gen: Boolean(settings.imageGen),
          model: settings.model || DEFAULT_AI_SETTINGS.model,
          story_preference: settings.storyPreference ?? 2,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' },
      );
    if (error) {
      console.warn('pushSettingsToCloud:', error.message);
    }
  } catch (err) {
    console.warn('pushSettingsToCloud error:', err);
  }
}

export async function syncCloudOnLogin(): Promise<{
  syncedSessions: number;
  user: AuthUserSummary | null;
}> {
  if (inFlightSync) return inFlightSync;
  const run = runSyncCloudOnLogin();
  inFlightSync = run;
  try {
    return await run;
  } finally {
    if (inFlightSync === run) {
      inFlightSync = null;
    }
  }
}

async function runSyncCloudOnLogin(): Promise<{
  syncedSessions: number;
  user: AuthUserSummary | null;
}> {
  const client = getSupabaseClient();
  if (!client) return { syncedSessions: 0, user: null };

  try {
    const { data: sessionData } = await client.auth.getSession();
    const authUser = sessionData.session?.user ?? null;
    if (!authUser) return { syncedSessions: 0, user: null };

    const uid = authUser.id;
    const summary = toUserSummary(authUser);

    // 1. Sync profile / settings (newest timestamp wins, re-reading freshest local snapshot after await)
    const { data: profileRow, error: profileErr } = await client
      .from('profiles')
      .select('persona_name, persona_bio, safe_mode, image_gen, model, story_preference, display_name, updated_at')
      .eq('id', uid)
      .maybeSingle();

    if ((await getSignedInUid()) !== uid) {
      return { syncedSessions: 0, user: null };
    }

    const localSettings = loadAiSettings();
    if (!profileErr && profileRow) {
      const row = profileRow as ProfileRow;
      const cloudUpdatedMs = row.updated_at ? Date.parse(row.updated_at) || 0 : 0;
      const localUpdatedMs = localSettings.updatedAt || 0;

      if (localUpdatedMs > cloudUpdatedMs) {
        const cleanLocal: AiSettings = {
          ...localSettings,
          model: !localSettings.model || localSettings.model === 'recursive/flint-v1.0:free'
            ? DEFAULT_AI_SETTINGS.model
            : localSettings.model,
        };
        saveAiSettingsLocalOnly(cleanLocal, true);
        await pushSettingsToCloud(cleanLocal);
      } else {
        const rawModel = row.model?.trim() || '';
        const isLegacyModel = !rawModel || rawModel === 'recursive/flint-v1.0:free';
        const cloudPref = row.story_preference === 0 || row.story_preference === 1 || row.story_preference === 2
          ? row.story_preference
          : localSettings.storyPreference;
        const mergedSettings: AiSettings = {
          ...localSettings,
          personaName: row.persona_name?.trim() || row.display_name?.trim() || localSettings.personaName,
          personaBio: row.persona_bio?.trim() || localSettings.personaBio,
          safeMode: typeof row.safe_mode === 'boolean' ? row.safe_mode : localSettings.safeMode,
          imageGen: typeof row.image_gen === 'boolean' ? row.image_gen : localSettings.imageGen,
          model: isLegacyModel ? DEFAULT_AI_SETTINGS.model : rawModel,
          storyPreference: cloudPref,
          updatedAt: cloudUpdatedMs || localUpdatedMs || Date.now(),
        };
        saveAiSettingsLocalOnly(mergedSettings, true);
        if (!row.persona_name || isLegacyModel) {
          await pushSettingsToCloud(mergedSettings);
        }
      }
    } else if (!profileErr) {
      await pushSettingsToCloud({
        ...localSettings,
        personaName:
          localSettings.personaName === DEFAULT_AI_SETTINGS.personaName && summary?.displayName
            ? summary.displayName
            : localSettings.personaName,
      });
    }

    // 2. Sync story_sessions (bidirectional merge: newest updatedAt wins; fallback to 0004 columns if 0005 not yet applied)
    let hasCreatorSchema = true;
    let { data: cloudRows, error: sessionsErr } = await client
      .from('story_sessions')
      .select('session_id, title, description, cover_image, custom_prompt, story_setting, characters, content_mode, favorite, messages, turns, affection, updated_at')
      .eq('owner', uid);

    if (sessionsErr && isMissing0005ColumnError(sessionsErr)) {
      hasCreatorSchema = false;
      const legacyQuery = await client
        .from('story_sessions')
        .select('session_id, title, description, cover_image, custom_prompt, messages, turns, affection, updated_at')
        .eq('owner', uid);
      cloudRows = legacyQuery.data as typeof cloudRows;
      sessionsErr = legacyQuery.error;
    }

    if ((await getSignedInUid()) !== uid) {
      return { syncedSessions: 0, user: null };
    }

    if (sessionsErr) {
      console.warn('syncCloudOnLogin story_sessions:', sessionsErr.message);
      return { syncedSessions: loadSessions().length, user: summary };
    }

    // Re-read latest local sessions after cloud fetch so concurrent turns aren't dropped,
    // and exclude sessions explicitly owned by another user account.
    const localList = loadSessions().filter((s) => !s.ownerId || s.ownerId === uid);
    const cloudMap = new Map<string, StorySession>();
    for (const r of (cloudRows || []) as StorySessionRow[]) {
      cloudMap.set(r.session_id, rowToSession(r, uid));
    }

    const localMap = new Map<string, StorySession>();
    for (const s of localList) {
      localMap.set(s.id, { ...s, ownerId: uid });
    }

    const allIds = new Set<string>([...cloudMap.keys(), ...localMap.keys()]);
    const merged: StorySession[] = [];
    const toUpload: StorySession[] = [];

    for (const id of allIds) {
      const cloud = cloudMap.get(id);
      const local = localMap.get(id);
      if (cloud && local) {
        const useLocal =
          local.updatedAt > cloud.updatedAt ||
          (local.updatedAt === cloud.updatedAt && local.messages.length > cloud.messages.length);
        if (useLocal) {
          merged.push({ ...local, ownerId: uid, favorite: Boolean(local.favorite) });
          toUpload.push({ ...local, ownerId: uid });
        } else {
          merged.push({
            ...cloud,
            ownerId: uid,
            storySetting: hasCreatorSchema ? cloud.storySetting : (local.storySetting ?? cloud.storySetting),
            characters: hasCreatorSchema ? cloud.characters : (local.characters ?? cloud.characters),
            contentMode: hasCreatorSchema ? cloud.contentMode : (local.contentMode ?? cloud.contentMode),
            favorite:
              typeof cloud.favorite === 'boolean'
                ? cloud.favorite
                : Boolean(local.favorite),
          });
        }
      } else if (local) {
        merged.push({ ...local, ownerId: uid });
        toUpload.push({ ...local, ownerId: uid });
      } else if (cloud) {
        merged.push({ ...cloud, ownerId: uid, favorite: Boolean(cloud.favorite) });
      }
    }

    if (toUpload.length > 0) {
      const rows = hasCreatorSchema
        ? toUpload.map((s) => sessionToRow(uid, s))
        : toUpload.map((s) => sessionToLegacyRow(uid, s));
      const { error: upsertErr } = await client
        .from('story_sessions')
        .upsert(rows, { onConflict: 'owner,session_id' });
      if (upsertErr) {
        console.warn('syncCloudOnLogin upload:', upsertErr.message);
      }
    }

    if ((await getSignedInUid()) === uid) {
      saveSessionsLocalOnly(merged);
    }
    return { syncedSessions: merged.length, user: summary };
  } catch (err) {
    console.warn('syncCloudOnLogin error:', err);
    return { syncedSessions: 0, user: null };
  }
}
