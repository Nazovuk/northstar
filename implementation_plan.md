# Northstar Phase 2.6 – Signal Quality & False Positive Cleanup

This plan addresses all quality, reasoning, and false-positive issues in the intelligence engine to bring it to institutional standards.

## User Review Required

Please review the **Duplicate Intelligence Audit (Part 7)** and provide feedback on the recommendation before implementation begins. 

## Proposed Changes

### Part 1: Watchlist Integrity (CRITICAL)
- **File**: `lib/briefing/intelligence.ts`
- **Change**: Enforce strict watchlist checking at the very beginning of the loop in `generatePortfolioImpactAlerts`. If a ticker is evaluated but not explicitly in `settings.watchlist`, it will be skipped entirely. 

### Part 2: Critical Alert Abuse (New Severity Framework)
- **File**: `lib/briefing/intelligence.ts`
- **Change**: Replace regex-based `strengthLabel` heuristics with a strict severity classification system applied *before* scoring.
  - **CRITICAL**: Export bans, Regulatory shutdowns, Accounting fraud, Delisting risk, Bankruptcy risk, Government intervention, Massive earnings collapse, Supply chain disruption.
  - **HIGH**: Earnings miss/beat, Major guidance change, Large acquisition, Major customer loss, Large insider transaction.
  - **MEDIUM**: Analyst upgrades/downgrades, Moderate guidance changes, Product launches.
  - **LOW**: Everything else.
- The `strengthValue` (0-100) will be determined purely by this severity framework.

### Part 3: False Positive Elimination
- **File**: `lib/briefing/intelligence.ts`
- **Change**: Update the scoring formula in `generatePortfolioImpactAlerts`:
  - `score = (relevance * 0.50) + (strength * 0.35) + (confidence * 0.15)`
- **Change**: Hard suppression: `if (relevance < 60) { return null; /* suppress */ }`

### Part 4: Directional Logic Fix
- **File**: `lib/briefing/intelligence.ts` & `types/index.ts`
- **Change**: Restrict impact wording to exactly `Positive`, `Negative`, or `Neutral`. Delete invalid strings like "Direct neutral pressure".

### Part 5: Structured Intelligence Quality
- **File**: `lib/briefing/intelligence.ts`
- **Change**: Create a strict banned phrases array.
- **Change**: Add a validator in `mapToStructuredItem` that rejects any item whose `whyItMatters` or `watchNext` exactly matches or contains generic variations of the banned phrases.
- **Change**: Update the heuristic fallbacks to ensure every item distinctly answers: *What changed?*, *Why does it matter?*, and *How does it affect the holding?* (If it can't, it suppresses).

### Part 6: HTML Sanitization
- **File**: `lib/briefing/intelligence.ts`
- **Change**: Build a global sanitizer utility that decodes HTML entities (`&nbsp;`, `&amp;`, etc.) and strips all HTML tags (`<div>`, `<br>`, etc.). Apply this globally to all text fields (`whatHappened`, `whyItMatters`, `portfolioImpact`, etc.) before yielding.

### Part 7: Duplicate Intelligence Audit & Recommendation
Currently, the dashboard has three distinct areas displaying overlapping intelligence:
1. **Portfolio Impact Alerts**: Explicit alerts for direct portfolio impacts.
2. **Portfolio Signals (Intelligence States)**: Cards rendering the same direct portfolio events.
3. **Structured Intelligence (Portföy & Piyasalar)**: Bulleted lists rendering the same direct portfolio events.

**Overlap identified:**
A major news event for `AMD` will currently appear in *all three* locations simultaneously.

**Recommendation:**
1. **Portfolio Impact Alerts** should remain the authoritative source for high-severity, direct portfolio events (`score >= 75`).
2. **Structured Intelligence** should automatically exclude any item that has already been promoted to a Portfolio Impact Alert. It should serve as the catch-all for Indirect, Sector, and Macro intelligence, plus Medium/Low severity direct impacts.
3. **Portfolio Signals (Intelligence States)** should be deprecated or repurposed purely for quantitative/technical signals (e.g., RSI, Volatility, Options Flow) rather than news/events, as news is now perfectly handled by the other two components. *For this phase, I recommend hiding/removing the Portfolio Signals row to maximize information density.*

### Part 8: Signal Quality Audit 
- **Change**: I will write a script (`test-signal-quality.ts`) to run the engine over the live/mock feed, apply the PM test ("Would a professional PM care?"), output the report, and verify the suppression mechanics.

### Part 9: Verification
- Run `npm run typecheck` and `npm run build`.
- Validate logic against the live test feed and output the final requested deliverable (Before vs After, Suppressed alerts, Severity distribution).
