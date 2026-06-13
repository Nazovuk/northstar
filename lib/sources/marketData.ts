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

// Secondary Provider: CoinGecko
async function fetchCoinGeckoBTC(): Promise<{ price: number; change: number } | null> {
  try {
    const res = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&include_24hr_change=true");
    const json = await res.json();
    if (json.bitcoin && json.bitcoin.usd) {
      return { price: json.bitcoin.usd, change: json.bitcoin.usd_24h_change || null };
    }
    return null;
  } catch (e) {
    return null;
  }
}

// Secondary Provider: Frankfurter
async function fetchFrankfurterFX(): Promise<Record<string, number> | null> {
  try {
    const res = await fetch("https://api.frankfurter.dev/v1/latest?base=USD&symbols=TRY,GBP,EUR");
    const json = await res.json();
    if (json && json.rates) {
      return {
        "GBPUSD=X": json.rates.GBP ? 1 / json.rates.GBP : 0, // Invert because it's GBP/USD
        "EURUSD=X": json.rates.EUR ? 1 / json.rates.EUR : 0, // Invert because it's EUR/USD
        "USDTRY=X": json.rates.TRY || 0
      };
    }
    return null;
  } catch (e) {
    return null;
  }
}

export async function fetchMarketPulse(): Promise<MarketItem[]> {
  const now = Date.now();
  
  // Try Yahoo Finance first
  let yahooResults: any[] = [];
  try {
    yahooResults = (await yahooFinance.quote(TARGET_SYMBOLS as any)) as any[];
  } catch (error) {
    console.error("Yahoo Finance fetch failed:", error);
  }

  // Fetch secondary providers
  const [cgBtc, fxRates] = await Promise.all([
    fetchCoinGeckoBTC(),
    fetchFrankfurterFX()
  ]);

  const timestampString = new Date().toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });

  const markets: MarketItem[] = TARGET_SYMBOLS.map((symbol) => {
    // 1. Check Yahoo Finance
    const quote = yahooResults.find((r: any) => r.symbol === symbol);
    if (quote && quote.regularMarketPrice !== undefined && quote.regularMarketPrice !== null) {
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
    }

    // 2. Check Fallbacks if Yahoo failed
    if (symbol === "BTC-USD" && cgBtc) {
      return {
        symbol,
        name: SYMBOL_NAMES[symbol],
        value: formatValue(symbol, cgBtc.price),
        change: cgBtc.change ? Number(cgBtc.change.toFixed(2)) : null,
        source: "CoinGecko",
        updatedAt: timestampString,
        status: "live",
      };
    }

    if (fxRates && (symbol === "GBPUSD=X" || symbol === "EURUSD=X" || symbol === "USDTRY=X")) {
      const rate = fxRates[symbol];
      if (rate) {
        return {
          symbol,
          name: SYMBOL_NAMES[symbol],
          value: formatValue(symbol, rate),
          change: null, // Frankfurter doesn't provide 24h change easily
          source: "Frankfurter API",
          updatedAt: timestampString,
          status: "live",
        };
      }
    }

    // 3. Unavailable / Stale Cache
    if (cache) {
      const cachedItem = cache.data.find(c => c.symbol === symbol);
      if (cachedItem && cachedItem.status !== "unavailable") {
        const isStale = now - cache.timestamp > CACHE_TTL_MS;
        return { ...cachedItem, status: isStale ? "stale" : cachedItem.status };
      }
    }

    // Completely unavailable
    return {
      symbol,
      name: SYMBOL_NAMES[symbol],
      value: "Unavailable",
      change: null,
      source: "Source error",
      updatedAt: timestampString,
      status: "unavailable",
    };
  });

  cache = { data: markets, timestamp: now };
  return markets;
}
