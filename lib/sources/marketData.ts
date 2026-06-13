import yahooFinance from "yahoo-finance2";
import { MarketItem } from "@/types";

// Configuration
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const STALE_TTL_MS = 60 * 60 * 1000; // 60 minutes

interface CacheEntry {
  symbol: string;
  value: string;
  change: number | null;
  provider: string;
  fetchedAt: number;
  status: "live" | "stale" | "unavailable";
}

let marketCache: Record<string, CacheEntry> = {};

const SYMBOL_MAP = {
  "^GSPC": { name: "S&P 500", group: "indices" },
  "^IXIC": { name: "Nasdaq", group: "indices" },
  "^FTSE": { name: "FTSE 100", group: "indices" },
  "XU100.IS": { name: "BIST 100", group: "indices" },
  "BZ=F": { name: "Brent", group: "commodities" },
  "GC=F": { name: "Gold", group: "commodities" },
  "BTC-USD": { name: "Bitcoin", group: "crypto" },
  "GBPUSD=X": { name: "GBP/USD", group: "fx" },
  "EURUSD=X": { name: "EUR/USD", group: "fx" },
  "USDTRY=X": { name: "USD/TRY", group: "fx" },
};

function formatValue(symbol: string, value: number): string {
  if (symbol === "BTC-USD") return `$${value.toLocaleString(undefined, { maximumFractionDigits: 0 })}`;
  if (symbol === "GC=F" || symbol === "BZ=F") return `$${value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  if (symbol === "GBPUSD=X" || symbol === "EURUSD=X") return value.toLocaleString(undefined, { minimumFractionDigits: 4, maximumFractionDigits: 4 });
  return value.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

// ----------------------------------------------------------------------
// PROVIDERS
// ----------------------------------------------------------------------

async function fetchCoinGecko(): Promise<{ price: number; change: number } | null> {
  try {
    const res = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&include_24hr_change=true");
    const json = await res.json();
    if (json.bitcoin && json.bitcoin.usd) {
      return { price: json.bitcoin.usd, change: json.bitcoin.usd_24h_change || null };
    }
  } catch (e) {
    console.error("CoinGecko error:", e);
  }
  return null;
}

async function fetchFrankfurter(): Promise<Record<string, number> | null> {
  try {
    const res = await fetch("https://api.frankfurter.dev/v1/latest?base=USD&symbols=TRY,GBP,EUR");
    const json = await res.json();
    if (json && json.rates) {
      return {
        "GBPUSD=X": json.rates.GBP ? 1 / json.rates.GBP : 0,
        "EURUSD=X": json.rates.EUR ? 1 / json.rates.EUR : 0,
        "USDTRY=X": json.rates.TRY || 0
      };
    }
  } catch (e) {
    console.error("Frankfurter error:", e);
  }
  return null;
}

async function fetchTwelveData(symbol: string): Promise<{ price: number; change: number | null } | null> {
  const apiKey = process.env.TWELVEDATA_API_KEY;
  if (!apiKey) {
    console.log(`[MarketPulse] TwelveData skipped for ${symbol}: Missing API key`);
    return null;
  }
  try {
    // We map Yahoo symbols to TwelveData symbols
    let tdSymbol = symbol;
    if (symbol === "^GSPC") tdSymbol = "SPX";
    if (symbol === "^IXIC") tdSymbol = "IXIC";
    if (symbol === "^FTSE") tdSymbol = "FTSE";
    if (symbol === "XU100.IS") tdSymbol = "XU100";
    if (symbol === "BZ=F") tdSymbol = "BRENT";
    if (symbol === "GC=F") tdSymbol = "XAU/USD";

    const res = await fetch(`https://api.twelvedata.com/quote?symbol=${tdSymbol}&apikey=${apiKey}`);
    const json = await res.json();
    if (json.close && json.percent_change) {
      return {
        price: parseFloat(json.close),
        change: parseFloat(json.percent_change),
      };
    }
  } catch (e) {
    console.error(`TwelveData error for ${symbol}:`, e);
  }
  return null;
}

async function fetchAlphaVantage(symbol: string): Promise<{ price: number; change: number | null } | null> {
  const apiKey = process.env.ALPHAVANTAGE_API_KEY;
  if (!apiKey) {
    console.log(`[MarketPulse] AlphaVantage skipped for ${symbol}: Missing API key`);
    return null;
  }
  try {
    const res = await fetch(`https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=${symbol}&apikey=${apiKey}`);
    const json = await res.json();
    const quote = json["Global Quote"];
    if (quote && quote["05. price"]) {
      return {
        price: parseFloat(quote["05. price"]),
        change: parseFloat(quote["10. change percent"].replace("%", "")),
      };
    }
  } catch (e) {
    console.error(`AlphaVantage error for ${symbol}:`, e);
  }
  return null;
}

