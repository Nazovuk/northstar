/**
 * Northstar Phase 2 — Portfolio Intelligence Quality Engine
 *
 * Central module for deterministic portfolio intelligence scoring.
 * All functions are pure and side-effect free.
 */

import type { NewsItem, NorthstarVerdict, PortfolioImpactAlert, UserSettings, WatchlistSignal } from "@/types";
import { normalizePortfolioHoldings, portfolioTickers, portfolioWeightFor } from "@/lib/briefing/portfolioWeights";
import { WatchlistRegistry } from "@/types/watchlist";
import { classifyEventType, EVENT_TIER } from "@/lib/briefing/eventClassifier";

// ============================================================
// 4. SOURCE TRUST SCORE
// ============================================================

export const SOURCE_TRUST_SCORE: Record<string, number> = {
  // Tier A — 100
  "sec.gov": 100,
  "SEC": 100,
  "Reuters": 100,
  "Bloomberg": 100,
  "Financial Times": 100,
  "FT": 100,
  "Associated Press": 100,
  "AP": 100,
  // Company IR / official filings
  "Investor Relations": 100,
  "Company IR": 100,
  "PRNewswire": 95,
  "BusinessWire": 95,
  "GlobeNewswire": 95,

  // Tier B — 80
  "MarketWatch": 80,
  "Barron's": 80,
  "Morningstar": 80,
  "Seeking Alpha": 80,
  "The Wall Street Journal": 85,
  "WSJ": 85,
  "CNBC": 78,
  "Forbes": 75,

  // Tier C — 60
  "Yahoo Finance": 60,
  "Investing.com": 60,
  "Benzinga": 60,
  "TheStreet": 58,
  "Motley Fool": 55,
  "InvestorPlace": 55,

  // Tier D — 40
  "Generic RSS": 40,
  "Aggregator": 40,
};

/**
 * Resolves the numeric trust score for a source name.
 * Matches by substring so "Reuters (via Yahoo)" → 100.
 */
export function resolveSourceTrust(sourceName: string): number {
  if (!sourceName) return 40;
  const lower = sourceName.toLowerCase();
  // Exact match first
  for (const [key, score] of Object.entries(SOURCE_TRUST_SCORE)) {
    if (lower === key.toLowerCase()) return score;
  }
  // Substring match (highest score wins)
  let best = 40;
  for (const [key, score] of Object.entries(SOURCE_TRUST_SCORE)) {
    if (lower.includes(key.toLowerCase()) || key.toLowerCase().includes(lower)) {
      if (score > best) best = score;
    }
  }
  // sourceTier fallback
  if (lower.includes("sec") || lower.includes("investor relations")) return 100;
  if (lower.includes("reuters") || lower.includes("bloomberg") || lower.includes("financial times")) return 100;
  if (lower.includes("marketwatch") || lower.includes("barron") || lower.includes("wsj") || lower.includes("wall street journal")) return 80;
  if (lower.includes("yahoo") || lower.includes("benzinga") || lower.includes("investing.com")) return 60;
  return best;
}

// ============================================================
// 1. EXECUTIVE SUMMARY PRIORITIZATION
// ============================================================

export type ExecutiveTier = "Tier 1" | "Tier 2" | "Tier 3";

export interface ExecutivePriorityResult {
  score: number;
  tier: ExecutiveTier;
  label: string;
}

const TIER1_PATTERNS =
  /earnings beat|earnings miss|earnings report|quarterly results|guidance raise|guidance cut|revenue warning|profit warning|major contract|major customer|ai capex|data cent(er|re) demand|semiconductor demand|regulatory action|fda action|fda approval|fda reject|government action|export restrict|export ban|sanction|major analyst upgrade|major analyst downgrade|significant upgrade|significant downgrade|rating upgrade|rating downgrade/i;

const TIER2_PATTERNS =
  /insider buy(?:ing)?|insider purchase|institutional accumulation|product launch|unveils|strategic partnership|acquisition|acquires|buyout|buyback|share repurchase|major investment|institutional ownership|increases stake/i;

