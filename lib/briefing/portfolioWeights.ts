import type { PortfolioHolding, UserSettings } from "@/types";

export function normalizePortfolioHoldings(settings: Pick<UserSettings, "portfolioHoldings" | "portfolio" | "watchlist">): PortfolioHolding[] {
  const normalize = (holdings: PortfolioHolding[]): PortfolioHolding[] => {
    const byTicker = new Map<string, PortfolioHolding>();
    for (const holding of holdings) {
      const ticker = holding.ticker.trim().toUpperCase();
      if (!ticker) continue;
      const normalized: PortfolioHolding = {
        ...holding,
        ticker,
        weight: Number.isFinite(Number(holding.weight)) ? Math.max(0, Number(holding.weight)) : 0,
        assetClass: holding.assetClass ?? (ticker === "CASH" ? "cash" : "equity"),
      };
      const existing = byTicker.get(ticker);
      byTicker.set(ticker, existing ? { ...existing, ...normalized, weight: existing.weight + normalized.weight } : normalized);
    }
    return Array.from(byTicker.values());
  };

  if (Array.isArray(settings.portfolioHoldings) && settings.portfolioHoldings.length > 0) {
    return normalize(settings.portfolioHoldings
      .map((holding) => ({
        ...holding,
        ticker: holding.ticker.trim().toUpperCase(),
        weight: Number.isFinite(Number(holding.weight)) ? Math.max(0, Number(holding.weight)) : 0,
        assetClass: holding.assetClass ?? (holding.ticker.trim().toUpperCase() === "CASH" ? "cash" : "equity"),
      }))
      .filter((holding) => holding.ticker.length > 0));
  }

  if (Array.isArray(settings.portfolio) && settings.portfolio.length > 0) {
    return normalize(settings.portfolio
      .map((entry: any): PortfolioHolding | undefined => {
        const ticker = typeof entry === "string" ? entry : entry?.ticker;
        if (!ticker) return undefined;
        return {
          ticker: String(ticker).trim().toUpperCase(),
          weight: Number.isFinite(Number(entry?.weight)) ? Math.max(0, Number(entry.weight)) : 0,
          assetClass: String(ticker).trim().toUpperCase() === "CASH" ? "cash" : "equity",
        };
      })
      .filter((entry): entry is PortfolioHolding => Boolean(entry)));
  }

  if (Array.isArray(settings.watchlist) && settings.watchlist.length > 0) {
    return normalize(settings.watchlist
      .map((ticker) => ({
        ticker: ticker.trim().toUpperCase(),
        weight: 0,
        assetClass: ticker.trim().toUpperCase() === "CASH" ? "cash" : "equity",
      } satisfies PortfolioHolding))
      .filter((holding) => holding.ticker.length > 0));
  }

  return [
    { ticker: "AMD", weight: 20, assetClass: "equity" },
    { ticker: "NBIS", weight: 20, assetClass: "equity" },
    { ticker: "DELL", weight: 20, assetClass: "equity" },
    { ticker: "RR", weight: 15, assetClass: "equity" },
    { ticker: "UNH", weight: 10, assetClass: "equity" },
    { ticker: "ONDS", weight: 10, assetClass: "equity" },
    { ticker: "TEM", weight: 5, assetClass: "equity" }
  ];
}

export function portfolioTickers(settings: Pick<UserSettings, "portfolioHoldings" | "portfolio" | "watchlist">): string[] {
  const holdings = normalizePortfolioHoldings(settings);
  const hasActiveHoldings = holdings.some((h) => h.weight > 0);
  if (hasActiveHoldings) {
    return holdings
      .filter((holding) => holding.assetClass !== "cash" && holding.ticker !== "CASH" && holding.weight > 0)
      .map((holding) => holding.ticker);
  }
  return holdings
    .filter((holding) => holding.assetClass !== "cash" && holding.ticker !== "CASH")
    .map((holding) => holding.ticker);
}

export function portfolioWeightFor(settings: Pick<UserSettings, "portfolioHoldings" | "portfolio" | "watchlist">, ticker: string): number {
  return normalizePortfolioHoldings(settings).find((item) => item.ticker === ticker.toUpperCase())?.weight ?? 0;
}

export function portfolioWeightPoints(weightPercent: number): number {
  return Math.round(Math.max(0, weightPercent) * 0.35);
}

export function cashWeight(settings: Pick<UserSettings, "portfolioHoldings" | "portfolio" | "watchlist">): number | undefined {
  const cash = normalizePortfolioHoldings(settings).find((holding) => holding.assetClass === "cash" || holding.ticker === "CASH");
  return cash?.weight;
}
