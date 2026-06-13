const https = require('https');

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        try { resolve(JSON.parse(data)); } catch(e) { resolve(data); }
      });
    }).on('error', reject);
  });
}

async function test() {
  console.log("Testing Frankfurter...");
  const fx = await fetchJson('https://api.frankfurter.app/latest?from=USD&to=TRY,GBP,EUR');
  console.log("FX:", fx);

  console.log("Testing CoinGecko...");
  const cg = await fetchJson('https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=usd&include_24hr_change=true');
  console.log("CoinGecko:", cg);

  console.log("Testing Stooq CSV...");
  const stooq = await fetchJson('https://stooq.com/q/l/?s=^spx&f=sd2t2ohlcv&h&e=csv');
  console.log("Stooq:", stooq.slice(0, 100)); // It returns CSV string
}
test();