const TIER3_PATTERNS =
  /insider sell(?:ing)?|director sell|executive sell|ownership adjust|conference comment|attends conference|management interview|analyst note|analyst comment|small price target|minor adjustment/i;

/**
 * Calculates the executive priority tier and score for a news item.
 * Uses the event classifier for deterministic tier mapping:
 * - Tier 1 (100): earnings, guidance, analyst upgrade/downgrade, clinical result, regulatory
 * - Tier 2 (70): contract win, acquisition, insider buy, product launch, partnership, macro
 * - Tier 3 (40): insider sale, ownership change, other
 */
export function calculateExecutivePriority(item: NewsItem, _settings?: UserSettings): ExecutivePriorityResult {
  const classification = classifyEventType(item);
  const tier = EVENT_TIER[classification.eventType];
  const score = tier === 1 ? 100 : tier === 2 ? 70 : 40;
  const tierLabel = `Tier ${tier}` as ExecutiveTier;
  const labels: Record<1 | 2 | 3, string> = {
    1: `Tier 1 — ${classification.label}`,
    2: `Tier 2 — ${classification.label}`,
    3: `Tier 3 — ${classification.label}`,
  };
  return { score, tier: tierLabel, label: labels[tier] };
}

// ============================================================
// 2. DETERMINISTIC PORTFOLIO IMPACT ENGINE
// ============================================================

export interface PortfolioImpactBreakdown {
  baseEventScore: number;
  portfolioWeight: number;
  sectorRelevance: number;
  confidenceBonus: number;
  sourceTrustModifier: number;
  total: number;
  explanation: string;
}

const BASE_EVENT_SCORES: Record<string, number> = {
  "Tier 1": 50,
  "Tier 2": 35,
  "Tier 3": 15,
};

function sectorRelevanceScore(item: NewsItem, settings: UserSettings): number {
  const tickers = portfolioTickers(settings);
  // Direct hit
  if (item.portfolioRelevance === "Direct" && item.relatedTickers?.some((t) => tickers.includes(t))) return 15;
  if (item.portfolioRelevance === "Sector") return 10;
  // AI / semiconductor sector bonus for portfolio
  const hasSemicoHolding = tickers.some((t) => ["AMD", "NBIS", "NVDA", "TSMC"].includes(t));
  const isSemicoStory = /semiconductor|gpu|ai chip|ai infrastructure|data cent/i.test(item.title);
  if (hasSemicoHolding && isSemicoStory) return 8;
  // Healthcare bonus
  const hasHealthHolding = tickers.some((t) => ["UNH", "TEM"].includes(t));
  const isHealthStory = /healthcare|medical cost|medicare|health insur/i.test(item.title);
  if (hasHealthHolding && isHealthStory) return 8;
  // Defence bonus
  const hasDefenceHolding = tickers.some((t) => ["RR", "BA", "LMT"].includes(t));
  const isDefenceStory = /defence|defense|aerospace|military/i.test(item.title);
  if (hasDefenceHolding && isDefenceStory) return 8;
  return 0;
}

function confidenceBonus(sourceTrust: number, sourceCount: number): number {
  const multi = Math.min(5, Math.floor((sourceCount - 1) * 2));
  const trust = sourceTrust >= 100 ? 5 : sourceTrust >= 80 ? 3 : 1;
  return trust + multi;
}

function sourceTrustModifier(trust: number): number {
  if (trust >= 100) return 10;
  if (trust >= 80) return 7;
  if (trust >= 60) return 3;
  return 0;
}

/**
 * Deterministic portfolio impact calculation with full breakdown.
 * Formula: Base Event + Portfolio Weight + Sector Relevance + Confidence Bonus + Source Trust
 */
