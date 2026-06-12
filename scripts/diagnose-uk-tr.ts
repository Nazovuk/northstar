import fs from 'fs';
import { fetchGoogleNews } from '../lib/sources/googleNewsRss.js';
import { filterAndScore } from '../lib/filtering/score.js';
import { defaultSettings } from '../lib/mock-data/data.js';
import type { UserSettings, NewsItem } from '../types/index.js';
async function run() {
  const settings: UserSettings = {
    ...defaultSettings,
    portfolioEnabled: true,
    watchlist: [],
    regions: ["UK", "Türkiye", "Dünya"],
    density: "Detailed"
  };

  console.log("Fetching live news...");
  const live = await fetchGoogleNews(settings);
  
  const rawItems: NewsItem[] = live.items.map(i => ({ ...i, origin: "live" as const }));
  
  const trRaw = rawItems.filter(i => i.region === "Türkiye");
  const ukRaw = rawItems.filter(i => i.region === "UK");
  
  console.log(`\n--- TÜRKİYE RSS COUNT: ${trRaw.length} ---`);
  trRaw.forEach(i => console.log(`  [${i.category}] ${i.title}`));

  console.log(`\n--- UK RSS COUNT: ${ukRaw.length} ---`);
  ukRaw.forEach(i => console.log(`  [${i.category}] ${i.title}`));

  const scored = filterAndScore(rawItems, settings.sourceStates);
  const kept = scored.filter(i => i.classification !== "Ignore");
  
  const trKept = kept.filter(i => i.region === "Türkiye");
  const ukKept = kept.filter(i => i.region === "UK");
  
  console.log(`\n--- TÜRKİYE KEPT: ${trKept.length} ---`);
  const trRejected = scored.filter(i => i.region === "Türkiye" && i.classification === "Ignore");
  console.log(`Türkiye Rejected: ${trRejected.length}`);
  trRejected.forEach(i => console.log(`  REJECTED (${i.finalScore}): ${i.title}`));

  console.log(`\n--- UK KEPT: ${ukKept.length} ---`);
  const ukRejected = scored.filter(i => i.region === "UK" && i.classification === "Ignore");
  console.log(`UK Rejected: ${ukRejected.length}`);
  ukRejected.forEach(i => console.log(`  REJECTED (${i.finalScore}): ${i.title}`));

}

run().catch(console.error);
