async function search() {
  const url = `https://api.twelvedata.com/indices`;
  const res = await fetch(url);
  const data = await res.json();
  const indices = data.data;

  console.log(indices.filter(i => i.name.includes("S&P 500") || i.symbol === "SPX").slice(0, 2));
  console.log(indices.filter(i => i.name.includes("Nasdaq Composite") || i.symbol === "IXIC").slice(0, 2));
  console.log(indices.filter(i => i.name.includes("FTSE 100") || i.symbol === "UKX").slice(0, 2));
  console.log(indices.filter(i => i.name.includes("BIST 100") || i.symbol === "XU100").slice(0, 2));
}
search();
