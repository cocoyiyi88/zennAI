const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const LIB_DIR = path.resolve(__dirname, '..', 'src', 'app', 'lib');
const SRC_APP_DIR = path.resolve(__dirname, '..', 'src', 'app');

function createStorageMock() {
  const store = new Map();
  const mock = {
    setCalls: 0,
    getCalls: 0,
    getItem: (k) => {
      mock.getCalls += 1;
      return store.has(k) ? store.get(k) : null;
    },
    setItem: (k, v) => {
      mock.setCalls += 1;
      store.set(k, String(v));
    },
    removeItem: (k) => { store.delete(k); },
    clear: () => { store.clear(); },
  };
  return mock;
}

function createWindowMock(storage) {
  const listeners = new Map();
  return {
    localStorage: storage,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      listeners.get(type)?.delete(fn);
    },
    dispatchEvent(event) {
      const fns = listeners.get(event.type);
      if (!fns) return true;
      for (const fn of fns) fn(event);
      return true;
    },
  };
}

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function createHarness(fakeSupabase) {
  const storage = createStorageMock();
  const win = createWindowMock(storage);

  const prevWindow = globalThis.window;
  const prevLocalStorage = globalThis.localStorage;
  const prevCustomEvent = globalThis.CustomEvent;
  const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const prevKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  globalThis.window = win;
  globalThis.localStorage = storage;
  if (typeof globalThis.CustomEvent === 'undefined') {
    globalThis.CustomEvent = class CustomEvent {
      constructor(type, init = {}) {
        this.type = type;
        this.detail = init.detail;
      }
    };
  }
  process.env.NEXT_PUBLIC_SUPABASE_URL = 'https://mock.supabase.co';
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = 'mock-anon-key';

  const compiledCache = new Map();
  const resolveTs = (fromDir, specifier) => {
    const abs = path.resolve(fromDir, specifier);
    for (const ext of ['', '.ts', '.tsx']) {
      if (fs.existsSync(abs + ext) && fs.statSync(abs + ext).isFile()) {
        return abs + ext;
      }
    }
    throw new Error(`Cannot resolve ${specifier} from ${fromDir}`);
  };

  const loadTsModule = (filePath) => {
    if (compiledCache.has(filePath)) return compiledCache.get(filePath).exports;
    const mod = { exports: {} };
    compiledCache.set(filePath, mod);

    const source = fs.readFileSync(filePath, 'utf8');
    const out = ts.transpileModule(source, {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
        esModuleInterop: true,
      },
      fileName: filePath,
    });

    const localRequire = (specifier) => {
      if (specifier === 'react') {
        return {
          useSyncExternalStore: (_sub, getSnap) => getSnap(),
        };
      }
      if (specifier === '@supabase/supabase-js') {
        return {
          createClient: () => fakeSupabase,
        };
      }
      if (specifier.startsWith('.')) {
        return loadTsModule(resolveTs(path.dirname(filePath), specifier));
      }
      if (specifier.startsWith('@/')) {
        return loadTsModule(resolveTs(SRC_APP_DIR, specifier.slice(2)));
      }
      return require(specifier);
    };

    const fn = vm.runInThisContext(
      `(function(exports, require, module, __filename, __dirname) {\n${out.outputText}\n})`,
      { filename: filePath },
    );
    fn(mod.exports, localRequire, mod, filePath, path.dirname(filePath));
    return mod.exports;
  };

  const cleanup = () => {
    globalThis.window = prevWindow;
    globalThis.localStorage = prevLocalStorage;
    globalThis.CustomEvent = prevCustomEvent;
    process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl;
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = prevKey;
  };

  const cloudSync = loadTsModule(path.join(LIB_DIR, 'cloudSync.ts'));
  const storyEngine = loadTsModule(path.join(LIB_DIR, 'storyEngine.ts'));
  return { cloudSync, storyEngine, storage, cleanup };
}