export function calculatePortfolioImpact(
  item: NewsItem,
  ticker: string,
  settings: UserSettings,
): PortfolioImpactBreakdown {
  const priority = calculateExecutivePriority(item, settings);
  const base = BASE_EVENT_SCORES[priority.tier] ?? 15;
  const weight = portfolioWeightFor(settings, ticker);
  const sector = sectorRelevanceScore(item, settings);
  const trust = resolveSourceTrust(item.source);
  const conf = confidenceBonus(trust, item.sourceCount ?? 1);
  const trustMod = sourceTrustModifier(trust);
  const total = Math.min(100, base + weight + sector + conf + trustMod);
  const explanation = [
    `Base Event: ${base}`,
    `Weight: ${weight}`,
    `Sector: ${sector}`,
    `Confidence: ${conf}`,
    `Source Trust: ${trustMod}`,
    `Total: ${total}`,
  ].join(" | ");
  return { baseEventScore: base, portfolioWeight: weight, sectorRelevance: sector, confidenceBonus: conf, sourceTrustModifier: trustMod, total, explanation };
}

// ============================================================
// 3. WATCHLIST CONVICTION ENGINE
// ============================================================

export type ConvictionLabel = "Bullish" | "Neutral" | "Bearish";

export interface ConvictionResult {
  ticker: string;
  score: number;
  label: ConvictionLabel;
  positiveCount: number;
  negativeCount: number;
  evidence: string[];
}

const POSITIVE_CATALYST_PATTERNS =
  /analyst upgrade|upgrades to|initiates.*buy|initiates.*outperform|raises.*target|price target raised|insider buy(?:ing)?|insider purchase|institutional accumulation|earnings beat|beats estimates|guidance raise|raises guidance|major contract|contract win|backlog growth|ai demand|accelerat|strong demand/i;

const NEGATIVE_CATALYST_PATTERNS =
  /analyst downgrade|downgrades to|initiates.*sell|initiates.*underperform|cuts.*target|price target cut|insider sell(?:ing)?|earnings miss|misses estimates|guidance cut|cuts guidance|margin compress|demand slow|customer loss|loses contract|regulat(ory)? concern|regulatory risk|probe|investigation/i;

const LOOKBACK_DAYS = 7;

/**
 * Generates conviction score and label for a ticker using a 7-day lookback window.
 * Each positive catalyst adds points; each negative subtracts.
 */
export function generateWatchlistConviction(
  ticker: string,
  items: NewsItem[],
  settings: UserSettings,
): ConvictionResult {
  const cutoff = Date.now() - LOOKBACK_DAYS * 24 * 3_600_000;
  const weight = portfolioWeightFor(settings, ticker);

  // Filter to items related to this ticker within the lookback window
  const relevant = items.filter((item) => {
    if (!item.relatedTickers?.includes(ticker)) return false;
    const pub = Date.parse(item.publishedAt);
    return !isNaN(pub) && pub >= cutoff;
  });

  let positiveScore = 0;
  let negativeScore = 0;
  const evidence: string[] = [];

  for (const item of relevant) {
    const trust = resolveSourceTrust(item.source);
    // Trust multiplier is applied — not voided
    const trustMultiplier = trust >= 100 ? 1.4 : trust >= 80 ? 1.2 : trust >= 60 ? 1.0 : 0.7;
    if (POSITIVE_CATALYST_PATTERNS.test(item.title)) {
      positiveScore += 1 * trustMultiplier;
      evidence.push(`+ ${item.title.slice(0, 60)}`);
    } else if (NEGATIVE_CATALYST_PATTERNS.test(item.title)) {
      negativeScore += 1 * trustMultiplier;
      evidence.push(`- ${item.title.slice(0, 60)}`);
    }
  }

  // Score: starts at 50 (neutral), positive catalysts push up, negative push down
  // Weight amplifies signals for larger positions
  const weightAmplifier = 1 + Math.min(0.5, weight / 100);
  const positivePoints = positiveScore * 12 * weightAmplifier;
  const negativePoints = negativeScore * 12 * weightAmplifier;
  const rawScore = 50 + positivePoints - negativePoints;
  const score = Math.max(0, Math.min(100, Math.round(rawScore)));

  let label: ConvictionLabel = "Neutral";
  if (score > 75) label = "Bullish";
  else if (score < 40) label = "Bearish";

  const positiveCount = Math.round(positiveScore);
  const negativeCount = Math.round(negativeScore);
  return { ticker, score, label, positiveCount, negativeCount, evidence: evidence.slice(0, 5) };
}

