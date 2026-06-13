import { generateStructuredIntelligence } from "./lib/briefing/intelligence";
import { NewsItem, UserSettings } from "./types";
import { defaultSettings } from "./lib/mock-data/data";

const mockNews: NewsItem[] = [
  // A. Strong portfolio-specific signal: AMD export restriction / AI chip regulation
  {
    id: "test1",
    title: "US Commerce Dept signals potential export restrictions on AMD high-end AI chips",
    summary: "New regulations may limit advanced semiconductor sales to Middle Eastern markets, affecting near-term revenue projections.",
    region: "USA",
    category: "Regulatory",
    source: "Reuters",
    publishedAt: "10:00",
    originalLanguage: "en",
    displayLanguage: "tr",
    relevanceScore: 10,
    impactScore: 9,
    urgencyScore: 8,
    sourceReliabilityScore: 9, // Reliability boost = 9 * 1.5 = 13.5
    noiseScore: 0,
    portfolioRelevance: "Direct",
    relatedTickers: ["AMD"],
    finalScore: 95
  },
  // B. Sector-level signal: AI capex increase / data center demand
  {
    id: "test2",
    title: "Major hyperscalers announce 20% increase in AI data center CAPEX",
    summary: "Cloud providers are heavily investing in AI infrastructure, pointing to sustained demand for cooling and power systems.",
    region: "USA",
    category: "Technology",
    source: "Bloomberg",
    publishedAt: "11:00",
    originalLanguage: "en",
    displayLanguage: "tr",
    relevanceScore: 8,
    impactScore: 7,
    urgencyScore: 6,
    sourceReliabilityScore: 8, // Reliability boost = 8 * 1.5 = 12
    noiseScore: 1,
    portfolioRelevance: "Indirect", // Sector matched
    relatedTickers: [],
    finalScore: 80
  },
  // C. Generic market noise: "Markets mixed ahead of Fed speech"
  {
    id: "test3",
    title: "Markets mixed ahead of Fed speech",
    summary: "S&P 500 flat as investors await comments from Fed Chair.",
    region: "USA",
    category: "Markets",
    source: "Yahoo Finance",
    publishedAt: "12:00",
    originalLanguage: "en",
    displayLanguage: "tr",
    relevanceScore: 3,
    impactScore: 2,
    urgencyScore: 2,
    sourceReliabilityScore: 6, // Reliability boost = 6 * 1.5 = 9, base=50 (but it's not macro, sector, or portfolio, so base=0 -> suppress)
    noiseScore: 80,
    portfolioRelevance: "None",
    relatedTickers: [],
    finalScore: 30
  }
];

const settings: UserSettings = {
  ...defaultSettings,
  watchlist: ["AMD", "NVDA"],
  turkeyEnabled: true,
};

const result = generateStructuredIntelligence(mockNews, settings);

console.log(JSON.stringify(result, null, 2));
