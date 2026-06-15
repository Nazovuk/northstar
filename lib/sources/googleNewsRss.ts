import type { Language, NewsItem, SourceStatus, UserSettings } from "@/types";
import { fetchRssFeed } from "./rssClient";
import { WatchlistRegistry } from "@/types/watchlist";
import { newsAuthorityRejectionReason } from "@/lib/filtering/intelligenceQuality";
import { headlineQualityRejectionReason } from "@/lib/filtering/headlineQuality";
import { sourceAuthority } from "@/lib/sources/sourceAuthority";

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

const loggedSourceAssignments = new Set<string>();

function matchedPortfolioTickers(text: string, settings: UserSettings): string[] {
  const normalized = text.toLowerCase();
  return (settings.watchlist || []).filter((ticker) => {
    const entry = WatchlistRegistry.find((candidate) => candidate.ticker === ticker);
    if (new RegExp(`\\b${ticker}\\b`, "i").test(text)) return true;
    if (!entry) return false;
    return normalized.includes(entry.companyName.toLowerCase()) || entry.aliases.some((alias) => normalized.includes(alias.toLowerCase()));
  });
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

function normalizeItem(
  feed: GoogleFeed,
  raw: Awaited<ReturnType<typeof fetchRssFeed>>[number],
  index: number,
  settings: UserSettings,
  rejected: { clickbait: number; source: number },
): NewsItem | null {
  const title = cleanText(normalizeTitle(raw.title));
  const summary = cleanText(raw.description) || "Canlı RSS kaynağından alınan güncel haber sinyali.";
  const source = raw.source || feed.label;
  const authority = sourceAuthority(source);
  const authorityRejection = newsAuthorityRejectionReason({ title, summary, source });
  const headlineRejection = headlineQualityRejectionReason(title);
  if (authorityRejection || headlineRejection || authority.score <= 3) {
    if (headlineRejection) rejected.clickbait += 1;
    else rejected.source += 1;
    console.warn("[Northstar Source Authority] rejected item", { source, title, reason: authorityRejection ?? headlineRejection ?? authority.reason });
    if (headlineRejection) console.warn("[Northstar Headline Quality] rejected", { source, title, reason: headlineRejection });
    return null;
  }
  const assignmentKey = `${source}|${authority.tier}|${authority.score}`;
  if (!loggedSourceAssignments.has(assignmentKey)) {
    loggedSourceAssignments.add(assignmentKey);
    console.info("[Northstar Source Authority] assigned", { source, tier: authority.tier, score: authority.score, reason: authority.reason });
  }

  const relatedTickers = matchedPortfolioTickers(`${title} ${summary}`, settings);

  const direct = relatedTickers.length > 0;
  const portfolioFeedNoise = feed.isPortfolioInternal && !direct;
  return {
    id: `${feed.id}-${raw.id || index}`,
    title,
    summary,
    region: feed.region,
    category: relatedTickers.length ? "Markets" : feed.category,
    source,
    sourceTier: authority.tier,
    sourceAuthorityReason: authority.reason,
    sourceUrl: raw.link,
    url: raw.link,
    origin: "live",
    publishedAt: raw.publishedAt || new Date().toISOString(),
    originalLanguage: feed.language,
    displayLanguage: settings.language === "Turkish" ? "tr" : "en",
    relevanceScore: direct ? 8 : portfolioFeedNoise ? 2 : 5,
    impactScore: direct ? 7 : portfolioFeedNoise ? 2 : 5,
    urgencyScore: direct ? 6 : 5,
    sourceReliabilityScore: authority.score,
    noiseScore: direct ? 2 : portfolioFeedNoise ? 8 : 4,
    portfolioRelevance: direct ? "Direct" : ["Markets", "Macro", "Politics"].includes(feed.category) ? "Macro" : "Noise",
    relatedTickers,
    candidateTicker: feed.targetTicker,
  };
}

export async function fetchGoogleNews(settings: UserSettings): Promise<{ items: NewsItem[]; statuses: SourceStatus[]; qualityStats: { rejected: number; clickbaitRejected: number; sourceRejected: number } }> {
  const results = await Promise.all(feeds(settings).map(async (feed) => {
    const lastFetchTime = new Date().toISOString();
    try {
      const raw = await fetchRssFeed(googleUrl(feed.query, feed.language));
      const rejected = { clickbait: 0, source: 0 };
      const normalized = raw.map((item, index) => normalizeItem(feed, item, index, settings, rejected)).filter((item): item is NewsItem => item !== null);
      return {
        isPortfolioInternal: feed.isPortfolioInternal,
        items: normalized,
        rejected: raw.length - normalized.length,
        clickbaitRejected: rejected.clickbait,
        sourceRejected: rejected.source,
        status: { id: feed.id, name: feed.label, enabled: true, type: "RSS", status: "success", lastFetchTime, itemCount: raw.length } satisfies SourceStatus,
      };
    } catch (error) {
      return {
        isPortfolioInternal: feed.isPortfolioInternal,
        items: [],
        rejected: 0,
        clickbaitRejected: 0,
        sourceRejected: 0,
        status: { id: feed.id, name: feed.label, enabled: true, type: "RSS", status: "unavailable", lastFetchTime, itemCount: 0, error: error instanceof Error ? error.message : "RSS unavailable" } satisfies SourceStatus,
      };
    }
  }));
  
  return { 
    items: results.flatMap((result) => result.items), 
    statuses: results.filter(r => !r.isPortfolioInternal).map((result) => result.status),
    qualityStats: {
      rejected: results.reduce((total, result) => total + result.rejected, 0),
      clickbaitRejected: results.reduce((total, result) => total + result.clickbaitRejected, 0),
      sourceRejected: results.reduce((total, result) => total + result.sourceRejected, 0),
    },
  };
}
