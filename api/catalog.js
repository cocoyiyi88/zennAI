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
const { generateCloudflareImage, normalizeArtStyle, ART_STYLE_LABELS } = cfImage;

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

function categoryPromptInstruction(category) {
  switch (String(category || "all").toLowerCase()) {
    case "female":
      return "Category: FEMALE LEAD / FOR MALE READERS (Stories featuring captivating female characters as main love interests/companions; set audience=\"female\").";
    case "male":
      return "Category: MALE LEAD / FOR FEMALE READERS (Stories featuring captivating male characters as main love interests/heroes; set audience=\"male\").";
    case "bl":
      return "Category: BL (Boys' Love romance featuring handsome male protagonists and male-to-male romantic chemistry; start title with \"[BL] \" or include \"BL\" in tags; set audience=\"male\").";
    case "gl":
      return "Category: GL (Girls' Love romance featuring captivating female protagonists and female-to-female romantic chemistry; start title with \"[GL] \" or include \"GL\" in tags; set audience=\"female\").";
    default:
      return "Category: Mix across modern office romance, dark fantasy court, cyberpunk mystery, campus rivalry, or supernatural thriller (audience: female, male, or all).";
  }
}

async function generateStoryConcepts(count, existingTitles, category = "all", styleList = ["manhwa"]) {
  const avoid = existingTitles.slice(0, 60).map((t) => String(t).slice(0, 60)).filter(Boolean);
  const styleText = styleList.map((s) => ART_STYLE_LABELS[normalizeArtStyle(s)]).join(", ");
  const sysPrompt =
    "You create original, addictive interactive webtoon/RPG story concepts for zennAI (no copyrighted third-party franchise names). Return strictly valid JSON.";
  const userPrompt = [
    `Generate ${count} brand-new, diverse interactive story concepts.`,
    categoryPromptInstruction(category),
    `Requested visual art style(s): ${styleText}. Tailor each imagePrompt cleanly for that art style without embedded text.`,
    avoid.length > 0 ? `Do NOT repeat or copy these existing titles: ${avoid.join(" | ")}` : "",
    'Each story MUST include 2-4 distinct named characters (`name`, `role`, concise `trait` including visual appearance) and a vivid vertical 2:3 cover `imagePrompt` without any text in the image.',
    'Return ONLY JSON matching: {"stories":[{"title":"<English title 2-6 words>","titleId":"<Indonesian title 2-6 words>","description":"<punchy 1-2 sentence English hook>","descriptionId":"<punchy 1-2 sentence natural Indonesian hook>","audience":"female|male|all","tags":["Tag1","Tag2"],"imagePrompt":"<14-22 word vivid English character portrait prompt matching art style, no text overlay>","characters":[{"name":"<Full Name>","role":"<Role e.g. Cold CEO / Childhood Friend / Rivals>","trait":"<4-8 word personality & visual appearance>"}]}]}',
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

function resolveAudienceAndCategory(rawAudience, rawCategory) {
  const cleanCat = ["female", "male", "bl", "gl", "all"].includes(String(rawCategory || "").toLowerCase())
    ? String(rawCategory).toLowerCase()
    : "all";
  if (cleanCat === "bl") return { category: "bl", audience: "male" };
  if (cleanCat === "gl") return { category: "gl", audience: "female" };
  if (cleanCat === "female") return { category: "female", audience: "female" };
  if (cleanCat === "male") return { category: "male", audience: "male" };
  const validAudiences = new Set(["female", "male", "all"]);
  const audience = validAudiences.has(String(rawAudience || "").toLowerCase())
    ? String(rawAudience).toLowerCase()
    : "all";
  return { category: audience, audience };
}

function normalizeCharacters(rawChars) {
  if (!Array.isArray(rawChars)) return [];
  return rawChars
    .map((c) => {
      if (!c || typeof c !== "object") return null;
      const name = String(c.name || "").trim().slice(0, 60);
      const role = String(c.role || "").trim().slice(0, 60);
      const trait = String(c.trait || "").trim().slice(0, 100);
      if (!name) return null;
      return { name, role: role || "Main Character", ...(trait ? { trait } : {}) };
    })
    .filter(Boolean)
    .slice(0, 6);
}

async function generateStoriesWithCovers(count, existingTitles, requestedCategory = "all", requestedStyles = ["manhwa"]) {
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || "").trim();
  const apiToken = (process.env.CLOUDFLARE_API_TOKEN || "").trim();
  if (!accountId || !apiToken) {
    throw new Error("cloudflare image service not configured");
  }

  const styleList =
    Array.isArray(requestedStyles) && requestedStyles.length > 0
      ? requestedStyles.map(normalizeArtStyle)
      : ["manhwa"];

  const concepts = await generateStoryConcepts(count, existingTitles, requestedCategory, styleList);
  const now = Date.now();
  const built = [];

  for (let i = 0; i < concepts.length; i += 1) {
    const raw = concepts[i];
    if (!raw || typeof raw !== "object") continue;
    const title = String(raw.title || "").trim().slice(0, 80);
    const description = String(raw.description || "").trim().slice(0, 240);
    if (!title || !description) continue;

    const storyStyle = styleList[i % styleList.length];
    const { category, audience } = resolveAudienceAndCategory(raw.audience, requestedCategory);
    const imagePrompt = String(raw.imagePrompt || `dramatic character cover portrait for ${title}`).trim();
    const coverRes = await generateCloudflareImage({
      accountId,
      apiToken,
      prompt: imagePrompt,
      kind: "cover",
      safeMode: true,
      artStyle: storyStyle,
    });

    const styleLabel = ART_STYLE_LABELS[storyStyle];
    const baseTags = Array.isArray(raw.tags)
      ? raw.tags.map((t) => String(t).trim().slice(0, 24)).filter(Boolean)
      : ["AI Original"];
    const mergedTags = [styleLabel];
    if (category === "bl") mergedTags.push("BL");
    if (category === "gl") mergedTags.push("GL");
    for (const tag of baseTags) {
      if (!mergedTags.some((t) => t.toLowerCase() === tag.toLowerCase())) {
        mergedTags.push(tag);
      }
      if (mergedTags.length >= 3) break;
    }
    const tags = mergedTags.slice(0, 3);
    const characters = normalizeCharacters(raw.characters);

    built.push({
      slug: slugifyTitle(title, now + i),
      title,
      title_id: String(raw.titleId || title).trim().slice(0, 80),
      description,
      description_id: String(raw.descriptionId || description).trim().slice(0, 240),
      cover_image: coverRes.imageDataUrl,
      image_prompt: imagePrompt,
      art_style: storyStyle,
      audience,
      category,
      tags: tags.length > 0 ? tags : ["AI Original"],
      characters,
      published_at: now + i,
    });
  }

  if (built.length === 0) {
    throw new Error("failed to build generated catalog stories");
  }
  return built;
}

async function regenerateSingleCover({ title, description, category, imagePrompt, artStyle = "manhwa" }) {
  const accountId = (process.env.CLOUDFLARE_ACCOUNT_ID || "").trim();
  const apiToken = (process.env.CLOUDFLARE_API_TOKEN || "").trim();
  if (!accountId || !apiToken) {
    throw new Error("cloudflare image service not configured");
  }
  const styleKey = normalizeArtStyle(artStyle);
  const styleTwists = [
    "dramatic golden hour rim lighting, close-up character portrait",
    "moonlit rooftop atmosphere, dynamic angle composition",
    "soft daylight window glow, detailed expressive eyes, emotional chemistry",
    "rain-slicked night backdrop, high-contrast editorial composition",
  ];
  const twist = styleTwists[Math.floor(Math.random() * styleTwists.length)];
  const basePrompt = String(imagePrompt || `${title}: ${description}`).trim();
  const categoryCue =
    category === "bl"
      ? "two charismatic young men, BL romance lead portrait, no text"
      : category === "gl"
        ? "two captivating young women, GL romance lead portrait, no text"
        : category === "male"
          ? "handsome male character portrait, no text"
          : category === "female"
            ? "captivating female character portrait, no text"
            : "character portrait, no text";
  const finalPrompt = `${basePrompt}. ${categoryCue}, ${twist}`.slice(0, 500);
  const coverRes = await generateCloudflareImage({
    accountId,
    apiToken,
    prompt: finalPrompt,
    kind: "cover",
    safeMode: true,
    artStyle: styleKey,
  });
  return { cover_image: coverRes.imageDataUrl, image_prompt: finalPrompt, art_style: styleKey };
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
        const stories = await generateStoriesWithCovers(2, existingTitles, "all");
        const rowsForDb = stories.map((row) => ({
          slug: row.slug,
          title: row.title,
          title_id: row.title_id,
          description: row.description,
          description_id: row.description_id,
          cover_image: row.cover_image,
          audience: row.audience,
          tags: row.tags,
          published_at: row.published_at,
        }));
        const { error } = await adminSupabase
          .from("catalog_stories")
          .upsert(rowsForDb, { onConflict: "slug" });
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
        .select("slug, title, title_id, description, description_id, cover_image, audience, tags, published_at, category, characters")
        .order("published_at", { ascending: false })
        .limit(36);
      if (error) {
        const legacyRes = await supabase
          .from("catalog_stories")
          .select("slug, title, title_id, description, description_id, cover_image, audience, tags, published_at")
          .order("published_at", { ascending: false })
          .limit(36);
        if (legacyRes.error || !Array.isArray(legacyRes.data)) {
          return res.status(200).json({ stories: [] });
        }
        return res.status(200).json({ stories: legacyRes.data });
      }
      if (!Array.isArray(data)) {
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

  const mode = req.body?.mode || "generate";
  const category = req.body?.category || "all";
  const artStyles =
    Array.isArray(req.body?.artStyles) && req.body.artStyles.length > 0
      ? req.body.artStyles
      : [req.body?.artStyle || "manhwa"];

  if (mode === "regenerate-cover") {
    try {
      const regenerated = await regenerateSingleCover({
        title: req.body?.title || "",
        description: req.body?.description || "",
        category,
        imagePrompt: req.body?.imagePrompt || "",
        artStyle: req.body?.artStyle || artStyles[0],
      });
      return res.status(200).json(regenerated);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return res.status(502).json({ error: msg.slice(0, 180) });
    }
  }

  const count = req.body?.count === 1 ? 1 : 2;
  const existingTitles = Array.isArray(req.body?.existingTitles) ? req.body.existingTitles : [];

  try {
    const stories = await generateStoriesWithCovers(count, existingTitles, category, artStyles);
    return res.status(200).json({ stories });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return res.status(502).json({ error: msg.slice(0, 180) });
  }
}
