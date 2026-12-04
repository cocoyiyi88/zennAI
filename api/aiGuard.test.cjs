const test = require('node:test');
const assert = require('node:assert/strict');
const {
  isSameOrigin,
  validateAiPayload,
  validateImagePayload,
  validateCatalogGeneratePayload,
  takeRateLimitToken,
} = require('./aiGuard.cjs');

test('same-origin policy allows same host and rejects foreign or malformed origins', () => {
  assert.equal(isSameOrigin('https://app.example', 'app.example'), true);
  assert.equal(isSameOrigin('https://app.example', 'app.example, proxy.internal'), true);
  assert.equal(isSameOrigin('https://attacker.example', 'app.example'), false);
  assert.equal(isSameOrigin('not a url', 'app.example'), false);
  assert.equal(isSameOrigin('', 'app.example'), true);
});

test('AI payload enforces shape, role, model, per-message, count, and aggregate limits', () => {
  assert.equal(validateAiPayload({ messages: [{ content: 'ok' }] }).ok, true);
  assert.equal(validateAiPayload({ model: 'gemini-3.1-flash-lite', messages: [{ role: 'user', content: 'ok' }] }).ok, true);
  assert.equal(validateAiPayload({ model: { bad: 1 }, messages: [{ content: 'ok' }] }).ok, false);
  assert.equal(validateAiPayload({ messages: [{ content: '' }] }).ok, false);
  assert.equal(validateAiPayload({ messages: [{ role: 'developer', content: 'ok' }] }).ok, false);
  assert.equal(validateAiPayload({ messages: [{ content: 'x'.repeat(12001) }] }).ok, false);
  assert.equal(validateAiPayload({ messages: Array.from({ length: 13 }, () => ({ content: 'x' })) }).ok, false);
  assert.equal(validateAiPayload({ messages: [{ content: 'x'.repeat(12000) }, { content: 'x'.repeat(12000) }, { content: 'x' }] }).ok, false);
  assert.equal(validateAiPayload({ messages: [{ content: 'ok', metadata: 'x'.repeat(132000) }] }).ok, false);
});

test('rate limiter blocks above limit and evicts expired entries when bounded', () => {
  const state = new Map();
  assert.equal(takeRateLimitToken(state, 'user', 2, 60000, 1000), true);
  assert.equal(takeRateLimitToken(state, 'user', 2, 60000, 1001), true);
  assert.equal(takeRateLimitToken(state, 'user', 2, 60000, 1002), false);
  assert.equal(takeRateLimitToken(state, 'user', 2, 60000, 61001), true);

  const bounded = new Map();
  takeRateLimitToken(bounded, 'old-ip', 5, 1000, 10, 2);
  takeRateLimitToken(bounded, 'ip-2', 5, 1000, 2000, 2);
  takeRateLimitToken(bounded, 'ip-3', 5, 1000, 2001, 2);
  assert.equal(bounded.has('old-ip'), false);
  assert.equal(bounded.size <= 2, true);
});

test('AI handler rejects foreign origins, unsafe requests without token, and excessive bursts', async () => {
  const { default: handler } = await import('./ai.js');
  const invoke = async (req) => {
    const result = { headers: {}, code: 200, body: undefined, ended: false };
    const res = {
      setHeader(name, value) { result.headers[name] = value; return this; },
      status(code) { result.code = code; return this; },
      json(body) { result.body = body; return this; },
      end() { result.ended = true; return this; },
    };
    await handler(req, res);
    return result;
  };

  const foreign = await invoke({
    method: 'POST', headers: { origin: 'https://evil.example', host: 'app.example' },
    body: { messages: [{ content: 'hello' }] },
  });
  assert.equal(foreign.code, 403);

  const unsafe = await invoke({
    method: 'POST', headers: { origin: 'https://app.example', host: 'app.example', 'x-real-ip': 'test-adult-guard' },
    body: { safe: false, messages: [{ content: 'hello' }] },
  });
  assert.equal(unsafe.code, 403);

  let hit429 = false;
  for (let i = 0; i < 21; i += 1) {
    const r = await invoke({
      method: 'POST',
      headers: { origin: 'https://app.example', host: 'app.example', 'x-real-ip': 'burst-test-ip' },
      body: { safe: false, messages: [{ content: 'hello' }] },
    });
    if (r.code === 429) hit429 = true;
  }
  assert.equal(hit429, true);
});

