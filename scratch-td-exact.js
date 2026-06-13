const queries = ["S&P 500", "Nasdaq Composite", "FTSE 100", "BIST 100", "Brent Crude"];

async function search() {
  const results = {};
  for (const q of queries) {
    const url = `https://api.twelvedata.com/symbol_search?symbol=${encodeURIComponent(q)}`;
    const res = await fetch(url);
    const data = await res.json();
    results[q] = data.data && data.data.length > 0 ? data.data[0] : null;
  }
  console.log(JSON.stringify(results, null, 2));
}
search();
