import type { NewsItem, PortfolioRelevance } from "@/types";
import { WatchlistRegistry } from "@/types/watchlist";

const sectorCategories = new Set(["Semiconductors", "Healthcare", "Energy", "Defence", "Financials", "Industrial", "Technology"]);
const macroCategories = new Set(["Macro", "Markets", "Inflation", "Interest Rates", "Elections", "Geopolitics"]);

export function applyPortfolioRelevance(items: NewsItem[], watchlist: string[]): NewsItem[] {
  return items.map((item) => {
    const haystack = `${item.title} ${item.summary}`.toLowerCase();
    const matchedTickers = new Set(item.relatedTickers ?? []);
    const sectorTickers = new Set<string>();
    
    let isDirect = false;
    let isSector = item.portfolioRelevance === "Sector";

    for (const ticker of (watchlist || [])) {
      if (matchedTickers.has(ticker)) {
        if (item.portfolioRelevance === "Sector") {
          isSector = true;
          sectorTickers.add(ticker);
        } else {
          isDirect = true;
        }
        continue;
      }
      
      const entry = WatchlistRegistry.find(w => w.ticker === ticker);
      let matchFound = false;

      if (!entry) {
        if (new RegExp(`\\b${ticker}\\b`, "i").test(haystack)) {
          matchFound = true;
        }
      } else {
        if (new RegExp(`\\b${entry.ticker}\\b`, "i").test(haystack)) matchFound = true;
        else if (haystack.includes(entry.companyName.toLowerCase())) matchFound = true;
        else if (entry.aliases.some(alias => haystack.includes(alias.toLowerCase()))) matchFound = true;

        const sectorMatch = item.category === entry.sector || item.category === entry.industry || entry.keywords.some(kw => haystack.includes(kw.toLowerCase()));
        if (!matchFound && sectorMatch) {
          isSector = true;
          sectorTickers.add(ticker);
        }
      }

      if (matchFound) {
        isDirect = true;
        matchedTickers.add(ticker);
      }
    }

    let relevance = item.portfolioRelevance;
    if (isDirect) relevance = "Direct";
    else if (isSector || sectorCategories.has(item.category)) relevance = "Sector";
    else if (!relevance && macroCategories.has(item.category)) relevance = "Macro";
    else if (!relevance) relevance = "Noise";

    if (relevance === "Sector") sectorTickers.forEach((ticker) => matchedTickers.add(ticker));

    return {
      ...item,
      relatedTickers: matchedTickers.size > 0 ? Array.from(matchedTickers) : undefined,
      portfolioRelevance: relevance,
    };
  });
}