test('syncCloudOnLogin coalesces concurrent calls via singleflight lock', async () => {
  const profileGate = deferred();
  let profileSelectCount = 0;
  let sessionSelectCount = 0;

  const fakeClient = {
    auth: {
      async getSession() {
        return {
          data: {
            session: {
              user: { id: 'user-1', email: 'a@example.com', user_metadata: { full_name: 'Ari' }, app_metadata: { provider: 'email' } },
            },
          },
        };
      },
    },
    from(table) {
      if (table === 'profiles') {
        return {
          select() {
            profileSelectCount += 1;
            return {
              eq() {
                return {
                  maybeSingle() {
                    return profileGate.promise;
                  },
                };
              },
            };
          },
          async upsert() {
            return { error: null };
          },
        };
      }
      if (table === 'oc_characters') {
        return {
          select() {
            return {
              async eq() {
                return { data: [], error: null };
              },
            };
          },
          async upsert() {
            return { error: null };
          },
        };
      }
      return {
        select() {
          sessionSelectCount += 1;
          return {
            async eq() {
              return {
                data: [
                  {
                    session_id: 'story-1',
                    title: 'Moonlit Train',
                    description: 'Cloud story',
                    cover_image: '/stories/moonlit.jpg',
                    messages: [],
                    turns: 0,
                    affection: 20,
                    favorite: true,
                    updated_at: 2000,
                  },
                ],
                error: null,
              };
            },
          };
        },
        async upsert() {
          return { error: null };
        },
      };
    },
  };

  const { cloudSync, storyEngine, cleanup } = createHarness(fakeClient);
  try {
    const p1 = cloudSync.syncCloudOnLogin();
    const p2 = cloudSync.syncCloudOnLogin();
    profileGate.resolve({ data: { persona_name: 'Ari', updated_at: '2026-01-01T00:00:00.000Z' }, error: null });

    const [r1, r2] = await Promise.all([p1, p2]);
    assert.equal(profileSelectCount, 1);
    assert.equal(sessionSelectCount, 1);
    assert.equal(r1.syncedSessions, 1);
    assert.equal(r2.syncedSessions, 1);
    assert.equal(storyEngine.loadSessions()[0].ownerId, 'user-1');
  } finally {
    cleanup();
  }
});

test('syncCloudOnLogin re-reads post-fetch local snapshot and preserves concurrent local turns', async () => {
  const cloudFetchGate = deferred();
  const uploadedPayloads = [];

  const fakeClient = {
    auth: {
      async getSession() {
        return {
          data: {
            session: {
              user: { id: 'user-1', email: 'a@example.com', user_metadata: {}, app_metadata: {} },
            },
          },
        };
      },
    },
    from(table) {
      if (table === 'profiles') {
        return {
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { updated_at: '2026-01-01T00:00:00.000Z' }, error: null }) }) }),
          upsert: async () => ({ error: null }),
        };
      }
      return {
        select() {
          return {
            eq() {
              return cloudFetchGate.promise;
            },
          };
        },
        async upsert(rows) {
          uploadedPayloads.push(rows);
          return { error: null };
        },
      };
    },
  };

  const { cloudSync, storyEngine, cleanup } = createHarness(fakeClient);
  try {
    storyEngine.saveSessionsLocalOnly([
      {
        id: 'story-1',
        title: 'Moonlit Train',
        description: 'Desc',
        coverImage: '',
        messages: [{ id: 'm1', role: 'assistant', text: 'Opening', createdAt: 1000 }],
        turns: 1,
        affection: 15,
        favorite: false,
        updatedAt: 1000,
      },
    ]);

    const syncPromise = cloudSync.syncCloudOnLogin();
    // Wait a tick until sync reaches cloud story_sessions select
    await new Promise((r) => setTimeout(r, 15));

    // User finishes a brand new turn locally while cloud fetch is still in flight
    storyEngine.saveSessionsLocalOnly([
      {
        id: 'story-1',
        title: 'Moonlit Train',
        description: 'Desc',
        coverImage: '',
        messages: [
          { id: 'm1', role: 'assistant', text: 'Opening', createdAt: 1000 },
          { id: 'm2', role: 'user', text: 'Board train', createdAt: 5000 },
        ],
        turns: 2,
        affection: 25,
        favorite: true,
        updatedAt: 5000,
      },
    ]);

    cloudFetchGate.resolve({
      data: [
        {
          session_id: 'story-1',
          title: 'Moonlit Train',
          description: 'Desc',
          messages: [{ id: 'm1', role: 'assistant', text: 'Opening', createdAt: 1000 }],
          turns: 1,
          affection: 15,
          favorite: false,
          updated_at: 2000,
        },
      ],
      error: null,
    });

    await syncPromise;
    const saved = storyEngine.loadSessions();
    assert.equal(saved.length, 1);
    assert.equal(saved[0].messages.length, 2);
    assert.equal(saved[0].turns, 2);
    assert.equal(saved[0].favorite, true);
    assert.equal(uploadedPayloads.length, 1);
    assert.equal(uploadedPayloads[0][0].turns, 2);
  } finally {
    cleanup();
  }
});