test('image payload enforces prompt limits and allowed kinds', () => {
  assert.equal(validateImagePayload(null).ok, false);
  assert.equal(validateImagePayload([]).ok, false);
  assert.equal(validateImagePayload({ prompt: '   ' }).ok, false);
  assert.equal(validateImagePayload({ prompt: 'x'.repeat(801) }).ok, false);
  assert.equal(validateImagePayload({ prompt: 'Valid cover art', kind: 'banner' }).ok, false);
  assert.equal(validateImagePayload({ prompt: 'Rainy night rooftop noir' }).ok, true);
  assert.equal(validateImagePayload({ prompt: 'Fantasy silver mage', kind: 'cover' }).ok, true);
  assert.equal(validateImagePayload({ prompt: 'Dimly lit express train cabin', kind: 'scene' }).ok, true);
});

test('image handler enforces origin, payload validation, adult guard, and rate limits', async () => {
  const { default: handler } = await import('./image.js');
  const invoke = async (req) => {
    const result = { headers: {}, code: 200, body: undefined, ended: false };
    const res = {
      setHeader(name, value) { result.headers[name] = value; return this; },
      status(code) { result.code = code; return this; },
      json(body) { result.body = body; return this; },
      end() { result.ended = true; return this; },
    };
    await handler(req, res);
    return result;
  };

  const foreign = await invoke({
    method: 'POST',
    headers: { origin: 'https://evil.example', host: 'app.example' },
    body: { prompt: 'Moonlit balcony' },
  });
  assert.equal(foreign.code, 403);

  const preflight = await invoke({
    method: 'OPTIONS',
    headers: { origin: 'https://app.example', host: 'app.example' },
  });
  assert.equal(preflight.code, 204);

  const badMethod = await invoke({
    method: 'GET',
    headers: { origin: 'https://app.example', host: 'app.example' },
  });
  assert.equal(badMethod.code, 405);

  assert.equal(validateImagePayload({ prompt: 'Moonlit balcony', artStyle: 'manhwa' }).ok, true);
  assert.equal(validateImagePayload({ prompt: 'Moonlit balcony', artStyle: 'realistic' }).ok, true);
  assert.equal(validateImagePayload({ prompt: 'Moonlit balcony', artStyle: 'claymation' }).ok, false);
  const badPayload = await invoke({
    method: 'POST',
    headers: { origin: 'https://app.example', host: 'app.example' },
    body: { prompt: '', kind: 'banner' },
  });
  assert.equal(badPayload.code, 400);

  const unsafe = await invoke({
    method: 'POST',
    headers: { origin: 'https://app.example', host: 'app.example', 'x-real-ip': 'image-adult-guard' },
    body: { prompt: 'Intense romance cover', safe: false },
  });
  assert.equal(unsafe.code, 403);

  const prevAcct = process.env.CLOUDFLARE_ACCOUNT_ID;
  const prevTok = process.env.CLOUDFLARE_API_TOKEN;
  const prevToks = process.env.CLOUDFLARE_API_TOKENS;
  const prevFallbackTok = process.env.CLOUDFLARE_API_TOKEN_FALLBACK;
  delete process.env.CLOUDFLARE_ACCOUNT_ID;
  delete process.env.CLOUDFLARE_API_TOKEN;
  delete process.env.CLOUDFLARE_API_TOKENS;
  delete process.env.CLOUDFLARE_API_TOKEN_FALLBACK;
  try {
    let hit429 = false;
    let saw500 = false;
    for (let i = 0; i < 12; i += 1) {
      const r = await invoke({
        method: 'POST',
        headers: { origin: 'https://app.example', host: 'app.example', 'x-real-ip': 'image-burst-ip' },
        body: { prompt: 'Midnight rooftop noir anime cover', kind: 'cover', safe: true },
      });
      if (r.code === 500) saw500 = true;
      if (r.code === 429) hit429 = true;
    }
    assert.equal(saw500, true);
    assert.equal(hit429, true);
  } finally {
    if (prevAcct !== undefined) process.env.CLOUDFLARE_ACCOUNT_ID = prevAcct;
    if (prevTok !== undefined) process.env.CLOUDFLARE_API_TOKEN = prevTok;
    if (prevToks !== undefined) process.env.CLOUDFLARE_API_TOKENS = prevToks;
    if (prevFallbackTok !== undefined) process.env.CLOUDFLARE_API_TOKEN_FALLBACK = prevFallbackTok;
  }

  const { resolveCloudflareCredentials } = await import('./cfImage.cjs');
  const resolved = resolveCloudflareCredentials({
    CLOUDFLARE_ACCOUNT_ID: 'acct-1',
    CLOUDFLARE_API_TOKEN: 'tok-primary',
    CLOUDFLARE_API_TOKEN_FALLBACK: 'tok-fallback, tok-primary',
  });
  assert.deepEqual(resolved, [
    { accountId: 'acct-1', apiToken: 'tok-primary' },
    { accountId: 'acct-1', apiToken: 'tok-fallback' },
  ]);
});

