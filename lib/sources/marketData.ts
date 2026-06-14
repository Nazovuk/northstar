import { MarketItem } from "@/types";

// Configuration
const CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes
const STALE_TTL_MS = 60 * 60 * 1000; // 60 minutes

interface CacheEntry {
  symbol: string;
  value: string;
  change: number | null;
  provider: string;
  providerSymbol?: string;
  errorMessage?: string;
  rawProviderStatus?: string;
  responseTimeMs?: number;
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
  "GBPTRY=X": { name: "GBP/TRY", group: "fx" },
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

type FetchResult = 
  | { success: true; price: number; change: number | null; providerSymbol: string; errorMessage?: undefined; rawProviderStatus?: undefined }
  | { success: false; providerSymbol: string; errorMessage: string; rawProviderStatus?: string };

async function fetchCoinGecko(): Promise<FetchResult> {
  try {
    const res = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&include_24hr_change=true");
    const json = await res.json();
    if (json.bitcoin && json.bitcoin.usd) {
      return { success: true, price: json.bitcoin.usd, change: json.bitcoin.usd_24h_change || null, providerSymbol: "bitcoin" };
    }
    return { success: false, providerSymbol: "bitcoin", errorMessage: "Invalid response format" };
  } catch (e: any) {
    return { success: false, providerSymbol: "bitcoin", errorMessage: e.message, rawProviderStatus: "FetchError" };
  }
}

async function fetchFrankfurter(symbol: string): Promise<FetchResult> {
  try {
    const res = await fetch("https://api.frankfurter.dev/v1/latest?base=USD&symbols=TRY,GBP,EUR");
    const json = await res.json();
    if (json && json.rates) {
      const rates = {
        "GBPUSD=X": json.rates.GBP ? 1 / json.rates.GBP : 0,
        "EURUSD=X": json.rates.EUR ? 1 / json.rates.EUR : 0,
        "USDTRY=X": json.rates.TRY || 0,
        "GBPTRY=X": json.rates.GBP && json.rates.TRY ? json.rates.TRY / json.rates.GBP : 0
      };
      const val = rates[symbol as keyof typeof rates];
      if (val) {
        return { success: true, price: val, change: null, providerSymbol: symbol };
      }
    }
    return { success: false, providerSymbol: symbol, errorMessage: "Rate not found in response" };
  } catch (e: any) {
    return { success: false, providerSymbol: symbol, errorMessage: e.message, rawProviderStatus: "FetchError" };
  }
}

async function fetchTwelveData(symbol: string, candidates: string[]): Promise<FetchResult> {
  const apiKey = process.env.TWELVEDATA_API_KEY;
  if (!apiKey) {
    return { success: false, providerSymbol: candidates.join(", "), errorMessage: "Missing TWELVEDATA_API_KEY", rawProviderStatus: "401" };
  }
  
  let lastError = "No valid response";
  let lastStatus = "Unknown";
  let triedSymbols = [];

  for (const tdSymbol of candidates) {
    triedSymbols.push(tdSymbol);
    try {
      const res = await fetch(`https://api.twelvedata.com/quote?symbol=${tdSymbol}&apikey=${apiKey}`);
      const json = await res.json();
      if (json.code && json.status === "error") {
        lastError = json.message;
        lastStatus = json.code.toString();
        continue;
      }
      if (json.close && json.percent_change) {
        return {
          success: true,
          price: parseFloat(json.close),
          change: parseFloat(json.percent_change),
          providerSymbol: tdSymbol,
        };
      }
      lastError = "Invalid response format";
      lastStatus = json.status || "Unknown";
    } catch (e: any) {
      lastError = e.message;
      lastStatus = "FetchError";
    }
  }
  
  return { success: false, providerSymbol: triedSymbols.join(" -> "), errorMessage: lastError, rawProviderStatus: lastStatus };
}

async function fetchTradingView(tvSymbol: string): Promise<FetchResult> {
  try {
    const res = await fetch("https://scanner.tradingview.com/global/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0" },
      body: JSON.stringify({
        symbols: { tickers: [tvSymbol] },
        columns: ["name", "close", "change"]
      })
    });
    const json = await res.json();
    if (json.data && json.data.length > 0) {
      const row = json.data[0].d; 
      // array structure typically: [name, close, change] -> e.g. ["SPX", 7431.45, 0.5022]
      return { 
        success: true, 
        price: row[1], 
        change: row[2] !== undefined ? row[2] : null, 
        providerSymbol: tvSymbol 
      };
    }
    return { success: false, providerSymbol: tvSymbol, errorMessage: "Not found in scanner" };
  } catch (e: any) {
    return { success: false, providerSymbol: tvSymbol, errorMessage: e.message, rawProviderStatus: "FetchError" };
  }
}

// ----------------------------------------------------------------------
// ENGINE
// ----------------------------------------------------------------------

type EngineResult = FetchResult & { provider: string };

