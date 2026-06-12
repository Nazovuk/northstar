import type { Language, NewsItem, SourceStatus, UserSettings } from "@/types";
import { fetchRssFeed } from "./rssClient";
import { WatchlistRegistry } from "@/types/watchlist";

interface GoogleFeed {
  id: string;
  label: string;
  query: string;
  region: NewsItem["region"];
  category: string;
  language: Language;
  targetTicker?: string;
  isPortfolioInternal?: boolean;
}

function googleUrl(query: string, language: Language): string {
  const locale = language === "tr" ? "hl=tr&gl=TR&ceid=TR:tr" : "hl=en-GB&gl=GB&ceid=GB:en";
  return `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&${locale}`;
}

function feeds(settings: UserSettings): GoogleFeed[] {
  const baseFeeds: GoogleFeed[] = [
    { id: "google-uk", label: "Google News · UK", query: "UK economy OR UK politics when:1d", region: "UK", category: "Politics", language: "en" },
    { id: "google-tr", label: "Google News · Türkiye", query: "Türkiye ekonomi OR TCMB OR Borsa İstanbul when:1d", region: "Türkiye", category: "Macro", language: "tr" },
    { id: "google-world", label: "Google News · Dünya", query: "world economy geopolitics when:1d", region: "Dünya", category: "Politics", language: "en" },
    { id: "google-markets", label: "Google News · Piyasalar", query: "global markets stocks bonds oil when:1d", region: "Dünya", category: "Markets", language: "en" },
  ];

  if (settings.portfolioEnabled && settings.watchlist && settings.watchlist.length > 0) {
    const portfolioFeeds: GoogleFeed[] = settings.watchlist.map((ticker) => {
      const reg = WatchlistRegistry.find(w => w.ticker === ticker);
      const company = reg ? reg.companyName : ticker;
      let query: string;
      if (reg) {
        query = `"${ticker} stock" OR "${company} stock" OR "${company} Inc" OR "NASDAQ ${ticker}" OR "NYSE ${ticker}" OR "${ticker} earnings" OR "${company} earnings" when:7d`;
      } else {
        query = `"${ticker} stock" OR "${ticker} earnings" OR "${ticker} shares" OR "NASDAQ ${ticker}" OR "NYSE ${ticker}" when:7d`;
      }
      return {
        id: `google-portfolio-${ticker}`,
        label: `Google News · ${ticker}`,
        query,
        region: "USA" as NewsItem["region"],
        category: "Markets",
        language: "en" as Language,
        targetTicker: ticker,
        isPortfolioInternal: true
      };
    });
    return [...baseFeeds, ...portfolioFeeds];
  }

  return baseFeeds;
}

function normalizeTitle(title: string): string {
  return title.replace(/\s-\s[^-]+$/, "");
}

function cleanText(text: string): string {
  if (!text) return "";
  const decoded = text
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/&#x27;/g, "'")
    .replace(/&#39;/g, "'");
  return decoded.replace(/<[^>]*>?/gm, "").trim();
}

import { WatchlistRegistry } from "@/types/watchlist";

function normalizeItem(feed: GoogleFeed, raw: Awaited<ReturnType<typeof fetchRssFeed>>[number], index: number, settings: UserSettings): NewsItem {
  const title = cleanText(normalizeTitle(raw.title));
  const summaryText = cleanText(raw.description);
  const fullText = `${title} ${summaryText}`;
  
  let relatedTickers = (settings.watchlist || []).filter((ticker) => {
    const entry = WatchlistRegistry.find(w => w.ticker === ticker);
    const names = [ticker];
    if (entry) {
      names.push(entry.companyName);
      if (entry.aliases) names.push(...entry.aliases);
    }
    return names.some(name => new RegExp(`\\b${name}\\b`, "i").test(fullText));
  });
  
  const explicitMatch = relatedTickers.length > 0;
  
  if (feed.targetTicker && !relatedTickers.includes(feed.targetTicker)) {
    relatedTickers.push(feed.targetTicker);
  }

  const direct = explicitMatch;
  const portfolioFeedNoise = feed.isPortfolioInternal && !explicitMatch;
  return {
    id: `${feed.id}-${raw.id || index}`,
    title,
    summary: cleanText(raw.description) || "Canlı RSS kaynağından alınan güncel haber sinyali.",
    region: feed.region,
    category: relatedTickers.length ? "Markets" : feed.category,
    source: raw.source || feed.label,
    sourceTier: "major",
    sourceUrl: raw.link,
    url: raw.link,
    origin: "live",
    publishedAt: raw.publishedAt || new Date().toISOString(),
    originalLanguage: feed.language,
    displayLanguage: settings.language === "Turkish" ? "tr" : "en",
    relevanceScore: direct ? 8 : portfolioFeedNoise ? 2 : 5,
    impactScore: direct ? 7 : portfolioFeedNoise ? 2 : 5,
    urgencyScore: direct ? 6 : 5,
    sourceReliabilityScore: 8,
    noiseScore: direct ? 2 : portfolioFeedNoise ? 8 : 4,
    portfolioRelevance: direct ? "Direct" : ["Markets", "Macro", "Politics"].includes(feed.category) ? "Macro" : "Noise",
    relatedTickers,
  };
}

export async function fetchGoogleNews(settings: UserSettings): Promise<{ items: NewsItem[]; statuses: SourceStatus[] }> {
  const results = await Promise.all(feeds(settings).map(async (feed) => {
    const lastFetchTime = new Date().toISOString();
    try {
      const raw = await fetchRssFeed(googleUrl(feed.query, feed.language));
      return {
        isPortfolioInternal: feed.isPortfolioInternal,
        items: raw.map((item, index) => normalizeItem(feed, item, index, settings)),
        status: { id: feed.id, name: feed.label, enabled: true, type: "RSS", status: "success", lastFetchTime, itemCount: raw.length } satisfies SourceStatus,
      };
    } catch (error) {
      return {
        isPortfolioInternal: feed.isPortfolioInternal,
        items: [],
        status: { id: feed.id, name: feed.label, enabled: true, type: "RSS", status: "unavailable", lastFetchTime, itemCount: 0, error: error instanceof Error ? error.message : "RSS unavailable" } satisfies SourceStatus,
      };
    }
  }));
  
  return { 
    items: results.flatMap((result) => result.items), 
    statuses: results.filter(r => !r.isPortfolioInternal).map((result) => result.status) 
  };
}