async function fetchYahoo(symbol: string): Promise<{ price: number; change: number | null } | null> {
  try {
    const quote = await yahooFinance.quote(symbol) as any;
    if (quote && quote.regularMarketPrice !== undefined && quote.regularMarketPrice !== null) {
      const change = typeof quote.regularMarketChangePercent === "number" ? Number(quote.regularMarketChangePercent.toFixed(2)) : null;
      return {
        price: quote.regularMarketPrice,
        change,
      };
    }
  } catch (e) {
    console.error(`Yahoo Finance error for ${symbol}:`, e);
  }
  return null;
}

// ----------------------------------------------------------------------
// ENGINE
// ----------------------------------------------------------------------

async function fetchIndicesCommodities(symbol: string): Promise<{ price: number; change: number | null; provider: string } | null> {
  const td = await fetchTwelveData(symbol);
  if (td) return { ...td, provider: "TwelveData" };

  const av = await fetchAlphaVantage(symbol);
  if (av) return { ...av, provider: "AlphaVantage" };

  const yh = await fetchYahoo(symbol);
  if (yh) return { ...yh, provider: "Yahoo" };

  return null; // Stooq fallback unimplemented dynamically as it requires Cloudflare bypass
}

async function fetchCrypto(symbol: string): Promise<{ price: number; change: number | null; provider: string } | null> {
  const cg = await fetchCoinGecko();
  if (cg) return { ...cg, provider: "CoinGecko" };

  const td = await fetchTwelveData(symbol);
  if (td) return { ...td, provider: "TwelveData" };

  return null;
}

async function fetchFx(symbol: string): Promise<{ price: number; change: number | null; provider: string } | null> {
  const frank = await fetchFrankfurter();
  if (frank && frank[symbol]) return { price: frank[symbol], change: null, provider: "Frankfurter" };

  const td = await fetchTwelveData(symbol);
  if (td) return { ...td, provider: "TwelveData" };

  return null;
}

export async function fetchMarketPulse(): Promise<MarketItem[]> {
  const now = Date.now();
  const results: MarketItem[] = [];

  const fetches = Object.entries(SYMBOL_MAP).map(async ([symbol, config]) => {
    const start = Date.now();
    let data = null;

    if (config.group === "indices" || config.group === "commodities") {
      data = await fetchIndicesCommodities(symbol);
    } else if (config.group === "crypto") {
      data = await fetchCrypto(symbol);
    } else if (config.group === "fx") {
      data = await fetchFx(symbol);
    }

    const duration = Date.now() - start;

    if (data) {
      console.log(`[MarketPulse] ${symbol} | Provider: ${data.provider} | Duration: ${duration}ms | Status: Success`);
      marketCache[symbol] = {
        symbol,
        value: formatValue(symbol, data.price),
        change: data.change,
        provider: data.provider,
        fetchedAt: now,
        status: "live"
      };
    } else {
      console.log(`[MarketPulse] ${symbol} | Provider: ALL_FAILED | Duration: ${duration}ms | Status: Failed`);
      // Update cache status to stale or unavailable based on TTL
      const cached = marketCache[symbol];
      if (cached) {
        const age = now - cached.fetchedAt;
        if (age < CACHE_TTL_MS) {
          cached.status = "live";
        } else if (age < STALE_TTL_MS) {
          cached.status = "stale";
        } else {
          cached.status = "unavailable";
        }
      } else {
        marketCache[symbol] = {
          symbol,
          value: "Unavailable",
          change: null,
          provider: "Source error",
          fetchedAt: now,
          status: "unavailable"
        };
      }
    }

    const entry = marketCache[symbol];
    const d = new Date(entry.fetchedAt);
    const updatedAt = d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });

    results.push({
      symbol: entry.symbol,
      name: config.name,
      value: entry.status === "unavailable" ? "Unavailable" : entry.value,
      change: entry.status === "unavailable" ? null : entry.change,
      source: entry.status === "unavailable" ? "Source error" : entry.provider,
      updatedAt: entry.status === "unavailable" ? updatedAt : updatedAt,
      status: entry.status
    });
  });

  await Promise.allSettled(fetches);

  // Return exactly in the order specified by SYMBOL_MAP
  return Object.keys(SYMBOL_MAP).map(symbol => results.find(r => r.symbol === symbol)!);
}

export function getMarketStatus() {
  const now = Date.now();
  return Object.values(marketCache).map(entry => {
    return {
      symbol: entry.symbol,
      provider: entry.provider,
      status: entry.status,
      lastUpdate: new Date(entry.fetchedAt).toISOString(),
      cacheAgeSeconds: Math.floor((now - entry.fetchedAt) / 1000)
    };
  });
}
