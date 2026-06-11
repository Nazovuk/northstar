import type { NewsItem, PortfolioRelevance } from "@/types";
import { WatchlistRegistry } from "@/types/watchlist";

const sectorCategories = new Set(["Semiconductors", "Healthcare", "Energy", "Defence", "Financials", "Industrial", "Technology"]);
const macroCategories = new Set(["Macro", "Markets", "Inflation", "Interest Rates", "Elections", "Geopolitics"]);

export function classifyPortfolioRelevance(item: NewsItem, portfolio: Array<{ ticker: string; company: string; sector: string }>): PortfolioRelevance {
  const haystack = `${item.title} ${item.summary}`.toLowerCase();
  
  const isDirect = portfolio.some((p) => {
    if (item.relatedTickers?.includes(p.ticker)) return true;
    
    const entry = WatchlistRegistry.find(w => w.ticker === p.ticker);
    if (!entry) {
      return new RegExp(`\\b${p.ticker}\\b`, "i").test(haystack) || haystack.includes(p.company.toLowerCase());
    }
    
    if (new RegExp(`\\b${entry.ticker}\\b`, "i").test(haystack)) return true;
    if (haystack.includes(entry.companyName.toLowerCase())) return true;
    if (entry.aliases.some(alias => haystack.includes(alias.toLowerCase()))) return true;
    if (entry.keywords.some(kw => haystack.includes(kw.toLowerCase()))) return true;
    
    return false;
  });

  if (isDirect) return "Direct";
  if (sectorCategories.has(item.category)) return "Sector";
  if (macroCategories.has(item.category)) return "Macro";
  return "Noise";
}

export function applyPortfolioRelevance(items: NewsItem[], portfolio: Array<{ ticker: string; company: string; sector: string }>): NewsItem[] {
  return items.map((item) => ({
    ...item,
    portfolioRelevance: item.portfolioRelevance ?? classifyPortfolioRelevance(item, portfolio),
  }));
}
