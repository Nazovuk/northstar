# Northstar Executive Intelligence Panel - Handover Document

## Project Path
`/Users/nazov1907/Documents/Northstar`

## Core Architecture

Northstar is a local-first, server-rendered Next.js intelligence dashboard designed for executive decision support. It filters, scores, and categorizes information to minimize noise and highlight actionable signals.

### Routes
- `/` - Main Dashboard
- `/settings` - Taxonomy, Watchlist, and Reading Preferences
- `/sources` - Source Management and Diagnostics
- `/archive` - Daily Briefing Archives

### API Routes
- `POST /api/brief/generate` - Invokes the scoring engine and live fetching, returning `BriefGenerationResult`.
- `GET /api/cron/daily-brief` - Automated trigger endpoint for background processing.

### DATA_MODE Behaviour
Northstar operates in three modes (`DATA_MODE` env var or API override):
1. **`mock`**: Uses isolated local test data (`lib/mock-data/data.ts`) with forced failure states for UI testing.
2. **`live`**: Fully relies on live Google News RSS fetching. Returns strict "unavailable" on network failures.
3. **`hybrid`** (Default): Fetches live data but smoothly falls back to mock data if no signals are returned or network requests fail.

## v1.1 Product Refinement Sprint Highlights

The v1.1 sprint shifted Northstar from a "filtered RSS reader" into a true **executive intelligence panel**.

### 1. Sticky Header & Dashboard Hierarchy
The purely aesthetic hero section was removed. In its place is a highly functional Sticky Header that persists while scrolling. It contains:
- The **Market Pulse** (FTSE100, S&P500, Nasdaq, BIST100, Brent, Gold, Bitcoin, GBP/USD, EUR/USD, USD/TRY).
- **Intelligence States** for key macro risks (Risk Appetite, AI Infrastructure, Energy Risk, UK Economy, Geopolitical Risk), driven by color-coded badges (e.g. `Healthy`, `Elevated`).

The dashboard content was rigorously reprioritized to prioritize analysis over region:
`Sticky Header -> Verdict -> Summary -> Portfolio -> Calendar -> Regional News -> Noise`

### 2. Watchlist Registry
Ticker matching is no longer a rudimentary string match. `types/watchlist.ts` introduces a local `WatchlistRegistry`. 
Entities like `AMD` or `Tempus AI` are registered with `aliases` and `keywords`. The engine (`lib/filtering/portfolio.ts`) intelligently scans text for these aliases and keywords, increasing capture accuracy without creating false positives.

### 3. Redesigned Intelligence Summary
The summary engine now demands interpretation rather than headline repetition. The UI structurally enforces:
- **What Happened:** The core event.
- **Why It Matters:** The macroeconomic or sector thesis.
- **Portfolio Impact:** Direct or indirect effects on the registered Watchlist.

### 4. Taxonomy Separation
Settings were vastly expanded to allow independent searching, adding, and removing across four distinct axes:
- **Regions:** (North America, Europe, Asia Pacific, Middle East, Latin America)
- **Countries:** (UK, Türkiye, USA, Canada, Japan, China, India, Australia)
- **Sectors:** (Semiconductors, Healthcare, Energy, Defence, Financials, Industrial, Technology)
- **Themes:** (AI, Robotics, Inflation, Interest Rates, Elections, Geopolitics, Space, Crypto, Nuclear, Biotech, Football, Formula 1)

### 5. Source Priorities
Source management is no longer a simple binary. Sources can be assigned a `Priority` (`High`, `Medium`, `Low`) via the UI on `/sources`. 
The scoring engine (`lib/filtering/score.ts`) reads these priorities from `localStorage`. High priority sources inject an additional reliability weight to the item's `finalScore`, altering the ranking of intelligence items.

## Verification Results
- **TypeScript:** Strict typechecking passed with no errors following complex model migrations.
- **Build:** `next build` executed cleanly in under 3 seconds, correctly statically generating the application routes.
- **Dependencies:** Build stalls resolved via `optimizePackageImports` for `lucide-react`.

## Next Recommended Steps
- Consider replacing the static `WatchlistRegistry` array with a SQLite or Sanity backend.
- Introduce actual historical trend charts to the Market Pulse.
- Expand `lib/sources` beyond Google News RSS to include structured API ingestion (e.g. EDGAR, Alpha Vantage).