test('cross-account isolation excludes foreign owner sessions from push and login merge', async () => {
  let currentUid = 'user-b';
  const uploaded = [];

  const fakeClient = {
    auth: {
      async getSession() {
        return {
          data: {
            session: currentUid
              ? { user: { id: currentUid, email: `${currentUid}@example.com`, user_metadata: {}, app_metadata: {} } }
              : null,
          },
        };
      },
    },
    from(table) {
      if (table === 'profiles') {
        return {
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { updated_at: '2026-01-01T00:00:00.000Z' }, error: null }) }) }),
          upsert: async () => ({ error: null }),
        };
      }
      return {
        select: () => ({
          eq: async () => ({
            data: [
              {
                session_id: 'story-b',
                title: 'User B Story',
                description: '',
                messages: [],
                turns: 1,
                affection: 15,
                favorite: false,
                updated_at: 3000,
              },
            ],
            error: null,
          }),
        }),
        upsert: async (rows) => {
          uploaded.push(...rows);
          return { error: null };
        },
      };
    },
  };

  const { cloudSync, storyEngine, cleanup } = createHarness(fakeClient);
  try {
    const foreignSession = {
      id: 'story-a',
      ownerId: 'user-a',
      title: 'Private A Story',
      description: '',
      coverImage: '',
      messages: [],
      turns: 1,
      affection: 15,
      updatedAt: 9999,
    };
    const guestSession = {
      id: 'story-guest',
      title: 'Guest Draft',
      description: '',
      coverImage: '',
      messages: [],
      turns: 1,
      affection: 15,
      updatedAt: 4000,
    };

    await cloudSync.pushSessionToCloud(foreignSession);
    assert.equal(uploaded.length, 0);

    storyEngine.saveSessionsLocalOnly([foreignSession, guestSession]);
    await cloudSync.syncCloudOnLogin();

    assert.equal(uploaded.some((r) => r.session_id === 'story-a'), false);
    assert.equal(uploaded.some((r) => r.session_id === 'story-guest' && r.owner === 'user-b'), true);

    const localAfter = storyEngine.loadSessions();
    assert.equal(localAfter.some((s) => s.id === 'story-a'), false);
    assert.equal(localAfter.find((s) => s.id === 'story-b')?.ownerId, 'user-b');
    assert.equal(localAfter.find((s) => s.id === 'story-guest')?.ownerId, 'user-b');
  } finally {
    cleanup();
  }
});

test('syncCloudOnLogin aborts cleanly if account signs out or switches mid-flight', async () => {
  let activeUid = 'user-a';
  const gate = deferred();
  const upserts = [];

  const fakeClient = {
    auth: {
      async getSession() {
        return {
          data: {
            session: activeUid ? { user: { id: activeUid, email: 'a@example.com', user_metadata: {}, app_metadata: {} } } : null,
          },
        };
      },
    },
    from(table) {
      if (table === 'profiles') {
        return {
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { updated_at: '2026-01-01T00:00:00.000Z' }, error: null }) }) }),
          upsert: async () => ({ error: null }),
        };
      }
      return {
        select: () => ({ eq: () => gate.promise }),
        upsert: async (rows) => {
          upserts.push(rows);
          return { error: null };
        },
      };
    },
  };

  const { cloudSync, storyEngine, cleanup } = createHarness(fakeClient);
  try {
    const localBefore = [
      { id: 'local-1', title: 'Stay', description: '', coverImage: '', messages: [], turns: 0, affection: 15, updatedAt: 100 },
    ];
    storyEngine.saveSessionsLocalOnly(localBefore);

    const pending = cloudSync.syncCloudOnLogin();
    await new Promise((r) => setTimeout(r, 15));
    activeUid = 'user-b';
    gate.resolve({ data: [], error: null });

    const res = await pending;
    assert.equal(res.user, null);
    assert.equal(res.syncedSessions, 0);
    assert.equal(upserts.length, 0);
    assert.equal(storyEngine.loadSessions()[0].id, 'local-1');
  } finally {
    cleanup();
  }
});

