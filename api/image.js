// Vercel Serverless Function — Cloudflare Workers AI image generator (@cf/black-forest-labs/flux-2-klein-4b + flux-1-schnell fallback)
// Env vars CLOUDFLARE_ACCOUNT_ID & CLOUDFLARE_API_TOKEN disimpan aman di server Vercel, tidak pernah terekspos ke browser
import { createClient } from "@supabase/supabase-js";
import aiGuard from "./aiGuard.cjs";

const {
  isSameOrigin,
  getClientIp,
  verifyAdultAccessToken,
  validateImagePayload,
  takeRateLimitToken,
} = aiGuard;

const CF_MODEL_PRIMARY = "@cf/black-forest-labs/flux-2-klein-4b";
const CF_MODEL_FALLBACK = "@cf/black-forest-labs/flux-1-schnell";
const IMAGE_RATE_LIMIT = 10;
const IMAGE_RATE_WINDOW_MS = 60_000;
const rateLimitByIp = new Map();

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
const SUPABASE_ANON_KEY = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();

function buildStyledPrompt(rawPrompt, kind, safeMode) {
  const clean = String(rawPrompt || "").trim().slice(0, 780);
  const framing =
    kind === "scene"
      ? "anime webtoon story scene illustration, atmospheric dramatic lighting, rich background"
      : "anime webtoon character book cover portrait, crisp clean lineart, vertical composition, atmospheric moody lighting";
  const safety = safeMode
    ? "safe for work, tasteful outfit, no nudity or explicit content"
    : "intense romantic drama mood, moody chiaroscuro lighting";
  return `${clean}, ${framing}, ${safety}`.slice(0, 1100);
}

async function callFlux2Klein(accountId, apiToken, prompt, width, height) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(new Error("cloudflare timeout")), 24000);
  try {
    const fd = new FormData();
    fd.append("prompt", prompt);
    fd.append("width", String(width));
    fd.append("height", String(height));
    fd.append("steps", "4");

    const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${CF_MODEL_PRIMARY}`;
    const res = await fetch(url, {
      method: "POST",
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
  const timer = setTimeout(() => controller.abort(new Error("cloudflare fallback timeout")), 24000);
  try {
    const url = `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(accountId)}/ai/run/${CF_MODEL_FALLBACK}`;
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiToken}`,
        "Content-Type": "application/json",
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

export default async function handler(req, res) {
  const origin = req.headers.origin;
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  if (!isSameOrigin(origin, host)) {
    return res.status(403).json({ error: "cross-origin request rejected" });
  }
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "content-type, authorization, apikey");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "method not allowed" });

  const validation = validateImagePayload(req.body);
  if (!validation.ok) return res.status(400).json({ error: validation.error });

  const clientIp = getClientIp(req);
  if (!takeRateLimitToken(rateLimitByIp, clientIp, IMAGE_RATE_LIMIT, IMAGE_RATE_WINDOW_MS)) {
    return res.status(429).json({ error: "image rate limit exceeded; try again shortly" });
  }

  const { prompt, kind = "cover", safe = true } = req.body || {};
  const safeMode = safe !== false;
  if (!safeMode) {
    const check = await verifyAdultAccessToken(req, createClient, SUPABASE_URL, SUPABASE_ANON_KEY);
    if (!check.ok) return res.status(check.status).json({ error: check.error });
  }

  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || "").trim();
  const apiToken = (process.env.CLOUDFLARE_API_TOKEN || "").trim();
  if (!accountId || !apiToken) {
    return res.status(500).json({ error: "cloudflare image service not configured" });
  }

  const styledPrompt = buildStyledPrompt(prompt, kind, safeMode);
  const width = kind === "scene" ? 768 : 512;
  const height = kind === "scene" ? 512 : 768;

  try {
    const imageDataUrl = await callFlux2Klein(accountId, apiToken, styledPrompt, width, height);
    return res.status(200).json({ imageDataUrl, modelUsed: CF_MODEL_PRIMARY });
  } catch (primaryErr) {
    try {
      const imageDataUrl = await callFlux1Schnell(accountId, apiToken, styledPrompt);
      return res.status(200).json({ imageDataUrl, modelUsed: CF_MODEL_FALLBACK });
    } catch (fallbackErr) {
      const msg =
        (fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr)) ||
        (primaryErr instanceof Error ? primaryErr.message : String(primaryErr));
      return res.status(502).json({ error: msg.slice(0, 180) });
    }
  }
}
