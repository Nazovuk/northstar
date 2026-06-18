import { applyPortfolioRelevance } from "@/lib/filtering/portfolio";
import { deduplicateNews, filterAndScore, isClickbait } from "@/lib/filtering/score";
import { generatePortfolioDecisionEngine, generatePortfolioHealth, generateActionBiasV2 } from "@/lib/briefing/decisionEngine";
import { qualifyRegionalItems, qualifyTurkeyItems, suppressionReason } from "@/lib/filtering/intelligenceQuality";
import { generatePortfolioSignals, generatePortfolioImpactAlertsWithDiagnostics, generateSummary, generateVerdict, generateStructuredIntelligence, generateWatchlistSignals, generatePortfolioRadar } from "@/lib/briefing/intelligence";
import { isGenericImpactText } from "@/lib/briefing/portfolioImpactValidation";
import { specificConsequence } from "@/lib/filtering/intelligenceQuality";
import { fetchMarketPulse } from "@/lib/sources/marketData";
import { brief as mockBrief, defaultSettings } from "@/lib/mock-data/data";
import { fetchGoogleNews } from "@/lib/sources/googleNewsRss";
import { fetchVerifiedEconomicCalendar } from "@/lib/sources/economicCalendar";
import { sourceConnectors } from "@/lib/sources";
import { normalizePortfolioHoldings, portfolioTickers } from "@/lib/briefing/portfolioWeights";
import { calculateBriefingQuality } from "@/lib/briefing/phase2Engine";
import type { BriefGenerationResult, DataMode, NewsItem, SourceStatus, UserSettings } from "@/types";

export function resolveDataMode(mode?: string): DataMode {
  const candidate = mode ?? process.env.DATA_MODE ?? "hybrid";
  return candidate === "mock" || candidate === "live" || candidate === "hybrid" ? candidate : "hybrid";
}

function disabledStatuses(): SourceStatus[] {
  const now = new Date().toISOString();
  return sourceConnectors.map((source) => ({
    id: source.id,
    name: source.name,
    enabled: false,
    type: source.tier === "official" ? "official" : "API",
    status: "disabled",
    lastFetchTime: now,
    itemCount: 0,
  }));
}

function mockStatus(itemCount: number, fallback = false): SourceStatus {
  return {
    id: "northstar-mock",
    name: process.env.NODE_ENV === "production" ? "Fallback Dataset" : "Northstar Mock Dataset",
    enabled: true,
    type: "mock",
    status: fallback ? "fallback" : "success",
    lastFetchTime: new Date().toISOString(),
    itemCount,
  };
}

function applySettings(items: NewsItem[], settings: UserSettings): NewsItem[] {
  return items.filter((item) => {
    const isPortfolio = item.relatedTickers?.some((ticker) => (settings.watchlist || []).includes(ticker));
    if (isPortfolio) return true;
    
    const validCategory = settings.sectors.includes(item.category) || settings.themes.includes(item.category) || ["Macro", "Markets", "Politics"].includes(item.category);
    if (!validCategory) return false;

    if (!settings.turkeyEnabled && item.region === "Türkiye") return false;
    return item.region === "Dünya" || settings.countries.includes(item.region) || settings.regions.includes(item.region);
  });
}

