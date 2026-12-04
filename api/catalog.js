// Vercel Serverless Function — Public dynamic catalog feed (GET), Vercel daily cron, & Admin original story generator (POST)
import { createClient } from "@supabase/supabase-js";
import aiGuard from "./aiGuard.cjs";
import cfImage from "./cfImage.cjs";

const {
  isSameOrigin,
  getClientIp,
  verifyCatalogAdminToken,
  validateCatalogGeneratePayload,
  takeRateLimitToken,
} = aiGuard;
const { generateCloudflareImage } = cfImage;

const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
const SUPABASE_ANON_KEY = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const GEMINI_MODELS = ["gemini-3.1-flash-lite", "gemini-2.5-flash"];
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

const CATALOG_RATE_LIMIT = 6;
const CATALOG_RATE_WINDOW_MS = 60_000;
const rateLimitByIp = new Map();

function slugifyTitle(title, now) {
  const slug = String(title || "story")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 36);
  return `ai-${slug || "tale"}-${now.toString(36)}`;
}

function extractJson(raw) {
  const trimmed = String(raw || "").trim();
  const candidates = [trimmed];
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced?.[1]) candidates.unshift(fenced[1].trim());
  const first = trimmed.indexOf("{");
  const last = trimmed.lastIndexOf("}");
  if (first >= 0 && last > first) candidates.push(trimmed.slice(first, last + 1));
  for (const c of candidates) {
    try {
      const obj = JSON.parse(c);
      if (obj && typeof obj === "object" && !Array.isArray(obj)) return obj;
    } catch {
      // try next candidate
    }
  }
  return null;
}

async function generateStoryConcepts(count, existingTitles) {
  const avoid = existingTitles.slice(0, 60).map((t) => String(t).slice(0, 60)).filter(Boolean);
  const sysPrompt =
    "You create original, addictive interactive webtoon/RPG story concepts for zennAI (no copyrighted third-party franchise names). Return strictly valid JSON.";
  const userPrompt = [
    `Generate ${count} brand-new, diverse interactive story concepts (e.g. modern office romance, dark fantasy court, cyberpunk mystery, campus rivalry, or supernatural thriller).`,
    avoid.length > 0 ? `Do NOT repeat or copy these existing titles: ${avoid.join(" | ")}` : "",
    'Return ONLY JSON matching: {"stories":[{"title":"<English title 2-6 words>","titleId":"<Indonesian title 2-6 words>","description":"<punchy 1-2 sentence English hook>","descriptionId":"<punchy 1-2 sentence natural Indonesian hook>","audience":"female|male|all","tags":["Tag1","Tag2"],"imagePrompt":"<14-20 word vivid English anime webtoon cover portrait prompt>"}]}',
  ]
    .filter(Boolean)
    .join("\n");

  const geminiKeys = [process.env.GEMINI_API_KEYS || "", process.env.GEMINI_API_KEY || ""]
    .join(",")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean);

  for (const model of GEMINI_MODELS) {
    for (const key of geminiKeys.slice(0, 3)) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(new Error("gemini timeout")), 12000);
      try {
        const res = await fetch(`${GEMINI_BASE}/${model}:generateContent?key=${encodeURIComponent(key)}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: sysPrompt }] },
            contents: [{ role: "user", parts: [{ text: userPrompt }] }],
            generationConfig: {
              temperature: 0.95,
              maxOutputTokens: 900,
              responseMimeType: "application/json",
            },
          }),
          signal: controller.signal,
        });
        if (!res.ok) continue;
        const json = await res.json();
        const text = json?.candidates?.[0]?.content?.parts?.map((p) => p.text || "").join("") || "";
        const parsed = extractJson(text);
        if (parsed && Array.isArray(parsed.stories) && parsed.stories.length > 0) {
          return parsed.stories.slice(0, count);
        }
      } catch {
        // try next key/model
      } finally {
        clearTimeout(timer);
      }
    }
  }

  const openrouterKey = (process.env.OPENROUTER_API_KEY || "").trim();
  if (openrouterKey) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error("openrouter timeout")), 14000);
    try {
      const res = await fetch(OPENROUTER_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openrouterKey}`,
        },
        body: JSON.stringify({
          model: "openrouter/free",
          messages: [
            { role: "system", content: sysPrompt },
            { role: "user", content: userPrompt },
          ],
          temperature: 0.9,
          max_tokens: 900,
        }),
        signal: controller.signal,
      });
      if (res.ok) {
        const json = await res.json();
        const text = json?.choices?.[0]?.message?.content || "";
        const parsed = extractJson(text);
        if (parsed && Array.isArray(parsed.stories) && parsed.stories.length > 0) {
          return parsed.stories.slice(0, count);
        }
      }
    } catch {
      // fall through
    } finally {
      clearTimeout(timer);
    }
  }

  throw new Error("no AI text provider available to draft catalog concepts");
}

