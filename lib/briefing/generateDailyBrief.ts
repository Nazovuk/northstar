import { applyPortfolioRelevance } from "@/lib/filtering/portfolio";
import { deduplicateNews, filterAndScore, isClickbait } from "@/lib/filtering/score";
import { generatePortfolioSignals, generateSummary, generateVerdict, generateStructuredIntelligence } from "@/lib/briefing/intelligence";
import { fetchMarketPulse } from "@/lib/sources/marketData";
import { brief as mockBrief, defaultSettings } from "@/lib/mock-data/data";
import { fetchGoogleNews } from "@/lib/sources/googleNewsRss";
import { sourceConnectors } from "@/lib/sources";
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
  const settings = { ...defaultSettings, ...options?.settings };
  let rawItems: NewsItem[] = [];
  let sourceStatuses: SourceStatus[] = [];

  if (mode === "mock") {
    rawItems = mockBrief.news.map(i => ({ ...i, origin: i.origin ?? "mock" } as NewsItem));
    sourceStatuses = [mockStatus(rawItems.length), ...disabledStatuses()];
  } else {
    const live = await fetchGoogleNews(settings);
    rawItems = live.items.map(i => ({ ...i, origin: "live" } as NewsItem));
    sourceStatuses = [...live.statuses, ...disabledStatuses()];
    // No mock data in hybrid/production mode
  }

  const rawCount = rawItems.length;
  const portfolioApplied = applyPortfolioRelevance(rawItems, settings.watchlist || []);
  const settingsApplied = applySettings(portfolioApplied, settings);
  const deduplicated = deduplicateNews(settingsApplied);
  const scored = filterAndScore(settingsApplied);
  const kept = scored.filter((item) => item.classification !== "Ignore");
  const generatedAt = new Date().toISOString();
  const summary = generateSummary(kept, Math.min(7, settings.density === "Minimal" ? 3 : settings.density === "Detailed" ? 7 : 5));
  const portfolioSignals = settings.portfolioEnabled ? generatePortfolioSignals(kept, settings, mode === "mock" ? mockBrief.portfolioSignals : []) : [];
  const portfolioImpactAlerts = settings.portfolioEnabled ? import("@/lib/briefing/intelligence").then(m => m.generatePortfolioImpactAlerts(kept, settings)) : [];
  
  if (process.env.NODE_ENV === "development") {
    console.log("[Northstar Debug] Watchlist Received:", settings.watchlist);
    console.log("[Northstar Debug] Matched Tickers:", Array.from(new Set(kept.flatMap(i => i.relatedTickers ?? []))));
    console.log("[Northstar Debug] Portfolio Signal Count:", portfolioSignals.length);
  }

  const resolvedAlerts = await Promise.resolve(portfolioImpactAlerts);
  const structuredIntelligence = generateStructuredIntelligence(kept, settings, resolvedAlerts);
  const liveMarkets = await fetchMarketPulse();
  const duplicatesCollapsed = settingsApplied.length - deduplicated.length;
  const clickbaitIgnored = scored.filter((item) => isClickbait(item) && item.classification === "Ignore").length;
  const lowValueIgnored = scored.filter((item) => !isClickbait(item) && item.classification === "Ignore").length;


  return {
    mode,
    rawCount,
    filteredCount: kept.length,
    sourceStatuses,
    brief: {
      ...mockBrief,
      generatedAt,
      summary: summary.length ? summary : [{ whatHappened: "No material signal detected.", whyItMatters: "Market conditions are quiet.", portfolioImpact: "Neutral" }],
      structuredIntelligence,
      news: scored,
      portfolioSignals,
      portfolioImpactAlerts: resolvedAlerts,
      markets: settings.cryptoEnabled ? liveMarkets : liveMarkets.filter((ticker) => ticker.symbol !== "BTC-USD"),
      events: mockBrief.events.filter((event) =>
        ["UK", "USA", "Türkiye"].includes(event.country) ||
        (settings.watchlist || []).some((ticker) => event.event.toUpperCase().includes(ticker))
      ),
      regionalNews: {
        UK: kept.filter((item) => item.region === "UK").slice(0, settings.maxNewsPerSection),
        Türkiye: kept.filter((item) => item.region === "Türkiye").slice(0, settings.maxNewsPerSection),
        Dünya: kept.filter((item) => item.region === "Dünya").slice(0, settings.maxNewsPerSection),
      },
      stats: {
        scanned: rawCount,
        kept: kept.length,
        ignored: scored.filter((item) => item.classification === "Ignore").length,
        mustKnow: scored.filter((item) => item.classification === "Must Know").length,
      },
      verdict: generateVerdict(kept, liveMarkets),
      noiseSummary: { rawItemsScanned: rawCount, duplicatesCollapsed, lowValueIgnored, clickbaitIgnored, finalItemsShown: kept.length },
    },
  };
}