test('legacy 0004 fallback preserves creator fields and 0005 respects cloud favorite', async () => {
  let simulatePre0005 = true;
  const fakeClient = {
    auth: {
      async getSession() {
        return {
          data: { session: { user: { id: 'user-1', email: 'a@example.com', user_metadata: {}, app_metadata: {} } } },
        };
      },
    },
    from(table) {
      if (table === 'profiles') {
        return {
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: { updated_at: '2026-01-01T00:00:00.000Z' }, error: null }) }) }),
          upsert: async () => ({ error: null }),
        };
      }
      return {
        select(cols) {
          return {
            async eq() {
              if (simulatePre0005 && cols.includes('story_setting')) {
                return { data: null, error: { code: 'PGRST204', message: "Could not find the 'story_setting' column" } };
              }
              return {
                data: [
                  {
                    session_id: 'story-1',
                    title: 'Updated Cloud',
                    description: 'Cloud desc',
                    favorite: simulatePre0005 ? undefined : false,
                    messages: [],
                    turns: 4,
                    affection: 50,
                    updated_at: 9000,
                  },
                ],
                error: null,
              };
            },
          };
        },
        upsert: async () => ({ error: null }),
      };
    },
  };

  const { cloudSync, storyEngine, cleanup } = createHarness(fakeClient);
  try {
    storyEngine.saveSessionsLocalOnly([
      {
        id: 'story-1',
        title: 'Local',
        description: 'Local desc',
        coverImage: '',
        storySetting: 'Rainy Neo-Jakarta rooftop',
        characters: [{ name: 'Nadia', role: 'Rival', details: 'Sharp wit' }],
        contentMode: 'safe',
        favorite: true,
        messages: [],
        turns: 2,
        affection: 30,
        updatedAt: 1000,
      },
    ]);

    // Case 1: pre-0005 DB keeps local creator fields & favorite fallback
    await cloudSync.syncCloudOnLogin();
    let merged = storyEngine.loadSessions()[0];
    assert.equal(merged.turns, 4);
    assert.equal(merged.storySetting, 'Rainy Neo-Jakarta rooftop');
    assert.equal(merged.characters?.[0]?.name, 'Nadia');
    assert.equal(merged.favorite, true);

    // Case 2: post-0005 DB explicitly overriding favorite = false when cloud row is newer
    simulatePre0005 = false;
    storyEngine.saveSessionsLocalOnly([{ ...merged, favorite: true, updatedAt: 1000 }]);
    await cloudSync.syncCloudOnLogin();
    merged = storyEngine.loadSessions()[0];
    assert.equal(merged.favorite, false);
  } finally {
    cleanup();
  }
});

test('pushSessionToCloud serializes rapid concurrent updates per session', async () => {
  const firstWriteGate = deferred();
  let writeCount = 0;
  const committedTurns = [];

  const fakeClient = {
    auth: {
      async getSession() {
        return { data: { session: { user: { id: 'user-1', email: 'a@example.com', user_metadata: {}, app_metadata: {} } } } };
      },
    },
    from() {
      return {
        async upsert(row) {
          writeCount += 1;
          if (writeCount === 1) {
            await firstWriteGate.promise;
          }
          committedTurns.push(row.turns);
          return { error: null };
        },
      };
    },
  };

  const { cloudSync, cleanup } = createHarness(fakeClient);
  try {
    const base = { id: 's-seq', title: 'Seq', description: '', coverImage: '', messages: [], affection: 15, updatedAt: 100 };
    const p1 = cloudSync.pushSessionToCloud({ ...base, turns: 1 });
    const p2 = cloudSync.pushSessionToCloud({ ...base, turns: 2, updatedAt: 200 });

    await new Promise((r) => setTimeout(r, 15));
    // While p1 is blocked inside upsert, p2 must wait and must not overtake p1
    assert.equal(writeCount, 1);

    firstWriteGate.resolve();
    await Promise.all([p1, p2]);
    assert.deepEqual(committedTurns, [1, 2]);
  } finally {
    cleanup();
  }
});

