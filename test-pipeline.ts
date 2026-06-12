import { generatePortfolioSignals } from './lib/briefing/intelligence';

const mockItems = [
  {
    id: "1",
    title: "Cocktail-mixing robot and self-driving vacuum headed to HITEC 2026",
    summary: "The upcoming HITEC conference will feature new robotic technologies for hospitality.",
    region: "Dünya",
    category: "Technology",
    source: "Tech News",
    publishedAt: new Date().toISOString(),
    originalLanguage: "en",
    displayLanguage: "en",
    relevanceScore: 0,
    impactScore: 0,
    urgencyScore: 0,
    sourceReliabilityScore: 8,
    noiseScore: 0,
    portfolioRelevance: "Direct",
    relatedTickers: ["RR"]
  },
  {
    id: "2",
    title: "Silver Lake, Egon Durban sell $4.3m in Dell Technologies (NYSE:DELL) stock",
    summary: "Insider sale report for Dell Technologies.",
    region: "USA",
    category: "Markets",
    source: "SEC Filings",
    publishedAt: new Date().toISOString(),
    originalLanguage: "en",
    displayLanguage: "en",
    relevanceScore: 0,
    impactScore: 0,
    urgencyScore: 0,
    sourceReliabilityScore: 9,
    noiseScore: 0,
    portfolioRelevance: "Direct",
    relatedTickers: ["DELL"]
  },
  {
    id: "3",
    title: "Bernstein initiates Celsius stock with outperform rating",
    summary: "Celsius Holdings gets a new positive coverage.",
    region: "USA",
    category: "Markets",
    source: "MarketWatch",
    publishedAt: new Date().toISOString(),
    originalLanguage: "en",
    displayLanguage: "en",
    relevanceScore: 0,
    impactScore: 0,
    urgencyScore: 0,
    sourceReliabilityScore: 8,
    noiseScore: 0,
    portfolioRelevance: "Direct",
    relatedTickers: ["CELH"]
  },
  {
    id: "4",
    title: "AMD commits £2bn investment for AI infrastructure",
    summary: "Advanced Micro Devices to invest heavily in UK tech sector.",
    region: "UK",
    category: "Technology",
    source: "Financial Times",
    publishedAt: new Date().toISOString(),
    originalLanguage: "en",
    displayLanguage: "en",
    relevanceScore: 0,
    impactScore: 0,
    urgencyScore: 0,
    sourceReliabilityScore: 9,
    noiseScore: 0,
    portfolioRelevance: "Direct",
    relatedTickers: ["AMD"]
  },
  {
    id: "5",
    title: "UnitedHealth Group stock moves -1.28%",
    summary: "Daily market movement for UnitedHealth.",
    region: "USA",
    category: "Markets",
    source: "Yahoo Finance",
    publishedAt: new Date().toISOString(),
    originalLanguage: "en",
    displayLanguage: "en",
    relevanceScore: 0,
    impactScore: 0,
    urgencyScore: 0,
    sourceReliabilityScore: 8,
    noiseScore: 0,
    portfolioRelevance: "Direct",
    relatedTickers: ["UNH"]
  }
];

const settings = {
  watchlist: ["RR", "DELL", "CELH", "AMD", "UNH"],
  portfolioEnabled: true,
  sportsEnabled: false,
  cryptoEnabled: false,
  density: "Detailed"
};

const signals = generatePortfolioSignals(mockItems as any, settings as any, []);

console.log(JSON.stringify(signals, null, 2));