export async function generateDailyBrief(options?: { mode?: DataMode; settings?: Partial<UserSettings> }): Promise<BriefGenerationResult> {
  const mode = resolveDataMode(options?.mode);
  const mergedSettings = { ...defaultSettings, ...options?.settings };
  const holdings = normalizePortfolioHoldings(mergedSettings);
  const settings: UserSettings = {
    ...mergedSettings,
    portfolioHoldings: holdings,
    watchlist: portfolioTickers({ ...mergedSettings, portfolioHoldings: holdings }),
  };
  let rawItems: NewsItem[] = [];
  let sourceStatuses: SourceStatus[] = [];
  let sourceQualityRejected = 0;
  let sourceClickbaitRejected = 0;
  let sourceAuthorityRejected = 0;

  if (mode === "mock") {
    rawItems = mockBrief.news.map(i => ({ ...i, origin: i.origin ?? "mock" } as NewsItem));
    sourceStatuses = [mockStatus(rawItems.length), ...disabledStatuses()];
  } else {
    const live = await fetchGoogleNews(settings);
    rawItems = live.items.map(i => ({ ...i, origin: "live" } as NewsItem));
    sourceStatuses = [...live.statuses, ...disabledStatuses()];
    sourceQualityRejected = live.qualityStats.rejected;
    sourceClickbaitRejected = live.qualityStats.clickbaitRejected;
    sourceAuthorityRejected = live.qualityStats.sourceRejected;
    // No mock data in hybrid/production mode
  }

  const rawCount = rawItems.length;
  const portfolioApplied = applyPortfolioRelevance(rawItems, settings.watchlist || []);
  const settingsApplied = applySettings(portfolioApplied, settings);
  const deduplicated = deduplicateNews(settingsApplied);
  const scored = filterAndScore(deduplicated);
  const kept = scored.filter((item) => item.classification !== "Ignore");
  const qualifiedRegional = qualifyRegionalItems(kept);
  const qualifiedTurkey = qualifyTurkeyItems(scored, Math.min(3, settings.maxNewsPerSection));
  const rawTurkeyItems = rawItems.filter((item) => item.region === "Türkiye").length;
  const settingsTurkeyItems = settingsApplied.filter((item) => item.region === "Türkiye").length;
  const deduplicatedTurkeyItems = deduplicated.filter((item) => item.region === "Türkiye").length;
  const qualitySuppressedTurkeyItems = kept.filter((item) => item.region === "Türkiye" && suppressionReason(item)).length;
  const finalTurkeyItems = qualifiedTurkey.length;
  console.info("[Northstar Türkiye Diagnostics]", {
    rawItemsReceived: rawTurkeyItems,
    duplicateRemovals: settingsTurkeyItems - deduplicatedTurkeyItems,
    qualitySuppressions: qualitySuppressedTurkeyItems,
    finalItemsRetained: finalTurkeyItems,
  });
  const generatedAt = new Date().toISOString();
  const portfolioSignals = settings.portfolioEnabled ? generatePortfolioSignals(kept, settings, mode === "mock" ? mockBrief.portfolioSignals : []) : [];
  const portfolioImpactResult = settings.portfolioEnabled
    ? generatePortfolioImpactAlertsWithDiagnostics(kept, settings)
    : { alerts: [], diagnostics: [] };
  
  if (process.env.NODE_ENV === "development") {
    console.log("[Northstar Debug] Watchlist Received:", settings.watchlist);
    console.log("[Northstar Debug] Matched Tickers:", Array.from(new Set(kept.flatMap(i => i.relatedTickers ?? []))));
    console.log("[Northstar Debug] Portfolio Signal Count:", portfolioSignals.length);
  }

  const resolvedAlerts = portfolioImpactResult.alerts;
  const summary = generateSummary(
    kept,
    settings,
    settings.density === "Minimal" ? 3 : settings.density === "Detailed" ? 5 : 4,
    resolvedAlerts.map((alert) => alert.whatHappened),
  );
  const watchlistSignals = generateWatchlistSignals(kept, settings, [...resolvedAlerts.map((alert) => alert.whatHappened), ...summary.map((item) => item.whatHappened)]);
  const promotedTickers = new Set([...resolvedAlerts.map((alert) => alert.ticker), ...summary.flatMap((item) => item.relatedTickers ?? [])]);
  const structuredIntelligence = generateStructuredIntelligence(kept, settings, resolvedAlerts, summary.map((item) => item.whatHappened), promotedTickers, watchlistSignals.map((item) => item.headline));
  const liveMarkets = await fetchMarketPulse();
  const calendar = await fetchVerifiedEconomicCalendar();
  const duplicatesCollapsed = settingsApplied.length - deduplicated.length;
  const clickbaitIgnored = sourceClickbaitRejected + settingsApplied.filter(isClickbait).length;
  const qualitySuppressed = kept.filter((item) => suppressionReason(item)).length;
  const lowValueIgnored = scored.filter((item) => !isClickbait(item) && item.classification === "Ignore").length + qualitySuppressed;
  const genericImpactIgnored = kept.filter((item) => isGenericImpactText(specificConsequence(item) ?? "")).length;
  const tickerMismatchIgnored = kept.filter((item) => item.candidateTicker && !item.relatedTickers?.includes(item.candidateTicker)).length;


  // World News: build with diagnostic logging and macro fallback
  const worldRaw = scored.filter((item) => item.region === "Dünya");
  const worldFiltered = qualifiedRegional.filter((item) => item.region === "Dünya");
  console.info("[Northstar World News]", {
    WORLD_RAW: worldRaw.length,
    WORLD_FILTERED: worldFiltered.length,
    WORLD_FINAL: Math.min(worldFiltered.length, settings.maxNewsPerSection),
  });

  // Fallback: if filtered world list is empty but raw macro items exist, show best quality macro
  const worldFinal: typeof worldFiltered = worldFiltered.length > 0
    ? worldFiltered.slice(0, settings.maxNewsPerSection)
    : worldRaw
        .filter((item) => item.sourceTier !== "unknown" && !suppressionReason(item))
        .sort((a, b) => (b.finalScore ?? 0) - (a.finalScore ?? 0))
        .slice(0, settings.maxNewsPerSection);

  const portfolioDecisions = generatePortfolioDecisionEngine(settings, resolvedAlerts, kept, rawItems);
  const portfolioHealth = generatePortfolioHealth(portfolioDecisions, settings);
  const portfolioGuidance = generateActionBiasV2(portfolioDecisions);

  return {
    mode,
    rawCount,
    filteredCount: kept.length,
    sourceStatuses,
    brief: {
      ...mockBrief,
      generatedAt,
      summary,
      watchlistSignals,
      portfolioDiagnostics: portfolioImpactResult.diagnostics,
      portfolioRadar: generatePortfolioRadar(settings, kept, resolvedAlerts),
      portfolioDecisions,
      portfolioHealth,
      portfolioGuidance,
      structuredIntelligence,
      news: scored,
      portfolioSignals,
      portfolioImpactAlerts: resolvedAlerts,
      markets: settings.cryptoEnabled ? liveMarkets : liveMarkets.filter((ticker) => ticker.symbol !== "BTC-USD"),
      events: calendar.events,
      calendarDiagnostics: calendar.diagnostics,
      regionalNews: {
        UK: qualifiedRegional.filter((item) => item.region === "UK").slice(0, settings.maxNewsPerSection),
        Türkiye: qualifiedTurkey,
        Dünya: worldFinal,
      },
      stats: {
        scanned: rawCount,
        kept: kept.length,
        ignored: scored.filter((item) => item.classification === "Ignore").length,
        mustKnow: scored.filter((item) => item.classification === "Must Know").length,
      },
      verdict: generateVerdict(kept, liveMarkets, mockBrief.intelligenceStates?.find((state) => state.id === "risk")?.value, settings, resolvedAlerts),
      noiseSummary: { rawItemsScanned: rawCount, duplicatesCollapsed, lowValueIgnored, clickbaitIgnored, qualitySuppressed: qualitySuppressed + sourceQualityRejected, genericImpactIgnored, lowAuthorityIgnored: sourceAuthorityRejected, tickerMismatchIgnored, finalItemsShown: qualifiedRegional.length },
      briefingQuality: calculateBriefingQuality(kept, resolvedAlerts, settings).score,
    },
  };
}
