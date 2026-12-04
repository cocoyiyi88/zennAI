const MAX_MESSAGE_CHARS = 12000;
const MAX_MESSAGES = 12;
const MAX_TOTAL_CHARS = 24000;
const MAX_REQUEST_BYTES = 131072;
const MAX_IMAGE_PROMPT_CHARS = 800;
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

function getClientIp(req) {
  const headers = (req && req.headers) || {};
  const vercelFwdFor = String(headers['x-vercel-forwarded-for'] || '').split(',')[0].trim();
  const forwardedFor = String(headers['x-forwarded-for'] || '').split(',')[0].trim();
  return String(
    vercelFwdFor || headers['x-real-ip'] || forwardedFor || req?.socket?.remoteAddress || 'unknown',
  ).slice(0, 80);
}

async function verifyAdultAccessToken(req, createClient, supabaseUrl, supabaseAnonKey) {
  const authorization = String(req?.headers?.authorization || '');
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token || !supabaseUrl || !supabaseAnonKey) {
    return { ok: false, status: 403, error: 'sign in and confirm 21+ access first' };
  }
  try {
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data: authData, error: authError } = await supabase.auth.getUser(token);
    if (authError || !authData?.user) {
      return { ok: false, status: 403, error: 'valid sign-in required' };
    }
    const { data: profile, error: profileError } = await supabase
      .from('profiles')
      .select('age_verified_at')
      .eq('id', authData.user.id)
      .maybeSingle();
    if (profileError || !profile?.age_verified_at) {
      return { ok: false, status: 403, error: 'confirm 21+ access in Profile first' };
    }
    return { ok: true };
  } catch {
    return { ok: false, status: 503, error: 'adult access check unavailable' };
  }
}

async function verifyCatalogAdminToken(req, createClient, supabaseUrl, supabaseAnonKey) {
  const authorization = String(req?.headers?.authorization || '');
  const token = authorization.match(/^Bearer\s+(.+)$/i)?.[1];
  if (!token || !supabaseUrl || !supabaseAnonKey) {
    return { ok: false, status: 403, error: 'catalog admin sign-in required' };
  }
  try {
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { headers: { Authorization: `Bearer ${token}` } },
    });
    const { data, error } = await supabase.rpc('is_catalog_admin');
    if (!error && data === true) {
      return { ok: true };
    }
    if (error) {
      const { data: rows, error: tableErr } = await supabase.from('app_admins').select('email').limit(1);
      if (!tableErr && Array.isArray(rows) && rows.length > 0) {
        return { ok: true };
      }
    }
    return { ok: false, status: 403, error: 'catalog admin access required' };
  } catch {
    return { ok: false, status: 503, error: 'catalog admin check unavailable' };
  }
}

const VALID_ART_STYLES = new Set(['anime', 'manhwa', 'donghua', 'manhua', 'manga', 'realistic']);

function validateCatalogGeneratePayload(body) {
  if (body !== undefined && body !== null && (typeof body !== 'object' || Array.isArray(body))) {
    return { ok: false, error: 'invalid request body' };
  }
  const mode = body?.mode;
  if (mode !== undefined && mode !== 'preview' && mode !== 'regenerate-cover' && mode !== 'generate') {
    return { ok: false, error: 'invalid catalog generation mode' };
  }
  const category = body?.category;
  if (category !== undefined && !['female', 'male', 'bl', 'gl', 'all'].includes(String(category))) {
    return { ok: false, error: 'invalid story category' };
  }
  if (body?.artStyle !== undefined && !VALID_ART_STYLES.has(String(body.artStyle))) {
    return { ok: false, error: 'invalid art style' };
  }
  if (body?.artStyles !== undefined) {
    if (
      !Array.isArray(body.artStyles) ||
      body.artStyles.length === 0 ||
      body.artStyles.length > 6 ||
      body.artStyles.some((s) => !VALID_ART_STYLES.has(String(s)))
    ) {
      return { ok: false, error: 'invalid artStyles checklist' };
    }
  }
  if (mode === 'regenerate-cover') {
    const title = typeof body?.title === 'string' ? body.title.trim() : '';
    const imagePrompt = typeof body?.imagePrompt === 'string' ? body.imagePrompt.trim() : '';
    if ((!title && !imagePrompt) || title.length > 120 || imagePrompt.length > 500) {
      return { ok: false, error: 'title or imagePrompt required (within length bounds)' };
    }
    return { ok: true };
  }
  const count = body?.count === undefined ? 2 : Number(body.count);
  if (!Number.isInteger(count) || count < 1 || count > 2) {
    return { ok: false, error: 'count must be 1 or 2' };
  }
  if (body?.existingTitles !== undefined && !Array.isArray(body.existingTitles)) {
    return { ok: false, error: 'existingTitles must be an array' };
  }
  return { ok: true };
}

function validateImagePayload(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return { ok: false, error: 'invalid request body' };
  }
  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
  if (!prompt || prompt.length > MAX_IMAGE_PROMPT_CHARS) {
    return { ok: false, error: 'image prompt required and must be <= 800 chars' };
  }
  if (body.kind !== undefined && body.kind !== 'cover' && body.kind !== 'scene') {
    return { ok: false, error: 'invalid image kind' };
  }
  if (body.artStyle !== undefined && !VALID_ART_STYLES.has(String(body.artStyle))) {
    return { ok: false, error: 'invalid image art style' };
  }
  return { ok: true };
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

module.exports = {
  MAX_MESSAGE_CHARS,
  MAX_MESSAGES,
  MAX_TOTAL_CHARS,
  MAX_REQUEST_BYTES,
  MAX_IMAGE_PROMPT_CHARS,
  isSameOrigin,
  getClientIp,
  verifyAdultAccessToken,
  verifyCatalogAdminToken,
  validateAiPayload,
  validateImagePayload,
  validateCatalogGeneratePayload,
  takeRateLimitToken,
};
