import fs from 'fs';

async function run() {
  console.log("Running QA tests on portfolio pipeline...");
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
            { ticker: "TEM", company: "Tempus AI", sector: "Healthcare" }
          ]
        }
      })
    });
    
    if (!res.ok) {
      console.error("FAIL: API Error", res.status);
      process.exit(1);
    }
    
    const data = await res.json();
    const brief = data.brief;
    const news = brief.news || [];
    const signals = brief.portfolioSignals || [];
    
    let hasLiveUrlSignal = false;
    
    for (const s of signals) {
      const isFallback = s.source && s.source.includes("Mock");
      const hasUrl = !!s.url || !!s.sourceUrl;
      
      // We can't strictly check origin in the output signal unless we passed it. 
      // But we can check if it has a URL. Live items always have URLs in this setup.
      if (hasUrl) {
        hasLiveUrlSignal = true;
      }
      
      // If we got live items for AMD, DELL, NBIS, they must have URLs
      if (["AMD", "DELL", "NBIS"].includes(s.ticker)) {
        const matchingLive = news.filter(n => n.origin === "live" && n.relatedTickers?.includes(s.ticker));
        if (matchingLive.length > 0 && !hasUrl) {
          console.error(`FAIL: ${s.ticker} had live items available but final signal was fallback.`);
          process.exit(1);
        }
      }
      
      if (s.ticker === "TEM") {
        const matchingLive = news.filter(n => n.origin === "live" && n.relatedTickers?.includes("TEM"));
        console.log(`\n--- TEM Diagnostics ---`);
        console.log(`Live items matched to TEM: ${matchingLive.length}`);
        matchingLive.slice(0, 5).forEach((item, idx) => {
           console.log(`${idx + 1}. Title: ${item.title}`);
           console.log(`   URL: ${item.url || item.sourceUrl}`);
        });

        if (matchingLive.length === 0) {
           console.error("FAIL: TEM targeted query returned no items! Check the targeted RSS query.");
           process.exit(1);
        }

        if (isFallback) {
           console.error("FAIL: TEM used fallback despite targeted query being required.");
           process.exit(1);
        }

        if (!hasUrl) {
          console.error("FAIL: TEM live item has no URL.");
          process.exit(1);
        }
        
        console.log(`-----------------------\n`);
      }
    }
    
    if (!hasLiveUrlSignal) {
      console.error("FAIL: No PortfolioSignal with a live URL was found!");
      process.exit(1);
    }
    
    console.log("PASS: QA completed successfully.");
    process.exit(0);
  } catch (err) {
    console.error("FAIL: QA error:", err);
    process.exit(1);
  }
}
run();