test('loadSessions preserves safe raster data URL covers/scenes while blocking SVG data URLs', () => {
  const { storyEngine, cleanup } = createHarness(null);
  try {
    const safeCover = 'data:image/jpeg;base64,/9j/4AAQSkZJRg==';
    const safeScene = 'data:image/png;base64,iVBORw0KGgo=';
    storyEngine.upsertSession({
      id: 's-ai-cover',
      title: 'AI Cover Persistence',
      description: 'Test',
      coverImage: safeCover,
      messages: [
        { id: 'm1', role: 'assistant', text: 'Scene 1', imageUrl: safeScene, createdAt: 100 },
      ],
      turns: 1,
      affection: 15,
      updatedAt: 200,
    });
    storyEngine.upsertSession({
      id: 's-svg-blocked',
      title: 'Blocked SVG',
      description: 'Test',
      coverImage: 'data:image/svg+xml;base64,PHN2Zy8+',
      messages: [],
      turns: 0,
      affection: 15,
      updatedAt: 100,
    });

    const loaded = storyEngine.loadSessions();
    const aiSession = loaded.find((s) => s.id === 's-ai-cover');
    const svgSession = loaded.find((s) => s.id === 's-svg-blocked');
    assert.equal(aiSession.coverImage, safeCover);
    assert.equal(aiSession.messages[0].imageUrl, safeScene);
    assert.equal(svgSession.coverImage, '/story-art/fallback-1.png');
  } finally {
    cleanup();
  }
});

