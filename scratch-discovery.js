const https = require('https');

async function fetchURL(url, options = {}) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(timeoutId);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const text = await res.text();
    return text;
  } catch (e) {
    clearTimeout(timeoutId);
    return `Error: ${e.message}`;
  }
}

async function testStooq() {
  console.log("--- STOOQ ---");
  const symbols = ["^spx", "^ndq", "^ndx", "^ukx", "xu100.tr", "brent", "gc.f", "xauusd"];
  for (const s of symbols) {
    const url = `https://stooq.com/q/l/?s=${s}&f=sd2t2ohlcv&h&e=csv`;
    const res = await fetchURL(url, {
      headers: { "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" }
    });
    console.log(`Stooq ${s}: ${res.substring(0, 100).replace(/\n/g, " ")}`);
  }
}

async function testYahoo() {
  console.log("\n--- YAHOO ---");
  const symbols = ["^GSPC", "^IXIC", "^FTSE", "XU100.IS", "BZ=F", "GC=F"];
  for (const s of symbols) {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/${s}?interval=1d&range=1d`;
    const res = await fetchURL(url, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" }
    });
    console.log(`Yahoo ${s}: ${res.substring(0, 150).replace(/\n/g, " ")}`);
  }
}

async function testTradingView() {
  console.log("\n--- TRADINGVIEW ---");
  const tickers = [
    "SP:SPX", "CBOE:SPX",
    "NASDAQ:IXIC", "INDEX:IXIC",
    "TVC:UKX", "INDEX:UKX",
    "BIST:XU100", 
    "TVC:UKOIL", "OANDA:BCOUSD", 
    "TVC:GOLD", "OANDA:XAUUSD"
  ];
  
  try {
    const res = await fetchURL("https://scanner.tradingview.com/global/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0" },
      body: JSON.stringify({
        symbols: { tickers },
        columns: ["name", "close", "change"]
      })
    });
    console.log(`TradingView: ${res.substring(0, 800)}`);
  } catch (e) {
    console.log(`TradingView Error: ${e.message}`);
  }
}

async function run() {
  await testStooq();
  await testYahoo();
  await testTradingView();
}

run();
