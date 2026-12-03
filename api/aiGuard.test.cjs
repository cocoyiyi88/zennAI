const test = require('node:test');
const assert = require('node:assert/strict');
const { isSameOrigin, validateAiPayload, takeRateLimitToken } = require('./aiGuard.cjs');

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
