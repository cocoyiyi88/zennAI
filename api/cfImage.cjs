const CF_MODEL_PRIMARY = '@cf/black-forest-labs/flux-2-klein-4b';
const CF_MODEL_FALLBACK = '@cf/black-forest-labs/flux-1-schnell';

function buildStyledPrompt(rawPrompt, kind, safeMode) {
  const clean = String(rawPrompt || '').trim().slice(0, 780);
  const framing =
    kind === 'scene'
      ? 'anime webtoon story scene illustration, atmospheric dramatic lighting, rich background'
      : 'anime webtoon character book cover portrait, crisp clean lineart, vertical composition, atmospheric moody lighting';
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

async function generateCloudflareImage({ accountId, apiToken, prompt, kind = 'cover', safeMode = true }) {
  const styledPrompt = buildStyledPrompt(prompt, kind, safeMode);
  const width = kind === 'scene' ? 768 : 512;
  const height = kind === 'scene' ? 512 : 768;

  try {
    const imageDataUrl = await callFlux2Klein(accountId, apiToken, styledPrompt, width, height);
    return { imageDataUrl, modelUsed: CF_MODEL_PRIMARY };
  } catch (primaryErr) {
    try {
      const imageDataUrl = await callFlux1Schnell(accountId, apiToken, styledPrompt);
      return { imageDataUrl, modelUsed: CF_MODEL_FALLBACK };
    } catch (fallbackErr) {
      const msg =
        (fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr)) ||
        (primaryErr instanceof Error ? primaryErr.message : String(primaryErr));
      throw new Error(msg.slice(0, 180));
    }
  }
}

module.exports = {
  CF_MODEL_PRIMARY,
  CF_MODEL_FALLBACK,
  buildStyledPrompt,
  generateCloudflareImage,
};