test('catalog generate payload validates count bounds, modes, categories, and existingTitles type', () => {
  assert.equal(validateCatalogGeneratePayload(undefined).ok, true);
  assert.equal(validateCatalogGeneratePayload({ count: 1, existingTitles: ['Story A'] }).ok, true);
  assert.equal(validateCatalogGeneratePayload({ count: 2, mode: 'preview', category: 'bl' }).ok, true);
  assert.equal(validateCatalogGeneratePayload({ count: 1, mode: 'preview', category: 'gl' }).ok, true);
  assert.equal(
    validateCatalogGeneratePayload({ mode: 'regenerate-cover', category: 'gl', title: 'Moonlit Rivals' }).ok,
    true,
  );
  assert.equal(validateCatalogGeneratePayload({ mode: 'regenerate-cover', title: '' }).ok, false);
  assert.equal(validateCatalogGeneratePayload({ count: 2, mode: 'preview', category: 'bl', artStyles: ['manhwa', 'realistic'] }).ok, true);
  assert.equal(validateCatalogGeneratePayload({ artStyles: ['voxel'] }).ok, false);
  assert.equal(validateCatalogGeneratePayload({ mode: 'bad-mode' }).ok, false);
  assert.equal(validateCatalogGeneratePayload({ category: 'unknown' }).ok, false);
  assert.equal(validateCatalogGeneratePayload({ count: 5 }).ok, false);
  assert.equal(validateCatalogGeneratePayload({ existingTitles: 'Story A' }).ok, false);
  assert.equal(validateCatalogGeneratePayload([]).ok, false);
});

test('catalog handler enforces public GET fallback, cron secret, admin guard, and rate limits', async () => {
  const { default: handler } = await import('./catalog.js');
  const invoke = async (req) => {
    const result = { headers: {}, code: 200, body: undefined, ended: false };
    const res = {
      setHeader(name, value) { result.headers[name] = value; return this; },
      status(code) { result.code = code; return this; },
      json(body) { result.body = body; return this; },
      end() { result.ended = true; return this; },
    };
    await handler(req, res);
    return result;
  };

  const publicFeed = await invoke({
    method: 'GET',
    headers: { host: 'app.example' },
    query: {},
  });
  assert.equal(publicFeed.code, 200);
  assert.equal(Array.isArray(publicFeed.body.stories), true);

  const prevCronSecret = process.env.CRON_SECRET;
  const prevServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.CRON_SECRET;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  try {
    const cronSkipped = await invoke({
      method: 'GET',
      headers: { host: 'app.example' },
      query: { cron: '1' },
    });
    assert.equal(cronSkipped.code, 200);
    assert.equal(cronSkipped.body.skipped, true);

    process.env.CRON_SECRET = 'secret-cron-token';
    const cronDenied = await invoke({
      method: 'GET',
      headers: { host: 'app.example', authorization: 'Bearer wrong' },
      query: { cron: '1' },
    });
    assert.equal(cronDenied.code, 401);
  } finally {
    if (prevCronSecret !== undefined) process.env.CRON_SECRET = prevCronSecret;
    else delete process.env.CRON_SECRET;
    if (prevServiceKey !== undefined) process.env.SUPABASE_SERVICE_ROLE_KEY = prevServiceKey;
    else delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  }

  const foreignPost = await invoke({
    method: 'POST',
    headers: { origin: 'https://evil.example', host: 'app.example' },
    body: { count: 2 },
  });
  assert.equal(foreignPost.code, 403);

  const badCount = await invoke({
    method: 'POST',
    headers: { origin: 'https://app.example', host: 'app.example' },
    body: { count: 9 },
  });
  assert.equal(badCount.code, 400);

  let hit429 = false;
  let saw403 = false;
  for (let i = 0; i < 8; i += 1) {
    const r = await invoke({
      method: 'POST',
      headers: { origin: 'https://app.example', host: 'app.example', 'x-real-ip': 'catalog-burst-ip' },
      body: { count: 2 },
    });
    if (r.code === 403) saw403 = true;
    if (r.code === 429) hit429 = true;
  }
  assert.equal(saw403, true);
  assert.equal(hit429, true);
});

