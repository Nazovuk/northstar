// Quick check of APIs without keys to see what they return
async function fetchTest(name, url) {
  try {
    const start = Date.now();
    const r = await fetch(url);
    const text = await r.text();
    const time = Date.now() - start;
    console.log(`${name}: HTTP ${r.status} (${time}ms) - ${text.slice(0,100)}`);
  } catch(e) {
    console.log(`${name}: ERR - ${e.message}`);
  }
}

async function test() {
  await fetchTest("TwelveData", "https://api.twelvedata.com/time_series?symbol=AAPL&interval=1min");
  await fetchTest("AlphaVantage", "https://www.alphavantage.co/query?function=GLOBAL_QUOTE&symbol=IBM&apikey=demo");
  await fetchTest("Finnhub", "https://finnhub.io/api/v1/quote?symbol=AAPL");
  await fetchTest("FMP", "https://financialmodelingprep.com/api/v3/quote/AAPL");
  await fetchTest("MarketStack", "http://api.marketstack.com/v1/eod?access_key=YOUR_ACCESS_KEY&symbols=AAPL");
  await fetchTest("EODHD", "https://eodhd.com/api/real-time/AAPL.US?fmt=json");
}
test();
