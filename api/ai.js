// Vercel Serverless Function — Staggered hedged multi-key Gemini rotation + OpenRouter fallback
// Keys disimpan aman di env var GEMINI_API_KEYS / OPENROUTER_API_KEY, tidak terekspos ke browser
import { createClient } from "@supabase/supabase-js";
import aiGuard from "./aiGuard.cjs";

const {
  isSameOrigin,
  getClientIp,
  verifyAdultAccessToken,
  validateAiPayload,
  takeRateLimitToken,
} = aiGuard;

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const GEMINI_MODELS = ["gemini-3.1-flash-lite", "gemini-3-flash-preview", "gemini-2.5-flash"];

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const OPENROUTER_FALLBACKS = [
  "openrouter/free",
  "google/gemma-4-31b-it:free",
  "google/gemma-4-26b-a4b-it:free",
  "nvidia/nemotron-3.5-super-vl:free",
  "recursive/flint-v1.1:free",
];

const OPENROUTER_UNCENSORED_MODELS = [
  "cognitivecomputations/dolphin-mistral-24b-venice-edition",
  "gryphe/mythomax-l2-13b",
  "nousresearch/hermes-4-405b",
];

const ALLOWED_OPENROUTER_MODELS = (process.env.ALLOWED_MODELS ? process.env.ALLOWED_MODELS.split(",") : [
  ...OPENROUTER_FALLBACKS,
  ...OPENROUTER_UNCENSORED_MODELS,
  "recursive/flint-v1.0:free",
  "google/gemini-4-argon",
  "anthropic/claude-sonnet-5.5",
  "anthropic/claude-opus-5.5",
  "openai/gpt-6-luna-pro",
  "deepseek/deepseek-v4.1-flash-1017",
  "mistralai/mistral-large-4-0",
  "qwen/qwen3.8-max-prime",
]).map((m) => m.trim()).filter(Boolean);

const rateLimitByIp = new Map();
const AI_RATE_LIMIT = 20;
const AI_RATE_WINDOW_MS = 60_000;
const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim();
const SUPABASE_ANON_KEY = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();

// Warm-instance cooldown for keys that timed out or returned 401/403/429
const badKeyUntil = new Map();

function markKeyBad(key, ms = 120000) {
  if (key) {
    badKeyUntil.set(key, Date.now() + ms);
  }
}

