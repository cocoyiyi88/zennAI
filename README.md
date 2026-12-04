# zennAI — Watch Your Story Unfold

Interactive AI visual storytelling, character roleplay, and custom anime/manhwa/realistic cover generation built with Next.js 16 (App Router), TypeScript, Vercel Serverless Functions, Supabase Auth/Postgres, and Cloudflare Workers AI.

- **Live App:** https://khusus-jomblo.vercel.app

---

## Core Features

- **Interactive AI Story Engine (`/story-sessions/`):** Turn-by-turn branching RPG visual novels with structured character dialogues, strict anti-godmodding POV rules, live relationship & affection meters, persistent memory vault, unlocked endings, and optional scene art.
- **Custom Story Studio (`/create/`):** Design custom characters (traits, appearance, speech style, secret goals, OC library reuse), select target audience (`Female`, `Male`, `BL`, `GL`, `All`), pick art styles (`Anime`, `Manhwa`, `Donghua`, `Manhua`, `Manga`, `Realistic`), preview covers & synopses before publishing, and regenerate covers cleanly.
- **Multi-Provider AI Proxy (`/api/ai`):**
  - Staggered hedged routing across Gemini keys (`gemini-3.1-flash-lite`, `gemini-3-flash-preview`, `gemini-2.5-flash`) with fast failover to OpenRouter (`openrouter/free` + optional `Venice Uncensored 24B`, `MythoMax 13B`, `Hermes 4 405B`).
  - Optional user-supplied OpenAI-compatible Custom Endpoint / API Key from Profile settings.
  - Verifies 21+ age confirmation server-side (`profiles.age_verified_at`) before disabling Safe Mode.
- **AI Cover & Scene Illustrations (`/api/image` & `/api/catalog`):**
  - Powered by Cloudflare Workers AI (`@cf/black-forest-labs/flux-2-klein-4b` with `@cf/black-forest-labs/flux-1-schnell` fallback) across primary and fallback Cloudflare account/token pairs.
- **Cloud Sync & Bilingual UI:**
  - Google OAuth and email login powered by Supabase (`auth` + Postgres RLS), synchronizing sessions, OC characters, memory vault, relationships, and user UI preferences (`language`, `theme`, `chatDisplay`).
  - Supports English and Bahasa Indonesia UI + multi-language story generation.

---

## Project Structure

- `src/app/` — Next.js App Router pages (`/`, `/discovery/[slug]`, `/create`, `/story-sessions`, `/search`, `/store`, `/profile`, `/login`, `/auth/callback`), SEO `robots.ts` / `sitemap.ts` / `manifest.ts`, and PNG/ICO/SVG brand assets.
- `src/app/lib/` — Client story engine (`storyEngine.ts`), Supabase client (`supabaseClient.ts`), bidirectional cloud sync (`cloudSync.ts`), bilingual i18n (`i18n.ts`), and catalog sync (`catalogSync.ts`).
- `api/` — Vercel serverless API endpoints (`ai.js`, `image.js`, `catalog.js`), shared request guards (`aiGuard.cjs`), Cloudflare image helpers (`cfImage.cjs`), and Node test suites (`aiGuard.test.cjs`, `cloudSync.test.cjs`).
- `supabase/migrations/` — Idempotent SQL schema and RLS migrations (`0004` through `0009`).

---

## Development & Verification

```bash
npm install
npx eslint src api --max-warnings=0
npx tsc --noEmit
npm test
npm run build
```

## Required Environment Variables (Vercel / `.env`)

- **Supabase:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
- **Text AI:** `GEMINI_API_KEYS`, `OPENROUTER_API_KEY` (optional: `ALLOWED_MODELS`)
- **Image AI (Cloudflare Workers AI):** `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` (optional fallback pair: `CLOUDFLARE_ACCOUNT_ID_FALLBACK`, `CLOUDFLARE_API_TOKEN_FALLBACK`)
- **Cron & SEO (optional):** `CRON_SECRET`, `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION`