async function generateStoriesWithCovers(count, existingTitles) {
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || "").trim();
  const apiToken = (process.env.CLOUDFLARE_API_TOKEN || "").trim();
  if (!accountId || !apiToken) {
    throw new Error("cloudflare image service not configured");
  }

  const concepts = await generateStoryConcepts(count, existingTitles);
  const now = Date.now();
  const validAudiences = new Set(["female", "male", "all"]);
  const built = [];

  for (let i = 0; i < concepts.length; i += 1) {
    const raw = concepts[i];
    if (!raw || typeof raw !== "object") continue;
    const title = String(raw.title || "").trim().slice(0, 80);
    const description = String(raw.description || "").trim().slice(0, 240);
    if (!title || !description) continue;

    const imagePrompt = String(raw.imagePrompt || `dramatic anime webtoon cover for ${title}`).trim();
    const coverRes = await generateCloudflareImage({
      accountId,
      apiToken,
      prompt: imagePrompt,
      kind: "cover",
      safeMode: true,
    });

    const audience = validAudiences.has(String(raw.audience || "").toLowerCase())
      ? String(raw.audience).toLowerCase()
      : "all";
    const tags = Array.isArray(raw.tags)
      ? raw.tags.map((t) => String(t).trim().slice(0, 24)).filter(Boolean).slice(0, 3)
      : ["AI Original"];

    built.push({
      slug: slugifyTitle(title, now + i),
      title,
      title_id: String(raw.titleId || title).trim().slice(0, 80),
      description,
      description_id: String(raw.descriptionId || description).trim().slice(0, 240),
      cover_image: coverRes.imageDataUrl,
      audience,
      tags: tags.length > 0 ? tags : ["AI Original"],
      published_at: now + i,
    });
  }

  if (built.length === 0) {
    throw new Error("failed to build generated catalog stories");
  }
  return built;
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
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "content-type, authorization, apikey");

  if (req.method === "OPTIONS") return res.status(204).end();

  if (req.method === "GET") {
    const isCron = req.query?.cron === "1" || req.headers["x-vercel-cron"] === "1";
    if (isCron) {
      const cronSecret = (process.env.CRON_SECRET || "").trim();
      const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim();
      if (cronSecret && req.headers.authorization !== `Bearer ${cronSecret}`) {
        return res.status(401).json({ error: "unauthorized cron invocation" });
      }
      if (!cronSecret || !serviceKey || !SUPABASE_URL) {
        return res.status(200).json({ skipped: true, reason: "CRON_SECRET or SUPABASE_SERVICE_ROLE_KEY not configured" });
      }
      try {
        const adminSupabase = createClient(SUPABASE_URL, serviceKey, {
          auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
        });
        const { data: existing } = await adminSupabase
          .from("catalog_stories")
          .select("title")
          .order("published_at", { ascending: false })
          .limit(50);
        const existingTitles = (existing || []).map((r) => r.title);
        const stories = await generateStoriesWithCovers(2, existingTitles);
        const { error } = await adminSupabase
          .from("catalog_stories")
          .upsert(stories, { onConflict: "slug" });
        if (error) return res.status(502).json({ error: error.message });
        return res.status(200).json({ ok: true, added: stories.length });
      } catch (err) {
        return res.status(502).json({ error: err instanceof Error ? err.message : String(err) });
      }
    }

    res.setHeader("Cache-Control", "public, s-maxage=60, stale-while-revalidate=300");
    if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
      return res.status(200).json({ stories: [] });
    }
    try {
      const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      });
      const { data, error } = await supabase
        .from("catalog_stories")
        .select("slug, title, title_id, description, description_id, cover_image, audience, tags, published_at")
        .order("published_at", { ascending: false })
        .limit(36);
      if (error || !Array.isArray(data)) {
        return res.status(200).json({ stories: [] });
      }
      return res.status(200).json({ stories: data });
    } catch {
      return res.status(200).json({ stories: [] });
    }
  }

  if (req.method !== "POST") return res.status(405).json({ error: "method not allowed" });

  const validation = validateCatalogGeneratePayload(req.body);
  if (!validation.ok) return res.status(400).json({ error: validation.error });

  const clientIp = getClientIp(req);
  if (!takeRateLimitToken(rateLimitByIp, clientIp, CATALOG_RATE_LIMIT, CATALOG_RATE_WINDOW_MS)) {
    return res.status(429).json({ error: "catalog generation rate limit exceeded; try again shortly" });
  }

  const adminCheck = await verifyCatalogAdminToken(req, createClient, SUPABASE_URL, SUPABASE_ANON_KEY);
  if (!adminCheck.ok) return res.status(adminCheck.status).json({ error: adminCheck.error });

  const count = req.body?.count === 1 ? 1 : 2;
  const existingTitles = Array.isArray(req.body?.existingTitles) ? req.body.existingTitles : [];

  try {
    const stories = await generateStoriesWithCovers(count, existingTitles);
    return res.status(200).json({ stories });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return res.status(502).json({ error: msg.slice(0, 180) });
  }
}
