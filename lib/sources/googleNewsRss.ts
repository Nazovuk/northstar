import type { Language, NewsItem, SourceStatus, UserSettings } from "@/types";
import { fetchRssFeed } from "./rssClient";
import { WatchlistRegistry } from "@/types/watchlist";
import { newsAuthorityRejectionReason } from "@/lib/filtering/intelligenceQuality";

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

interface SourceAuthority {
  tier: NonNullable<NewsItem["sourceTier"]>;
  score: number;
  reason: string;
}

const highAuthority = /reuters|bloomberg|financial times|wall street journal|cnbc|marketwatch|sec\b|investor relations|gov\.uk|tcmb|bist|hazine|anadolu ajansı|anadolu agency|ekonomim|kap\b|cnbc-e|foreks|bloomberght/i;
const mediumAuthority = /yahoo finance|investing\.com|the guardian|bbc|business standard|proactive investors|proactive financial news|cnn türk|the economic times|marketbeat|investor's business daily|zacks investment research|tikr\.com/i;
const lowAuthority = /seeking alpha|stocktwits|benzinga|motley fool|msn|tradingview/i;
const loggedSourceAssignments = new Set<string>();

function sourceAuthority(source: string): SourceAuthority {
  const sourceName = source.trim().toLowerCase();
  const isDunya = sourceName === "dünya" || sourceName.startsWith("dünya gazetesi");
  if (highAuthority.test(source) || isDunya) return { tier: /sec\b|investor relations|gov\.uk|tcmb|bist|hazine|kap\b/i.test(source) ? "official" : "major", score: /sec\b|investor relations|gov\.uk|tcmb|bist|hazine|kap\b/i.test(source) ? 10 : 9, reason: "recognised official or high-authority editorial source" };
  if (mediumAuthority.test(source)) return { tier: "specialist", score: 6, reason: "recognised medium-authority editorial or financial source" };
  if (lowAuthority.test(source)) return { tier: "unknown", score: 2, reason: "low-authority, contributor, syndicated, or community-prone source" };
  return { tier: "unknown", score: 3, reason: "publisher is not present in the source authority registry" };
}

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

function normalizeItem(feed: GoogleFeed, raw: Awaited<ReturnType<typeof fetchRssFeed>>[number], index: number, settings: UserSettings): NewsItem | null {
  const title = cleanText(normalizeTitle(raw.title));
  const summary = cleanText(raw.description) || "Canlı RSS kaynağından alınan güncel haber sinyali.";
  const source = raw.source || feed.label;
  const authority = sourceAuthority(source);
  const authorityRejection = newsAuthorityRejectionReason({ title, summary, source });
  if (authorityRejection || authority.score <= 3) {
    console.warn("[Northstar Source Authority] rejected low-authority item", { source, title, reason: authorityRejection ?? authority.reason });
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

export async function fetchGoogleNews(settings: UserSettings): Promise<{ items: NewsItem[]; statuses: SourceStatus[] }> {
  const results = await Promise.all(feeds(settings).map(async (feed) => {
    const lastFetchTime = new Date().toISOString();
    try {
      const raw = await fetchRssFeed(googleUrl(feed.query, feed.language));
      return {
        isPortfolioInternal: feed.isPortfolioInternal,
        items: raw.map((item, index) => normalizeItem(feed, item, index, settings)).filter((item): item is NewsItem => item !== null),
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
