const stooqSymbols = ["^SPX", "^IXIC", "^UKX", "XU100.TR", "CB.F", "XU100.IS"];

async function testStooq() {
  for (const s of stooqSymbols) {
    const res = await fetch(`https://stooq.com/q/l/?s=${s}&f=sd2t2ohlcv&h&e=csv`);
    const text = await res.text();
    console.log(`Stooq ${s}:`);
    console.log(text);
  }
}
testStooq();
