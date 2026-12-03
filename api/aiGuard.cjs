const MAX_MESSAGE_CHARS = 12000;
const MAX_MESSAGES = 12;
const MAX_TOTAL_CHARS = 24000;
const MAX_REQUEST_BYTES = 131072;
const ALLOWED_ROLES = new Set(['system', 'user', 'assistant']);

function isSameOrigin(origin, host) {
  if (!origin) return true;
  const primaryHost = String(host || '').split(',')[0].trim().toLowerCase();
  if (!primaryHost) return false;
  try {
    return new URL(origin).host.toLowerCase() === primaryHost;
  } catch {
    return false;
  }
}

function validateAiPayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'invalid request body' };
  }
  let serializedBytes = 0;
  try {
    serializedBytes = Buffer.byteLength(JSON.stringify(body), 'utf8');
  } catch {
    return { ok: false, error: 'invalid request payload' };
  }
  if (serializedBytes > MAX_REQUEST_BYTES) {
    return { ok: false, error: 'request payload too large' };
  }
  if (body.model !== undefined && (typeof body.model !== 'string' || body.model.length > 120)) {
    return { ok: false, error: 'invalid model identifier' };
  }
  const messages = body.messages;
  if (!Array.isArray(messages) || messages.length === 0) return { ok: false, error: 'messages required' };
  if (messages.length > MAX_MESSAGES) return { ok: false, error: 'too many messages' };
  let total = 0;
  for (const message of messages) {
    if (
      !message ||
      typeof message.content !== 'string' ||
      message.content.length === 0 ||
      message.content.length > MAX_MESSAGE_CHARS
    ) {
      return { ok: false, error: 'message too long or invalid' };
    }
    if (message.role !== undefined && (typeof message.role !== 'string' || !ALLOWED_ROLES.has(message.role))) {
      return { ok: false, error: 'invalid message role' };
    }
    total += message.content.length;
    if (total > MAX_TOTAL_CHARS) return { ok: false, error: 'total message content too long' };
  }
  return { ok: true };
}

function takeRateLimitToken(state, key, limit, windowMs, now = Date.now(), maxEntries = 2000) {
  const current = state.get(key);
  if (!current || current.startedAt + windowMs <= now) {
    if (!current && state.size >= maxEntries) {
      for (const [entryKey, entryVal] of state.entries()) {
        if (entryVal.startedAt + windowMs <= now) {
          state.delete(entryKey);
        }
      }
      if (state.size >= maxEntries) {
        const oldestKey = state.keys().next().value;
        if (oldestKey !== undefined) state.delete(oldestKey);
      }
    }
    state.set(key, { startedAt: now, count: 1 });
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
}

module.exports = { MAX_MESSAGE_CHARS, MAX_MESSAGES, MAX_TOTAL_CHARS, MAX_REQUEST_BYTES, isSameOrigin, validateAiPayload, takeRateLimitToken };
