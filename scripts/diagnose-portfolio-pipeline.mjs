import fs from 'fs';

async function run() {
  console.log("Starting diagnosis...");
  try {
    const res = await fetch('http://localhost:3000/api/brief/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        mode: 'hybrid',
        settings: {
          portfolioEnabled: true,
          portfolio: [
            { ticker: "AMD", company: "Advanced Micro Devices", sector: "Technology" },
            { ticker: "NBIS", company: "Nebius Group", sector: "Technology" },
            { ticker: "DELL", company: "Dell Technologies", sector: "Technology" },
            { ticker: "RR", company: "Rolls-Royce Holdings", sector: "Industrials" },
            { ticker: "UNH", company: "UnitedHealth Group", sector: "Healthcare" },
            { ticker: "ONDS", company: "Ondas Holdings", sector: "Technology" },
            { ticker: "TEM", company: "Tempus AI", sector: "Healthcare" },
            { ticker: "MRVL", company: "Marvell Technology", sector: "Technology" }
          ]
        }
      })
    });
    
    if (!res.ok) {
      console.log("Failed to fetch API:", res.status, res.statusText);
      return;
    }
    
    const data = await res.json();
    const brief = data.brief;
    const news = brief.news || [];
    const signals = brief.portfolioSignals || [];
    
    console.log("0. Raw count:", data.rawCount, "Filtered:", data.filteredCount);
    
    console.log("1. DATA_MODE used:", data.mode);
    console.log("2. Portfolio tickers:", [
      "AMD", "NBIS", "DELL", "RR", "UNH", "ONDS", "TEM", "MRVL"
    ].join(", "));
    
    const liveItems = news.filter(n => n.origin === "live");
    const mockItems = news.filter(n => n.origin !== "live");
    
    console.log("3. Total live items fetched:", liveItems.length);
    console.log("4. Total mock/fallback items:", mockItems.length);
    console.log("5. Live items with url count:", liveItems.filter(n => !!n.url || !!n.sourceUrl).length);
    
    const liveMatched = liveItems.filter(n => n.relatedTickers && n.relatedTickers.length > 0);
    console.log("6. Live items matched to portfolio count:", liveMatched.length);
    
    console.log("7. Matched live items by ticker:");
    const tickers = ["AMD", "NBIS", "DELL", "RR", "UNH", "ONDS", "TEM", "MRVL"];
    for (const t of tickers) {
      const matched = liveMatched.filter(n => n.relatedTickers.includes(t));
      console.log(`   - ${t}: ${matched.length} items`);
      if (matched.length > 0) {
        console.log(`     -> Sample score: ${matched[0].finalScore}, URL: ${!!matched[0].url || !!matched[0].sourceUrl}`);
      }
    }
    
    console.log("8. Final PortfolioSignal list:");
    for (const s of signals) {
      const hasUrl = !!s.url || !!s.sourceUrl;
      const isMock = s.source && s.source.includes("Mock");
      console.log(`   - Ticker: ${s.ticker}`);
      console.log(`     Title: ${s.headline}`);
      console.log(`     Source: ${s.source}`);
      console.log(`     SourceUrl exists: ${hasUrl}`);
      console.log(`     Explanation: ${s.explanation}`);
      console.log(`     Impact: ${s.impact}`);
    }
    
  } catch (err) {
    console.error("Diagnostic error:", err);
  }
}
run();
