import yahooFinance from 'yahoo-finance2';

async function test() {
  const symbols = ['^GSPC', '^IXIC', '^FTSE', 'XU100.IS', 'BZ=F'];
  for (const sym of symbols) {
    try {
      const q = await yahooFinance.quote(sym);
      console.log(`Yahoo ${sym}: Price ${q.regularMarketPrice}, Change ${q.regularMarketChangePercent}`);
    } catch(e) {
      console.log(`Yahoo ${sym}: ERROR - ${e.message}`);
    }
  }
}
test();