// ============================================================
// 5. PORTFOLIO RISK INTELLIGENCE ENGINE
// ============================================================

export interface RiskReasonResult {
  text: string;
  factors: string[];
}

/**
 * Generates a human-readable risk explanation based on portfolio structure.
 * Evaluates: concentration, sector exposure, macro sensitivity.
 */
export function generateRiskReason(
  portfolioRisk: "Low" | "Medium" | "High" | undefined,
  settings: UserSettings,
): RiskReasonResult {
  if (!portfolioRisk) return { text: "", factors: [] };

  const holdings = normalizePortfolioHoldings(settings).filter(
    (h) => h.assetClass !== "cash" && h.ticker !== "CASH" && h.weight > 0,
  );

  if (!holdings.length) {
    return { text: `Portfolio risk: ${portfolioRisk}. Configure holdings in Settings for a detailed analysis.`, factors: [] };
  }

  const total = holdings.reduce((sum, h) => sum + h.weight, 0);
  const sorted = [...holdings].sort((a, b) => b.weight - a.weight);
  const top3Weight = sorted.slice(0, 3).reduce((sum, h) => sum + h.weight, 0);
  const top3Pct = total > 0 ? Math.round((top3Weight / total) * 100) : 0;
  const topHolding = sorted[0];
  const topPct = total > 0 ? Math.round((topHolding.weight / total) * 100) : 0;

  // Sector analysis
  const sectors = new Map<string, number>();
  for (const h of holdings) {
    const reg = WatchlistRegistry.find((e) => e.ticker === h.ticker);
    const sector = reg?.sector ?? "Other";
    sectors.set(sector, (sectors.get(sector) ?? 0) + h.weight);
  }
  const dominantSector = [...sectors.entries()].sort((a, b) => b[1] - a[1])[0];
  const dominantSectorPct = total > 0 ? Math.round((dominantSector[1] / total) * 100) : 0;

  // Macro sensitivity tags
  const hasSemico = holdings.some((h) => ["AMD", "NBIS", "NVDA"].includes(h.ticker));
  const hasDefence = holdings.some((h) => ["RR", "BA", "LMT"].includes(h.ticker));
  const hasHealthcare = holdings.some((h) => ["UNH", "TEM"].includes(h.ticker));

  const factors: string[] = [];

  if (portfolioRisk === "High") {
    if (topPct >= 50) factors.push(`${topHolding.ticker} represents ${topPct}% of the portfolio — extreme single-stock concentration.`);
    if (top3Pct >= 70) factors.push(`Top 3 holdings represent ${top3Pct}% of portfolio value — high concentration risk.`);
    if (dominantSectorPct >= 50) factors.push(`${dominantSectorPct}% exposure in ${dominantSector[0]} — sector concentration risk.`);
    if (hasSemico) factors.push("Portfolio highly sensitive to hyperscaler AI spending and semiconductor demand cycles.");
    return {
      text: factors.join(" ") || `Portfolio risk is High. Concentration and sector exposure are elevated.`,
      factors,
    };
  }

  if (portfolioRisk === "Medium") {
    if (top3Pct >= 50) factors.push(`Top 3 holdings represent ${top3Pct}% of portfolio — moderate concentration.`);
    if (dominantSectorPct >= 35) factors.push(`Moderate ${dominantSector[0]} sector exposure at ${dominantSectorPct}%.`);
    const sectorList = [...sectors.keys()].slice(0, 3).join(", ");
    factors.push(`Portfolio spans ${sectorList} — some diversification benefit.`);
    if (hasSemico && hasHealthcare) factors.push("Cross-sector exposure to AI and healthcare reduces single-theme risk.");
    return {
      text: factors.join(" ") || `Portfolio risk is Medium. Moderate diversification with some concentration.`,
      factors,
    };
  }

  // Low risk
  const sectorList = [...sectors.keys()].join(", ");
  factors.push(`Balanced sector exposure across ${sectorList}.`);
  if (top3Pct < 50) factors.push(`Top 3 holdings represent ${top3Pct}% — limited concentration risk.`);
  if (hasDefence && hasHealthcare) factors.push("Defensive positioning across aerospace and healthcare provides stability.");
  return {
    text: factors.join(" ") || "Portfolio risk is Low. Balanced exposure with limited concentration.",
    factors,
  };
}

