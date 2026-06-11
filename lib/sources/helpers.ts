import type { NewsItem, SourceConnector, SourceTier } from "@/types";

export function mockConnector(id: string, name: string, tier: SourceTier, items: NewsItem[]): SourceConnector {
  return { id, name, tier, async fetchNews() { return items.map((item) => ({ ...item, source: name, sourceTier: tier })); } };
}

export function mockNews(overrides: Partial<NewsItem> & Pick<NewsItem, "id" | "title" | "summary" | "region" | "category">): NewsItem {
  return {
    source: "Unknown",
    publishedAt: new Date().toISOString(),
    originalLanguage: "en",
    displayLanguage: "tr",
    relevanceScore: 6,
    impactScore: 6,
    urgencyScore: 5,
    sourceReliabilityScore: 5,
    noiseScore: 1,
    ...overrides,
  };
}
