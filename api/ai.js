// Vercel Serverless Function — Multi-key Gemini rotation + OpenRouter fallback
// Keys disimpan aman di env var GEMINI_API_KEYS / OPENROUTER_API_KEY, tidak terekspos ke browser

const GEMINI_BASE = "https://generativelanguage.googleapis.com/v1beta/models";
const GEMINI_MODELS = ["gemini-3.1-flash-lite", "gemini-2.5-flash", "gemini-3-flash-preview"];

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const OPENROUTER_FALLBACKS = [
  "openrouter/free",
  "google/gemma-4-31b-it:free",
  "google/gemma-4-26b-a4b-it:free",
  "nvidia/nemotron-3.5-super-vl:free",
  "recursive/flint-v1.0:free",
];

const ALLOWED_OPENROUTER_MODELS = (process.env.ALLOWED_MODELS ? process.env.ALLOWED_MODELS.split(",") : [
  ...OPENROUTER_FALLBACKS,
  "google/gemini-4-argon",
  "anthropic/claude-sonnet-5.5",
  "anthropic/claude-opus-5.5",
  "openai/gpt-6-luna-pro",
  "deepseek/deepseek-v4.1-flash-1017",
  "mistralai/mistral-large-4-0",
  "qwen/qwen3.8-max-prime",
]).map((m) => m.trim()).filter(Boolean);

const MAX_CONTENT_CHARS = 12000;

function getShuffledGeminiKeys() {
  const raw = [process.env.GEMINI_API_KEYS || "", process.env.GEMINI_API_KEY || ""].join(",");
  const unique = [...new Set(raw.split(",").map((k) => k.trim()).filter(Boolean))];
  for (let i = unique.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [unique[i], unique[j]] = [unique[j], unique[i]];
  }
  return unique;
}

function buildGeminiBody(finalMessages) {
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

  const body = {
    contents,
    generationConfig: {
      temperature: 0.85,
      maxOutputTokens: 900,
      responseMimeType: "application/json",
    },
  };
  if (systemText) {
    body.systemInstruction = { parts: [{ text: systemText }] };
  }
  return body;
}

async function fetchWithTimeout(url, options, timeoutMs = 10000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function callGemini(apiKey, model, finalMessages) {
  const url = `${GEMINI_BASE}/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;
  const r = await fetchWithTimeout(
    url,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(buildGeminiBody(finalMessages)),
    },
    10000,
  );
  const text = await r.text();
  if (!r.ok) {
    throw new Error(`gemini ${r.status}: ${text.slice(0, 140)}`);
  }
  const j = JSON.parse(text);
  const parts = j.candidates?.[0]?.content?.parts || [];
  const content = parts.map((p) => p.text || "").join("").trim();
  if (!content) {
    throw new Error("empty completion from gemini");
  }
  return content;
}

async function callOpenRouter(apiKey, model, finalMessages) {
  const payload = {
    model,
    messages: finalMessages,
    temperature: 0.85,
    max_tokens: 900,
    response_format: { type: "json_object" },
  };

  const r = await fetchWithTimeout(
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
    10000,
  );
  const text = await r.text();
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

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "content-type, authorization, apikey");

  if (req.method === "OPTIONS") return res.status(204).end();
  if (req.method !== "POST") return res.status(405).json({ error: "method not allowed" });

  const { messages, safe = true, model } = req.body || {};
  if (!Array.isArray(messages) || !messages.length) {
    return res.status(400).json({ error: "messages required" });
  }

  if (!messages.every((m) => m && typeof m.content === "string" && m.content.length <= MAX_CONTENT_CHARS)) {
    return res.status(400).json({ error: "message too long or invalid" });
  }

  const geminiKeys = getShuffledGeminiKeys();
  const openrouterKey = process.env.OPENROUTER_API_KEY;
  if (!geminiKeys.length && !openrouterKey) {
    return res.status(500).json({ error: "server AI key not configured" });
  }

  const policy = safe
    ? "SAFE MODE — jaga cerita tetap aman untuk semua umur; HINDARI tema dewasa, kekerasan eksplisit, dan konten seksual."
    : "MODE 21+ — konten dewasa diperbolehkan sesuai arah pemain, tetap naratif dan tidak eksplisit berlebihan.";

  let finalMessages = [];
  if (messages[0]?.role === "system") {
    const customSys = messages[0].content + "\n\nKebijakan konten: " + policy;
    finalMessages = [
      { role: "system", content: customSys },
      ...messages.slice(1).slice(-12),
    ];
  } else {
    const defaultSys = `Kamu penutur AI RPG interaktif ala BagelChat. Lanjutkan narasi imersif orang kedua ("kamu"), 2-4 kalimat dengan dialog karakter jelas. Berikan 3 opsi aksi (A/B/C). Sertakan satu prompt gambar singkat (Inggris).
Kebijakan konten: ${policy}
Balas HANYA JSON valid: {"reply":"<dialog & narasi>","suggestions":["<opsi A>","<opsi B>","<opsi C>"],"image":"<prompt gambar singkat>"}`;
    finalMessages = [
      { role: "system", content: defaultSys },
      ...messages.slice(-12),
    ];
  }

  let lastError = "unknown error";

  // 1. Primary: fast multi-key Gemini rotation (max 2 keys/model, break early on 400/404)
  if (geminiKeys.length > 0) {
    const requested = typeof model === "string" ? model.trim() : "";
    const modelOrder =
      !requested || requested === "gemini-3-flash-preview" || !GEMINI_MODELS.includes(requested)
        ? [...GEMINI_MODELS]
        : [requested, ...GEMINI_MODELS.filter((m) => m !== requested)];

    let keyOffset = 0;
    for (const activeModel of modelOrder) {
      const sliceKeys = [];
      for (let i = 0; i < Math.min(2, geminiKeys.length); i++) {
        sliceKeys.push(geminiKeys[(keyOffset + i) % geminiKeys.length]);
      }
      keyOffset += sliceKeys.length;

      for (const k of sliceKeys) {
        try {
          const content = await callGemini(k, activeModel, finalMessages);
          return res.status(200).json({ content, model: activeModel });
        } catch (e) {
          lastError = e instanceof Error ? e.message : String(e);
          if (/\b40[04]:/.test(lastError)) {
            break;
          }
        }
      }
    }
  }

  // 2. Secondary fallback: OpenRouter
  if (openrouterKey) {
    const primaryOr = ALLOWED_OPENROUTER_MODELS.includes(model) ? model : OPENROUTER_FALLBACKS[0];
    const candidates = [primaryOr, ...OPENROUTER_FALLBACKS.filter((m) => m !== primaryOr)];
    for (const candidate of candidates) {
      try {
        const content = await callOpenRouter(openrouterKey, candidate, finalMessages);
        return res.status(200).json({ content, model: candidate });
      } catch (e) {
        lastError = e instanceof Error ? e.message : String(e);
      }
    }
  }

  return res.status(502).json({ error: lastError });
}