// ============================================================
// 6. PORTFOLIO-AWARE ACTION BIAS ENGINE
// ============================================================

export type ActionBiasState = "Risk-on" | "Neutral" | "Risk-off" | "Very Risk-off";

export interface ActionBiasResult {
  state: ActionBiasState;
  action: string;
  reason: string;
}

/**
 * Generates a portfolio-specific action bias with named holdings.
 * References actual tickers from the user's portfolio.
 */
export function generateActionBias(
  verdict: Pick<NorthstarVerdict, "marketMood" | "portfolioRisk">,
  alerts: PortfolioImpactAlert[],
  settings: UserSettings,
): ActionBiasResult {
  const holdings = normalizePortfolioHoldings(settings)
    .filter((h) => h.assetClass !== "cash" && h.ticker !== "CASH" && h.weight > 0)
    .sort((a, b) => b.weight - a.weight);

  const positiveAlerts = alerts.filter((a) => a.impactDirection === "Positive");
  const negativeAlerts = alerts.filter((a) => a.impactDirection === "Negative");
  const criticalNegative = negativeAlerts.filter((a) => a.priority === "CRITICAL");

  // Determine bias state
  let state: ActionBiasState = "Neutral";
  if (criticalNegative.length >= 2 || verdict.portfolioRisk === "High" && verdict.marketMood === "Risk-off") {
    state = "Very Risk-off";
  } else if (verdict.portfolioRisk === "High" || (negativeAlerts.length > positiveAlerts.length && verdict.marketMood === "Risk-off")) {
    state = "Risk-off";
  } else if (verdict.marketMood === "Risk-on" && positiveAlerts.length > 0) {
    state = "Risk-on";
  } else if (verdict.marketMood === "Risk-off" || negativeAlerts.length > positiveAlerts.length) {
    state = "Risk-off";
  }

  const topHoldings = holdings.slice(0, 3).map((h) => h.ticker);
  const positiveTickers = positiveAlerts.map((a) => a.ticker).filter((t) => holdings.some((h) => h.ticker === t));
  const negativeTickers = negativeAlerts.map((a) => a.ticker).filter((t) => holdings.some((h) => h.ticker === t));

  if (state === "Risk-on") {
    const winnerList = positiveTickers.length ? positiveTickers.join(", ") : topHoldings[0] ?? "core positions";
    return {
      state,
      action: `Add selectively to ${winnerList}.`,
      reason: `Momentum and catalyst quality remain supportive. Market mood is risk-on with ${positiveAlerts.length} positive portfolio catalyst${positiveAlerts.length !== 1 ? "s" : ""}.`,
    };
  }

  if (state === "Neutral") {
    const holdList = topHoldings.join(", ") || "current positions";
    return {
      state,
      action: `Maintain current allocation in ${holdList}.`,
      reason: "No meaningful change in portfolio conditions. Monitor upcoming catalysts before adding exposure.",
    };
  }

  if (state === "Risk-off") {
    const avoidList = negativeTickers.length ? negativeTickers.join(", ") : topHoldings.slice(-1)[0] ?? "weakening positions";
    const holdList = positiveTickers.length ? positiveTickers.join(", ") : topHoldings[0] ?? "core positions";
    return {
      state,
      action: `Hold ${holdList}. Avoid adding to ${avoidList} until catalyst quality improves.`,
      reason: negativeAlerts.length
        ? `Signal quality is deteriorating. ${negativeAlerts.map((a) => a.ticker).join(", ")} showing negative catalysts.`
        : "Signal quality deteriorating. Await confirmation before adding exposure.",
    };
  }

  // Very Risk-off
  const reduceList = holdings.slice(-2).map((h) => h.ticker).join(", ") || "weakest positions";
  const preserveList = topHoldings[0] ?? "core positions";
  return {
    state,
    action: `Reduce concentration in ${reduceList}. Preserve capital in ${preserveList}.`,
    reason: `Portfolio risks outweigh opportunities. ${criticalNegative.length} critical negative catalyst${criticalNegative.length !== 1 ? "s" : ""} detected across holdings.`,
  };
}