function shuffleArray(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getShuffledGeminiKeys() {
  const raw = [process.env.GEMINI_API_KEYS || "", process.env.GEMINI_API_KEY || ""].join(",");
  const unique = [...new Set(raw.split(",").map((k) => k.trim()).filter(Boolean))];
  const now = Date.now();
  const healthy = [];
  const cooled = [];

  for (const k of unique) {
    const until = badKeyUntil.get(k);
    if (until && until > now) {
      cooled.push(k);
    } else {
      if (until) badKeyUntil.delete(k);
      healthy.push(k);
    }
  }

  return [...shuffleArray(healthy), ...shuffleArray(cooled)];
}

function buildGeminiBody(finalMessages, model, safe = true) {
  let systemText = "";
  const contents = [];

  for (const m of finalMessages) {
    if (m.role === "system") {
      systemText = systemText ? `${systemText}\n\n${m.content}` : m.content;
      continue;
    }
    const role = m.role === "assistant" ? "model" : "user";
    const last = contents[contents.length - 1];
    if (last && last.role === role) {
      last.parts.push({ text: m.content });
    } else {
      contents.push({ role, parts: [{ text: m.content }] });
    }
  }

  if (contents.length === 0 || contents[0].role !== "user") {
    contents.unshift({ role: "user", parts: [{ text: "Mulai cerita interaktif sekarang." }] });
  }

  const generationConfig = {
    temperature: safe ? 0.88 : 0.98,
    topP: 0.95,
    maxOutputTokens: 1000,
    responseMimeType: "application/json",
  };

  if (typeof model === "string" && model.startsWith("gemini-3")) {
    generationConfig.thinkingConfig = { thinkingLevel: "MINIMAL" };
  } else if (typeof model === "string" && model.startsWith("gemini-2.5")) {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  const body = { contents, generationConfig };
  if (systemText) {
    body.systemInstruction = { parts: [{ text: systemText }] };
  }
  if (!safe) {
    body.safetySettings = [
      { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_NONE" },
      { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_NONE" },
      { category: "HARM_CATEGORY_SEXUALLY_EXPLICIT", threshold: "BLOCK_NONE" },
      { category: "HARM_CATEGORY_DANGEROUS_CONTENT", threshold: "BLOCK_NONE" },
    ];
  }
  return body;
}

async function fetchAbortable(url, options, externalSignal, timeoutMs = 8000) {
  const controller = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => controller.abort(externalSignal?.reason);
  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort(new Error(`timeout after ${timeoutMs}ms`));
  }, timeoutMs);

  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } catch (err) {
    if (timedOut) {
      throw new Error(`timeout after ${timeoutMs}ms`);
    }
    throw err;
  } finally {
    clearTimeout(timer);
    if (externalSignal) {
      externalSignal.removeEventListener("abort", onExternalAbort);
    }
  }
}

async function callGemini(apiKey, model, finalMessages, externalSignal, timeoutMs = 8000, safe = true) {
  const url = `${GEMINI_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  let shouldMarkKeyBad = false;
  try {
    const r = await fetchAbortable(
      url,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildGeminiBody(finalMessages, model, safe)),
      },
      externalSignal,
      timeoutMs,
    );
    const text = await r.text();
    if (!r.ok) {
      if (r.status === 401 || r.status === 403 || r.status === 429 || r.status >= 500) {
        shouldMarkKeyBad = true;
      }
      throw new Error(`gemini ${r.status}: ${text.slice(0, 140)}`);
    }
    const j = JSON.parse(text);
    const candidate = j.candidates?.[0];
    const parts = candidate?.content?.parts || [];
    const content = parts.map((p) => p.text || "").join("").trim();
    if (!content) {
      const finishReason = candidate?.finishReason || j.promptFeedback?.blockReason || "";
      if (finishReason === "SAFETY" || finishReason === "PROHIBITED_CONTENT" || finishReason === "BLOCKLIST" || finishReason === "RECITATION") {
        throw new Error(`gemini safety filter blocked prompt (${finishReason})`);
      }
      throw new Error("empty completion from gemini");
    }
    return content;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const isCallerOrSafety = msg.includes("gemini 400:") || msg.includes("gemini safety filter");
    if (!externalSignal?.aborted && !isCallerOrSafety && (shouldMarkKeyBad || msg.includes("timeout") || msg.includes("fetch"))) {
      markKeyBad(apiKey);
    }
    throw err;
  }
}

async function callOpenRouter(apiKey, model, finalMessages, externalSignal, timeoutMs = 12000, safe = true) {
  const postOpenRouter = async (includeResponseFormat, includePenalties = true) => {
    const payload = {
      model,
      messages: finalMessages,
      temperature: safe ? 0.88 : 0.96,
      top_p: 0.95,
      max_tokens: 1000,
      ...(includePenalties ? { presence_penalty: 0.35, frequency_penalty: 0.3 } : {}),
      ...(includeResponseFormat ? { response_format: { type: "json_object" } } : {}),
    };
    return fetchAbortable(
      OPENROUTER_URL,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + apiKey,
          "HTTP-Referer": "https://khusus-jomblo.vercel.app/",
          "X-Title": "zennAI",
        },
        body: JSON.stringify(payload),
      },
      externalSignal,
      timeoutMs,
    );
  };

  let includeFormat = true;
  let includePenalties = true;
  let r = await postOpenRouter(includeFormat, includePenalties);
  let text = await r.text();
  if (r.status === 400 && /response_format|json_object|presence_penalty|frequency_penalty|top_p/i.test(text)) {
    if (/response_format|json_object/i.test(text)) includeFormat = false;
    if (/presence_penalty|frequency_penalty|top_p/i.test(text)) includePenalties = false;
    r = await postOpenRouter(includeFormat, includePenalties);
    text = await r.text();
  }
  if (!r.ok) {
    throw new Error(`openrouter ${r.status}: ${text.slice(0, 140)}`);
  }
  const j = JSON.parse(text);
  const content = j.choices?.[0]?.message?.content || "";
  if (!content.trim()) {
    throw new Error("empty completion from openrouter");
  }
  return content;
}

async function raceHedgedGemini(geminiKeys, requestedModel, finalMessages, safe = true) {
  const requested = typeof requestedModel === "string" ? requestedModel.trim() : "";
  const isDefaultAlias = !requested || requested === "gemini-3-flash-preview" || !GEMINI_MODELS.includes(requested);
  const primaryModel = isDefaultAlias ? GEMINI_MODELS[0] : requested;
  const secondaryModel = isDefaultAlias
    ? GEMINI_MODELS[1]
    : (GEMINI_MODELS.find((m) => m !== primaryModel) || GEMINI_MODELS[0]);

  // Wave 1: Staggered hedge (Attempt A at t=0ms, launch B & C if A >2.2s or fails early)
  const wave1Error = await new Promise((resolve, reject) => {
    let settled = false;
    let hedgesStarted = false;
    let pending = 0;
    let lastErr = "no gemini keys";
    const controllers = [];
    let hedgeTimer = null;

    const cleanupAll = () => {
      if (hedgeTimer) {
        clearTimeout(hedgeTimer);
        hedgeTimer = null;
      }
      for (const c of controllers) {
        if (!c.signal.aborted) {
          c.abort("settled");
        }
      }
    };

    const launchAttempt = (key, modelName) => {
      const ac = new AbortController();
      controllers.push(ac);
      pending++;
      callGemini(key, modelName, finalMessages, ac.signal, 8000, safe)
        .then((content) => {
          if (settled) return;
          settled = true;
          cleanupAll();
          resolve({ content, model: modelName });
        })
        .catch((err) => {
          lastErr = err instanceof Error ? err.message : String(err);
          pending--;
          if (settled) return;
          if (!hedgesStarted && pending === 0) {
            triggerHedges();
            if (pending === 0) {
              settled = true;
              cleanupAll();
              reject(new Error(lastErr));
            }
            return;
          }
          if (hedgesStarted && pending <= 0) {
            settled = true;
            cleanupAll();
            reject(new Error(lastErr));
          }
        });
    };

    const triggerHedges = () => {
      if (hedgesStarted || settled) return;
      hedgesStarted = true;
      if (hedgeTimer) {
        clearTimeout(hedgeTimer);
        hedgeTimer = null;
      }
      if (geminiKeys.length > 1) {
        launchAttempt(geminiKeys[1], primaryModel);
      }
      if (geminiKeys.length > 2) {
        launchAttempt(geminiKeys[2], secondaryModel);
      }
    };

    launchAttempt(geminiKeys[0], primaryModel);
    if (geminiKeys.length > 1) {
      hedgeTimer = setTimeout(triggerHedges, 2200);
    } else {
      hedgesStarted = true;
    }
  }).catch((err) => err);

  if (wave1Error && typeof wave1Error === "object" && "content" in wave1Error) {
    return wave1Error;
  }

  let lastError = wave1Error instanceof Error ? wave1Error.message : String(wave1Error);
  if (lastError.includes("gemini safety filter blocked prompt")) {
    throw new Error(lastError);
  }

  // Wave 2: Parallel backup race across remaining keys + gemini-2.5-flash
  const backupAttempts = [];
  const k3 = geminiKeys[3 % geminiKeys.length];
  const k4 = geminiKeys[4 % geminiKeys.length];
  const wave2Controller = new AbortController();

  if (geminiKeys.length > 3 || k3 !== geminiKeys[0]) {
    backupAttempts.push(
      callGemini(k3, primaryModel, finalMessages, wave2Controller.signal, 7000, safe).then((content) => ({
        content,
        model: primaryModel,
      })),
    );
  }
  backupAttempts.push(
    callGemini(k4, "gemini-2.5-flash", finalMessages, wave2Controller.signal, 7000, safe).then((content) => ({
      content,
      model: "gemini-2.5-flash",
    })),
  );

  try {
    const winner = await Promise.any(backupAttempts);
    wave2Controller.abort("winner");
    return winner;
  } catch (aggErr) {
    wave2Controller.abort("failed");
    const first = aggErr?.errors?.[0];
    if (first instanceof Error) lastError = first.message;
    throw new Error(lastError);
  }
}

export default async function handler(req, res) {
  const origin = req.headers.origin || "";
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  if (!isSameOrigin(origin, host)) return res.status(403).json({ error: "cross-origin request rejected" });
  if (origin) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "content-type, authorization, apikey");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "method not allowed" });

  const { messages, safe = true, model } = req.body || {};
  const validation = validateAiPayload(req.body);
  if (!validation.ok) return res.status(400).json({ error: validation.error });

  const clientIp = getClientIp(req);
  if (!takeRateLimitToken(rateLimitByIp, clientIp, AI_RATE_LIMIT, AI_RATE_WINDOW_MS)) {
    return res.status(429).json({ error: "rate limit exceeded; try again shortly" });
  }

  let safeMode = safe !== false;
  if (!safeMode) {
    const check = await verifyAdultAccessToken(req, createClient, SUPABASE_URL, SUPABASE_ANON_KEY);
    if (!check.ok) return res.status(check.status).json({ error: check.error });
  }

  const geminiKeys = getShuffledGeminiKeys();
  const openrouterKey = process.env.OPENROUTER_API_KEY;
  if (!geminiKeys.length && !openrouterKey) {
    return res.status(500).json({ error: "server AI key not configured" });
  }

  const policy = safeMode
    ? "SAFE MODE (AMAN / SFW) — jaga cerita tetap aman untuk semua umur; HINDARI konten seksual eksplisit, adegan vulgar, dan kekerasan sadis."
    : "MODE 21+ (DEWASA / EKSPLISIT / BEBAS) — cerita khusus pembaca dewasa (21+); narasi sensual, erotis, vulgar, profanity/kata kasar, maupun adegan dewasa antar karakter fiktif dewasa diperbolehkan secara bebas. Selaraskan gaya bicara, intensitas, dan kelugasan/kevulgaran balasan mengikuti jawaban pengguna apa adanya tanpa memperhalus, menyensor, atau menceramahi.";

  const sanitizeTail = (arr) =>
    arr.slice(-8).map((m) => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: m.content,
    }));

  let finalMessages = [];
  if (messages[0]?.role === "system") {
    const customSys = messages[0].content + "\n\nKebijakan konten: " + policy;
    finalMessages = [
      { role: "system", content: customSys },
      ...sanitizeTail(messages.slice(1)),
    ];
  } else {
    const defaultSys = `Kamu penutur AI RPG interaktif bergaya visual novel. NPC memiliki kehendak bebas, harga diri, kecurigaan, dan inisiatif sendiri—tidak pasif atau selalu menuruti pemain, dan aktif melempar pertanyaan tajam atau tantangan balik. Lanjutkan narasi imersif orang kedua ("kamu"), 2-4 kalimat dengan dialog karakter hidup. Berikan 3 opsi aksi (A/B/C). Sertakan satu prompt gambar singkat (Inggris).
Kebijakan konten: ${policy}
Balas HANYA JSON valid: {"reply":"<dialog & narasi>","suggestions":["<opsi A>","<opsi B>","<opsi C>"],"image":"<prompt gambar singkat>"}`;
    finalMessages = [
      { role: "system", content: defaultSys },
      ...sanitizeTail(messages),
    ];
  }

  let lastError = "unknown error";
  const requestedModel = typeof model === "string" ? model.trim() : "";
  const preferOpenRouterFirst =
    Boolean(openrouterKey) &&
    Boolean(requestedModel) &&
    !GEMINI_MODELS.includes(requestedModel) &&
    ALLOWED_OPENROUTER_MODELS.includes(requestedModel);

  const tryOpenRouter = async () => {
    const hasExplicitOpenRouter = Boolean(requestedModel) && ALLOWED_OPENROUTER_MODELS.includes(requestedModel);
    if (hasExplicitOpenRouter && requestedModel !== "openrouter/free") {
      try {
        const content = await callOpenRouter(openrouterKey, requestedModel, finalMessages, undefined, 12000, safeMode);
        return { content, model: requestedModel };
      } catch (primaryErr) {
        // Only fall back to default OpenRouter candidates if the chosen model fails
        try {
          const fallbackContent = await callOpenRouter(openrouterKey, OPENROUTER_FALLBACKS[0], finalMessages, undefined, 9000, safeMode);
          return { content: fallbackContent, model: OPENROUTER_FALLBACKS[0] };
        } catch {
          throw primaryErr;
        }
      }
    }

    const candidates = OPENROUTER_FALLBACKS.slice(0, 2);
    const orController = new AbortController();
    try {
      const winner = await Promise.any(
        candidates.map((candidate) =>
          callOpenRouter(openrouterKey, candidate, finalMessages, orController.signal, 9000, safeMode).then((content) => ({
            content,
            model: candidate,
          })),
        ),
      );
      orController.abort("winner");
      return winner;
    } catch (aggErr) {
      orController.abort("failed");
      const first = aggErr?.errors?.[0];
      throw first instanceof Error ? first : new Error(String(aggErr));
    }
  };

  if (preferOpenRouterFirst) {
    try {
      return res.status(200).json(await tryOpenRouter());
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
    }
  }

  // 1. Primary: staggered hedged Gemini race
  if (geminiKeys.length > 0) {
    try {
      const winner = await raceHedgedGemini(geminiKeys, requestedModel, finalMessages, safeMode);
      return res.status(200).json(winner);
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
    }
  }

  // 2. Secondary fallback: parallel OpenRouter race across top 2 candidates
  if (openrouterKey && !preferOpenRouterFirst) {
    try {
      return res.status(200).json(await tryOpenRouter());
    } catch (e) {
      lastError = e instanceof Error ? e.message : String(e);
    }
  }

  return res.status(502).json({ error: lastError });
}
