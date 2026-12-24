# Northstar

**Filtered market intelligence and daily briefing dashboard**

A Next.js 15 intelligence workspace that aggregates market signals, evaluates portfolio health scores, and surfaces concentration warnings through structured daily briefings.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Build](https://img.shields.io/badge/build-passing-brightgreen.svg)

## Preview

![Northstar preview](./docs/screenshots/preview.png)

## Features

- **Daily Intelligence Briefings** - Consolidates market signals, macro states, and curated news sources
- **Portfolio Decision Engine** - Evaluates holding relevance, action bias, and structured review cues
- **Portfolio Health Scoring** - Computes health score, status tier, and concentration warnings
- **Source & Archive Views** - Dedicated `/sources`, `/archive`, and `/settings` App Router pages

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend / Server | Next.js 15, React 19, TypeScript, Tailwind CSS |
| Icons | Lucide React |
| Market Data | Yahoo Finance (`yahoo-finance2`) |
| Deployment | Vercel |

## Project Structure

```text
northstar/
├── app/            # Next.js App Router pages and API routes
├── components/     # Dashboard, health, and decision-engine UI
├── lib/            # Briefing generation and decision engine logic
├── types/          # Shared TypeScript interfaces
├── scripts/        # Stress-test and utility scripts
└── public/         # Static assets
```

```mermaid
flowchart LR
  Sources["Market & News Sources"] --> Engine["Briefing & Decision Engine"]
  Engine --> Health["Portfolio Health Scoring"]
  Engine --> UI["Next.js App Router UI"]
```

## Quick Start

```bash
cp .env.example .env.local
npm install
npm run typecheck
npm run build
```

## License

MIT — see [LICENSE](./LICENSE).
