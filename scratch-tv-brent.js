const https = require('https');
async function testTradingView() {
  const tickers = [
    "TVC:USOIL", "TVC:BRENT", "OANDA:BCO_USD", "CAPITALCOM:BRENT", "BLACKBULL:BRENT", "FX:UKOIL", "CURRENCYCOM:BRENT"
  ];
  
  try {
    const res = await fetch("https://scanner.tradingview.com/global/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json", "User-Agent": "Mozilla/5.0" },
      body: JSON.stringify({
        symbols: { tickers },
        columns: ["name", "close", "change"]
      })
    });
    const text = await res.text();
    console.log(`TradingView: ${text}`);
  } catch (e) {
    console.log(`TradingView Error: ${e.message}`);
  }
}
testTradingView();
