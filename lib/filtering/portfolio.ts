import type { NewsItem, PortfolioRelevance } from "@/types";
import { WatchlistRegistry } from "@/types/watchlist";

const sectorCategories = new Set(["Semiconductors", "Healthcare", "Energy", "Defence", "Financials", "Industrial", "Technology"]);
const macroCategories = new Set(["Macro", "Markets", "Inflation", "Interest Rates", "Elections", "Geopolitics"]);

export function applyPortfolioRelevance(items: NewsItem[], portfolio: Array<{ ticker: string; company: string; sector: string }>): NewsItem[] {
  return items.map((item) => {
    const haystack = `${item.title} ${item.summary}`.toLowerCase();
    const matchedTickers = new Set(item.relatedTickers ?? []);
    
    let isDirect = false;

    for (const p of portfolio) {
      if (matchedTickers.has(p.ticker)) {
        isDirect = true;
        continue;
      }
      
      const entry = WatchlistRegistry.find(w => w.ticker === p.ticker);
      let matchFound = false;

      if (!entry) {
        if (new RegExp(`\\b${p.ticker}\\b`, "i").test(haystack) || haystack.includes(p.company.toLowerCase())) {
          matchFound = true;
        }
      } else {
        if (new RegExp(`\\b${entry.ticker}\\b`, "i").test(haystack)) matchFound = true;
        else if (haystack.includes(entry.companyName.toLowerCase())) matchFound = true;
        else if (entry.aliases.some(alias => haystack.includes(alias.toLowerCase()))) matchFound = true;
        else if (entry.keywords.some(kw => haystack.includes(kw.toLowerCase()))) matchFound = true;
      }

      if (matchFound) {
        isDirect = true;
        matchedTickers.add(p.ticker);
      }
    }

    let relevance = item.portfolioRelevance;
    if (!relevance) {
      if (isDirect) relevance = "Direct";
      else if (sectorCategories.has(item.category)) relevance = "Sector";
      else if (macroCategories.has(item.category)) relevance = "Macro";
      else relevance = "Noise";
    }

    return {
      ...item,
      relatedTickers: matchedTickers.size > 0 ? Array.from(matchedTickers) : undefined,
      portfolioRelevance: relevance,
    };
  });
}
