# Northstar

Filtered market intelligence and daily briefing dashboard built with Next.js (`by BizneScope / Nazov Ventures`).

![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg) ![Build: Passing](https://img.shields.io/badge/Build-Passing-brightgreen.svg)

## Overview

- Aggregates market data, news sources, and macro signals into structured daily briefings.
- Evaluates portfolio health scores, concentration warnings, and decision bias rules in TypeScript.
- Provides dedicated views for the daily panel (`/`), archive (`/archive`), sources (`/sources`), and settings (`/settings`).

## Architecture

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
