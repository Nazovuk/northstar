# Northstar

Personal intelligence dashboard for UK, Türkiye, global markets, and a private watchlist. Northstar is intentionally a briefing product, not an infinite news feed.

## Current mock mode

The UI, filtering engine, settings, archive, and brief API work without external credentials. Realistic local data in `lib/mock-data/` exercises source scoring, portfolio relevance, deduplication, and explainability. Settings persist in `localStorage` and immediately change the dashboard filters, density, watchlist, and enabled sections.

Set `DATA_MODE` in `.env.local` or Vercel:

- `mock` uses only the local dataset.
- `live` uses only real server-side sources and returns a safe empty-state brief if they fail.
- `hybrid` tries live sources first and includes mock fallback data. This is the default.

## Local setup

```bash
npm install
npm run dev
```

Open `http://localhost:3000`.

## Commands

- `npm run dev` — local development
- `npm run typecheck` — strict TypeScript check
- `npm run build` — production build

## Architecture

- `app/` — App Router pages, PWA manifest, and API routes
- `components/` — dashboard and shared interface components
- `lib/filtering/` — transparent scoring and classification engine
- `lib/mock-data/` — V1 data adapter
- `lib/sources/` — normalized free-source connector contracts and safe RSS client
- `lib/sanity/` — future Sanity configuration
- `types/` — shared domain models

The base filtering formula is `(relevance + impact + urgency + reliability) - noise`. Source reliability is highest for official sources, high for major publications, and low for unknown sources. Direct portfolio stories receive a meaningful boost; clickbait, duplicate fragments, and portfolio noise are penalized. Similar stories are collapsed and retain a source count. Items are classified as Must Know (`>=28`), Watch (`>=20`), Background (`>=12`), or Ignore.

## Free-source architecture

Connectors under `lib/sources/` return normalized `NewsItem[]`. Google News RSS is connected for UK, Türkiye, world, markets, and portfolio queries. Skeletons remain for Yahoo Finance, SEC filings, TCMB, KAP, GOV.UK, and company investor relations pages. All fetching stays server-side. `fetchRssFeed()` uses a timeout, while the briefing pipeline catches each feed failure independently and records its source status.

To connect a real feed later:

1. Replace the connector's mock items with a call to `fetchRssFeed()` or the source's public endpoint.
2. Map raw items into `NewsItem`.
3. Assign a truthful source tier and language metadata.
4. Pass the combined results through portfolio classification and `filterAndScore()`.

No paid APIs are required. Source terms and robots policies should be reviewed before production use.

## Optional summarisation

OpenAI or Gemini can later be added after filtering and deduplication, so only the small kept set is summarized or translated. Keep provider keys server-side, use structured output matching `DailyBrief`, and fall back to source summaries when a provider is unavailable. Do not expose keys through `NEXT_PUBLIC_*`.

Copy `.env.example` to `.env.local` when connecting services. Sanity can later store generated briefs, source configuration, and archive entries; the current app does not require it.

## Brief API and cron

`GET` or `POST /api/brief/generate` returns a structured `DailyBrief` with summary bullets, market pulse, portfolio signals, regional news, calendar events, filtered counts, explainability fields, and `generatedAt`.

`GET` accepts `?mode=mock|live|hybrid`. `POST` accepts:

```json
{ "mode": "hybrid", "settings": { "maxNewsPerSection": 3 } }
```

The response includes `brief`, `sourceStatuses`, `rawCount`, `filteredCount`, and the resolved `mode`.

`/api/cron/daily-brief` is the protected cron target. Set `CRON_SECRET` in Vercel before production use.

## Deploy to Vercel

Import the repository in Vercel, add only the environment variables you use, and deploy. `vercel.json` schedules `/api/cron/daily-brief` at `05:30 UTC`, corresponding to approximately `06:30` UK summer time. Vercel cron schedules are UTC, so daylight-saving behavior must be reviewed before production.