test('zero localStorage writes and 0006 sync for Memory Vault, Relationships/Endings, and OC Library', async () => {
  const upsertedSessions = [];
  const upsertedOcs = [];

  const fakeClient = {
    auth: {
      async getSession() {
        return {
          data: {
            session: {
              user: { id: 'user-v6', email: 'v6@example.com', user_metadata: { full_name: 'Aria' }, app_metadata: { provider: 'email' } },
            },
          },
        };
      },
    },
    from(table) {
      if (table === 'profiles') {
        return {
          select() {
            return {
              eq() {
                return {
                  async maybeSingle() {
                    return {
                      data: {
                        persona_name: 'Aria',
                        persona_bio: 'Curator',
                        safe_mode: true,
                        image_gen: false,
                        model: 'gemini-3.1-flash-lite',
                        story_preference: 2,
                        updated_at: '2026-01-01T00:00:00Z',
                      },
                      error: null,
                    };
                  },
                };
              },
            };
          },
          async upsert() { return { error: null }; },
        };
      }
      if (table === 'story_sessions') {
        return {
          select() {
            return {
              async eq() {
                return {
                  data: [
                    {
                      session_id: 's-cloud-v6',
                      title: 'Cloud Story',
                      description: 'From cloud',
                      cover_image: '/story-art/100472982375274654.jpg',
                      memory_vault: [{ id: 'm-1', text: 'Rania carries a silver key.', category: 'item', pinned: true, turn: 2, updated_at: 100 }],
                      relationships: [{ name: 'Rania', affection: 65, trust: 70, tension: 35, stage: 'Confidant', updatedAt: 100 }],
                      unlocked_endings: [{ id: 'end-1', title: 'Rooftop Vow', characterName: 'Rania', tier: 'romance', summary: 'She stayed in the rain.', turn: 6, unlockedAt: 100 }],
                      messages: [],
                      turns: 6,
                      affection: 65,
                      updated_at: 2000,
                    },
                  ],
                  error: null,
                };
              },
            };
          },
          async upsert(rows) {
            upsertedSessions.push(...(Array.isArray(rows) ? rows : [rows]));
            return { error: null };
          },
        };
      }
      if (table === 'oc_characters') {
        return {
          select() {
            return {
              async eq() {
                return {
                  data: [
                    {
                      id: 'oc-cloud-1',
                      name: 'Seraphine',
                      role: 'Mage',
                      details: 'Silver hair',
                      spec: { gender: 'Female', traits: ['Tsundere', 'Setia'], speechStyle: 'Formal noble', secretOrGoal: 'Requested partner swap' },
                      avatar_url: 'data:image/jpeg;base64,/9j/4AAQSkZJRg==',
                      updated_at: 3000,
                    },
                  ],
                  error: null,
                };
              },
            };
          },
          async upsert(rows) {
            upsertedOcs.push(...(Array.isArray(rows) ? rows : [rows]));
            return { error: null };
          },
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
  };

  const { cloudSync, storyEngine, storage, cleanup } = createHarness(fakeClient);
  try {
    await storyEngine.saveAiSettings({ ...storyEngine.DEFAULT_AI_SETTINGS, language: 'id' });
    storyEngine.upsertSession({
      id: 's-local-v6',
      title: 'Local In-Memory',
      description: 'Desc',
      coverImage: '/story-art/98878081535600418.jpg',
      memoryVault: [{ id: 'm-local', text: 'Elevator stopped on floor 32.', category: 'fact', pinned: true, turn: 1, updatedAt: 50 }],
      relationships: [{ name: 'Kenzo', affection: 40, trust: 55, tension: 20, stage: 'Ally', updatedAt: 50 }],
      unlockedEndings: [],
      messages: [],
      turns: 1,
      affection: 40,
      updatedAt: 5000,
    });
    storyEngine.saveOcToLibrary({
      id: 'oc-local-1',
      name: 'Kael',
      gender: 'Male',
      age: '29',
      traits: ['Misterius', 'Dingin'],
      appearance: 'Long charcoal coat, silver scar',
      role: 'Detective',
      details: 'Veteran investigator',
      speechStyle: 'Short blunt questions',
      sampleQuote: 'Do not touch the evidence.',
      initialRelation: 'Rival',
      initialAttitude: 'cold',
      secretOrGoal: 'Hiding old case file',
    });

    const synced = await cloudSync.syncCloudOnLogin();
    assert.equal(synced.syncedSessions, 2);

    const sessions = storyEngine.loadSessions();
    const cloudSession = sessions.find((s) => s.id === 's-cloud-v6');
    assert.equal(cloudSession.memoryVault[0].text, 'Rania carries a silver key.');
    assert.equal(cloudSession.relationships[0].trust, 70);
    assert.equal(cloudSession.unlockedEndings[0].title, 'Rooftop Vow');

    const ocs = storyEngine.loadOcLibrary();
    assert.equal(ocs.length, 2);
    assert.equal(ocs.find((o) => o.id === 'oc-cloud-1').avatarUrl, 'data:image/jpeg;base64,/9j/4AAQSkZJRg==');
    assert.deepEqual(ocs.find((o) => o.id === 'oc-cloud-1').traits, ['Tsundere', 'Setia']);
    assert.equal(upsertedSessions.some((r) => r.session_id === 's-local-v6' && Array.isArray(r.memory_vault)), true);
    assert.equal(
      upsertedOcs.some((r) => r.id === 'oc-local-1' && r.name === 'Kael' && r.spec?.appearance === 'Long charcoal coat, silver scar'),
      true,
    );

    const seededRel = storyEngine.seedSessionRelationships([ocs.find((o) => o.id === 'oc-local-1')], 15);
    assert.equal(seededRel[0].tension, 35);
    assert.equal(seededRel[0].stage, 'Rival · cold');
    const seededMem = storyEngine.seedSessionMemoryFromCharacters([ocs.find((o) => o.id === 'oc-local-1')], true);
    assert.equal(seededMem[0].category, 'secret');
    assert.equal(seededMem[0].text, '[Kael] Hiding old case file');

    assert.equal(storage.setCalls, 0);
    assert.equal(storage.getCalls, 0);
  } finally {
    cleanup();
  }
});

test('AI turn prompt forbids player godmodding and filters player dialogues on generation and display', async () => {
  const { storyEngine, cleanup } = createHarness({
    auth: { getSession: async () => ({ data: { session: null } }) },
  });
  const prevFetch = globalThis.fetch;
  try {
    const npcCharacters = [{ id: 'c1', name: 'Evelyn Vane', role: 'Hacker' }];
    let sentSystemPrompt = '';

    globalThis.fetch = async (url, init) => {
      const target = String(url);
      if (target === '/api/ai') {
        const body = JSON.parse(init.body);
        sentSystemPrompt = body.messages[0].content;
        return new Response(
          JSON.stringify({
            model: 'mock-gemini',
            content: JSON.stringify({
              narration: 'Lampu biru neon berkedip di ruang server.',
              dialogues: [
                { speaker: 'Evelyn Vane', text: 'Data ini adalah kunci masa lalumu.' },
                { speaker: 'Kanna', text: 'Kita akan menghadapinya bersama!' },
                { speaker: 'Pemain', text: 'Ayo buka sekarang.' },
              ],
              statusCard: {
                characters: [
                  {
                    emoji: '💜',
                    name: 'Evelyn Vane',
                    stage: 'Tahap 2: Ragu',
                    affection: 35,
                    action: 'Menatap tajam',
                    outfit: 'Jaket kulit',
                    schedule: 'Malam',
                  },
                ],
                environment: ['📍 Hub Data'],
              },
              suggestions: ['Buka data sekarang'],
            }),
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      throw new Error(`Unexpected fetch: ${target}`);
    };

    const settings = {
      ...storyEngine.DEFAULT_AI_SETTINGS,
      language: 'id',
      imageGen: false,
      personaName: 'Kanna',
      chatProfiles: [{ id: 'p1', name: 'Kanna', bio: 'Detektif' }],
      activeProfileId: 'p1',
    };
    const session = {
      id: 's-godmod-test',
      title: 'Neon Hub',
      description: 'Malam di pusat data ilegal',
      coverImage: '/cover.jpg',
      characters: npcCharacters,
      messages: [],
      turns: 0,
      affection: 20,
      favorite: false,
      updatedAt: Date.now(),
    };

    const turn = await storyEngine.generateStoryTurn({
      session,
      userInput: 'Mulai adegan pembuka yang hidup untuk cerita "Neon Hub" dalam Bahasa Indonesia.',
      settings,
    });

    assert.match(sentSystemPrompt, /ATURAN POV WAJIB/i);
    assert.match(sentSystemPrompt, /DILARANG menulis dialog/i);
    assert.deepEqual(turn.dialogues, [
      { speaker: 'Evelyn Vane', text: 'Data ini adalah kunci masa lalumu.' },
    ]);
    assert.equal(turn.reply.includes('Kanna:'), false);

    // Legacy stored message containing a leaked player dialogue is also filtered on render
    const legacyParsed = storyEngine.parseLegacyMessage(
      {
        id: 'm1',
        role: 'assistant',
        text: '',
        narration: 'Lampu biru berkedip.',
        dialogues: [
          { speaker: 'Evelyn Vane', text: 'Jangan bergerak.' },
          { speaker: 'Kanna (Pemain)', text: 'Aku siap!' },
        ],
        createdAt: 1,
      },
      'Kanna',
      npcCharacters,
    );
    assert.deepEqual(legacyParsed.dialogues, [
      { speaker: 'Evelyn Vane', text: 'Jangan bergerak.' },
    ]);
  } finally {
    globalThis.fetch = prevFetch;
    cleanup();
  }
});

test('language, theme, and UI preferences persist across refresh via cookie and Supabase user_metadata with zero localStorage', async () => {
  const savedMetadata = { full_name: 'Kanna' };
  const fakeDoc = { cookie: '' };
  const prevDoc = globalThis.document;
  globalThis.document = fakeDoc;

  const makeMockClient = () => ({
    auth: {
      async getSession() {
        return {
          data: {
            session: {
              user: { id: 'user-lang', email: 'kanna@example.com', user_metadata: { ...savedMetadata }, app_metadata: {} },
            },
          },
        };
      },
      async updateUser({ data }) {
        Object.assign(savedMetadata, data);
        return { data: { user: { id: 'user-lang', user_metadata: { ...savedMetadata } } }, error: null };
      },
    },
    from(table) {
      if (table === 'profiles') {
        return {
          select() {
            return {
              eq() {
                return {
                  async maybeSingle() {
                    return {
                      data: {
                        persona_name: 'Kanna',
                        persona_bio: 'Detektif',
                        safe_mode: true,
                        image_gen: true,
                        model: 'gemini-3-flash-preview',
                        story_preference: 2,
                        updated_at: '2026-12-05T00:00:00.000Z',
                      },
                      error: null,
                    };
                  },
                };
              },
            };
          },
          async upsert() {
            return { error: null };
          },
        };
      }
      return {
        select() {
          return {
            async eq() {
              return { data: [], error: null };
            },
          };
        },
        async upsert() {
          return { error: null };
        },
      };
    },
  });

  const first = createHarness(makeMockClient());
  try {
    await first.storyEngine.saveAiSettings({
      ...first.storyEngine.DEFAULT_AI_SETTINGS,
      language: 'id',
      theme: 'light',
    });
    assert.equal(savedMetadata.zenn_language, 'id');
    assert.equal(savedMetadata.zenn_theme, 'light');
    assert.match(fakeDoc.cookie, /zenn_ui_prefs=/);
    assert.equal(first.storage.setCalls, 0);
  } finally {
    first.cleanup();
  }

  // Simulate full browser reload (fresh module instances, in-memory state cleared, cookie + cloud metadata preserved)
  const reloaded = createHarness(makeMockClient());
  try {
    const preSync = reloaded.storyEngine.loadAiSettings();
    assert.equal(preSync.language, 'id');
    assert.equal(preSync.theme, 'light');

    await reloaded.cloudSync.syncCloudOnLogin();
    const postSync = reloaded.storyEngine.loadAiSettings();
    assert.equal(postSync.language, 'id');
    assert.equal(postSync.theme, 'light');

    // Explicit sign-out clears UI cookie so account A never leaks into account B
    reloaded.storyEngine.resetInMemoryUserState();
    assert.equal(reloaded.storyEngine.loadAiSettings().language, 'system');
    assert.equal(reloaded.storage.setCalls, 0);
    assert.equal(reloaded.storage.getCalls, 0);
  } finally {
    reloaded.cleanup();
    globalThis.document = prevDoc;
  }
});

test('21+ verified mode enables unfiltered register-mirroring prompt while Safe Mode stays SFW', async () => {
  const { storyEngine, cleanup } = createHarness({
    auth: {
      async getSession() {
        return { data: { session: { user: { id: 'u21', email: 'a@b.com' }, access_token: 'tok-21' } } };
      },
    },
    from(table) {
      if (table === 'profiles') {
        return {
          select() {
            return {
              eq() {
                return {
                  async maybeSingle() {
                    return { data: { age_verified_at: '2026-01-01T00:00:00.000Z' }, error: null };
                  },
                };
              },
            };
          },
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
  });
  const prevFetch = globalThis.fetch;
  try {
    const captured = [];
    globalThis.fetch = async (url, init) => {
      if (String(url) === '/api/ai') {
        captured.push(JSON.parse(init.body));
        return new Response(
          JSON.stringify({
            model: 'mock',
            content: JSON.stringify({ narration: 'ok', dialogues: [{ speaker: 'Evelyn', text: 'ok' }], suggestions: ['a'] }),
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      }
      throw new Error(`Unexpected fetch: ${url}`);
    };

    const sessionBase = {
      id: 's-21',
      title: 'Midnight',
      description: 'Adult scene',
      coverImage: '/c.jpg',
      characters: [{ id: 'c1', name: 'Evelyn' }],
      messages: [],
      turns: 0,
      affection: 50,
      favorite: false,
      updatedAt: 1,
    };
    const settingsBase = { ...storyEngine.DEFAULT_AI_SETTINGS, language: 'id', imageGen: false };

    await storyEngine.generateStoryTurn({
      session: { ...sessionBase, contentMode: 'mature21' },
      userInput: 'balas kasar banget',
      settings: { ...settingsBase, safeMode: false },
    });
    assert.equal(captured[0].safe, false);
    assert.match(captured[0].messages[0].content, /kevulgaran/i);
    assert.match(captured[0].messages.at(-1).content, /MODE 21\+:/i);

    await storyEngine.generateStoryTurn({
      session: { ...sessionBase, contentMode: 'safe' },
      userInput: 'halo',
      settings: { ...settingsBase, safeMode: true },
    });
    assert.equal(captured[1].safe, true);
    assert.match(captured[1].messages[0].content, /SAFE MODE/i);
  } finally {
    globalThis.fetch = prevFetch;
    cleanup();
  }
});
