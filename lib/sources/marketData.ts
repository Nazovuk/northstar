import yahooFinance from "yahoo-finance2";
import type { MarketItem } from "@/types";

const TARGET_SYMBOLS = [
  "^GSPC",
  "^IXIC",
  "^FTSE",
  "XU100.IS",
  "BZ=F",
  "GC=F",
  "BTC-USD",
  "GBPUSD=X",
  "USDTRY=X",
  "EURUSD=X",
];

const SYMBOL_NAMES: Record<string, string> = {
  "^GSPC": "S&P 500",
  "^IXIC": "Nasdaq",
  "^FTSE": "FTSE 100",
  "XU100.IS": "BIST 100",
  "BZ=F": "Brent",
  "GC=F": "Gold",
  "BTC-USD": "Bitcoin",
  "GBPUSD=X": "GBP/USD",
  "USDTRY=X": "USD/TRY",
  "EURUSD=X": "EUR/USD",
};

let cache: { data: MarketItem[]; timestamp: number } | null = null;
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

function formatValue(symbol: string, value: number): string {
  if (symbol === "BTC-USD") return `$${value.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
  if (symbol === "GC=F" || symbol === "BZ=F") return `$${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (symbol === "GBPUSD=X" || symbol === "EURUSD=X") return value.toLocaleString(undefined, { minimumFractionDigits: 4, maximumFractionDigits: 4 });
  return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export async function fetchMarketPulse(): Promise<MarketItem[]> {
  const now = Date.now();

  try {
    const results = (await yahooFinance.quote(TARGET_SYMBOLS as any)) as any[];
    
    const markets: MarketItem[] = TARGET_SYMBOLS.map((symbol) => {
      const quote = results.find((r: any) => r.symbol === symbol);
      if (!quote || quote.regularMarketPrice === undefined || quote.regularMarketPrice === null) {
        return {
          symbol,
          name: SYMBOL_NAMES[symbol],
          value: "Unavailable",
          change: null,
          source: "Source error",
          updatedAt: new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }),
          status: "unavailable",
        };
      }

      const rawChange = quote.regularMarketChangePercent;
      const change = typeof rawChange === "number" ? Number(rawChange.toFixed(2)) : null;

      const dateObj = quote.regularMarketTime instanceof Date ? quote.regularMarketTime : new Date();

      return {
        symbol,
        name: SYMBOL_NAMES[symbol],
        value: formatValue(symbol, quote.regularMarketPrice),
        change,
        source: "Yahoo",
        updatedAt: dateObj.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }),
        status: "live",
      };
    });

    cache = { data: markets, timestamp: now };
    return markets;

  } catch (error) {
    if (cache) {
      const isStale = now - cache.timestamp > CACHE_TTL_MS;
      return cache.data.map((item) => ({
        ...item,
        status: isStale && item.status !== "unavailable" ? "stale" : item.status,
      }));
    }

    // Completely unavailable
    return TARGET_SYMBOLS.map((symbol) => ({
      symbol,
      name: SYMBOL_NAMES[symbol],
      value: "Unavailable",
      change: null,
      source: "Source error",
      updatedAt: new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" }),
      status: "unavailable",
    }));
  }
}
