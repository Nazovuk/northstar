import type { Language, NewsItem, SourceStatus, UserSettings } from "@/types";
import { fetchRssFeed } from "./rssClient";

interface GoogleFeed {
  id: string;
  label: string;
  query: string;
  region: NewsItem["region"];
  category: string;
  language: Language;
}

function googleUrl(query: string, language: Language): string {
  const locale = language === "tr" ? "hl=tr&gl=TR&ceid=TR:tr" : "hl=en-GB&gl=GB&ceid=GB:en";
  return `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&${locale}`;
}

function feeds(settings: UserSettings): GoogleFeed[] {
  const portfolioQuery = settings.portfolio.map((p) => `"${p.ticker}"`).join(" OR ");
  return [
    { id: "google-uk", label: "Google News · UK", query: "UK economy OR UK politics when:1d", region: "UK", category: "Politics", language: "en" },
    { id: "google-tr", label: "Google News · Türkiye", query: "Türkiye ekonomi OR TCMB OR Borsa İstanbul when:1d", region: "Türkiye", category: "Macro", language: "tr" },
    { id: "google-world", label: "Google News · Dünya", query: "world economy geopolitics when:1d", region: "Dünya", category: "Politics", language: "en" },
    { id: "google-markets", label: "Google News · Piyasalar", query: "global markets stocks bonds oil when:1d", region: "Dünya", category: "Markets", language: "en" },
    { id: "google-portfolio", label: "Google News · Portföy", query: `${portfolioQuery} stock when:7d`, region: "USA", category: "Markets", language: "en" },
  ];
}

function normalizeTitle(title: string): string {
  return title.replace(/\s+-\s+[^-]+$/, "").trim();
}

function normalizeItem(feed: GoogleFeed, raw: Awaited<ReturnType<typeof fetchRssFeed>>[number], index: number, settings: UserSettings): NewsItem {
  const title = normalizeTitle(raw.title);
  const relatedTickers = settings.portfolio.map(p => p.ticker).filter((ticker) => new RegExp(`\\b${ticker}\\b`, "i").test(title));
  const direct = relatedTickers.length > 0;
  const portfolioFeedNoise = feed.id === "google-portfolio" && !direct;
  return {
    id: `${feed.id}-${raw.id || index}`,
    title,
    summary: raw.description || "Canlı RSS kaynağından alınan güncel haber sinyali.",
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
    portfolioRelevance: direct ? "Direct" : feed.category === "Markets" ? "Macro" : "Noise",
    relatedTickers,
  };
}

export async function fetchGoogleNews(settings: UserSettings): Promise<{ items: NewsItem[]; statuses: SourceStatus[] }> {
  const results = await Promise.all(feeds(settings).map(async (feed) => {
    const lastFetchTime = new Date().toISOString();
    try {
      const raw = await fetchRssFeed(googleUrl(feed.query, feed.language));
      return {
        items: raw.map((item, index) => normalizeItem(feed, item, index, settings)),
        status: { id: feed.id, name: feed.label, enabled: true, type: "RSS", status: "success", lastFetchTime, itemCount: raw.length } satisfies SourceStatus,
      };
    } catch (error) {
      return {
        items: [],
        status: { id: feed.id, name: feed.label, enabled: true, type: "RSS", status: "unavailable", lastFetchTime, itemCount: 0, error: error instanceof Error ? error.message : "RSS unavailable" } satisfies SourceStatus,
      };
    }
  }));
  return { items: results.flatMap((result) => result.items), statuses: results.map((result) => result.status) };
}