test('AI handler fails over immediately to OpenRouter when Gemini safety blocks prompt', async () => {
  const { default: handler } = await import('./ai.js');
  const prevGeminiKeys = process.env.GEMINI_API_KEYS;
  const prevGeminiKey = process.env.GEMINI_API_KEY;
  const prevOpenRouterKey = process.env.OPENROUTER_API_KEY;
  const prevFetch = globalThis.fetch;

  process.env.GEMINI_API_KEYS = 'k1,k2,k3,k4,k5';
  delete process.env.GEMINI_API_KEY;
  process.env.OPENROUTER_API_KEY = 'or-test-key';

  let geminiCalls = 0;
  let openRouterCalls = 0;
  globalThis.fetch = async (url) => {
    const target = String(url);
    if (target.includes('generativelanguage.googleapis.com')) {
      geminiCalls += 1;
      return new Response(
        JSON.stringify({ candidates: [{ finishReason: 'SAFETY', content: { parts: [] } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    if (target.includes('openrouter.ai')) {
      openRouterCalls += 1;
      return new Response(
        JSON.stringify({ choices: [{ message: { content: '{"narration":"ok"}' } }] }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      );
    }
    throw new Error(`Unexpected fetch: ${target}`);
  };

  try {
    const result = { headers: {}, code: 200, body: undefined, ended: false };
    const res = {
      setHeader(name, value) { result.headers[name] = value; return this; },
      status(code) { result.code = code; return this; },
      json(body) { result.body = body; return this; },
      end() { result.ended = true; return this; },
    };
    await handler(
      {
        method: 'POST',
        headers: { origin: 'https://app.example', host: 'app.example', 'x-real-ip': 'safety-failover-ip' },
        body: { safe: true, messages: [{ role: 'user', content: 'test turn' }] },
      },
      res,
    );
    assert.equal(result.code, 200);
    assert.equal(result.body.content, '{"narration":"ok"}');
    assert.equal(geminiCalls <= 3, true, `expected Wave 2 skip, saw ${geminiCalls} Gemini calls`);
    assert.equal(openRouterCalls >= 1, true);
  } finally {
    globalThis.fetch = prevFetch;
    if (prevGeminiKeys !== undefined) process.env.GEMINI_API_KEYS = prevGeminiKeys;
    else delete process.env.GEMINI_API_KEYS;
    if (prevGeminiKey !== undefined) process.env.GEMINI_API_KEY = prevGeminiKey;
    else delete process.env.GEMINI_API_KEY;
    if (prevOpenRouterKey !== undefined) process.env.OPENROUTER_API_KEY = prevOpenRouterKey;
    else delete process.env.OPENROUTER_API_KEY;
  }
});

test('AI handler prioritizes requested OpenRouter uncensored model and retries without response_format if unsupported', async () => {
  const { default: handler } = await import('./ai.js');
  const prevOpenRouterKey = process.env.OPENROUTER_API_KEY;
  const prevFetch = globalThis.fetch;

  process.env.OPENROUTER_API_KEY = 'or-uncensored-test-key';
  const requestedModels = [];
  const sentHasResponseFormat = [];

  globalThis.fetch = async (url, init) => {
    const target = String(url);
    if (!target.includes('openrouter.ai')) {
      throw new Error(`Expected OpenRouter only, got ${target}`);
    }
    const body = JSON.parse(init.body);
    requestedModels.push(body.model);
    sentHasResponseFormat.push(Boolean(body.response_format));
    if (body.response_format) {
      return new Response(
        JSON.stringify({ error: { message: 'response_format json_object is not supported for this model' } }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response(
      JSON.stringify({ choices: [{ message: { content: '{"narration":"uncensored reply"}' } }] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  try {
    const result = { headers: {}, code: 200, body: undefined, ended: false };
    const res = {
      setHeader(name, value) { result.headers[name] = value; return this; },
      status(code) { result.code = code; return this; },
      json(body) { result.body = body; return this; },
      end() { result.ended = true; return this; },
    };
    await handler(
      {
        method: 'POST',
        headers: { origin: 'https://app.example', host: 'app.example', 'x-real-ip': 'or-uncensored-ip' },
        body: {
          safe: true,
          model: 'cognitivecomputations/dolphin-mistral-24b-venice-edition',
          messages: [{ role: 'user', content: 'hello' }],
        },
      },
      res,
    );
    assert.equal(result.code, 200);
    assert.equal(result.body.model, 'cognitivecomputations/dolphin-mistral-24b-venice-edition');
    assert.equal(result.body.content, '{"narration":"uncensored reply"}');
    assert.deepEqual(requestedModels, [
      'cognitivecomputations/dolphin-mistral-24b-venice-edition',
      'cognitivecomputations/dolphin-mistral-24b-venice-edition',
    ]);
    assert.deepEqual(sentHasResponseFormat, [true, false]);
  } finally {
    globalThis.fetch = prevFetch;
    if (prevOpenRouterKey !== undefined) process.env.OPENROUTER_API_KEY = prevOpenRouterKey;
    else delete process.env.OPENROUTER_API_KEY;
  }
});

test('AI handler retries OpenRouter cleanly when optional penalty/top_p params return 400', async () => {
  const { default: handler } = await import('./ai.js');
  const prevOpenRouterKey = process.env.OPENROUTER_API_KEY;
  const prevFetch = globalThis.fetch;

  process.env.OPENROUTER_API_KEY = 'or-sampling-fallback-key';
  const attemptPayloads = [];

  globalThis.fetch = async (_url, init) => {
    const body = JSON.parse(init.body);
    attemptPayloads.push(body);
    if (body.presence_penalty !== undefined || body.frequency_penalty !== undefined) {
      return new Response(
        JSON.stringify({ error: { message: 'Unsupported parameter: presence_penalty or frequency_penalty' } }),
        { status: 400, headers: { 'Content-Type': 'application/json' } },
      );
    }
    return new Response(
      JSON.stringify({ choices: [{ message: { content: '{"narration":"banter reply"}' } }] }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    );
  };

  try {
    const result = { headers: {}, code: 200, body: undefined, ended: false };
    const res = {
      setHeader(name, value) { result.headers[name] = value; return this; },
      status(code) { result.code = code; return this; },
      json(body) { result.body = body; return this; },
      end() { result.ended = true; return this; },
    };
    await handler(
      {
        method: 'POST',
        headers: { origin: 'https://app.example', host: 'app.example', 'x-real-ip': 'or-sampling-ip' },
        body: {
          safe: true,
          model: 'gryphe/mythomax-l2-13b',
          messages: [{ role: 'user', content: 'challenge me' }],
        },
      },
      res,
    );
    assert.equal(result.code, 200);
    assert.equal(result.body.content, '{"narration":"banter reply"}');
    assert.equal(attemptPayloads.length, 2);
    assert.equal(attemptPayloads[0].presence_penalty, 0.35);
    assert.equal(attemptPayloads[1].presence_penalty, undefined);
    assert.equal(Boolean(attemptPayloads[1].response_format), true);
  } finally {
    globalThis.fetch = prevFetch;
    if (prevOpenRouterKey !== undefined) process.env.OPENROUTER_API_KEY = prevOpenRouterKey;
    else delete process.env.OPENROUTER_API_KEY;
  }
});
