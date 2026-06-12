import fs from 'fs';

async function run() {
  console.log("PHASE 1 - ROOT CAUSE ANALYSIS");
  try {
    const res = await fetch('https://northstar-omega-two.vercel.app/api/brief/generate', {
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
            { ticker: "TEM", company: "Tempus AI", sector: "Healthcare" },
            { ticker: "RR", company: "Rolls-Royce", sector: "Defence" },
            { ticker: "UNH", company: "UnitedHealth Group", sector: "Healthcare" },
            { ticker: "ONDS", company: "Ondas Holdings", sector: "Technology" }
          ]
        }
      })
    });
    
    if (!res.ok) {
      console.error("API Error", res.status);
      process.exit(1);
    }
    
    const data = await res.json();
    const brief = data.brief;
    const news = brief.news || [];
    
    const liveItems = news.filter(n => n.origin === "live");
    const mockItems = news.filter(n => n.origin === "mock" || n.source?.includes("Mock"));
    
    console.log(`\n1. Output count: ${news.length}`);
    console.log(`2. Live item count: ${liveItems.length}`);
    console.log(`3. Fallback item count: ${mockItems.length}`);
    
    const summaryLive = brief.summary.filter(s => !s.sources || s.sources.some(src => !src.name.includes("Mock")));
    const summaryMock = brief.summary.filter(s => s.sources && s.sources.some(src => src.name.includes("Mock")));
    console.log(`\nF. Executive Summary generation`);
    console.log(`- Live items: ${summaryLive.length}`);
    console.log(`- Fallback items: ${summaryMock.length}`);
    
    console.log(`\nH. Portfolio Intelligence generation`);
    const pSignals = brief.portfolioSignals || [];
    const pLive = pSignals.filter(s => s.url && s.source !== "System" && !s.source.includes("Mock"));
    const pMock = pSignals.filter(s => s.source === "System" || s.source.includes("Mock"));
    console.log(`- Live items: ${pLive.length}`);
    console.log(`- Fallback items: ${pMock.length}`);

    // Print Narrative stats
    Object.entries(brief.narrativeBrief || {}).forEach(([key, val]) => {
       const isMock = val.sources?.some(s => s.name.includes("Mock"));
       console.log(`${key} section - Fallback: ${isMock ? 'YES' : 'NO'}`);
    });

  } catch (err) {
    console.error("Error", err);
  }
}
run();
