// Vercel Serverless Function — Cloudflare Workers AI image generator (@cf/black-forest-labs/flux-2-klein-4b + flux-1-schnell fallback)
// Env vars CLOUDFLARE_ACCOUNT_ID & CLOUDFLARE_API_TOKEN disimpan aman di server Vercel, tidak pernah terekspos ke browser
import { createClient } from "@supabase/supabase-js";
import aiGuard from "./aiGuard.cjs";
import cfImage from "./cfImage.cjs";

const {
  isSameOrigin,
  getClientIp,
  verifyAdultAccessToken,
  validateImagePayload,
  takeRateLimitToken,
} = aiGuard;
const { generateCloudflareImage } = cfImage;

const IMAGE_RATE_LIMIT = 10;
const IMAGE_RATE_WINDOW_MS = 60_000;
const rateLimitByIp = new Map();

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
const SUPABASE_ANON_KEY = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();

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

  const { prompt, kind = "cover", safe = true, artStyle = "anime" } = req.body || {};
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

  try {
    const generated = await generateCloudflareImage({ accountId, apiToken, prompt, kind, safeMode, artStyle });
    return res.status(200).json(generated);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return res.status(502).json({ error: msg.slice(0, 180) });
  }
}