async function fetchIndicesCommodities(symbol: string): Promise<EngineResult> {
  // Gold tries TwelveData first since it currently works in production, fallback to TradingView
  if (symbol === "GC=F") {
    const td = await fetchTwelveData(symbol, ["XAU/USD"]);
    if (td.success) return { ...td, provider: "TwelveData" };
    
    const tv = await fetchTradingView("TVC:GOLD");
    if (tv.success) return { ...tv, provider: "TradingView" };
    return { ...td, provider: "TwelveData" };
  }

  // Indices and Brent use TradingView as primary
  let tvSymbol = "";
  if (symbol === "^GSPC") tvSymbol = "SP:SPX";
  else if (symbol === "^IXIC") tvSymbol = "NASDAQ:IXIC";
  else if (symbol === "^FTSE") tvSymbol = "TVC:UKX";
  else if (symbol === "XU100.IS") tvSymbol = "BIST:XU100";
  else if (symbol === "BZ=F") tvSymbol = "FX:UKOIL";

  if (tvSymbol) {
    const tv = await fetchTradingView(tvSymbol);
    if (tv.success) return { ...tv, provider: "TradingView" };
    return { ...tv, provider: "TradingView" }; // Return error from TradingView if fails
  }

  // Fallback for anything unmapped
  return { success: false, providerSymbol: symbol, errorMessage: "No provider mapping for symbol", rawProviderStatus: "404", provider: "None" };
}

async function fetchCrypto(symbol: string): Promise<EngineResult> {
  const cg = await fetchCoinGecko();
  if (cg.success) return { ...cg, provider: "CoinGecko" };

  const td = await fetchTwelveData(symbol, ["BTC/USD"]);
  if (td.success) return { ...td, provider: "TwelveData" };

  return { ...cg, provider: "CoinGecko" };
}

async function fetchFx(symbol: string): Promise<EngineResult> {
  const frank = await fetchFrankfurter(symbol);
  if (frank.success) return { ...frank, provider: "Frankfurter" };

  let tdSymbol = symbol;
  if (symbol === "GBPUSD=X") tdSymbol = "GBP/USD";
  if (symbol === "EURUSD=X") tdSymbol = "EUR/USD";
  if (symbol === "USDTRY=X") tdSymbol = "USD/TRY";
  if (symbol === "GBPTRY=X") tdSymbol = "GBP/TRY";

  const td = await fetchTwelveData(symbol, [tdSymbol]);
  if (td.success) return { ...td, provider: "TwelveData" };

  return { ...frank, provider: "Frankfurter" };
}

export async function fetchMarketPulse(): Promise<MarketItem[]> {
  const now = Date.now();
  const results: MarketItem[] = [];

  const fetches = Object.entries(SYMBOL_MAP).map(async ([symbol, config]) => {
    const start = Date.now();
    let data: EngineResult;

    if (config.group === "indices" || config.group === "commodities") {
      data = await fetchIndicesCommodities(symbol);
    } else if (config.group === "crypto") {
      data = await fetchCrypto(symbol);
    } else {
      data = await fetchFx(symbol);
    }
    
    const durationMs = Date.now() - start;

    if (data.success) {
      marketCache[symbol] = {
        symbol,
        value: formatValue(symbol, data.price),
        change: data.change !== null ? Number(data.change.toFixed(2)) : null,
        provider: data.provider,
        providerSymbol: data.providerSymbol,
        responseTimeMs: durationMs,
        fetchedAt: now,
        status: "live"
      };
    } else {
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
        // Preserve latest error diagnostics on stale cache
        cached.errorMessage = data.errorMessage;
        cached.rawProviderStatus = data.rawProviderStatus;
        cached.providerSymbol = data.providerSymbol;
        cached.responseTimeMs = durationMs;
      } else {
        marketCache[symbol] = {
          symbol,
          value: "Unavailable",
          change: null,
          provider: data.provider,
          providerSymbol: data.providerSymbol,
          errorMessage: data.errorMessage,
          rawProviderStatus: data.rawProviderStatus,
          responseTimeMs: durationMs,
          fetchedAt: now,
          status: "unavailable"
        };
      }
    }

    const entry = marketCache[symbol];
    const d = new Date(entry.fetchedAt);
    const updatedAt = d.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });

    results.push({
      symbol: entry.symbol,
      name: config.name,
      value: entry.status === "unavailable" ? "Unavailable" : entry.value,
      change: entry.status === "unavailable" ? null : entry.change,
      source: entry.status === "unavailable" ? "Source error" : entry.provider,
      updatedAt: updatedAt,
      status: entry.status
    });
  });

  await Promise.allSettled(fetches);

  return Object.keys(SYMBOL_MAP).map(symbol => results.find(r => r.symbol === symbol)!);
}

export function getMarketStatus() {
  const now = Date.now();
  return Object.values(marketCache).map(entry => {
    return {
      symbol: entry.symbol,
      provider: entry.provider,
      providerSymbol: entry.providerSymbol,
      status: entry.status,
      errorMessage: entry.errorMessage,
      rawProviderStatus: entry.rawProviderStatus,
      responseTimeMs: entry.responseTimeMs,
      lastUpdate: new Date(entry.fetchedAt).toISOString(),
      cacheAgeSeconds: Math.floor((now - entry.fetchedAt) / 1000)
    };
  });
}
