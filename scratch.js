const https = require('https');
const url = "https://query1.finance.yahoo.com/v7/finance/quote?symbols=^GSPC,^IXIC,^FTSE,XU100.IS,BZ=F,GC=F,BTC-USD,GBPUSD=X,USDTRY=X,EURUSD=X";

https.get(url, { headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
  let data = '';
  res.on('data', (chunk) => { data += chunk; });
  res.on('end', () => {
    try {
      console.log(JSON.parse(data).quoteResponse.result.map(q => q.symbol));
    } catch(e) {
      console.log("Error:", data);
    }
  });
}).on('error', (err) => {
  console.error(err);
});