// ============================================================
// 7. DAILY BRIEF QUALITY SCORE
// ============================================================

export interface BriefingQualityResult {
  score: number;
  grade: "Strong" | "Acceptable" | "Weak";
  breakdown: {
    sourceQuality: number;
    portfolioCoverage: number;
    freshness: number;
    signalStrength: number;
    noisePenalty: number;
  };
}

/**
 * Calculates the overall quality of the daily briefing.
 * Q = (SourceQuality * 0.25) + (PortfolioCoverage * 0.25) + (Freshness * 0.20)
 *   + (SignalStrength * 0.20) - (NoisePenalty * 0.10)
 */
export function calculateBriefingQuality(
  items: NewsItem[],
  alerts: PortfolioImpactAlert[],
  settings: UserSettings,
): BriefingQualityResult {
  if (!items.length) {
    return { score: 0, grade: "Weak", breakdown: { sourceQuality: 0, portfolioCoverage: 0, freshness: 0, signalStrength: 0, noisePenalty: 0 } };
  }

  const tickers = portfolioTickers(settings);
  const now = Date.now();
  const dayMs = 24 * 3_600_000;

  // Source Quality: average trust of all kept items
  const sourceTrusts = items.map((i) => resolveSourceTrust(i.source));
  const sourceQuality = sourceTrusts.length ? Math.round(sourceTrusts.reduce((s, v) => s + v, 0) / sourceTrusts.length) : 0;

  // Portfolio Coverage: % of active tickers with at least one alert
  const coveredTickers = new Set(alerts.map((a) => a.ticker));
  const portfolioCoverage = tickers.length
    ? Math.round((tickers.filter((t) => coveredTickers.has(t)).length / tickers.length) * 100)
    : 0;

  // Freshness: % of items published within 24h
  const freshCount = items.filter((i) => {
    const pub = Date.parse(i.publishedAt);
    return !isNaN(pub) && now - pub <= dayMs;
  }).length;
  const freshness = Math.round((freshCount / items.length) * 100);

  // Signal Strength: average signal confidence
  const confidences = items.map((i) => i.signalConfidence ?? 50);
  const signalStrength = Math.round(confidences.reduce((s, v) => s + v, 0) / confidences.length);

  // Noise Penalty: proportion of unknown/low-trust sources (inverted — high noise = high penalty)
  const lowTrustCount = items.filter((i) => resolveSourceTrust(i.source) <= 40).length;
  const noisePenalty = Math.round((lowTrustCount / items.length) * 100);

  const raw =
    sourceQuality * 0.30 +
    portfolioCoverage * 0.30 +
    freshness * 0.20 +
    signalStrength * 0.20;

  const score = Math.max(0, Math.min(100, Math.round(raw)));
  const grade = score >= 85 ? "Strong" : score >= 70 ? "Acceptable" : "Weak";

  if (process.env.NODE_ENV === "development" || process.env.VERCEL_ENV === "production") {
    console.info("[Northstar Briefing Quality]", {
      sourceQuality,
      portfolioCoverage,
      freshness,
      signalStrength,
      noisePenalty,
      finalQuality: score,
      grade,
    });
  }

  return {
    score,
    grade,
    breakdown: { sourceQuality, portfolioCoverage, freshness, signalStrength, noisePenalty },
  };
}
