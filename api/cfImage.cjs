const CF_MODEL_PRIMARY = '@cf/black-forest-labs/flux-2-klein-4b';
const CF_MODEL_FALLBACK = '@cf/black-forest-labs/flux-1-schnell';
const VALID_ART_STYLES = ['anime', 'manhwa', 'donghua', 'manhua', 'manga', 'realistic'];
const ART_STYLE_LABELS = {
  anime: 'Anime',
  manhwa: 'Manhwa',
  donghua: 'Donghua',
  manhua: 'Manhua',
  manga: 'Manga',
  realistic: 'Realistic',
};
const ART_STYLE_DESCRIPTORS = {
  anime: {
    cover: 'Japanese anime key visual cel-shaded illustration, crisp clean lineart, vertical book cover portrait, atmospheric lighting',
    scene: 'Japanese anime cel-shaded story scene illustration, atmospheric dramatic lighting, rich background',
  },
  manhwa: {
    cover: 'Korean webtoon manhwa full-color illustration, glossy sharp shading, expressive detailed eyes, crisp digital lineart, vertical book cover portrait',
    scene: 'Korean webtoon manhwa full-color scene illustration, crisp glossy shading, dramatic romantic lighting, rich background',
  },
  donghua: {
    cover: 'Chinese donghua 2.5D animated fantasy illustration, flowing silk textures, glowing ethereal lighting, refined sculptural features, vertical book cover portrait',
    scene: 'Chinese donghua 2.5D animated scene illustration, luminous ethereal lighting, ornate atmospheric backdrop',
  },
  manhua: {
    cover: 'Chinese manhua full-color painterly comic illustration, vibrant ink washes, flowing hair, intricate costume detail, vertical book cover portrait',
    scene: 'Chinese manhua full-color painterly comic scene, dynamic dramatic lighting, detailed background',
  },
  manga: {
    cover: 'Japanese manga monochrome black-and-white ink illustration, expressive crisp pen linework, dramatic screentone shading, high-contrast vertical book cover portrait',
    scene: 'Japanese manga monochrome black-and-white ink illustration, screentone shading, crisp pen lineart scene',
  },
  realistic: {
    cover: 'photorealistic cinematic live-action portrait photography, natural realistic skin texture, shallow depth of field, moody film lighting, vertical book cover',
    scene: 'photorealistic live-action cinematic still frame, realistic lighting and skin texture, natural film grain atmosphere',
  },
};

function normalizeArtStyle(raw) {
  const key = String(raw || '').trim().toLowerCase();
  return VALID_ART_STYLES.includes(key) ? key : 'anime';
}

function buildStyledPrompt(rawPrompt, kind, safeMode, artStyle = 'anime') {
  const clean = String(rawPrompt || '').trim().slice(0, 740);
  const styleKey = normalizeArtStyle(artStyle);
  const framing = ART_STYLE_DESCRIPTORS[styleKey][kind === 'scene' ? 'scene' : 'cover'];
  const safety = safeMode
    ? 'safe for work, tasteful outfit, no nudity or explicit content'
    : 'intense romantic drama mood, moody chiaroscuro lighting';
  return `${clean}, ${framing}, ${safety}`.slice(0, 1100);
}

async function callFlux2Klein(accountId, apiToken, prompt, width, height) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('cloudflare timeout')), 24000);
  try {
    const fd = new FormData();
    fd.append('prompt', prompt);
    fd.append('width', String(width));
    fd.append('height', String(height));
    fd.append('steps', '4');

    const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${CF_MODEL_PRIMARY}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiToken}` },
      body: fd,
      signal: controller.signal,
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error(`cloudflare ${res.status}: non-json response`);
    }
    if (!res.ok || !json?.success || !json?.result?.image) {
      const msg = json?.errors?.[0]?.message || `cloudflare HTTP ${res.status}`;
      throw new Error(msg);
    }
    return `data:image/jpeg;base64,${json.result.image}`;
  } finally {
    clearTimeout(timer);
  }
}

async function callFlux1Schnell(accountId, apiToken, prompt) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error('cloudflare fallback timeout')), 24000);
  try {
    const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${CF_MODEL_FALLBACK}`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ prompt, steps: 4 }),
      signal: controller.signal,
    });
    const text = await res.text();
    let json = null;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error(`cloudflare fallback ${res.status}: non-json response`);
    }
    if (!res.ok || !json?.success || !json?.result?.image) {
      const msg = json?.errors?.[0]?.message || `cloudflare fallback HTTP ${res.status}`;
      throw new Error(msg);
    }
    return `data:image/jpeg;base64,${json.result.image}`;
  } finally {
    clearTimeout(timer);
  }
}

function resolveCloudflareCredentials(env = process.env) {
  const safeEnv = env || {};
  const primaryAccountId = String(safeEnv.CLOUDFLARE_ACCOUNT_ID || '').trim();
  const fallbackAccountId = String(safeEnv.CLOUDFLARE_ACCOUNT_ID_FALLBACK || primaryAccountId).trim();
  const primaryTokens = [safeEnv.CLOUDFLARE_API_TOKEN || '', safeEnv.CLOUDFLARE_API_TOKENS || '']
    .join(',')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);
  const fallbackTokens = String(safeEnv.CLOUDFLARE_API_TOKEN_FALLBACK || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

  const pairs = [];
  const seen = new Set();
  const pushPair = (acct, tok) => {
    if (!acct || !tok) return;
    const key = `${acct}:${tok}`;
    if (seen.has(key)) return;
    seen.add(key);
    pairs.push({ accountId: acct, apiToken: tok });
  };

  for (const tok of primaryTokens) pushPair(primaryAccountId, tok);
  for (const tok of fallbackTokens) pushPair(fallbackAccountId, tok);
  return pairs;
}

async function generateCloudflareImage({
  accountId,
  apiToken,
  credentials,
  prompt,
  kind = 'cover',
  safeMode = true,
  artStyle = 'anime',
}) {
  const creds =
    Array.isArray(credentials) && credentials.length > 0
      ? credentials
      : accountId && apiToken
        ? [{ accountId, apiToken }]
        : resolveCloudflareCredentials(process.env);
  if (creds.length === 0) {
    throw new Error('cloudflare image service not configured');
  }

  const styledPrompt = buildStyledPrompt(prompt, kind, safeMode, artStyle);
  const width = kind === 'scene' ? 768 : 512;
  const height = kind === 'scene' ? 512 : 768;
  let lastErr = null;

  for (const cred of creds) {
    try {
      const imageDataUrl = await callFlux2Klein(cred.accountId, cred.apiToken, styledPrompt, width, height);
      return { imageDataUrl, modelUsed: CF_MODEL_PRIMARY };
    } catch (primaryErr) {
      lastErr = primaryErr;
      try {
        const imageDataUrl = await callFlux1Schnell(cred.accountId, cred.apiToken, styledPrompt);
        return { imageDataUrl, modelUsed: CF_MODEL_FALLBACK };
      } catch (fallbackErr) {
        lastErr = fallbackErr;
      }
    }
  }

  const msg = lastErr instanceof Error ? lastErr.message : String(lastErr || 'cloudflare error');
  throw new Error(msg.slice(0, 180));
}

module.exports = {
  CF_MODEL_PRIMARY,
  CF_MODEL_FALLBACK,
  VALID_ART_STYLES,
  ART_STYLE_LABELS,
  normalizeArtStyle,
  buildStyledPrompt,
  resolveCloudflareCredentials,
  generateCloudflareImage,
};
