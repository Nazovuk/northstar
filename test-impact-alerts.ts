import { generatePortfolioImpactAlerts } from "./lib/briefing/intelligence.ts";
import { NewsItem, UserSettings } from "./types/index.ts";

const mockNews: NewsItem[] = [
  // Case A: Direct Critical Alert (relevance: 100, strength: Critical)
  {
    id: "news-amd-1",
    title: "US Government announces existential export ban for all AMD AI chips.",
    summary: "New DOJ probe limits exports of advanced accelerators to multiple regions, potentially disrupting supply chains.",
    region: "USA",
    category: "Technology",
    source: "Financial Times",
    publishedAt: new Date().toISOString(),
    originalLanguage: "en",
    displayLanguage: "en",
    relevanceScore: 100,
    impactScore: 100,
    urgencyScore: 100,
    sourceReliabilityScore: 10,
    noiseScore: 0,
    relatedTickers: ["AMD"],
    sourceCount: 5,
    finalScore: 100
  },
  // Weak noise to test normal suppression
  {
    id: "news-amd-2",
    title: "AMD stock slightly down as broader markets dip.",
    summary: "Generic market movement today.",
    region: "USA",
    category: "Markets",
    source: "Yahoo Finance",
    publishedAt: new Date().toISOString(),
    originalLanguage: "en",
    displayLanguage: "en",
    relevanceScore: 40,
    impactScore: 20,
    urgencyScore: 10,
    sourceReliabilityScore: 6,
    noiseScore: 50,
    relatedTickers: ["AMD"],
    sourceCount: 1,
    finalScore: 40
  },
  // Case B: Supply Chain Critical Alert (relevance: 80, strength: Critical)
  {
    id: "news-tsla-1",
    title: "Key supplier for TSLA faces massive existential bankruptcy risk.",
    summary: "Critical supplier might not deliver parts, raising supply chain concerns.",
    region: "USA",
    category: "Technology",
    source: "Bloomberg",
    publishedAt: new Date().toISOString(),
    originalLanguage: "en",
    displayLanguage: "en",
    relevanceScore: 80,
    impactScore: 80,
    urgencyScore: 80,
    sourceReliabilityScore: 9,
    noiseScore: 0,
    relatedTickers: ["TSLA"], // But title doesn't explicitly match exact TSLA without supply chain context
    sourceCount: 3,
    finalScore: 80
  },
  // Case C: Weak Collateral Critical False Positive (relevance: 30, strength: Critical)
  {
    id: "news-tsla-2",
    title: "Existential ban on European steel exports could hurt global automakers.",
    summary: "Could affect many companies.",
    region: "Europe",
    category: "Markets", // General category, no direct ticker match
    source: "Reuters",
    publishedAt: new Date().toISOString(),
    originalLanguage: "en",
    displayLanguage: "en",
    relevanceScore: 30,
    impactScore: 30,
    urgencyScore: 50,
    sourceReliabilityScore: 8,
    noiseScore: 10,
    // Note: It's evaluated for TSLA just because TSLA is in the watchlist and relevance !== "Noise"
    sourceCount: 2,
    finalScore: 30
  }
];

const mockSettings: UserSettings = {
  watchlist: ["AMD", "TSLA"],
  regions: [],
  countries: [],
  sectors: [],
  themes: [],
  language: "English",
  density: "Standard",
  maxNewsPerSection: 5,
  sportsEnabled: false,
  cryptoEnabled: false,
  turkeyEnabled: false,
  portfolioEnabled: true
};

// Removed process.env assignment for typecheck compatibility
// Just ensure we run via NODE_ENV=development in the command

console.log("Running Portfolio Impact Alert Engine test...\n");
const alerts = generatePortfolioImpactAlerts(mockNews, mockSettings);

console.log("\n--- GENERATED ALERTS ---");
console.log(JSON.stringify(alerts, null, 2));
